"""Web/Dioses.glb: the images of Judges 2:13, 6:25, 9:4, 10:6 and 16:23. Each one is one metre tall, base included, and faces -Y.

    blender -b --python Art/dioses.py

What each image follows, and what is a guess, is written in Docs/Cuaderno.md.
"""
import sys
from pathlib import Path

import bpy as b
import numpy as np

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "Art"))
from sculpt import Sculpt, cos, curve, pi, rgb, sin

M, W = ("Imagen", .7, 0, 0), {}


class Imagen(Sculpt):
    """A small kit for statues: limbs, cloth, faces and what they hold."""

    def limb(self, pts, r, c, segs=9, n=14, flat=1.0, side=(1, 0, 0)):
        p, q, t = np.array(pts, float), np.linspace(0, len(pts) - 1, n), np.arange(len(pts))
        self.tube(M, np.stack([curve(t, p[:, i], q) for i in range(3)], 1), curve(np.arange(len(r)), r, np.linspace(0, len(r) - 1, n)), c, W, segs, side=side, flat=flat)

    def straight(self, p, q, r, c, segs=8, r2=None):
        self.tube(M, np.linspace(p, q, 5), np.linspace(r, r if r2 is None else r2, 5), c, W, segs, side=(1, .3, .1))

    def bead(self, p, s, c, segs=12, rows=8):
        self.ball(M, p, s if np.ndim(s) else (s,) * 3, c, W, segs, rows)

    def block(self, p, s, c):
        x, y, z = np.array(s) / 2
        v = [(i * x + p[0], j * y + p[1], k * z + p[2]) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        self.add(M, v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], c, W)

    def torso(self, c, z=0.0, w=1.0, y=0.0, bare=True):
        zs = np.array([.47, .52, .58, .66, .73, .785, .815, .84, .87]) + z
        rx = np.array([.082, .086, .070, .086, .104, .108, .070, .036, .034]) * w
        self.tube(M, np.stack([0 * zs, y + 0 * zs, zs], 1), rx, c, W, 18, side=(1, 0, 0), flat=np.array([.74, .74, .76, .72, .68, .58, .72, .95, 1]))
        if bare:
            for s in (-1, 1):
                self.bead((s * .045, y - .058, .735 + z), (.044, .020, .030), c)

    def head(self, c, z=0.0, y=0.0, beard=None, eye="1d1613", x=0.0):
        o = np.array([x, y, .915 + z])
        self.bead(o, (.050, .056, .064), c, 18, 12)
        self.bead(o + (0, -.028, -.032), (.036, .034, .032), c)
        self.limb([o + (0, -.052, .018), o + (0, -.066, -.004), o + (0, -.066, -.014)], [.007, .011, .010], c, 8, 6)
        for s in (-1, 1):
            self.bead(o + (s * .021, -.047, .008), (.0135, .009, .0085), rgb("efe6d2"), 10, 6)
            self.bead(o + (s * .021, -.0545, .008), (.0062, .004, .0068), rgb(eye), 8, 6)
            self.limb([o + (s * .008, -.054, .022), o + (s * .024, -.052, .027), o + (s * .038, -.040, .019)], [.0035, .0045, .002], rgb(eye), 6, 6)
            self.limb([o + (s * .050, -.002, .014), o + (s * .058, .004, .002), o + (s * .050, -.002, -.014)], [.006, .010, .006], c, 7, 6)
        self.limb([o + (-.016, -.056, -.027), o + (0, -.063, -.029), o + (.016, -.056, -.027)], [.003, .006, .003], np.array(c) * .6, 6, 6)
        if beard is not None:
            for i, (dx, l) in enumerate(((-.034, .050), (-.020, .080), (0, .100), (.020, .080), (.034, .050))):
                q = np.linspace(0, 1, 10)
                path = o + np.stack([dx * (1 - .35 * q), -.043 + .5 * abs(dx) - .010 * np.sin(q * 3), -.036 + .3 * abs(dx) - l * q], 1)
                self.tube(M, path, .0135 * (1 - .55 * q) * (1 + .16 * np.sin(q * 26)), beard, W, 8)

    def arm(self, s, elbow, wrist, c, z=0.0, y=0.0, cuff=None, r=1.0):
        a = np.array([s * .102, y, .782 + z])
        self.bead(a, .032 * r, c)
        self.limb([a, elbow, wrist], np.array([.028, .025, .022, .020, .015]) * r, c)
        self.bead(wrist, (.019, .021, .022), c)
        if cuff is not None:
            e, w = np.array(elbow, float), np.array(wrist, float)
            self.straight(e + (w - e) * .74, e + (w - e) * .90, .0205, cuff)

    def leg(self, s, foot, c, z=0.0, knee=None):
        hip, f = np.array([s * .042, 0, .50 + z]), np.array(foot, float)
        k = np.array(knee) if knee else (hip + f) / 2 + (0, -.018, .02)
        self.limb([hip, (hip + k) / 2 + (s * .006, 0, 0), k, (k * .55 + f * .45) + (0, .010, 0), f + (0, 0, .025)], [.046, .043, .031, .033, .019], c, 10, 18)
        self.bead(f + (0, -.026, .013), (.021, .046, .015), c)

    def kilt(self, c, z0=.565, z1=.345, a="b", w=1.0, y=0.0, edge=None):
        z = np.linspace(z0, z1, 15)
        rx = np.linspace(.080, .112, 15) * w
        tone = np.where((np.arange(15) % 3 == 0)[:, None], edge if edge is not None else np.array(c) * .6, c)
        self.tube(M, np.stack([0 * z, y - .012 * np.linspace(0, 1, 15), z], 1), rx, tone, W, 24, side=(1, 0, 0), flat=.80, wobble=lambda v, t: .05 * v * np.sin(t * 9))

    def robe(self, c, z0=.80, z1=.03, w0=.095, w1=.112, edge=None, folds=.035, y=0.0, flat=.78):
        n = 26
        v = np.linspace(0, 1, n)
        rx = curve([0, .10, .30, .45, 1], [w0, w0 * 1.06, .076, .092, w1], v)
        tone = np.broadcast_to(np.asarray(c, float), (n, 3)).copy()
        if edge is not None:
            tone[-3:-1] = edge
            tone[9:11] = edge
        self.tube(M, np.stack([0 * v, y + 0 * v, z0 + (z1 - z0) * v], 1), rx, tone, W, 28, side=(1, 0, 0), flat=flat, wobble=lambda q, t: folds * max(0, q - .35) * np.sin(t * 12))

    def ring(self, p, r, t, c, flat=.78, n=24, tilt=0.0):
        a = np.linspace(0, 2 * pi, n + 1)
        self.tube(M, np.array(p) + np.stack([r * np.cos(a), r * flat * np.sin(a), tilt * np.sin(a)], 1), t, c, W, 7, side=(0, 0, 1), caps=(False, False))

    def horns(self, p, c, l=.075, out=.050):
        for s in (-1, 1):
            q = np.linspace(0, 1, 9)
            self.tube(M, np.array(p) + np.stack([s * (.034 + out * np.sin(q * 1.9)), -.020 - .012 * q, l * q ** 1.6], 1), .0095 * (1 - q) ** .6 + .0012, c, W, 8)

    def plinth(self, c, w=.36, d=.28, h=.045):
        self.block((0, 0, -h / 2), (w, d, h), c)
        self.block((0, 0, -h - .012), (w * 1.12, d * 1.14, .024), np.array(c) * .86)


def baal():
    # the smiting god of the stele of Ugarit: mace over the head, a spear that sprouts, horned helmet, two locks, striped kilt and dagger
    s, br, gold, dark = Imagen("baal"), rgb("8a5a2c"), rgb("d9a441"), rgb("3d2a1a")
    s.leg(-1, (-.055, .075, 0), br), s.leg(1, (.055, -.090, 0), br)
    s.torso(br), s.kilt(rgb("c08a38"), edge=rgb("6b3a1f"))
    s.ring((0, 0, .568), .083, .012, gold)
    s.straight((-.030, -.082, .580), (.075, -.090, .515), .009, gold, r2=.004)
    s.arm(-1, (-.225, .045, .845), (-.165, -.015, .985), br, cuff=gold)
    s.straight((-.180, -.105, .960), (-.150, .080, 1.010), .0085, dark)
    s.bead((-.183, -.122, .955), (.026, .034, .026), gold)
    s.arm(1, (.205, -.075, .690), (.215, -.215, .715), br, cuff=gold)
    s.straight((.215, -.215, .02), (.215, -.215, .84), .0075, dark)
    s.tube(M, np.linspace((.215, -.215, .10), (.215, -.215, 0), 5), np.array([.020, .019, .014, .008, .001]), gold, W, 8)
    for i in range(7):
        e, z = (-1) ** i, .80 + .022 * i
        s.limb([(.215, -.215, z), (.215 + e * .024, -.215, z + .030), (.215 + e * .042, -.215, z + .024)], [.006, .008, .001], rgb("a8a044"), 7, 7)
    s.head(br, beard=dark)
    q = np.linspace(0, 1, 12)
    s.tube(M, np.stack([0 * q, .004 + .012 * q, .945 + .175 * q], 1), curve([0, .3, .75, .92, 1], [.054, .046, .020, .019, .004], q), gold, W, 18)
    s.horns((0, -.030, .952), rgb("efe0b4"))
    for x, y in ((.045, .035), (-.010, .056)):
        s.limb([(x, y, .925), (x * 1.6, y + .025, .82), (x * 1.8, y + .020, .72), (x * 2.4, y + .032, .70)], [.013, .012, .010, .004], dark)
    s.plinth(rgb("7f7364"))
    for r in range(2):  # the mountains and the sea under his feet
        x = np.linspace(-.17, .17, 40)
        s.tube(M, np.stack([x, 0 * x - .141, -.013 - .020 * r + .006 * np.sin(x * (70 if r else 45))], 1), .0045, gold if r else rgb("5f7d86"), W, 6)
    return s


def astarot():
    # the moulded plaques of Canaan: a woman seen from the front, with the curled wig of Hathor and a stalk in each hand
    s, clay, red, dark, cream = Imagen("astarot"), rgb("b5673f"), rgb("8d3a28"), rgb("35201a"), rgb("e3c79a")
    a = np.linspace(0, pi, 22)  # the plaque behind her
    edge = np.vstack([[(.200, .02)], np.stack([.200 * np.cos(a), .80 + .235 * np.sin(a)], 1), [(-.200, .02)]])
    grid = np.stack([np.stack([edge[:, 0] * k, np.full(len(edge), y), .5 + (edge[:, 1] - .5) * k], 1) for k, y in ((.0, .075), (.99, .075), (1.0, .068), (1.0, .040), (.93, .034), (.0, .034))])
    s.loft(M, grid, np.repeat(np.array([rgb("a35a38")] * 4 + [rgb("9a5535")] * 2)[:, None], len(edge), 1), W, False)
    s.robe(rgb("c98a55"), edge=red, folds=.03, w1=.098), s.torso(clay, bare=False)
    s.robe(rgb("cf9560"), z1=.42, w1=.098, edge=None, folds=0)
    for i in range(3):
        s.ring((0, -.004, .835 - .016 * i), .046 + .013 * i, .0055, cream if i % 2 else red)
    for f in (-1, 1):
        s.bead((f * .032, -.045, .012), (.020, .040, .013), clay)
        s.arm(f, (f * .170, -.030, .655), (f * .150, -.085, .800), clay, cuff=cream, r=.86)
        s.limb([(f * .150, -.085, .640), (f * .152, -.088, .82), (f * .160, -.080, .945)], [.005, .005, .004], rgb("66743a"), 7, 12)
        for i in range(5):  # papyrus on one side, lotus on the other
            t = (i - 2) * .36
            s.limb([(f * .160, -.080, .940), (f * .160 + .024 * sin(t), -.082, .966), (f * .160 + .046 * sin(t), -.080, .940 + .050 * cos(t))], [.003, .009, .001], rgb("7f8c48") if f > 0 else rgb("d8a0a0"), 7, 7)
        s.limb([(f * .020, .010, .972), (f * .056, .002, .945), (f * .066, -.012, .880), (f * .070, -.022, .815), (f * .086, -.030, .790), (f * .094, -.030, .812), (f * .082, -.032, .822)], [.016, .024, .024, .022, .017, .012, .006], dark, 10, 26)
        for i in range(5):
            s.ring((f * (.064 + .002 * i), -.010 - .003 * i, .905 - .020 * i), .0245, .0028, cream, 1, 12)
    s.head(clay, eye="201310")
    s.bead((0, .010, .952), (.054, .054, .036), dark)
    s.ring((0, -.002, .950), .053, .006, cream, 1)
    s.horns((0, -.012, .965), cream, .070, .034)
    s.bead((0, -.020, 1.000), (.024, .009, .024), rgb("e0b04a"))
    s.plinth(rgb("93583a"), .40, .24)
    return s


def siria():
    # Hadad as on the stelae of Arslan Tash and Til Barsip: on the back of a young bull, three-pronged lightning and axe
    s, st, lt, dk = Imagen("siria"), rgb("5c5a5c"), rgb("85807c"), rgb("3a383b")
    z, y = .40, .02
    q = np.linspace(0, 1, 16)
    s.tube(M, np.stack([0 * q, .24 - .42 * q, .285 + .020 * np.sin(q * 5)], 1), curve([0, .15, .5, .85, 1], [.040, .080, .083, .090, .050], q), st, W, 16, side=(1, 0, 0), flat=1.05)
    s.limb([(0, -.16, .31), (0, -.24, .335), (0, -.30, .325)], [.070, .055, .045], st, 14)
    s.limb([(0, -.27, .345), (0, -.335, .315), (0, -.385, .270)], [.046, .036, .027], st, 14)
    for f in (-1, 1):
        s.bead((f * .036, -.320, .340), (.008, .011, .010), rgb("d8cfb8"))
        s.limb([(f * .038, -.290, .360), (f * .085, -.290, .365)], [.016, .004], st, 8, 6)
        s.limb([(f * .026, -.300, .380), (f * .070, -.305, .400), (f * .062, -.320, .445)], [.013, .010, .002], lt, 8, 12)
        for yy, st_ in ((-.145, -.05 * f), (.200, .04 * f)):
            s.limb([(f * .050, yy, .27), (f * .054, yy + st_, .14), (f * .052, yy + st_ * 1.4, .02)], [.034, .021, .017], st, 9)
            s.bead((f * .052, yy + st_ * 1.4 - .008, .012), (.022, .027, .014), dk)
    s.limb([(0, .250, .315), (0, .285, .24), (0, .275, .12), (0, .280, .08)], [.011, .008, .010, .016], dk)
    for f in (-1, 1):
        s.leg(f, (f * .040, y - .055 * f, z - .02), lt, z - .16 + .0)
    dz = z - .16
    s.torso(lt, dz, y=y), s.kilt(rgb("77706b"), .565 + dz, .375 + dz, y=y, edge=dk), s.ring((0, y, .568 + dz), .083, .011, dk)
    s.arm(-1, (-.215, y - .01, .81 + dz), (-.215, y - .05, .945 + dz), lt, dz, y, dk)
    s.straight((-.215, y - .05, .86 + dz), (-.215, y - .05, 1.07 + dz), .008, dk)
    s.block((-.215, y - .088, 1.035 + dz), (.012, .062, .062), rgb("9c958d"))
    s.arm(1, (.200, y - .08, .70 + dz), (.200, y - .20, .755 + dz), lt, dz, y, dk)
    s.straight((.200, y - .20, .655 + dz), (.200, y - .20, .855 + dz), .008, dk)
    for up in (-1, 1):
        for t in (-1, 0, 1):
            o = np.array([.200, y - .20, .755 + dz + up * .085])
            s.limb([o, o + (t * .045, 0, up * .030), o + (t * .040, 0, up * .085)], [.007, .008, .001], rgb("b9b0a2"), 7, 8)
    s.head(lt, dz, y, beard=dk)
    s.straight((0, y, .940 + dz), (0, y, 1.035 + dz), .054, lt, 16, .050)
    s.ring((0, y, .955 + dz), .055, .008, dk, 1), s.ring((0, y, 1.030 + dz), .051, .008, dk, 1)
    s.horns((0, y - .030, .965 + dz), rgb("b9b0a2"), .070, .030)
    s.limb([(0, y + .050, .92 + dz), (0, y + .085, .80 + dz), (0, y + .080, .69 + dz), (0, y + .115, .675 + dz), (0, y + .110, .705 + dz)], [.020, .017, .014, .011, .005], dk)
    s.plinth(rgb("4c4a4c"), .30, .72, .04)
    return s


def sidon():
    # the enthroned bronzes of the Phoenician coast: long gown, tall cone with a knob, one hand raised to bless
    s, br, gold, dk = Imagen("sidon"), rgb("5f7a62"), rgb("d0a040"), rgb("3e5143")
    s.block((0, .075, .21), (.30, .25, .42), rgb("6d5a40")), s.block((0, .195, .47), (.30, .035, .62), rgb("6d5a40"))
    for f in (-1, 1):  # sphinx-like wings on both sides of the seat
        s.block((f * .160, .060, .34), (.022, .24, .26), rgb("7d6848"))
        for i in range(5):
            s.limb([(f * .174, -.050 + .03 * i, .25), (f * .176, .03 + .03 * i, .33), (f * .176, .10 + .025 * i, .44 - .018 * i)], [.006, .012, .003], gold, 7, 9)
        s.bead((f * .160, -.075, .47), (.022, .028, .030), gold)
    dz = -.12
    s.torso(br, dz, y=.06), s.robe(br, .80 + dz, .40, .095, .10, folds=0, y=.06)
    for f in (-1, 1):
        s.limb([(f * .045, .05, .42), (f * .055, -.10, .425), (f * .055, -.145, .36), (f * .050, -.135, .10)], [.058, .058, .054, .050], br, 12, 20)
        s.bead((f * .045, -.175, .045), (.022, .046, .017), rgb("7a957c"))
    s.tube(M, np.linspace((0, -.12, .40), (0, -.125, .055), 12), np.linspace(.090, .108, 12), np.where((np.arange(12) > 9)[:, None], gold, br), W, 22, side=(1, 0, 0), flat=.52, wobble=lambda v, t: .05 * np.sin(t * 10))
    s.arm(-1, (-.165, -.030, .555), (-.150, -.140, .690), br, dz, .06, gold)
    s.limb([(-.150, -.142, .700), (-.150, -.146, .745)], [.016, .008], rgb("7a957c"), 8, 6)
    s.arm(1, (.170, .010, .530), (.085, -.120, .490), br, dz, .06, gold)
    s.head(rgb("7a957c"), dz, .06, beard=dk)
    q = np.linspace(0, 1, 14)
    s.tube(M, np.stack([0 * q, .06 + .010 * q, .822 + .185 * q], 1), curve([0, .4, .8, .9, 1], [.054, .047, .018, .020, .003], q), gold, W, 18)
    s.ring((0, .06, .826), .055, .007, dk, 1)
    s.plinth(rgb("7d7568"), .38, .48)
    return s


def moab():
    # the stele of Balua: Egyptian manner, double crown and a sceptre held out, in front of a slab of basalt with a pointed top
    s, ba, lt, dk = Imagen("moab"), rgb("4a4544"), rgb("7a716a"), rgb("2f2b2c")
    o = np.array([(-.215, 0), (.215, 0), (.225, .55), (.190, .90), (.075, 1.11), (-.035, 1.15), (-.150, 1.00), (-.222, .62)])
    grid = np.stack([np.stack([.0 + o[:, 0] * k, np.full(8, y), .55 + (o[:, 1] - .55) * k], 1) for k, y in ((.0, .13), (.95, .13), (1, .11), (1, .065), (.95, .052), (.0, .052))])
    s.loft(M, grid, np.repeat(np.array([ba] * 6)[:, None] * 1.0, 8, 1), W, True)
    for i in range(4):  # worn signs that nobody can read
        for j in range(5):
            s.block((-.14 + .07 * j + .01 * sin(i * 3 + j), .050, 1.02 - .035 * i if abs(-.14 + .07 * j) < .06 + .05 * i else .90), (.030 - .004 * ((i + j) % 3), .008, .009), dk)
    s.leg(-1, (-.050, .020, 0), lt), s.leg(1, (.050, -.075, 0), lt)
    s.torso(lt), s.kilt(rgb("8d8274"), .565, .335, edge=dk), s.ring((0, 0, .568), .083, .011, dk)
    s.block((0, -.088, .46), (.034, .014, .17), rgb("9d9282"))
    s.arm(-1, (-.150, .010, .640), (-.150, -.030, .505), lt, cuff=dk), s.arm(1, (.185, -.090, .700), (.140, -.215, .740), lt, cuff=dk)
    s.straight((.140, -.215, .36), (.140, -.215, .98), .008, dk)
    s.limb([(.140, -.215, .97), (.140, -.235, 1.005), (.140, -.270, .995), (.140, -.285, .970)], [.009, .014, .012, .003], rgb("9d9282"))
    s.head(lt, eye="16110f")
    s.limb([(0, -.052, .878), (0, -.062, .835), (0, -.066, .810)], [.010, .010, .012], dk, 8, 8)
    q = np.linspace(0, 1, 14)
    s.tube(M, np.stack([0 * q, .008 + .020 * q, .950 + .165 * q], 1), curve([0, .35, .75, .88, 1], [.050, .042, .020, .024, .004], q), rgb("b3a898"), W, 16)
    s.straight((0, .004, .935), (0, .006, .985), .0535, rgb("8a4a3a"), 18, .060)
    s.block((0, .060, 1.04), (.030, .014, .13), rgb("8a4a3a"))
    s.limb([(0, -.045, .985), (0, -.085, 1.020), (0, -.080, 1.050), (0, -.062, 1.042)], [.004, .004, .004, .003], dk, 6, 10)
    s.plinth(rgb("3f3b3b"), .46, .34)
    return s


def amon():
    # the limestone heads and statues of the citadel of Amman: tall feathered atef crown, beard, long tunic with a shawl
    s, li, wh, red, dk = Imagen("amon"), rgb("cdb892"), rgb("e6d9ba"), rgb("a5523a"), rgb("4a372a")
    s.robe(wh, edge=red, w1=.110), s.torso(li, bare=False), s.robe(wh, z1=.42, w1=.096, folds=0)
    q = np.linspace(0, 1, 20)
    s.tube(M, np.stack([.085 - .19 * q, -.060 - .028 * np.sin(q * pi), .80 - .30 * q], 1), .020, np.where((np.arange(20) % 4 == 0)[:, None], rgb("e6d9ba"), red), W, 8, side=(0, 0, 1), flat=.45)
    for f in (-1, 1):
        s.bead((f * .036, -.070, .013), (.021, .045, .014), li)
    s.arm(-1, (-.150, .010, .640), (-.145, -.030, .500), li, cuff=red), s.arm(1, (.155, -.030, .650), (.030, -.105, .665), li, cuff=red)
    s.limb([(.030, -.120, .62), (.030, -.125, .70), (.036, -.125, .735)], [.004, .004, .013], rgb("6f7d45"), 7, 8)
    s.head(li, beard=dk)
    s.bead((0, .012, .925), (.057, .058, .052), dk)
    for f in (-1, 1):
        for i in range(3):
            s.limb([(f * (.050 - .008 * i), .020 + .014 * i, .925), (f * (.060 - .006 * i), .020 + .014 * i, .865), (f * (.064 - .006 * i), .014 + .014 * i, .830)], [.012, .012, .008], dk, 7, 10)
        s.tube(M, np.stack([f * (.040 + .042 * np.sin(q * 2.4)), .004 + 0 * q, .955 + .215 * q], 1), .020 * np.sin(np.clip(.12 + q * .92, 0, 1) * pi) ** .6 + .002, np.where((np.arange(20) % 3 == 0)[:, None], red, wh), W, 9, side=(1, 0, 0), flat=.35)
    s.tube(M, np.stack([0 * q, .004 + 0 * q, .940 + .245 * q], 1), curve([0, .25, .72, .86, .95, 1], [.052, .050, .026, .022, .026, .004], q), wh, W, 18)
    s.ring((0, .002, .950), .053, .008, red, 1), s.bead((0, -.050, .985), (.017, .008, .017), rgb("dca63e"))
    s.plinth(rgb("a8977a"))
    return s


def filisteos():
    # the seated figurine of Ashdod: the lap is the seat of a chair with four legs; long neck, small head like a bird's; red and black on white
    s, wh, bk, red = Imagen("filisteos"), rgb("e4d8bc"), rgb("2b211d"), rgb("9b3a28")
    s.block((0, -.01, .345), (.34, .42, .06), wh)
    for x in (-1, 1):
        for y in (-.18, .16):
            s.straight((x * .140, y, .33), (x * .148, y * 1.04, 0), .030, wh, 10, .022)
            for i in range(2):
                s.ring((x * .145, y * 1.02, .11 + .09 * i), .028, .005, bk if i else red, 1, 14)
    q = np.linspace(0, 1, 22)
    tone = np.broadcast_to(wh, (22, 3)).copy()
    tone[[4, 5, 14, 15]] = bk
    tone[[9, 10]] = red
    s.tube(M, np.stack([0 * q, .165 - .015 * q, .36 + .40 * q], 1), curve([0, .3, .75, .92, 1], [.165, .135, .120, .062, .036], q), tone, W, 24, side=(1, 0, 0), flat=.26)
    s.limb([(0, .150, .74), (0, .140, .86), (0, .125, .965)], [.036, .026, .029], wh, 12, 14)
    for z, c in ((.80, bk), (.83, red), (.86, bk)):
        s.ring((0, .145, z), .031, .0045, c, 1, 16)
    s.limb([(0, .150, .955), (0, .115, .985), (0, .070, .978), (0, .020, .955)], [.034, .038, .026, .005], wh, 12, 12)
    s.limb([(0, .130, .985), (0, .135, 1.015), (0, .138, 1.020)], [.040, .052, .046], wh, 16, 8)
    s.ring((0, .136, 1.018), .048, .006, bk, 1, 18)
    for f in (-1, 1):
        s.bead((f * .031, .098, .986), .012, wh), s.bead((f * .040, .094, .987), .0065, bk)
        s.limb([(f * .115, .150, .69), (f * .165, .06, .56), (f * .150, -.10, .40)], [.026, .020, .015], wh, 9, 14)
        for i in range(4):  # hanging triangles, black, along the edge of the seat
            x = f * (.024 + .040 * i)
            s.add(M, [(x - .017, -.2215, .372), (x + .017, -.2215, .372), (x, -.2215, .322)], [(0, 2, 1)], red if i % 2 else bk, W)
    for i in range(5):
        s.add(M, [(-.06 + .03 * i - .013, .108, .66), (-.06 + .03 * i + .013, .108, .66), (-.06 + .03 * i, .106, .58)], [(0, 2, 1)], bk if i % 2 else red, W)
    s.plinth(rgb("b9aa8a"), .40, .48)
    return s


def dagon():
    # Dagan, a god of grain: ears of wheat in his arm and a horned cap. The half fish is a later idea
    s, st, dk, gold = Imagen("dagon"), rgb("8f9183"), rgb("4c5049"), rgb("d0a040")
    s.robe(rgb("7d8377"), edge=gold, w1=.118), s.torso(st), s.kilt(rgb("6d746b"), .60, .24, w=1.08, edge=dk)
    s.ring((0, 0, .60), .083, .012, gold)
    for f in (-1, 1):
        s.bead((f * .038, -.080, .014), (.022, .046, .015), st)
    s.arm(-1, (-.195, -.045, .690), (-.215, -.150, .800), st, cuff=gold), s.arm(1, (.170, -.030, .640), (.085, -.120, .640), st, cuff=gold)
    s.straight((-.215, -.150, .03), (-.215, -.150, 1.02), .009, dk), s.bead((-.215, -.150, 1.03), .022, gold)
    for i in range(11):
        t = (i - 5) * .10
        a, e = np.array([.085 + .06 * t, -.125 - .012 * (i % 3), .42]), np.array([.165 + .26 * t, -.120 - .016 * (i % 3), .80 - .05 * abs(t)])
        s.straight(a, e, .0045, rgb("c79a3c"), 6)
        s.limb([e - (0, 0, .015), e + (.012 * t, 0, .045), e + (.05 * t, 0, .095)], [.006, .013, .002], gold, 8, 9)
    s.head(st, beard=dk)
    s.straight((0, .002, .940), (0, .008, 1.045), .054, st, 18, .038), s.bead((0, .008, 1.045), (.038, .038, .020), st)
    for i in range(3):
        s.horns((0, -.030 + .004 * i, .950 + .026 * i), gold, .050 - .008 * i, .034 - .006 * i)
    s.limb([(0, .050, .93), (0, .066, .84), (0, .060, .74)], [.034, .032, .016], dk, 12)
    s.plinth(rgb("6f7468"), .44, .32)
    return s


def asera():
    # a wooden post, a tree made sacred: the face and the wig are carved in it, and its last branches are left on
    s, wo, dk, lt = Imagen("asera"), rgb("7a5232"), rgb("4a2f1c"), rgb("a9794a")
    q = np.linspace(0, 1, 30)
    s.tube(M, np.stack([.004 * np.sin(q * 9), .004 * np.cos(q * 7), .84 * q], 1), .058 * (1 - .22 * q) * (1 + .03 * np.sin(q * 40)), np.where((np.arange(30) % 7 == 3)[:, None], lt, wo), W, 16, wobble=lambda v, t: .035 * np.sin(t * 8 + v * 5))
    for i in range(3):
        a = np.linspace(-1.1, 1.1, 16)
        s.tube(M, np.stack([.056 * np.sin(a), -.056 * np.cos(a), .30 + .11 * i + .012 * np.sin(a * 9)], 1), .005, lt, W, 6)
    for f in (-1, 1):  # hands carved on the breast
        s.limb([(f * .054, -.020, .66), (f * .062, -.042, .56), (f * .018, -.064, .600)], [.014, .012, .008], lt, 8, 12)
        s.limb([(f * .020, .004, .875), (f * .058, -.002, .85), (f * .064, -.016, .77), (f * .078, -.024, .725), (f * .072, -.030, .745)], [.016, .022, .020, .014, .006], dk, 9, 20)
    s.head(lt, -.085, -.008, eye="21130b")
    s.bead((0, .004, .868), (.054, .054, .034), dk)
    for i in range(11):
        t, r = i * 2.4, .10 + .035 * (i % 3)
        e = np.array([r * cos(t), r * sin(t), .985 + .012 * (i % 4)])
        s.limb([(0, .004, .87), (e[0] * .55, e[1] * .55, .965), e], [.010, .008, .003], wo, 7, 8)
        for j in range(3):
            s.bead(e + (.024 * cos(t + j * 2), .024 * sin(t + j * 2), .008 * j - .012), (.022, .014, .007), rgb("66743a") if (i + j) % 2 else rgb("7f8c48"), 8, 5)
    for i in range(7):
        t = i * .9
        s.bead((.062 * cos(t), .062 * sin(t), .014), (.030, .026, .018), rgb("7d7064"), 8, 5)
    return s


def build():
    b.ops.wm.read_factory_settings(use_empty=True)
    mat = b.data.materials.new("Imagen")
    mat.use_nodes = True
    for f in (baal, astarot, siria, sidon, moab, amon, filisteos, dagon, asera):
        s = f()
        v, c = np.vstack(s.v), np.vstack(s.c)
        v[:, 2] -= v[:, 2].min()
        v /= v[:, 2].max()
        data = b.data.meshes.new(s.name)
        data.from_pydata(v.tolist(), [], s.f)
        attr = data.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
        attr.data.foreach_set("color", np.hstack([c, np.ones((len(c), 1))]).astype(np.float32).ravel())
        data.color_attributes.active_color = attr
        data.materials.append(mat)
        data.polygons.foreach_set("use_smooth", np.ones(len(s.f), bool))
        data.validate()
        obj = b.data.objects.new(s.name, data)
        b.context.scene.collection.objects.link(obj)
        print("IMAGEN", s.name, len(v), "vértices, ancho", np.round(np.ptp(v[:, 0]), 2), "fondo", np.round(np.ptp(v[:, 1]), 2))
    b.context.preferences.filepaths.save_version = 0
    b.ops.wm.save_as_mainfile(filepath=str(root / "Art/Dioses.blend"))
    b.ops.export_scene.gltf(filepath=str(root / "Web/Dioses.glb"), export_format="GLB", export_yup=True, export_texcoords=False, export_normals=True, export_vertex_color="ACTIVE", export_animations=False)


build()
