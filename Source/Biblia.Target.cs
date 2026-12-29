using UnrealBuildTool;
public class BibliaTarget : TargetRules
{
    public BibliaTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("Biblia");
    }
}
