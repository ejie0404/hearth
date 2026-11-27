using Hearthroot.Core;
using Hearthroot.Player;
using UnityEngine;

namespace Hearthroot.Interaction
{
    public sealed class InteractablePickup : InteractableBase
    {
        [SerializeField] string itemId = "resource.fiber";
        [SerializeField] int quantity = 1;
        [SerializeField] bool consumeOnPickup = true;

        public string ItemId
        {
            get => itemId;
            set => itemId = value;
        }

        public int Quantity
        {
            get => quantity;
            set => quantity = Mathf.Max(1, value);
        }

        void Awake()
        {
            if (string.IsNullOrEmpty(Prompt) || Prompt == "Interact")
            {
                SetPrompt("Pick up");
            }
        }

        public override void Interact(PlayerInteractor player)
        {
            if (string.IsNullOrEmpty(itemId))
            {
                Debug.Log("[Hearthroot] Pickup has no item id.");
                return;
            }

            if (ExternalServiceHub.TryAddItem(itemId, quantity))
            {
                string name = ExternalServiceHub.GetItemDisplayName(itemId);
                PrototypeHud.Toast("Picked up " + name + " x" + quantity + ".");
                if (consumeOnPickup)
                {
                    gameObject.SetActive(false);
                }

                return;
            }

            Debug.Log("[Hearthroot] Pickup '" + itemId + "' x" + quantity + " (inventory missing or full).");
            PrototypeHud.Toast("Can't carry that.");
        }
    }
}
