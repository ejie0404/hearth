namespace Hearthroot.Interaction
{
    public interface IToolUsable
    {
        bool CanUseTool(PlayerInteractor player, int hotbarIndex);
        void UseTool(PlayerInteractor player, int hotbarIndex);
    }
}
