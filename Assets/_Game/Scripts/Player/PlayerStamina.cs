using UnityEngine;

namespace Hearthroot.Player
{
    /// <summary>
    /// Simple stamina pool. Sleep restore is invoked by interactables; food comes later.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class PlayerStamina : MonoBehaviour
    {
        [SerializeField] float maxStamina = 100f;
        [SerializeField] float regenPerSecond = 10f;
        [SerializeField] float regenDelay = 1.4f;
        [SerializeField] float sprintDrainPerSecond = 9f;

        float _current;
        float _regenCooldown;

        public float Max => maxStamina;
        public float Current => _current;
        public float Normalized => maxStamina <= 0f ? 0f : Mathf.Clamp01(_current / maxStamina);
        public bool IsEmpty => _current <= 0.01f;
        public bool CanSprint => _current > 1f;

        void Awake()
        {
            _current = maxStamina;
        }

        public void Tick(float dt, bool draining)
        {
            if (draining)
            {
                Consume(sprintDrainPerSecond * dt);
                return;
            }

            if (_regenCooldown > 0f)
            {
                _regenCooldown -= dt;
                return;
            }

            if (_current < maxStamina)
            {
                _current = Mathf.Min(maxStamina, _current + regenPerSecond * dt);
            }
        }

        public bool TryConsume(float amount)
        {
            if (amount <= 0f)
            {
                return true;
            }

            if (_current < amount)
            {
                return false;
            }

            Consume(amount);
            return true;
        }

        public void Consume(float amount)
        {
            if (amount <= 0f)
            {
                return;
            }

            _current = Mathf.Max(0f, _current - amount);
            _regenCooldown = regenDelay;
        }

        public void Restore(float amount)
        {
            _current = Mathf.Clamp(_current + amount, 0f, maxStamina);
        }

        public void RestoreFull()
        {
            _current = maxStamina;
            _regenCooldown = 0f;
        }

        public void SetCurrent(float value)
        {
            _current = Mathf.Clamp(value, 0f, maxStamina);
        }
    }
}
