using Hearthroot.Player;
using UnityEngine;

namespace Hearthroot.Interaction
{
    public sealed class InteractableSign : InteractableBase
    {
        [SerializeField] [TextArea] string message = "Welcome to Wickstead Hollow.";

        public string Message
        {
            get => message;
            set => message = value;
        }

        void Reset()
        {
            SetPrompt("Read");
        }

        void Awake()
        {
            if (string.IsNullOrEmpty(Prompt) || Prompt == "Interact")
            {
                SetPrompt("Read");
            }
        }

        public override void Interact(PlayerInteractor player)
        {
            Debug.Log("[Hearthroot] " + message);
            PrototypeHud.Toast(message);
        }
    }
}
