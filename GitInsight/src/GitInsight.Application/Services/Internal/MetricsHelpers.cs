namespace GitInsight.Application.Services.Internal;

internal static class MetricsHelpers
{
    public static DateTimeOffset StartOfWeekUtc(DateTimeOffset value)
    {
        var utc = value.UtcDateTime;
        var diff = (7 + (int)utc.DayOfWeek - (int)DayOfWeek.Monday) % 7;
        var monday = new DateTime(utc.Year, utc.Month, utc.Day, 0, 0, 0, DateTimeKind.Utc).AddDays(-diff);
        return new DateTimeOffset(monday, TimeSpan.Zero);
    }

    public static DateTimeOffset StartOfDayUtc(DateTimeOffset value)
    {
        var utc = value.UtcDateTime;
        return new DateTimeOffset(utc.Year, utc.Month, utc.Day, 0, 0, 0, TimeSpan.Zero);
    }
}
