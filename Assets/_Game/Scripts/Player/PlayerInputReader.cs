using UnityEngine;

#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem;
#endif

namespace Hearthroot.Player
{
    /// <summary>
    /// Frame input snapshot. One-shots are true only on the frame they fire.
    /// </summary>
    public struct FrameInput
    {
        public Vector2 Move;
        public Vector2 Look;
        public float Zoom;
        public bool Sprint;
        public bool Walk;
        public bool Interact;
        public bool UseTool;
        public bool ToggleInventory;
        public bool Map;
        public bool Quest;
        public bool Pause;
        public bool Save;
        public bool Load;
        /// <summary>1-9 when a hotbar key is pressed this frame; 0 otherwise.</summary>
        public int Hotbar;
    }

    /// <summary>
    /// Reads WASD / mouse / hotkeys via Input System when present, else legacy Input.
    /// Compiles if Active Input Handling is Input System, Legacy, Both, or neither.
    /// </summary>
    [DefaultExecutionOrder(-200)]
    [DisallowMultipleComponent]
    public sealed class PlayerInputReader : MonoBehaviour
    {
        public FrameInput Current { get; private set; }

        [SerializeField] float inputSystemLookScale = 0.12f;
        [SerializeField] float inputSystemScrollScale = 0.01f;

        void Update()
        {
            Tick();
        }

        public void Tick()
        {
            FrameInput frame = default;

#if ENABLE_INPUT_SYSTEM
            if (TryReadInputSystem(ref frame))
            {
                Current = frame;
                return;
            }
#endif
#if ENABLE_LEGACY_INPUT_MANAGER
            ReadLegacy(ref frame);
#endif
            Current = frame;
        }

#if ENABLE_INPUT_SYSTEM
        bool TryReadInputSystem(ref FrameInput frame)
        {
            Keyboard kb = Keyboard.current;
            Mouse mouse = Mouse.current;
            if (kb == null && mouse == null)
            {
                return false;
            }

            if (kb != null)
            {
                Vector2 move = Vector2.zero;
                if (kb.wKey.isPressed) move.y += 1f;
                if (kb.sKey.isPressed) move.y -= 1f;
                if (kb.aKey.isPressed) move.x -= 1f;
                if (kb.dKey.isPressed) move.x += 1f;
                if (move.sqrMagnitude > 1f) move.Normalize();
                frame.Move = move;

                frame.Sprint = kb.leftShiftKey.isPressed || kb.rightShiftKey.isPressed;
                frame.Walk = kb.leftCtrlKey.isPressed || kb.rightCtrlKey.isPressed;
                frame.Interact = kb.eKey.wasPressedThisFrame;
                frame.ToggleInventory = kb.tabKey.wasPressedThisFrame;
                frame.Map = kb.mKey.wasPressedThisFrame;
                frame.Quest = kb.qKey.wasPressedThisFrame;
                frame.Pause = kb.escapeKey.wasPressedThisFrame;
                frame.Save = kb.f5Key.wasPressedThisFrame;
                frame.Load = kb.f9Key.wasPressedThisFrame;

                if (kb.digit1Key.wasPressedThisFrame) frame.Hotbar = 1;
                else if (kb.digit2Key.wasPressedThisFrame) frame.Hotbar = 2;
                else if (kb.digit3Key.wasPressedThisFrame) frame.Hotbar = 3;
                else if (kb.digit4Key.wasPressedThisFrame) frame.Hotbar = 4;
                else if (kb.digit5Key.wasPressedThisFrame) frame.Hotbar = 5;
                else if (kb.digit6Key.wasPressedThisFrame) frame.Hotbar = 6;
                else if (kb.digit7Key.wasPressedThisFrame) frame.Hotbar = 7;
                else if (kb.digit8Key.wasPressedThisFrame) frame.Hotbar = 8;
                else if (kb.digit9Key.wasPressedThisFrame) frame.Hotbar = 9;
            }

            if (mouse != null)
            {
                frame.Look = mouse.delta.ReadValue() * inputSystemLookScale;
                frame.Zoom = mouse.scroll.ReadValue().y * inputSystemScrollScale;
                frame.UseTool = mouse.leftButton.wasPressedThisFrame;
            }

            return true;
        }
#endif

#if ENABLE_LEGACY_INPUT_MANAGER
        static void ReadLegacy(ref FrameInput frame)
        {
            Vector2 move = Vector2.zero;
            if (Input.GetKey(KeyCode.W)) move.y += 1f;
            if (Input.GetKey(KeyCode.S)) move.y -= 1f;
            if (Input.GetKey(KeyCode.A)) move.x -= 1f;
            if (Input.GetKey(KeyCode.D)) move.x += 1f;
            if (move.sqrMagnitude > 1f) move.Normalize();
            frame.Move = move;

            frame.Look = new Vector2(Input.GetAxisRaw("Mouse X"), Input.GetAxisRaw("Mouse Y"));
            frame.Zoom = Input.mouseScrollDelta.y;
            frame.Sprint = Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
            frame.Walk = Input.GetKey(KeyCode.LeftControl) || Input.GetKey(KeyCode.RightControl);
            frame.Interact = Input.GetKeyDown(KeyCode.E);
            frame.UseTool = Input.GetMouseButtonDown(0);
            frame.ToggleInventory = Input.GetKeyDown(KeyCode.Tab);
            frame.Map = Input.GetKeyDown(KeyCode.M);
            frame.Quest = Input.GetKeyDown(KeyCode.Q);
            frame.Pause = Input.GetKeyDown(KeyCode.Escape);
            frame.Save = Input.GetKeyDown(KeyCode.F5);
            frame.Load = Input.GetKeyDown(KeyCode.F9);

            if (Input.GetKeyDown(KeyCode.Alpha1)) frame.Hotbar = 1;
            else if (Input.GetKeyDown(KeyCode.Alpha2)) frame.Hotbar = 2;
            else if (Input.GetKeyDown(KeyCode.Alpha3)) frame.Hotbar = 3;
            else if (Input.GetKeyDown(KeyCode.Alpha4)) frame.Hotbar = 4;
            else if (Input.GetKeyDown(KeyCode.Alpha5)) frame.Hotbar = 5;
            else if (Input.GetKeyDown(KeyCode.Alpha6)) frame.Hotbar = 6;
            else if (Input.GetKeyDown(KeyCode.Alpha7)) frame.Hotbar = 7;
            else if (Input.GetKeyDown(KeyCode.Alpha8)) frame.Hotbar = 8;
            else if (Input.GetKeyDown(KeyCode.Alpha9)) frame.Hotbar = 9;
        }
#endif
    }
}
