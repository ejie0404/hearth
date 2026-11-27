using UnityEngine;

namespace Hearthroot.Interaction
{
    /// <summary>
    /// Optional helper for world objects that implement <see cref="IInteractable"/>.
    /// </summary>
    public abstract class InteractableBase : MonoBehaviour, IInteractable
    {
        [SerializeField] string prompt = "Interact";

        public virtual string Prompt => prompt;

        public virtual bool CanInteract(PlayerInteractor player)
        {
            return isActiveAndEnabled;
        }

        public abstract void Interact(PlayerInteractor player);

        protected void SetPrompt(string value)
        {
            prompt = value;
        }
    }
}
