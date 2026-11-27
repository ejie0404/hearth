using Hearthroot.Core.Time;
using UnityEngine;

namespace Hearthroot.Crops
{
    /// <summary>
    /// Static crop definition. Planted instances use <see cref="CropRuntimeState"/>.
    /// </summary>
    [CreateAssetMenu(fileName = "CropDefinition", menuName = "Hearthroot/Crops/Crop Definition")]
    public sealed class CropDefinition : ScriptableObject
    {
        [SerializeField] private string _cropId;
        [SerializeField] private string _displayName;
        [SerializeField] private int _growthDays = 4;
        [SerializeField] private int _stageCount = 5;
        [SerializeField] private SeasonMask _seasonMask = SeasonMask.All;
        [SerializeField] private int _baseYieldMin = 1;
        [SerializeField] private int _baseYieldMax = 1;
        [SerializeField] private string _baseSaleItemId;
        [SerializeField] private bool _waterRequired = true;
        [SerializeField] private HarvestType _harvestType = HarvestType.Single;
        [SerializeField] private int _regrowDays;
        [SerializeField] private GameObject[] _stagePrefabs;

        public string CropId => _cropId;
        public string DisplayName => _displayName;
        public int GrowthDays => _growthDays < 1 ? 1 : _growthDays;
        public int StageCount => _stageCount < 1 ? 1 : _stageCount;
        public SeasonMask SeasonMask => _seasonMask;
        public int BaseYieldMin => _baseYieldMin < 0 ? 0 : _baseYieldMin;
        public int BaseYieldMax => _baseYieldMax < BaseYieldMin ? BaseYieldMin : _baseYieldMax;
        public string BaseSaleItemId => _baseSaleItemId;
        public bool WaterRequired => _waterRequired;
        public HarvestType HarvestType => _harvestType;
        public int RegrowDays => _regrowDays < 0 ? 0 : _regrowDays;
        public GameObject[] StagePrefabs => _stagePrefabs;

        public void Configure(
            string cropId,
            string displayName,
            int growthDays,
            int stageCount,
            int yieldMin,
            int yieldMax,
            string saleItemId,
            bool waterRequired,
            HarvestType harvestType,
            int regrowDays)
        {
            _cropId = cropId ?? string.Empty;
            _displayName = displayName ?? string.Empty;
            _growthDays = growthDays < 1 ? 1 : growthDays;
            _stageCount = stageCount < 1 ? 1 : stageCount;
            _baseYieldMin = yieldMin < 0 ? 0 : yieldMin;
            _baseYieldMax = yieldMax < _baseYieldMin ? _baseYieldMin : yieldMax;
            _baseSaleItemId = saleItemId ?? string.Empty;
            _waterRequired = waterRequired;
            _harvestType = harvestType;
            _regrowDays = regrowDays < 0 ? 0 : regrowDays;
        }

        public bool CanGrowIn(Season season)
        {
            return _seasonMask.Allows(season);
        }

        public GameObject GetStagePrefab(int stage)
        {
            if (_stagePrefabs == null || stage < 0 || stage >= _stagePrefabs.Length)
                return null;
            return _stagePrefabs[stage];
        }

        private void OnValidate()
        {
            if (_growthDays < 1)
                _growthDays = 1;
            if (_stageCount < 1)
                _stageCount = 1;
            if (_baseYieldMin < 0)
                _baseYieldMin = 0;
            if (_baseYieldMax < _baseYieldMin)
                _baseYieldMax = _baseYieldMin;
            if (_regrowDays < 0)
                _regrowDays = 0;
        }
    }
}
