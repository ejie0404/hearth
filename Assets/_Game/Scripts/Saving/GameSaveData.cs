using System;
using System.Collections.Generic;
using Hearthroot.Core.Time;
using Hearthroot.Crops;
using Hearthroot.Farming;
using Hearthroot.Items;

namespace Hearthroot.Saving
{
    /// <summary>
    /// Root save blob. Farm/crop lists stay empty-ready for Phase 2.
    /// </summary>
    [Serializable]
    public sealed class GameSaveData
    {
        public const int CurrentVersion = 1;

        public int Version = CurrentVersion;
        public string SavedUtc;
        public PlayerSaveData Player = new PlayerSaveData();
        public InventorySaveData Inventory = new InventorySaveData();
        public TimeSaveData Time = new TimeSaveData();
        public List<CropRuntimeState> Crops = new List<CropRuntimeState>();
        public List<FarmTileState> FarmTiles = new List<FarmTileState>();

        public void EnsureCollections()
        {
            if (Player == null)
                Player = new PlayerSaveData();
            if (Inventory == null)
                Inventory = new InventorySaveData();
            if (Time == null)
                Time = new TimeSaveData();
            if (Crops == null)
                Crops = new List<CropRuntimeState>();
            if (FarmTiles == null)
                FarmTiles = new List<FarmTileState>();
        }

        public bool LooksCorrupt()
        {
            return Version <= 0;
        }
    }

    /// <summary>Player transform and stamina snapshot. Owned by the player module at runtime.</summary>
    [Serializable]
    public sealed class PlayerSaveData
    {
        public float PositionX;
        public float PositionY;
        public float PositionZ;
        public float Yaw;
        public float Stamina = 100f;
        public float MaxStamina = 100f;
    }

    /// <summary>Inventory slots plus wallet coins and hotbar selection.</summary>
    [Serializable]
    public sealed class InventorySaveData
    {
        public ItemStack[] Slots = Array.Empty<ItemStack>();
        public int Coins;
        public int SelectedHotbarIndex;
    }

    /// <summary>Calendar clock snapshot.</summary>
    [Serializable]
    public sealed class TimeSaveData
    {
        public int DayIndex;
        public int MinutesFromMidnight = 6 * 60;
        public Season Season = Season.Spring;
    }
}
