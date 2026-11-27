using System;
using Hearthroot.Core.Time;

namespace Hearthroot.Crops
{
    /// <summary>
    /// Bitmask of seasons a crop may grow in.
    /// </summary>
    [Flags]
    public enum SeasonMask
    {
        None = 0,
        Spring = 1 << 0,
        Summer = 1 << 1,
        Autumn = 1 << 2,
        Winter = 1 << 3,
        All = Spring | Summer | Autumn | Winter
    }

    /// <summary>
    /// Converts <see cref="Season"/> values into <see cref="SeasonMask"/> flags.
    /// </summary>
    public static class SeasonMaskExtensions
    {
        public static SeasonMask ToMask(this Season season)
        {
            switch (season)
            {
                case Season.Spring:
                    return SeasonMask.Spring;
                case Season.Summer:
                    return SeasonMask.Summer;
                case Season.Autumn:
                    return SeasonMask.Autumn;
                case Season.Winter:
                    return SeasonMask.Winter;
                default:
                    return SeasonMask.None;
            }
        }

        public static bool Allows(this SeasonMask mask, Season season)
        {
            return (mask & season.ToMask()) != 0;
        }
    }
}
