namespace Hearthroot.Saving
{
    /// <summary>
    /// Participant that can write into and read from a <see cref="GameSaveData"/> blob.
    /// </summary>
    public interface ISaveable
    {
        void Capture(GameSaveData data);
        void Restore(GameSaveData data);
    }
}
