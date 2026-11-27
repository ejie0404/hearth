using UnityEngine;

namespace Hearthroot.Items
{
    /// <summary>
    /// Seed item that references a crop definition id.
    /// </summary>
    [CreateAssetMenu(fileName = "SeedDefinition", menuName = "Hearthroot/Items/Seed Definition")]
    public sealed class SeedDefinition : ItemDefinition
    {
        [SerializeField] private string _cropId;
        [SerializeField] private int _daysToGrow = 4;

        public string CropId => _cropId;
        public int DaysToGrow => _daysToGrow < 1 ? 1 : _daysToGrow;

        public void ConfigureSeed(string cropId, int daysToGrow)
        {
            _cropId = cropId ?? string.Empty;
            _daysToGrow = daysToGrow < 1 ? 1 : daysToGrow;
            _category = ItemCategory.Seed;
        }

        protected override void Reset()
        {
            base.Reset();
            _category = ItemCategory.Seed;
            _daysToGrow = 4;
        }

        protected override void OnValidate()
        {
            base.OnValidate();
            if (_daysToGrow < 1)
                _daysToGrow = 1;
        }
    }
}
