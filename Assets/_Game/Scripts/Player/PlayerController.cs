using Hearthroot.Camera;
using Hearthroot.Core;
using Hearthroot.Interaction;
using UnityEngine;

namespace Hearthroot.Player
{
    /// <summary>
    /// Thin player orchestrator. Movement, look, interact, tool stub, and menus.
    /// </summary>
    [DefaultExecutionOrder(0)]
    [DisallowMultipleComponent]
    public sealed class PlayerController : MonoBehaviour
    {
        [SerializeField] float toolStaminaCost = 2f;

        PlayerInputReader _input;
        PlayerMotor _motor;
        PlayerStamina _stamina;
        PlayerAnimatorDriver _animator;
        PlayerHotbarBinder _hotbar;
        PlayerInteractor _interactor;
        ThirdPersonCamera _camera;

        public PlayerInputReader InputReader => _input;
        public PlayerMotor Motor => _motor;
        public PlayerStamina Stamina => _stamina;
        public PlayerHotbarBinder Hotbar => _hotbar;
        public PlayerInteractor Interactor => _interactor;
        public ThirdPersonCamera CameraRig => _camera;

        void Awake()
        {
            _input = GetComponent<PlayerInputReader>();
            _motor = GetComponent<PlayerMotor>();
            _stamina = GetComponent<PlayerStamina>();
            _animator = GetComponent<PlayerAnimatorDriver>();
            _hotbar = GetComponent<PlayerHotbarBinder>();
            _interactor = GetComponent<PlayerInteractor>();
            if (_camera == null)
            {
                _camera = FindObjectOfType<ThirdPersonCamera>();
            }

            if (_motor != null && _camera != null)
            {
                _motor.SetCamera(_camera.transform);
            }
        }

        void Update()
        {
            if (_input == null)
            {
                return;
            }

            FrameInput frame = _input.Current;
            float dt = Time.deltaTime;

            if (frame.Pause)
            {
                GameplaySession.TogglePause();
                if (GameplaySession.Paused)
                {
                    PrototypeHud.ShowInventory(false);
                }
            }

            if (frame.ToggleInventory)
            {
                GameplaySession.ToggleInventory();
                if (GameplaySession.InventoryOpen)
                {
                    PrototypeHud.ShowInventory(true);
                }
                else
                {
                    PrototypeHud.ShowInventory(false);
                }
            }

            if (frame.Hotbar > 0)
            {
                _hotbar.SelectHotbarKey(frame.Hotbar);
            }

            if (frame.Map)
            {
                Debug.Log("[Hearthroot] Map overlay is a stub.");
                PrototypeHud.Toast("Map — coming later.");
            }

            if (frame.Quest)
            {
                Debug.Log("[Hearthroot] Quest log is a stub.");
                PrototypeHud.Toast("Quest log — coming later.");
            }

            if (frame.Save)
            {
                GameBootstrap.SaveSlot("slot0");
            }

            if (frame.Load)
            {
                GameBootstrap.LoadSlot("slot0");
            }

            bool blocked = GameplaySession.BlocksGameplay;
            bool sprintRequested = !blocked && frame.Sprint && _stamina != null && _stamina.CanSprint;
            bool walking = !blocked && frame.Walk;
            Vector2 move = blocked ? Vector2.zero : frame.Move;
            bool draining = sprintRequested && move.sqrMagnitude > 0.01f;

            if (_motor != null)
            {
                _motor.Tick(move, walking, sprintRequested, dt);
            }

            if (_stamina != null)
            {
                _stamina.Tick(dt, draining);
            }

            if (!blocked && frame.Interact && _interactor != null)
            {
                _interactor.TryInteract();
            }

            if (!blocked && GameplaySession.CaptureCursor && frame.UseTool)
            {
                UseTool();
            }

            if (_animator != null)
            {
                _animator.Tick(_motor, dt);
            }
        }

        public void BindCamera(ThirdPersonCamera camera)
        {
            _camera = camera;
            if (_motor != null && camera != null)
            {
                _motor.SetCamera(camera.transform);
            }
        }

        void UseTool()
        {
            if (_stamina != null && !_stamina.TryConsume(toolStaminaCost))
            {
                PrototypeHud.Toast("Too tired.");
                return;
            }

            if (_animator != null)
            {
                _animator.PlayToolSwing();
            }

            if (_camera != null)
            {
                _camera.Nudge();
            }

            int slot = _hotbar != null ? _hotbar.SelectedIndex : 0;
            IToolUsable usable = _interactor != null ? _interactor.FindToolUsable() : null;
            if (usable != null && usable.CanUseTool(_interactor, slot))
            {
                usable.UseTool(_interactor, slot);
            }
        }
    }
}
