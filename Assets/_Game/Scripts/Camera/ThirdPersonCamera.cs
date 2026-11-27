using Hearthroot.Player;
using UnityEngine;

namespace Hearthroot.Camera
{
    /// <summary>
    /// Custom third-person follow / orbit / zoom with SphereCast collision pull-in.
    /// Default pitch is a slightly elevated farming view. Does not use Cinemachine.
    /// </summary>
    [DefaultExecutionOrder(50)]
    [DisallowMultipleComponent]
    public sealed class ThirdPersonCamera : MonoBehaviour
    {
        [SerializeField] Transform target;
        [SerializeField] Vector3 targetOffset = new Vector3(0f, 1.25f, 0f);
        [SerializeField] float defaultDistance = 4.0f;
        [SerializeField] float minDistance = 1.6f;
        [SerializeField] float maxDistance = 10f;
        [SerializeField] float defaultPitch = 24f;
        [SerializeField] float minPitch = 12f;
        [SerializeField] float maxPitch = 68f;
        [SerializeField] float lookSensitivity = 2.5f;
        [SerializeField] bool invertY;
        [SerializeField] float followSmooth = 14f;
        [SerializeField] float zoomSmooth = 10f;
        [SerializeField] float collisionRadius = 0.22f;
        [SerializeField] float collisionBuffer = 0.12f;
        [SerializeField] float nudgeDecay = 10f;

        PlayerInputReader _input;
        float _yaw;
        float _pitch;
        float _desiredDistance;
        float _currentDistance;
        float _nudge;
        Vector3 _dampedPivot;

        public Transform Target
        {
            get => target;
            set => target = value;
        }

        public float Yaw => _yaw;
        public float Pitch => _pitch;

        public void Bind(Transform followTarget, PlayerInputReader input)
        {
            target = followTarget;
            _input = input;
            SnapToTarget();
        }

        public void Nudge(float amount = 0.18f)
        {
            _nudge = Mathf.Max(_nudge, amount);
        }

        void Awake()
        {
            _pitch = defaultPitch;
            _desiredDistance = defaultDistance;
            _currentDistance = defaultDistance;
        }

        void Start()
        {
            if (_input == null && target != null)
            {
                _input = target.GetComponent<PlayerInputReader>();
            }

            SnapToTarget();
            GameplaySession.ApplyCursor();
        }

        void LateUpdate()
        {
            if (target == null)
            {
                return;
            }

            float dt = Time.deltaTime;
            FrameInput frame = _input != null ? _input.Current : default;

            if (GameplaySession.CaptureCursor)
            {
                float lookY = invertY ? -frame.Look.y : frame.Look.y;
                _yaw += frame.Look.x * lookSensitivity;
                _pitch = Mathf.Clamp(_pitch - lookY * lookSensitivity, minPitch, maxPitch);
            }

            if (Mathf.Abs(frame.Zoom) > 0.0001f)
            {
                _desiredDistance = Mathf.Clamp(_desiredDistance - frame.Zoom * 1.6f, minDistance, maxDistance);
            }

            _currentDistance = Mathf.Lerp(_currentDistance, _desiredDistance, 1f - Mathf.Exp(-zoomSmooth * dt));

            Vector3 pivot = target.position + Vector3.up * targetOffset.y;
            _dampedPivot = Vector3.Lerp(_dampedPivot, pivot, 1f - Mathf.Exp(-followSmooth * dt));

            Quaternion orbit = Quaternion.Euler(_pitch, _yaw, 0f);
            Vector3 away = orbit * Vector3.back;
            float distance = ResolveCollision(_dampedPivot, away, _currentDistance);

            if (_nudge > 0.0001f)
            {
                _nudge = Mathf.MoveTowards(_nudge, 0f, nudgeDecay * dt);
            }

            Vector3 camPos = _dampedPivot + away * distance;
            camPos += orbit * new Vector3(0.15f, 0.05f, 0f);
            camPos += Vector3.down * _nudge;

            transform.position = camPos;
            transform.rotation = Quaternion.LookRotation((_dampedPivot - camPos).normalized, Vector3.up);
        }

        public void SnapToTarget()
        {
            if (target == null)
            {
                return;
            }

            _dampedPivot = target.position + Vector3.up * targetOffset.y;
            _yaw = target.eulerAngles.y;
            _pitch = defaultPitch;
            _desiredDistance = defaultDistance;
            _currentDistance = defaultDistance;
        }

        float ResolveCollision(Vector3 pivot, Vector3 away, float desired)
        {
            float best = desired;
            RaycastHit[] hits = Physics.SphereCastAll(
                pivot,
                collisionRadius,
                away,
                desired,
                ~0,
                QueryTriggerInteraction.Ignore);

            for (int i = 0; i < hits.Length; i++)
            {
                RaycastHit hit = hits[i];
                if (hit.collider == null)
                {
                    continue;
                }

                Transform t = hit.collider.transform;
                if (target != null && (t == target || t.IsChildOf(target)))
                {
                    continue;
                }

                float d = Mathf.Max(0.35f, hit.distance - collisionBuffer);
                if (d < best)
                {
                    best = d;
                }
            }

            return best;
        }
    }
}
