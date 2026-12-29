"""The armies and assemblies of Judges: the same people of the cast, thinned for instancing.

Every gesture is one mesh named Tipo_Clip: the first pose of the clip, and the others as morph targets, so the
page can glide from pose to pose with a different phase for each person. Heads keep more faces than bodies, or the
features would be lost. The colours are baked in the vertices. Run after build.py:
blender -b --factory-startup -P Art/multitud.py
"""
from pathlib import Path

import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
LOOP = [i / 8 for i in range(8)]
CALM = [i / 5 for i in range(5)]
BLOW = [i / 9 for i in range(10)]
DROP = [i / 7 for i in range(8)]  # a fall is read once, from the first pose to the last
# model: (name, faces of the head, faces of the rest, poses of each clip)
PEOPLE = {"Soldado": ("Soldado", 900, 900, {"Walk": LOOP, "Run": LOOP, "Guard": CALM, "Attack": BLOW, "Lift": CALM, "Fall": DROP}),
          "Siervo": ("Pueblo", 900, 800, {"Walk": LOOP, "Idle": CALM, "Struck": [1], "Lament": CALM, "Lift": CALM, "Run": LOOP, "Ears": CALM}),
          "Hija": ("Mujer", 800, 800, {"Walk": LOOP, "Idle": CALM, "Lament": CALM, "Dance": LOOP, "Run": LOOP, "Ears": CALM, "Fallen": [0]})}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
made = []
for name, (tag, face_size, body_size, poses) in PEOPLE.items():
    with bpy.data.libraries.load(str(root / "Art" / f"{name}.blend")) as (_, data):
        data.objects = [o for o in _.objects if o in (name, f"{name}_Rig")] or _.objects
        data.actions = list(_.actions)
    with bpy.data.libraries.load(str(root / "Art/Gestos.blend")) as (_, more):  # same skeleton, more gestures
        more.actions = [a for a in _.actions if a.split(".")[0].split("_")[-1] in poses and not any(a.split(".")[0].split("_")[-1] == b.split(".")[0].split("_")[-1] for b in (x.name for x in data.actions))]
    known = {a.name.split(".")[0].split("_")[-1] for a in [*more.actions, *data.actions]}
    with bpy.data.libraries.load(str(root / "Art/Siervo.blend")) as (_, rest):  # the fall belongs to the servant
        rest.actions = [a for a in _.actions if a.split(".")[0].split("_")[-1] in set(poses) - known]
    rig = next(o for o in data.objects if o.type == "ARMATURE")
    obj = next(o for o in data.objects if o.type == "MESH")
    actions = {a.name.split(".")[0].split("_")[-1]: a for a in [*rest.actions, *more.actions, *data.actions]}
    for o in (rig, obj):
        scene.collection.objects.link(o)
    mesh = obj.data
    if mesh.shape_keys:
        obj.shape_key_clear()
    tint = np.ones((len(mesh.vertices), 4), np.float32)
    paint = mesh.color_attributes["Color"]
    per_vertex = paint.domain == "POINT"
    rows = np.ones((len(paint.data), 4), np.float32)
    paint.data.foreach_get("color", rows.ravel())
    base = np.array([m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value for m in mesh.materials])
    done = np.zeros(len(mesh.vertices), bool)
    for face in mesh.polygons:
        for loop in face.loop_indices:
            v = mesh.loops[loop].vertex_index
            if not done[v]:
                done[v] = True
                tint[v, :3] = rows[v if per_vertex else loop, :3] * base[face.material_index, :3]
    mesh.color_attributes.remove(paint)
    layer = mesh.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    layer.data.foreach_set("color", tint.ravel())
    mesh.color_attributes.active_color = layer
    mesh.materials.clear()
    coat = bpy.data.materials.get("Multitud") or bpy.data.materials.new("Multitud")
    coat.use_nodes = True
    coat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .86
    mesh.materials.append(coat)
    mesh.polygons.foreach_set("material_index", np.zeros(len(mesh.polygons), int))
    mesh.calc_loop_triangles()
    bpy.context.view_layer.objects.active = obj
    # the head (above the neck, at rest) and the rest are thinned apart
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="DESELECT")
    bpy.ops.object.mode_set(mode="OBJECT")
    for face in mesh.polygons:
        face.select = min((obj.matrix_world @ mesh.vertices[v].co).z for v in face.vertices) > 1.50
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="SELECTED")
    bpy.ops.object.mode_set(mode="OBJECT")
    head = next(o for o in bpy.context.selected_objects if o != obj)
    for part, size in ((obj, body_size), (head, face_size)):
        part.data.calc_loop_triangles()
        thin = part.modifiers.new("Ligero", "DECIMATE")
        thin.ratio = min(1, size / len(part.data.loop_triangles))
        with bpy.context.temp_override(object=part, active_object=part):
            bpy.ops.object.modifier_move_to_index(modifier=thin.name, index=0)
            bpy.ops.object.modifier_apply(modifier=thin.name)
    bpy.ops.object.select_all(action="DESELECT")
    head.select_set(True)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.join()
    mesh = obj.data
    armature = next(m for m in obj.modifiers if m.type == "ARMATURE")
    armature.object, armature.show_viewport = rig, True
    rig.animation_data_create()
    for track in list(rig.animation_data.nla_tracks):
        rig.animation_data.nla_tracks.remove(track)
    for title, shares in poses.items():
        act = actions[title]
        rig.animation_data.action = act
        if act.slots:
            rig.animation_data.action_slot = act.slots[0]
        f0, f1 = act.frame_range
        twin = None
        for i, share in enumerate(shares):
            scene.frame_set(round(f0 + (f1 - f0) * share))
            still = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            if twin is None:
                twin = bpy.data.objects.new(f"{tag}_{title}", still)
                twin.matrix_world = obj.matrix_world
                twin.shape_key_add(name="Basis")
                made.append(twin)
                continue
            where = np.empty(len(still.vertices) * 3, np.float32)
            still.vertices.foreach_get("co", where)
            twin.shape_key_add(name=f"p{i}", from_mix=False).data.foreach_set("co", where)
            bpy.data.meshes.remove(still)
    print(tag, len(mesh.polygons), "faces", sorted(actions))
    for o in (rig, obj):
        scene.collection.objects.unlink(o)
for o in made:
    scene.collection.objects.link(o)
bpy.ops.object.select_all(action="DESELECT")
for o in made:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root / "Web/Multitud.glb"), use_selection=True, export_format="GLB", export_yup=True,
                          export_animations=False, export_texcoords=False, export_vertex_color="ACTIVE", export_skins=False, export_morph=True, export_morph_normal=False, export_normals=False, export_try_sparse_sk=False)
