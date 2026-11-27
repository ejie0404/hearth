using System.Collections.Generic;
using Hearthroot.Core.Logging;
using UnityEngine;

namespace Hearthroot.Items
{
    /// <summary>
    /// Lookup catalog of static item definitions.
    /// If the inspector list is empty at runtime, falls back to Resources.LoadAll&lt;ItemDefinition&gt;.
    /// Prefer assigning definitions explicitly for production builds.
    /// </summary>
    [CreateAssetMenu(fileName = "ItemDatabase", menuName = "Hearthroot/Items/Item Database")]
    public sealed class ItemDatabase : ScriptableObject
    {
        [SerializeField] private List<ItemDefinition> _items = new List<ItemDefinition>();

        private readonly Dictionary<string, ItemDefinition> _byId = new Dictionary<string, ItemDefinition>();
        private bool _built;

        public IReadOnlyList<ItemDefinition> All
        {
            get
            {
                EnsureBuilt();
                var list = new List<ItemDefinition>(_byId.Count);
                foreach (var pair in _byId)
                    list.Add(pair.Value);
                return list;
            }
        }

        public int Count
        {
            get
            {
                EnsureBuilt();
                return _byId.Count;
            }
        }

        private void OnEnable()
        {
            Rebuild();
        }

        public void SetDefinitions(System.Collections.Generic.IEnumerable<ItemDefinition> definitions)
        {
            _items = definitions != null
                ? new List<ItemDefinition>(definitions)
                : new List<ItemDefinition>();
            Rebuild();
        }

        public void Rebuild()
        {
            _byId.Clear();
            IEnumerable<ItemDefinition> source = _items;
            int assigned = CountAssigned(_items);

            if (assigned == 0)
            {
                ItemDefinition[] loaded = UnityEngine.Resources.LoadAll<ItemDefinition>(string.Empty);
                if (loaded != null && loaded.Length > 0)
                {
                    GameLog.Info($"ItemDatabase list is empty; loaded {loaded.Length} definition(s) via Resources.LoadAll.");
                    source = loaded;
                }
            }

            if (source != null)
            {
                foreach (ItemDefinition def in source)
                {
                    if (def == null || string.IsNullOrWhiteSpace(def.Id))
                    {
                        GameLog.Warning("Skipping item definition with a missing id.");
                        continue;
                    }

                    if (_byId.ContainsKey(def.Id))
                    {
                        GameLog.Warning($"Duplicate item id '{def.Id}' in ItemDatabase. Keeping the first entry.");
                        continue;
                    }

                    _byId.Add(def.Id, def);
                }
            }

            _built = true;
        }

        public ItemDefinition Get(string id)
        {
            if (TryGet(id, out ItemDefinition definition))
                return definition;

            GameLog.Warning($"Item '{id}' was not found in the item database.");
            return null;
        }

        public bool TryGet(string id, out ItemDefinition definition)
        {
            EnsureBuilt();
            if (string.IsNullOrWhiteSpace(id))
            {
                definition = null;
                return false;
            }

            return _byId.TryGetValue(id, out definition);
        }

        public bool Contains(string id)
        {
            return TryGet(id, out _);
        }

        private void EnsureBuilt()
        {
            if (!_built)
                Rebuild();
        }

        private static int CountAssigned(List<ItemDefinition> items)
        {
            if (items == null)
                return 0;

            int count = 0;
            for (int i = 0; i < items.Count; i++)
            {
                if (items[i] != null)
                    count++;
            }

            return count;
        }
    }
}
