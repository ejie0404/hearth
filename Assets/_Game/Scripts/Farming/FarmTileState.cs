using System;

namespace Hearthroot.Farming
{
    /// <summary>
    /// Runtime state for one farm grid cell. No till/plant gameplay lives here.
    /// </summary>
    [Serializable]
    public sealed class FarmTileState
    {
        public int GridX;
        public int GridY;
        public bool Tilled;
        public bool Watered;
        public string FertilizerId;
        public string CropInstanceId;
        public int SoilQuality;
        public float Moisture;

        public bool HasCrop => !string.IsNullOrEmpty(CropInstanceId);

        public bool IsDefault
        {
            get
            {
                return !Tilled
                       && !Watered
                       && string.IsNullOrEmpty(FertilizerId)
                       && string.IsNullOrEmpty(CropInstanceId)
                       && SoilQuality == 0
                       && Moisture == 0f;
            }
        }

        public FarmTileState Clone()
        {
            return new FarmTileState
            {
                GridX = GridX,
                GridY = GridY,
                Tilled = Tilled,
                Watered = Watered,
                FertilizerId = FertilizerId,
                CropInstanceId = CropInstanceId,
                SoilQuality = SoilQuality,
                Moisture = Moisture
            };
        }
    }
}
