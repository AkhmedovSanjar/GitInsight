using FluentAssertions;
using GitInsight.Application.Services;

namespace GitInsight.Application.Tests;

public sealed class PercentileTests
{
    [Fact]
    public void Percentile_EmptyList_ReturnsZero()
    {
        AnalyticsService.Percentile([], 50).Should().Be(0);
    }

    [Fact]
    public void Percentile_SingleValue_ReturnsThatValue()
    {
        AnalyticsService.Percentile([7.5], 50).Should().Be(7.5);
        AnalyticsService.Percentile([7.5], 90).Should().Be(7.5);
    }

    [Fact]
    public void Percentile_KnownDataset_MatchesType7()
    {
        // values 1..10, P50 (Type 7) = 5.5, P90 = 9.1
        var values = new double[] { 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 };
        AnalyticsService.Percentile(values, 50).Should().BeApproximately(5.5, 0.0001);
        AnalyticsService.Percentile(values, 90).Should().BeApproximately(9.1, 0.0001);
    }

    [Fact]
    public void Percentile_UnsortedInput_StillCorrect()
    {
        // BUG 2.5 — callers used to be required to pre-sort.
        var values = new double[] { 10, 1, 5, 9, 2, 8, 3, 7, 4, 6 };
        AnalyticsService.Percentile(values, 50).Should().BeApproximately(5.5, 0.0001);
    }
}
