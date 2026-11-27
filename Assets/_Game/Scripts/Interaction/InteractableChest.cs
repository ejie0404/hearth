using Hearthroot.Core;
using Hearthroot.Player;
using UnityEngine;

namespace Hearthroot.Interaction
{
    public sealed class InteractableChest : InteractableBase
    {
        [SerializeField] string bonusItemId = "resource.fiber";
        [SerializeField] int bonusCount = 2;
        bool _opened;

        void Awake()
        {
            if (string.IsNullOrEmpty(Prompt) || Prompt == "Interact")
            {
                SetPrompt("Open crate");
            }
        }

        public override void Interact(PlayerInteractor player)
        {
            _opened = !_opened;
            if (_opened)
            {
                Debug.Log("[Hearthroot] The crate creaks open. Storage UI arrives later.");
                PrototypeHud.Toast("Crate opened. Storage UI comes later.");
                if (!string.IsNullOrEmpty(bonusItemId))
                {
                    ExternalServiceHub.TryAddItem(bonusItemId, bonusCount);
                }
            }
            else
            {
                PrototypeHud.Toast("Crate closed.");
            }
        }
    }
}
