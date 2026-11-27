using System;
using System.Collections.Generic;
using Hearthroot.Core.Events;
using Hearthroot.Core.Logging;
using Hearthroot.Core.Quality;
using Hearthroot.Items;
using Hearthroot.Saving;

namespace Hearthroot.Inventory
{
    /// <summary>
    /// Slot-based inventory logic. No UI. Never silently destroys items that do not fit.
    /// </summary>
    [Serializable]
    public sealed class Inventory : ISaveable
    {
        public const int DefaultCapacity = 36;

        public InventorySlot[] Slots;

        [NonSerialized] private readonly List<ItemStack> _restoreOverflow = new List<ItemStack>();

        public int Size => Slots != null ? Slots.Length : 0;

        /// <summary>Items that could not fit during the last <see cref="Restore"/>.</summary>
        public IReadOnlyList<ItemStack> RestoreOverflow => _restoreOverflow;

        public Inventory() : this(DefaultCapacity)
        {
        }

        public Inventory(int size)
        {
            int capacity = size < 1 ? DefaultCapacity : size;
            Slots = new InventorySlot[capacity];
            for (int i = 0; i < capacity; i++)
                Slots[i] = new InventorySlot();
        }

        public InventorySlot GetSlot(int index)
        {
            if (!IsValidIndex(index))
                return null;
            EnsureSlot(index);
            return Slots[index];
        }

        public bool TryAdd(string itemId, int quantity, ItemQuality quality)
        {
            return TryAdd(itemId, quantity, quality, out _);
        }

        public bool TryAdd(string itemId, int quantity, ItemQuality quality, out int remaining)
        {
            return TryAdd(new ItemStack(itemId, quantity, quality), out remaining);
        }

        public bool TryAdd(ItemStack stack, out int remaining)
        {
            remaining = 0;
            EnsureSlots();

            if (stack == null || stack.IsEmpty)
                return true;

            if (string.IsNullOrWhiteSpace(stack.ItemId))
            {
                GameLog.Warning("TryAdd rejected an item stack with an empty id.");
                remaining = stack.Quantity;
                return false;
            }

            int maxStack = ItemCatalog.GetMaxStackOrFallback(stack.ItemId);
            int toAdd = stack.Quantity;

            for (int i = 0; i < Slots.Length && toAdd > 0; i++)
            {
                EnsureSlot(i);
                InventorySlot slot = Slots[i];
                if (slot.IsEmpty || !slot.Stack.CanStackWith(stack))
                    continue;
                toAdd = slot.TryAdd(CopyWithQuantity(stack, toAdd), maxStack);
            }

            for (int i = 0; i < Slots.Length && toAdd > 0; i++)
            {
                EnsureSlot(i);
                InventorySlot slot = Slots[i];
                if (!slot.IsEmpty)
                    continue;
                toAdd = slot.TryAdd(CopyWithQuantity(stack, toAdd), maxStack);
            }

            remaining = toAdd;
            if (toAdd != stack.Quantity)
                GameEvents.RaiseInventoryChanged();

            if (toAdd > 0)
                GameLog.Warning($"Inventory full. Could not add {toAdd} x '{stack.ItemId}'. Item was not destroyed.");

            return toAdd == 0;
        }

        public bool TryRemove(string itemId, int quantity)
        {
            return TryRemove(itemId, quantity, null);
        }

        public bool TryRemove(string itemId, int quantity, ItemQuality? quality)
        {
            if (string.IsNullOrWhiteSpace(itemId) || quantity <= 0)
                return false;

            if (CountOf(itemId, quality) < quantity)
                return false;

            int remaining = quantity;
            for (int i = 0; i < Size && remaining > 0; i++)
            {
                EnsureSlot(i);
                InventorySlot slot = Slots[i];
                if (slot.IsEmpty || slot.Stack.ItemId != itemId)
                    continue;
                if (quality.HasValue && slot.Stack.Quality != quality.Value)
                    continue;
                remaining -= slot.Remove(remaining);
            }

            GameEvents.RaiseInventoryChanged();
            return true;
        }

        public bool Has(string itemId, int quantity = 1)
        {
            return CountOf(itemId) >= quantity;
        }

        public int CountOf(string itemId)
        {
            return CountOf(itemId, null);
        }

        public int CountOf(string itemId, ItemQuality? quality)
        {
            if (string.IsNullOrWhiteSpace(itemId))
                return 0;

            EnsureSlots();
            int total = 0;
            for (int i = 0; i < Slots.Length; i++)
            {
                EnsureSlot(i);
                InventorySlot slot = Slots[i];
                if (slot.IsEmpty || slot.Stack.ItemId != itemId)
                    continue;
                if (quality.HasValue && slot.Stack.Quality != quality.Value)
                    continue;
                total += slot.Stack.Quantity;
            }

            return total;
        }

        public bool Move(int from, int to)
        {
            if (!IsValidIndex(from) || !IsValidIndex(to))
                return false;
            if (from == to)
                return true;

            EnsureSlot(from);
            EnsureSlot(to);
            InventorySlot source = Slots[from];
            InventorySlot dest = Slots[to];

            if (source.IsEmpty)
                return true;

            if (dest.IsEmpty)
            {
                dest.Set(source.Stack);
                source.Clear();
                GameEvents.RaiseInventoryChanged();
                return true;
            }

            if (source.Stack.CanStackWith(dest.Stack))
            {
                int max = ItemCatalog.GetMaxStackOrFallback(source.Stack.ItemId);
                int leftover = dest.TryAdd(source.Stack, max);
                if (leftover <= 0)
                    source.Clear();
                else
                    source.Stack.Quantity = leftover;
                GameEvents.RaiseInventoryChanged();
                return true;
            }

            ItemStack temp = source.Stack.Clone();
            source.Set(dest.Stack);
            dest.Set(temp);
            GameEvents.RaiseInventoryChanged();
            return true;
        }

        public bool Split(int from, int to, int quantity)
        {
            if (!IsValidIndex(from) || !IsValidIndex(to) || from == to || quantity <= 0)
                return false;

            EnsureSlot(from);
            EnsureSlot(to);
            InventorySlot source = Slots[from];
            InventorySlot dest = Slots[to];

            if (source.IsEmpty || source.Stack.Quantity <= quantity)
                return false;

            var moving = new ItemStack(source.Stack.ItemId, quantity, source.Stack.Quality, source.Stack.Metadata);

            if (dest.IsEmpty)
            {
                dest.Set(moving);
                source.Remove(quantity);
                GameEvents.RaiseInventoryChanged();
                return true;
            }

            if (!dest.Stack.CanStackWith(moving))
                return false;

            int leftover = dest.TryAdd(moving, ItemCatalog.GetMaxStackOrFallback(moving.ItemId));
            int moved = quantity - leftover;
            if (moved <= 0)
                return false;

            source.Remove(moved);
            GameEvents.RaiseInventoryChanged();
            return true;
        }

        public void SortByCategory()
        {
            EnsureSlots();
            Array.Sort(Slots, CompareSlots);
            GameEvents.RaiseInventoryChanged();
        }

        public int FindFirst(string itemId)
        {
            if (string.IsNullOrWhiteSpace(itemId))
                return -1;

            EnsureSlots();
            for (int i = 0; i < Slots.Length; i++)
            {
                EnsureSlot(i);
                if (!Slots[i].IsEmpty && Slots[i].Stack.ItemId == itemId)
                    return i;
            }

            return -1;
        }

        public int FindFirst(Predicate<InventorySlot> match)
        {
            if (match == null)
                return -1;

            EnsureSlots();
            for (int i = 0; i < Slots.Length; i++)
            {
                EnsureSlot(i);
                if (match(Slots[i]))
                    return i;
            }

            return -1;
        }

        public void Capture(GameSaveData data)
        {
            if (data == null)
            {
                GameLog.Error("Inventory.Capture received null GameSaveData.");
                return;
            }

            if (data.Inventory == null)
                data.Inventory = new InventorySaveData();

            EnsureSlots();
            data.Inventory.Slots = new ItemStack[Slots.Length];
            for (int i = 0; i < Slots.Length; i++)
            {
                EnsureSlot(i);
                data.Inventory.Slots[i] = Slots[i].Stack.Clone();
            }
        }

        public void Restore(GameSaveData data)
        {
            _restoreOverflow.Clear();
            EnsureSlots();

            if (data == null || data.Inventory == null || data.Inventory.Slots == null)
            {
                GameLog.Warning("Inventory save missing; leaving current contents unchanged.");
                return;
            }

            ItemStack[] saved = data.Inventory.Slots;
            int common = saved.Length < Slots.Length ? saved.Length : Slots.Length;

            for (int i = 0; i < common; i++)
            {
                EnsureSlot(i);
                ItemStack stack = saved[i];
                Slots[i].Set(stack != null ? stack : new ItemStack());
            }

            for (int i = common; i < Slots.Length; i++)
            {
                EnsureSlot(i);
                Slots[i].Clear();
            }

            for (int i = common; i < saved.Length; i++)
            {
                ItemStack extra = saved[i];
                if (extra == null || extra.IsEmpty)
                    continue;

                if (TryAdd(extra.Clone(), out int remaining) && remaining <= 0)
                    continue;

                int leftover = remaining > 0 ? remaining : extra.Quantity;
                _restoreOverflow.Add(new ItemStack(extra.ItemId, leftover, extra.Quality, extra.Metadata));
                GameLog.Error(
                    $"Inventory restore could not fit {leftover} x '{extra.ItemId}'. Item was preserved in RestoreOverflow.");
            }

            GameEvents.RaiseInventoryChanged();
        }

        private bool IsValidIndex(int index)
        {
            return index >= 0 && index < Size;
        }

        private void EnsureSlots()
        {
            if (Slots == null)
                Slots = Array.Empty<InventorySlot>();

            for (int i = 0; i < Slots.Length; i++)
                EnsureSlot(i);
        }

        private void EnsureSlot(int index)
        {
            if (Slots[index] == null)
                Slots[index] = new InventorySlot();
        }

        private static ItemStack CopyWithQuantity(ItemStack source, int quantity)
        {
            return new ItemStack(source.ItemId, quantity, source.Quality, source.Metadata);
        }

        private static int CompareSlots(InventorySlot a, InventorySlot b)
        {
            bool aEmpty = a == null || a.IsEmpty;
            bool bEmpty = b == null || b.IsEmpty;
            if (aEmpty && bEmpty)
                return 0;
            if (aEmpty)
                return 1;
            if (bEmpty)
                return -1;

            bool knownA = ItemCatalog.TryGetCategory(a.Stack.ItemId, out ItemCategory catA);
            bool knownB = ItemCatalog.TryGetCategory(b.Stack.ItemId, out ItemCategory catB);
            if (knownA != knownB)
                return knownA ? -1 : 1;

            int catCompare = (knownA ? (int)catA : int.MaxValue).CompareTo(knownB ? (int)catB : int.MaxValue);
            if (catCompare != 0)
                return catCompare;

            int idCompare = string.CompareOrdinal(a.Stack.ItemId, b.Stack.ItemId);
            if (idCompare != 0)
                return idCompare;

            int qualityCompare = a.Stack.Quality.CompareTo(b.Stack.Quality);
            if (qualityCompare != 0)
                return qualityCompare;

            return b.Stack.Quantity.CompareTo(a.Stack.Quantity);
        }
    }
}
