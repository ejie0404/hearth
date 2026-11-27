using System;
using Hearthroot.Core;
using UnityEngine;

namespace Hearthroot.Player
{
    /// <summary>
    /// Maps keys 1-9 to hotbar indices 0-8.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class PlayerHotbarBinder : MonoBehaviour
    {
        public const int SlotCount = 9;

        [SerializeField] int selectedIndex;

        public int SelectedIndex => selectedIndex;

        public event Action<int> SelectionChanged;

        public void Select(int index)
        {
            int next = Mathf.Clamp(index, 0, SlotCount - 1);
            if (next == selectedIndex)
            {
                return;
            }

            selectedIndex = next;
            if (GameServices.TryGet(out Hearthroot.Inventory.Hotbar hotbar) && hotbar != null)
            {
                hotbar.Select(selectedIndex);
            }

            SelectionChanged?.Invoke(selectedIndex);
        }

        public void SelectHotbarKey(int hotbarNumber)
        {
            if (hotbarNumber < 1 || hotbarNumber > SlotCount)
            {
                return;
            }

            Select(hotbarNumber - 1);
        }
    }
}
