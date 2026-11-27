using System.Collections.Generic;

namespace Hearthroot.Core
{
    /// <summary>
    /// Documents the Phase 0 prototype set: 5 crops + seeds, 4 tools, wood/stone/fiber/copper.
    /// Coins are wallet currency, not an inventory item.
    /// </summary>
    public static class DefaultPrototypeIds
    {
        public static readonly string[] Crops =
        {
            GameIds.CropCarrot,
            GameIds.CropPotato,
            GameIds.CropTomato,
            GameIds.CropCorn,
            GameIds.CropStrawberry
        };

        public static readonly string[] Seeds =
        {
            GameIds.SeedCarrot,
            GameIds.SeedPotato,
            GameIds.SeedTomato,
            GameIds.SeedCorn,
            GameIds.SeedStrawberry
        };

        public static readonly string[] Tools =
        {
            GameIds.ToolHoeBasic,
            GameIds.ToolWateringCanBasic,
            GameIds.ToolAxeBasic,
            GameIds.ToolPickaxeBasic
        };

        public static readonly string[] Resources =
        {
            GameIds.ResourceWood,
            GameIds.ResourceStone,
            GameIds.ResourceFiber,
            GameIds.ResourceCopper
        };

        /// <summary>Conceptual only — use <c>Hearthroot.Economy.Wallet</c>, not <c>Inventory.TryAdd</c>.</summary>
        public const string Coins = GameIds.CurrencyCoins;

        public static IReadOnlyList<string> AllInventoryItemIds { get; }

        static DefaultPrototypeIds()
        {
            var all = new List<string>(Crops.Length + Seeds.Length + Tools.Length + Resources.Length);
            all.AddRange(Crops);
            all.AddRange(Seeds);
            all.AddRange(Tools);
            all.AddRange(Resources);
            AllInventoryItemIds = all.AsReadOnly();
        }
    }
}
