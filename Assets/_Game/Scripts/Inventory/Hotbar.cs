using Hearthroot.Core.Logging;
using Hearthroot.Items;
using Hearthroot.Saving;

namespace Hearthroot.Inventory
{
    /// <summary>
    /// View over the first N inventory slots (default 0-8). Selection only; no separate item storage.
    /// </summary>
    public sealed class Hotbar : ISaveable
    {
        public const int DefaultSlotCount = 9;

        private readonly Inventory _inventory;
        private readonly int _startIndex;
        private readonly int _slotCount;
        private int _selectedIndex;

        public int SlotCount => _slotCount;
        public int SelectedIndex => _selectedIndex;
        public ItemStack SelectedStack => GetStack(_selectedIndex);

        public Hotbar(Inventory inventory, int startIndex = 0, int slotCount = DefaultSlotCount)
        {
            _inventory = inventory ?? throw new System.ArgumentNullException(nameof(inventory));
            _startIndex = startIndex < 0 ? 0 : startIndex;
            _slotCount = slotCount < 1 ? DefaultSlotCount : slotCount;
            _selectedIndex = 0;
        }

        public void Select(int index)
        {
            if (index < 0 || index >= _slotCount)
            {
                GameLog.Warning($"Hotbar select index {index} is out of range 0-{_slotCount - 1}.");
                return;
            }

            _selectedIndex = index;
        }

        public InventorySlot GetSlot(int hotbarIndex)
        {
            if (hotbarIndex < 0 || hotbarIndex >= _slotCount)
                return null;
            return _inventory.GetSlot(_startIndex + hotbarIndex);
        }

        public ItemStack GetStack(int hotbarIndex)
        {
            InventorySlot slot = GetSlot(hotbarIndex);
            return slot != null ? slot.Stack : new ItemStack();
        }

        public void Capture(GameSaveData data)
        {
            if (data == null)
            {
                GameLog.Error("Hotbar.Capture received null GameSaveData.");
                return;
            }

            if (data.Inventory == null)
                data.Inventory = new InventorySaveData();

            data.Inventory.SelectedHotbarIndex = _selectedIndex;
        }

        public void Restore(GameSaveData data)
        {
            if (data == null || data.Inventory == null)
                return;

            int index = data.Inventory.SelectedHotbarIndex;
            if (index < 0 || index >= _slotCount)
                index = 0;
            _selectedIndex = index;
        }
    }
}
