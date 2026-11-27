using UnityEngine;

namespace Hearthroot.Player
{
    /// <summary>
    /// Shared pause / inventory / cursor state for the local prototype.
    /// </summary>
    public static class GameplaySession
    {
        public static bool Paused;
        public static bool InventoryOpen;

        public static bool BlocksGameplay => Paused || InventoryOpen;
        public static bool CaptureCursor => !Paused && !InventoryOpen;

        public static void ApplyCursor()
        {
            bool capture = CaptureCursor;
            Cursor.lockState = capture ? CursorLockMode.Locked : CursorLockMode.None;
            Cursor.visible = !capture;
        }

        public static void TogglePause()
        {
            Paused = !Paused;
            if (Paused)
            {
                InventoryOpen = false;
            }

            ApplyCursor();
        }

        public static void ToggleInventory()
        {
            if (Paused)
            {
                return;
            }

            InventoryOpen = !InventoryOpen;
            ApplyCursor();
        }

        public static void ResetSession()
        {
            Paused = false;
            InventoryOpen = false;
            ApplyCursor();
        }
    }
}
