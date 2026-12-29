"""Generador de fauna bíblica articulada y kits escenográficos de Uz (Blender 4.3 y 5.3).
Metros, Z arriba, frente -Y, origen en apoyo de suelo (Z=0). Validado con blender-skills.

Fauna articulada (GLB + FBX + .blend con clips NLA sin pops/hitches):
  - Oveja    (Job 1:3, 1:16, 42:12 — siete mil / catorce mil ovejas)
  - Camello  (Job 1:3, 1:17, 42:12 — tres mil / seis mil camellos)
  - Buey     (Job 1:3, 1:14, 39:12, 42:12 — quinientas / mil yuntas de bueyes, arando)
  - Asna     (Job 1:3, 1:14, 39:5-8, 42:12 — asnas paciendo y asno montés libre)
  - Leon     (Job 4:10, 28:8, 38:39, 39:1-2 — león y leoncillos en guarida)
  - Caballo  (Job 39:19-25 — caballo de batalla con crin que escarba la tierra)
  - Avestruz (Job 39:13-18 — avestruz batiendo alas junto a sus huevos en el polvo)
  - Aguila   (Job 9:26, 28:7, 39:26-30 — gavilán/águila remontándose hacia la peña)
  - Cuervo   (Job 38:41, 39:3 — cuervo en vuelo y buscando alimento)
  - Behemot  (Job 40:15-24 — Behemot entre cañas y sauces del río, cola como cedro)

Escenografía y arquitectura modular (Escenarios.glb + Escenarios.fbx + Escenarios.blend):
  - Corral       (muro de piedra seca, postes de cedro, puerta rústica, comedero de heno y abrevadero)
  - Altar        (altar de piedras sin labrar para los holocaustos del alba, Job 1:5 y 42:8)
  - Arado        (yugo y arado de madera con reja de bronce para las yuntas, Job 1:14)
  - CasaBanquete (casa del primogénito con pórtico de columnas, tinajas y versión intacta/azotada, Job 1:4,13,19)
  - Cenizas      (montículo de ceniza, tiestos de barro roto y hogar apagado, Job 2:8, 42:6)
  - PuertaCiudad (arco monumental de adobe y piedra con banco de ancianos para juicio, Job 29:7)
  - Mina         (boca de galería subterránea con vigas, vetas de zafiro y polvo de oro, Job 28:1-6)
  - SaucesCana   (grupo ribereño de sauces, juncos, papiro y árbol talado con retoño verde, Job 8:11, 14:7-9, 40:21-22)
  - TelarAlfar   (bastidor con lanzadera de tejedor y torno con vasija de barro fresco, Job 7:6, 10:9)
"""
import math
import os
import sys
from math import cos, pi, sin
from pathlib import Path

import bpy as b
if b.app.version >= (4, 5, 0):
    from bpy_extras import anim_utils
from mathutils import Euler, Quaternion, Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "Art"))
import beasts
from sculpt import rgb
op = b.ops
mats = {}


def ensure_material(color, roughness=0.74, metallic=0.0, emission=0.0):
    key = (color, round(roughness, 2), round(metallic, 2), round(emission, 2))
    if key in mats and mats[key].name in b.data.materials:
        return mats[key]
    m = b.data.materials.new(f"Mat_{color}_{int(roughness*100)}_{int(metallic*100)}")
    rgba = [*rgb(color), 1.0]
    m.diffuse_color = rgba
    m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = rgba
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    if emission > 0:
        shader.inputs["Emission Color"].default_value = rgba
        shader.inputs["Emission Strength"].default_value = emission
    mats[key] = m
    return m


def part(name, color, pos, scale, taper=None, segs=14, rings=None, roughness=0.74, metallic=0.0, emission=0.0):
    if taper is None:
        if rings is None:
            op.mesh.primitive_ico_sphere_add(subdivisions=2, calc_uvs=True)
        else:
            op.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, calc_uvs=True)
    else:
        op.mesh.primitive_cone_add(vertices=segs, radius1=1, radius2=taper, depth=2, calc_uvs=True)
    o = b.context.object
    o.name = name
    o.location = pos
    o.scale = scale
    o.data.materials.append(ensure_material(color, roughness, metallic, emission))
    return o


def box_part(name, color, pos, scale, rot=(0.0, 0.0, 0.0), roughness=0.80, metallic=0.0, emission=0.0):
    op.mesh.primitive_cube_add(size=2.0, calc_uvs=True)
    o = b.context.object
    o.name = name
    o.location = pos
    o.scale = scale
    o.rotation_euler = rot
    o.data.materials.append(ensure_material(color, roughness, metallic, emission))
    return o


def rod(name, color, a, z, radius, taper=1.0, cuts=1, segs=14, roughness=0.74, metallic=0.0, emission=0.0):
    v = Vector(z) - Vector(a)
    if cuts <= 1:
        o = part(name, color, Vector(a) + v / 2, (radius, radius, max(v.length / 2, 1e-4)), taper, segs=segs,
                 roughness=roughness, metallic=metallic, emission=emission)
        o.rotation_euler = v.to_track_quat("Z", "Y").to_euler()
        return o
    op.mesh.primitive_cylinder_add(vertices=segs, radius=1, depth=2, calc_uvs=True)
    o = b.context.object
    o.name = name
    o.data.materials.append(ensure_material(color, roughness, metallic, emission))
    op.object.mode_set(mode="EDIT")
    import bmesh

    bm = bmesh.from_edit_mesh(o.data)
    side_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 0.5]
    if cuts > 1 and side_edges:
        bmesh.ops.subdivide_edges(bm, edges=side_edges, cuts=cuts - 1)
    for vert in bm.verts:
        t = (vert.co.z + 1.0) * 0.5
        r = (1.0 - t) * 1.0 + t * taper
        vert.co.x *= r
        vert.co.y *= r
    bmesh.update_edit_mesh(o.data)
    op.object.mode_set(mode="OBJECT")
    o.location = Vector(a) + v / 2
    o.scale = (radius, radius, max(v.length / 2, 1e-4))
    o.rotation_euler = v.to_track_quat("Z", "Y").to_euler()
    return o


def smoothstep(edge0, edge1, x):
    if abs(edge1 - edge0) < 1e-6:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def assign_part_weights(obj, weights_fn):
    b.context.view_layer.update()
    mw = obj.matrix_world
    for v in obj.data.vertices:
        co = mw @ v.co
        wmap = weights_fn(co)
        total = sum(w for w in wmap.values() if w > 1e-4)
        if total <= 1e-6:
            continue
        for bname, w in wmap.items():
            if w > 1e-4:
                vg = obj.vertex_groups.get(bname) or obj.vertex_groups.new(name=bname)
                vg.add([v.index], w / total, "REPLACE")


def build_armature(name, bone_specs):
    arm_data = b.data.armatures.new(f"{name}_ArmData")
    arm_obj = b.data.objects.new(f"{name}_Rig", arm_data)
    b.context.scene.collection.objects.link(arm_obj)
    b.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)
    op.object.mode_set(mode="EDIT")
    ebones = arm_data.edit_bones
    for bname, parent, head, tail, connected, roll in bone_specs:
        eb = ebones.new(bname)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        eb.roll = roll
        eb.use_deform = True
        if parent:
            eb.parent = ebones[parent]
            eb.use_connect = connected
    op.object.mode_set(mode="OBJECT")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return arm_obj


def finalize_mesh(mesh_name, parts, snap_ground=True):
    op.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    b.context.view_layer.objects.active = parts[0]
    op.object.transform_apply(location=True, rotation=True, scale=True)
    if len(parts) > 1:
        op.object.join()
    mesh_obj = b.context.view_layer.objects.active
    mesh_obj.name = mesh_name
    mesh_obj.data.name = f"{mesh_name}_Mesh"

    op.object.mode_set(mode="EDIT")
    op.mesh.select_all(action="SELECT")
    op.mesh.quads_convert_to_tris(quad_method="BEAUTY", ngon_method="BEAUTY")
    op.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.014)
    op.object.mode_set(mode="OBJECT")

    if snap_ground:
        min_z = min((mesh_obj.matrix_world @ v.co).z for v in mesh_obj.data.vertices)
        if abs(min_z) > 1e-5:
            for v in mesh_obj.data.vertices:
                v.co.z -= min_z
    for poly in mesh_obj.data.polygons:
        poly.use_smooth = True
    return mesh_obj


def join_and_skin(mesh_name, parts, arm_obj, snap_ground=True):
    mesh_obj = finalize_mesh(mesh_name, parts, snap_ground=snap_ground)
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    mod.use_vertex_groups = True

    op.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    b.context.view_layer.objects.active = mesh_obj
    op.object.vertex_group_clean(group_select_mode="ALL", limit=0.005, keep_single=True)
    op.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
    op.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
    return mesh_obj


def q_local(arm_obj, bone_name, world_euler_xyz):
    bn = arm_obj.data.bones[bone_name]
    rest_w = bn.matrix_local.to_3x3().normalized().to_quaternion()
    dq_w = Euler(world_euler_xyz, "XYZ").to_quaternion()
    return rest_w.inverted() @ dq_w @ rest_w


def write_action(arm_obj, clip_name, f0, f1, pose_sampler):
    act = b.data.actions.new(clip_name)
    act.use_fake_user = True
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act
    bag = None
    if b.app.version >= (4, 5, 0):
        slot = arm_obj.animation_data.action_slot
        if slot is None:
            slot = act.slots.new(id_type="OBJECT", name=arm_obj.name)
            arm_obj.animation_data.action_slot = slot
        bag = anim_utils.action_ensure_channelbag_for_slot(act, slot)

    rot_tracks = {pb.name: [] for pb in arm_obj.pose.bones}
    loc_tracks = {}
    prev_q = {}

    for f in range(f0, f1 + 1):
        rots, locs = pose_sampler(f, f0, f1)
        for pb in arm_obj.pose.bones:
            q = rots.get(pb.name, Quaternion((1.0, 0.0, 0.0, 0.0))).normalized()
            if pb.name in prev_q and q.dot(prev_q[pb.name]) < 0:
                q = -q
            prev_q[pb.name] = q.copy()
            rot_tracks[pb.name].append((f, q))
        for bname, loc in locs.items():
            loc_tracks.setdefault(bname, []).append((f, Vector(loc)))

    lin_enum = b.types.Keyframe.bl_rna.properties["interpolation"].enum_items["LINEAR"].value

    def emit_curve(data_path, idx, group_name, pts):
        fc = (
            bag.fcurves.ensure(data_path, index=idx, group_name=group_name)
            if bag
            else act.fcurves.new(data_path, index=idx, action_group=group_name)
        )
        fc.keyframe_points.add(len(pts))
        fc.keyframe_points.foreach_set("co", [val for pt in pts for val in pt])
        fc.keyframe_points.foreach_set("interpolation", [lin_enum] * len(pts))
        fc.update()

    for bname, samples in rot_tracks.items():
        for i in range(4):
            emit_curve(f'pose.bones["{bname}"].rotation_quaternion', i, bname, [(f, q[i]) for f, q in samples])
    for bname, samples in loc_tracks.items():
        for i in range(3):
            emit_curve(f'pose.bones["{bname}"].location', i, bname, [(f, loc[i]) for f, loc in samples])
    return act


def push_nla_clips(arm_obj, actions):
    ad = arm_obj.animation_data
    for act in actions:
        track = ad.nla_tracks.new()
        track.name = act.name
        f0 = int(round(act.frame_range[0]))
        strip = track.strips.new(act.name, f0, act)
        if getattr(act, "slots", None):
            strip.action_slot = act.slots[0]
        track.mute = True
    ad.action = actions[0]
    if getattr(actions[0], "slots", None):
        ad.action_slot = actions[0].slots[0]
    b.context.scene.frame_set(1)


# ==============================================================================
# QUADRUPED TEMPLATE & SPECIES BUILDERS (Oveja, Camello, Buey, Asna, Leon, Caballo, Behemot)
# ==============================================================================

def build_quadruped(name):
    arm_obj = build_armature(name, beasts.specs(beasts.BEASTS[name]))
    mesh_obj = beasts.sculpt_beast(name, arm_obj)
    b.context.scene.render.fps = 30
    b.context.scene.render.fps_base = 1.0
    mesh_obj.modifiers[0].show_viewport = False
    actions = beasts.beast_clips(arm_obj, name, write_action)
    push_nla_clips(arm_obj, actions)
    return arm_obj, mesh_obj, actions


# ==============================================================================
# AVIAN BUILDERS (Aguila, Cuervo, Avestruz)
# ==============================================================================

def build_flying_bird(name, span=1.65, body_col="5c3a1e", wing_col="3a2312", head_col="f0e6d2", beak_col="e0a628"):
    """Rigged soaring/flapping raptor or corvid (Aguila / Cuervo) with Flight and Perch clips."""
    sc = span / 1.65
    bz = 0.26 * sc
    specs = [
        ("root", None, (0, 0, 0), (0, 0, 0.08 * sc), False, 0.0),
        ("hips", "root", (0, 0.06 * sc, bz), (0, -0.10 * sc, bz + 0.03 * sc), False, 0.0),
        ("neck", "hips", (0, -0.10 * sc, bz + 0.03 * sc), (0, -0.22 * sc, bz + 0.09 * sc), True, 0.0),
        ("head", "neck", (0, -0.22 * sc, bz + 0.09 * sc), (0, -0.36 * sc, bz + 0.07 * sc), True, 0.0),
        ("tail", "hips", (0, 0.14 * sc, bz), (0, 0.42 * sc, bz - 0.02 * sc), False, 0.0),
    ]
    for s, tag in ((1, "L"), (-1, "R")):
        specs.extend(
            [
                (f"wing_in.{tag}", "hips", (s * 0.08 * sc, -0.04 * sc, bz + 0.04 * sc), (s * 0.44 * sc, -0.02 * sc, bz + 0.06 * sc), False, 0.0),
                (f"wing_out.{tag}", f"wing_in.{tag}", (s * 0.44 * sc, -0.02 * sc, bz + 0.06 * sc), (s * 0.84 * sc, 0.05 * sc, bz + 0.04 * sc), True, 0.0),
                (f"leg.{tag}", "hips", (s * 0.06 * sc, 0.03 * sc, bz - 0.05 * sc), (s * 0.06 * sc, 0.01 * sc, 0.02 * sc), False, 0.0),
            ]
        )
    arm_obj = build_armature(name, specs)
    parts = []

    pecho = part("Cuerpo", body_col, (0, 0, bz), (0.12 * sc, 0.24 * sc, 0.11 * sc))
    assign_part_weights(pecho, lambda co: {"hips": 1.0})
    parts.append(pecho)

    cabeza = part("Cabeza", head_col, (0, -0.23 * sc, bz + 0.09 * sc), (0.085 * sc, 0.105 * sc, 0.085 * sc))
    assign_part_weights(cabeza, lambda co: {"head": 0.85, "neck": 0.15})
    parts.append(cabeza)

    pico = rod("Pico", beak_col, (0, -0.30 * sc, bz + 0.09 * sc), (0, -0.42 * sc, bz + 0.04 * sc), 0.038 * sc, 0.08)
    assign_part_weights(pico, lambda co: {"head": 1.0})
    parts.append(pico)

    cola = box_part("Cola", wing_col, (0, 0.29 * sc, bz - 0.01 * sc), (0.13 * sc, 0.16 * sc, 0.018 * sc))
    assign_part_weights(cola, lambda co: {"tail": 0.9, "hips": 0.1})
    parts.append(cola)

    for s, tag in ((-1, "R"), (1, "L")):
        ojo = part("Ojo", "120b07", (s * 0.068 * sc, -0.26 * sc, bz + 0.105 * sc), (0.016 * sc, 0.018 * sc, 0.016 * sc))
        assign_part_weights(ojo, lambda co: {"head": 1.0})
        parts.append(ojo)

        ala1 = box_part(f"AlaInt_{tag}", body_col, (s * 0.26 * sc, 0.0, bz + 0.05 * sc), (0.20 * sc, 0.14 * sc, 0.022 * sc))
        assign_part_weights(ala1, lambda co, t=tag: {f"wing_in.{t}": 0.85, "hips": 0.15})
        parts.append(ala1)

        ala2 = box_part(f"AlaExt_{tag}", wing_col, (s * 0.63 * sc, 0.03 * sc, bz + 0.05 * sc), (0.22 * sc, 0.12 * sc, 0.016 * sc), rot=(0, 0, -s * 0.12))
        assign_part_weights(ala2, lambda co, t=tag: {f"wing_out.{t}": 0.85, f"wing_in.{t}": 0.15})
        parts.append(ala2)

        pata = rod(f"Pata_{tag}", beak_col, (s * 0.06 * sc, 0.02 * sc, bz - 0.05 * sc), (s * 0.06 * sc, 0.0, 0.02 * sc), 0.022 * sc, 0.7)
        assign_part_weights(pata, lambda co, t=tag: {f"leg.{t}": 1.0})
        parts.append(pata)

        garra = part(f"Garra_{tag}", beak_col, (s * 0.06 * sc, -0.02 * sc, 0.018 * sc), (0.035 * sc, 0.055 * sc, 0.018 * sc))
        assign_part_weights(garra, lambda co, t=tag: {f"leg.{t}": 1.0})
        parts.append(garra)

    mesh_obj = join_and_skin(name, parts, arm_obj)
    b.context.scene.render.fps = 30
    b.context.scene.render.fps_base = 1.0
    actions = []

    # 1. Flight (frames 1..31, soaring wingbeats)
    def sample_flight(f, f0, f1):
        u = (f - f0) / (f1 - f0)
        a = 2.0 * pi * u
        flap_in = 0.48 * sin(a)
        flap_out = 0.42 * sin(a - 0.55)
        rots = {
            "hips": q_local(arm_obj, "hips", (0.05 * cos(a), 0.0, 0.0)),
            "head": q_local(arm_obj, "head", (-0.04 * cos(a), 0.0, 0.06 * sin(a))),
            "tail": q_local(arm_obj, "tail", (0.10 * cos(a), 0.0, 0.0)),
            "wing_in.L": q_local(arm_obj, "wing_in.L", (0.0, -flap_in, 0.0)),
            "wing_out.L": q_local(arm_obj, "wing_out.L", (0.0, -flap_out, 0.0)),
            "wing_in.R": q_local(arm_obj, "wing_in.R", (0.0, flap_in, 0.0)),
            "wing_out.R": q_local(arm_obj, "wing_out.R", (0.0, flap_out, 0.0)),
            "leg.L": q_local(arm_obj, "leg.L", (-0.55, 0.0, 0.0)),
            "leg.R": q_local(arm_obj, "leg.R", (-0.55, 0.0, 0.0)),
        }
        locs = {"hips": Vector((0.0, 0.0, -0.03 * sc * sin(a)))}
        return rots, locs

    actions.append(write_action(arm_obj, "Flight", 1, 31, sample_flight))

    # 2. Graze / Perch (frames 1..61, folded wings & alert head peck/look)
    def sample_perch(f, f0, f1):
        u = (f - f0) / (f1 - f0)
        a = 2.0 * pi * u
        b2 = 4.0 * pi * u
        peck = 0.5 * (1.0 - cos(a))
        rots = {
            "hips": q_local(arm_obj, "hips", (0.18 - 0.14 * peck, 0.0, 0.0)),
            "neck": q_local(arm_obj, "neck", (-0.25 * peck, 0.0, 0.16 * sin(b2))),
            "head": q_local(arm_obj, "head", (-0.20 * peck, 0.0, 0.22 * cos(a))),
            "tail": q_local(arm_obj, "tail", (-0.12 + 0.10 * sin(b2), 0.0, 0.0)),
            "wing_in.L": q_local(arm_obj, "wing_in.L", (0.0, 0.65, -0.55)),
            "wing_out.L": q_local(arm_obj, "wing_out.L", (0.0, 0.45, -0.35)),
            "wing_in.R": q_local(arm_obj, "wing_in.R", (0.0, -0.65, 0.55)),
            "wing_out.R": q_local(arm_obj, "wing_out.R", (0.0, -0.45, 0.35)),
        }
        return rots, {}

    actions.append(write_action(arm_obj, "Graze", 1, 61, sample_perch))

    # 3. Stoop (frames 1..46, Job 9:26: "como el águila que se arroja sobre la presa")
    def sample_stoop(f, f0, f1):
        u = (f - f0) / (f1 - f0)
        a = 2.0 * pi * u
        dive = smoothstep(0.08, 0.52, u) * (1.0 - smoothstep(0.68, 0.96, u))
        strike = smoothstep(0.46, 0.66, u) * (1.0 - smoothstep(0.76, 0.98, u))
        flutter = 0.12 * sin(4.0 * a) * (1.0 - dive * 0.5)
        rots = {
            "hips": q_local(arm_obj, "hips", (-0.52 * dive + 0.24 * strike, 0.0, 0.0)),
            "neck": q_local(arm_obj, "neck", (0.22 * dive - 0.18 * strike, 0.0, 0.0)),
            "head": q_local(arm_obj, "head", (0.28 * dive - 0.25 * strike, 0.0, 0.0)),
            "tail": q_local(arm_obj, "tail", (-0.20 * dive + 0.32 * strike, 0.0, 0.0)),
            "wing_in.L": q_local(arm_obj, "wing_in.L", (0.0, 0.42 * dive - 0.55 * strike + flutter, -0.48 * dive)),
            "wing_out.L": q_local(arm_obj, "wing_out.L", (0.0, 0.35 * dive - 0.45 * strike - flutter, -0.36 * dive)),
            "wing_in.R": q_local(arm_obj, "wing_in.R", (0.0, -0.42 * dive + 0.55 * strike - flutter, 0.48 * dive)),
            "wing_out.R": q_local(arm_obj, "wing_out.R", (0.0, -0.35 * dive + 0.45 * strike + flutter, 0.36 * dive)),
            "leg.L": q_local(arm_obj, "leg.L", (-0.55 + 1.15 * strike, 0.0, 0.08 * strike)),
            "leg.R": q_local(arm_obj, "leg.R", (-0.55 + 1.15 * strike, 0.0, -0.08 * strike)),
        }
        return rots, {}

    actions.append(write_action(arm_obj, "Stoop", 1, 46, sample_stoop))
    if name=="Aguila":
        def feed(f,f0,f1):
            u=(f-f0)/(f1-f0)
            rots,_=sample_perch(f,f0,f1)
            dip=(.5-.5*cos(2*pi*u))**1.65
            for bone,angle in (("hips",.32),("neck",.59),("head",.38)):
                rots[bone]=q_local(arm_obj,bone,(angle*dip,0,0))
            return rots,{}
        actions.append(write_action(arm_obj,"Feed",1,25,feed))
    push_nla_clips(arm_obj, actions)
    return arm_obj, mesh_obj, actions


def build_ostrich():
    """Job 39:13-18: Avestruz de largo cuello, plumaje blanco y negro, batiendo alas y corriendo."""
    dark, plume, skin = "1c1a19", "efe9dc", "d49a7e"
    specs = [
        ("root", None, (0, 0, 0), (0, 0, 0.15), False, 0.0),
        ("hips", "root", (0, 0.04, 1.04), (0, -0.14, 1.10), False, 0.0),
        ("neck", "hips", (0, -0.18, 1.16), (0, -0.30, 1.82), False, 0.0),
        ("head", "neck", (0, -0.30, 1.82), (0, -0.48, 1.84), True, 0.0),
        ("tail", "hips", (0, 0.32, 1.10), (0, 0.54, 1.22), False, 0.0),
    ]
    for s, tag in ((1, "L"), (-1, "R")):
        specs.extend(
            [
                (f"wing.{tag}", "hips", (s * 0.22, -0.04, 1.14), (s * 0.54, 0.08, 1.06), False, 0.0),
                (f"thigh.{tag}", "hips", (s * 0.15, 0.02, 0.98), (s * 0.15, 0.06, 0.54), False, 0.0),
                (f"shin.{tag}", f"thigh.{tag}", (s * 0.15, 0.06, 0.54), (s * 0.15, 0.0, 0.06), True, 0.0),
                (f"foot.{tag}", f"shin.{tag}", (s * 0.15, 0.0, 0.06), (s * 0.15, -0.14, 0.025), True, 0.0),
            ]
        )
    arm_obj = build_armature("Avestruz", specs)
    parts = []

    cuerpo = part("Cuerpo", dark, (0, 0.02, 1.08), (0.28, 0.42, 0.27))
    assign_part_weights(cuerpo, lambda co: {"hips": 1.0})
    parts.append(cuerpo)

    cuello = rod("Cuello", skin, (0, -0.20, 1.16), (0, -0.30, 1.82), 0.062, 0.72, cuts=4)
    assign_part_weights(
        cuello,
        lambda co: {
            "hips": 1.0 - smoothstep(1.16, 1.32, co.z),
            "neck": smoothstep(1.16, 1.32, co.z),
        },
    )
    parts.append(cuello)

    cabeza = part("Cabeza", skin, (0, -0.32, 1.84), (0.075, 0.095, 0.07))
    assign_part_weights(cabeza, lambda co: {"head": 1.0})
    parts.append(cabeza)

    pico = rod("Pico", "d8a33a", (0, -0.38, 1.83), (0, -0.50, 1.80), 0.036, 0.2)
    assign_part_weights(pico, lambda co: {"head": 1.0})
    parts.append(pico)

    cola = part("PlumasCola", plume, (0, 0.42, 1.16), (0.18, 0.20, 0.16), roughness=0.9)
    assign_part_weights(cola, lambda co: {"tail": 0.85, "hips": 0.15})
    parts.append(cola)

    for s, tag in ((-1, "R"), (1, "L")):
        ojo = part("Ojo", "120906", (s * 0.062, -0.35, 1.86), (0.018, 0.02, 0.018))
        assign_part_weights(ojo, lambda co: {"head": 1.0})
        parts.append(ojo)

        ala = part(f"Ala_{tag}", plume, (s * 0.34, 0.02, 1.10), (0.15, 0.24, 0.16), roughness=0.9)
        assign_part_weights(ala, lambda co, t=tag: {f"wing.{t}": 0.85, "hips": 0.15})
        parts.append(ala)

        muslo = rod(f"Muslo_{tag}", dark, (s * 0.15, 0.02, 0.98), (s * 0.15, 0.06, 0.54), 0.09, 0.55, cuts=2)
        assign_part_weights(muslo, lambda co, t=tag: {f"thigh.{t}": 0.8, f"shin.{t}": 0.2})
        parts.append(muslo)

        cana = rod(f"Cana_{tag}", skin, (s * 0.15, 0.06, 0.54), (s * 0.15, 0.0, 0.06), 0.036, 0.78, cuts=2)
        assign_part_weights(cana, lambda co, t=tag: {f"shin.{t}": 1.0})
        parts.append(cana)

        pie = part(f"Pie_{tag}", skin, (s * 0.15, -0.05, 0.035), (0.055, 0.11, 0.035))
        assign_part_weights(pie, lambda co, t=tag: {f"foot.{t}": 0.85, f"shin.{t}": 0.15})
        parts.append(pie)

    mesh_obj = join_and_skin("Avestruz", parts, arm_obj)
    b.context.scene.render.fps = 30
    b.context.scene.render.fps_base = 1.0
    actions = []

    def sample_display(f, f0, f1):
        u = (f - f0) / (f1 - f0)
        a = 2.0 * pi * u
        b2 = 4.0 * pi * u
        flap = 0.5 * (1.0 - cos(b2))
        rots = {
            "hips": q_local(arm_obj, "hips", (0.04 * sin(a), 0.0, 0.03 * cos(a))),
            "neck": q_local(arm_obj, "neck", (-0.16 * (1 - cos(a)) * 0.5, 0.0, 0.12 * sin(a))),
            "head": q_local(arm_obj, "head", (0.10 * sin(b2), 0.0, 0.18 * cos(a))),
            "tail": q_local(arm_obj, "tail", (0.15 * flap, 0.0, 0.14 * sin(b2))),
            "wing.L": q_local(arm_obj, "wing.L", (0.0, -0.55 * flap, 0.25 * flap)),
            "wing.R": q_local(arm_obj, "wing.R", (0.0, 0.55 * flap, -0.25 * flap)),
        }
        return rots, {"hips": Vector((0.0, 0.0, 0.015 * sin(b2)))}

    actions.append(write_action(arm_obj, "Graze", 1, 91, sample_display))

    def sample_stride(f, f0, f1):
        u = (f - f0) / (f1 - f0)
        a = 2.0 * pi * u
        b2 = 4.0 * pi * u
        rots = {
            "hips": q_local(arm_obj, "hips", (0.06 * sin(b2), 0.0, 0.04 * sin(a))),
            "neck": q_local(arm_obj, "neck", (0.12 * sin(b2 - 0.6), 0.0, 0.0)),
            "head": q_local(arm_obj, "head", (-0.10 * sin(b2 - 0.6), 0.0, 0.0)),
            "wing.L": q_local(arm_obj, "wing.L", (0.0, -0.28 - 0.16 * sin(b2), 0.0)),
            "wing.R": q_local(arm_obj, "wing.R", (0.0, 0.28 + 0.16 * sin(b2), 0.0)),
            "thigh.L": q_local(arm_obj, "thigh.L", (0.48 * sin(a), 0.0, 0.0)),
            "shin.L": q_local(arm_obj, "shin.L", (0.52 * 0.5 * (1 + cos(a)), 0.0, 0.0)),
            "thigh.R": q_local(arm_obj, "thigh.R", (-0.48 * sin(a), 0.0, 0.0)),
            "shin.R": q_local(arm_obj, "shin.R", (0.52 * 0.5 * (1 - cos(a)), 0.0, 0.0)),
        }
        return rots, {"hips": Vector((0.0, 0.0, 0.03 * (1 - cos(b2))))}

    actions.append(write_action(arm_obj, "Walk", 1, 31, sample_stride))
    push_nla_clips(arm_obj, actions)
    return arm_obj, mesh_obj, actions


# ==============================================================================
# ARCHITECTURAL & NARRATIVE PROPS ATLAS (Escenarios.glb / Escenarios.fbx)
# ==============================================================================

def build_escenarios_scene():
    """Build named prop meshes at their own local origins (0,0,0) inside one clean multi-object asset."""
    op.wm.read_factory_settings(use_empty=True)
    mats.clear()
    sc = b.context.scene
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0
    built = []

    # 1. Corral: dry-stone low wall + cedar posts & cross-rails + gate + hay manger + water trough + ostrich nest eggs
    p = []
    stone, wood, hay, water_c = "8a725c", "694428", "d6ad54", "2a7f8e"
    # U-shaped dry-stone & timber pastoral corral (7.0 m x 6.0 m)
    for idx_s in range(18):
        ang = -0.78 * pi + (1.56 * pi) * idx_s / 17
        rx, ry = 3.6 * cos(ang), 3.1 * sin(ang)
        # Stacked stone base boulders
        p.append(part(f"PiedraCorral_{idx_s}", stone if idx_s % 2 == 0 else "745e4b", (rx, ry, 0.24), (0.38, 0.34, 0.25)))
        if idx_s % 2 == 0:
            p.append(rod(f"PosteCorral_{idx_s}", wood, (rx, ry, 0.02), (rx, ry, 1.18), 0.068, 0.88))
    # Cross-rails connecting posts
    post_angles = [-0.78 * pi + (1.56 * pi) * i / 17 for i in range(0, 18, 2)]
    for a0, a1 in zip(post_angles[:-1], post_angles[1:]):
        p0 = (3.6 * cos(a0), 3.1 * sin(a0))
        p1 = (3.6 * cos(a1), 3.1 * sin(a1))
        for hz in (0.64, 0.98):
            p.append(rod("Travesano", wood, (p0[0], p0[1], hz), (p1[0], p1[1], hz), 0.042, 1.0))
    # Wooden hay manger (pesebre, Job 39:9 / 1:3)
    p.append(box_part("PesebreBase", wood, (-1.6, 0.8, 0.38), (0.85, 0.34, 0.24)))
    p.append(part("Heno", hay, (-1.6, 0.8, 0.62), (0.76, 0.28, 0.16), roughness=0.95))
    # Carved stone water trough (abrevadero)
    p.append(box_part("Abrevadero", stone, (1.5, 0.9, 0.26), (0.75, 0.36, 0.24)))
    p.append(box_part("AguaAbrevadero", water_c, (1.5, 0.9, 0.48), (0.64, 0.26, 0.03), roughness=0.15))
    built.append(finalize_mesh("Corral", p))

    # 2. Altar: unhewn stone altar of burnt offerings (Job 1:5, 42:8) with glowing embers
    p = []
    for layer, (rad, zc, n_st) in enumerate(((0.92, 0.20, 9), (0.74, 0.50, 8), (0.58, 0.76, 6))):
        for k in range(n_st):
            a = 2 * pi * k / n_st + layer * 0.4
            p.append(part(f"PiedraAltar_{layer}_{k}", stone if k % 2 else "6b5848", (rad * 0.68 * cos(a), rad * 0.68 * sin(a), zc), (0.34, 0.30, 0.20)))
    # Corner altar horns & firewood + glowing coals
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.append(part("CuernoAltar", stone, (sx * 0.48, sy * 0.48, 0.98), (0.11, 0.11, 0.14), taper=0.25))
    for k in range(5):
        a = pi * k / 5
        p.append(rod(f"Leno_{k}", "382216", (-0.36 * cos(a), -0.36 * sin(a), 0.94), (0.36 * cos(a), 0.36 * sin(a), 0.98), 0.052))
    p.append(part("BrasasAltar", "ff5210", (0, 0, 0.98), (0.28, 0.28, 0.09), emission=2.6))
    built.append(finalize_mesh("Altar", p))

    # 3. Arado: wooden yoke & bronze-tipped plow for the oxen (Job 1:14, 39:10)
    p = []
    p.append(rod("TimonArado", wood, (0, -1.35, 0.58), (0, 0.75, 0.16), 0.052, 0.85))
    p.append(rod("EstevaArado", wood, (0, 0.55, 0.18), (0, 0.95, 0.96), 0.045, 0.85))
    p.append(rod("RejaBronce", "8c6239", (0, 0.42, 0.26), (0, 0.05, 0.02), 0.06, 0.12, roughness=0.4, metallic=0.7))
    p.append(rod("Yugo", wood, (-0.72, -1.32, 0.62), (0.72, -1.32, 0.62), 0.058, 1.0))
    for sx in (-0.48, 0.48):
        p.append(rod("CostillaYugo", wood, (sx, -1.32, 0.62), (sx, -1.32, 0.28), 0.028))
    built.append(finalize_mesh("Arado", p))

    # 4. CasaBanquete: Eastern mudbrick house of the firstborn (Job 1:4, 1:13, 1:18, 21:9, 42:11)
    p = []
    adobe, trim_w = "c8986c", "825332"
    p.append(box_part("MuroCasa", adobe, (0, 0.4, 1.45), (2.4, 1.7, 1.45)))
    p.append(box_part("CornisaCasa", "b38156", (0, 0.4, 2.96), (2.52, 1.82, 0.12)))
    # Shaded timber portico & columns + amphora wine jars
    p.append(box_part("ToldoPortico", "9e472a", (0, -1.65, 2.42), (2.25, 0.55, 0.07)))
    for sx in (-1.75, -0.65, 0.65, 1.75):
        p.append(rod("ColumnaPortico", trim_w, (sx, -2.05, 0.02), (sx, -2.05, 2.38), 0.11, 0.92))
    p.append(box_part("PuertaCasa", "3d2314", (0, -1.31, 1.02), (0.58, 0.06, 1.02)))
    for j, ax in enumerate((-1.25, 1.15, 1.48)):
        p.append(part(f"TinajaVino_{j}", "9e5637", (ax, -1.55, 0.34), (0.20, 0.20, 0.32)))
    built.append(finalize_mesh("CasaBanquete", p))

    # 5. CasaRuina: collapsed four corners of the house struck by the desert gale (Job 1:19)
    p = []
    for k in range(14):
        a = 2 * pi * k / 14
        r = 0.6 + (k % 3) * 0.58
        p.append(box_part(f"Escombro_{k}", adobe if k % 2 else "9a704c", (r * cos(a), r * sin(a), 0.24 + 0.08 * (k % 3)),
                          (0.46, 0.32, 0.24), rot=(0.25 * sin(k), 0.3 * cos(k), a)))
    for sx, rod_end in ((-1.3, (0.4, -0.5, 0.95)), (1.2, (-0.3, 0.6, 0.72))):
        p.append(rod("VigaQuebrada", trim_w, (sx, -0.8, 0.08), rod_end, 0.10, 0.75))
    built.append(finalize_mesh("CasaRuina", p))

    # 6. Cenizas: ash mound & broken pottery shards outside the camp (Job 2:8, 30:19, 42:6)
    p = []
    p.append(part("MonticuloCeniza", "595552", (0, 0, 0.16), (1.35, 1.15, 0.22), roughness=0.98))
    p.append(part("PolvoCeniza", "75706b", (0.25, -0.2, 0.10), (0.95, 0.85, 0.14), roughness=0.98))
    for k in range(6):
        a = 2 * pi * k / 6
        p.append(box_part(f"TiestoBarro_{k}", "944c2e", (0.58 * cos(a), 0.48 * sin(a), 0.16), (0.14, 0.10, 0.025), rot=(0.4, -0.3, a)))
    built.append(finalize_mesh("Cenizas", p))

    # 7. PuertaCiudad: monumental city gate arch & elders' judgment bench (Job 29:7-8)
    p = []
    gate_st = "bfa07a"
    for sx in (-1.85, 1.85):
        p.append(box_part("TorreonPuerta", gate_st, (sx, 0, 1.95), (0.78, 0.82, 1.95)))
        p.append(box_part("AlmenaPuerta", "a88862", (sx, 0, 3.98), (0.86, 0.90, 0.14)))
    p.append(box_part("DintelPuerta", gate_st, (0, 0, 3.35), (2.55, 0.76, 0.48)))
    # Elders' stone bench at the gate plaza
    p.append(box_part("AsientoJuicio", "8c735b", (-1.85, -1.15, 0.28), (0.72, 0.34, 0.28)))
    p.append(box_part("AsientoAncianos", "8c735b", (1.85, -1.15, 0.28), (0.72, 0.34, 0.28)))
    built.append(finalize_mesh("PuertaCiudad", p))

    # 8. Mina: subterranean rock gallery with timber shoring, sapphire veins & gold ore (Job 28:1-6)
    p = []
    dark_rock = "332f38"
    for k in range(9):
        ang = pi * k / 8
        p.append(part(f"RocaMina_{k}", dark_rock, (1.65 * cos(ang), 0.15 * sin(k * 2), 1.55 * sin(ang) + 0.25), (0.58, 0.52, 0.54)))
    for sx in (-1.15, 1.15):
        p.append(rod("PuntalMina", wood, (sx, -0.35, 0.02), (sx * 0.92, -0.35, 1.85), 0.095))
    p.append(rod("CabezalMina", wood, (-1.15, -0.35, 1.85), (1.15, -0.35, 1.85), 0.10))
    # Sapphire crystals & gold dust veins ("cuyas piedras son zafiro, y sus polvos de oro", Job 28:6)
    for sx, sz, col in ((-0.75, 0.65, "1f5fd6"), (0.82, 0.95, "256ef0"), (-0.35, 1.35, "1c52ba"),
                        (0.45, 0.42, "e8b931"), (-0.55, 0.28, "f0c43e"), (0.95, 0.32, "e8b931")):
        is_gold = col.startswith("e") or col.startswith("f")
        p.append(part("VetaPreciosa", col, (sx, -0.22, sz), (0.14, 0.12, 0.22), taper=0.05,
                      roughness=0.22, metallic=0.85 if is_gold else 0.15, emission=0.9))
    built.append(finalize_mesh("Mina", p))

    # 9. SaucesCana: riverbank willows, reeds/papyrus & cut tree stump with green sprout (Job 8:11, 14:7-9, 40:21-22)
    p = []
    # Cut tree stump with living shoot ("al olor del agua reverdecerá, y hará copa como planta", Job 14:9)
    p.append(rod("ToconArbol", "5e4028", (-1.1, -0.3, 0.0), (-1.05, -0.3, 0.52), 0.32, 0.85))
    p.append(rod("RetonoTallo", "4e8c3a", (-0.88, -0.28, 0.36), (-0.68, -0.24, 0.98), 0.035, 0.55))
    for lx, lz in ((-0.62, 0.82), (-0.76, 0.95), (-0.64, 1.04)):
        p.append(part("HojaRetono", "68b048", (lx, -0.24, lz), (0.13, 0.07, 0.09)))
    # Shade willow tree & reed cluster
    p.append(rod("TroncoSauce", "593e29", (0.75, 0.2, 0.0), (0.55, 0.1, 1.95), 0.20, 0.58, cuts=2))
    for cx, cy, cz, cr in ((0.45, 0.05, 2.25, 0.82), (0.95, 0.25, 2.05, 0.68), (0.05, -0.15, 1.98, 0.64)):
        p.append(part("CopaSauce", "4d7c3b", (cx, cy, cz), (cr, cr * 0.88, cr * 0.68), roughness=0.88))
    for k in range(14):
        rx = -0.35 + (k % 7) * 0.34
        ry = 0.55 + (k // 7) * 0.28
        p.append(rod(f"CanaRio_{k}", "6b9644" if k % 2 else "84a34d", (rx, ry, 0.0), (rx + 0.06 * sin(k), ry, 1.15 + 0.18 * (k % 3)), 0.026, 0.25))
    built.append(finalize_mesh("SaucesCana", p))

    # 10. TelarAlfar: weaver's shuttle loom & potter's clay vessel + ostrich nest eggs (Job 7:6, 10:9, 39:14)
    p = []
    for sx in (-0.52, 0.52):
        p.append(rod("PosteTelar", wood, (sx, 0, 0.0), (sx * 0.88, 0.18, 1.38), 0.045))
    p.append(rod("TravesanoTelar", wood, (-0.50, 0.16, 1.30), (0.50, 0.16, 1.30), 0.045))
    p.append(box_part("TelaUrdimbre", "dfd2b8", (0, 0.10, 0.84), (0.38, 0.018, 0.42)))
    p.append(part("Lanzadera", "9c5c2b", (0.12, 0.05, 0.82), (0.20, 0.045, 0.038)))
    # Potter's clay wheel & wet clay amphora (Job 10:9: "Acuérdate ahora que como á lodo me diste forma")
    p.append(rod("TornoAlfar", stone, (0.95, -0.15, 0.0), (0.95, -0.15, 0.24), 0.28, 0.92))
    p.append(part("VasijaBarro", "a65835", (0.95, -0.15, 0.46), (0.17, 0.17, 0.24), roughness=0.42))
    built.append(finalize_mesh("TelarAlfar", p))

    # 11. Tienda: long goat-hair tent with poles, guy ropes and rugs (Job 5:24, 8:22, 11:14)
    p = []
    n_u, n_v = 25, 13
    for dark_side in (False,):
        verts, faces = [], []
        for i in range(n_u):
            u = -2.4 + 4.8 * i / (n_u - 1)
            ridge = 2.05 + 0.16 * abs(cos(u * pi / 1.6)) - 0.10 * (abs(u) / 2.4) ** 2
            for j in range(n_v):
                w = j / (n_v - 1)
                y = -1.75 + 3.5 * w
                k = abs(w - 0.5) * 2
                z = ridge - (ridge - (0.98 if w < 0.5 else 0.05)) * (k ** 1.12) - 0.09 * sin(k * pi) + 0.02 * sin(u * 9)
                verts.append((u, y, z))
        for i in range(n_u - 1):
            for j in range(n_v - 1):
                a = i * n_v + j
                faces.append((a, a + 1, a + n_v + 1, a + n_v))
        me = b.data.meshes.new("LonaTienda")
        me.from_pydata(verts, [], faces)
        me.uv_layers.new()
        for poly in me.polygons:
            poly.use_smooth = True
        me.materials.append(ensure_material("3b2b22", 0.96))
        me.materials.append(ensure_material("8a5a34", 0.96))
        for k, poly in enumerate(me.polygons):
            poly.material_index = 1 if (k % (n_v - 1)) in (2, 3, 8) else 0
        o = b.data.objects.new("LonaTienda", me)
        b.context.collection.objects.link(o)
        p.append(o)
    for u in (-1.6, 0.0, 1.6):
        p.append(rod("PosteTienda", wood, (u, 0, 0), (u, 0, 2.10), 0.045))
        p.append(rod("PosteFrente", wood, (u, -1.72, 0), (u, -1.72, 1.02), 0.035))
        p.append(rod("CuerdaTienda", "b79a6a", (u, -1.72, 1.0), (u * 1.08, -2.75, 0.02), 0.010))
    p.append(box_part("AlfombraTienda", "7a2b24", (0, -0.35, 0.015), (1.55, 1.05, 0.015), roughness=0.97))
    p.append(box_part("CenefaAlfombra", "c79a4b", (0, -0.35, 0.020), (1.30, 0.80, 0.013), roughness=0.97))
    p.append(box_part("CentroAlfombra", "28495a", (0, -0.35, 0.024), (1.12, 0.62, 0.012), roughness=0.97))
    for cx, col in ((-1.05, "a8522f"), (-0.55, "3c6b62"), (1.0, "b98a3a")):
        p.append(part("CojinTienda", col, (cx, 0.45, 0.17), (0.26, 0.16, 0.13), roughness=0.95))
    built.append(finalize_mesh("Tienda", p))

    # 12. Mesa: low banquet table with bread, fruit and jars (Job 1:4, 1:13, 42:11)
    p = [box_part("TableroMesa", "6d4427", (0, 0, 0.40), (1.25, 0.46, 0.035))]
    for sx in (-1.1, 1.1):
        for sy in (-0.36, 0.36):
            p.append(rod("PataMesa", wood, (sx, sy, 0), (sx, sy, 0.38), 0.045))
    p.append(box_part("ManteleMesa", "e4d6b8", (0, 0, 0.438), (0.95, 0.30, 0.006), roughness=0.95))
    for k, (x, y) in enumerate(((-0.8, 0.05), (-0.55, -0.12), (0.15, 0.10), (0.75, -0.08))):
        p.append(part("PanMesa", "b57b3e", (x, y, 0.475), (0.12, 0.12, 0.035)))
    p.append(rod("FuenteMesa", "9e5637", (-0.18, 0, 0.44), (-0.18, 0, 0.50), 0.16, 1.25))
    for k in range(9):
        a = k * 2.4
        p.append(part("FrutaMesa", ("7d2440", "a0332a", "6b7a2f")[k % 3], (-0.18 + 0.08 * cos(a) * (k > 0), 0.08 * sin(a) * (k > 0), 0.53 + 0.02 * (k % 2)), (0.042, 0.042, 0.042), roughness=0.4))
    for x in (0.45, 0.98, -1.02):
        p.append(rod("JarraMesa", "9e5637", (x, 0.12, 0.44), (x, 0.12, 0.60), 0.055, 1.35))
        p.append(rod("CuelloJarra", "9e5637", (x, 0.12, 0.60), (x, 0.12, 0.70), 0.062, 0.62))
    built.append(finalize_mesh("Mesa", p))

    # 13. Cesto: palm basket of barley and fodder that Job carries to his herds
    p = [rod("CestoPalma", "a57b3f", (0, 0, 0), (0, 0, 0.20), 0.15, 1.35, cuts=4)]
    for z in (0.05, 0.12, 0.19):
        p.append(rod("TrenzaCesto", "80592b", (0, 0, z), (0, 0, z + 0.018), 0.160 + z * 0.27, 1.0))
    p.append(part("ForrajeCesto", "c9a44c", (0, 0, 0.215), (0.185, 0.185, 0.07), roughness=0.96))
    for k in range(16):
        a = k * 2.4
        p.append(rod("EspigaCesto", "d8b865" if k % 2 else "a9a24a", (0.10 * cos(a), 0.10 * sin(a), 0.21), (0.19 * cos(a + 0.4), 0.19 * sin(a + 0.4), 0.33 + 0.03 * (k % 3)), 0.007, 0.4))
    built.append(finalize_mesh("Cesto", p))

    # Save & export Escenarios
    blend_path = ROOT / "Art" / "Escenarios.blend"
    op.wm.save_as_mainfile(filepath=str(blend_path))

    op.object.select_all(action="DESELECT")
    for obj in built:
        obj.select_set(True)
    b.context.view_layer.objects.active = built[0]

    op.export_scene.gltf(
        filepath=str(ROOT / "Web" / "Escenarios.glb"),
        use_selection=True,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_animations=False,
    )
    op.export_scene.fbx(
        filepath=str(ROOT / "Art" / "Escenarios.fbx"),
        use_selection=True,
        object_types={"MESH"},
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        axis_forward="-Z",
        axis_up="Y",
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        use_triangles=True,
        use_tspace=True,
        bake_anim=False,
    )


def export_fauna(name, builder):
    op.wm.read_factory_settings(use_empty=True)
    mats.clear()
    sc = b.context.scene
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0
    arm_obj, mesh_obj, _ = builder()

    blend_path = ROOT / "Art" / f"{name}.blend"
    mesh_obj.modifiers[0].show_viewport = True
    op.wm.save_as_mainfile(filepath=str(blend_path))
    mesh_obj.modifiers[0].show_viewport = False

    op.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
    b.context.view_layer.objects.active = arm_obj

    op.export_scene.gltf(
        filepath=str(ROOT / "Web" / f"{name}.glb"),
        use_selection=True,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=False,
        export_vertex_color="ACTIVE",
        export_normals=True,
        export_materials="EXPORT",
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_skins=True,
        export_influence_nb=4,
        export_def_bones=True,
    )

    if os.environ.get("UZ_DRAFT"):
        return
    for track in arm_obj.animation_data.nla_tracks:
        track.mute = False
    op.export_scene.fbx(
        filepath=str(ROOT / "Art" / f"{name}.fbx"),
        use_selection=True,
        object_types={"ARMATURE", "MESH"},
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        axis_forward="-Z",
        axis_up="Y",
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        add_leaf_bones=False,
        use_armature_deform_only=True,
        armature_nodetype="NULL",
        use_triangles=True,
        use_tspace=True,
        bake_anim=True,
        bake_anim_use_all_actions=False,
        bake_anim_use_nla_strips=True,
        bake_anim_force_startend_keying=True,
        bake_anim_simplify_factor=0.0,
    )


def build_all(wanted=()):
    builders = {n: (lambda s=n: build_quadruped(s)) for n in beasts.BEASTS}
    builders["Aguila"] = lambda: build_flying_bird("Aguila", span=1.72, body_col="5a381e", wing_col="382110", head_col="f2e8d5", beak_col="e6ad29")
    builders["Cuervo"] = lambda: build_flying_bird("Cuervo", span=0.92, body_col="17181f", wing_col="101117", head_col="17181f", beak_col="2c2d35")
    builders["Avestruz"] = build_ostrich
    for name, builder in builders.items():
        if not wanted or name in wanted:
            export_fauna(name, builder)
    if not wanted or "Escenarios" in wanted:
        build_escenarios_scene()


if __name__ == "__main__":
    build_all()
