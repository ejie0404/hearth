using UnityEngine;

namespace Hearthroot.Core
{
namespace Time
{
    /// <summary>
    /// Scene driver that ticks <see cref="GameTimeService"/> and registers it in <see cref="GameServices"/>.
    /// </summary>
    public sealed class GameTimeDriver : MonoBehaviour
    {
        [SerializeField] private GameTimeConfig _config = new GameTimeConfig();
        [SerializeField] private bool _registerInServices = true;
        [SerializeField] private bool _raiseNewGameDayOnStart;

        private GameTimeService _service;

        public GameTimeService Service => _service;

        private void Awake()
        {
            _service = new GameTimeService(_config);
            if (_registerInServices)
                GameServices.Register(_service);
        }

        private void Start()
        {
            if (_raiseNewGameDayOnStart && _service != null)
                _service.NotifyNewGameStarted();
        }

        private void Update()
        {
            if (_service == null)
                return;

            _service.Tick(UnityEngine.Time.deltaTime);
        }

        private void OnDestroy()
        {
            if (_registerInServices)
                GameServices.Unregister<GameTimeService>();
        }

        public void AdvanceMinutes(int minutes)
        {
            _service?.AdvanceMinutes(minutes);
        }

        public void AdvanceDay()
        {
            _service?.AdvanceDay();
        }

        public void PauseTime()
        {
            _service?.Pause();
        }

        public void ResumeTime()
        {
            _service?.Resume();
        }
    }
}
}
