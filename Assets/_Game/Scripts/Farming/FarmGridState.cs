using System;

namespace Hearthroot.Farming
{
    /// <summary>
    /// Serializable rectangular farm grid.
    /// </summary>
    [Serializable]
    public sealed class FarmGridState
    {
        public int Width;
        public int Height;
        public FarmTileState[] Tiles;

        public int ExpectedTileCount => Math.Max(0, Width) * Math.Max(0, Height);

        public static int ToIndex(int x, int y, int width)
        {
            return y * width + x;
        }
    }
}
