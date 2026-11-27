using System;
using System.Collections.Generic;
using Hearthroot.Core.Logging;

namespace Hearthroot.Core
{
    /// <summary>
    /// Thin service registry. Populated by bootstrap, never a gameplay god object.
    /// </summary>
    public static class GameServices
    {
        private static readonly Dictionary<Type, object> Services = new Dictionary<Type, object>();

        /// <summary>Registers or replaces a service instance.</summary>
        public static void Register<T>(T service) where T : class
        {
            if (service == null)
            {
                GameLog.Error($"Cannot register null service '{typeof(T).Name}'.");
                return;
            }

            Type type = typeof(T);
            if (Services.ContainsKey(type))
                GameLog.Warning($"Replacing already registered service '{type.Name}'.");

            Services[type] = service;
        }

        /// <summary>Tries to resolve a registered service.</summary>
        public static bool TryGet<T>(out T service) where T : class
        {
            if (Services.TryGetValue(typeof(T), out object boxed) && boxed is T typed)
            {
                service = typed;
                return true;
            }

            service = null;
            return false;
        }

        /// <summary>Resolves a required service. Logs and returns null when missing.</summary>
        public static T Get<T>() where T : class
        {
            if (TryGet(out T service))
                return service;

            GameLog.Error($"Service '{typeof(T).Name}' is not registered.");
            return null;
        }

        public static bool IsRegistered<T>() where T : class
        {
            return Services.ContainsKey(typeof(T));
        }

        public static bool Unregister<T>() where T : class
        {
            return Services.Remove(typeof(T));
        }

        /// <summary>Clears every registration. Call on shutdown.</summary>
        public static void Clear()
        {
            Services.Clear();
        }
    }
}
