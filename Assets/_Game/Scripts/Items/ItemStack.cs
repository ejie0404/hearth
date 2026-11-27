using System;
using Hearthroot.Core.Logging;
using Hearthroot.Core.Quality;

namespace Hearthroot.Items
{
    /// <summary>
    /// Runtime stack. Identity is item id + quality + metadata, never the display name.
    /// </summary>
    [Serializable]
    public sealed class ItemStack
    {
        public string ItemId;
        public int Quantity;
        public ItemQuality Quality;
        public string Metadata;

        public bool IsEmpty => Quantity <= 0 || string.IsNullOrEmpty(ItemId);

        public ItemStack()
        {
            ItemId = string.Empty;
            Metadata = string.Empty;
        }

        public ItemStack(string itemId, int quantity, ItemQuality quality = ItemQuality.Common, string metadata = "")
        {
            ItemId = itemId ?? string.Empty;
            Quantity = quantity < 0 ? 0 : quantity;
            Quality = quality;
            Metadata = metadata ?? string.Empty;
        }

        public bool CanStackWith(ItemStack other)
        {
            if (other == null || IsEmpty || other.IsEmpty)
                return false;

            return string.Equals(ItemId, other.ItemId, StringComparison.Ordinal)
                   && Quality == other.Quality
                   && string.Equals(Metadata ?? string.Empty, other.Metadata ?? string.Empty, StringComparison.Ordinal);
        }

        /// <summary>Removes <paramref name="quantity"/> from this stack and returns the taken portion.</summary>
        public ItemStack Split(int quantity)
        {
            if (IsEmpty || quantity <= 0)
                return new ItemStack();

            int taken = quantity >= Quantity ? Quantity : quantity;
            var split = new ItemStack(ItemId, taken, Quality, Metadata);
            Quantity -= taken;
            if (Quantity <= 0)
                Clear();
            return split;
        }

        /// <summary>
        /// Clamps quantity to the definition max stack.
        /// Returns excess instead of destroying it.
        /// </summary>
        public int ClampToMax(ItemDefinition definition)
        {
            if (definition == null)
            {
                GameLog.Warning($"ClampToMax skipped for '{ItemId}'; definition is null.");
                return 0;
            }

            int max = definition.MaxStack;
            if (Quantity <= max)
                return 0;

            int excess = Quantity - max;
            Quantity = max;
            return excess;
        }

        public void Clear()
        {
            ItemId = string.Empty;
            Quantity = 0;
            Quality = ItemQuality.Common;
            Metadata = string.Empty;
        }

        public ItemStack Clone()
        {
            return new ItemStack(ItemId, Quantity, Quality, Metadata);
        }

        public override string ToString()
        {
            return IsEmpty ? "(empty)" : $"{ItemId} x{Quantity} ({Quality})";
        }
    }
}
