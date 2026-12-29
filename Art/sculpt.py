"""Shared sculpting and posing tools: continuous lofts, vertex colour, skinning and two-bone IK.

Metres, Z up, front -Y. Every part is accumulated in one Sculpt, which writes a single skinned mesh.
"""
import math
from math import cos, pi, sin

import bpy as b
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector


def rgb(hexa):
    """sRGB hex to linear RGB. Blender and glTF colour factors are linear."""
    c = np.array([int(hexa[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def ss(e0, e1, x):
    t = np.clip((np.asarray(x, float) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def gauss(x, m, s):
    return np.exp(-.5 * ((x - m) / s) ** 2)


def curve(xs, ys, x):
    """Monotone-ish smooth interpolation through a small profile table."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    x = np.clip(np.asarray(x, float), xs[0], xs[-1])
    i = np.clip(np.searchsorted(xs, x, side="right") - 1, 0, len(xs) - 2)
    h = np.diff(xs)
    d = np.diff(ys) / h
    m = np.concatenate([[d[0]], np.where(d[1:] * d[:-1] > 0, 2 * d[1:] * d[:-1] / (d[1:] + d[:-1] + 1e-12), 0), [d[-1]]])
    t = (x - xs[i]) / h[i]
    return ((2 * t**3 - 3 * t**2 + 1) * ys[i] + (t**3 - 2 * t**2 + t) * h[i] * m[i]
            + (-2 * t**3 + 3 * t**2) * ys[i + 1] + (t**3 - t**2) * h[i] * m[i + 1])


def grid_faces(rows, cols, wrap):
    out = []
    for j in range(rows - 1):
        for i in range(cols if wrap else cols - 1):
            k = (i + 1) % cols
            out.append((j * cols + i, j * cols + k, (j + 1) * cols + k, (j + 1) * cols + i))
    return out


class Sculpt:
    """Collects parts with per-vertex colour, weights and morph offsets."""

    def __init__(self, name):
        self.name = name
        self.v, self.c, self.w, self.f, self.fm = [], [], [], [], []
        self.morphs = {}
        self.surfaces = {}
        self.count = 0

    def add(self, surface, verts, faces, colour, weights, morphs=None, flip=False):
        """surface: (name, roughness, metallic, emission). weights: dict or fn(co)->dict."""
        verts = np.asarray(verts, float).reshape(-1, 3)
        colour = np.broadcast_to(np.asarray(colour, float), verts.shape).copy()
        slot = self.surfaces.setdefault(surface, len(self.surfaces))
        base = self.count
        self.v.append(verts)
        self.c.append(colour)
        self.w += weights if isinstance(weights, list) else [weights(p) if callable(weights) else weights for p in verts]
        for f in faces:
            f = tuple(i + base for i in f)
            self.f.append(f[::-1] if flip else f)
            self.fm.append(slot)
        for key, moved in (morphs or {}).items():
            self.morphs.setdefault(key, []).append((base, np.asarray(moved, float).reshape(-1, 3) - verts))
        self.count += len(verts)

    def loft(self, surface, rings, colour, weights, wrap=True, caps=(False, False), morphs=None, flip=False):
        """rings: array (rows, cols, 3). Caps close the first/last row with a centre vertex."""
        rings = np.asarray(rings, float)
        rows, cols = rings.shape[:2]
        verts = rings.reshape(-1, 3)
        colour = np.broadcast_to(np.asarray(colour, float), rings.shape).reshape(-1, 3)
        faces = grid_faces(rows, cols, wrap)
        if isinstance(weights, list):  # one map per row
            weights = [w for w in weights for _ in range(cols)] + [weights[r] for end, r in ((0, 0), (1, -1)) if caps[end]]
        extra_v, extra_c = [], []
        for end, row in ((0, 0), (1, rows - 1)):
            if caps[end]:
                c = rows * cols + len(extra_v)
                extra_v.append(rings[row].mean(0))
                extra_c.append(colour[row * cols])
                for i in range(cols if wrap else cols - 1):
                    a, d = row * cols + i, row * cols + (i + 1) % cols
                    faces.append((d, a, c) if end == 0 else (a, d, c))
        if extra_v:
            verts = np.vstack([verts, extra_v])
            colour = np.vstack([colour, extra_c])
        self.add(surface, verts, faces, colour, weights, morphs, flip)

    def cut(self, surface, grid, colour, keep, weights, wrap=True, flip=False):
        """A cloth grid with real holes: only the region where keep >= 0 remains, trimmed exactly at zero."""
        rows, cols = keep.shape
        P, C, k = grid.reshape(-1, 3), np.broadcast_to(colour, grid.shape).reshape(-1, 3), keep.ravel()
        verts, tones, faces, index = [], [], [], {}

        def point(a, d=None):
            key = (a, a) if d is None else (min(a, d), max(a, d))
            if key not in index:
                q = 0 if d is None else k[key[0]] / (k[key[0]] - k[key[1]])
                index[key] = len(verts)
                verts.append(P[key[0]] * (1 - q) + P[key[1]] * q)
                tones.append(C[key[0]] * (1 - q) + C[key[1]] * q)
            return index[key]
        for a, d, c, e in grid_faces(rows, cols, wrap):
            for tri in ((a, d, c), (a, c, e)):
                out = []
                for i, j in zip(tri, tri[1:] + tri[:1]):
                    if k[i] >= 0:
                        out.append(point(i))
                    if (k[i] >= 0) != (k[j] >= 0):
                        out.append(point(i, j))
                if len(out) > 2:
                    faces.append(tuple(out))
        self.add(surface, np.array(verts), faces, np.array(tones), weights, None, flip)

    def tube(self, *args, morph=None, **kw):
        """Sweep an ellipse along a path; `morph` maps a target name to the path it follows there."""
        surface, path, radii, colour, weights, *rest = args
        caps = rest[2] if len(rest) > 2 else kw.pop("caps", (True, True))
        rings, colour = self.rings(path, radii, colour, *rest[:2], **kw)

        def closed(r):
            return np.vstack([r.reshape(-1, 3)] + [r[e].mean(0)[None] for e, on in ((0, caps[0]), (-1, caps[1])) if on])
        self.loft(surface, rings, colour, weights, True, caps,
                  {n: closed(self.rings(q, radii, colour, *rest[:2], **kw)[0]) for n, q in (morph or {}).items()})

    @staticmethod
    def rings(path, radii, colour, segs=10, side=(1, 0, 0), flat=1.0, wobble=None):
        """radii are along `side`; flat scales the other axis."""
        path = np.asarray(path, float)
        n = len(path)
        radii = np.broadcast_to(np.asarray(radii, float), (n,))
        flat = np.broadcast_to(np.asarray(flat, float), (n,))
        tan = np.gradient(path, axis=0)
        tan /= np.linalg.norm(tan, axis=1)[:, None] + 1e-12
        side = np.asarray(side, float)
        rings = np.empty((n, segs, 3))
        ang = np.arange(segs) * 2 * pi / segs
        for k in range(n):
            u = side - tan[k] * side.dot(tan[k])
            u /= np.linalg.norm(u) + 1e-12
            w = np.cross(tan[k], u)
            r = radii[k] * (1 + (wobble(k / (n - 1), ang) if wobble else 0))
            rings[k] = path[k] + np.outer(np.cos(ang) * r, u) + np.outer(np.sin(ang) * r * flat[k], w)
        colour = np.asarray(colour, float)
        if colour.ndim == 2:
            colour = np.repeat(colour[:, None, :], segs, 1)
        return rings, colour

    def ball(self, surface, centre, scale, colour, weights, segs=12, rows=8, morphs=lambda p: None):
        t = np.linspace(.0, pi, rows + 1)[1:-1]
        a = np.arange(segs) * 2 * pi / segs
        rings = np.stack([np.stack([np.sin(q) * np.cos(a), np.sin(q) * np.sin(a), np.full(segs, -np.cos(q))], 1) for q in t])
        rings_w = rings * np.asarray(scale) + np.asarray(centre)
        self.loft(surface, rings_w, colour, weights, True, (False, False), morphs(rings_w))
        # poles
        base = np.asarray(centre)
        for sgn, ring in ((-1, rings[0]), (1, rings[-1])):
            pts = np.vstack([ring * np.asarray(scale) + base, [base + np.array([0, 0, sgn * scale[2]])]])
            faces = [((i + 1) % segs, i, segs) if sgn < 0 else (i, (i + 1) % segs, segs) for i in range(segs)]
            self.add(surface, pts, faces, np.asarray(colour)[-1] if np.ndim(colour) > 1 else colour, weights, morphs(pts))

    def build(self, arm, materials):
        verts = np.vstack(self.v)
        verts[:, 2] -= verts[:, 2].min()
        cols = np.vstack(self.c)
        data = b.data.meshes.new(self.name + "_Mesh")
        data.from_pydata(verts.tolist(), [], self.f)
        fm = np.array(self.fm)
        # Material colour is the brightest tone; COLOR_0 stores the ratio, so FBX keeps a sane flat colour.
        ratio = np.ones_like(cols)
        used = [np.unique(np.concatenate([f for f, m in zip(self.f, self.fm) if m == slot])) for slot in range(len(self.surfaces))]
        for (surface, slot), idx in zip(self.surfaces.items(), used):
            top = np.maximum(cols[idx].max(0), 1e-4)
            ratio[idx] = cols[idx] / top
            data.materials.append(materials(surface, top))
        attr = data.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        attr.data.foreach_set("color", np.hstack([ratio, np.ones((len(ratio), 1))]).astype(np.float32).ravel())
        data.color_attributes.active_color = attr
        data.color_attributes.render_color_index = 0
        data.polygons.foreach_set("material_index", fm)
        data.polygons.foreach_set("use_smooth", np.ones(len(fm), bool))
        data.validate()
        obj = b.data.objects.new(self.name, data)
        b.context.scene.collection.objects.link(obj)
        for o in b.context.selected_objects:
            o.select_set(False)
        b.context.view_layer.objects.active = obj
        obj.select_set(True)
        b.ops.object.mode_set(mode="EDIT")
        b.ops.mesh.select_all(action="SELECT")
        b.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004)
        b.ops.object.mode_set(mode="OBJECT")
        groups = {bone.name: obj.vertex_groups.new(name=bone.name) for bone in arm.data.bones}
        for i, wmap in enumerate(self.w):
            best = sorted(((w, n) for n, w in wmap.items() if w > .004), reverse=True)[:4]
            total = sum(w for w, _ in best)
            for w, n in best:
                groups[n].add([i], w / total, "REPLACE")
        obj.parent = arm
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm
        if self.morphs:
            obj.shape_key_add(name="Basis")
            for key, chunks in self.morphs.items():
                moved = verts.copy()
                for base, delta in chunks:
                    moved[base:base + len(delta)] += delta
                target = obj.shape_key_add(name=key)
                target.data.foreach_set("co", moved.astype(np.float32).ravel())
                target.value = 0  # Blender 5 creates keys fully applied
        return obj


def make_materials():
    cache = {}

    def material(surface, top):
        key = (surface, tuple(np.round(top, 4)))
        if key in cache:
            return cache[key]
        name, rough, metal, emission = surface
        m = b.data.materials.new(name)
        m.use_nodes = True
        m.diffuse_color = [*top, 1]
        s = m.node_tree.nodes["Principled BSDF"]
        s.inputs["Base Color"].default_value = [*top, 1]
        s.inputs["Roughness"].default_value = rough
        s.inputs["Metallic"].default_value = metal
        if emission:
            s.inputs["Emission Color"].default_value = [*top, 1]
            s.inputs["Emission Strength"].default_value = emission
        cache[key] = m
        return m
    return material


class Poser:
    """World-space posing. Rotations are parent-relative world Eulers; limbs may be solved by IK."""

    def __init__(self, arm):
        self.bones = sorted(arm.data.bones, key=lambda x: len(x.parent_recursive))
        self.rest = {x.name: x.matrix_local.to_3x3().normalized().to_quaternion() for x in self.bones}
        self.head = {x.name: x.head_local.copy() for x in self.bones}
        self.tail = {x.name: x.tail_local.copy() for x in self.bones}
        self.parent = {x.name: x.parent.name if x.parent else None for x in self.bones}

    def solve(self, turns, shift=(0, 0, 0), mover="hips", limbs=(), aims=None):
        """limbs: (upper, lower, end, target, pole, end direction or None[, world rotation of end])."""
        g, p, dq = {}, {}, {}
        ik = {}
        for limb in limbs:
            ik[limb[0]] = limb
        done = {}
        for bone in self.bones:
            n, par = bone.name, self.parent[bone.name]
            gp = g[par] if par else Quaternion()
            p[n] = p[par] + gp @ (self.head[n] - self.head[par]) if par else self.head[n].copy()
            if n == mover:
                p[n] = p[n] + Vector(shift)
            if n in done:
                g[n] = done[n]
            elif n in ik:
                up, low, end, target, pole, direction = ik[n][:6]
                a, t = p[n], Vector(target)
                l1 = (self.tail[up] - self.head[up]).length
                l2 = (self.tail[low] - self.head[low]).length
                d = t - a
                dist = min(max(d.length, abs(l1 - l2) + .01), l1 + l2 - .002)
                d.normalize()
                pole = Vector(pole)
                pole = (pole - d * pole.dot(d)).normalized()
                ca = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)
                joint = a + d * (l1 * ca) + pole * (l1 * math.sqrt(max(0, 1 - ca * ca)))
                endp = a + d * dist
                base = gp @ (self.tail[up] - self.head[up]).normalized()
                gu = base.rotation_difference((joint - a).normalized()) @ gp
                base = gu @ (self.tail[low] - self.head[low]).normalized()
                gl = base.rotation_difference((endp - joint).normalized()) @ gu
                g[n] = gu
                done[low] = gl
                if len(ik[n]) > 6:
                    turn = ik[n][6]
                    done[end] = turn if isinstance(turn, Quaternion) else Euler(turn).to_quaternion()
                elif direction is not None:
                    base = gl @ (self.tail[end] - self.head[end]).normalized()
                    done[end] = base.rotation_difference(Vector(direction).normalized()) @ gl
            else:
                g[n] = gp @ Euler(turns.get(n, (0, 0, 0))).to_quaternion()
            local = gp.inverted() @ g[n]
            dq[n] = self.rest[n].inverted() @ local @ self.rest[n]
        return dq, {mover: self.rest[mover].inverted() @ Vector(shift)}


def aligned(fingers, thumb, rest_fingers, rest_thumb):
    """World turn that points the fingers and the thumb side of a hand, for whatever the hand holds."""
    def basis(d, t):
        d = Vector(d).normalized()
        t = Vector(t)
        t = (t - d * t.dot(d)).normalized()
        return Matrix((d, t, d.cross(t))).transposed()
    return (basis(fingers, thumb) @ basis(rest_fingers, rest_thumb).transposed()).to_quaternion()


__all__ = ["aligned", "rgb", "ss", "gauss", "curve", "Sculpt", "Poser", "make_materials", "np", "sin", "cos", "pi"]
