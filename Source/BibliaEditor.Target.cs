using UnrealBuildTool;
public class BibliaEditorTarget : TargetRules
{
    public BibliaEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        ExtraModuleNames.Add("Biblia");
    }
}
