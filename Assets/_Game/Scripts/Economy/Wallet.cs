using System;
using Hearthroot.Core.Events;
using Hearthroot.Core.Logging;
using Hearthroot.Saving;

namespace Hearthroot.Economy
{
    /// <summary>
    /// In-game coin purse. Coins are not an inventory item.
    /// </summary>
    [Serializable]
    public sealed class Wallet : ISaveable
    {
        public int Coins;

        public event Action<int> Changed;

        public Wallet() : this(0)
        {
        }

        public Wallet(int startingCoins)
        {
            Coins = startingCoins < 0 ? 0 : startingCoins;
        }

        public void Add(int amount)
        {
            if (amount <= 0)
            {
                if (amount < 0)
                    GameLog.Warning("Wallet.Add ignored a negative amount.");
                return;
            }

            if (Coins > int.MaxValue - amount)
                Coins = int.MaxValue;
            else
                Coins += amount;

            RaiseChanged();
        }

        public bool TrySpend(int amount)
        {
            if (amount < 0)
            {
                GameLog.Warning("Wallet.TrySpend rejected a negative amount.");
                return false;
            }

            if (amount == 0)
                return true;

            if (Coins < amount)
                return false;

            Coins -= amount;
            RaiseChanged();
            return true;
        }

        public void Capture(GameSaveData data)
        {
            if (data == null)
            {
                GameLog.Error("Wallet.Capture received null GameSaveData.");
                return;
            }

            if (data.Inventory == null)
                data.Inventory = new InventorySaveData();

            data.Inventory.Coins = Coins < 0 ? 0 : Coins;
        }

        public void Restore(GameSaveData data)
        {
            if (data == null || data.Inventory == null)
            {
                GameLog.Warning("Wallet save missing; leaving current coins unchanged.");
                return;
            }

            Coins = data.Inventory.Coins < 0 ? 0 : data.Inventory.Coins;
            RaiseChanged();
        }

        private void RaiseChanged()
        {
            Changed?.Invoke(Coins);
            GameEvents.RaiseCoinsChanged(Coins);
        }
    }
}
