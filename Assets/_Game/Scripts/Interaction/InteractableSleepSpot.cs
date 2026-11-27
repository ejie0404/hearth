using Hearthroot.Core;
using Hearthroot.Player;
using UnityEngine;

namespace Hearthroot.Interaction
{
    public sealed class InteractableSleepSpot : InteractableBase
    {
        void Awake()
        {
            if (string.IsNullOrEmpty(Prompt) || Prompt == "Interact")
            {
                SetPrompt("Sleep");
            }
        }

        public override void Interact(PlayerInteractor player)
        {
            ExternalServiceHub.AdvanceDay();
            if (player != null && player.Stamina != null)
            {
                player.Stamina.RestoreFull();
            }

            PrototypeHud.Toast("You sleep until morning. Stamina restored.");
        }
    }
}
