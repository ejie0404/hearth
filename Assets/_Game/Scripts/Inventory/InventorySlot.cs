using System;
using Hearthroot.Items;

namespace Hearthroot.Inventory
{
    /// <summary>
    /// Single inventory slot. Empty when the contained stack has quantity 0.
    /// </summary>
    [Serializable]
    public sealed class InventorySlot
    {
        public ItemStack Stack;

        public bool IsEmpty => Stack == null || Stack.IsEmpty;

        public InventorySlot()
        {
            Stack = new ItemStack();
        }

        public InventorySlot(ItemStack stack)
        {
            Stack = stack != null ? stack.Clone() : new ItemStack();
        }

        /// <summary>Adds into this slot. Returns quantity that did not fit.</summary>
        public int TryAdd(ItemStack incoming, int maxStack)
        {
            if (incoming == null || incoming.IsEmpty)
                return 0;

            EnsureStack();
            int cap = maxStack < 1 ? 1 : maxStack;

            if (IsEmpty)
            {
                int put = incoming.Quantity < cap ? incoming.Quantity : cap;
                Stack.ItemId = incoming.ItemId;
                Stack.Quality = incoming.Quality;
                Stack.Metadata = incoming.Metadata ?? string.Empty;
                Stack.Quantity = put;
                return incoming.Quantity - put;
            }

            if (!Stack.CanStackWith(incoming))
                return incoming.Quantity;

            int space = cap - Stack.Quantity;
            if (space <= 0)
                return incoming.Quantity;

            int added = incoming.Quantity < space ? incoming.Quantity : space;
            Stack.Quantity += added;
            return incoming.Quantity - added;
        }

        /// <summary>Removes up to <paramref name="quantity"/>. Returns the amount actually removed.</summary>
        public int Remove(int quantity)
        {
            EnsureStack();
            if (IsEmpty || quantity <= 0)
                return 0;

            int removed = quantity < Stack.Quantity ? quantity : Stack.Quantity;
            Stack.Quantity -= removed;
            if (Stack.Quantity <= 0)
                Clear();
            return removed;
        }

        public void Set(ItemStack stack)
        {
            Stack = stack != null ? stack.Clone() : new ItemStack();
        }

        public void Clear()
        {
            EnsureStack();
            Stack.Clear();
        }

        private void EnsureStack()
        {
            if (Stack == null)
                Stack = new ItemStack();
        }
    }
}
