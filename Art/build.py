"""Miniaturas facetadas con esqueleto, UVs, pesos limpios y clips NLA (Blender 4.3 y 5.3).
Metros, Z arriba, frente -Y, origen entre los pies. Validado con blender-skills.
"""
import os
from pathlib import Path

import bpy as b
if b.app.version >= (4, 5, 0):
    from bpy_extras import anim_utils
from mathutils import Euler, Matrix, Quaternion, Vector

root = Path(__file__).resolve().parents[1]
op = b.ops


def build_armature(name, bone_specs):
    """Create a single-root armature at world origin with symmetric rolls."""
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


def write_action(arm_obj, clip_name, f0, f1, pose_sampler):
    """Write a Blender 5.3 slotted action (channelbags) with seamless loop / quaternion continuity."""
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
        fc = (bag.fcurves.ensure(data_path, index=idx, group_name=group_name)
              if bag else act.fcurves.new(data_path, index=idx, action_group=group_name))
        fc.keyframe_points.add(len(pts))
        fc.keyframe_points.foreach_set("co", [val for pt in pts for val in pt])
        fc.keyframe_points.foreach_set("interpolation", [lin_enum] * len(pts))
        fc.update()

    for bname, samples in rot_tracks.items():
        for i in range(4):
            emit_curve(
                f'pose.bones["{bname}"].rotation_quaternion',
                i,
                bname,
                [(f, q[i]) for f, q in samples],
            )
    for bname, samples in loc_tracks.items():
        for i in range(3):
            emit_curve(
                f'pose.bones["{bname}"].location',
                i,
                bname,
                [(f, loc[i]) for f, loc in samples],
            )
    return act


def push_nla_clips(arm_obj, actions):
    """Push every action to its own NLA track (Blender 5.3 action_slot aware) so GLB & FBX export all takes."""
    ad = arm_obj.animation_data
    for act in actions:
        track = ad.nla_tracks.new()
        track.name = act.name
        f0 = int(round(act.frame_range[0]))
        strip = track.strips.new(act.name, f0, act)
        if getattr(act, "slots", None):
            strip.action_slot = act.slots[0]
        track.mute = True
    # Leave first action (Idle or Presence or Graze) active at rest frame 1
    ad.action = actions[0]
    if getattr(actions[0], "slots", None):
        ad.action_slot = actions[0].slots[0]
    b.context.scene.frame_set(1)


def retarget_bvh_to_human(bvh_path, arm_obj, clip_name, stride_bob=1.0, arm_relax_rad=0.22, male=True):
    """Import Gait Motion BVH and retarget world-space delta rotations onto our humanoid armature."""
    op.import_anim.bvh(
        filepath=str(bvh_path),
        global_scale=0.01,
        axis_forward="-Z",
        axis_up="Y",
    )
    src = b.context.object
    src_act = src.animation_data.action
    f0, f1 = int(round(src_act.frame_range[0])), int(round(src_act.frame_range[1]))

    bmap = {
        "hips": ["hips"],
        "spine": ["L5", "L4", "L3", "L2"],
        "chest": ["L1", "lower_chest", "mid_chest", "chest"],
        "neck": ["neck"],
        "head": ["head"],
        "clavicle.L": ["clavicle.L"],
        "upper_arm.L": ["upper_arm.L"],
        "forearm.L": ["forearm.L"],
        "hand.L": ["hand.L"],
        "clavicle.R": ["clavicle.R"],
        "upper_arm.R": ["upper_arm.R"],
        "forearm.R": ["forearm.R"],
        "hand.R": ["hand.R"],
        "thigh.L": ["thigh.L"],
        "shin.L": ["shin.L"],
        "foot.L": ["foot.L"],
        "toe.L": ["toe.L"],
        "thigh.R": ["thigh.R"],
        "shin.R": ["shin.R"],
        "foot.R": ["foot.R"],
        "toe.R": ["toe.R"],
    }

    order = sorted(arm_obj.data.bones, key=lambda bn: len(bn.parent_recursive))
    rest_rel = {
        bn.name: (
            bn.parent.matrix_local.inverted() @ bn.matrix_local
            if bn.parent
            else bn.matrix_local.copy()
        )
        for bn in order
    }
    t_rest_w = {
        bn.name: (arm_obj.matrix_world @ bn.matrix_local).to_3x3().normalized().to_quaternion()
        for bn in order
    }
    s_rest_w = {
        sb.name: (src.matrix_world @ sb.matrix_local).to_3x3().normalized().to_quaternion()
        for sb in src.data.bones
    }

    sc = b.context.scene
    sc.frame_set(f0)
    sh0 = (src.matrix_world @ src.data.bones["hips"].head_local).z
    th0 = (arm_obj.matrix_world @ arm_obj.data.bones["hips"].head_local).z
    ratio = th0 / max(sh0, 0.5)
    # Measure mean hip height in BVH so character feet kiss Z=0 cleanly
    hip_samples = []
    for f in range(f0, f1 + 1):
        sc.frame_set(f)
        hip_samples.append((src.matrix_world @ src.pose.bones["hips"].head).z)
    base_hip_z = sum(hip_samples) / len(hip_samples)

    # Pre-sample all BVH frames (f0..f1) and append loop seam frame f1+1 == f0
    # because Gait Motion BVH frames 0..N-1 are one exact period without duplicate endpoint!
    total_end = f1 + 1
    sampled_rots = {}
    sampled_locs = {}

    for f in range(f0, total_end + 1):
        sf = f0 if f == total_end else f
        sc.frame_set(sf)
        pose_mats = {}
        f_rots = {}
        f_locs = {}
        for bn in order:
            mp = pose_mats[bn.parent.name] if bn.parent else Matrix.Identity(4)
            base = mp @ rest_rel[bn.name]
            if bn.name not in bmap:
                pose_mats[bn.name] = base
                f_rots[bn.name] = Quaternion((1, 0, 0, 0))
                continue

            # Accumulate world delta rotation across mapped BVH chain
            chain = bmap[bn.name]
            first_s = chain[0]
            last_s = chain[-1]
            sw_last = (src.matrix_world @ src.pose.bones[last_s].matrix).to_3x3().normalized().to_quaternion()
            delta_w = sw_last @ s_rest_w[last_s].inverted()
            # The last bone already carries the turn of the whole chain. Composing every segment counted it
            # four times over and made the waist swing from side to side.
            if bn.name in ("spine", "chest"):
                turn = delta_w.to_euler()
                steady = .45 if male else .8
                delta_w = Euler((turn.x, turn.y * steady, turn.z * (.75 if male else .9))).to_quaternion()

            # Our character rest pose has arms in slight A-pose (~21 deg) while BVH rest is straight down (0 deg).
            # Apply gentle outward clearance so hands don't clip into the robe while swinging.
            if bn.name == "upper_arm.L":
                delta_w = Quaternion((0, 1, 0), -arm_relax_rad) @ delta_w
            elif bn.name == "upper_arm.R":
                delta_w = Quaternion((0, 1, 0), arm_relax_rad) @ delta_w

            if bn.name == "hips" and clip_name == "Walk":
                delta_w = Quaternion().slerp(delta_w, .42)
            dw = delta_w @ t_rest_w[bn.name]
            lq = base.to_3x3().normalized().to_quaternion().inverted() @ dw

            loc = Vector((0, 0, 0))
            if bn.name == "hips":
                hs = src.matrix_world @ src.pose.bones[first_s].head
                # Keep in-place forward/back (Y=0) while preserving natural lateral sway & vertical bobbing!
                dz = (hs.z - base_hip_z) * ratio * stride_bob
                dx = hs.x * ratio * (.20 if male else .34 if clip_name == "Walk" else .55)
                want_w = Vector((dx, 0.0, th0 + dz))
                loc = base.to_3x3().inverted() @ (want_w - base.translation)
                f_locs["hips"] = loc

            pose_mats[bn.name] = base @ Matrix.Translation(loc) @ lq.to_matrix().to_4x4()
            f_rots[bn.name] = lq
        sampled_rots[f] = f_rots
        sampled_locs[f] = f_locs

    # Remove temporary BVH rig & action
    b.data.objects.remove(src, do_unlink=True)
    if src_act and not src_act.users:
        b.data.actions.remove(src_act)

    # Periodic C1-smooth seam blend across frames -2..+2 so loop_check sees zero velocity kink
    n_period = f1 - f0 + 1  # e.g. 32 for Walk, 20 for Run
    raw_rots = [sampled_rots[f0 + k] for k in range(n_period)]
    raw_locs = [sampled_locs[f0 + k] for k in range(n_period)]
    smooth_rots = {}
    smooth_locs = {}
    for k in range(n_period):
        km1 = (k - 1) % n_period
        kp1 = (k + 1) % n_period
        # Gentle [0.2, 0.6, 0.2] periodic filter around seam (strongest near k=0 and k=n_period-1)
        seam_dist = min(k, n_period - k)
        w = 0.22 * max(0.0, 1.0 - seam_dist / 3.0)
        fr = {}
        for bname, q0 in raw_rots[k].items():
            if w > 1e-5:
                qm = raw_rots[km1][bname]
                qp = raw_rots[kp1][bname]
                if qm.dot(q0) < 0:
                    qm = -qm
                if qp.dot(q0) < 0:
                    qp = -qp
                mid = qm.slerp(qp, 0.5)
                if mid.dot(q0) < 0:
                    mid = -mid
                fr[bname] = q0.slerp(mid, w * 2.0).normalized()
            else:
                fr[bname] = q0
        smooth_rots[f0 + k] = fr
        fl = {}
        for bname, v0 in raw_locs[k].items():
            if w > 1e-5:
                fl[bname] = v0 * (1.0 - 2.0 * w) + (raw_locs[km1][bname] + raw_locs[kp1][bname]) * w
            else:
                fl[bname] = v0
        smooth_locs[f0 + k] = fl
    smooth_rots[total_end] = {k: v.copy() for k, v in smooth_rots[f0].items()}
    smooth_locs[total_end] = {k: v.copy() for k, v in smooth_locs[f0].items()}

    return write_action(
        arm_obj,
        clip_name,
        f0,
        total_end,
        lambda f, _a, _b: (smooth_rots[f], smooth_locs[f]),
    )


import sys
sys.path.insert(0, str(root / "Art"))
import fauna_props
import figures


def build_human(name):
    arm_obj = build_armature(name, figures.SPECS)
    mesh_obj = figures.sculpt_human(name, arm_obj)
    if name == "Saqueador":  # three bands of three share the screen in 1:17
        thin = mesh_obj.modifiers.new("Ligero", "DECIMATE")
        thin.ratio = .42
        op.object.modifier_move_to_index(modifier=thin.name, index=0)
        op.object.modifier_apply(modifier=thin.name)
    b.context.scene.render.fps = 30
    b.context.scene.render.fps_base = 1.0
    # Clips are sampled from bones only; evaluating the skinned mesh on every frame is wasted time.
    mesh_obj.modifiers[0].show_viewport = False
    actions = figures.human_clips(arm_obj, name, write_action, retarget_bvh_to_human, root)
    push_nla_clips(arm_obj, actions)
    return arm_obj, mesh_obj, actions


def export_character(name, builder):
    op.wm.read_factory_settings(use_empty=True)
    sc = b.context.scene
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0
    arm_obj, mesh_obj, actions = builder()

    # Save reproducible .blend source for blender-skills inspection & future edits
    blend_path = root / "Art" / f"{name}.blend"
    mesh_obj.modifiers[0].show_viewport = True
    b.context.preferences.filepaths.save_version = 0
    op.wm.save_as_mainfile(filepath=str(blend_path))
    mesh_obj.modifiers[0].show_viewport = False

    # Select armature + mesh for clean scoped export
    op.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
    b.context.view_layer.objects.active = arm_obj

    # Export Web GLB (glTF 2.0 with skinning, UVs, normals, materials and all NLA/Actions)
    op.export_scene.gltf(
        filepath=str(root / "Web" / f"{name}.glb"),
        use_selection=True,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=False,  # untextured on the web: no UV seams, half the vertices
        export_normals=True,
        export_materials="EXPORT",
        export_vertex_color="ACTIVE",
        export_try_sparse_sk=True,
        export_morph_normal=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_skins=True,
        export_influence_nb=4,
        export_def_bones=True,

    )

    if os.environ.get("UZ_DRAFT"):
        return  # look-development pass: web model only
    # Export Unreal 5.5 Skeletal FBX (FBX_SCALE_UNITS avoids 100x root bone scale; face smoothing; exact NLA clips)
    for track in arm_obj.animation_data.nla_tracks:
        track.mute = False
    op.export_scene.fbx(
        filepath=str(root / "Art" / f"{name}.fbx"),
        use_selection=True,
        object_types={"ARMATURE", "MESH"},
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        axis_forward="-Z",
        axis_up="Y",
        use_mesh_modifiers=False,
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


# `-- Job Satanas` rebuilds only those assets; without names everything is rebuilt.
wanted = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
for character_name in figures.CAST:
    if not wanted or character_name in wanted:
        export_character(character_name, lambda n=character_name: build_human(n))
fauna_props.build_all(wanted)


def export_gestures():
    """Web/Gestos.glb: the shared skeleton with the clips of figures.story_clips and no mesh."""
    op.wm.read_factory_settings(use_empty=True)
    b.context.scene.render.fps = 30
    b.context.scene.render.fps_base = 1.0
    arm_obj = build_armature("Gestos", figures.SPECS)
    push_nla_clips(arm_obj, figures.human_clips(arm_obj, "Gestos", write_action, retarget_bvh_to_human, root))
    b.context.preferences.filepaths.save_version = 0
    op.wm.save_as_mainfile(filepath=str(root / "Art/Gestos.blend"))
    op.export_scene.gltf(filepath=str(root / "Web/Gestos.glb"), export_format="GLB", export_yup=True, export_animations=True,
                         export_animation_mode="NLA_TRACKS", export_def_bones=True)


if not wanted or "Gestos" in wanted:
    export_gestures()
