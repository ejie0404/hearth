using System;
using Hearthroot.Core.Quality;

namespace Hearthroot.Crops
{
    /// <summary>
    /// Runtime state for one planted crop. Never stored on the ScriptableObject definition.
    /// </summary>
    [Serializable]
    public sealed class CropRuntimeState
    {
        public string InstanceId;
        public string CropId;
        public string FarmId;
        public int GridX;
        public int GridY;
        public int CurrentGrowthDays;
        public bool WateredToday;
        public ItemQuality Quality;
        public int PlantedDayIndex;
        public int HarvestCount;

        public static CropRuntimeState Create(
            string cropId,
            string farmId,
            int gridX,
            int gridY,
            int plantedDayIndex,
            ItemQuality quality = ItemQuality.Common)
        {
            return new CropRuntimeState
            {
                InstanceId = Guid.NewGuid().ToString("N"),
                CropId = cropId ?? string.Empty,
                FarmId = farmId ?? string.Empty,
                GridX = gridX,
                GridY = gridY,
                CurrentGrowthDays = 0,
                WateredToday = false,
                Quality = quality,
                PlantedDayIndex = plantedDayIndex,
                HarvestCount = 0
            };
        }
    }
}
