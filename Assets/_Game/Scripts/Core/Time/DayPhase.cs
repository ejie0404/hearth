namespace Hearthroot.Core.Time
{
    /// <summary>
    /// Coarse time-of-day bucket derived from the clock hour.
    /// </summary>
    public enum DayPhase
    {
        Dawn = 0,
        Day = 1,
        Evening = 2,
        Night = 3
    }
}
