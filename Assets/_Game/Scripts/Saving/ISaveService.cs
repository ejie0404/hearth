namespace Hearthroot.Saving
{
    /// <summary>
    /// Slot-based save persistence. Implementations must not throw on corrupt files.
    /// </summary>
    public interface ISaveService
    {
        bool TrySave(string slotId, GameSaveData data);
        bool TryLoad(string slotId, out GameSaveData data);
        bool Exists(string slotId);
        bool Delete(string slotId);
    }
}
