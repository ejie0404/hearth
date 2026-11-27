#if UNITY_EDITOR || DEVELOPMENT_BUILD
using Hearthroot.Core;
using Hearthroot.Economy;
using Hearthroot.Player;
using UnityEngine;

namespace Hearthroot.DebugTools
{
    /// <summary>
    /// Development cheats. Compiled out of release player builds.
    /// F1 overlay. Never ship these to production users.
    /// </summary>
    public sealed class DevCheats : MonoBehaviour
    {
        bool _showHelp;

        void Update()
        {
#if ENABLE_INPUT_SYSTEM
            var kb = UnityEngine.InputSystem.Keyboard.current;
            if (kb != null)
            {
                if (kb.f1Key.wasPressedThisFrame) _showHelp = !_showHelp;
                if (kb.f2Key.wasPressedThisFrame) GiveCoins(100);
                if (kb.f3Key.wasPressedThisFrame) AdvanceDay();
                if (kb.f4Key.wasPressedThisFrame) RestoreStamina();
                if (kb.f6Key.wasPressedThisFrame) TeleportOrigin();
                return;
            }
#endif
#if ENABLE_LEGACY_INPUT_MANAGER
            if (Input.GetKeyDown(KeyCode.F1)) _showHelp = !_showHelp;
            if (Input.GetKeyDown(KeyCode.F2)) GiveCoins(100);
            if (Input.GetKeyDown(KeyCode.F3)) AdvanceDay();
            if (Input.GetKeyDown(KeyCode.F4)) RestoreStamina();
            if (Input.GetKeyDown(KeyCode.F6)) TeleportOrigin();
#endif
        }

        void OnGUI()
        {
            if (!_showHelp)
            {
                return;
            }

            const int width = 420;
            var rect = new Rect(16f, 16f, width, 210f);
            GUI.Box(rect, "Hearthroot Dev Cheats");
            GUI.Label(new Rect(28f, 48f, width - 24f, 160f),
                "F1  toggle this overlay\n" +
                "F2  +100 coins\n" +
                "F3  advance day\n" +
                "F4  restore stamina\n" +
                "F5  save   F9 load\n" +
                "F6  teleport to origin\n" +
                "These keys are stripped from release builds.");
        }

        static void GiveCoins(int amount)
        {
            if (GameServices.TryGet(out Wallet wallet) && wallet != null)
            {
                wallet.Add(amount);
                PrototypeHud.Toast("+" + amount + " coins");
            }
        }

        static void AdvanceDay()
        {
            ExternalServiceHub.AdvanceDay();
            RestoreStamina();
            PrototypeHud.Toast("Day advanced.");
        }

        static void RestoreStamina()
        {
            var player = Object.FindObjectOfType<PlayerStamina>();
            if (player != null)
            {
                player.RestoreFull();
            }
        }

        static void TeleportOrigin()
        {
            var motor = Object.FindObjectOfType<PlayerMotor>();
            if (motor != null)
            {
                motor.Warp(new Vector3(2.6f, 0.1f, -13.4f), Quaternion.identity);
                PrototypeHud.Toast("Teleported home.");
            }
        }
    }
}
#endif
