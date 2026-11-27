using UnityEngine;

namespace Hearthroot.Items
{
    /// <summary>
    /// Static item definition. Runtime stacks never mutate this asset as source of truth.
    /// </summary>
    [CreateAssetMenu(fileName = "ItemDefinition", menuName = "Hearthroot/Items/Item Definition")]
    public class ItemDefinition : ScriptableObject
    {
        [SerializeField] private string _id;
        [SerializeField] private string _displayName;
        [TextArea] [SerializeField] private string _description;
        [SerializeField] private Sprite _icon;
        [SerializeField] private GameObject _worldPrefab;
        [SerializeField] protected ItemCategory _category;
        [SerializeField] private ItemRarity _rarity = ItemRarity.Common;
        [SerializeField] protected int _maxStack = 99;
        [SerializeField] private int _buyPrice;
        [SerializeField] private int _sellPrice;
        [SerializeField] private bool _tradable = true;
        [SerializeField] private bool _droppable = true;
        [SerializeField] private bool _consumable;

        public string Id => _id;
        public string DisplayName => _displayName;
        public string Description => _description;
        public Sprite Icon => _icon;
        public GameObject WorldPrefab => _worldPrefab;
        public ItemCategory Category => _category;
        public ItemRarity Rarity => _rarity;
        public int MaxStack => _maxStack < 1 ? 1 : _maxStack;
        public int BuyPrice => _buyPrice < 0 ? 0 : _buyPrice;
        public int SellPrice => _sellPrice < 0 ? 0 : _sellPrice;
        public bool Tradable => _tradable;
        public bool Droppable => _droppable;
        public bool Consumable => _consumable;

        /// <summary>Editor / factory helper. Does not mutate runtime item stacks.</summary>
        public void Configure(
            string id,
            string displayName,
            ItemCategory category,
            ItemRarity rarity,
            int maxStack,
            int sellPrice,
            int buyPrice,
            bool tradable,
            bool droppable,
            bool consumable)
        {
            _id = id ?? string.Empty;
            _displayName = displayName ?? string.Empty;
            _category = category;
            _rarity = rarity;
            _maxStack = maxStack < 1 ? 1 : maxStack;
            _sellPrice = sellPrice < 0 ? 0 : sellPrice;
            _buyPrice = buyPrice < 0 ? 0 : buyPrice;
            _tradable = tradable;
            _droppable = droppable;
            _consumable = consumable;
        }

        protected virtual void Reset()
        {
            _maxStack = 99;
            _tradable = true;
            _droppable = true;
        }

        protected virtual void OnValidate()
        {
            if (_maxStack < 1)
                _maxStack = 1;
            if (_buyPrice < 0)
                _buyPrice = 0;
            if (_sellPrice < 0)
                _sellPrice = 0;
        }
    }
}
