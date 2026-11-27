using Hearthroot.Core.Quality;
using Hearthroot.Core.Time;
using Hearthroot.Economy;
using Hearthroot.Inventory;
using Hearthroot.Items;

namespace Hearthroot.Core
{
    /// <summary>
    /// Display-facing adapter over <see cref="GameServices"/>.
    /// HUD and interactables talk to this instead of reaching into every system.
    /// </summary>
    public static class ExternalServiceHub
    {
        public static TimeReadout ReadTime()
        {
            if (!GameServices.TryGet(out GameTimeService time) || time == null)
            {
                return TimeReadout.Unknown;
            }

            return new TimeReadout(time.DayIndex, time.Hour, time.Minute, time.Season, time.Phase);
        }

        public static int GetCoins()
        {
            return GameServices.TryGet(out Wallet wallet) && wallet != null ? wallet.Coins : 0;
        }

        public static bool TryAddItem(string itemId, int quantity, ItemQuality quality = ItemQuality.Common)
        {
            if (!GameServices.TryGet(out Hearthroot.Inventory.Inventory inventory) || inventory == null)
            {
                return false;
            }

            return inventory.TryAdd(itemId, quantity, quality);
        }

        public static bool TryReadSlots(out ItemStackView[] slots)
        {
            if (!GameServices.TryGet(out Hearthroot.Inventory.Inventory inventory) || inventory == null)
            {
                slots = System.Array.Empty<ItemStackView>();
                return false;
            }

            slots = new ItemStackView[inventory.Size];
            for (int i = 0; i < inventory.Size; i++)
            {
                InventorySlot slot = inventory.GetSlot(i);
                if (slot == null || slot.IsEmpty || slot.Stack == null)
                {
                    slots[i] = default;
                    continue;
                }

                slots[i] = new ItemStackView(slot.Stack.ItemId, slot.Stack.Quantity);
            }

            return true;
        }

        public static string GetItemDisplayName(string itemId)
        {
            if (ItemCatalog.TryGet(itemId, out ItemDefinition definition) && definition != null)
            {
                return string.IsNullOrEmpty(definition.DisplayName) ? itemId : definition.DisplayName;
            }

            return itemId ?? string.Empty;
        }

        public static void AdvanceDay()
        {
            if (GameServices.TryGet(out GameTimeService time) && time != null)
            {
                time.AdvanceDay();
            }
        }
    }

    public readonly struct TimeReadout
    {
        public readonly int DayIndex;
        public readonly int Hour;
        public readonly int Minute;
        public readonly Season Season;
        public readonly DayPhase Phase;
        public readonly bool Valid;

        public static TimeReadout Unknown => default;

        public TimeReadout(int dayIndex, int hour, int minute, Season season, DayPhase phase)
        {
            DayIndex = dayIndex;
            Hour = hour;
            Minute = minute;
            Season = season;
            Phase = phase;
            Valid = true;
        }

        public string ToDisplay()
        {
            if (!Valid)
            {
                return "Day --  --:--";
            }

            return $"Day {DayIndex + 1}  {Hour:00}:{Minute:00}  {Season}  {Phase}";
        }
    }

    public readonly struct ItemStackView
    {
        public readonly string Id;
        public readonly int Count;

        public ItemStackView(string id, int count)
        {
            Id = id ?? string.Empty;
            Count = count;
        }
    }
}
