namespace GitInsight.Domain.Enums;

public enum CheckConclusion
{
    None = 0,
    Success = 1,
    Failure = 2,
    Neutral = 3,
    Cancelled = 4,
    TimedOut = 5,
    ActionRequired = 6,
    Skipped = 7,
    Stale = 8
}
