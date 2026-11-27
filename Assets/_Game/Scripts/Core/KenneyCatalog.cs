namespace Hearthroot.Core
{
    /// <summary>
    /// Resource paths for curated Kenney CC0 meshes under Assets/_Game/Resources/Kenney.
    /// Paths are relative to a Resources folder and omit the file extension.
    /// </summary>
    public static class KenneyCatalog
    {
        public const string Root = "Kenney";

        public static readonly string[] Trees =
        {
            "Kenney/Trees/tree_default",
            "Kenney/Trees/tree_oak",
            "Kenney/Trees/tree_pineDefaultA",
            "Kenney/Trees/tree_tall",
            "Kenney/Trees/tree_simple",
            "Kenney/Trees/tree_fat",
            "Kenney/Trees/tree_thin",
            "Kenney/Trees/tree_detailed"
        };

        public static readonly string[] Rocks =
        {
            "Kenney/Rocks/rock_largeA",
            "Kenney/Rocks/rock_largeB",
            "Kenney/Rocks/rock_smallA",
            "Kenney/Rocks/rock_smallB",
            "Kenney/Rocks/rock_tallA",
            "Kenney/Rocks/stone_largeA",
            "Kenney/Rocks/stone_smallA"
        };

        public const string GroundGrass = "Kenney/Terrain/ground_grass";
        public const string PathStraight = "Kenney/Terrain/ground_pathStraight";
        public const string PathTile = "Kenney/Terrain/ground_pathTile";
        public const string River = "Kenney/Terrain/ground_riverStraight";
        public const string GrassClump = "Kenney/Terrain/grass_large";

        public const string CropCarrot = "Kenney/Crops/crop_carrot";
        public const string CropCornRipe = "Kenney/Crops/crops_cornStageD";
        public const string CropWheatRipe = "Kenney/Crops/crops_wheatStageB";
        public const string DirtRow = "Kenney/Crops/crops_dirtRow";
        public const string DirtSingle = "Kenney/Crops/crops_dirtSingle";

        public const string Sign = "Kenney/Props/sign";
        public const string Fence = "Kenney/Props/fence_simple";
        public const string FenceGate = "Kenney/Props/fence_gate";
        public const string Bush = "Kenney/Props/plant_bush";
        public const string Log = "Kenney/Props/log";
        public const string Stump = "Kenney/Props/stump_round";
        public const string Campfire = "Kenney/Props/campfire_stones";
        public const string Tent = "Kenney/Props/tent_smallOpen";

        public const string WallWood = "Kenney/Buildings/wall-wood";
        public const string Doorway = "Kenney/Buildings/wall-wood-doorway-square";
        public const string Window = "Kenney/Buildings/wall-wood-window-shutters";
        public const string Roof = "Kenney/Buildings/roof-high-gable";
        public const string Chimney = "Kenney/Buildings/chimney";
        public const string Stall = "Kenney/Buildings/stall-green";
        public const string Cart = "Kenney/Buildings/cart";
        public const string Windmill = "Kenney/Buildings/windmill";
        public const string Lantern = "Kenney/Buildings/lantern";

        public const string FoodCarrot = "Kenney/Food/carrot";
        public const string FoodApple = "Kenney/Food/apple";
        public const string FoodBarrel = "Kenney/Food/barrel";
        public const string FoodCorn = "Kenney/Food/corn";

        public const string Bed = "Kenney/Furniture/bedSingle";
        public const string Crate = "Kenney/Furniture/cardboardBoxClosed";
        public const string Bench = "Kenney/Furniture/bench";

        public const string Player = "Kenney/Characters/character-a";
        public const string NpcMale = "Kenney/Characters/character-male-a";
        public const string NpcFemale = "Kenney/Characters/character-female-a";

        public static float RecommendedScale(string resourcePath)
        {
            if (string.IsNullOrWhiteSpace(resourcePath))
            {
                return 1f;
            }

            string p = resourcePath.Replace('\\', '/');
            if (p.IndexOf("/Furniture/", System.StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return 0.32f;
            }

            if (p.IndexOf("/Food/", System.StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return 0.4f;
            }

            if (p.IndexOf("/Characters/", System.StringComparison.OrdinalIgnoreCase) >= 0)
            {
                return 0.9f;
            }

            return 1f;
        }

        public static bool IsWalkable(string resourcePath)
        {
            if (string.IsNullOrWhiteSpace(resourcePath))
            {
                return false;
            }

            string p = resourcePath.Replace('\\', '/');
            return p.IndexOf("/Terrain/", System.StringComparison.OrdinalIgnoreCase) >= 0
                   || p.IndexOf("/Crops/crops_dirt", System.StringComparison.OrdinalIgnoreCase) >= 0;
        }

        public static string ToFbxRelativePath(string resourcePath)
        {
            if (string.IsNullOrWhiteSpace(resourcePath))
            {
                return string.Empty;
            }

            string trimmed = resourcePath.Trim().Replace('\\', '/');
            if (trimmed.EndsWith(".fbx") || trimmed.EndsWith(".FBX"))
            {
                return trimmed;
            }

            return trimmed + ".fbx";
        }

        public static string[] AllResourcePaths()
        {
            return new[]
            {
                Trees[0], Trees[1], Trees[2], Trees[3], Trees[4], Trees[5], Trees[6], Trees[7],
                Rocks[0], Rocks[1], Rocks[2], Rocks[3], Rocks[4], Rocks[5], Rocks[6],
                GroundGrass, PathStraight, PathTile, River, GrassClump,
                CropCarrot, CropCornRipe, CropWheatRipe, DirtRow, DirtSingle,
                Sign, Fence, FenceGate, Bush, Log, Stump, Campfire, Tent,
                WallWood, Doorway, Window, Roof, Chimney, Stall, Cart, Windmill, Lantern,
                FoodCarrot, FoodApple, FoodBarrel, FoodCorn,
                Bed, Crate, Bench,
                Player, NpcMale, NpcFemale
            };
        }
    }
}
