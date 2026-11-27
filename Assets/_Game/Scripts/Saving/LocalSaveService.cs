using System;
using System.Collections.Generic;
using System.IO;
using Hearthroot.Core.Logging;
using UnityEngine;

namespace Hearthroot.Saving
{
    /// <summary>
    /// JSON saves under persistentDataPath/saves/{slot}.json with temp-file replace and .bak fallback.
    /// </summary>
    public sealed class LocalSaveService : ISaveService
    {
        private readonly string _directory;

        public string DirectoryPath => _directory;

        public LocalSaveService()
            : this(Path.Combine(Application.persistentDataPath, "saves"))
        {
        }

        public LocalSaveService(string savesDirectory)
        {
            if (string.IsNullOrWhiteSpace(savesDirectory))
                throw new ArgumentException("Save directory is required.", nameof(savesDirectory));

            _directory = savesDirectory;
        }

        public bool TrySave(string slotId, GameSaveData data)
        {
            if (!ValidateSlotId(slotId))
                return false;

            if (data == null)
            {
                GameLog.Error("TrySave rejected null GameSaveData.");
                return false;
            }

            data.Version = GameSaveData.CurrentVersion;
            data.SavedUtc = DateTime.UtcNow.ToString("o");
            data.EnsureCollections();

            try
            {
                if (!Directory.Exists(_directory))
                    Directory.CreateDirectory(_directory);

                string path = GetPath(slotId);
                string tempPath = path + ".tmp";
                string backupPath = path + ".bak";
                string json = JsonUtility.ToJson(data, true);

                File.WriteAllText(tempPath, json);

                if (File.Exists(path))
                    File.Replace(tempPath, path, backupPath);
                else
                    File.Move(tempPath, path);

                return true;
            }
            catch (Exception ex)
            {
                GameLog.Exception(ex, $"Failed to save slot '{slotId}'.");
                return false;
            }
        }

        public bool TryLoad(string slotId, out GameSaveData data)
        {
            data = null;
            if (!ValidateSlotId(slotId))
                return false;

            string path = GetPath(slotId);
            string backupPath = path + ".bak";

            if (TryReadFile(path, slotId, out data))
                return true;

            if (File.Exists(backupPath))
            {
                GameLog.Warning($"Save slot '{slotId}' was corrupt or unreadable. Trying backup.");
                if (TryReadFile(backupPath, slotId, out data))
                    return true;
            }

            GameLog.Error($"Failed to load save slot '{slotId}'. No valid file or backup.");
            return false;
        }

        public bool Exists(string slotId)
        {
            if (!ValidateSlotId(slotId, log: false))
                return false;
            return File.Exists(GetPath(slotId));
        }

        public bool Delete(string slotId)
        {
            if (!ValidateSlotId(slotId))
                return false;

            try
            {
                bool removed = false;
                removed |= TryDelete(GetPath(slotId));
                removed |= TryDelete(GetPath(slotId) + ".bak");
                removed |= TryDelete(GetPath(slotId) + ".tmp");
                return removed;
            }
            catch (Exception ex)
            {
                GameLog.Exception(ex, $"Failed to delete save slot '{slotId}'.");
                return false;
            }
        }

        public IReadOnlyList<string> ListSlots()
        {
            var slots = new List<string>();
            if (!Directory.Exists(_directory))
                return slots;

            string[] files = Directory.GetFiles(_directory, "*.json");
            for (int i = 0; i < files.Length; i++)
                slots.Add(Path.GetFileNameWithoutExtension(files[i]));
            return slots;
        }

        private bool TryReadFile(string path, string slotId, out GameSaveData data)
        {
            data = null;
            if (!File.Exists(path))
                return false;

            try
            {
                string json = File.ReadAllText(path);
                if (string.IsNullOrWhiteSpace(json))
                {
                    GameLog.Warning($"Save file '{path}' is empty.");
                    return false;
                }

                GameSaveData loaded = JsonUtility.FromJson<GameSaveData>(json);
                if (loaded == null || loaded.LooksCorrupt())
                {
                    GameLog.Warning($"Save file '{path}' failed validation.");
                    return false;
                }

                if (loaded.Version > GameSaveData.CurrentVersion)
                {
                    GameLog.Error(
                        $"Save slot '{slotId}' version {loaded.Version} is newer than supported {GameSaveData.CurrentVersion}.");
                    return false;
                }

                loaded.EnsureCollections();
                data = loaded;
                return true;
            }
            catch (Exception ex)
            {
                GameLog.Exception(ex, $"Exception reading save file '{path}'.");
                return false;
            }
        }

        private string GetPath(string slotId)
        {
            return Path.Combine(_directory, slotId + ".json");
        }

        private static bool TryDelete(string path)
        {
            if (!File.Exists(path))
                return false;
            File.Delete(path);
            return true;
        }

        private static bool ValidateSlotId(string slotId, bool log = true)
        {
            if (string.IsNullOrWhiteSpace(slotId) || slotId.Length > 64)
            {
                if (log)
                    GameLog.Warning("Save slot id is empty or too long.");
                return false;
            }

            for (int i = 0; i < slotId.Length; i++)
            {
                char c = slotId[i];
                if (char.IsLetterOrDigit(c) || c == '_' || c == '-')
                    continue;

                if (log)
                    GameLog.Warning($"Save slot id '{slotId}' contains invalid characters.");
                return false;
            }

            return true;
        }
    }
}
