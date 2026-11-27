using System;
using UnityEngine;

namespace Hearthroot.Core.Logging
{
    /// <summary>
    /// Unity log wrapper with a consistent [Hearthroot] prefix.
    /// </summary>
    public static class GameLog
    {
        public const string Prefix = "[Hearthroot] ";

        public static void Info(string message)
        {
            Debug.Log(Prefix + message);
        }

        public static void Warning(string message)
        {
            Debug.LogWarning(Prefix + message);
        }

        public static void Error(string message)
        {
            Debug.LogError(Prefix + message);
        }

        public static void Exception(Exception exception, string message = null)
        {
            if (!string.IsNullOrEmpty(message))
                Debug.LogError(Prefix + message);

            if (exception != null)
                Debug.LogException(exception);
        }
    }
}
