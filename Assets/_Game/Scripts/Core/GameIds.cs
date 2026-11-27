namespace Hearthroot.Core
{
    /// <summary>
    /// Canonical dotted item ids for the Phase 0 prototype catalog.
    /// </summary>
    public static class GameIds
    {
        public const string CropCarrot = "crop.carrot";
        public const string CropPotato = "crop.potato";
        public const string CropTomato = "crop.tomato";
        public const string CropCorn = "crop.corn";
        public const string CropWheat = "crop.wheat";
        public const string CropStrawberry = "crop.strawberry";

        public const string SeedCarrot = "seed.carrot";
        public const string SeedPotato = "seed.potato";
        public const string SeedTomato = "seed.tomato";
        public const string SeedCorn = "seed.corn";
        public const string SeedWheat = "seed.wheat";
        public const string SeedStrawberry = "seed.strawberry";

        public const string ResourceWood = "resource.wood";
        public const string ResourceStone = "resource.stone";
        public const string ResourceFiber = "resource.fiber";
        public const string ResourceCopper = "resource.copper";
        public const string ResourceCopperOre = "resource.copper_ore";

        public const string ToolHoeBasic = "tool.hoe.basic";
        public const string ToolWateringCanBasic = "tool.watering_can.basic";
        public const string ToolAxeBasic = "tool.axe.basic";
        public const string ToolPickaxeBasic = "tool.pickaxe.basic";

        /// <summary>Conceptual currency id. Persisted on the wallet, never as an inventory stack.</summary>
        public const string CurrencyCoins = "currency.coins";
    }
}
