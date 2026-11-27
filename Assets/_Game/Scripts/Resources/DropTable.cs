using System;
using System.Collections.Generic;
using Hearthroot.Core.Logging;
using Hearthroot.Items;
using UnityEngine;

namespace Hearthroot.Gathering
{
    /// <summary>
    /// One weighted drop. Chance is 0-1.
    /// </summary>
    [Serializable]
    public sealed class DropTableEntry
    {
        public string ItemId;
        public int MinQuantity = 1;
        public int MaxQuantity = 1;
        [Range(0f, 1f)] public float Chance = 1f;

        public bool IsValid => !string.IsNullOrWhiteSpace(ItemId) && MaxQuantity > 0 && Chance > 0f;
    }

    /// <summary>
    /// Static drop table referenced by resource nodes.
    /// </summary>
    [CreateAssetMenu(fileName = "DropTable", menuName = "Hearthroot/Resources/Drop Table")]
    public sealed class DropTable : ScriptableObject
    {
        [SerializeField] private List<DropTableEntry> _entries = new List<DropTableEntry>();

        public IReadOnlyList<DropTableEntry> Entries => _entries;

        /// <summary>Rolls independent chances. Missing item ids are skipped, not invented.</summary>
        public List<ItemStack> Roll(System.Random rng)
        {
            var results = new List<ItemStack>();
            if (_entries == null || rng == null)
                return results;

            for (int i = 0; i < _entries.Count; i++)
            {
                DropTableEntry entry = _entries[i];
                if (entry == null || !entry.IsValid)
                    continue;

                if (!ItemCatalog.Exists(entry.ItemId))
                    GameLog.Warning($"DropTable '{name}' references unknown item '{entry.ItemId}'.");

                if (rng.NextDouble() > entry.Chance)
                    continue;

                int min = entry.MinQuantity < 0 ? 0 : entry.MinQuantity;
                int max = entry.MaxQuantity < min ? min : entry.MaxQuantity;
                int quantity = min == max ? min : rng.Next(min, max + 1);
                if (quantity <= 0)
                    continue;

                results.Add(new ItemStack(entry.ItemId, quantity));
            }

            return results;
        }

        private void OnValidate()
        {
            if (_entries == null)
                return;

            for (int i = 0; i < _entries.Count; i++)
            {
                DropTableEntry entry = _entries[i];
                if (entry == null)
                    continue;
                if (entry.MinQuantity < 0)
                    entry.MinQuantity = 0;
                if (entry.MaxQuantity < entry.MinQuantity)
                    entry.MaxQuantity = entry.MinQuantity;
                if (entry.Chance < 0f)
                    entry.Chance = 0f;
                if (entry.Chance > 1f)
                    entry.Chance = 1f;
            }
        }
    }
}
