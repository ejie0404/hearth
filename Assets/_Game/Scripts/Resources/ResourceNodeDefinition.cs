using System;
using Hearthroot.Items;
using UnityEngine;

namespace Hearthroot.Gathering
{
    /// <summary>
    /// Kind of world harvest node using the shared resource-node system.
    /// </summary>
    public enum ResourceNodeType
    {
        Tree = 0,
        Rock = 1,
        OreVein = 2,
        Bush = 3,
        WildPlant = 4,
        Mushroom = 5,
        Debris = 6
    }

    /// <summary>
    /// Static resource-node definition. Health and respawn timers are runtime state.
    /// </summary>
    [CreateAssetMenu(fileName = "ResourceNodeDefinition", menuName = "Hearthroot/Resources/Resource Node Definition")]
    public sealed class ResourceNodeDefinition : ScriptableObject
    {
        [SerializeField] private string _nodeId;
        [SerializeField] private string _displayName;
        [SerializeField] private ResourceNodeType _nodeType = ResourceNodeType.Tree;
        [SerializeField] private ToolType _requiredTool = ToolType.Axe;
        [SerializeField] private int _requiredToolTier = 1;
        [SerializeField] private int _maxHealth = 4;
        [SerializeField] private DropTable _dropTable;
        [SerializeField] private string _guaranteedDropItemId;
        [SerializeField] private float _respawnHours = 24f;

        public string NodeId => _nodeId;
        public string DisplayName => _displayName;
        public ResourceNodeType NodeType => _nodeType;
        public ToolType RequiredTool => _requiredTool;
        public int RequiredToolTier => _requiredToolTier < 1 ? 1 : _requiredToolTier;
        public int MaxHealth => _maxHealth < 1 ? 1 : _maxHealth;
        public DropTable DropTable => _dropTable;
        public string GuaranteedDropItemId => _guaranteedDropItemId;
        public float RespawnHours => _respawnHours < 0f ? 0f : _respawnHours;

        public void Configure(string nodeId, ResourceNodeType nodeType, ToolType requiredTool, int maxHealth)
        {
            _nodeId = nodeId ?? string.Empty;
            _nodeType = nodeType;
            _requiredTool = requiredTool;
            _maxHealth = maxHealth < 1 ? 1 : maxHealth;
        }

        /// <summary>Factory helper used by the prototype asset generator.</summary>
        public void Configure(string nodeId, string displayName, string requiredToolId, int maxHealth, string dropItemId)
        {
            _nodeId = nodeId ?? string.Empty;
            _displayName = displayName ?? string.Empty;
            _guaranteedDropItemId = dropItemId ?? string.Empty;
            _maxHealth = maxHealth < 1 ? 1 : maxHealth;
            _requiredTool = ParseRequiredTool(requiredToolId);
            _nodeType = InferNodeType(_requiredTool);
        }

        private void OnValidate()
        {
            if (_requiredToolTier < 1)
                _requiredToolTier = 1;
            if (_maxHealth < 1)
                _maxHealth = 1;
            if (_respawnHours < 0f)
                _respawnHours = 0f;
        }

        private static ToolType ParseRequiredTool(string toolId)
        {
            if (string.IsNullOrEmpty(toolId))
                return ToolType.Axe;
            if (toolId.IndexOf("pick", StringComparison.OrdinalIgnoreCase) >= 0)
                return ToolType.Pickaxe;
            if (toolId.IndexOf("hoe", StringComparison.OrdinalIgnoreCase) >= 0)
                return ToolType.Hoe;
            if (toolId.IndexOf("water", StringComparison.OrdinalIgnoreCase) >= 0)
                return ToolType.WateringCan;
            return ToolType.Axe;
        }

        private static ResourceNodeType InferNodeType(ToolType tool)
        {
            switch (tool)
            {
                case ToolType.Pickaxe:
                    return ResourceNodeType.Rock;
                case ToolType.Hoe:
                    return ResourceNodeType.Debris;
                case ToolType.WateringCan:
                    return ResourceNodeType.WildPlant;
                default:
                    return ResourceNodeType.Tree;
            }
        }
    }
}
