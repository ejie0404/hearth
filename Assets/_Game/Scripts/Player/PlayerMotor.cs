using UnityEngine;

namespace Hearthroot.Player
{
    /// <summary>
    /// Responsive CharacterController locomotion. Not a physics character.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    [DisallowMultipleComponent]
    public sealed class PlayerMotor : MonoBehaviour
    {
        [SerializeField] float walkSpeed = 3.6f;
        [SerializeField] float runSpeed = 5.6f;
        [SerializeField] float sprintSpeed = 8.0f;
        [SerializeField] float acceleration = 42f;
        [SerializeField] float deceleration = 48f;
        [SerializeField] float rotationDegreesPerSecond = 820f;
        [SerializeField] float gravity = -28f;
        [SerializeField] float groundedStick = -2.4f;

        CharacterController _controller;
        Vector3 _planarVelocity;
        float _verticalVelocity;
        Transform _camera;

        public Vector3 PlanarVelocity => _planarVelocity;
        public float HorizontalSpeed => new Vector3(_planarVelocity.x, 0f, _planarVelocity.z).magnitude;
        public bool IsGrounded { get; private set; }
        public bool IsMoving { get; private set; }
        public bool IsSprinting { get; private set; }
        public float NormalizedSpeed { get; private set; }

        public void SetCamera(Transform cameraTransform)
        {
            _camera = cameraTransform;
        }

        void Awake()
        {
            _controller = GetComponent<CharacterController>();
            _controller.minMoveDistance = 0f;
            _controller.skinWidth = 0.04f;
            if (_controller.stepOffset > _controller.height)
            {
                _controller.stepOffset = Mathf.Max(0.1f, _controller.height * 0.2f);
            }
        }

        public void Tick(Vector2 moveInput, bool walk, bool sprint, float dt)
        {
            if (dt <= 0f)
            {
                return;
            }

            IsGrounded = _controller.isGrounded;
            if (IsGrounded && _verticalVelocity < 0f)
            {
                _verticalVelocity = groundedStick;
            }
            else
            {
                _verticalVelocity += gravity * dt;
            }

            Vector3 wish = CameraRelative(moveInput);
            float speed = runSpeed;
            if (walk && !sprint)
            {
                speed = walkSpeed;
            }
            else if (sprint)
            {
                speed = sprintSpeed;
            }

            Vector3 wishVel = wish * speed;
            float rate = wish.sqrMagnitude > 0.0001f ? acceleration : deceleration;
            _planarVelocity = Vector3.MoveTowards(_planarVelocity, wishVel, rate * dt);

            Vector3 motion = _planarVelocity;
            motion.y = _verticalVelocity;
            _controller.Move(motion * dt);

            IsMoving = _planarVelocity.sqrMagnitude > 0.04f;
            IsSprinting = sprint && IsMoving && speed >= sprintSpeed - 0.01f;
            NormalizedSpeed = Mathf.Clamp01(HorizontalSpeed / Mathf.Max(0.01f, sprintSpeed));

            if (wish.sqrMagnitude > 0.0001f)
            {
                Quaternion target = Quaternion.LookRotation(wish, Vector3.up);
                transform.rotation = Quaternion.RotateTowards(
                    transform.rotation,
                    target,
                    rotationDegreesPerSecond * dt);
            }

            if (transform.position.y < -12f)
            {
                Warp(new Vector3(2.6f, 1.4f, -13.4f), transform.rotation);
            }
        }

        public void Warp(Vector3 position, Quaternion rotation)
        {
            bool wasEnabled = _controller.enabled;
            _controller.enabled = false;
            transform.SetPositionAndRotation(position, rotation);
            _controller.enabled = wasEnabled;
            _planarVelocity = Vector3.zero;
            _verticalVelocity = groundedStick;
        }

        Vector3 CameraRelative(Vector2 input)
        {
            if (input.sqrMagnitude < 0.0001f)
            {
                return Vector3.zero;
            }

            Vector3 forward;
            Vector3 right;
            if (_camera != null)
            {
                forward = _camera.forward;
                right = _camera.right;
            }
            else
            {
                forward = transform.forward;
                right = transform.right;
            }

            forward.y = 0f;
            right.y = 0f;
            if (forward.sqrMagnitude < 0.0001f)
            {
                forward = Vector3.forward;
            }

            forward.Normalize();
            right.Normalize();
            Vector3 wish = forward * input.y + right * input.x;
            if (wish.sqrMagnitude > 1f)
            {
                wish.Normalize();
            }

            return wish;
        }
    }
}
