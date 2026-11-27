#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEngine;
using Hearthroot.Crops;
using Hearthroot.Items;
using Hearthroot.Gathering;

namespace Hearthroot.Editor
{
    /// <summary>
    /// Generates the Phase 0 prototype ScriptableObject catalog.
    /// Menu: Hearthroot / Generate Prototype Assets
    /// Safe to re-run: overwrites assets at stable paths.
    /// </summary>
    public static class PrototypeAssetFactory
    {
        private const string ItemsRoot = "Assets/_Game/ScriptableObjects/Items";
        private const string CropsRoot = "Assets/_Game/ScriptableObjects/Crops";
        private const string ToolsRoot = "Assets/_Game/ScriptableObjects/Tools";
        private const string ResourcesRoot = "Assets/_Game/ScriptableObjects/Resources";
        private const string DatabasePath = "Assets/_Game/ScriptableObjects/Items/ItemDatabase.asset";

        [MenuItem("Hearthroot/Generate Prototype Assets")]
        public static void Generate()
        {
            EnsureFolders();

            var hoe = WriteTool("tool.hoe.basic", "Basic Hoe", ItemCategory.Tool, ToolType.Hoe, 2, 1, 0, 80);
            var can = WriteTool("tool.watering_can.basic", "Basic Watering Can", ItemCategory.Tool, ToolType.WateringCan, 1, 1, 0, 80);
            var axe = WriteTool("tool.axe.basic", "Basic Axe", ItemCategory.Tool, ToolType.Axe, 3, 1, 0, 80);
            var pick = WriteTool("tool.pickaxe.basic", "Basic Pickaxe", ItemCategory.Tool, ToolType.Pickaxe, 3, 1, 0, 80);

            var carrotCrop = WriteCrop("crop.carrot", "Carrot", 4, false, 0, 1, 2, "crop.carrot");
            var potatoCrop = WriteCrop("crop.potato", "Potato", 6, false, 0, 1, 3, "crop.potato");
            var tomatoCrop = WriteCrop("crop.tomato", "Tomato", 8, true, 3, 1, 2, "crop.tomato");
            var cornCrop = WriteCrop("crop.corn", "Corn", 12, true, 4, 1, 2, "crop.corn");
            var berryCrop = WriteCrop("crop.strawberry", "Strawberry", 9, true, 3, 1, 2, "crop.strawberry");

            var carrotSeed = WriteSeed("seed.carrot", "Carrot Seeds", "crop.carrot", 4, 10, 5);
            var potatoSeed = WriteSeed("seed.potato", "Potato Seeds", "crop.potato", 6, 20, 10);
            var tomatoSeed = WriteSeed("seed.tomato", "Tomato Seeds", "crop.tomato", 8, 40, 20);
            var cornSeed = WriteSeed("seed.corn", "Corn Seeds", "crop.corn", 12, 55, 25);
            var berrySeed = WriteSeed("seed.strawberry", "Strawberry Seeds", "crop.strawberry", 9, 80, 40);

            var carrot = WriteItem("crop.carrot", "Carrot", ItemCategory.Crop, 20, 99);
            var potato = WriteItem("crop.potato", "Potato", ItemCategory.Crop, 30, 99);
            var tomato = WriteItem("crop.tomato", "Tomato", ItemCategory.Crop, 35, 99);
            var corn = WriteItem("crop.corn", "Corn", ItemCategory.Crop, 45, 99);
            var berry = WriteItem("crop.strawberry", "Strawberry", ItemCategory.Crop, 60, 99);

            var wood = WriteItem("resource.wood", "Wood", ItemCategory.Resource, 5, 99);
            var stone = WriteItem("resource.stone", "Stone", ItemCategory.Resource, 5, 99);
            var fiber = WriteItem("resource.fiber", "Fiber", ItemCategory.Resource, 3, 99);
            var copper = WriteItem("resource.copper_ore", "Copper Ore", ItemCategory.Resource, 12, 99);

            WriteResourceNode("node.tree.softwood", ResourceNodeType.Tree, ToolType.Axe, 4);
            WriteResourceNode("node.rock.stone", ResourceNodeType.Rock, ToolType.Pickaxe, 5);

            var db = LoadOrCreate<ItemDatabase>(DatabasePath);
            db.SetDefinitions(new ItemDefinition[]
            {
                hoe, can, axe, pick,
                carrotSeed, potatoSeed, tomatoSeed, cornSeed, berrySeed,
                carrot, potato, tomato, corn, berry,
                wood, stone, fiber, copper
            });
            EditorUtility.SetDirty(db);
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();

            Debug.Log("[Hearthroot] Prototype ScriptableObject catalog generated.");

            // Silence unused-var warnings if a definition type does not expose setters yet.
            _ = new Object[] { carrotCrop, potatoCrop, tomatoCrop, cornCrop, berryCrop };
        }

        private static void EnsureFolders()
        {
            Directory.CreateDirectory(ToAbsolute(ItemsRoot));
            Directory.CreateDirectory(ToAbsolute(CropsRoot));
            Directory.CreateDirectory(ToAbsolute(ToolsRoot));
            Directory.CreateDirectory(ToAbsolute(ResourcesRoot));
        }

        private static string ToAbsolute(string assetPath)
        {
            var project = Directory.GetParent(Application.dataPath)?.FullName ?? Application.dataPath;
            return Path.Combine(project, assetPath.Replace('/', Path.DirectorySeparatorChar));
        }

        private static T LoadOrCreate<T>(string path) where T : ScriptableObject
        {
            var existing = AssetDatabase.LoadAssetAtPath<T>(path);
            if (existing != null)
            {
                return existing;
            }

            var created = ScriptableObject.CreateInstance<T>();
            var dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir) && !AssetDatabase.IsValidFolder(dir))
            {
                Directory.CreateDirectory(ToAbsolute(dir));
            }

            AssetDatabase.CreateAsset(created, path);
            return created;
        }

        private static ItemDefinition WriteItem(string id, string name, ItemCategory category, int sellPrice, int maxStack)
        {
            var path = $"{ItemsRoot}/{id.Replace('.', '_')}.asset";
            var item = LoadOrCreate<ItemDefinition>(path);
            item.Configure(id, name, category, ItemRarity.Common, maxStack, sellPrice, sellPrice / 2, true, true, false);
            EditorUtility.SetDirty(item);
            return item;
        }

        private static SeedDefinition WriteSeed(string id, string name, string cropId, int days, int buy, int sell)
        {
            var path = $"{ItemsRoot}/{id.Replace('.', '_')}.asset";
            var seed = LoadOrCreate<SeedDefinition>(path);
            seed.Configure(id, name, ItemCategory.Seed, ItemRarity.Common, 99, sell, buy, true, true, false);
            seed.ConfigureSeed(cropId, days);
            EditorUtility.SetDirty(seed);
            return seed;
        }

        private static ToolDefinition WriteTool(string id, string name, ItemCategory category, ToolType type, int stamina, int tier, int buy, int sell)
        {
            var path = $"{ToolsRoot}/{id.Replace('.', '_')}.asset";
            var tool = LoadOrCreate<ToolDefinition>(path);
            tool.Configure(id, name, category, ItemRarity.Common, 1, sell, buy, false, false, false);
            tool.ConfigureTool(type, stamina, tier);
            EditorUtility.SetDirty(tool);
            return tool;
        }

        private static CropDefinition WriteCrop(string id, string name, int days, bool regrow, int regrowDays, int yieldMin, int yieldMax, string saleId)
        {
            var path = $"{CropsRoot}/{id.Replace('.', '_')}.asset";
            var crop = LoadOrCreate<CropDefinition>(path);
            crop.Configure(id, name, days, 5, yieldMin, yieldMax, saleId, true,
                regrow ? HarvestType.Regrow : HarvestType.Single, regrowDays);
            EditorUtility.SetDirty(crop);
            return crop;
        }

        private static ResourceNodeDefinition WriteResourceNode(string id, ResourceNodeType type, ToolType tool, int health)
        {
            var path = $"{ResourcesRoot}/{id.Replace('.', '_')}.asset";
            var node = LoadOrCreate<ResourceNodeDefinition>(path);
            node.Configure(id, type, tool, health);
            EditorUtility.SetDirty(node);
            return node;
        }
    }
}
#endif
