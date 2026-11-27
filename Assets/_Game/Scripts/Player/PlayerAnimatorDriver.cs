using UnityEngine;

namespace Hearthroot.Player
{
    /// <summary>
    /// Procedural motion for primitive player meshes. No Animator Controller required.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class PlayerAnimatorDriver : MonoBehaviour
    {
        [SerializeField] Transform visualRoot;
        [SerializeField] Transform toolPivot;
        [SerializeField] float bobAmplitude = 0.07f;
        [SerializeField] float bobFrequency = 9.5f;
        [SerializeField] float leanDegrees = 6f;
        [SerializeField] float swingDuration = 0.22f;
        [SerializeField] float swingAngle = 78f;

        Vector3 _visualBase;
        Quaternion _toolBase;
        float _bobPhase;
        float _swingTime;

        public bool IsSwinging => _swingTime > 0f;

        public void Bind(Transform visual, Transform tool)
        {
            visualRoot = visual;
            toolPivot = tool;
            CacheBases();
        }

        void Awake()
        {
            if (visualRoot == null)
            {
                Transform found = transform.Find("Visual");
                visualRoot = found != null ? found : transform;
            }

            if (toolPivot == null)
            {
                toolPivot = transform.Find("Visual/ToolPivot");
            }

            CacheBases();
        }

        public void Tick(PlayerMotor motor, float dt)
        {
            if (visualRoot == null)
            {
                return;
            }

            float speed = motor != null ? motor.HorizontalSpeed : 0f;
            float move01 = Mathf.Clamp01(speed / 5.6f);
            if (move01 > 0.05f)
            {
                _bobPhase += dt * bobFrequency * Mathf.Lerp(0.65f, 1.35f, move01);
            }
            else
            {
                _bobPhase = Mathf.MoveTowards(_bobPhase, 0f, dt * 8f);
            }

            float bob = Mathf.Abs(Mathf.Sin(_bobPhase)) * bobAmplitude * move01;
            visualRoot.localPosition = _visualBase + Vector3.up * bob;

            float lean = move01 * leanDegrees;
            visualRoot.localRotation = Quaternion.Euler(lean, 0f, 0f);

            if (toolPivot == null)
            {
                return;
            }

            if (_swingTime > 0f)
            {
                _swingTime = Mathf.Max(0f, _swingTime - dt);
                float t = 1f - (_swingTime / swingDuration);
                float wave = Mathf.Sin(t * Mathf.PI);
                toolPivot.localRotation = _toolBase * Quaternion.Euler(wave * swingAngle, 0f, wave * -12f);
            }
            else
            {
                toolPivot.localRotation = _toolBase;
            }
        }

        public void PlayToolSwing()
        {
            _swingTime = swingDuration;
        }

        void CacheBases()
        {
            if (visualRoot != null)
            {
                _visualBase = visualRoot.localPosition;
            }

            if (toolPivot != null)
            {
                _toolBase = toolPivot.localRotation;
            }
        }
    }
}
