namespace Hearthroot.Core
{
    /// <summary>
    /// Optional frame tick for non-MonoBehaviour systems.
    /// </summary>
    public interface ITickable
    {
        void Tick(float deltaTime);
    }
}
