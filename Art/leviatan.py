"""Leviathan (Job 41): one continuous, scaled body on a spine that the game bends along any path.

Run with blender -b --factory-startup -P Art/leviatan.py. Front -Y, metres. The spine bones S00..S20 lie one metre
apart and hang from the root on their own, so the game can lay each one on a curve and the skin follows.
"""
import sys
from pathlib import Path

import bpy

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "Art"))
from sculpt import Sculpt, cos, curve, gauss, make_materials, np, pi, rgb, sin, ss  # noqa: E402

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0

LENGTH = 20
JAW = (0, -.10, -.20)
SHOULDER = {1: (.95, 6.3, -.45), -1: (-.95, 6.3, -.45)}

# ---- skeleton ---------------------------------------------------------------
data = bpy.data.armatures.new("Leviatan_Rig")
rig = bpy.data.objects.new("Leviatan_Rig", data)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, head, tail, parent=None):
    b = data.edit_bones.new(name)
    b.head, b.tail = head, tail
    b.parent = data.edit_bones[parent] if parent else None


bone("root", (0, 0, 0), (0, 0, 1))
for i in range(LENGTH + 1):
    bone(f"S{i:02}", (0, i, 0), (0, i + .6, 0), "root")
bone("head", (0, 0, 0), (0, -1, 0), "S00")
bone("jaw", JAW, (0, -1.2, -.3), "head")
for side, tag in ((1, "L"), (-1, "R")):
    bone(f"leg.{tag}", SHOULDER[side], tuple(a + d for a, d in zip(SHOULDER[side], (.6 * side, .3, -.5))), "S06")
bpy.ops.object.mode_set(mode="OBJECT")

SKIN = ("Escama", .42, .12, 0)
IVORY, MOUTH = ("Marfil", .38, 0, 0), ("Boca", .34, 0, 0)
EYE, EMBER = ("Ojo", .10, 0, 0), ("Brasa", .4, 0, 2.6)
deep, green, bronze, belly = rgb("0c2a2b"), rgb("1f5a50"), rgb("8a6a34"), rgb("9a9a74")
s = Sculpt("Leviatan")


def spine(p):
    y = float(np.clip(p[1], 0, LENGTH))
    i = min(int(y), LENGTH - 1)
    q = y - i
    q = q * q * (3 - 2 * q)
    return {f"S{i:02}": 1 - q, f"S{i + 1:02}": q}


def neck(p):
    """The first half metre belongs partly to the skull."""
    k = float(ss(.75, .05, p[1]))
    w = {n: v * (1 - k) for n, v in spine(p).items()}
    w["head"] = k
    return w


def girth(y):
    return curve([0, .8, 3, 5.5, 8.5, 12, 15.5, 18.2, 20], [.60, .60, .66, .98, 1.18, .92, .52, .24, .05], y)


# ---- trunk: overlapping scales are part of the surface ------------------------
rows, cols = 236, 60
y = np.linspace(.12, LENGTH, rows)
a = np.arange(cols) * 2 * pi / cols  # 0 on the back
A, Y = np.meshgrid(a, y)
r = girth(Y)
AROUND = 20
size = np.maximum(.30, .42 * r)
march = np.concatenate([[0], np.cumsum(np.diff(y) / np.maximum(.30, .42 * girth(y[1:])))])[:, None] * np.ones(cols)
line = np.floor(march)
across = (A / (2 * pi) * AROUND + .5 * (line % 2)) % 1 - .5
down = march - line
tile = np.clip(1 - (np.abs(across) * 1.9) ** 2.4, 0, 1) * ss(-.02, .25, down) * (1 - .9 * ss(.80, 1.0, down))
under = ss(-.55, -.86, np.cos(A))
plate = .5 + .5 * np.cos(march * 2 * pi * 1.0)
lift = (.055 + .085 * r) * tile * (.35 + .65 * down) * (1 - under) + .030 * r * plate * under
R = r + lift
high, wide = 1 + .10 * np.cos(A).clip(0) ** 3, 1 - .10 * np.cos(A).clip(max=0) ** 2
P = np.stack([R * np.sin(A) * wide, Y, R * np.cos(A) * high * np.where(np.cos(A) < 0, .86, 1)], -1)
back = ss(-.2, .9, np.cos(A))[..., None]
tone = green * (1 - back) + deep * back
tone = tone * (.26 + 1.05 * tile[..., None] * (.4 + .6 * down[..., None]))
tone = tone + bronze * (.55 * (gauss(np.abs(across), .38, .10) * tile * ss(.4, .9, down) * (1 - under)))[..., None]
tone = tone * (1 - under[..., None]) + belly * (.55 + .45 * plate[..., None]) * under[..., None]
s.loft(SKIN, P, tone, neck, True, (False, True), flip=False)


def blade(surface, base, height, length, thick, lean, colour, weights, tint=.5):
    """A thin, keeled plate standing on the body, swept towards the tail."""
    q = np.linspace(0, 1, 5)[:, None]
    t = np.arange(8) * 2 * pi / 8
    up, side = base[1], base[2]
    along = np.array([0, 1, 0.])
    ring = (np.cos(t)[:, None] * along * length + np.sin(t)[:, None] * side * thick)
    rings = np.stack([base[0] + ring * (1 - k ** 1.4) + up * height * k + along * lean * k ** 1.5 for k in q[:, 0]])
    s.loft(surface, rings, (tint + (1.25 - tint) * q[..., None]) * colour, weights, True, (False, True))


# crest along the back, and rows of shields on both flanks: "sus hileras de escamas son su orgullo"
for k, yy in enumerate(np.arange(.75, 19.4, .40)):
    g = float(girth(yy))
    tall = (.30 + .62 * g) * (.82 + .18 * sin(k * 2.2)) * float(ss(.2, 1.6, yy)) + .08
    blade(SKIN, (np.array([0, yy, g * 1.06]), np.array([0, 0, 1.]), np.array([1., 0, 0])), tall, .19 + .10 * g, .035 + .03 * g, .28 * tall + .1,
          bronze * 1.05, spine, .35)
for tilt in (.52, 1.02):
    for k, yy in enumerate(np.arange(1.0 + tilt * .3, 17.6, .52)):
        g = float(girth(yy))
        for side in (-1, 1):
            out = np.array([side * sin(tilt), 0, cos(tilt)])
            blade(SKIN, (np.array([side * sin(tilt) * g * 1.02, yy, cos(tilt) * g * 1.06]), out, np.array([cos(tilt), 0, -side * sin(tilt)])),
                  .10 + .20 * g, .20 + .06 * g, .10 + .13 * g, .16, green * .8 + bronze * .45, spine, .45)

# tail fan
for k, (yy, tall) in enumerate(((17.6, .55), (18.2, .95), (18.8, 1.25), (19.4, 1.15), (19.85, .8))):
    for sgn in (1, -1):
        g = float(girth(yy))
        blade(SKIN, (np.array([0, yy, sgn * g * .8]), np.array([0, .45, sgn * .9]), np.array([1., 0, 0])), tall, .30, .035, .35, bronze, spine, .4)

# ---- limbs: "no dejaré de mencionar sus patas" -------------------------------
for side, tag in ((1, "L"), (-1, "R")):
    base = np.array(SHOULDER[side])
    path = base + np.array([[-.25 * side, -.1, .15], [.15 * side, .02, -.05], [.62 * side, .25, -.35], [.90 * side, .10, -.85], [1.00 * side, -.25, -1.20], [1.02 * side, -.52, -1.30]])
    w = {f"leg.{tag}": 1.0}
    s.tube(SKIN, path, [.44, .42, .33, .22, .19, .20], green * .8, w, 14, side=(0, 1, 0), wobble=lambda v, an: .06 * np.sin(an * 6 + v * 20))
    for k in range(4):
        ang = -.55 + .37 * k
        tip = path[-1] + np.array([sin(ang) * .62, -cos(ang) * .62, -.10])
        mid = path[-1] + np.array([sin(ang) * .34, -cos(ang) * .34, .06])
        s.tube(SKIN, np.stack([path[-1], mid, tip]), [.11, .085, .05], green * .7, w, 9)
        s.tube(IVORY, np.stack([tip, tip + np.array([sin(ang) * .13, -cos(ang) * .13, .02]), tip + np.array([sin(ang) * .24, -cos(ang) * .24, -.10])]), [.045, .032, .002], rgb("d8c79a"), w, 7)

# ---- skull --------------------------------------------------------------------
HEAD = {"head": 1.0}
ys = [-2.62, -2.55, -2.36, -2.05, -1.60, -1.20, -.85, -.45, -.10, .25, .55]
half = [.004, .23, .40, .43, .43, .52, .70, .84, .82, .70, .60]
roof = [-.11, .16, .33, .30, .30, .40, .60, .69, .66, .63, .62]
lipz = [-.13, -.15, -.17, -.12, -.07, -.10, -.16, -.20, -.22, -.40, -.56]


def crown(t, yy):
    """t runs over the roof from the right lip (-pi/2) to the left one (pi/2)."""
    w, h, lip = curve(ys, half, yy), curve(ys, roof, yy), curve(ys, lipz, yy)
    c, sn = np.cos(t), np.sin(t)
    x = w * np.sign(sn) * np.abs(sn) ** .78
    z = lip + (h - lip) * np.abs(c) ** .80
    ax = np.abs(x)
    brow = gauss(yy, -.78, .30) * gauss(ax, .50, .13)
    z = z + .20 * brow * (z > .15) + .12 * gauss(yy, -2.33, .10) * gauss(ax, .20, .085)
    z = z - .10 * gauss(ax, 0, .10) * gauss(yy, -1.35, .5) + .07 * gauss(ax, .30, .05) * gauss(yy, -1.55, .55)
    x = x + np.sign(x) * (.10 * gauss(yy, -.30, .26) * gauss(z, -.02, .20) - .13 * gauss(yy, -.86, .20) * gauss(z, .30, .13))
    pebble = np.sin(x * 34 + np.sin(yy * 9)) * np.sin(yy * 31 + 2 * np.sin(x * 11)) * np.sin(z * 29 + 1)
    return np.stack([x, np.broadcast_to(yy, x.shape), z + .010 * pebble * (z > lip + .04)], -1), pebble


u = np.linspace(-2.62, .55, 62)
t = np.linspace(-pi / 2, pi / 2, 49)
T, U = np.meshgrid(t, u)
P, pebble = crown(T, U)
height = ss(-.05, .55, P[..., 2])[..., None]
tone = (green * 1.05) * (1 - height) + deep * 1.2 * height
tone = tone * (.86 + .26 * pebble[..., None])
tone = tone + bronze * (.55 * gauss(P[..., 2], curve(ys, lipz, U) + .03, .05) + .45 * gauss(U, -.78, .3) * gauss(np.abs(P[..., 0]), .55, .1))[..., None]
s.loft(SKIN, P, tone, neck, False, flip=True)
# palate
q = np.linspace(-1, 1, 15)
Q, U = np.meshgrid(q, u[(u < .1) & (u > -2.46)])
w, lip = curve(ys, half, U), curve(ys, lipz, U)
vault = np.stack([Q * w * .985, U, lip + .10 * (1 - Q ** 2) * ss(-2.6, -2.2, U)], -1)
s.loft(MOUTH, vault, (rgb("7a1f22") * (.55 + .45 * np.abs(Q) + .15 * np.sin(U * 26))[..., None]), HEAD, False, flip=False)

# lower jaw with its floor, tongue and throat
jy = [-2.50, -2.42, -2.20, -1.80, -1.20, -.60, -.10, .25]
jw = [.05, .20, .34, .37, .43, .66, .74, .62]
jd = [-.24, -.36, -.42, -.40, -.44, -.60, -.68, -.66]
u = np.linspace(-2.50, .25, 44)
t = np.linspace(-pi / 2, pi / 2, 29)
T, U = np.meshgrid(t, u)
w, d = curve(jy, jw, U), curve(jy, jd, U)
top = curve(ys, lipz, U) - .035
P = np.stack([w * np.sign(np.sin(T)) * np.abs(np.sin(T)) ** .75, U, top + (d - top) * np.abs(np.cos(T)) ** .7], -1)
JAWED = {"jaw": 1.0}


def jaw_w(p):
    k = float(ss(-.35, .20, p[1]))
    return {"jaw": 1 - k, "head": k}


low = ss(-.15, -.6, P[..., 2])[..., None]
s.loft(SKIN, P, (green * 1.05 * (1 - low) + belly * .8 * low) * (.85 + .15 * np.sin(U * 24 + 3 * T))[..., None], jaw_w, False, flip=False)
Q, U = np.meshgrid(q, u[u > -2.36])
w = curve(jy, jw, U)
floor = np.stack([Q * w * .985, U, curve(ys, lipz, U) - .035 - .13 * (1 - Q ** 2)], -1)
s.loft(MOUTH, floor, rgb("6a171b") * (.5 + .5 * np.abs(Q))[..., None], jaw_w, False, flip=True)
path = np.stack([np.zeros(12), np.linspace(-.25, -2.05, 12), -.25 - .02 * np.sin(np.linspace(0, 3, 12)) + .10 * np.linspace(0, 1, 12) ** 3], 1)
s.tube(MOUTH, path, np.interp(np.linspace(0, 1, 12), [0, .3, .8, 1], [.22, .25, .17, .03]), rgb("a8383c"), JAWED, 12, side=(1, 0, 0), flat=.30)

# teeth: long fangs in front, a saw behind
for upper in (True, False):
    for side in (-1, 1):
        n = 15 if upper else 13
        for k in range(n):
            q = k / (n - 1)
            yy = (-2.48 + 1.95 * q) if upper else (-2.38 + 1.75 * q)
            w = float(curve(ys, half, yy) if upper else curve(jy, jw, yy))
            x = side * w * (.93 if upper else .90)
            long = (.17 + .20 * float(gauss(q, .13, .07)) + .10 * float(gauss(q, .55, .10))) * (1 - .35 * q) * (.88 + .24 * ((k * 7) % 3) / 2)
            if not upper:
                long *= .9
            z = float(curve(ys, lipz, yy)) + (.02 if upper else -.055)
            sgn = -1 if upper else 1
            path = np.array([[x, yy, z], [x * 1.02, yy + .01, z + sgn * long * .5], [x * .99, yy + .05 * long / .2, z + sgn * long]])
            s.tube(IVORY, path, [.050 + .05 * long, .034 + .03 * long, .002], np.array([[.55, .42, .30], [.95, .88, .72], [1, .96, .86]]) * rgb("f2e6c4"),
                   HEAD if upper else JAWED, 7, side=(0, 1, 0), flat=.8)

# eyes set deep under the brow: "sus ojos brillan como el sol al amanecer"
for side in (-1, 1):
    o = np.array([side * .505, -.86, .300])
    look = np.array([side * .80, -.58, .10])
    look /= np.linalg.norm(look)
    e1 = np.cross([0, 0, 1.], look)
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(look, e1)
    rad = .150
    ang = np.radians([1, 8, 16, 26, 30, 46, 66, 90, 120])
    c = np.arange(20) * 2 * pi / 20
    ball = np.stack([o + rad * (cos(g) * look + sin(g) * (np.cos(c)[:, None] * e1 + np.sin(c)[:, None] * e2)) for g in ang])
    fire = rgb("ff9a1c")
    tones = np.array([fire * 1.0, fire, fire * .95, fire * .7, fire * .25, rgb("1c0d06"), rgb("1c0d06"), rgb("120a06"), rgb("120a06")])
    s.loft(EYE, ball, np.repeat(tones[:, None], 20, 1), HEAD, True, (True, False), flip=False)
    s.loft(EMBER, o + (ball[:4] - o) * 1.006, fire, HEAD, True, (True, False), flip=False)
    slit = np.stack([o + rad * 1.02 * (np.sqrt(np.clip(1 - (h * np.sin(c)) ** 2 - (w0 * np.cos(c)) ** 2, 0, 1))[:, None] * look
                                      + (w0 * np.cos(c))[:, None] * e1 + (h * np.sin(c))[:, None] * e2) for w0, h in ((.002, .02), (.035, .20), (.065, .40))])
    s.loft(("Pupila", .2, 0, 0), slit, rgb("020202"), HEAD, True, (True, False), flip=False)
    for top, open_at in ((True, 30), (False, -34)):  # heavy lids
        az = np.radians(np.linspace(-90, 90, 15))
        el = np.radians(np.linspace(open_at, 100 if top else -100, 7))[:, None]
        shell = o + rad * 1.10 * ((np.cos(az) * np.cos(el))[..., None] * look + (np.sin(az) * np.ones_like(el))[..., None] * e1 + (np.cos(az) * np.sin(el))[..., None] * e2)
        s.loft(SKIN, shell, green * .55, HEAD, False, flip=not top)
    # brow, horns and cheek spines
    q = np.linspace(0, 1, 14)
    brow = np.stack([side * (.36 + .29 * np.sin(q * 2.2)), -1.30 + 1.08 * q, .37 + .19 * np.sin(q * 2.5)], 1)
    s.tube(SKIN, brow, .105 * np.sin(np.linspace(.06, 3.0, 14)) ** .8 + .004, deep * 1.7 + bronze * .12, HEAD, 12, side=(1, 0, 0), flat=.62,
           wobble=lambda v, an: .12 * np.sin(v * 46) * np.cos(an))
    for k in range(5):
        at = brow[3 + 2 * k]
        blade(SKIN, (at + [0, 0, .03], np.array([side * .35, .1, 1.]), np.array([1., 0, 0])), .10 + .035 * k, .07, .04, .12, bronze, HEAD, .4)
    for x0, y0, z0, reach, thick in ((.42, -.12, .58, 1.55, .135), (.66, .02, .30, .95, .095), (.76, .02, -.02, .62, .070), (.70, .02, -.32, .45, .055)):
        q = np.linspace(0, 1, 18)
        horn = np.stack([side * (x0 + .22 * reach * np.sin(q * 1.7)), y0 + reach * q, z0 + .28 * reach * np.sin(q * 2.4) - .10 * reach * q ** 2], 1)
        ring = 1 + .10 * np.abs(np.sin(q * 30))
        shade = (rgb("3a2c1e") * (1 - q[:, None]) + rgb("cdb98a") * q[:, None]) * (.7 + .3 * np.abs(np.sin(q * 30)))[:, None]
        s.tube(IVORY, horn, thick * (1 - q) ** .7 * ring + .003, shade, HEAD, 10)
    # nostril
    s.ball(("Pupila", .2, 0, 0), (side * .205, -2.405, .335), (.055, .065, .036), rgb("060303"), HEAD, 10, 6)
# spines on the crown and under the chin
for yy, tall in ((-.45, .20), (-.18, .28), (.12, .34), (.42, .38)):
    blade(SKIN, (np.array([0, yy, float(curve(ys, roof, yy)) - .03]), np.array([0, 0, 1.]), np.array([1., 0, 0])), tall, .15, .05, .22, bronze, HEAD, .35)
for yy in (-2.1, -1.75, -1.4):
    for side in (-1, 1):
        blade(SKIN, (np.array([side * .20, yy, float(curve(jy, jd, yy)) + .05]), np.array([side * .35, .1, -1.]), np.array([1., 0, 0])), .17, .07, .035, .14, bronze, JAWED, .5)

ground = np.vstack(s.v)[:, 2].min()
beast = s.build(rig, make_materials())
rig.location.z = 0
beast.data.transform(__import__("mathutils").Matrix.Translation((0, 0, ground)))  # Sculpt.build rests a model on the floor; this one swims
bpy.ops.wm.save_as_mainfile(filepath=str(root / "Art/Leviatan.blend"))
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=str(root / "Web/Leviatan.glb"), export_format="GLB", use_selection=True, export_yup=True,
                          export_texcoords=False, export_vertex_color="ACTIVE", export_animations=False, export_skins=True)
print("LEVIATAN", len(beast.data.vertices), sum(len(p.vertices) - 2 for p in beast.data.polygons))
