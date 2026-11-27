using Hearthroot.Items;
using UnityEngine;

namespace Hearthroot.Core
{
    /// <summary>
    /// Builds a playable item catalog in memory when no ScriptableObject database is present.
    /// </summary>
    public static class RuntimeItemFactory
    {
        public static ItemDatabase CreatePrototypeDatabase()
        {
            var database = ScriptableObject.CreateInstance<ItemDatabase>();
            database.name = "RuntimeItemDatabase";
            database.SetDefinitions(new ItemDefinition[]
            {
                Tool(GameIds.ToolHoeBasic, "Basic Hoe", ToolType.Hoe, 2f),
                Tool(GameIds.ToolWateringCanBasic, "Basic Watering Can", ToolType.WateringCan, 1f),
                Tool(GameIds.ToolAxeBasic, "Basic Axe", ToolType.Axe, 3f),
                Tool(GameIds.ToolPickaxeBasic, "Basic Pickaxe", ToolType.Pickaxe, 3f),
                Seed(GameIds.SeedCarrot, "Carrot Seeds", GameIds.CropCarrot, 4, 5, 10),
                Seed(GameIds.SeedPotato, "Potato Seeds", GameIds.CropPotato, 6, 10, 20),
                Seed(GameIds.SeedTomato, "Tomato Seeds", GameIds.CropTomato, 8, 20, 40),
                Seed(GameIds.SeedCorn, "Corn Seeds", GameIds.CropCorn, 12, 25, 55),
                Seed(GameIds.SeedStrawberry, "Strawberry Seeds", GameIds.CropStrawberry, 9, 40, 80),
                Item(GameIds.CropCarrot, "Carrot", ItemCategory.Crop, 20, 99),
                Item(GameIds.CropPotato, "Potato", ItemCategory.Crop, 30, 99),
                Item(GameIds.CropTomato, "Tomato", ItemCategory.Crop, 35, 99),
                Item(GameIds.CropCorn, "Corn", ItemCategory.Crop, 45, 99),
                Item(GameIds.CropStrawberry, "Strawberry", ItemCategory.Crop, 60, 99),
                Item(GameIds.ResourceWood, "Wood", ItemCategory.Resource, 5, 99),
                Item(GameIds.ResourceStone, "Stone", ItemCategory.Resource, 5, 99),
                Item(GameIds.ResourceFiber, "Fiber", ItemCategory.Resource, 3, 99),
                Item(GameIds.ResourceCopperOre, "Copper Ore", ItemCategory.Resource, 12, 99)
            });
            return database;
        }

        static ItemDefinition Item(string id, string name, ItemCategory category, int sell, int stack)
        {
            var def = ScriptableObject.CreateInstance<ItemDefinition>();
            def.name = id;
            def.Configure(id, name, category, ItemRarity.Common, stack, sell, sell * 2, true, true, false);
            return def;
        }

        static SeedDefinition Seed(string id, string name, string cropId, int days, int sell, int buy)
        {
            var def = ScriptableObject.CreateInstance<SeedDefinition>();
            def.name = id;
            def.Configure(id, name, ItemCategory.Seed, ItemRarity.Common, 99, sell, buy, true, true, false);
            def.ConfigureSeed(cropId, days);
            return def;
        }

        static ToolDefinition Tool(string id, string name, ToolType type, float stamina)
        {
            var def = ScriptableObject.CreateInstance<ToolDefinition>();
            def.name = id;
            def.Configure(id, name, ItemCategory.Tool, ItemRarity.Common, 1, 20, 80, true, true, false);
            def.ConfigureTool(type, stamina, 1);
            return def;
        }
    }
}
