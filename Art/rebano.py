"""The multitude of 1:3 and 42:12: the very same sheep and camels, thinned for instancing.

Every distant animal is cut from the full model, with its coat colours baked in and two grazing poses as shape keys,
so near and far animals look alike. Run after build.py: blender -b --factory-startup -P Art/rebano.py
"""
from pathlib import Path

import bpy
import numpy as np

root = Path(__file__).resolve().parents[1]
HERD = {"Oveja": (760, 260), "Camello": (1050, 340)}  # triangles near and far

bpy.ops.wm.read_factory_settings(use_empty=True)
made = []
for name, sizes in HERD.items():
    with bpy.data.libraries.load(str(root / "Art" / f"{name}.blend")) as (_, data):
        data.objects = [f"{name}_Rig", name]
        data.actions = [f"{a}" for a in _.actions]
    rig, source = data.objects
    actions = {a.name.split(".")[0]: a for a in data.actions}
    for obj in (rig, source):
        bpy.context.scene.collection.objects.link(obj)
    for size, tag in zip(sizes, ("Cerca", "Lejos")):
        obj = source.copy()
        obj.data = source.data.copy()
        obj.name = f"{name}_{tag}"
        bpy.context.scene.collection.objects.link(obj)
        mesh = obj.data
        # the colour of the material goes into each vertex, and the herd needs a single one
        tint = np.ones((len(mesh.vertices), 4), np.float32)
        paint = mesh.color_attributes["Color"]
        paint.data.foreach_get("color", tint.ravel())
        base = np.array([m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value for m in mesh.materials])
        for face in mesh.polygons:
            for v in face.vertices:
                if tint[v, 3] < 2:
                    tint[v] = [*(tint[v, :3] * base[face.material_index, :3]), 2]
        tint[:, 3] = 1
        paint.data.foreach_set("color", tint.ravel())
        mesh.materials.clear()
        coat = bpy.data.materials.get("Rebano") or bpy.data.materials.new("Rebano")
        coat.use_nodes = True
        coat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = .86
        mesh.materials.append(coat)
        mesh.polygons.foreach_set("material_index", np.zeros(len(mesh.polygons), int))
        bpy.context.view_layer.objects.active = obj
        mesh.calc_loop_triangles()
        thin = obj.modifiers.new("Ligero", "DECIMATE")
        thin.ratio = size / len(mesh.loop_triangles)
        with bpy.context.temp_override(object=obj, active_object=obj):
            bpy.ops.object.modifier_move_to_index(modifier=thin.name, index=0)
            bpy.ops.object.modifier_apply(modifier=thin.name)
        mesh.validate()
        armature = next(m for m in obj.modifiers if m.type == "ARMATURE")
        armature.object = rig
        armature.show_viewport = True

        def pose(action, share):
            act = actions[action]
            rig.animation_data_create()
            rig.animation_data.action = act
            if act.slots:
                rig.animation_data.action_slot = act.slots[0]
            f0, f1 = act.frame_range
            bpy.context.scene.frame_set(round(f0 + (f1 - f0) * share))
            shaped = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
            out = np.empty(len(shaped.vertices) * 3, np.float32)
            shaped.vertices.foreach_get("co", out)
            return out
        # the lowest and a halfway moment of the grazing clip, found by the height of the muzzle
        front = None
        heights = []
        for share in np.linspace(0, .98, 25):
            p = pose("Graze", share).reshape(-1, 3)
            front = p[:, 1].argmin() if front is None else front
            heights.append(p[front, 2])
        stand = pose("Idle", 0)
        low = np.linspace(0, .98, 25)[int(np.argmin(heights))]
        top = stand.reshape(-1, 3)[front, 2]
        half = np.linspace(0, .98, 25)[int(np.argmin(np.abs(np.array(heights) - (min(heights) + top) / 2)))]
        down, middle = pose("Graze", low), pose("Graze", half)
        obj.modifiers.remove(armature)
        obj.parent = None
        obj.vertex_groups.clear()
        mesh.vertices.foreach_set("co", stand)
        obj.shape_key_add(name="Basis")
        for key, shape in (("Media", middle), ("Baja", down)):
            target = obj.shape_key_add(name=key)
            target.data.foreach_set("co", shape)
            target.value = 0
        made.append(obj)
        print(obj.name, len(mesh.polygons), "caras", round(top, 2), round(min(heights), 2))
bpy.ops.object.select_all(action="DESELECT")
for obj in made:
    obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root / "Web/Rebano.glb"), export_format="GLB", use_selection=True, export_animations=False,
                          export_vertex_color="ACTIVE", export_texcoords=False, export_morph_normal=False)
