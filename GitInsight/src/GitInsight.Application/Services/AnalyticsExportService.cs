using System.Text;
using System.Text.Json;
using GitInsight.Application.Interfaces;

namespace GitInsight.Application.Services;

public sealed class AnalyticsExportService(IAnalyticsService analyticsService) : IAnalyticsExportService
{
    public async Task<(byte[] Content, string ContentType, string FileName)> ExportRepositoryMetricsAsync(
        Guid repositoryId,
        DateTime from,
        DateTime to,
        string format,
        CancellationToken cancellationToken = default)
    {
        var velocity = await analyticsService.GetVelocityAsync(repositoryId, from, to, cancellationToken);
        var bugDensity = await analyticsService.GetBugDensityAsync(repositoryId, cancellationToken);
        var cycleTime = await analyticsService.GetCycleTimeAsync(repositoryId, from, to, cancellationToken);
        var workload = await analyticsService.GetWorkloadAsync(repositoryId, cancellationToken);
        var health = await analyticsService.GetHealthScoreAsync(repositoryId, cancellationToken);

        var normalized = format.Trim().ToLowerInvariant();
        return normalized switch
        {
            "csv" => BuildCsv(repositoryId, velocity, bugDensity, cycleTime, workload, health),
            "json" => BuildJson(repositoryId, velocity, bugDensity, cycleTime, workload, health),
            "pdf" => BuildPdf(repositoryId, velocity, bugDensity, cycleTime, workload, health),
            _ => throw new InvalidOperationException("Unsupported export format. Use csv, json, or pdf.")
        };
    }

    private static (byte[] Content, string ContentType, string FileName) BuildCsv(
        Guid repositoryId,
        IReadOnlyList<DTOs.VelocityDataPoint> velocity,
        DTOs.BugDensityDto bugDensity,
        DTOs.CycleTimeDto cycleTime,
        IReadOnlyList<DTOs.WorkloadDto> workload,
        DTOs.HealthScoreDto health)
    {
        var sb = new StringBuilder();
        sb.AppendLine("section,key,value");
        sb.AppendLine($"summary,repositoryId,{repositoryId}");
        sb.AppendLine($"summary,healthScore,{health.Score:F2}");
        sb.AppendLine($"bugDensity,ratio,{bugDensity.Ratio:F4}");
        sb.AppendLine($"cycleTime,averageDays,{cycleTime.AverageDays:F2}");
        sb.AppendLine($"cycleTime,medianDays,{cycleTime.MedianDays:F2}");
        sb.AppendLine($"cycleTime,p90Days,{cycleTime.P90Days:F2}");

        foreach (var point in velocity)
        {
            sb.AppendLine($"velocity,{point.Date:yyyy-MM-dd},{point.IssuesOpened}/{point.IssuesClosed}");
        }

        foreach (var assignee in workload)
        {
            sb.AppendLine($"workload,{EscapeCsv(assignee.Assignee)},{assignee.OpenIssues}/{assignee.ClosedIssues}");
        }

        foreach (var component in health.Components)
        {
            sb.AppendLine($"healthComponent,{EscapeCsv(component.Key)},{component.Value:F2}");
        }

        return (Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", $"analytics-{repositoryId}.csv");
    }

    private static (byte[] Content, string ContentType, string FileName) BuildJson(
        Guid repositoryId,
        IReadOnlyList<DTOs.VelocityDataPoint> velocity,
        DTOs.BugDensityDto bugDensity,
        DTOs.CycleTimeDto cycleTime,
        IReadOnlyList<DTOs.WorkloadDto> workload,
        DTOs.HealthScoreDto health)
    {
        var payload = new
        {
            repositoryId,
            velocity,
            bugDensity,
            cycleTime,
            workload,
            health
        };

        var json = JsonSerializer.Serialize(payload, new JsonSerializerOptions { WriteIndented = true });
        return (Encoding.UTF8.GetBytes(json), "application/json", $"analytics-{repositoryId}.json");
    }

    private static (byte[] Content, string ContentType, string FileName) BuildPdf(
        Guid repositoryId,
        IReadOnlyList<DTOs.VelocityDataPoint> velocity,
        DTOs.BugDensityDto bugDensity,
        DTOs.CycleTimeDto cycleTime,
        IReadOnlyList<DTOs.WorkloadDto> workload,
        DTOs.HealthScoreDto health)
    {
        var lines = new List<string>
        {
            $"Repository: {repositoryId}",
            $"Health Score: {health.Score:F2}",
            $"Bug Density: {bugDensity.Ratio:F4}",
            $"Cycle Time Avg: {cycleTime.AverageDays:F2}d"
        };

        lines.AddRange(workload.Take(10).Select(x => $"Workload {x.Assignee}: open {x.OpenIssues}, closed {x.ClosedIssues}"));
        lines.AddRange(velocity.Take(10).Select(x => $"Velocity {x.Date:yyyy-MM-dd}: opened {x.IssuesOpened}, closed {x.IssuesClosed}"));

        var content = BuildMinimalPdf(lines);
        return (content, "application/pdf", $"analytics-{repositoryId}.pdf");
    }

    private static byte[] BuildMinimalPdf(IEnumerable<string> lines)
    {
        static string Escape(string value) => value.Replace("\\", "\\\\").Replace("(", "\\(").Replace(")", "\\)");

        var y = 770;
        var commands = new StringBuilder();
        commands.AppendLine("BT");
        commands.AppendLine("/F1 10 Tf");
        var lineList = lines.ToList();
        var rendered = 0;
        foreach (var line in lineList)
        {
            if (y < 72)
            {
                // Hand-rolled PDF can't split across pages; instead of silently
                // dropping the rest of the content, render an explicit
                // "(N more lines truncated)" footer so operators see they need
                // a CSV export for the full data.
                var remaining = lineList.Count - rendered;
                commands.AppendLine($"72 {y + 14} Td ({Escape($"... {remaining} more lines truncated. Export CSV for full data.")}) Tj");
                break;
            }
            commands.AppendLine($"72 {y} Td ({Escape(line)}) Tj");
            y -= 14;
            rendered++;
        }

        commands.AppendLine("ET");

        var stream = commands.ToString();
        var objects = new List<string>
        {
            "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
            "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
            "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
            "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
            $"5 0 obj << /Length {Encoding.ASCII.GetByteCount(stream)} >> stream\n{stream}endstream endobj"
        };

        var sb = new StringBuilder();
        sb.AppendLine("%PDF-1.4");

        var offsets = new List<int> { 0 };
        foreach (var obj in objects)
        {
            offsets.Add(Encoding.ASCII.GetByteCount(sb.ToString()));
            sb.AppendLine(obj);
        }

        var xrefStart = Encoding.ASCII.GetByteCount(sb.ToString());
        sb.AppendLine("xref");
        sb.AppendLine($"0 {objects.Count + 1}");
        sb.AppendLine("0000000000 65535 f ");
        for (var i = 1; i <= objects.Count; i++)
        {
            sb.AppendLine($"{offsets[i]:D10} 00000 n ");
        }

        sb.AppendLine("trailer");
        sb.AppendLine($"<< /Size {objects.Count + 1} /Root 1 0 R >>");
        sb.AppendLine("startxref");
        sb.AppendLine(xrefStart.ToString());
        sb.AppendLine("%%EOF");

        return Encoding.ASCII.GetBytes(sb.ToString());
    }

    private static string EscapeCsv(string input)
    {
        if (!input.Contains(',') && !input.Contains('"') && !input.Contains('\n'))
        {
            return input;
        }

        return '"' + input.Replace("\"", "\"\"") + '"';
    }
}
