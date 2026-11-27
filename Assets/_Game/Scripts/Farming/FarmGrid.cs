using System.Collections.Generic;
using Hearthroot.Core.Logging;
using Hearthroot.Saving;

namespace Hearthroot.Farming
{
    /// <summary>
    /// In-memory farm grid holding <see cref="FarmGridState"/>. Data only — no hoe/till loop.
    /// </summary>
    public sealed class FarmGrid : IFarmGrid, ISaveable
    {
        public const int DefaultWidth = 16;
        public const int DefaultHeight = 16;

        private FarmGridState _state;

        public int Width => _state != null ? _state.Width : 0;
        public int Height => _state != null ? _state.Height : 0;
        public FarmGridState State => _state;

        public FarmGrid() : this(DefaultWidth, DefaultHeight)
        {
        }

        public FarmGrid(int width, int height)
        {
            _state = CreateState(width, height);
        }

        public FarmGrid(FarmGridState state)
        {
            LoadState(state);
        }

        public bool InBounds(int x, int y)
        {
            return _state != null && x >= 0 && y >= 0 && x < _state.Width && y < _state.Height;
        }

        public bool TryGetTile(int x, int y, out FarmTileState tile)
        {
            if (!InBounds(x, y))
            {
                tile = null;
                return false;
            }

            int index = FarmGridState.ToIndex(x, y, _state.Width);
            tile = _state.Tiles[index];
            if (tile == null)
            {
                tile = new FarmTileState { GridX = x, GridY = y };
                _state.Tiles[index] = tile;
            }

            return true;
        }

        /// <summary>Replaces a tile's data. Does not till, plant, spend stamina, or play FX.</summary>
        public bool TrySetTile(int x, int y, FarmTileState tile)
        {
            if (!InBounds(x, y))
                return false;

            int index = FarmGridState.ToIndex(x, y, _state.Width);
            if (tile == null)
            {
                _state.Tiles[index] = new FarmTileState { GridX = x, GridY = y };
                return true;
            }

            tile.GridX = x;
            tile.GridY = y;
            _state.Tiles[index] = tile;
            return true;
        }

        public void LoadState(FarmGridState state)
        {
            if (state == null || state.Width < 1 || state.Height < 1)
            {
                GameLog.Warning("FarmGrid received invalid state; creating a default grid.");
                _state = CreateState(DefaultWidth, DefaultHeight);
                return;
            }

            int expected = state.Width * state.Height;
            var tiles = new FarmTileState[expected];

            if (state.Tiles != null)
            {
                int copy = state.Tiles.Length < expected ? state.Tiles.Length : expected;
                for (int i = 0; i < copy; i++)
                {
                    FarmTileState src = state.Tiles[i];
                    int x = i % state.Width;
                    int y = i / state.Width;
                    tiles[i] = src != null ? src : new FarmTileState { GridX = x, GridY = y };
                    tiles[i].GridX = x;
                    tiles[i].GridY = y;
                }

                if (state.Tiles.Length > expected)
                {
                    GameLog.Warning(
                        $"FarmGrid state had {state.Tiles.Length - expected} extra tile(s); extras were not applied.");
                }
            }

            for (int i = 0; i < expected; i++)
            {
                if (tiles[i] != null)
                    continue;
                tiles[i] = new FarmTileState
                {
                    GridX = i % state.Width,
                    GridY = i / state.Width
                };
            }

            _state = new FarmGridState
            {
                Width = state.Width,
                Height = state.Height,
                Tiles = tiles
            };
        }

        public void Capture(GameSaveData data)
        {
            if (data == null)
            {
                GameLog.Error("FarmGrid.Capture received null GameSaveData.");
                return;
            }

            var list = new List<FarmTileState>();
            if (_state != null && _state.Tiles != null)
            {
                for (int i = 0; i < _state.Tiles.Length; i++)
                {
                    FarmTileState tile = _state.Tiles[i];
                    if (tile == null || tile.IsDefault)
                        continue;
                    list.Add(tile.Clone());
                }
            }

            data.FarmTiles = list;
        }

        public void Restore(GameSaveData data)
        {
            if (data == null || data.FarmTiles == null)
            {
                GameLog.Warning("Farm tile save missing; leaving current grid unchanged.");
                return;
            }

            if (_state == null)
                _state = CreateState(DefaultWidth, DefaultHeight);

            for (int i = 0; i < _state.Tiles.Length; i++)
            {
                int x = i % _state.Width;
                int y = i / _state.Width;
                _state.Tiles[i] = new FarmTileState { GridX = x, GridY = y };
            }

            for (int i = 0; i < data.FarmTiles.Count; i++)
            {
                FarmTileState saved = data.FarmTiles[i];
                if (saved == null)
                    continue;
                if (!TrySetTile(saved.GridX, saved.GridY, saved.Clone()))
                    GameLog.Warning($"Saved farm tile ({saved.GridX},{saved.GridY}) is out of bounds and was skipped.");
            }
        }

        private static FarmGridState CreateState(int width, int height)
        {
            int w = width < 1 ? DefaultWidth : width;
            int h = height < 1 ? DefaultHeight : height;
            var tiles = new FarmTileState[w * h];
            for (int y = 0; y < h; y++)
            {
                for (int x = 0; x < w; x++)
                    tiles[FarmGridState.ToIndex(x, y, w)] = new FarmTileState { GridX = x, GridY = y };
            }

            return new FarmGridState
            {
                Width = w,
                Height = h,
                Tiles = tiles
            };
        }
    }
}
