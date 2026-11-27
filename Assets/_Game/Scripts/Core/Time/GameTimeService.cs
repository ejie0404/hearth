using System;
using Hearthroot.Core.Events;
using Hearthroot.Core.Logging;
using Hearthroot.Saving;

namespace Hearthroot.Core
{
namespace Time
{
    /// <summary>
    /// Configurable calendar clock. Day starts at 06:00; 02:00 raises a sleep request only.
    /// </summary>
    [Serializable]
    public sealed class GameTimeConfig
    {
        public float RealSecondsPerGameMinute = 0.7f;
        public int DaysPerSeason = 28;
        public int StartHour = 6;
        public int ForcedSleepHour = 2;
        public int DawnStartHour = 5;
        public int DayStartHour = 8;
        public int EveningStartHour = 18;
        public int NightStartHour = 21;
    }

    /// <summary>
    /// Plain-class game clock. Tick from <see cref="GameTimeDriver"/> or tests.
    /// Midnight wrap does not increment the calendar day; <see cref="AdvanceDay"/> does.
    /// </summary>
    public sealed class GameTimeService : ITickable, ISaveable
    {
        public const int MinutesPerDay = 24 * 60;

        private readonly GameTimeConfig _config;
        private int _dayIndex;
        private int _minutesFromMidnight;
        private Season _season;
        private bool _paused;
        private float _timeScale = 1f;
        private float _minuteAccumulator;
        private bool _forcedSleepRaised;

        public event Action<int, int> OnMinutePassed;
        public event Action<int> OnHourChanged;
        public event Action<int, Season> OnDayStarted;
        public event Action<Season> OnSeasonChanged;
        public event Action OnForcedSleepRequested;

        public GameTimeConfig Config => _config;
        public int DayIndex => _dayIndex;
        public int MinutesFromMidnight => _minutesFromMidnight;
        public Season Season => _season;
        public bool IsPaused => _paused;
        public float TimeScale => _timeScale;
        public int Hour => _minutesFromMidnight / 60;
        public int Minute => _minutesFromMidnight % 60;
        public int StartMinutes => ClampHour(_config.StartHour) * 60;
        public int ForcedSleepMinutes => ClampHour(_config.ForcedSleepHour) * 60;
        public bool IsLateNight => _minutesFromMidnight < StartMinutes;
        public bool IsPastForcedSleep => IsLateNight && _minutesFromMidnight >= ForcedSleepMinutes;

        public int DayOfSeason
        {
            get
            {
                int daysPerSeason = Math.Max(1, _config.DaysPerSeason);
                return (_dayIndex % daysPerSeason) + 1;
            }
        }

        public int Year
        {
            get
            {
                int daysPerSeason = Math.Max(1, _config.DaysPerSeason);
                return (_dayIndex / (daysPerSeason * 4)) + 1;
            }
        }

        public DayPhase Phase
        {
            get
            {
                int hour = Hour;
                if (hour >= ClampHour(_config.DawnStartHour) && hour < ClampHour(_config.DayStartHour))
                    return DayPhase.Dawn;
                if (hour >= ClampHour(_config.DayStartHour) && hour < ClampHour(_config.EveningStartHour))
                    return DayPhase.Day;
                if (hour >= ClampHour(_config.EveningStartHour) && hour < ClampHour(_config.NightStartHour))
                    return DayPhase.Evening;
                return DayPhase.Night;
            }
        }

        public GameTimeService() : this(null)
        {
        }

        public GameTimeService(GameTimeConfig config)
        {
            _config = config != null ? CloneConfig(config) : new GameTimeConfig();
            SanitizeConfig(_config);
            ResetToNewGame();
        }

        public void ResetToNewGame()
        {
            _dayIndex = 0;
            _minutesFromMidnight = StartMinutes;
            _season = SeasonFromDay(_dayIndex, _config.DaysPerSeason);
            _minuteAccumulator = 0f;
            _forcedSleepRaised = false;
            _paused = false;
            _timeScale = 1f;
        }

        public void NotifyNewGameStarted()
        {
            RaiseDayStarted();
        }

        public void Tick(float deltaTime)
        {
            if (_paused || deltaTime <= 0f || _timeScale <= 0f)
                return;

            float secondsPerMinute = _config.RealSecondsPerGameMinute;
            if (secondsPerMinute <= 0f)
                return;

            _minuteAccumulator += deltaTime * _timeScale;
            while (_minuteAccumulator >= secondsPerMinute)
            {
                _minuteAccumulator -= secondsPerMinute;
                AdvanceOneMinute();
            }
        }

        public void AdvanceMinutes(int minutes)
        {
            if (minutes <= 0)
                return;

            for (int i = 0; i < minutes; i++)
                AdvanceOneMinute();
        }

        /// <summary>Debug / sleep: next calendar day at 06:00. Does not emit per-minute events.</summary>
        public void AdvanceDay()
        {
            _dayIndex++;
            _minutesFromMidnight = StartMinutes;
            _minuteAccumulator = 0f;
            _forcedSleepRaised = false;

            Season next = SeasonFromDay(_dayIndex, _config.DaysPerSeason);
            bool seasonChanged = next != _season;
            _season = next;

            RaiseDayStarted();
            if (seasonChanged)
                RaiseSeasonChanged();
        }

        public void Pause()
        {
            _paused = true;
        }

        public void Resume()
        {
            _paused = false;
        }

        public void SetPaused(bool paused)
        {
            _paused = paused;
        }

        public void SetTimeScale(float timeScale)
        {
            _timeScale = timeScale < 0f ? 0f : timeScale;
        }

        public void Capture(GameSaveData data)
        {
            if (data == null)
            {
                GameLog.Error("GameTimeService.Capture received null GameSaveData.");
                return;
            }

            data.Time = new TimeSaveData
            {
                DayIndex = _dayIndex,
                MinutesFromMidnight = _minutesFromMidnight,
                Season = _season
            };
        }

        public void Restore(GameSaveData data)
        {
            if (data == null || data.Time == null)
            {
                GameLog.Warning("Time save missing; using new-game defaults.");
                ResetToNewGame();
                return;
            }

            TimeSaveData time = data.Time;
            _dayIndex = Math.Max(0, time.DayIndex);
            _minutesFromMidnight = time.MinutesFromMidnight % MinutesPerDay;
            if (_minutesFromMidnight < 0)
                _minutesFromMidnight = StartMinutes;

            Season derived = SeasonFromDay(_dayIndex, _config.DaysPerSeason);
            if (time.Season != derived)
            {
                GameLog.Warning(
                    $"Saved season {time.Season} does not match dayIndex {_dayIndex}; using derived {derived}.");
                _season = derived;
            }
            else
            {
                _season = time.Season;
            }

            _minuteAccumulator = 0f;
            _forcedSleepRaised = IsPastForcedSleep;
        }

        public static Season SeasonFromDay(int dayIndex, int daysPerSeason)
        {
            if (daysPerSeason < 1)
                daysPerSeason = 28;

            int safeDay = dayIndex < 0 ? 0 : dayIndex;
            return (Season)((safeDay / daysPerSeason) % 4);
        }

        private void AdvanceOneMinute()
        {
            int previousHour = Hour;
            _minutesFromMidnight++;
            if (_minutesFromMidnight >= MinutesPerDay)
                _minutesFromMidnight = 0;

            OnMinutePassed?.Invoke(_dayIndex, _minutesFromMidnight);
            GameEvents.RaiseMinutePassed(_dayIndex, _minutesFromMidnight);

            if (Hour != previousHour)
            {
                OnHourChanged?.Invoke(Hour);
                GameEvents.RaiseHourChanged(Hour);
            }

            if (!_forcedSleepRaised && IsPastForcedSleep)
            {
                _forcedSleepRaised = true;
                OnForcedSleepRequested?.Invoke();
                GameEvents.RaiseForcedSleepRequested();
            }
        }

        private void RaiseDayStarted()
        {
            OnDayStarted?.Invoke(_dayIndex, _season);
            GameEvents.RaiseDayStarted(_dayIndex, _season);
        }

        private void RaiseSeasonChanged()
        {
            OnSeasonChanged?.Invoke(_season);
            GameEvents.RaiseSeasonChanged(_season);
        }

        private static int ClampHour(int hour)
        {
            if (hour < 0)
                return 0;
            if (hour > 23)
                return 23;
            return hour;
        }

        private static void SanitizeConfig(GameTimeConfig config)
        {
            if (config.RealSecondsPerGameMinute <= 0f)
                config.RealSecondsPerGameMinute = 0.7f;
            if (config.DaysPerSeason < 1)
                config.DaysPerSeason = 28;
            config.StartHour = ClampHour(config.StartHour);
            config.ForcedSleepHour = ClampHour(config.ForcedSleepHour);
            config.DawnStartHour = ClampHour(config.DawnStartHour);
            config.DayStartHour = ClampHour(config.DayStartHour);
            config.EveningStartHour = ClampHour(config.EveningStartHour);
            config.NightStartHour = ClampHour(config.NightStartHour);
        }

        private static GameTimeConfig CloneConfig(GameTimeConfig source)
        {
            return new GameTimeConfig
            {
                RealSecondsPerGameMinute = source.RealSecondsPerGameMinute,
                DaysPerSeason = source.DaysPerSeason,
                StartHour = source.StartHour,
                ForcedSleepHour = source.ForcedSleepHour,
                DawnStartHour = source.DawnStartHour,
                DayStartHour = source.DayStartHour,
                EveningStartHour = source.EveningStartHour,
                NightStartHour = source.NightStartHour
            };
        }
    }
}
}
