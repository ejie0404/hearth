using Hearthroot.Core;
using Hearthroot.Core.Logging;
using UnityEngine;

namespace Hearthroot.Items
{
    /// <summary>
    /// Resolves item definitions from the registered <see cref="ItemDatabase"/>,
    /// with a Resources fallback when the service is not yet available.
    /// </summary>
    public static class ItemCatalog
    {
        public const int FallbackMaxStack = 999;

        public static bool TryGet(string id, out ItemDefinition definition)
        {
            definition = null;
            if (string.IsNullOrWhiteSpace(id))
                return false;

            ItemDatabase database = ResolveDatabase();
            if (database == null)
                return false;

            return database.TryGet(id, out definition);
        }

        public static ItemDefinition Get(string id)
        {
            if (TryGet(id, out ItemDefinition definition))
                return definition;

            GameLog.Warning($"ItemCatalog could not resolve '{id}'.");
            return null;
        }

        public static bool Exists(string id)
        {
            return TryGet(id, out _);
        }

        /// <summary>
        /// Returns the definition max stack, or <see cref="FallbackMaxStack"/> when the def is missing
        /// so callers can still accept items instead of destroying them.
        /// </summary>
        public static int GetMaxStackOrFallback(string id)
        {
            if (TryGet(id, out ItemDefinition definition) && definition != null)
                return definition.MaxStack;

            return FallbackMaxStack;
        }

        public static bool TryGetCategory(string id, out ItemCategory category)
        {
            if (TryGet(id, out ItemDefinition definition) && definition != null)
            {
                category = definition.Category;
                return true;
            }

            category = default;
            return false;
        }

        private static ItemDatabase ResolveDatabase()
        {
            if (GameServices.TryGet(out ItemDatabase registered) && registered != null)
                return registered;

            ItemDatabase[] loaded = UnityEngine.Resources.LoadAll<ItemDatabase>(string.Empty);
            if (loaded != null && loaded.Length > 0 && loaded[0] != null)
                return loaded[0];

            return null;
        }
    }
}
