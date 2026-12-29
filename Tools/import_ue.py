"""Unreal Editor Python, UE 5.5. Imports skeletal cast, biblical fauna, Uz scenic props & dialogue audio."""
from pathlib import Path
import subprocess
import unreal as ue

root = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir()))
assets = ue.AssetToolsHelpers.get_asset_tools()
audio = root / "Intermediate/Dialogue"
audio.mkdir(parents=True, exist_ok=True)
for mp3 in (root / "Web").glob("Line*.mp3"):
    wav = audio / (mp3.stem + ".wav")
    if not wav.exists():
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp3), str(wav)], check=True)

for path in sorted((root / "Art").glob("*.fbx")) + sorted(audio.glob("Line*.wav")):
    target = "/Game/Job/" + path.stem
    if ue.EditorAssetLibrary.does_asset_exist(target):
        continue
    task = ue.AssetImportTask()
    task.filename = str(path)
    task.destination_path = "/Game/Job"
    task.destination_name = path.stem
    task.automated = True
    task.save = True
    if path.suffix == ".fbx":
        options = ue.FbxImportUI()
        options.automated_import_should_detect_type = False
        options.import_materials = True
        if path.stem == "Escenarios":
            options.mesh_type_to_import = ue.FBXImportType.FBXIT_STATIC_MESH
            options.import_as_skeletal = False
            options.static_mesh_import_data.combine_meshes = False
            options.static_mesh_import_data.auto_generate_collision = True
        else:
            options.mesh_type_to_import = ue.FBXImportType.FBXIT_SKELETAL_MESH
            options.import_as_skeletal = True
            options.skeletal_mesh_import_data.import_morph_targets = True
            options.import_animations = True
            options.skeletal_mesh_import_data.import_content_type = (
                ue.FBXImportContentType.FBXICT_ALL
            )
            options.skeletal_mesh_import_data.use_t0_as_ref_pose = False
        task.options = options
    assets.import_asset_tasks([task])
    if path.stem != "Escenarios" and not ue.EditorAssetLibrary.does_asset_exist(target):
        raise RuntimeError("Falta " + target)
