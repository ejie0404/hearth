using UnityEngine;

namespace Hearthroot.Items
{
    /// <summary>
    /// Equippable tool definition. Durability is runtime metadata, not stored here.
    /// </summary>
    [CreateAssetMenu(fileName = "ToolDefinition", menuName = "Hearthroot/Items/Tool Definition")]
    public sealed class ToolDefinition : ItemDefinition
    {
        [SerializeField] private ToolType _toolType = ToolType.Hoe;
        [SerializeField] private float _staminaCost = 2f;
        [SerializeField] private int _toolTier = 1;

        public ToolType ToolType => _toolType;
        public float StaminaCost => _staminaCost < 0f ? 0f : _staminaCost;
        public int ToolTier => _toolTier < 1 ? 1 : _toolTier;

        public void ConfigureTool(ToolType toolType, float staminaCost, int toolTier)
        {
            _toolType = toolType;
            _staminaCost = staminaCost < 0f ? 0f : staminaCost;
            _toolTier = toolTier < 1 ? 1 : toolTier;
            _category = ItemCategory.Tool;
            _maxStack = 1;
        }

        protected override void Reset()
        {
            base.Reset();
            _category = ItemCategory.Tool;
            _maxStack = 1;
            _staminaCost = 2f;
            _toolTier = 1;
        }

        protected override void OnValidate()
        {
            base.OnValidate();
            if (_staminaCost < 0f)
                _staminaCost = 0f;
            if (_toolTier < 1)
                _toolTier = 1;
        }
    }
}
