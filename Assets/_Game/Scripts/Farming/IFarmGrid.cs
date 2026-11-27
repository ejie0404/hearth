namespace Hearthroot.Farming
{
    /// <summary>
    /// Read access to farm tile data. Mutation gameplay belongs in Phase 2.
    /// </summary>
    public interface IFarmGrid
    {
        int Width { get; }
        int Height { get; }
        bool InBounds(int x, int y);
        bool TryGetTile(int x, int y, out FarmTileState tile);
    }
}
