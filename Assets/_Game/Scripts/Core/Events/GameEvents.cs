using System;
using Hearthroot.Core.Time;

namespace Hearthroot.Core.Events
{
    /// <summary>
    /// Small typed cross-system signals. Prefer instance events when a direct reference exists.
    /// </summary>
    public static class GameEvents
    {
        public static event Action InventoryChanged;
        public static event Action<int> CoinsChanged;
        public static event Action<int, int> MinutePassed;
        public static event Action<int> HourChanged;
        public static event Action<int, Season> DayStarted;
        public static event Action<Season> SeasonChanged;
        public static event Action ForcedSleepRequested;
        public static event Action<InteractionSignal> InteractionPerformed;

        public static void RaiseInventoryChanged()
        {
            InventoryChanged?.Invoke();
        }

        public static void RaiseCoinsChanged(int coins)
        {
            CoinsChanged?.Invoke(coins);
        }

        public static void RaiseMinutePassed(int dayIndex, int minutesFromMidnight)
        {
            MinutePassed?.Invoke(dayIndex, minutesFromMidnight);
        }

        public static void RaiseHourChanged(int hour)
        {
            HourChanged?.Invoke(hour);
        }

        public static void RaiseDayStarted(int dayIndex, Season season)
        {
            DayStarted?.Invoke(dayIndex, season);
        }

        public static void RaiseSeasonChanged(Season season)
        {
            SeasonChanged?.Invoke(season);
        }

        public static void RaiseForcedSleepRequested()
        {
            ForcedSleepRequested?.Invoke();
        }

        public static void RaiseInteractionPerformed(InteractionSignal signal)
        {
            InteractionPerformed?.Invoke(signal);
        }

        /// <summary>Drops every subscriber. Call on shutdown.</summary>
        public static void ClearSubscribers()
        {
            InventoryChanged = null;
            CoinsChanged = null;
            MinutePassed = null;
            HourChanged = null;
            DayStarted = null;
            SeasonChanged = null;
            ForcedSleepRequested = null;
            InteractionPerformed = null;
        }
    }

    /// <summary>
    /// Generic interaction ping so systems can listen without sharing a scene reference.
    /// </summary>
    public readonly struct InteractionSignal
    {
        public readonly string SourceId;
        public readonly string TargetId;
        public readonly string Kind;

        public InteractionSignal(string sourceId, string targetId, string kind)
        {
            SourceId = sourceId ?? string.Empty;
            TargetId = targetId ?? string.Empty;
            Kind = kind ?? string.Empty;
        }
    }
}
