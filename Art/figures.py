"""The human cast of Uz: sculpted faces, layered cloth and IK-posed clips."""
import zlib

from sculpt import Poser, Sculpt, aligned, cos, curve, gauss, make_materials, np, pi, rgb, sin, ss

# cloth, trim, skin, hair, headgear and build. `beard` is its length below the jaw in metres.
CAST = {
    "Job": dict(cloth="8a4b2a", trim="1c5a55", under="d9c7a3", skin="a06a45", hair="2c1a11", beard=.055, head="turban",
                hem=.10, cape=False),
    "JobAnciano": dict(cloth="8a4b2a", trim="1c5a55", under="d9c7a3", skin="a06a45", hair="ddd3bc", beard=.155,
                       head="turban", hem=.10, cape=False, age=1, gaunt=.22),
    # Job 1:20: the same robe and mantle, now rent open and slashed, and the head shaven.
    # From 2:7 he also bears the sores, and the cloth is grey with ash.
    "JobDuelo": dict(cloth="7c452a", trim="24524e", under="d9c7a3", skin="a06a45", hair="2c1a11", beard=.055, head="shaved",
                     hem=.10, cape=False, torn=True, rent=True),
    "JobLlagas": dict(cloth="664a3a", trim="3c514c", under="b8aa92", skin="a0694a", hair="33251c", beard=.06, head="shaved",
                      hem=.10, cape=False, torn=True, rent=True, sores=True, gaunt=.45),
    "Elifaz": dict(cloth="6d2320", trim="c08a3e", under="e0d2b4", skin="94592f", hair="c9c0b2", beard=.17, head="keffiyeh",
                   hem=.05, cape=True, age=1, nose=1.12),
    "Bildad": dict(cloth="24405f", trim="a8b6bd", under="cfc6b2", skin="6f4023", hair="1b1411", beard=.07, head="cap",
                   hem=.05, cape=True, jaw=1.1, nose=1.05, age=.4),
    "Zofar": dict(cloth="6a6330", trim="3f2c18", under="d8c89f", skin="b07847", hair="5a3118", beard=.10, head="band",
                  hem=.05, cape=True, jaw=.96, gaunt=.35, age=.3),
    "Eliu": dict(cloth="1f6660", trim="8f6a43", under="e2d6bb", skin="a4683d", hair="21140e", beard=.012, head="curls",
                 hem=.08, cape=False, jaw=.94),
    "Esposa": dict(cloth="7a2f4f", trim="d0a04c", under="ead9bd", skin="b57a4d", hair="20130f", beard=0, head="veil",
                   hem=.05, cape=False, female=True),
    "Siervo": dict(cloth="49665c", trim="dbad62", under="eee2c6", skin="975331", hair="261912", beard=.028, head="band", hem=.39, cape=False),
    "Infante": dict(cloth="c66736", trim="e7ca80", under="f7e3a9", skin="b5784b", hair="372214", beard=0, head="curls", hem=.38, cape=False, jaw=.82, nose=.78),
    # The moment between: robe already rent, hair still on and the razor in his fist.
    "Corte": dict(cloth="83472a", trim="1f5552", under="d9c7a3", skin="a06a45", hair="2c1a11", beard=.055, head="curls", hem=.10,
                  cape=False, torn=True, rent=True, holds="razor"),
    # Sabeans and Chaldeans (1:15, 1:17): covered faces, short tunics and a sword gripped in the right fist.
    "Saqueador": dict(cloth="b39a7c", trim="6d5a48", under="6d5a48", skin="8a5533", hair="17100c", beard=0, head="keffiyeh",
                      hem=.40, cape=False, brow=1.7, veil="cdbb9f", masked=True, holds="sword"),
    "Soldado": dict(cloth="b39a7c", trim="6d5a48", under="6d5a48", skin="8a5533", hair="17100c", beard=.020, head="keffiyeh",  # the armies of Judges: the raider with his face uncovered
                    hem=.40, cape=False, brow=1.3, veil="cdbb9f", holds="sword"),
    "Mensajero": dict(cloth="8b7351", trim="5a3a22", under="8b7351", skin="9b5f37", hair="2b1a10", beard=.018, head="band",
                      hem=.42, cape=False),
    "Hijo": dict(cloth="b5702f", trim="274a63", under="e6d8b8", skin="ad7042", hair="2a180f", beard=.008, head="curls",
                 hem=.10, cape=False, jaw=.93),
    "Hija": dict(cloth="3f6f86", trim="e0b25a", under="efe0c4", skin="ba8053", hair="2b1910", beard=0, head="veil",
                 hem=.05, cape=False, female=True),
    "Satanas": dict(cloth="17141b", trim="7c1520", under="2a1016", skin="8b8480", hair="0c0a0d", beard=.035, head="horns",
                    hem=.03, cape=True, torn=True, gaunt=1, brow=1.7, nose=1.1, eyes="ff4a12"),
    "Gloria": dict(cloth="fff4dc", trim="ffc65a", under="fffaf0", skin="ffe9c4", hair="fff7e6", beard=.20, head="light",
                   hem=.0, cape=True, eyes="ffd98a", glow=.5),
}

LEG = .108
MOURNING = ("JobDuelo", "JobLlagas")
RENDS = ("Job", "Elifaz", "Bildad", "Zofar")  # they tear their robe before our eyes (1:20, 2:12)
HEAD_Z, SX, SY, SZ = 1.552, 1.13, 1.1, .9
SHOULDER, ELBOW, WRIST, PALM = (.205, 0, 1.432), (.292, .015, 1.184), (.340, -.012, .936), (.352, -.02, .832)

SPECS = [
    ("root", None, (0, 0, 0), (0, 0, .15), False, 0.0),
    ("hips", "root", (0, 0, .84), (0, 0, 1.00), False, 0.0),
    ("spine", "hips", (0, 0, 1.00), (0, 0, 1.22), True, 0.0),
    ("chest", "spine", (0, 0, 1.22), (0, 0, 1.48), True, 0.0),
    ("neck", "chest", (0, 0, 1.48), (0, -.01, 1.60), True, 0.0),
    ("head", "neck", (0, -.01, 1.60), (0, -.02, 1.84), True, 0.0),
]
for _s, _t in ((1, "L"), (-1, "R")):
    def _m(p, s=_s):
        return (s * p[0], p[1], p[2])
    SPECS += [
        (f"clavicle.{_t}", "chest", (_s * .04, 0, 1.44), _m(SHOULDER), False, 0.0),
        (f"upper_arm.{_t}", f"clavicle.{_t}", _m(SHOULDER), _m(ELBOW), True, 0.0),
        (f"forearm.{_t}", f"upper_arm.{_t}", _m(ELBOW), _m(WRIST), True, 0.0),
        (f"hand.{_t}", f"forearm.{_t}", _m(WRIST), _m(PALM), True, 0.0),
        (f"thigh.{_t}", "hips", (_s * LEG, 0, .82), (_s * LEG, -.012, .44), False, 0.0),
        (f"shin.{_t}", f"thigh.{_t}", (_s * LEG, -.012, .44), (_s * LEG, 0, .08), True, 0.0),
        (f"foot.{_t}", f"shin.{_t}", (_s * LEG, 0, .08), (_s * LEG, -.10, .03), True, 0.0),
        (f"toe.{_t}", f"foot.{_t}", (_s * LEG, -.10, .03), (_s * LEG, -.19, .03), True, 0.0),
    ]

ROWS = [-.012, 0, .012, .03, .05, .07, .095, .12, .15, .18, .21, .24, .265, .283, .294, .298]


class Head:
    """Closed-form face surface in unit-head coordinates, so skin, beard and brows share one shape."""

    def __init__(self, k):
        fem = k.get("female", False)
        self.jaw = k.get("jaw", .72 if fem else 1.0)
        self.nose = k.get("nose", .70 if fem else 1.0)
        self.brow = k.get("brow", .35 if fem else 1.0)
        self.gaunt = k.get("gaunt", 0)
        self.lips = 1.5 if fem else 1.0
        self.mouth = .72 if fem else 1.0
        self.fem = fem

    def table(self, z):
        w = curve(ROWS, [.040, .052, .061, .069, .074, .077, .080, .082, .081, .080, .081, .077, .066, .048, .026, .002], z)
        w = w * (1 - (1 - self.jaw) * (1 - ss(.03, .13, z))) - .007 * self.gaunt * gauss(z, .07, .022)
        f = curve(ROWS, [.045, .066, .077, .081, .083, .084, .085, .087, .087, .089, .088, .080, .066, .046, .024, .002], z)
        k = curve(ROWS, [.055, .058, .060, .062, .066, .074, .085, .094, .101, .104, .101, .091, .074, .051, .027, .002], z)
        return w, f, k

    def relief(self, x, z):
        a = np.abs(x)
        n = self.nose
        down = np.where(z < .102, .0055, .034)
        o = n * .031 * gauss(x, 0, .0095 + .002 * n) * np.exp(-.5 * ((z - .102) / down) ** 2)
        o += n * .008 * gauss(x, 0, .007) * gauss(z, .150, .022)
        o += n * .0105 * gauss(a, .0145, .0062) * gauss(z, .0995, .0062)
        o -= .0165 * gauss(a, .035, .0165) * gauss(z, .152, .0125)
        o += .0065 * self.brow * gauss(a, .030, .021) * gauss(z, .1765, .0075)
        o += (.0055 + .004 * self.gaunt) * gauss(a, .054, .017) * gauss(z, .122, .013)
        o -= .010 * self.gaunt * gauss(a, .052, .015) * gauss(z, .082, .018)
        x = x / self.mouth
        o += .0075 * self.lips * gauss(x, 0, .0165) * gauss(z, .0785, .0042)
        o += .0085 * self.lips * gauss(x, 0, .0145) * gauss(z, .0655, .0050)
        o -= .0070 * gauss(x, 0, .0215) * gauss(z, .0722, .0019)
        o -= .0035 * gauss(x, 0, .016) * gauss(z, .054, .005)
        o += .0085 * self.jaw * gauss(x, 0, .018) * gauss(z, .024, .013)
        return o

    def surface(self, theta, z, out=0):
        w, f, k = self.table(z)
        s, c = np.sin(theta), np.cos(theta)
        e = 2 / 2.3
        x = (w + out) * np.sign(s) * np.abs(s) ** e
        front = c > 0
        y = np.where(front, -(f + out) * np.abs(c) ** e, (k + out) * np.abs(c) ** e)
        y = y - np.where(front, self.relief(x, z), 0) * ss(0, .5, c)
        return x, y

    def front(self, x, z, out=0):
        w, f, _ = self.table(z)
        s = np.clip(np.abs(x) / w, 0, 1) ** (2.3 / 2)
        return -(f + out) * np.sqrt(1 - s * s) ** (2 / 2.3) - self.relief(x, z)

    @staticmethod
    def world(x, y, z):
        return np.stack(np.broadcast_arrays(x * SX, y * SY - .012, HEAD_Z + z * SZ), -1)


def face_morphs(p):
    """Facial targets as a displacement field, applied alike to skin, lips, beard and moustache."""
    x, z = p[..., 0] / SX, (p[..., 2] - HEAD_Z) / SZ
    y = p[..., 1]
    ahead = ss(-.02, -.07, y)
    ax = np.abs(x)
    out = {}
    jaw = (1 - ss(.0700, .0738, z)) * ahead * (1 - ss(.055, .085, ax) * .6)
    q = p.copy()
    q[..., 2] -= .0195 * jaw * (1 - .55 * ss(.018, .034, ax))
    q[..., 1] += .007 * jaw
    q[..., 2] += .0025 * gauss(z, .0785, .005) * gauss(x, 0, .02) * ahead
    out["Speak"] = q
    q = p.copy()
    mouth = gauss(z, .072, .012) * ahead * (ax < .045)
    q[..., 2] -= .0125 * jaw
    q[..., 0] -= p[..., 0] * .34 * mouth
    q[..., 1] -= .0075 * mouth * gauss(x, 0, .022)
    out["VisemeO"] = q
    corner = gauss(ax, .026, .011) * gauss(z, .072, .010) * ahead
    cheek = gauss(ax, .046, .015) * gauss(z, .108, .014) * ahead
    q = p.copy()
    q[..., 2] += .0068 * corner + .0045 * cheek
    q[..., 0] += np.sign(x) * .0045 * corner
    q[..., 1] -= .0035 * cheek
    out["Smile"] = q
    brow = gauss(z, .180, .011) * ahead
    q = p.copy()
    q[..., 2] += brow * (.0095 * gauss(ax, .010, .014) - .0045 * gauss(ax, .052, .014)) - .0048 * corner
    out["Concern"] = q
    q = p.copy()
    q[..., 2] += brow * (-.0088 * gauss(ax, .014, .014) + .0035 * gauss(ax, .054, .014)) - .0015 * corner
    q[..., 0] -= np.sign(x) * .0025 * brow * gauss(ax, .014, .012)
    out["Resolve"] = q
    return out


def blinkless(p):
    m = face_morphs(p)
    m["Blink"] = p
    return m


def sculpt_human(name, arm):
    k = CAST[name]
    rng = np.random.RandomState(zlib.crc32(("Job" if name=="JobAnciano" else name).encode()) % 2**31)
    s = Sculpt(name)
    glow = k.get("glow", 0)
    fem = k.get("female", False)
    CLOTH, SKIN = ("Tela", .92, 0, glow), ("Piel", .58, 0, glow)
    HAIR, LEATHER = ("Pelo", .72, 0, glow), ("Cuero", .7, 0, 0)
    EYE, GOLD = ("Ojo", .12, 0, 0), ("Metal", .34, .85, 0)
    cloth, trim, under, skin, hair = (rgb(k[c]) for c in ("cloth", "trim", "under", "skin", "hair"))
    torn, sores = k.get("torn"), k.get("sores")
    rent, rends = k.get("rent"), name in RENDS
    spots = [(rng.uniform(-pi, pi), rng.uniform(0, 1.9), rng.uniform(.008, .022)) for _ in range(280)] if sores else []

    def flesh(p, tint=1.0):
        """Skin tone with ash and sores for the mourning Job."""
        p = np.asarray(p)
        c = np.broadcast_to(skin, p.shape) * np.asarray(tint)[..., None] if np.ndim(tint) else np.broadcast_to(skin * tint, p.shape)
        c = c.copy()
        if sores:
            n = np.sin(p[..., 0] * 61 + 3) * np.sin(p[..., 2] * 47) * np.cos(p[..., 1] * 53)
            ash = ss(.1, .7, n)[..., None] * .5
            c = c * (1 - ash) + rgb("8d857c") * ash
            ang = np.arctan2(p[..., 0], -p[..., 1])
            for a, z, r in spots:
                da = np.angle(np.exp(1j * (ang - a)))
                d = np.hypot(da * .11, p[..., 2] - z)
                halo = (np.exp(-(d / (r * 1.35)) ** 2) * .72)[..., None]
                core = (np.exp(-(d / (r * .72)) ** 2) * .95)[..., None]
                c = c * (1 - halo) + rgb("8a2b1d") * halo
                c = c * (1 - core) + rgb("4e100c") * core
        return c

    # ---- head -------------------------------------------------------------
    H = Head(k)
    u = np.arange(64) * 2 * pi / 64
    theta = u - .5 * np.sin(u)
    zr = np.concatenate([np.linspace(-.012, .045, 7), np.linspace(.052, .0695, 6), [.0712, .0722, .0732],
                         np.linspace(.0748, .115, 11), np.linspace(.1205, .19, 14), np.linspace(.202, .285, 7), [.292, .2965]])
    TH, ZZ = np.meshgrid(theta, zr)
    X, Y = H.surface(TH, ZZ)
    P = H.world(X, Y, ZZ)
    ahead = ss(.2, .8, np.cos(TH))
    ax = np.abs(X)
    c = flesh(P)
    blush = (gauss(ax, .05, .02) * gauss(ZZ, .11, .02) + .8 * gauss(X, 0, .014) * gauss(ZZ, .102, .012)) * ahead
    c = c * (1 - blush[..., None] * np.array([.02, .20, .22]))
    socket = gauss(ax, .034, .020) * gauss(ZZ, .155, .015) * ahead
    c = c * (1 - (.30 + .35 * H.gaunt) * socket[..., None])
    c = c * (1 - .30 * (gauss(ZZ, .0, .02) * ss(-.2, .6, np.cos(TH)))[..., None])
    lip = (gauss(X, 0, .0155 * H.mouth) ** .7 * (gauss(ZZ, .0785, .0038) + gauss(ZZ, .0655, .0044)) * ahead).clip(0, 1)[..., None]
    c = c * (1 - lip) + c * np.array([.88, .42, .42] if fem else [.80, .50, .48]) * lip if not glow else c
    inner = (np.abs(ZZ - .0722) < .0012) & (ax < .0225 * H.mouth) & (np.cos(TH) > 0)
    c[inner] = rgb("2a0d0b")
    if k.get("age"):
        lines = (gauss(ax, .030 + (.1 - ZZ) * .2, .0025) * ss(.065, .08, ZZ) * (1 - ss(.10, .11, ZZ))
                 + .6 * np.maximum(0, np.sin(ZZ * 620)) * gauss(ZZ, .215, .014) * gauss(X, 0, .035)) * ahead
        c = c * (1 - .38 * k["age"] * lines[..., None])
    if k["head"] == "shaved":
        c = c * (1 - .20 * ss(.19, .235, ZZ + .10 * (1 - np.cos(TH)) / 2)[..., None])
    s.loft(SKIN, P, c, {"head": 1.0}, True, (False, True), blinkless(P_with_cap(P)))

    # neck and collar bones
    zz = np.linspace(1.44, 1.600, 8)
    a = np.arange(24) * 2 * pi / 24
    neck_r = .050 if fem else .059
    ring = np.stack([np.stack([neck_r * (1 + .5 * ss(1.50, 1.44, z)) * np.sin(a), -.95 * neck_r * (1 + .3 * ss(1.50, 1.44, z)) * np.cos(a) + .004,
                               np.full(24, z)], 1) for z in zz])
    s.loft(SKIN, ring, flesh(ring, .86), lambda p: {"chest": 1 - ss(1.47, 1.51, p[2]), "neck": ss(1.47, 1.51, p[2]) * (1 - ss(1.56, 1.60, p[2])),
                                                  "head": ss(1.56, 1.60, p[2])})

    # ears, unless a veil covers them
    for side in (() if k["head"] in ("keffiyeh", "veil") else (-1, 1)):
        w0 = H.table(np.array(.13))[0]
        o = H.world(side * (w0 + .001), .012, .128)
        t = np.linspace(0, 2 * pi, 15)[:-1]
        rim = np.stack([o + np.array([side * r * .30 + side * bulge, r * .62 * cos(q) + .010 * q0, r * sin(q) * 1.0]) for r, bulge, q0 in
                        ((.004, .001, 0), (.014, .001, 0), (.022, .008, 0), (.026, .009, .1), (.025, .002, .2)) for q in t]).reshape(5, 14, 3)
        shade = np.array([.62, .7, .95, 1, .9])[:, None, None] * skin
        s.loft(SKIN, rim, np.broadcast_to(shade, rim.shape), {"head": 1.0}, True, (True, False), {m: rim_cap(rim) for m in ("Blink",)}, flip=side < 0)

    # eyes: iris painted on the ball; lids are shells that rotate shut
    iris = rgb(k["eyes"]) if k.get("eyes") else rgb("3b2010")
    for side in (-1, 1):
        ex = .0325
        o = H.world(side * ex, H.front(np.array(ex), np.array(.152)) + .0134, .152)
        r = .0160 if fem else .0156
        ang = np.radians([1, 7, 11, 12.5, 20, 27, 29, 42, 62, 84])
        q = np.arange(18) * 2 * pi / 18
        ball = np.stack([o + r * np.stack([sin(g) * np.cos(q), np.full(18, -cos(g)), sin(g) * np.sin(q)], 1) for g in ang])
        white = rgb("e9e0d2") if not k.get("eyes") else rgb("2a0a06") if name == "Satanas" else rgb("fff6e0")
        tones = [rgb("050302")] * 3 + [iris * .55, iris, iris * .6, white * .8, white, white * .95, white * .7]
        s.loft(EYE, ball, np.repeat(np.array(tones)[:, None], 18, 1), {"head": 1.0}, True, (True, False), flip=True)
        if k.get("eyes"):
            ember = o + (ball[:6] - o) * 1.012
            s.loft(("Brasa", .4, 0, 1.5), ember, iris, {"head": 1.0}, True, (True, False), flip=True)
        gl = o + r * 1.018 * np.array([-.20, -.95, .24])
        s.ball(("Brillo", .2, 0, 1.0), gl, (.0014, .0009, .0014), rgb("fff8ea"), {"head": 1.0}, 6, 4)
        az = np.radians(np.linspace(-68, 68, 15))
        for top in (True, False):
            tilt = (np.sin(az) * side) * np.radians(4)
            edge = np.radians(24 if top else -27) + tilt * (1 if top else 1) - (np.radians(5) if H.brow > 1.4 and top else 0)
            if fem and top:
                edge = edge + np.radians(3)
            far = np.radians(96 if top else -90)
            shut = np.radians(-17) + tilt
            rows = np.linspace(0, 1, 7)[:, None]

            def shell(e, rad):
                el = e + (far - e) * rows
                rr = rad + .0007 * (1 - np.abs(rows * 2 - .25)).clip(0)
                return o + np.stack([rr * np.sin(az) * np.ones_like(el), -rr * np.cos(az) * np.cos(el), rr * np.cos(az) * np.sin(el)], -1)
            lid = shell(edge, r * 1.06)
            # The lid travels in a straight line: shut, it stays flush inside the socket while clearing the cornea
            closed = shell(shut if top else np.radians(-19) + tilt, r * (1.16 if top else 1.08))
            tone = np.broadcast_to(skin * .84, lid.shape).copy()
            if top:
                tone[0] = tone[0] * (.22 if fem else .40)
            else:
                tone[0] = tone[0] * np.array([.8, .6, .58])
            s.loft(SKIN, lid, tone, {"head": 1.0}, False, (False, False), {"Blink": closed}, flip=top)

        # brow
        bx = np.linspace(.010, .060, 9)
        bz = .1765 + .0065 * np.sin(np.linspace(.2, 2.6, 9)) - (.006 * np.linspace(1, -.6, 9) if H.brow > 1.4 else 0)
        path = H.world(side * bx, H.front(bx, bz) - .0012, bz)
        thick = (.0034 if fem else .0058 + .0012 * k.get("age", 0)) * np.sin(np.linspace(.5, 3.0, 9))
        s_brow = Sculpt("tmp")
        s_brow.tube(HAIR, path, thick, hair, {"head": 1.0}, 7, side=(0, 0, 1), flat=.55)
        bv = np.vstack(s_brow.v)
        s.add(HAIR, bv, s_brow.f, hair * (.7 if not glow else 1), {"head": 1.0}, blinkless(bv))

    # ---- beard and hair ---------------------------------------------------
    def strands(t, n, seed):
        return .5 + .5 * np.sin(t * n + 1.7 * np.sin(t * n * .31 + seed)) * np.cos(t * n * .43 + seed * 2)

    if k["beard"]:
        L = k["beard"]
        t = np.radians(np.linspace(-97, 97, 57))
        deg = np.abs(np.degrees(t))
        top = np.interp(deg, [0, 10, 19, 27, 40, 58, 78, 97], [.0545, .056, .066, .080, .092, .112, .155, .188])
        if name == "Satanas":
            top = np.interp(deg, [0, 12, 24, 40, 97], [.0545, .054, .040, .012, .006])
        g = strands(t, 34, 1.3)
        rows = []
        tones = []
        for v in np.linspace(0, 1, 9):
            zv = top * (1 - v) + (-.004) * v
            out = (.0015 + min(L, .06) * .26 * sin(v * pi / 2)) * (1 + .35 * (g - .5)) * (.35 + .65 * np.cos(t * .85))
            x, y = H.surface(t, zv, out)
            rows.append(H.world(x, y, zv))
            tones.append(.55 + .35 * g + .12 * v)
        jaw = rows[-1]
        length = L * (np.cos(t).clip(0) ** .7) * (.82 + .36 * g)
        for v in np.linspace(.12, 1, 9):
            q = jaw.copy()
            q[:, 0] *= 1 - .52 * v ** 1.5
            q[:, 1] = q[:, 1] * (1 - .16 * v) + .020 * v ** 2 - .008 * sin(v * pi)
            q[:, 2] -= length * v + .006 * v
            q[:, :2] *= 1 + .05 * (g[:, None] - .5) * sin(v * pi)
            rows.append(q)
            tones.append(.55 + .45 * g + .10 * v)
        B = np.stack(rows)
        tone = np.clip(np.stack(tones), 0, 1.1)[..., None] * hair * (1.35 if not glow else 1)
        s.loft(HAIR, B, tone, {"head": 1.0}, False, (False, False), blinkless(B))
        for side in (-1, 1):
            mx = np.linspace(.001, .040, 9)
            mz = np.interp(mx, [0, .012, .026, .040], [.0885, .0868, .076, .058])
            path = H.world(side * mx, H.front(mx, mz) - .0035, mz)
            tmp = Sculpt("tmp")
            tmp.tube(HAIR, path, (.0078 if L > .03 else .0045) * np.sin(np.linspace(.75, 3.0, 9)), hair, {}, 8, side=(0, 0, 1), flat=.62,
                     wobble=lambda v, an: .16 * np.sin(an * 4 + v * 5))
            bv = np.vstack(tmp.v)
            s.add(HAIR, bv, tmp.f, hair * 1.05, {"head": 1.0}, blinkless(bv))

    kind = k["head"]
    if kind != "shaved":
        t = np.linspace(-pi, pi, 65)[:-1]
        deg = np.abs(np.degrees(t))
        low = {"curls": -.02, "band": -.03, "horns": -.075, "light": -.10}.get(kind, -.02)
        if fem:
            low = -.05
        line = np.interp(deg, [0, 28, 50, 66, 80, 98, 125, 180], [.236, .232, .214, .180, .165, .095, .01 + low * .5, low])
        curly = kind in ("curls", "band")
        covered = kind in ("veil", "keffiyeh", "cap", "turban")
        rows, tones = [], []
        for v in np.linspace(0, 1, 9 if covered else 18 if not curly else 24):
            zv = .2975 * (1 - v) ** 1.0 + line * v
            zv = np.minimum(zv, .2975 - .0001)
            n = (np.sin(t * 13 + 40 * zv + np.sin(zv * 90)) * np.sin(zv * 150 + 3 * np.sin(t * 6)) if curly
                 else strands(t, 40, 2.1 + 3 * v) * 2 - 1)
            edge = ss(0, .06, 1 - v + .02)
            # A quiff of loose curls above the brow keeps young heads from looking like helmets.
            lift = (.004 if covered else .026 if kind == "curls" else .019 if curly else .012) * edge * sin(min(1, v * 6 + .25) * pi / 2)
            out = lift * (1 + (.42 if curly else .20) * n) + .001
            x, y = H.surface(t, np.maximum(zv, -.012), out)
            fall = np.maximum(0, -.012 - zv)
            y = y + fall * .30
            crown = .010 * max(0, 1 - v * 7) if not covered else 0  # the skull never shows through the parting
            rows.append(H.world(x, y, zv + crown + (.010 * edge * n if curly else 0)))
            tones.append(.62 + .38 * (.5 + .5 * n))
        R = np.stack(rows)
        shorn = {}
        if k.get("holds") == "razor":  # the locks sink into the scalp as the blade passes
            zv = np.linspace(.2935, line, len(rows)).clip(-.012)
            x, y = H.surface(np.broadcast_to(t, zv.shape), zv, -.006)
            bald = H.world(x, y, zv - .004)
            shorn = {"Shorn": np.vstack([bald.reshape(-1, 3), bald[0].mean(0)[None]])}
        s.loft(HAIR, R, np.stack(tones)[..., None] * hair * (1.45 if not glow else 1), {"head": 1.0}, True, (True, False), shorn, flip=True)

    def wrap_band(z0, z1, bulge, folds, colour, lift=.010, twist=3, close=False, n=10, tilt=.010):
        """Wound cloth around the skull."""
        t = np.linspace(-pi, pi, 57)[:-1]
        rows, tones = [], []
        for v in np.linspace(0, 1, n):
            zv = z0 + (z1 - z0) * v + tilt * np.cos(t)
            f = np.abs(np.sin(folds * pi * v + twist * t / 2 + .6 * np.sin(t * 2)))
            out = lift + bulge * sin(pi * min(1, .12 + v * .88) ** .8) * (.8 + .32 * f)
            x, y = H.surface(t, np.clip(zv, .02, .2972), out)
            if close:  # the crown of the wrap closes as a dome
                dome = np.sqrt(np.clip(1 - max(0, (v - .55) / .45) ** 2.4, 0, 1))
                x, y = H.surface(t, np.clip(zv, .02, .235), out)
                x, y = x * dome, y * dome
            shrink = ss(.27, .34, zv) if not close else 0
            top = .020 * ss(.5, 1, v) if close else 0  # the dome clears the skull
            rows.append(H.world(x * (1 - .5 * shrink), y * (1 - .5 * shrink), zv + top))
            tones.append(.55 + .45 * f)
        s.loft(CLOTH, np.stack(rows), np.stack(tones)[..., None] * colour, {"head": 1.0}, True, (False, close), flip=False)

    if kind == "turban":
        wrap_band(.196, .306, .026, 3.0, trim, close=True, n=16)
        wrap_band(.190, .222, .012, 1.4, under, lift=.012, twist=2, n=8)
        path = [H.world(.050, .100, .21), H.world(.055, .125, .13), (.075, .140, 1.56), (.090, .172, 1.47), (.098, .208, 1.38), (.100, .206, 1.28), (.098, .195, 1.16)]
        path = resample(path, 18)
        s.tube(CLOTH, path, np.interp(np.linspace(0, 1, 18), [0, .4, 1], [.022, .034, .046]), trim * .82,
               lambda p: {"head": ss(1.52, 1.62, p[2]), "chest": 1 - ss(1.52, 1.62, p[2])}, 14, side=(1, .3, 0), flat=.16,
               wobble=lambda v, an: .10 * np.cos(an * 6))
    elif kind == "cap":
        wrap_band(.188, .300, .008, 1.0, cloth * .9, lift=.012, twist=0, close=True, n=14, tilt=.006)
        wrap_band(.184, .206, .007, 1.0, trim, lift=.014, twist=9, n=6, tilt=.006)
    elif kind == "band":
        wrap_band(.197, .222, .006, 1.0, trim, lift=.018, twist=8, n=7, tilt=.006)
    elif kind in ("keffiyeh", "veil"):
        deep = kind == "keffiyeh"
        zs = np.concatenate([np.linspace(.314, .205, 9), np.linspace(.190, -.02, 13), np.linspace(-.05, -.26 if deep else -.30, 9)])
        opening = np.radians(np.interp(-zs, [-.314, -.236, -.220, -.19, -.12, 0, .05, .12, .30], [0, 0, 26, 50, 66, 68, 72, 84, 98]))
        v = np.linspace(0, 1, 57)
        rows, tones = [], []
        fold_phase = rng.uniform(0, 6)
        for zv, al in zip(zs, opening):
            t = al + v * (2 * pi - 2 * al)
            t = np.where(t > pi, t - 2 * pi, t)
            f = np.sin(9 * t + fold_phase) * .6 + np.sin(17 * t + 1) * .4
            x, y = H.surface(t, np.clip(zv, -.012, .2972), .017)
            hx, hy = np.moveaxis(H.world(x, y, np.zeros_like(x)), -1, 0)[:2]
            wz = HEAD_Z + zv * SZ
            drop = float(ss(1.56, 1.40, wz))
            wide = np.interp(-wz, [-1.53, -1.497, -1.470, -1.432, -1.36, -1.2], [.062, .140, .266, .316, .332, .332])
            deepness = np.interp(-wz, [-1.53, -1.497, -1.470, -1.432, -1.36, -1.2], [.062, .118, .172, .200, .216, .226])
            lay = float(ss(1.525, 1.495, wz))
            sx, sy = np.sin(t) * wide, -np.cos(t) * deepness
            amp = .004 + .020 * drop
            head_r, body_r = np.hypot(hx, hy), np.hypot(sx, sy) * lay
            px, py = np.where(body_r > head_r, sx, hx), np.where(body_r > head_r, sy, hy)
            rad = np.hypot(px, py) + 1e-9
            rows.append(np.stack([px * (1 + amp * f / rad), py * (1 + amp * f / rad), np.full_like(px, wz)], -1))
            tones.append(.66 + .34 * (f * .5 + .5))
        V = np.stack(rows)
        fabric = rgb(k["veil"]) if k.get("veil") else rgb("d8cbb2") if deep else rgb("e6d2b4") if name == "Esposa" else rgb("d9e0dc")

        def vw(p):
            h = float(ss(1.46, 1.60, p[2]))
            arm_share = float(ss(.13, .23, abs(p[0]))) * (1 - h) * .5
            tag = "L" if p[0] > 0 else "R"
            return {"head": h, "chest": 1 - h - arm_share, f"clavicle.{tag}": arm_share}
        s.loft(CLOTH, V, np.stack(tones)[..., None] * fabric, vw, False, (True, False), flip=True)
        if k.get("masked"):  # the end of the cloth is drawn across nose and mouth
            tt, q = np.radians(np.linspace(-74, 74, 25)), np.linspace(0, 1, 9)
            zz = .128 - .150 * q[:, None] - .012 * np.cos(tt * 1.2) * (1 - q[:, None])
            f = np.sin(tt * 7 + q[:, None] * 5)
            x, y = H.surface(np.broadcast_to(tt, zz.shape), zz.clip(-.012), .010 + .016 * np.sin(q[:, None] * pi) ** .5 + .003 * f)
            s.loft(CLOTH, H.world(x, y, zz), (.62 + .2 * f)[..., None] * fabric, {"head": 1.0}, False, flip=False)
        for col in (0, -1):
            s.tube(CLOTH, V[9:, col] , .0055, trim, vw, 7)
        if deep:
            for z0 in (.222, .236):
                wrap_band(z0, z0 + .013, .005, 1.0, rgb("231a14"), lift=.021, twist=22, n=6, tilt=.004)
        else:
            s.tube(GOLD, H.world(*H.surface(np.radians(np.linspace(-46, 46, 21)), np.full(21, .214), .020), np.full(21, .214)), .0036, rgb("e2ad4a"), {"head": 1.0}, 6)
    elif kind == "horns":
        wrap_band(.214, .230, .004, 1.0, rgb("3a3234"), lift=.016, twist=10, n=6, tilt=.004)
        for side in (-1, 1):
            q = np.linspace(0, 1, 26)
            path = np.stack([side * (.058 + .062 * np.sin(q * 2.3)), -.050 + .235 * q ** 1.5 - .035 * np.sin(q * pi), 1.775 + .150 * np.sin(q * 1.75)], 1)
            ridge = 1 + .09 * np.abs(np.sin(q * 34))
            tone = (rgb("3a2f2a")[None] * (1 - q[:, None]) + rgb("0e0b0b")[None] * q[:, None]) * (.7 + .3 * np.abs(np.sin(q * 34)))[:, None]
            s.tube(("Cuerno", .42, 0, 0), path, .024 * (1 - q) ** .72 * ridge + .0012, tone, {"head": 1.0}, 12)

    # ---- body and robe ----------------------------------------------------
    hem = max(k["hem"], .27) if name not in ("Gloria", "Satanas") else k["hem"]
    zt = [.0, .10, .30, .60, .84, .95, 1.02, 1.12, 1.25, 1.36, 1.42, 1.455, 1.485, 1.505, 1.52]
    wx = [.285, .275, .25, .222, .196, .180, .168, .165, .180, .198, .204, .186, .135, .086, .070]
    wy = [.25, .24, .212, .180, .156, .142, .130, .128, .140, .140, .127, .108, .088, .076, .068]
    if fem:
        wx = [w * m for w, m in zip(wx, [1.02, 1.02, 1.02, 1.03, 1.04, 1.02, .93, .87, .90, .90, .90, .90, .92, .92, .9])]
        wy = [w * m for w, m in zip(wy, [1, 1, 1, 1, 1.03, 1.02, .95, .92, 1.08, 1.06, .96, .95, .95, .92, .9])]
    if H.gaunt > .5:
        wx = [w * .95 for w in wx]
        wy = [w * .9 for w in wy]
    ph = rng.uniform(0, 2 * pi, 5)

    def folds(t, z):
        wander = .25 * np.sin(z * 5 + ph[4])
        f = (np.sin(6 * (t + wander * .3) + ph[0]) * .45 + np.sin(11 * t + ph[1] + wander) * .35 + np.sin(17 * t + ph[2] - wander) * .20)
        return np.sign(f) * np.abs(f) ** .8

    def body(t, z, out=0.0, drape=1.0):
        rx, ry = curve(zt, wx, z), curve(zt, wy, z)
        amp = np.interp(z, [0, .5, .9, 1.06, 1.12, 1.3, 1.5], [.105, .075, .040, .022, .022, .018, .004]) * drape
        f = folds(t, z)
        m = 1 + amp * f
        return np.stack(np.broadcast_arrays((rx * m + out) * np.sin(t), -(ry * m + out) * np.cos(t), z), -1), f

    def robe_w(p):
        z, x = p[2], p[0]
        if z > 1.0:
            c = float(ss(1.12, 1.34, z))
            h = float(1 - ss(1.0, 1.12, z))
            arm_share = float(ss(.15, .21, abs(x)) * ss(1.34, 1.42, z)) * .5
            tag = "L" if x > 0 else "R"
            return {"hips": h, "spine": (1 - c) * (1 - h), "chest": c * (1 - arm_share), f"clavicle.{tag}": c * arm_share}
        legs = float(ss(.96, .60, z)) * (1 - .30 * float(ss(-.02, .14, p[1])))
        left = float(ss(-.085, .085, x))
        knee = float(ss(.53, .36, z))
        return {"hips": 1 - legs, "thigh.L": legs * left * (1 - knee), "thigh.R": legs * (1 - left) * (1 - knee),
                "shin.L": legs * left * knee, "shin.R": legs * (1 - left) * knee}

    t = np.linspace(-pi, pi, 61 if name == "Elifaz" else 73)[:-1]

    # ---- a rent garment: opened from the collar to the sash, with slashes that show skin ----------------
    def parted(tt, side, z):
        """Where the cloth goes when both hands pull the collar apart."""
        gape = .092 * ss(1.09, 1.36, z) * (1 + .24 * np.sin(z * 83 + side * 1.7) + .13 * np.sin(z * 190))
        turn = side * gape / curve(zt, wx, z) * np.clip(1 - np.abs(tt) / 1.5, 0, 1) ** 1.6
        return tt + turn, .020 * np.exp(-(tt / .3) ** 2) * ss(1.09, 1.28, z)

    # angle, height, length, half width and slant (metres)
    SLASHES = ((.42, .66, .40, .034, .16), (-.55, .84, .28, .027, -.30), (-.12, .30, .46, .042, .05), (1.25, .52, .44, .036, .12),
               (-1.35, .40, .46, .034, -.10), (-1.0, 1.27, .20, .022, .55), (2.6, .88, .34, .032, .30), (-2.4, .55, .42, .036, -.22),
               (-2.7, 1.29, .24, .026, -.55), (.95, 1.24, .15, .018, -.5))

    def whole(tt, z):
        """Positive where cloth remains; the zero line is the frayed edge of a slash."""
        keep = np.full(np.shape(tt), 9.0)
        for a, h, length, wide, slant in SLASHES:
            u, w = np.angle(np.exp(1j * (tt - a))) * np.interp(z, [0, 1, 1.5], [.25, .17, .19]), z - h
            along = (w * cos(slant) + u * sin(slant)) / (length / 2)
            across = u * cos(slant) - w * sin(slant)
            half = wide * np.sqrt(np.clip(1 - along ** 2, 0, None)) * (1 + .30 * np.sin(along * 17 + a * 9) + .18 * np.sin(along * 41))
            keep = np.minimum(keep, np.where(np.abs(along) < 1, (np.abs(across) - half) / .02, 9))
        return keep

    def frayed(colour, keep):
        """Raw, paler threads along the edge of every tear."""
        return colour * (1 - .55 * np.exp(-keep.clip(0) / .35))[..., None] + rgb("c9ae88") * (.42 * np.exp(-keep.clip(0) / .35))[..., None]

    def garment(z0, z1, rows, out, colour, drape=1.0, arc=None, ragged=0.0, slit=False):
        n = 97 if rent else len(t) + 1
        tt = np.linspace(0, 2 * pi, n) if slit else t if arc is None else np.linspace(arc[0], arc[1], 57)
        side = np.where(np.arange(len(tt)) < len(tt) / 2, 1.0, -1.0)
        if slit:
            tt = np.where(side > 0, tt, tt - 2 * pi)
        R, C, O, Z = [], [], [], []
        for v in np.linspace(0, 1, rows):
            z = z0 + (z1 - z0) * v
            zc = np.full_like(tt, z)
            if ragged:
                jag = np.abs(np.sin(tt * 23 + ph[0]) * np.sin(tt * 9 + ph[1])) + .3 * np.abs(np.sin(tt * 61))
                zc = zc + ragged * jag * ss(.22, 0, v)
            p, f = body(tt, zc, out, drape)
            if slit:
                turned, lift = parted(tt, side, zc)
                q, _ = body(turned, zc, out + lift, drape)
                O.append(q)
            R.append(q if rent else p)
            Z.append(zc)
            depth = np.interp(z, [0, 1.0, 1.5], [.42, .26, .12])
            shade = 1 - depth * (1 - (f * .5 + .5))
            shade = shade * (1 - .22 * np.exp(-((z - 1.03) / .05) ** 2)) * (1 - .20 * ss(.35, .0, z))
            C.append(shade[:, None] * colour)
        if rent:
            keep = whole(np.broadcast_to(tt, (rows, len(tt))), np.stack(Z))
            s.cut(CLOTH, np.stack(R), frayed(np.stack(C), keep), keep, robe_w, False)
        else:
            s.loft(CLOTH, np.stack(R), np.stack(C), robe_w, arc is None and not slit, (False, False),
                   {"Rip": np.stack(O)} if slit else None, flip=False)

    if rent or rends:  # the breast that the torn robe uncovers
        R, C = [], []
        for z in np.linspace(1.0 if rends else .84, 1.495, 11):
            rx, ry = curve(zt, wx, z) - .020, curve(zt, wy, z) - .016
            chest = .010 * gauss(np.abs(np.sin(t)), .45, .25) * gauss(z, 1.33, .055) * (np.cos(t) > 0)
            R.append(np.stack([rx * np.sin(t), -(ry + chest) * np.cos(t), np.full_like(t, z)], -1))
            C.append(.80 + .20 * gauss(z, 1.35, .05) - .22 * gauss(np.sin(t), 0, .10) * (np.cos(t) > 0) - .10 * gauss(z, 1.275, .012))
        s.loft(SKIN, np.stack(R), flesh(np.stack(R), np.stack(C)), robe_w)
    garment(hem, 1.52, 54 if rent else 36 if rends else 24, 0, cloth, ragged=.17 if rent else .10 if torn else 0, slit=bool(rent or rends))
    if not torn:
        bz = np.linspace(hem + .002, hem + .052, 4)
        R, C = [], []
        for j, z in enumerate(bz):
            p, f = body(t, np.full_like(t, z), .004)
            R.append(p)
            weave = .72 + .28 * (np.sin(t * 48 + (j % 2) * pi) > 0)
            C.append((weave * (.75 + .25 * f))[:, None] * trim)
        s.loft(CLOTH, np.stack(R), np.stack(C), robe_w)
        if hem > .2:
            garment(hem - .05, hem + .03, 4, -.012, under)

    # crossed neckline with woven edging
    if not torn:
        for sx, zend in ((-1, 1.10), (1, 1.13)):
            q = np.linspace(0, 1, 16)
            z = 1.36 + (zend - 1.36) * q
            x = sx * (.042 - .050 * ss(.0, 1, q))
            tt = np.arcsin(np.clip(x / curve(zt, wx, z), -1, 1))
            mid, _ = body(tt, z, .007 + (.004 if sx > 0 else 0))
            half = .012 + .006 * q
            edge = np.stack([mid + np.outer(half, [-1, 0, 0]), mid + np.array([0, -.005, 0]), mid + np.outer(half, [1, 0, 0])], 1)
            pulled = {}
            if rends:
                turned, lift = parted(tt * .2, sx, z)
                moved, _ = body(turned, z, .010 + lift)
                pulled = {"Rip": np.stack([moved + np.outer(half, [-1, 0, 0]), moved + np.array([0, -.005, 0]), moved + np.outer(half, [1, 0, 0])], 1)}
            s.loft(CLOTH, edge, np.broadcast_to(np.array([.7, 1, .7])[None, :, None] * trim, edge.shape), robe_w, False, morphs=pulled, flip=sx > 0)
            s.loft(CLOTH, edge, np.broadcast_to(np.array([.5, .6, .5])[None, :, None] * trim, edge.shape), robe_w, False, morphs=pulled, flip=sx < 0)

    # sash
    R, C = [], []
    for v in np.linspace(0, 1, 9):
        z = 1.035 + .085 * v + .010 * np.sin(t + .6)
        f = np.abs(np.sin(v * 3.2 * pi + 1.2 * np.sin(t + ph[3])))
        p, _ = body(t, z, .010 + .009 * f * sin(pi * v) ** .5 if 0 < v < 1 else .004, .5)
        R.append(p)
        C.append((.55 + .45 * f)[:, None] * trim)
    s.loft(CLOTH, np.stack(R), np.stack(C), {"hips": .55, "spine": .45})
    if not torn:
        s.ball(CLOTH, (.055, -.152 if not fem else -.146, 1.075), (.026, .020, .024), trim * .9, {"hips": .6, "spine": .4}, 12, 8)
        for dx, end in ((.048, .74), (.078, .80)):
            z = np.linspace(1.07, end, 10)
            tt = np.arcsin(np.clip(dx / curve(zt, wx, z), -1, 1))
            mid, _ = body(tt, z, .024)
            s.tube(CLOTH, mid, np.linspace(.013, .023, 10), np.linspace(1, .72, 10)[:, None] * trim, robe_w, 10, flat=.28)

    if k["cape"]:
        out = np.radians(66 if name != "Gloria" else 60)
        length = hem + (.03 if name != "Satanas" else 0)
        fabric = trim if name == "Satanas" else cloth * .72 if not glow else trim
        for off, colour, fl in ((.034, cloth * (.62 if name != "Satanas" else 1.0) if not glow else cloth, False), (.026, fabric, True))[:2 if name == "Satanas" else 1]:
            R, C = [], []
            tt = np.linspace(out, 2 * pi - out, 49)
            for v in np.linspace(0, 1, 16):
                z = np.full_like(tt, length + (1.478 - length) * v)
                if torn:
                    z = z + .13 * np.abs(np.sin(tt * 19) * np.sin(tt * 7 + 1)) * ss(.25, 0, v)
                p, f = body(tt, z, off + .035 * (1 - v) ** 1.2, 1.5)
                R.append(p)
                C.append((.60 + .40 * (f * .5 + .5))[:, None] * colour)
            s.loft(CLOTH, np.stack(R), np.stack(C), robe_w, False, flip=fl)
    # mantle over the shoulders
    if not torn or name == "Satanas" or rent:
        sz = [1.502, 1.497, 1.488, 1.470, 1.432, 1.375, 1.300]
        mx = np.array([.074, .110, .172, .240, .290, .304, .302]) * (.94 if fem else 1)
        my = np.array([.070, .086, .110, .136, .160, .174, .180])
        colour = cloth * .85 if not (name in ("Job", "Hijo", "Eliu") or rent or fem) else trim if name != "Esposa" else cloth * .8
        if glow:
            colour = trim
        open_front = rent or rends
        tt = np.linspace(0, 2 * pi, 81 if rent else len(t) + 1) if open_front else t
        side = np.where(np.arange(len(tt)) < len(tt) / 2, 1.0, -1.0)
        if open_front:
            tt = np.where(side > 0, tt, tt - 2 * pi)

        def mantle(a, z, m, out=0.0):
            rx, ry = np.interp(-z, [-q for q in sz], mx) * m + out, np.interp(-z, [-q for q in sz], my) * m + out
            return np.stack([rx * np.sin(a), -ry * np.cos(a), z - .035 * np.cos(a) * ss(1.45, 1.30, z)], -1)

        def torn_open(a, sd, z):
            gape = (.085 + .075 * ss(1.49, 1.34, z)) * (1 + .16 * np.sin(z * 120 + sd * 2.1))
            return a + sd * gape / .24 * np.clip(1 - np.abs(a) / 1.7, 0, 1) ** 1.5
        R, C, O, K = [], [], [], []
        levels = np.concatenate([[1.502, 1.498, 1.492, 1.484], np.linspace(1.472, 1.255 if rent else 1.300, 16 if rent else 10)])
        for j, z in enumerate(levels):
            f = folds(tt * 1.0, z * 2)
            m = 1 + .05 * ss(1.50, 1.36, z) * f
            zz = np.full_like(tt, z)
            R.append(mantle(tt, zz, m))
            O.append(mantle(torn_open(tt, side, z), zz, m, .012 * np.exp(-(tt / .35) ** 2)))
            band = trim if j >= 12 and colour is not trim else colour
            C.append((.62 + .38 * (f * .5 + .5))[:, None] * band)
            # ragged lower edge and three slashes across the shoulders and the back
            edge = (z - 1.262 - .050 * np.abs(np.sin(tt * 11 + 1) * np.sin(tt * 4.3)) - .012 * np.sin(tt * 57)) / .02
            for a0, z0, long, wide in ((1.75, 1.37, .16, .016), (-2.2, 1.36, .20, .020), (2.75, 1.35, .15, .017)):
                u = (z - z0) / (long / 2)
                edge = np.minimum(edge, np.where(abs(u) < 1, (np.abs(np.angle(np.exp(1j * (tt - a0 - .3 * u)))) * .24
                                                              - wide * sqrt1(u) * (1 + .3 * sin(u * 15))) / .02, 9))
            K.append(edge)

        def shawl(p):
            side = float(ss(.12, .25, abs(p[0])))
            tag = "L" if p[0] > 0 else "R"
            return {"chest": 1 - .85 * side, f"clavicle.{tag}": .40 * side, f"upper_arm.{tag}": .45 * side}
        if rent:
            s.cut(CLOTH, np.stack(O), frayed(np.stack(C), np.stack(K)), np.stack(K), shawl, False, flip=True)
        else:
            s.loft(CLOTH, np.stack(R), np.stack(C), shawl, not open_front, morphs={"Rip": np.stack(O)} if rends else None, flip=True)

    # ---- arms -------------------------------------------------------------
    for side, tag in ((-1, "R"), (1, "L")):
        A, E, W = (np.array([side * q[0], q[1], q[2]]) for q in (SHOULDER, ELBOW, WRIST))

        def armw(p, A=A, E=E, W=W, tag=tag):
            l1 = np.linalg.norm(E - A)
            d = np.dot(p - A, (E - A) / l1) / l1
            if d < .5:
                c = float(ss(.25, -.12, d)) * .8
                return {f"clavicle.{tag}": c, f"upper_arm.{tag}": 1 - c}
            l = float(ss(.80, 1.20, d))
            return {f"upper_arm.{tag}": 1 - l, f"forearm.{tag}": l}
        short = name == "Mensajero"
        end = .30 if short else .78 if rent else .90
        q = np.linspace(0, 1, 22)
        along = np.where(q < .55, 0, 1)
        path = np.where((q < .55)[:, None], A + (E - A) * (q / .55)[:, None], E + (W - E) * ((q - .55) / .45 * end)[:, None])
        path = smooth(path)
        flare = .030 if not short else .012
        slim = .88 if fem else 1
        radius = slim * (np.interp(q, [0, .12, .4, .55, .75, 1], [.034, .058, .062, .060, .062, .064]) + flare * ss(.6, 1, q))
        crease = np.abs(np.sin(q * 26 + ph[0]))
        radius = radius * (1 + .045 * crease * gauss(q, .55, .22))
        tone = (.62 + .38 * (.5 + .5 * np.cos(q * 26 + ph[0] * 1)) * 1)[:, None] * cloth
        tone = tone * .5 + cloth * .5
        if not torn:
            tone[-3:] = trim
        folded = dict(side=(0, 1, 0), wobble=lambda v, an: .05 * np.sin(an * 5 + v * 7 + ph[1]) * (.4 + v))
        if rent:  # ragged cuff and one long tear over the forearm
            fine = np.linspace(0, 1, 40)
            bend = np.stack([np.interp(fine, q, path[:, i]) for i in range(3)], 1)
            rings, tint = s.rings(bend, np.interp(fine, q, radius), np.stack([np.interp(fine, q, tone[:, i]) for i in range(3)], 1), 36, **folded)
            an = np.arange(36) * 2 * pi / 36
            v = fine[:, None]
            keep = (1 - v - .13 * np.abs(np.sin(an * 3 + side) * np.sin(an * 7.1)) - .02) / .06
            u = (v - .74) / .17
            off = np.abs(np.angle(np.exp(1j * (an - (1.2 if side > 0 else 2.2) - .5 * u)))) * .06
            keep = np.minimum(keep, np.where(np.abs(u) < 1, (off - .020 * np.sqrt(np.clip(1 - u * u, 0, None)) * (1 + .3 * np.sin(u * 14))) / .02, 9))
            s.cut(CLOTH, rings, frayed(np.broadcast_to(tint, rings.shape), keep), keep, armw, True)
        else:
            s.tube(CLOTH, path, radius, tone, armw, 18, caps=(True, False), **folded)
        inside = path[-7:]
        if not rent:
            s.tube(CLOTH, inside[::-1], radius[-7:][::-1] * .95, cloth * .35, armw, 16, side=(0, 1, 0), caps=(False, False))
        # forearm
        q = np.linspace(-.6 if rent else -.05, 1.02, 10)
        path = E + (W - E) * q[:, None]
        s.tube(SKIN, path, slim * np.interp(q, [0, .25, .7, 1], [.040, .043, .033, .0265]), flesh(path), armw, 14, side=(0, 1, 0), flat=np.interp(q, [0, 1], [1, .78]))
        # hand: palm, four jointed fingers, thumb
        d = np.array([side * .012, -.008, -.104])
        d /= np.linalg.norm(d)
        wide, norm = np.array([0, -1, 0.]), np.array([-side, 0, 0.])
        hw = {f"hand.{tag}": 1.0}
        q = np.linspace(0, 1, 8)
        path = W + np.outer(q * .086 - .006, d)
        hs = 1.0 if fem else 1.14
        s.tube(SKIN, path, hs * np.interp(q, [0, .25, .7, 1], [.026, .034, .041, .038]), flesh(path), hw, 14, side=wide, flat=np.interp(q, [0, .4, 1], [.66, .44, .34]))
        holding = k.get("holds") if tag == "R" else None
        relaxed = 1.0 if holding else .16

        def finger(base, length, fan, curl):
            """Three joints that close on the palm; curl 1 is a fist around a handle."""
            step = np.linspace(0, 1, 9)
            mid = (step[1:] + step[:-1]) / 2
            bend = curl * (1.30 * ss(-.02, .10, mid) + 1.62 * ss(.40, .52, mid) + 1.05 * ss(.70, .80, mid))
            stride = (np.outer(np.cos(bend), d) + np.outer(np.sin(bend), norm) + np.outer(np.full(8, fan * (1 - curl)), wide)) * length / 8
            return base + np.vstack([np.zeros(3), np.cumsum(stride, 0)])
        for i, (length, off) in enumerate(((.070, .029), (.079, .010), (.073, -.0095), (.056, -.028))):
            if name == "Satanas":
                length += .018
            base = W + d * .074 + wide * off * hs
            path = finger(base, length, off * 1.4, relaxed)
            r = hs * np.interp(np.linspace(0, 1, 9), [0, .45, .5, .95, 1], [.0100, .0088, .0092, .0070, .0045]) * (1 if i < 3 else .88)
            tone = flesh(path)
            if name == "Satanas":
                tone[-2:] = rgb("120d0d")
                r[-1] = .0008
            else:
                tone[-1] = tone[-1] * 1.0 * np.array([1, .88, .84])
            s.tube(SKIN, path, r, tone, hw, 7, side=wide, morph={} if holding else {"Grip": finger(base, length, 0, 1)})
        q = np.linspace(0, 1, 7)[:, None]
        loose = W + d * .018 + wide * .022 + q * .058 * (d * .72 + wide * .66) + norm * (.012 * q ** 2 + .006)
        shut = W + d * .020 + wide * .024 + (1 - (1 - q) ** 2) * (d * .040 + wide * .010) + norm * (.010 + .040 * q ** .8) - wide * .030 * q ** 2
        s.tube(SKIN, shut if holding else loose, hs * np.interp(q[:, 0], [0, .5, .92, 1], [.0140, .0118, .0090, .005]), flesh(loose), hw, 9, side=wide,
               morph={} if holding else {"Grip": shut})
        if holding:  # modelled in the fist, so it never floats or slips
            STEEL = ("Acero", .30, .25, 0)
            centre = W + d * .068 + norm * .025
            sword = holding == "sword"
            haft = np.linspace(-.060, .074 if sword else .045, 7)
            s.tube(LEATHER, centre + np.outer(haft, wide), .0125 * (1 + .10 * np.cos(haft * 160)), rgb("4a2b18"), hw, 10, side=d)
            if sword:
                s.ball(STEEL, centre - wide * .068, (.019, .017, .019), rgb("a8793a"), hw, 10, 6)
                s.tube(STEEL, centre + wide * .078 + np.outer(np.linspace(-.050, .050, 7), d), .0085, rgb("a8793a"), hw, 8, side=wide)
            q = np.linspace(0, 1, 15)
            out = (.080 + .60 * q) if sword else (.040 + .125 * q)
            breadth = np.interp(q, [0, .12, .55, .85, 1], [.019, .021, .027, .019, .0008]) if sword else np.interp(q, [0, .2, .8, 1], [.010, .017, .018, .006])
            thin = np.interp(q, [0, 1], [.0052, .0022]) if sword else np.full(15, .0022)
            bow = .030 * q ** 2 if sword else 0 * q
            spine = centre + np.outer(out, wide) - np.outer(bow, d)
            blade = np.stack([spine + np.outer(breadth, d), spine + np.outer(thin, norm), spine - np.outer(breadth, d), spine - np.outer(thin, norm)], 1)
            tone = np.broadcast_to(np.array([1.12, .74, 1.12, .74])[None, :, None] * rgb("c4ccd2" if sword else "c79a5a"), blade.shape)
            s.loft(STEEL, blade, tone, hw, True, (True, True), flip=side < 0)

        # ---- legs, feet and sandals ----------------------------------------
        x = side * LEG
        if hem > .12 or sores:
            top_leg = .62 if hem > .12 else .34
            q = np.linspace(top_leg, .07, 14 if hem > .12 else 10)
            path = np.stack([np.full(len(q), x), -.010 + .010 * ss(.3, .1, q), q], 1)
            r = np.interp(-q, [-.62, -.46, -.36, -.22, -.10, -.07], [.072, .056, .060, .047, .036, .036])
            s.tube(SKIN, path, r, flesh(path), lambda p, tag=tag: {f"thigh.{tag}": float(ss(.40, .50, p[2])), f"shin.{tag}": 1 - float(ss(.40, .50, p[2]))}, 16)
        if sores:
            SOIL = ("Costra", .88, 0, 0)
            for sc_ang, sc_z, sc_r in ((-.2, .24, .016), (.4, .18, .014), (-.5, .14, .013), (.1, .28, .015)):
                sx_p = x + .046 * sin(sc_ang)
                sy_p = -.012 - .046 * cos(sc_ang)
                s.ball(SOIL, (sx_p, sy_p, sc_z), (sc_r, sc_r * .55, sc_r * 1.15), rgb("5c1712"), {f"shin.{tag}": 1.0}, 8, 6)
            for arm_u, arm_a, sc_r in ((.22, -.3, .013), (.52, .4, .014), (.76, -.1, .011)):
                ap = E + (W - E) * arm_u + np.array([.034 * sin(arm_a), -.034 * cos(arm_a), 0])
                s.ball(SOIL, ap, (sc_r, sc_r * .55, sc_r), rgb("631914"), {f"forearm.{tag}": 1.0}, 8, 6)
        fy = np.linspace(.058, -.158, 15)
        fw = np.interp(-fy, [-.058, -.04, 0, .06, .115, .158], [.016, .030, .035, .040, .046, .036])
        fh = np.interp(-fy, [-.058, -.04, 0, .06, .115, .158], [.030, .058, .086, .058, .034, .022])
        an = np.arange(16) * 2 * pi / 16
        foot = np.stack([np.stack([x + w * np.cos(an) + side * .010 * ss(.05, .16, -y), np.full(16, y),
                                   .014 + h * np.maximum(np.sin(an) * .5 + .5, .0) ** .8], 1) for y, w, h in zip(fy, fw, fh)])

        def footw(p, tag=tag):
            toe = float(ss(-.085, -.125, p[1]))
            up = float(ss(.06, .09, p[2])) * (1 - toe)
            return {f"foot.{tag}": (1 - toe) * (1 - up), f"toe.{tag}": toe, f"shin.{tag}": up}
        s.loft(SKIN, foot, flesh(foot, .94), footw, True, (True, True), flip=True)
        for i in range(5):
            tx = x + side * (.010 + (-.030 + i * .0155))
            s.ball(SKIN, (tx, -.160 + .007 * abs(i - .8) ** 1.3, .021), (.0105 if i else .0135, .018, .010), flesh(np.array([tx, 0, 0])), {f"toe.{tag}": 1.0}, 9, 6)
        if name != "JobLlagas":
            sole = np.stack([np.stack([x + (w + .006) * np.cos(an) + side * .010 * ss(.05, .16, -y), np.full(16, y * 1.13 - .002),
                                       .007 + .008 * np.sin(an)], 1) for y, w in zip(fy, fw)])
            s.loft(LEATHER, sole, rgb("3b2416"), footw, True, (True, True), flip=True)
            for y0, lean in ((-.085, 0), (-.030, .3), (.010, .9)):
                h = np.interp(-y0, [-.058, -.04, 0, .06, .115, .158], [.030, .058, .086, .058, .034, .022])
                w = np.interp(-y0, [-.058, -.04, 0, .06, .115, .158], [.016, .030, .035, .040, .046, .036])
                g = np.linspace(0, pi, 12)
                path = np.stack([x + (w + .003) * np.cos(g), y0 + lean * .02 * np.sin(g), .014 + (h + .003) * (np.sin(g) * .5 + .5) ** .8 * np.sin(g).clip(.12)], 1)
                s.tube(LEATHER, path, .0085, rgb("4d2e1b"), footw, 8, side=(0, 1, 0), flat=.35)
    if k.get("masked"):  # nothing of the face moves under the cloth
        s.morphs.clear()
    return s.build(arm, make_materials())


def sqrt1(u):
    return float(np.sqrt(max(0, 1 - u * u)))


def P_with_cap(P):
    """Loft adds one centre vertex for a closed top row; morph fields need the same count."""
    return np.vstack([P.reshape(-1, 3), P[-1].mean(0)[None]])


def rim_cap(R):
    return np.vstack([R.reshape(-1, 3), R[0].mean(0)[None]])


def resample(path, n):
    path = np.asarray([np.ravel(p) for p in path], float)
    q = np.linspace(0, 1, len(path))
    return np.stack([curve(q, path[:, i], np.linspace(0, 1, n)) for i in range(3)], 1)


def smooth(p):
    for _ in range(2):
        p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    return p


# ===========================================================================
# CLIPS
# ===========================================================================
def lerp(a, c, t):
    return tuple(x + (y - x) * t for x, y in zip(a, c))


def human_clips(arm, name, write, retarget, root):
    P = Poser(arm)
    divine = name == "Gloria"
    fem = CAST.get(name, {}).get("female", False)

    def clip(title, frames, fn):
        def sample(f, f0, f1):
            return fn(2 * pi * (f - f0) / (f1 - f0), (f - f0) / (f1 - f0))
        return write(arm, title, 1, frames, sample)

    stand = {1: (LEG, 0, .08), -1: (-LEG, -.02, .08)}

    def legs(left=None, right=None, pole=(0, -1, 0), turn=0.0, foot=None):
        out = []
        for side, tag, target in ((1, "L", left or stand[1]), (-1, "R", right or stand[-1])):
            out.append((f"thigh.{tag}", f"shin.{tag}", f"foot.{tag}", target, (pole[0] + side * .12, pole[1], pole[2]), None, foot or (0, 0, side * (.14 + turn))))
        return out

    def hand(side, target, direction=None, pole=None):
        tag = "L" if side > 0 else "R"
        return (f"upper_arm.{tag}", f"forearm.{tag}", f"hand.{tag}", target, pole or (side * .8, .55, -.5), direction)

    def breath(a, k=1.0):
        return {"spine": (.010 * k * sin(a), 0, 0), "chest": (-.022 * k * sin(a - .3), 0, 0), "neck": (.012 * k * sin(a), 0, 0)}

    hang = {1: (.300, -.055, .925), -1: (-.300, -.065, .925)}

    def keyed(marks, poses):
        """One-shot acting from key poses. Every number eases through its keys without overshoot, so weight and
        contact stay where they were placed. A pose holds: turn, shift, hands, aim, thumb, elbow, feet, sole, knee."""
        full, last = [], dict(turn={}, shift=(0, 0, -.012), hands=hang, aim={1: (.05, -.25, -1), -1: (-.05, -.25, -1)},
                              thumb={1: (0, -1, 0), -1: (0, -1, 0)}, elbow={1: (.8, .55, -.5), -1: (-.8, .55, -.5)},
                              feet=stand, sole=(0, 0, 0), knee=(0, -1, 0))
        for pose in poses:
            last = {k: ({**last[k], **pose[k]} if isinstance(last[k], dict) and k != "turn" else pose[k]) if k in pose else last[k]
                    for k in last}
            full.append(last)
        bones = sorted({b for q in full for b in q["turn"]})

        def at(u, pick):
            rows = np.array([pick(q) for q in full], float)
            return tuple(float(curve(marks, rows[:, i], u)) for i in range(rows.shape[1]))

        def sample(a, u, extra=None):
            turn = {b: at(u, lambda q: q["turn"].get(b, (0, 0, 0))) for b in bones}
            for b, more in (extra(u) if extra else {}).items():
                turn[b] = tuple(x + y for x, y in zip(turn.get(b, (0, 0, 0)), more))
            limbs = legs(at(u, lambda q: q["feet"][1]), at(u, lambda q: q["feet"][-1]), at(u, lambda q: q["knee"]))
            sole = at(u, lambda q: q["sole"])
            limbs = [l[:6] + ((sole[0], sole[1], l[6][2] * (1 - min(1, abs(sole[0]))) + sole[2]),) for l in limbs]
            for q in (1, -1):
                wrist, aim, thumb, elbow = (at(u, lambda p: p[key][q]) for key in ("hands", "aim", "thumb", "elbow"))
                rest = np.array([q * .012, -.008, -.104])
                limbs.append(hand(q, wrist, aim, elbow) + (aligned(aim, thumb, rest, (0, -1, 0)),))
            return P.solve(turn, at(u, lambda q: q["shift"]), limbs=limbs)
        return sample

    def idle(a, u):
        w = sin(a)
        t = breath(2 * a)
        t["hips"] = (0, .018 * w, .03 * w)
        t["chest"] = (t["chest"][0], -.014 * w, -.02 * w)
        t["head"] = (.02 + .02 * sin(2 * a + .8), -.012 * w, .10 * sin(a + .6) + .03 * sin(3 * a))
        arms = [hand(q, (hang[q][0] + .010 * w, hang[q][1] - .010 * sin(a - .7), hang[q][2] + .004 * sin(2 * a)), (q * .05, -.25, -1)) for q in (1, -1)]
        return P.solve(t, (.022 * w, 0, -.012 - .004 * cos(2 * a)), limbs=legs() + arms)

    clips = []
    if name == "Gestos":
        return story_clips(P, clip, keyed, hand, legs, breath, stand, hang)
    if divine:
        def presence(a, u):
            t = breath(a, 1.6)
            t["head"] = (.10, 0, .05 * sin(a))
            arms = [hand(q, (q * (.46 + .02 * sin(a)), -.26, 1.12 + .03 * sin(a + q * .4)), (q * .5, -.9, .15)) for q in (1, -1)]
            return P.solve(t, (0, 0, .02 * sin(a)), limbs=legs() + arms)

        def summon(a, u):
            lift = .5 - .5 * cos(a)
            t = breath(a, 1.6)
            t["head"] = (.12 - .05 * lift, 0, .05 * sin(a))
            t["chest"] = (-.05 * lift, 0, .10 * lift)
            arms = [hand(-1, lerp((-.44, -.28, 1.14), (-.40, -.46, 1.52), lift), (-.2, -1, .25 + .3 * lift)),
                    hand(1, lerp((.46, -.26, 1.12), (.56, -.18, 1.26), lift), (.6, -.7, .4))]
            return P.solve(t, (0, 0, .02 * sin(a)), limbs=legs() + arms)
        return [clip("Presence", 121, presence), clip("Summon", 151, summon)]

    clips.append(clip("Idle", 181, idle))
    clips.append(retarget(root / "Art/Motion/walk.bvh", arm, "Walk", stride_bob=.68, arm_relax_rad=-.04 if fem else -.12, male=not fem))
    clips.append(retarget(root / "Art/Motion/run.bvh", arm, "Run", stride_bob=.685, arm_relax_rad=-.02 if fem else -.06, male=not fem))

    def jump(a, u):
        arc = .5 - .5 * cos(a)
        t = {"spine": (.10 * arc, 0, 0), "chest": (-.10 * arc, 0, 0), "head": (-.08 * arc, 0, 0)}
        arms = [hand(q, lerp(hang[q], (q * .46, -.26, 1.22), arc), (q * .5, -.5, -.6)) for q in (1, -1)]
        return P.solve(t, limbs=legs((LEG, .10 * arc, .08 + .22 * arc), (-LEG, -.16 * arc, .08 + .30 * arc)) + arms)
    clips.append(clip("Jump", 31, jump))

    # Held poses breathe; the mixer in the game provides the transition into them.
    def contemplate(a, u):
        t = breath(a)
        t["hips"] = (0, .02, .05)
        t["neck"] = (.10, 0, 0)
        t["head"] = (.16 + .02 * sin(a), .05, .05 * sin(a))
        arms = [hand(1, (.075 + .004 * sin(a), -.225, 1.055), (-.93, -.20, -.10), (1, .30, -.42)), hand(-1, (-.060 + .004 * sin(a), -.268, 1.050), (.92, -.10, -.16), (-1, .30, -.42))]
        return P.solve(t, (.015, 0, -.014), limbs=legs() + arms)
    clips.append(clip("Contemplate", 121, contemplate))

    def speak(a, u):
        beat = .5 - .5 * cos(2 * a)
        r, l = .62 + .38 * sin(a), .5 + .5 * sin(a - 1.9)
        t = breath(2 * a)
        t["hips"] = (0, .012 * sin(a), .06 * sin(a))
        t["chest"] = (.02 * beat, 0, .09 * sin(a - .3))
        t["head"] = (.03 + .055 * sin(2 * a - .4), .035 * sin(a), .10 * sin(a + .8))
        arms = [hand(-1, (-.235 - .06 * r, -.24 - .10 * r, 1.03 + .15 * r + .03 * beat), (.25 - .5 * r, -.9, .25 + .3 * beat)),
                hand(1, (.265 + .05 * l, -.12 - .19 * l, .98 + .13 * l), (-.2 + .5 * l, -.9, -.1 + .45 * l))]
        return P.solve(t, (.016 * sin(a), 0, -.014), limbs=legs() + arms)
    clips.append(clip("Speak", 151, speak))

    # Seated on the ground (Job 2:8, 2:13)
    seat = {1: (.19, -.67, .085), -1: (-.18, -.60, .085)}

    def sit(a, u, bow=.18, arms=None, head=(.10, 0, 0), sway=1.0):
        t = breath(a, 1.2)
        t["hips"] = (-.16 + bow * .4, 0, .012 * sin(a) * sway)
        t["spine"] = (.14 + bow * .5 + .012 * sin(a), 0, 0)
        t["chest"] = (.08 + bow * .5 - .022 * sin(a - .3), 0, 0)
        t["neck"] = (.05 + bow * .3, 0, 0)
        t["head"] = head
        return P.solve(t, (0, .06, -.715), limbs=legs(seat[1], seat[-1], (0, -.35, 1)) + (arms or []))

    def seated(a, u):
        arms = [hand(1, (.20, -.40, .47), (.05, -.9, -.45), (1, .3, -.2)), hand(-1, (-.17, -.37, .47), (.1, -.9, -.45), (-1, .3, -.2))]
        return sit(a, u, .14, arms, (.06 + .02 * sin(a), .02 * sin(a), .09 * sin(a + .5)))
    clips.append(clip("Sit", 181, seated))
    if name in ("Job","JobAnciano","Mensajero","Esposa"):
        def share(a,u):
            offer = (.5-.5*cos(a))**2
            arms=[hand(1,(.19,-.39-.26*offer,.48+.18*offer),(0,-1,.14),(1,.1,-.45)),
                  hand(-1,(-.17,-.4,.48),(.1,-1,-.35),(-1,.3,-.2))]
            return sit(a,u,.14+.17*offer,arms,(.045+.1*offer,0,.12*sin(a)))
        clips.append(clip("Share",121,share))


    def lament(a, u):
        arms = [hand(-1, (-.105, -.330, .775 + .004 * sin(a)), (.45, .30, .85), (-1, -.1, -.6)), hand(1, (.10, -.37, .46), (-.75, -.6, -.2), (1, .2, -.3))]
        return sit(a, u, .52, arms, (.30 + .03 * sin(a), .05, .03 * sin(a)))
    clips.append(clip("Lament", 181, lament))

    def sitspeak(a, u):
        beat = .5 - .5 * cos(2 * a)
        r = .6 + .4 * sin(a)
        l = .5 + .5 * sin(a - 2.1)
        arms = [hand(-1, (-.27 - .06 * r, -.36 - .06 * r, .50 + .20 * r + .03 * beat), (-.15, -.8, .35 + .3 * beat), (-1, .3, -.4)),
                hand(1, (.23 + .06 * l, -.38, .49 + .13 * l), (.25 * l, -.95, -.25 + .5 * l), (1, .3, -.4))]
        return sit(a, u, .10 + .05 * beat, arms, (-.02 + .05 * sin(2 * a), .03 * sin(a), .10 * sin(a + .7)))
    clips.append(clip("SitSpeak", 151, sitspeak))

    kneel = {1: (.12, .37, .075), -1: (-.12, .37, .075)}

    def worship(a, u):
        t = breath(a, .7)
        t["hips"] = (1.22 + .012 * sin(a), 0, 0)
        t["spine"] = (.36, 0, 0)
        t["chest"] = (.24 - .02 * sin(a), 0, 0)
        t["neck"] = (-.10, 0, 0)
        t["head"] = (.05, 0, 0)
        arms = [hand(q, (q * .17, -.56, .045), (0, -1, -.05), (q, .1, .45)) for q in (1, -1)]
        return P.solve(t, (0, .34, -.60), limbs=legs(kneel[1], kneel[-1], (0, -1, -.25), foot=(.95, 0, 0)) + arms)
    clips.append(clip("Worship", 151, worship))

    def pray(a, u):
        t = breath(a)
        t["hips"] = (.02, 0, 0)
        t["neck"] = (-.06, 0, 0)
        t["head"] = (-.20 + .02 * sin(a), 0, .02 * sin(a))
        arms = [hand(q, (q * (.27 + .008 * sin(a)), -.33, .86 + .010 * sin(a + q * .3)), (q * .25, -.65, .75), (q, .2, -.8)) for q in (1, -1)]
        return P.solve(t, (0, .04, -.395), limbs=legs((.115, .36, .075), (-.115, .36, .075), (0, -1, -.25), foot=(.95, 0, 0)) + arms)
    clips.append(clip("Pray", 151, pray))

    if name in ("Job", "Esposa"):
        # One-shot embrace: hands settle on the other's shoulders, heads tilt to opposite sides.
        def kiss(a, u):
            r = float(ss(0, .30, u) * (1 - ss(.72, 1, u)))
            near = float(ss(.18, .42, u) * (1 - ss(.62, .85, u)))
            tilt = .20 * near
            t = breath(a)
            t["spine"] = (.10 * near, 0, 0)
            t["chest"] = (.08 * near, 0, 0)
            t["neck"] = (.10 * near, tilt * .4, 0)
            t["head"] = ((.10 if name == "Job" else -.10) * near, tilt, 0)
            if name == "Job":
                goal = {1: ((.19, -.40, 1.12), (-.6, -.8, .1)), -1: ((-.185, -.36, 1.40), (.55, -.6, .55))}
            else:
                goal = {1: ((.13, -.27, 1.30), (-.2, -.5, .85)), -1: ((-.14, -.27, 1.28), (.2, -.5, .85))}
            arms = [hand(q, lerp(hang[q], goal[q][0], r), lerp((q * .05, -.25, -1), goal[q][1], r), (q, .4, -.7)) for q in (1, -1)]
            return P.solve(t, (0, -.035 * near, -.012 + (.012 * near if fem else 0)), limbs=legs() + arms)
        clips.append(clip("Kiss", 121, kiss))

    if name in ("Job", *MOURNING, "Mensajero", "Hijo"):
        def feed(a, u):
            t = breath(a)
            t["hips"] = (.26, 0, -.06)
            t["spine"] = (.20 + .012 * sin(a), 0, 0)
            t["chest"] = (.12, 0, .10)
            t["neck"] = (-.10, 0, 0)
            t["head"] = (-.02 + .03 * sin(a), 0, .05 * sin(a))
            arms = [hand(-1, (-.07, -.60, .80 + .018 * sin(2 * a)), (.12, -1, -.05), (-.8, .5, -.6)),
                    hand(1, (.10, -.36, .86), (-.7, -.7, .1), (1, .3, -.5))]
            return P.solve(t, (0, .07, -.10), limbs=legs((LEG, -.16, .08), (-LEG, .12, .08)) + arms)
        clips.append(clip("Feed", 121, feed))

        def pet(a, u):
            t = breath(a)
            t["hips"] = (.10, 0, .05)
            t["chest"] = (.08, 0, .16)
            t["head"] = (.14, .05, -.06 + .04 * sin(a))
            stroke = sin(a)
            arms = [hand(-1, (-.12 + .10 * stroke, -.50 - .03 * cos(a), 1.10 + .03 * cos(2 * a)), (.5 * cos(a), -.8, -.35), (-.9, .3, -.5)),
                    hand(1, (.17, -.36, 1.02), (-.3, -.9, -.2), (1, .3, -.6))]
            return P.solve(t, (0, 0, -.035), limbs=legs((LEG, -.10, .08), (-LEG, .06, .08)) + arms)
        clips.append(clip("Pet", 121, pet))

    knees = {1: (.115, .36, .075), -1: (-.115, .36, .075)}
    if name == "Job":
        # Job 1:20, first act: from his knees he plants one foot and gets up, heavy with the news.
        rise = keyed([0, .20, .42, .66, .86, 1], [
            dict(turn=dict(hips=(.10, 0, 0), spine=(.22, 0, 0), chest=(.16, 0, 0), neck=(.12, 0, 0), head=(.34, 0, .05)), shift=(0, .04, -.395),
                 hands={1: (.15, -.29, .56), -1: (-.15, -.29, .56)}, feet=knees, sole=(.95, 0, 0), knee=(0, -1, -.25)),
            dict(turn=dict(hips=(.12, 0, 0), spine=(.26, 0, 0), chest=(.12, 0, 0), head=(.05, 0, .02)), shift=(0, .03, -.385)),
            dict(turn=dict(hips=(.34, 0, .06), spine=(.24, 0, 0), chest=(.06, 0, 0), head=(-.12, 0, 0)), shift=(.02, -.02, -.33),
                 hands={1: (.17, -.40, .56), -1: (-.17, -.30, .60)}, feet={1: (.13, -.20, .08), -1: (-.115, .34, .075)}, sole=(.45, 0, 0)),
            dict(turn=dict(hips=(.30, 0, .03), spine=(.18, 0, 0), chest=(.05, 0, 0), head=(-.05, 0, 0)), shift=(.02, -.05, -.17),
                 hands={1: (.22, -.30, .74), -1: (-.24, -.16, .80)}, feet={1: (.13, -.16, .08), -1: (-.12, .16, .08)}, sole=(.10, 0, 0), knee=(0, -1, 0)),
            dict(turn=dict(hips=(.06, 0, 0), spine=(.08, 0, 0), chest=(.02, 0, 0), head=(.10, 0, 0)), shift=(0, -.01, -.03),
                 hands={1: (.29, -.12, .92), -1: (-.29, -.12, .92)}, feet={1: (LEG, -.05, .08), -1: (-LEG, .02, .08)}, sole=(0, 0, 0)),
            dict(turn=dict(spine=(.04, 0, 0), head=(.12, 0, 0)), shift=(0, 0, -.012), hands=hang, feet=stand)])
        clips.append(clip("Rise", 66, rise))

        # Second act: both fists close on the collar, strain, and the cloth gives way (the Rip shape follows .40-.54).
        fists = dict(aim={1: (-.62, .62, .22), -1: (.62, .62, .22)}, thumb={1: (-.1, -.25, 1), -1: (.1, -.25, 1)})
        tear = keyed([0, .20, .36, .54, .72, 1], [
            dict(turn=dict(spine=(.04, 0, 0), head=(.12, 0, 0))),
            dict(turn=dict(spine=(.10, 0, 0), chest=(.10, 0, 0), head=(.26, 0, 0)), hands={1: (.075, -.265, 1.345), -1: (-.075, -.265, 1.345)},
                 elbow={1: (1, .05, -.35), -1: (-1, .05, -.35)}, **fists),
            dict(turn=dict(spine=(.16, 0, 0), chest=(.16, 0, 0), head=(.32, 0, 0)), shift=(0, .02, -.05),
                 hands={1: (.090, -.255, 1.335), -1: (-.090, -.255, 1.335)}),
            dict(turn=dict(spine=(-.12, 0, 0), chest=(-.17, 0, 0), neck=(-.10, 0, 0), head=(-.36, 0, 0)), shift=(0, -.02, -.03),
                 hands={1: (.335, -.235, 1.235), -1: (-.335, -.235, 1.235)}, elbow={1: (1, .35, -.45), -1: (-1, .35, -.45)},
                 aim={1: (.45, -.80, .15), -1: (-.45, -.80, .15)}, thumb={1: (0, .1, 1), -1: (0, .1, 1)}),
            dict(turn=dict(spine=(-.08, 0, 0), chest=(-.12, 0, 0), neck=(-.12, 0, 0), head=(-.40, 0, .04)), shift=(0, -.01, -.02),
                 hands={1: (.350, -.215, 1.180), -1: (-.350, -.215, 1.180)}),
            dict(turn=dict(spine=(.08, 0, 0), chest=(.05, 0, 0), head=(.24, 0, 0)), shift=(0, 0, -.02), hands=hang,
                 aim={1: (.05, -.25, -1), -1: (-.05, -.25, -1)}, thumb={1: (0, -1, 0), -1: (0, -1, 0)}, elbow={1: (.8, .55, -.5), -1: (-.8, .55, -.5)})])
        shake = lambda u: dict(chest=(.012 * sin(u * 150) * float(ss(.22, .34, u) * (1 - ss(.38, .42, u))), 0, 0))
        clips.append(clip("Tear", 112, lambda a, u: tear(a, u, shake)))

    if name == "JobDuelo":
        # Last act: knees, hands and forehead reach the ground; it ends exactly in the Worship pose.
        floor = dict(aim={1: (0, -1, -.05), -1: (0, -1, -.05)}, thumb={1: (-1, 0, 0), -1: (1, 0, 0)})
        bow = keyed([0, .26, .50, .78, 1], [
            dict(turn=dict(spine=(.08, 0, 0), head=(.24, 0, 0))),
            dict(turn=dict(hips=(.16, 0, 0), spine=(.12, 0, 0), head=(.20, 0, 0)), shift=(0, .10, -.20), hands={1: (.25, -.30, .72), -1: (-.25, -.30, .72)},
                 feet={1: (LEG, -.10, .08), -1: (-LEG, .30, .10)}, sole=(.30, 0, 0)),
            dict(turn=dict(hips=(.08, 0, 0), spine=(.14, 0, 0), head=(.16, 0, 0)), shift=(0, .10, -.42), hands={1: (.19, -.34, .52), -1: (-.19, -.34, .52)},
                 feet=knees, sole=(.95, 0, 0), knee=(0, -1, -.25)),
            dict(turn=dict(hips=(.86, 0, 0), spine=(.30, 0, 0), chest=(.18, 0, 0), neck=(-.12, 0, 0), head=(-.02, 0, 0)), shift=(0, .28, -.55),
                 hands={1: (.17, -.56, .10), -1: (-.17, -.56, .10)}, elbow={1: (1, .1, .45), -1: (-1, .1, .45)}, feet=kneel, **floor),
            dict(turn=dict(hips=(1.22, 0, 0), spine=(.36, 0, 0), chest=(.24, 0, 0), neck=(-.10, 0, 0), head=(.05, 0, 0)), shift=(0, .34, -.60),
                 hands={1: (.17, -.56, .045), -1: (-.17, -.56, .045)})])
        clips.append(clip("Bow", 84, bow))

    if name == "JobLlagas":
        # Timed pick-up, contact with the opposite forearm, then release.
        def scrape(a, u):
            reach = float(ss(0,.21,u) * (1-ss(.25,.46,u)))
            touch = float(ss(.24,.48,u) * (1-ss(.87,1,u)))
            wrist = lerp((-.2,-.38,.45),(-.32,-.28,.065),reach)
            wrist = lerp(wrist,(.072,-.40,.56+.046*sin(6*a)),touch)
            arms = [hand(-1,wrist,(.68,-.38,-.65),(-1,0,-.5)),
                    hand(1,(.055,-.41,.46),(-1,-.2,-.35),(1,-.6,-.2))]
            return sit(a,u,.19+.42*reach,arms,(.3+.08*reach,0,.09))
        clips.append(clip("Scrape",103,scrape))

        # Job 16:12: "me agarró por el cuello y me sacudió; ¡me tomó como blanco para sus flechas!"
        def shaken(a, u):
             calm = 1.0 - float(ss(.08, .20, u))
             grab = float(ss(.16, .28, u) * (1.0 - ss(.62, .72, u)))
             volley = float(ss(.66, .76, u))
             jolt = grab * sin(14 * a)
             hit1 = float(gauss(u, .75, .028))
             hit2 = float(gauss(u, .86, .028))
             hit3 = float(gauss(u, .95, .030))
             recoil = hit1 - .7 * hit2 + .9 * hit3
             bow = .14 * calm - .18 * grab + .34 * volley + .16 * abs(recoil)
             t = breath(a, 1.4)
             t["hips"] = (-.16 + bow * .4, .06 * jolt, .08 * jolt + .06 * recoil)
             t["spine"] = (.14 + bow * .5 - .14 * hit1 + .18 * hit3, .08 * jolt, .12 * jolt)
             t["chest"] = (.08 + bow * .5 - .18 * grab - .16 * abs(recoil), -.10 * jolt, .16 * jolt - .14 * recoil)
             t["neck"] = (-.18 * grab + .14 * volley, .14 * jolt, -.18 * jolt)
             t["head"] = (-.22 * grab + .18 * volley - .15 * recoil, .18 * jolt, .26 * jolt + .16 * recoil)
             wl = lerp((.20, -.40, .47), (.11, -.22, 1.44), grab)
             wr = lerp((-.17, -.37, .47), (-.11, -.22, 1.44), grab)
             wl = lerp(wl, (.28, -.34, .92 - .10 * abs(recoil)), volley)
             wr = lerp(wr, (-.26, -.36, .88 - .10 * abs(recoil)), volley)
             arms = [
                 hand(1, (wl[0] + .04 * jolt, wl[1], wl[2] + .05 * abs(jolt)), (-.4 * grab, -.8, .4 * grab - .3 * calm), (1, .2, -.3)),
                 hand(-1, (wr[0] + .04 * jolt, wr[1], wr[2] + .05 * abs(jolt)), (.4 * grab, -.8, .4 * grab - .3 * calm), (-1, .2, -.3)),
             ]
             return P.solve(t, (.045 * jolt, .06 + .05 * abs(recoil), -.715 + .09 * grab), limbs=legs(seat[1], seat[-1], (0, -.35, 1)) + arms)
        clips.append(clip("Shaken", 181, shaken))

    if name in ("Elifaz", "Bildad", "Zofar"):
        # Job 2:12 in four beats: they peer and do not know him (0-.17), cry aloud with hands to the head (-.45),
        # rend the collar (-.64, the Rip shape follows .50-.56) and throw dust over their heads (-1).
        up = dict(aim={1: (-.35, .35, .85), -1: (.35, .35, .85)}, thumb={1: (0, .9, .3), -1: (0, .9, .3)})
        fists = dict(aim={1: (-.62, .62, .22), -1: (.62, .62, .22)}, thumb={1: (-.1, -.25, 1), -1: (.1, -.25, 1)})
        mourn = keyed([0, .10, .21, .29, .40, .465, .50, .56, .62, .72, .77, .85, .92, 1], [
            dict(turn=dict(head=(.04, 0, 0))),
            dict(turn=dict(hips=(.07, 0, 0), spine=(.12, 0, 0), neck=(.08, 0, 0), head=(-.10, 0, .06)), shift=(0, .02, -.03)),
            dict(turn=dict(spine=(-.03, 0, 0), chest=(-.04, 0, 0), head=(.05, 0, -.05)), hands={1: (.17, -.17, 1.55), -1: (-.17, -.17, 1.55)},
                 elbow={1: (1, -.25, -.45), -1: (-1, -.25, -.45)}, **up),
            dict(turn=dict(spine=(-.10, 0, 0), chest=(-.12, 0, 0), neck=(-.06, 0, 0), head=(-.26, 0, .05)), hands={1: (.165, -.10, 1.61), -1: (-.165, -.10, 1.61)}),
            dict(turn=dict(spine=(-.05, 0, .04), chest=(-.08, 0, .04), neck=(-.05, 0, 0), head=(-.20, 0, -.07)), hands={1: (.17, -.12, 1.58), -1: (-.17, -.12, 1.58)}),
            dict(turn=dict(spine=(.10, 0, 0), chest=(.10, 0, 0), head=(.16, 0, 0)), hands={1: (.085, -.275, 1.345), -1: (-.085, -.275, 1.345)},
                 elbow={1: (1, .05, -.35), -1: (-1, .05, -.35)}, **fists),
            dict(turn=dict(spine=(.14, 0, 0), chest=(.14, 0, 0), head=(.20, 0, 0)), shift=(0, .02, -.04), hands={1: (.095, -.265, 1.335), -1: (-.095, -.265, 1.335)}),
            dict(turn=dict(spine=(-.10, 0, 0), chest=(-.14, 0, 0), head=(-.26, 0, 0)), shift=(0, -.01, -.02), hands={1: (.345, -.250, 1.225), -1: (-.345, -.250, 1.225)},
                 elbow={1: (1, .35, -.45), -1: (-1, .35, -.45)}, aim={1: (.45, -.80, .15), -1: (-.45, -.80, .15)}, thumb={1: (0, .1, 1), -1: (0, .1, 1)}),
            dict(turn=dict(spine=(-.02, 0, 0), chest=(-.06, 0, 0), head=(-.10, 0, 0)), shift=(0, 0, -.02), hands={1: (.33, -.24, 1.12), -1: (-.33, -.24, 1.12)}),
            # They go down with the knees and keep their eyes on Job, instead of folding at the waist
            dict(turn=dict(hips=(.56, 0, 0), spine=(.38, 0, 0), chest=(.20, 0, 0), neck=(-.22, 0, 0), head=(-.36, 0, 0)), shift=(0, .13, -.42),
                 hands={1: (.11, -.55, .085), -1: (-.11, -.55, .085)}, aim={1: (-.35, -.55, -.75), -1: (.35, -.55, -.75)},
                 thumb={1: (.2, -1, .3), -1: (-.2, -1, .3)}, elbow={1: (1, .2, .1), -1: (-1, .2, .1)}, feet={1: (LEG + .03, -.10, .08), -1: (-LEG - .03, .13, .10)}, sole=(.16, 0, 0)),
            dict(hands={1: (.075, -.53, .10), -1: (-.075, -.53, .10)}, aim={1: (-.2, -.9, .1), -1: (.2, -.9, .1)}, thumb={1: (1, 0, .3), -1: (-1, 0, .3)}),
            dict(turn=dict(spine=(-.10, 0, 0), chest=(-.16, 0, 0), neck=(-.05, 0, 0), head=(-.20, 0, 0)), shift=(0, -.02, -.012),
                 hands={1: (.17, -.16, 1.93), -1: (-.17, -.16, 1.93)}, aim={1: (-.2, .25, 1), -1: (.2, .25, 1)}, thumb={1: (.3, .9, 0), -1: (-.3, .9, 0)},
                 elbow={1: (1, -.35, -.1), -1: (-1, -.35, -.1)}, feet=stand, sole=(0, 0, 0)),
            dict(turn=dict(spine=(.02, 0, 0), chest=(0, 0, 0), head=(.22, 0, 0)), hands={1: (.21, -.14, 1.80), -1: (-.21, -.14, 1.80)}),
            dict(turn=dict(spine=(.14, 0, 0), chest=(.08, 0, 0), neck=(.08, 0, 0), head=(.24, 0, 0)), hands={1: (.12, -.27, 1.20), -1: (-.12, -.27, 1.20)},
                 aim={1: (-.7, -.2, .55), -1: (.7, -.2, .55)}, thumb={1: (0, .2, 1), -1: (0, .2, 1)}, elbow={1: (1, .3, -.6), -1: (-1, .3, -.6)})])
        clips.append(clip("Mourn", 271, mourn))

    if name == "Corte":
        # Two strokes from the brow to the nape. The fist rides beside the scalp and the edge lies along it.
        steady = {1: (.150, .015, 1.700)}
        def blade(x, y, z, thumb):
            return dict(hands={-1: (x, y, z), **steady}, thumb={-1: thumb, 1: (0, .9, .4)})
        stroke = [blade(-.205, -.225, 1.665, (.75, .35, .45)), blade(-.190, -.115, 1.755, (.82, .15, .05)), blade(-.195, .050, 1.745, (.85, .10, -.15))]
        shear = keyed([0, .12, .30, .46, .60, .76, .90, 1], [
            dict(turn=dict(spine=(.06, 0, 0), chest=(.06, 0, 0), neck=(.08, 0, 0), head=(.16, 0, 0)), aim={-1: (.35, .25, .90), 1: (-.55, .15, .80)},
                 elbow={-1: (-1, -.35, -.25), 1: (1, -.25, -.25)}, **stroke[0]),
            stroke[0], stroke[1], stroke[2],
            dict(turn=dict(spine=(.08, 0, 0), chest=(.07, 0, 0), neck=(.10, 0, 0), head=(.22, .10, 0)), **stroke[0]),
            stroke[1], stroke[2], stroke[2]])
        clips.append(clip("Shear", 106, shear))
    if name == "Siervo":
        # Both wrists meet on the same beat. The receiver recoils after the fire starts.
        def exchange(a, u, receive):
            reach = ss(.03,.25,u) * (1-ss(.33,.46,u))
            alarm = ss(.48,.68,u) if receive else 0
            shield = ss(.61,.8,u) if receive else 0
            t = breath(a)
            t.update(head=(.28-.56*alarm,0,.09*sin(a)), spine=(.11*reach-.18*alarm,0,0),
                     chest=(-.09*shield,0,.08*shield))
            side = 1 if receive else -1
            base = (.21,-.23,1.04) if receive else (-.21,-.24,1.14)
            wrist = lerp(base,(.13*side,-.52,1.10 if receive else 1.23),reach)
            wrist = lerp(wrist,(.16,-.28,1.58),shield)
            other = lerp(hang[-side],(-.43,-.31,1.25),alarm)
            arms=[hand(side,wrist,(0,-1,.17+shield)),hand(-side,other,(0,-.25,-1+1.6*alarm))]
            return P.solve(t,(0,.065*alarm,-.02-.085*alarm),limbs=legs()+arms)
        clips.append(clip("Offer",181,lambda a,u: exchange(a,u,False)))
        clips.append(clip("Receive",181,lambda a,u: exchange(a,u,True)))

        def supplication(a,u):
            lift = ss(.1,.82,u)
            t = breath(a)
            t["head"] = (.35-.61*lift,0,0)
            arms = [hand(q,lerp((q*.08,-.30,1.33),(q*.39,-.46,1.61),lift),
                         (q*.16,-.62,.77)) for q in (1,-1)]
            return P.solve(t,(0,0,-.016),limbs=legs()+arms)
        clips.append(clip("Supplication",103,supplication))

        def sleep(a,u):
            t=breath(a,.5)
            t["head"]=(.1,.08,0)
            arms=[hand(1,(.16,-.25,1.53),(-.1,-.2,1)),hand(-1,(.04,-.30,1.07),(1,0,.2))]
            return P.solve(t,(0,0,0),limbs=legs((.11,.015,.13),(-.11,.02,.22))+arms)
        clips.append(clip("Sleep",151,sleep))

        def drink(a,u):
            sip=ss(.12,.48,u)*(1-ss(.74,.98,u))
            t=breath(a)
            t["head"]=(-.22*sip,0,0)
            wrist=lerp((-.23,-.37,1.03),(-.094,-.174,1.565),sip)
            arms=[hand(-1,wrist,(.84,-.26,.43),(-1,-.3,-.6)),hand(1,hang[1],(.03,-.2,-1))]
            return P.solve(t,(0,0,-.015),limbs=legs()+arms)
        clips.append(clip("Drink",121,drink))
        def ache(a,u):
            pulse=(.5-.5*cos(a))**2
            t=breath(a)
            t.update(spine=(.04+.25*pulse,0,.06*pulse),chest=(.18*pulse,0,0),
                     head=(.09+.31*pulse,.05,.09*sin(a)))
            arms=[hand(1,(.013,-.39,1.04),(-1,0,.1),(1,.1,-.5)),
                  hand(-1,(.206,-.315,1.2),(.8,.04,-.42),(-1,.1,-.7))]
            return P.solve(t,(0,0,-.028-.105*pulse),limbs=legs()+arms)
        clips.append(clip("Ache",85,ache))
        def quarry(a,u):
            # Pick rises slowly, accelerating towards the rock before recovery.
            lift = float(ss(.03,.51,u)*(1-ss(.52,.72,u)))
            t=breath(a)
            t["hips"]=(.19-.21*lift,0,0)
            t["spine"]=(.26-.32*lift,0,.11*lift)
            t["head"]=(.16+.13*lift,0,0)
            # Both palms follow the same shaft. The leading hand slides up
            # during the lift and returns toward the trailing fist on impact.
            angle = -.32 + 1.68*lift
            axis = np.array([0., -cos(angle), sin(angle)])
            center = np.array([0., -.50+.16*lift, 1.03+.59*lift])
            arms = []
            for q in (1,-1):
                palm = center + axis*q*(.096+.045*lift)
                aim = np.array([-.87*q, -.47*sin(angle), -.47*cos(angle)])
                target = palm - aim*.062 + np.array([q*.022,0.,0.])
                rest = (q*.012,-.008,-.104)
                arms.append(hand(q,target,aim,(q,.05,-.64)) + (aligned(aim,axis,rest,(0,-1,0)),))
            return P.solve(t,(0,0,-.09+.08*lift),limbs=legs((.16,-.18,.08),(-.16,.11,.08))+arms)
        clips.append(clip("Quarry",55,quarry))
        def collapse(a, u):
            # Knees give way first. Hands meet the ground before the torso.
            down = float(ss(.04, .72, u))
            fold = float(ss(.28, .97, u))
            t = {"hips": (1.22*fold,0,0), "spine": (.36*fold,0,0),
                 "chest": (.24*fold,0,0), "neck": (-.1*fold,0,0), "head": (.12*fold,0,0)}
            arms = [hand(q, lerp(hang[q], (q*.22,-.56,.05), float(ss(.03,.88,u))), (0,-1,-.05), (q,.1,.45)) for q in (1,-1)]
            feet = [lerp(stand[q],kneel[q],down) for q in (1,-1)]
            return P.solve(t,(0,.34*down,-.60*down),limbs=legs(*feet,pole=(0,-1,-.25),foot=(.95*down,0,0))+arms)
        clips.append(clip("Fall", 37, collapse))

        # Struck (1:15, 1:17): he shields his face, the blow turns him and he falls on his back.
        flat = dict(aim={1: (.7, .4, -.1), -1: (-.8, .3, -.1)}, thumb={1: (0, 1, .2), -1: (0, 1, .2)}, elbow={1: (.5, .2, -.6), -1: (-.5, .2, -.6)})
        struck = keyed([0, .15, .27, .36, .54, .74, .86, 1], [
            dict(turn=dict(head=(.02, 0, 0))),
            dict(turn=dict(spine=(-.10, 0, 0), chest=(-.12, 0, .10), head=(.10, 0, .12)), shift=(0, .07, -.07), hands={1: (.10, -.33, 1.42), -1: (-.12, -.31, 1.55)},
                 aim={1: (-.7, -.1, .6), -1: (.7, -.1, .6)}, thumb={1: (0, .3, 1), -1: (0, .3, 1)}, elbow={1: (1, -.2, -.5), -1: (-1, -.2, -.5)},
                 feet={1: (LEG, -.02, .08), -1: (-LEG - .02, .24, .08)}),
            dict(turn=dict(spine=(-.10, 0, 0), chest=(-.12, 0, .12), head=(.16, 0, .16)), shift=(0, .08, -.09)),
            dict(turn=dict(hips=(-.06, 0, .10), spine=(.10, .10, .12), chest=(.06, .14, .30), head=(.05, .20, .25)), shift=(.02, .14, -.14),
                 hands={1: (.30, -.30, 1.18), -1: (-.16, -.24, 1.22)}, aim={1: (.4, -.8, .1), -1: (.8, .2, -.3)}, thumb={1: (0, .2, 1), -1: (0, .2, 1)}),
            dict(turn=dict(hips=(-.34, 0, .10), spine=(.04, .06, .06), chest=(.05, .08, .14), head=(.10, .12, .12)), shift=(.02, .30, -.42),
                 hands={1: (.42, .25, .62), -1: (-.40, .30, .60)}, feet={1: (.13, -.10, .08), -1: (-.14, -.02, .08)}, **flat),
            dict(turn=dict(hips=(-1.10, 0, .06), spine=(-.04, .02, .02), chest=(.02, 0, .04), neck=(.10, 0, 0), head=(.20, .06, .10)), shift=(.02, .46, -.715),
                 hands={1: (.52, .72, .16), -1: (-.50, .74, .14)}, feet={1: (.15, -.18, .08), -1: (-.17, -.22, .09)}, knee=(.1, -.4, 1), sole=(-.30, 0, 0)),
            dict(turn=dict(hips=(-1.50, 0, .05), spine=(-.03, 0, 0), chest=(-.02, 0, .03), neck=(0, 0, 0), head=(.02, .10, .30)), shift=(.02, .48, -.765),
                 hands={1: (.60, .92, .055), -1: (-.56, .86, .050)}, feet={1: (.17, -.20, .08), -1: (-.20, -.255, .085)}, sole=(-.6, 0, 0)),
            dict(turn=dict(hips=(-1.50, 0, .05), spine=(-.03, 0, 0), chest=(-.02, 0, .03), head=(.02, .10, .34)))])
        clips.append(clip("Struck", 60, struck))

        def serve(a,u):
            t = breath(a)
            t["spine"] = (.14+.12*sin(a),0,0)
            return P.solve(t, (0,0,-.035), limbs=legs()+[hand(q,(q*.18,-.49,.96+.06*cos(a)),(0,-1,.12)) for q in (1,-1)])
        clips.append(clip("Serve", 101, serve))

        # Job 28:3: "con antorchas le pone fin a la oscuridad; explora hasta el último rincón"
        def torch_walk(a, u):
            w = sin(a)
            sweep = sin(a * .5 if False else a)
            t = breath(2 * a)
            t["hips"] = (.05, .016 * w, .04 * sweep)
            t["spine"] = (.08, 0, .06 * sweep)
            t["chest"] = (.06, 0, .10 * sweep)
            t["head"] = (-.06 + .04 * cos(2 * a), 0, .24 * sweep)
            # Right hand holds the blazing torch high ahead; left hand shields brow / feels cave wall
            arms = [
                hand(-1, (-.18 + .10 * sweep, -.48, 1.56 + .03 * sin(2 * a)), (.08 * sweep, -.35, .92), (-.9, .3, -.4)),
                hand(1, (.28 + .04 * sweep, -.28, 1.16 + .03 * cos(a)), (-.2, -.85, .25), (.9, .3, -.5)),
            ]
            step_l = max(0.0, sin(a)) ** 2
            step_r = max(0.0, -sin(a)) ** 2
            fl = (LEG, -.11 * cos(a), .08 + .055 * step_l)
            fr = (-LEG, .11 * cos(a), .08 + .055 * step_r)
            return P.solve(t, (.018 * w, 0, -.025 - .008 * cos(2 * a)), limbs=legs(fl, fr) + arms)
        clips.append(clip("Torch", 91, torch_walk))

        # Job 18:8-10: caught by the heel in a snare/net
        snared = keyed([0, .22, .38, .55, .74, 1], [
            dict(turn=dict(spine=(.06, 0, 0), head=(.05, 0, 0)), feet={1: (LEG, -.20, .08), -1: (-LEG, .16, .08)}),
            dict(turn=dict(hips=(.14, 0, -.08), spine=(.12, 0, -.06), head=(.18, 0, .10)), shift=(0, -.08, -.06),
                 hands={1: (.26, -.28, 1.08), -1: (-.26, -.26, 1.10)}, feet={1: (LEG, -.32, .11), -1: (-LEG, .16, .08)}),
            dict(turn=dict(hips=(.42, .08, -.16), spine=(.28, 0, -.12), chest=(.22, 0, -.14), head=(.32, 0, -.18)), shift=(.03, -.18, -.28),
                 hands={1: (.32, -.48, .66), -1: (-.30, -.44, .70)}, feet={1: (LEG, -.12, .28), -1: (-LEG, .24, .09)}),
            dict(turn=dict(hips=(.88, .12, -.18), spine=(.34, 0, -.10), chest=(.26, 0, -.10), head=(-.12, 0, -.22)), shift=(.04, -.10, -.56),
                 hands={1: (.24, -.54, .12), -1: (-.24, -.50, .14)}, feet={1: (LEG + .03, .22, .42), -1: (-LEG, .30, .10)}, knee=(0, -1, -.25)),
            dict(turn=dict(hips=(.96, .10, -.14), spine=(.30, 0, -.08), chest=(.20, 0, -.08), head=(.16, 0, .14)), shift=(.04, -.06, -.61),
                 hands={1: (.18, -.42, .24), -1: (-.20, -.48, .08)}, feet={1: (LEG + .03, .28, .48), -1: (-LEG, .32, .10)}),
            dict(turn=dict(hips=(.94, .10, -.12), spine=(.32, 0, -.06), chest=(.22, 0, -.06), head=(.24, 0, -.10)), shift=(.04, -.06, -.61),
                 hands={1: (.16, -.36, .28), -1: (-.20, -.48, .08)}, feet={1: (LEG + .03, .28, .46), -1: (-LEG, .32, .10)})])
        clips.append(clip("Snared", 91, snared))
    if name in ("Saqueador", "Soldado"):
        # The sword is a rigid part of the fist, so the wrist leads it: guard, wind up over the shoulder,
        # step in with the whole body behind the cut, follow through across the hip and recover.
        ready = dict(turn=dict(hips=(.08, 0, .16), spine=(.10, 0, .04), chest=(.05, 0, .06), head=(-.08, 0, -.20)), shift=(0, .01, -.085),
                     hands={-1: (-.245, -.330, 1.120), 1: (.225, -.275, 1.215)}, aim={-1: (.22, -.88, .10), 1: (-.35, -.80, .30)},
                     thumb={-1: (.18, -.35, .92), 1: (0, .3, 1)}, elbow={-1: (-.8, .5, -.7), 1: (.9, .3, -.7)},
                     feet={1: (.13, -.21, .08), -1: (-.15, .20, .08)})
        attack = keyed([0, .16, .33, .455, .56, .72, 1], [
            ready,
            dict(turn=dict(hips=(.02, 0, -.12), spine=(-.04, 0, -.12), chest=(-.06, 0, -.24), head=(.02, 0, .26)), shift=(0, .06, -.10),
                 hands={-1: (-.330, -.060, 1.560), 1: (.200, -.400, 1.300)}, aim={-1: (.10, .10, .95), 1: (-.25, -.95, .10)}, thumb={-1: (-.10, .75, .35)},
                 elbow={-1: (-.9, .1, -.35)}),
            dict(turn=dict(hips=(0, 0, -.26), spine=(-.08, 0, -.16), chest=(-.10, 0, -.34), head=(.03, 0, .44)), shift=(0, .09, -.11),
                 hands={-1: (-.270, .070, 1.690), 1: (.170, -.460, 1.330)}, aim={-1: (.20, .35, .90)}, thumb={-1: (.15, .90, -.25)},
                 elbow={-1: (-.95, .1, .10)}, feet={1: (.13, -.27, .13), -1: (-.15, .20, .08)}),
            dict(turn=dict(hips=(.16, 0, .12), spine=(.14, 0, .10), chest=(.12, 0, .16), head=(-.10, 0, -.18)), shift=(.02, -.15, -.17),
                 hands={-1: (-.070, -.690, 1.275), 1: (.330, -.120, 1.120)}, aim={-1: (.15, -.40, -.90), 1: (.1, -.6, -.5)}, thumb={-1: (.32, -.92, .16)},
                 elbow={-1: (-.8, .3, -.4), 1: (.8, .7, -.3)}, feet={1: (.13, -.47, .08), -1: (-.15, .20, .08)}),
            dict(turn=dict(hips=(.22, 0, .34), spine=(.18, 0, .18), chest=(.16, 0, .30), head=(-.10, 0, -.40)), shift=(.03, -.17, -.20),
                 hands={-1: (.215, -.500, .800), 1: (.400, .040, 1.080)}, aim={-1: (.65, -.45, -.62)}, thumb={-1: (.70, -.20, -.70)}, elbow={-1: (-.7, -.2, -.5)}),
            dict(turn=dict(hips=(.20, 0, .30), spine=(.16, 0, .16), chest=(.14, 0, .24), head=(-.10, 0, -.36)), shift=(.02, -.15, -.18),
                 hands={-1: (.170, -.470, .790)}),
            {**ready, "shift": (0, -.05, -.10), "feet": {1: (.13, -.38, .08), -1: (-.15, .16, .08)}}])
        clips.append(clip("Attack", 57, attack))

        def guard(a, u):
            sway = lambda _: dict(chest=(-.020 * sin(a), 0, .03 * sin(a)), hips=(0, .012 * sin(a), 0), head=(0, 0, -.06 * sin(a)))
            return keyed([0, 1], [ready, ready])(a, .5, sway)
        clips.append(clip("Guard", 91, guard))
    if name == "Mensajero":
        # Job 6:19-20: the travellers look for the stream, point to it, and find dust.
        def search(a, u):
            t = breath(a)
            t["spine"] = (.06, 0, 0)
            t["head"] = (.02, 0, .42 * sin(a))
            t["chest"] = (.02 - .02 * sin(a), 0, .16 * sin(a))
            c, k = cos(.58 * sin(a)), sin(.58 * sin(a))
            x, y = -.135, -.235
            brow = (x * c - y * k, x * k + y * c, 1.655)
            arms = [hand(-1, brow, (.95 * c + .25 * k, .95 * k - .25 * c, .02), (-1, -.4, -.35)) + (aligned((.95 * c + .25 * k, .95 * k - .25 * c, .02), (k, -c, .15), (-.012, -.008, -.104), (0, -1, 0)),),
                    hand(1, (.23, -.13, 1.03), (-.8, -.45, -.1), (1, .35, 0))]
            return P.solve(t, (.012 * sin(a), 0, -.014), limbs=legs() + arms)
        clips.append(clip("Search", 151, search))

        def point(a, u):
            o = .5 + .5 * sin(a)
            t = breath(2 * a)
            t["hips"] = (.04, 0, .10)
            t["chest"] = (0, 0, .14)
            t["head"] = (-.04, 0, -.14 + .30 * float(ss(.35, .9, o)))
            arms = [hand(-1, (-.12, -.56 - .02 * o, 1.36 + .03 * sin(2 * a)), (.05, -1, .02), (-.7, .3, -.7)),
                    hand(1, (.27, -.17, 1.0 + .06 * o), (.1, -.8, -.2 + .4 * o), (1, .5, -.4))]
            return P.solve(t, (0, -.02, -.02), limbs=legs((LEG, .10, .08), (-LEG, -.12, .08)) + arms)
        clips.append(clip("Point", 121, point))

        cup = dict(aim={1: (-.30, -.90, .12), -1: (.30, -.90, .12)}, thumb={1: (1, 0, .35), -1: (-1, 0, .35)})
        scoop = keyed([0, .16, .30, .38, .55, .70, .84, 1], [
            dict(turn=dict(head=(.20, 0, 0))),
            dict(turn=dict(hips=(.10, 0, 0), spine=(.14, 0, 0), head=(.28, 0, 0)), shift=(0, .07, -.40), hands={1: (.18, -.32, .56), -1: (-.18, -.32, .56)},
                 feet=knees, sole=(.95, 0, 0), knee=(0, -1, -.25)),
            dict(turn=dict(hips=(.62, 0, 0), spine=(.34, 0, 0), chest=(.18, 0, 0), neck=(-.05, 0, 0), head=(.10, 0, 0)), shift=(0, .19, -.47),
                 hands={1: (.12, -.52, .075), -1: (-.12, -.52, .075)}, aim={1: (-.35, -.6, -.7), -1: (.35, -.6, -.7)}, thumb={1: (.2, -1, .3), -1: (-.2, -1, .3)},
                 elbow={1: (1, .3, .1), -1: (-1, .3, .1)}),
            dict(hands={1: (.065, -.50, .09), -1: (-.065, -.50, .09)}, **cup),
            dict(turn=dict(hips=(.08, 0, 0), spine=(.16, 0, 0), chest=(.10, 0, 0), head=(.38, 0, 0)), shift=(0, .05, -.395),
                 hands={1: (.055, -.36, .80), -1: (-.055, -.36, .80)}, elbow={1: (1, .3, -.6), -1: (-1, .3, -.6)}),
            dict(turn=dict(hips=(.08, 0, 0), spine=(.18, 0, 0), chest=(.12, 0, 0), head=(.42, 0, 0)), hands={1: (.075, -.36, .77), -1: (-.075, -.36, .77)}),
            dict(turn=dict(hips=(.08, 0, 0), spine=(.22, 0, 0), chest=(.14, 0, 0), head=(.40, 0, .10)), hands={1: (.20, -.34, .62), -1: (-.20, -.34, .62)},
                 aim={1: (.2, -.9, -.4), -1: (-.2, -.9, -.4)}, thumb={1: (.4, 0, 1), -1: (-.4, 0, 1)}),
            dict(turn=dict(hips=(.10, 0, 0), spine=(.30, 0, 0), chest=(.20, 0, 0), neck=(.10, 0, 0), head=(.44, 0, 0)), hands={1: (.16, -.29, .50), -1: (-.16, -.29, .50)},
                 aim={1: (0, -.8, -.6), -1: (0, -.8, -.6)}, thumb={1: (-1, 0, 0), -1: (1, 0, 0)})])
        clips.append(clip("Scoop", 171, scoop))

        # Breathless report: hand on the thigh, the other arm flung back towards the disaster.
        def report(a, u):
            pant = sin(4 * a)
            fling = .5 + .5 * sin(a)
            t = {"hips": (.20, 0, .06), "spine": (.16 + .02 * pant, 0, 0), "chest": (.02 - .05 * pant, 0, -.14 * fling), "neck": (-.12, 0, 0),
                 "head": (-.10 + .03 * pant, .04 * sin(a), .10 * sin(2 * a))}
            arms = [hand(1, (.17, -.26, .74), (-.1, -.7, -.7), (1, .4, 0)),
                    hand(-1, lerp((-.22, -.42, 1.12), (-.58, -.02, 1.36), fling), (-.7, -.2 + .4 * fling, .3), (-.6, .5, -.6))]
            return P.solve(t, (0, .06, -.055 + .006 * pant), limbs=legs((LEG + .02, -.12, .08), (-LEG - .02, .13, .08)) + arms)
        clips.append(clip("Report", 121, report))

    if name == "Satanas":
        def shield(a,u):
            t = breath(a)
            t["head"] = (.09+.035*sin(a),0,.15)
            return P.solve(t,(0,0,-.035),limbs=legs()+[hand(1,(.12,-.203,1.692+.012*sin(a)),(-1,0,.12),(1,-.3,-.4)),hand(-1,(-.34,-.36,1.13),(0,-1,.45))])
        clips.append(clip("Shield",121,shield))
        def accuse(a, u):
            jab = max(0, sin(2 * a)) ** 2
            t = breath(a)
            t["hips"] = (.05, 0, .16)
            t["spine"] = (.06, 0, .05)
            t["chest"] = (.05 + .03 * jab, 0, .10)
            t["neck"] = (.06, 0, -.12)
            t["head"] = (-.06, .10 * sin(a), -.16 + .05 * sin(a))
            arms = [hand(-1, (-.10, -.50 - .05 * jab, 1.38 + .02 * sin(a)), (.02, -1, .06), (-.8, .1, -.8)),
                    hand(1, (.30, -.08, 1.00), (-.5, -.3, -.7), (1, .8, .1))]
            return P.solve(t, (0, -.02, -.03), limbs=legs((LEG, .10, .08), (-LEG, -.15, .08)) + arms)

        def tempt(a, u):
            o = .5 + .5 * sin(a)
            t = breath(a)
            t["hips"] = (0, .03 * sin(a), .12 * sin(a))
            t["chest"] = (-.03, 0, .06 * sin(a))
            t["head"] = (.05, .16 * sin(a - .5), .16 * sin(a + .4))
            arms = [hand(q, (q * (.40 + .10 * o), -.27, 1.05 + .13 * o + q * .03 * sin(a)), (q * .5, -.65, .55), (q * .7, .5, -.7)) for q in (1, -1)]
            return P.solve(t, (.03 * sin(a), 0, -.02), limbs=legs() + arms)

        def strike(a, u):
            up, down = float(ss(.02, .34, u) * (1 - ss(.40, .50, u))), float(ss(.42, .52, u) * (1 - ss(.80, 1, u)))
            t = breath(a)
            t["hips"] = (.18 * down, 0, -.12 * up + .14 * down)
            t["spine"] = (-.14 * up + .22 * down, 0, 0)
            t["chest"] = (-.10 * up + .16 * down, 0, 0)
            t["head"] = (.10 * up - .10 * down, 0, 0)
            rest = (-.30, -.08, .95)
            r = lerp(lerp(rest, (-.24, .04, 1.86), up), (-.08, -.60, .92), down)
            arms = [hand(-1, r, lerp(lerp((0, -.3, -1), (.1, -.3, 1), up), (0, -.8, -.6), down), (-1, .2, -.1)),
                    hand(1, lerp((.31, -.08, .95), (.46, -.10, 1.10), up + down), (.4, -.4, -.6), (1, .6, -.3))]
            return P.solve(t, (0, -.05 * down, -.012 - .09 * down), limbs=legs((LEG, .10 * down, .08), (-LEG, -.02 - .16 * down, .08)) + arms)
        clips += [clip("Accuse", 121, accuse), clip("Tempt", 181, tempt), clip("Strike", 76, strike)]
    return clips


def story_clips(P, clip, keyed, hand, legs, breath, stand, hang):
    """Gestures for any member of the cast: every human shares SPECS, so Web/Gestos.glb carries bones and no mesh.
    Forward is -y. Feet that carry weight travel back at constant speed, so a mover at that speed does not slide."""
    pair = (1, -1)

    def gait(a, stride, lift, wide=LEG, phase=0.0):
        """Ankles of a walk in place: planted for half of the cycle, swinging forward in the other half."""
        out = []
        for q in pair:
            c = ((a / (2 * pi)) + phase + (.5 if q < 0 else 0)) % 1
            if c < .5:
                y, z = -stride + 4 * stride * c, 0
            else:
                w = (c - .5) * 2
                y, z = stride * cos(pi * w), lift * sin(pi * w)
            out.append((q * wide, y, .08 + z))
        return out

    def push(a, u):  # 24:11, 16:21, 16:3: the whole body leans on a beam at chest height
        t = breath(2 * a)
        t.update(hips=(.30, 0, .03 * sin(a)), spine=(.20, 0, 0), chest=(.10, 0, -.03 * sin(a)), neck=(-.10, 0, 0), head=(-.22, 0, 0))
        arms = [hand(q, (q * .20, -.66, 1.17), (0, -.6, .8), (q, .1, -.7)) for q in pair]
        return P.solve(t, (.012 * sin(a), .02, -.085 - .012 * cos(2 * a)), limbs=legs(*gait(a, .24, .10)) + arms)

    def tread(a, u):  # 24:11, 9:27: knees high in the vat, arms open for balance
        l, r = max(0, sin(a)), max(0, -sin(a))
        t = breath(2 * a)
        t.update(hips=(.05, .05 * sin(a), 0), spine=(.08, -.04 * sin(a), 0), head=(.20, .03 * sin(a), .08 * sin(a)))
        arms = [hand(q, (q * (.47 + .03 * sin(a)), -.20, 1.17 + q * .07 * sin(a)), (q * .5, -.5, .1), (q * .6, .5, -.8)) for q in pair]
        feet = [(LEG, -.02 - .13 * l, .08 + .25 * l), (-LEG, -.02 - .13 * r, .08 + .25 * r)]
        return P.solve(t, (-.035 * sin(a), 0, -.03 - .02 * cos(2 * a)), limbs=legs(*feet) + arms)

    def blow(a, u):  # the ram's horn at the lips: the right hand by the mouthpiece, the left one under the curve, and the chest fills
        w = .5 - .5 * cos(2 * a)
        t = dict(hips=(-.02, 0, 0), spine=(-.04 - .02 * w, 0, 0), chest=(-.07 - .05 * w, 0, 0), neck=(-.02, 0, 0), head=(-.06 - .03 * w, 0, .03 * sin(a)))
        off = (0, 0, -.014)
        eye, f, up, side = face(t, off)
        lips = eye - .072 * up + .004 * f
        arms = []
        for q, y, z in ((-1, .10, .012), (1, .235, .085)):
            grip, aim = lips + y * f + z * up, -q * .62 * side + .72 * up + .12 * f
            arms.append(hand(q, grip - .088 * aim - .012 * up, tuple(aim), (q * .7, -.1, -1)))
        return P.solve(t, off, limbs=legs((LEG, -.06, .08), (-LEG, .07, .08)) + arms)

    def lift(a, u):  # torch, jar or sword held up in the right hand
        t = breath(a)
        t.update(chest=(-.05, .04, .05), head=(-.10, 0, -.05 + .05 * sin(a)))
        arms = [hand(-1, (-.30 + .012 * sin(a), -.16, 1.80 + .012 * sin(2 * a)), (0, -.12, 1), (-1, .15, -.3)), hand(1, hang[1], (.05, -.25, -1))]
        return P.solve(t, (.01 * sin(a), 0, -.014), limbs=legs((LEG + .02, -.08, .08), (-LEG - .02, .10, .08)) + arms)

    def spear(a, u):  # shaft upright beside the body
        t = breath(a)
        t.update(hips=(0, .014 * sin(a), .02), head=(0, 0, .14 * sin(a)))
        arms = [hand(-1, (-.34, -.24, 1.20), (.1, -1, .05), (-.8, .5, -.6)), hand(1, hang[1], (.05, -.25, -1))]
        return P.solve(t, (.012 * sin(a), 0, -.012), limbs=legs() + arms)

    def bound(a, u):  # wrists tied before the body
        t = breath(a)
        t.update(spine=(.08, 0, 0), chest=(.06, 0, 0), neck=(.10, 0, 0), head=(.20, 0, .05 * sin(a)))
        arms = [hand(q, (q * .045, -.29, .985), (-q * .25, -.7, -.5), (q, .35, -.4)) for q in pair]
        return P.solve(t, (.01 * sin(a), 0, -.02), limbs=legs() + arms)

    def signal(a, u):  # 7:20: the horn in the right hand, at the lips; the torch in the left one, high and away from the face
        t = breath(a)
        fill = .5 + .5 * sin(2 * a)
        t.update(chest=(-.10 - .05 * fill, 0, .04), neck=(-.05, 0, 0), head=(-.10, 0, .06))
        arms = [hand(-1, (-.045, -.31, 1.50 + .006 * sin(a)), (-.6, -.6, .4), (-.6, .1, -.8)),
                hand(1, (.46, -.20, 1.52 + .02 * sin(a)), (.2, -.3, 1), (.6, .4, -.8))]
        return P.solve(t, (0, .01, -.02), limbs=legs() + arms)

    def ready(a, u):  # 7:16: the horn in the right hand and the jar, with the torch inside it, on the left arm
        t = breath(a)
        t.update(chest=(0, 0, .02), head=(.04, .05 * sin(a), 0))
        arms = [hand(-1, (-.27, -.24, 1.08 + .006 * sin(a)), (0, -.8, .5), (-.5, .7, -.4)),
                hand(1, (.23, -.27, 1.17 + .006 * sin(a)), (-.3, -.8, .4), (.6, .5, -.6))]
        return P.solve(t, (.006 * sin(a), 0, -.01), limbs=legs() + arms)

    def spent(a, u):  # 4:17: he has run for his life; a hand on the thigh, the other on the chest, and he looks behind him
        pant = .5 + .5 * sin(3 * a)
        t = breath(3 * a, 1.6)
        t.update(hips=(.16, 0, 0), spine=(.16 + .03 * pant, 0, 0), chest=(.10 - .05 * pant, 0, 0), neck=(-.10, .10 * sin(a), 0), head=(-.20, .42 * sin(a), 0))
        arms = [hand(-1, (-.19, -.34, .80), (0, -.5, -.85), (-.85, .45, .1)), hand(1, (.05, -.40 - .01 * pant, 1.17), (-.9, .05, .35), (.8, -.1, -.6))]
        return P.solve(t, (0, .05, -.05 - .01 * pant), limbs=legs((LEG + .03, -.07, .08), (-LEG - .03, .08, .08)) + arms)

    def haul(a, u):  # 16:3: a load across the shoulders, held by its edges, while the legs walk
        t = breath(2 * a)
        t.update(hips=(.22, 0, .04 * sin(a)), spine=(.20, 0, 0), chest=(.16, 0, 0), neck=(-.12, 0, 0), head=(-.20, 0, 0))
        arms = [hand(q, (q * .40, -.36, 1.47), (q * .2, .1, 1), (q * .8, -.3, -.7)) for q in pair]
        return P.solve(t, (.015 * sin(a), .05, -.10 - .012 * cos(2 * a)), limbs=legs(*gait(a, .20, .09, LEG + .03)) + arms)

    def brace(a, u):  # 16:29-30: a palm on each pillar, then he bows with all his might
        effort, bow = float(ss(.10, .55, u)), float(ss(.55, .95, u))
        tremble = .006 * sin(19 * a) * effort
        t = dict(hips=(.08 * effort + .42 * bow, 0, 0), spine=(-.06 * effort + .34 * bow, 0, 0), chest=(-.10 * effort + .22 * bow, 0, 0),
                 neck=(.05, 0, 0), head=(-.30 * effort * (1 - bow) + .40 * bow + .05, 0, 0))
        # the palm stays flat on the stone, whose face is .545 away; only the body goes down
        arms = [hand(q, (q * (.492 + .010 * effort) + .3 * tremble, -.05 - .05 * bow, 1.32 - .10 * bow), (q * .22, -.12, .97), (q * .5, .45, -.75)) for q in pair]
        wide = .08 * effort
        return P.solve(t, (tremble, .05 * bow, -.03 - .07 * effort - .10 * bow), limbs=legs((LEG + wide, -.06, .08), (-LEG - wide, .10, .08)) + arms)

    down = {1: (LEG + .02, -.27, .08), -1: (-LEG - .01, .30, .10)}

    def lap(a, u):  # 7:5-6: on one knee, eyes up, he brings the water to his mouth with the hand
        sip = float(.5 - .5 * cos(a))
        t = dict(hips=(.30 - .16 * sip, 0, 0), spine=(.34 - .22 * sip, 0, 0), chest=(.18 - .10 * sip, 0, 0), neck=(-.10, 0, 0), head=(-.18 + .12 * sip, 0, .12 * sin(a)))
        arms = [hand(-1, lerp((-.16, -.60, .10), (-.06, -.36, 1.03), sip), lerp((.1, -.8, -.5), (.55, .2, .7), sip), (-1, -.1, -.2)),
                hand(1, (.19, -.36, .60), (-.2, -.8, -.4), (1, .2, 0))]
        return P.solve(t, (0, .02, -.40), limbs=legs(down[1], down[-1], pole=(0, -1, -.1), foot=(.25, 0, 0)) + arms)

    def stoop(a, u):  # 7:6: both knees and both hands on the ground, the face in the water
        t = dict(hips=(1.12, 0, 0), spine=(.30, 0, 0), chest=(.22 + .02 * sin(2 * a), 0, 0), neck=(.05, 0, 0), head=(.12 + .05 * sin(2 * a), 0, 0))
        arms = [hand(q, (q * .24, -.62, .07), (0, -1, -.15), (q, .3, .2)) for q in pair]
        feet = [(q * LEG, .42, .10) for q in pair]
        return P.solve(t, (0, .26, -.47), limbs=legs(*feet, pole=(0, -1, -.4), foot=(.95, 0, 0)) + arms)

    def hammer(a, u):  # 4:21, 6:26: on one knee, the right arm falls on what the left hand steadies
        up = float(ss(0, .5, u) * (1 - ss(.52, .66, u)))
        t = dict(hips=(.20 - .10 * up, 0, 0), spine=(.24 - .22 * up, 0, -.10 * up), chest=(.12 - .10 * up, 0, -.14 * up), head=(.30, 0, .08))
        arms = [hand(-1, lerp((-.07, -.50, .52), (-.26, -.12, 1.32), up), lerp((.2, -.9, -.2), (0, .1, 1), up), (-1, .2, 0)),
                hand(1, (.07, -.50, .34), (-.2, -.7, -.6), (1, .2, .1))]
        return P.solve(t, (0, .02, -.40), limbs=legs(down[1], down[-1], pole=(0, -1, -.1), foot=(.25, 0, 0)) + arms)

    def sling(a, u):  # 20:16: the cord turns above the head
        t = breath(a)
        t.update(hips=(0, 0, -.16), chest=(-.04, .05 * sin(a), -.12), head=(0, 0, .26))
        arms = [hand(-1, (-.24 + .07 * cos(a), -.10 + .07 * sin(a), 1.82), (.3 * cos(a), .3 * sin(a), 1), (-1, .2, -.2)), hand(1, (.30, -.48, 1.34), (.1, -1, .1), (1, .2, -.5))]
        return P.solve(t, (0, 0, -.04), limbs=legs((LEG + .03, -.20, .08), (-LEG - .03, .18, .08)) + arms)

    def dance(a, u):  # 11:34, 21:21: tambourine at the shoulder, light steps from side to side
        s = sin(a)
        t = breath(2 * a)
        t.update(hips=(0, .06 * s, .16 * s), spine=(0, -.05 * s, -.06 * s), chest=(-.05, -.05 * s, -.10 * s), head=(-.06, .10 * s, .12 * s))
        arms = [hand(q, (q * .30 + .05 * s, -.20, 1.66 + q * .10 * sin(2 * a)), (-q * .3, -.1, 1), (q, .1, -.5)) for q in pair]
        l, r = max(0, s), max(0, -s)
        return P.solve(t, (-.06 * s, 0, -.03 + .02 * cos(2 * a)), limbs=legs((LEG + .03, -.06 * l, .08 + .11 * l), (-LEG - .03, -.06 * r, .08 + .11 * r)) + arms)

    def ride(a, u):  # astride a donkey: the root stands under the animal and the seat is 0.98 m high
        t = breath(a)
        t.update(hips=(-.04 + .02 * sin(2 * a), 0, 0), head=(0, 0, .10 * sin(a)))
        arms = [hand(q, (q * .11, -.36, 1.20), (0, -1, -.1), (q, .3, -.4)) for q in pair]
        return P.solve(t, (0, 0, .14 + .008 * sin(2 * a)), limbs=legs((.30, -.13, .47), (-.30, -.13, .47), pole=(0, -1, .1)) + arms)

    def bear(a, u):  # something held before the chest with both forearms
        t = breath(a)
        t.update(spine=(-.04, 0, 0), head=(.10, 0, .05 * sin(a)))
        arms = [hand(q, (q * .13, -.34, 1.13), (-q * .35, -.8, .15), (q, .4, -.6)) for q in pair]
        return P.solve(t, (0, 0, -.014), limbs=legs() + arms)

    def halt(a, u):  # open palm that stops or refuses
        t = breath(a)
        t.update(chest=(-.03, 0, .12), head=(-.02, 0, .07 * sin(a)))
        arms = [hand(-1, (-.14, -.50, 1.36 + .01 * sin(a)), (0, -.2, 1), (-.7, .3, -.7)), hand(1, hang[1], (.05, -.25, -1))]
        return P.solve(t, (0, .02, -.014), limbs=legs((LEG, .06, .08), (-LEG, -.10, .08)) + arms)

    def lie(a, u):  # on his back, asleep or fallen, arms beside him
        t = dict(hips=(-1.52, 0, 0), spine=(-.02 + .012 * sin(a), 0, 0), chest=(-.012 * sin(a), 0, 0), head=(.10, 0, .16))
        arms = [hand(q, (q * .32, .42, .12), (q * .2, -1, 0), (q, .1, .5)) for q in pair]
        feet = [(q * (LEG + .02), -.76, .10) for q in pair]
        return P.solve(t, (0, .02, -.70), limbs=legs(*feet, pole=(0, -.2, 1), foot=(-1.35, 0, 0)) + arms)

    def ears(a, u):  # Job 15:21: he shuts his ears and shrinks from the noise
        flinch = .5 + .5 * sin(2 * a)
        t = dict(hips=(.10, 0, .05 * sin(a)), spine=(.16 + .05 * flinch, 0, 0), chest=(.12, 0, 0), neck=(.10, 0, 0), head=(.14 + .06 * flinch, 0, .16 * sin(a)))
        c, k = cos(.16 * sin(a)), sin(.16 * sin(a))
        arms = [hand(q, (q * .150 * c + .20 * k, -.20 * c + q * .15 * k, 1.545 - .02 * flinch), (-q * .15, .35, .9), (q, -.45, -.25)) for q in pair]
        return P.solve(t, (0, .03, -.06 - .02 * flinch), limbs=legs((LEG + .01, -.05, .08), (-LEG - .01, .06, .08)) + arms)

    def stocks(a, u):  # Job 13:27: both ankles locked in the beam. He hauls at it, throws himself back, and gives up
        pull = float(ss(.06, .20, u) * (1 - ss(.36, .46, u)))
        arch = float(ss(.40, .52, u) * (1 - ss(.62, .76, u)))
        spent = float(ss(.70, .84, u) * (1 - ss(.94, 1, u)))
        shake = .010 * sin(30 * a) * (pull + .5 * arch)
        bow = .30 + .42 * pull - .52 * arch + .34 * spent
        t = breath(3 * a, 1.5)
        t.update(hips=(-.12 + .30 * bow, 0, shake), spine=(.10 + .55 * bow, 0, .06 * arch + shake), chest=(.06 + .45 * bow + .02 * sin(3 * a), 0, .10 * arch),
                 neck=(.04 + .16 * bow, 0, 0), head=(.10 + .22 * spent - .34 * arch - .18 * pull, 0, .10 * sin(a) + .16 * arch))
        beam = [(q * .29, -.50, .37) for q in pair]
        arms = []
        for i, q in enumerate(pair):
            wrist = lerp(lerp((q * .20, -.40, .42), beam[i], pull), (q * .34, .24, .10), arch)
            arms.append(hand(q, wrist, lerp(lerp((0, -.9, -.3), (0, -.75, -.65), pull), (q * .3, .2, -1), arch), (q, .35, -.1)))
        return P.solve(t, (.02 * sin(a) * arch + shake, .10 + .05 * pull + .02 * arch, -.735), limbs=legs((.17, -.575, .205), (-.17, -.575, .205), pole=(0, -.2, 1), foot=(-1.15, 0, 0)) + arms)

    knelt = [(q * .15, .36, .075) for q in pair]

    def pinned(a, u):  # Judges 1:6: on his knees, both hands held down on the block
        w = sin(a)
        t = dict(hips=(.46, 0, .05 * w), spine=(.30 + .03 * w, 0, .05 * w), chest=(.14, 0, -.04 * w), neck=(-.12, 0, 0), head=(-.20 + .08 * sin(2 * a), .05 * w, .16 * sin(2 * a + 1)))
        arms = [hand(q, (q * .15, -.60, .505), (-q * .12, -1, -.05), (q, .3, .2)) + (aligned((-q * .12, -1, -.05), (-q, .1, 0), (0, 0, -1), (0, -1, 0)),) for q in pair]  # palms down, thumbs inwards
        return P.solve(t, (.02 * w, .14, -.42), limbs=legs(*knelt, pole=(0, -1, -.25), foot=(.95, 0, 0)) + arms)

    def scream(a, u):  # the head goes back, both hands come to the chest and everything trembles
        q3 = .008 * sin(17 * a)
        t = dict(hips=(-.06, 0, q3), spine=(-.16 + q3, 0, .03 * sin(a)), chest=(-.20, 0, .04 * sin(a)), neck=(-.14, 0, 0), head=(-.36 + .04 * sin(2 * a), 0, .10 * sin(a)))
        arms = [hand(q, (q * .12 + q3, -.36, 1.02 + .02 * sin(a)), (-q * .45, -.35, .85), (q, .2, -.7)) for q in pair]
        return P.solve(t, (q3, .06, -.40), limbs=legs(*knelt, pole=(0, -1, -.25), foot=(.95, 0, 0)) + arms)

    def pinned_feet(a, u):  # sitting back on his hands with both heels held on the block
        w = sin(a)
        t = dict(hips=(-.42, 0, .04 * w), spine=(.06, 0, .05 * w), chest=(.05, 0, -.03 * w), neck=(.14, 0, 0), head=(.10 + .06 * sin(2 * a), 0, .18 * w))
        arms = [hand(q, (q * .36, .50, .09), (q * .3, .5, -.6), (q, .5, .2)) for q in pair]
        return P.solve(t, (.015 * w, .10, -.735), limbs=legs((.13, -.58, .555), (-.13, -.58, .555), pole=(0, -.3, 1), foot=(-1.0, 0, 0)) + arms)

    def maimed(a, u):  # curled on the ground around his own hands, rocking
        rock = sin(a)
        t = dict(hips=(.10 + .05 * rock, 0, .05), spine=(.36 + .05 * rock, 0, .06), chest=(.30, 0, 0), neck=(.12, 0, 0), head=(.18 - .10 * rock, .06, .10 * sin(2 * a)))
        arms = [hand(q, (q * .07, -.30, .56 + .012 * sin(5 * a)), (-q * .55, .10, .7), (q, .1, -.5)) for q in pair]
        return P.solve(t, (0, .06, -.715), limbs=legs((.17, -.50, .085), (-.15, -.44, .085), pole=(0, -.35, 1)) + arms)

    def dying(a, u):  # Judges 9:54: thrown on the ground with a broken head, propped on one arm; the head sinks and comes back
        g, w = sin(2 * a), sin(a)
        t = dict(hips=(-.36, 0, .05), spine=(.10 + .05 * g, 0, .12 + .02 * w), chest=(.08 - .05 * g, 0, .06), neck=(.14, 0, .08), head=(.16 + .13 * w, .04 * w, .20 + .10 * sin(a + 1)))
        arms = [hand(1, (.40, .44, .09), (.3, .5, -.6), (1, .5, .2)), hand(-1, (-.07 + .006 * sin(9 * a), -.17, .50 + .015 * g), (.6, .1, .55), (-1, .1, -.4))]
        return P.solve(t, (.01 * w, .08, -.735), limbs=legs((.18, -.60, .085), (-.15, -.47, .085), pole=(0, -.35, 1)) + arms)

    # the blade goes up behind the shoulder and lands on something low before him at u = .5
    chop = keyed([0, .30, .40, .50, .66, 1], [
        dict(turn=dict(head=(.20, 0, 0)), hands={-1: (-.24, -.30, 1.05), 1: (.26, -.14, .98)}, aim={-1: (0, -1, .1)}),
        dict(turn=dict(hips=(-.04, 0, -.10), spine=(-.08, 0, -.10), chest=(-.10, 0, -.18), head=(.24, 0, .20)), hands={-1: (-.26, -.04, 1.78), 1: (.24, -.30, 1.10)},
             aim={-1: (0, -.2, 1)}, elbow={-1: (-1, -.3, -.2)}, feet={1: (LEG, -.22, .08), -1: (-LEG - .02, .16, .08)}),
        dict(turn=dict(hips=(.20, 0, 0), spine=(.16, 0, 0), chest=(.10, 0, 0), head=(.20, 0, 0)), hands={-1: (-.18, -.46, 1.36)}, aim={-1: (0, -1, .2)}),
        dict(turn=dict(hips=(.52, 0, .06), spine=(.34, 0, .06), chest=(.18, 0, .08), head=(.08, 0, 0)), shift=(0, .06, -.14), hands={-1: (-.10, -.56, .74), 1: (.26, -.28, .82)},
             aim={-1: (.05, -.8, -.6)}, elbow={-1: (-1, .2, .1)}),
        dict(hands={-1: (-.10, -.55, .76)}),
        dict(turn=dict(hips=(.10, 0, 0), spine=(.10, 0, 0), chest=(.04, 0, 0), head=(.22, 0, 0)), shift=(0, 0, -.03), hands={-1: (-.26, -.26, .98), 1: (.28, -.10, .94)}, aim={-1: (0, -.6, -.7)})])

    def parry(a, u):  # behind the shield: knees bent, left forearm across, the weapon ready at the hip
        w = sin(a)
        t = breath(a)
        t.update(hips=(.10, 0, .22), spine=(.14, 0, .10), chest=(.08, 0, .16 + .01 * w), neck=(.04, 0, -.10), head=(.02, 0, -.34))
        arms = [hand(1, (.10, -.44, 1.24 + .008 * w), (-.8, -.5, .25), (1, .1, -.5)), hand(-1, (-.36, -.02, 1.06), (.1, -.9, .2), (-.8, .8, -.3))]
        return P.solve(t, (0, .02, -.13 + .006 * w), limbs=legs((LEG + .03, -.24, .08), (-LEG - .05, .20, .08)) + arms)

    def crouch(a, u):  # Judges 3:26: low behind a parapet, one hand near the ground, the eyes over the edge
        t = breath(a)
        t.update(hips=(.52, 0, .04 * sin(a)), spine=(.26 + .012 * sin(a), 0, 0), chest=(.12, 0, 0), neck=(-.16, 0, 0), head=(-.40, 0, .20 * sin(a)))
        arms = [hand(1, (.20, -.42, .52), (-.1, -.7, -.6), (1, .3, .1)), hand(-1, (-.24, -.40, .62), (.1, -.8, -.4), (-1, .4, .1))]
        return P.solve(t, (0, .12, -.40), limbs=legs((LEG + .05, -.20, .08), (-LEG - .05, .16, .10), pole=(0, -1, -.05), foot=(.12, 0, 0)) + arms)

    def sneak(a, u):  # the same body, walking: planted feet travel 0.72 m in each cycle
        t = breath(2 * a)
        t.update(hips=(.46, 0, .07 * sin(a)), spine=(.24, 0, -.04 * sin(a)), chest=(.12, 0, -.05 * sin(a)), neck=(-.14, 0, 0), head=(-.36, 0, .04 * sin(a)))
        arms = [hand(q, (q * .25, -.34 - q * .09 * sin(a), .74), (-q * .1, -.9, -.2), (q, .5, -.1)) for q in pair]
        return P.solve(t, (.014 * sin(a), .10, -.31 - .010 * cos(2 * a)), limbs=legs(*gait(a, .18, .09, LEG + .03), pole=(0, -1, -.05), foot=(.06, 0, 0)) + arms)

    def climb(a, u):  # up a wall 0.34 m in front of him: each hold goes down 0.45 m under the hand and the opposite foot
        t = dict(hips=(.05, .07 * sin(a), 0), spine=(-.04, -.05 * sin(a), 0), chest=(-.10, -.05 * sin(a), 0), neck=(-.10, 0, 0), head=(-.26, 0, .10 * sin(a)))
        arms, feet = [], []
        for q in pair:
            c = (u + (.5 if q < 0 else 0)) % 1
            down = c * 2 if c < .5 else 1 - float(ss(0, 1, (c - .5) * 2))
            off = 0 if c < .5 else .10 * sin(pi * (c - .5) * 2)
            arms.append(hand(q, (q * .22, -.31 + off, 1.86 - .45 * down), (0, -.35, 1), (q, .2, -.8)))
            e = (c + .5) % 1
            low = e * 2 if e < .5 else 1 - float(ss(0, 1, (e - .5) * 2))
            back = 0 if e < .5 else .09 * sin(pi * (e - .5) * 2)
            feet.append((q * .17, -.15 + back, .60 - .45 * low))
        return P.solve(t, (.02 * sin(a), .02, -.03), limbs=legs(*feet, pole=(0, -1, .1), foot=(.10, 0, 0)) + arms)

    def thrust(a, u):  # 3:21: the blade in his left hand, the right one holds the king. The clip is read by effort, not by time
        k = float(ss(0, 1, u))
        t = dict(hips=(.10 + .12 * k, 0, -.34 + .30 * k), spine=(.10 + .06 * k, 0, -.10 + .12 * k), chest=(.06, 0, -.14 + .20 * k), neck=(0, 0, .10), head=(.02, 0, .30 - .22 * k))
        arms = [hand(1, (.10, -.30 - .20 * k, 1.06), (-.05, -1, .06), (1, .5, -.25)), hand(-1, (-.16, -.50, 1.40), (.1, -.9, .3), (-1, .1, -.5))]
        return P.solve(t, (0, .06 - .14 * k, -.09 - .03 * k), limbs=legs((LEG + .02, .22, .10), (-LEG - .03, -.26, .08), foot=(.10, 0, 0)) + arms)

    def drive(a, u):  # 4:21: kneeling, the left hand holds the peg and the right one brings the hammer down from the side
        k = float(ss(0, 1, u))
        t = dict(hips=(.12 + .16 * k, 0, 0), spine=(.12 + .16 * k, 0, -.14 + .10 * k), chest=(.06 + .06 * k, 0, -.18 + .14 * k), neck=(.06, 0, 0), head=(.26, 0, .16 - .10 * k))
        arms = [hand(-1, lerp((-.46, -.22, 1.24), (-.37, -.52, .47), k), lerp((-.1, .1, 1), (.7, -.6, -.1), k), (-1, .3, -.1)),
                hand(1, (.03, -.52, .34), (-.4, -.7, -.5), (1, .2, .1))]
        return P.solve(t, (0, .06, -.40), limbs=legs((LEG + .06, -.20, .08), (-LEG - .01, .34, .10), pole=(0, -1, -.1), foot=(.25, 0, 0)) + arms)

    def cup(a, u):  # 5:25: a bowl held by both sides and offered
        t = breath(a)
        t.update(hips=(.06, 0, 0), spine=(.06, 0, 0), head=(.12, 0, .04 * sin(a)))
        arms = [hand(q, (q * .135, -.47, 1.15 + .006 * sin(a)), (-q * .12, -1, .12), (q, .35, -.7)) for q in pair]
        return P.solve(t, (.008 * sin(a), 0, -.02), limbs=legs((LEG, -.08, .08), (-LEG, .06, .08)) + arms)

    def sip(a, u):  # he drinks from the bowl with both hands
        t = breath(a)
        t.update(chest=(-.05, 0, 0), neck=(-.06, 0, 0), head=(-.16 - .05 * sin(a), 0, 0))
        arms = [hand(q, (q * .125, -.235, 1.455 + .012 * sin(a)), (-q * .15, -.85, .5), (q, -.2, -.6)) for q in pair]
        return P.solve(t, (0, .02, -.014), limbs=legs() + arms)

    def thresh(a, u):  # 6:11: a long stick held by its end; it goes up over the shoulder and beats the sheaf on the ground
        up = float(ss(0, .52, u) * (1 - ss(.56, .72, u)))
        t = dict(hips=(.46 - .42 * up, 0, .05), spine=(.26 - .30 * up, 0, -.10 * up), chest=(.10 - .16 * up, 0, -.10 * up), neck=(.04, 0, 0), head=(.10 + .06 * up, 0, 0))
        arms = [hand(-1, lerp((-.11, -.44, .86), (-.13, -.24, 1.36), up), lerp((.5, -.8, -.4), (.5, -.3, .8), up), (-1, .2, -.4)),
                hand(1, lerp((.05, -.72, .68), (.04, -.22, 1.68), up), lerp((-.5, -.8, -.3), (-.6, -.3, .7), up), (1, .1, -.4))]
        return P.solve(t, (0, .05 - .03 * up, -.10 + .07 * up), limbs=legs((LEG + .05, -.20, .08), (-LEG - .05, .18, .08)) + arms)

    def gird(a, u):  # 3:16: the blade in the left hand goes across the body and down into its sheath at the right hip; then the robe falls over it
        g, d, c = float(ss(.08, .42, u)), float(ss(.42, .66, u)), float(ss(.74, .96, u))
        t = dict(hips=(.03, 0, -.05 * g), spine=(.05 + .07 * g - .08 * c, 0, -.10 * g + .06 * c), chest=(.05 * g, 0, -.14 * g + .10 * c), neck=(.06, 0, -.03 * g), head=(.20 + .10 * g - .22 * c, 0, -.22 * g + .20 * c))
        left = lerp(lerp((.10, -.36, 1.22), (-.115, -.255, 1.200), g), (-.150, -.215, 1.045), d)
        right = lerp((-.20, -.27, 1.05), (-.285, -.135, .900), g)
        arms = [hand(1, lerp(left, (.05, -.235, 1.00), c), lerp(lerp((-.25, -.9, .25), (-.72, -.25, -.62), g), (-.75, -.15, -.5), c), (1, .15, -.4)),
                hand(-1, lerp(right, (-.215, -.175, .955), c), lerp((.55, -.5, -.4), (.15, -.3, -1), g), (-1, .4, -.2))]
        return P.solve(t, (0, 0, -.014), limbs=legs() + arms)

    def draw(a, u):  # 3:21: the left hand reaches across for the hilt at the right hip, pulls, and brings the blade forward
        g, d = float(ss(0, .36, u)), float(ss(.46, .96, u))
        back = 1 - d
        t = dict(hips=(.03 + .07 * d, 0, -.06 * g - .28 * d), spine=(.04 + .06 * d, 0, -.12 * g * back - .10 * d), chest=(.04 + .02 * d, 0, -.14 * g), neck=(0, 0, .10 * d), head=(.03, 0, .12 * g * back + .30 * d))
        left = lerp((.300, -.055, .925), (-.150, -.215, 1.045), g)
        out = lerp((-.150, -.215, 1.045), (-.06, -.33, 1.20), min(1, 2 * d)) if d < .5 else lerp((-.06, -.33, 1.20), (.10, -.30, 1.06), 2 * d - 1)
        arms = [hand(1, out if d > 0 else left, lerp(lerp((.05, -.25, -1), (-.72, -.25, -.62), g), (-.05, -1, .06), d), (1, .3, -.35)),
                hand(-1, lerp(lerp((-.300, -.065, .925), (-.285, -.135, .930), g), (-.16, -.50, 1.40), d), lerp((-.05, -.3, -1), (.1, -.9, .3), d), (-1, .2, -.4))]
        return P.solve(t, (0, .06 * d, -.014 - .076 * d), limbs=legs((LEG + .02 * d, .22 * d, .10), (-LEG - .03 * d, -.26 * d, .08), foot=(.10 * d, 0, 0)) + arms)

    def grapple(a, u):  # both hands on the wrist that brings the blade; he gives way as the effort grows
        k = float(ss(0, 1, u))
        t = dict(hips=(-.04 + .22 * k, 0, 0), spine=(-.06 + .26 * k, 0, 0), chest=(-.04 + .16 * k, 0, 0), neck=(.04, 0, 0), head=(-.10 + .16 * k, 0, .08 * (1 - k)))
        arms = [hand(q, (q * .07, -.46 + .08 * k, 1.10 - .02 * k), (-q * .55, -.7, -.1), (q, .1, -.35)) for q in pair]
        return P.solve(t, (0, .04 + .08 * k, -.06 - .10 * k), limbs=legs((LEG + .05, -.18, .08), (-LEG - .05, .20, .08)) + arms)

    # Judges takes these three from here, and not from the shared models. The arms rest on the body, and nothing hangs in the air
    def ache(a, u):  # 15:18, spent by thirst or hunger: a palm laid on the belly, the other arm lets go, the shoulders fall
        t = breath(2 * a, 1.5)
        t.update(hips=(.05, 0, 0), spine=(.13 + .02 * sin(2 * a), 0, .03 * sin(a)), chest=(.12 - .03 * sin(2 * a), 0, 0), neck=(.08, 0, 0), head=(.20 + .06 * sin(a), 0, .10 * sin(a)))
        arms = [hand(1, (.175, -.195 - .008 * sin(2 * a), 1.055), (-1, -.22, -.16), (1, .42, -.35)), hand(-1, (-.255, -.165 + .01 * sin(a), .90), (.06, -.18, -1), (-.8, .6, -.3))]
        return P.solve(t, (.012 * sin(a), .02, -.045), limbs=legs((LEG + .01, -.05, .08), (-LEG - .01, .05, .08)) + arms)

    def contemplate(a, u):  # he listens or thinks: one hand holds the other wrist before the belt, and the weight goes from foot to foot
        t = breath(a)
        t.update(hips=(0, .02 * sin(a), .04 * sin(a)), chest=(.02 + .012 * sin(2 * a), 0, -.02 * sin(a)), neck=(.06, 0, 0), head=(.09 + .02 * sin(a), .02 * sin(a), .09 * sin(a)))
        arms = [hand(1, (.045 + .006 * sin(a), -.225, .985), (-.78, -.12, -.52), (.9, .5, -.35)), hand(-1, (-.040 + .006 * sin(a), -.262, .960), (.80, -.10, -.50), (-.9, .5, -.35))]
        return P.solve(t, (.020 * sin(a), 0, -.014), limbs=legs() + arms)

    def weep(a, u):  # 2:4, standing: the face goes into both hands and the sobs shake the shoulders
        sob = .5 - .5 * cos(6 * a)
        t = dict(hips=(.08, 0, .03 * sin(a)), spine=(.13 + .035 * sob, 0, .02 * sin(a)), chest=(.12 - .03 * sob, 0, 0), neck=(.12, 0, 0), head=(.20 + .05 * sob, 0, .08 * sin(a)))
        off = (.014 * sin(a), .03, -.045 - .010 * sob)
        arms = []
        for q in pair:
            p, f, up, side = face(t, off, q * .045)
            arms.append(hand(q, p - .095 * up + .035 * q * side + .022 * f, tuple(up * .9 - side * q * .42), tuple(side * q * .8 - up * .9 + f * .2)))
        return P.solve(t, off, limbs=legs((LEG, -.04, .08), (-LEG, .06, .08)) + arms)

    def search(a, u):  # a hand over the eyes against the sun: palm down, the forefinger on the brow, the elbow out
        g = .34 * sin(a)
        t = breath(a)
        t.update(spine=(.05, 0, 0), chest=(.02, 0, .30 * g), neck=(-.02, 0, .25 * g), head=(-.02, 0, .45 * g))
        c, k = cos(g), sin(g)

        def w(x, y):  # turns with the head
            return x * c - y * k, x * k + y * c
        arms = [hand(-1, (*w(-.158, -.170), 1.695), (*w(.93, -.36), .06), (-1, -.30, -.42)) + (aligned((*w(.93, -.36), .06), (*w(.34, .92), .22), (-.012, -.008, -.104), (0, -1, 0)),),
                hand(1, hang[1], (.05, -.25, -1))]
        return P.solve(t, (.012 * sin(a), 0, -.014), limbs=legs((LEG, -.05, .08), (-LEG, .06, .08)) + arms)

    def strain(a, u):  # 15:14: tied wrists. Up to u = .7 the effort grows; then the ropes give way and the arms fly apart
        e, f = float(ss(0, .62, u)), float(ss(.72, .90, u))
        t = dict(hips=(.04 + .10 * e - .14 * f, 0, 0), spine=(.08 + .20 * e - .36 * f, 0, 0), chest=(.05 + .14 * e - .34 * f, 0, 0), neck=(.08 - .10 * e, 0, 0), head=(.16 - .22 * e - .16 * f, 0, 0))
        arms = [hand(q, lerp(lerp((q * .045, -.29, .985), (q * .052, -.33, 1.20), e), (q * .60, -.20, 1.36), f), lerp(lerp((-q * .25, -.7, -.5), (-q * .10, -.9, .25), e), (q * .7, -.5, .55), f),
                     lerp((q, .35, -.4), (q, .30, .10 - .3 * f), e)) for q in pair]
        return P.solve(t, (0, .03 * e, -.02 - .085 * e + .05 * f), limbs=legs((LEG + .10 * e, -.06 * e, .08), (-LEG - .10 * e, .08 * e, .08)) + arms)

    def tie(a, u):  # on one knee, both hands busy with a knot (15:4) or with the threads of a loom (16:14)
        t = dict(hips=(.22, 0, 0), spine=(.28 + .02 * sin(a), 0, .03 * sin(a)), chest=(.16, 0, .04 * sin(a)), neck=(.08, 0, 0), head=(.30, 0, .05 * sin(a)))
        arms = [hand(q, (q * (.075 + .035 * sin(2 * a + q)), -.50 + .03 * cos(2 * a + q), .46 + .045 * sin(2 * a + 1.6 * q)), (-q * .35, -.75, -.4), (q, .25, .05)) for q in pair]
        return P.solve(t, (0, .02, -.40), limbs=legs(down[1], down[-1], pole=(0, -1, -.1), foot=(.25, 0, 0)) + arms)

    def carry(a, u):  # 19:28: a body across both forearms, held against his chest
        t = breath(a)
        t.update(hips=(-.06, 0, .02 * sin(a)), spine=(-.09, 0, 0), chest=(-.03, 0, 0), neck=(.10, 0, 0), head=(.24, 0, .10 + .04 * sin(a)))
        arms = [hand(q, (q * .30, -.50, .95 + .02 * q), (q * .10, -.95, .10), (q, .35, -.6)) for q in pair]
        return P.solve(t, (0, .03, -.03), limbs=legs((LEG + .03, -.05, .08), (-LEG - .03, .06, .08)) + arms)

    def limp(a, u):  # the body in those arms: the head falls back, one arm hangs, the knees fold over his forearm
        t = dict(hips=(-1.50, 0, 0), spine=(.08 + .01 * sin(a), 0, 0), chest=(.04, 0, 0), neck=(-.34, 0, 0), head=(-.42, 0, .30 + .03 * sin(a)))
        arms = [hand(1, (.36, .34, .58 + .01 * sin(a)), (.1, .05, -1), (1, .3, .2)), hand(-1, (-.03, .10, 1.22), (.8, -.5, -.2), (-1, .1, .3))]
        feet = [(q * (LEG - .01), -.66 - .02 * q, .84) for q in pair]
        return P.solve(t, (0, .02, .21), limbs=legs(*feet, pole=(0, -.45, 1), foot=(-.45, 0, 0)) + arms)

    def slump(a, u):  # on the donkey without strength: she lies forward over its neck and her arms hang on both sides
        w = .02 * sin(a)
        t = dict(hips=(.34, 0, w), spine=(.42, 0, w), chest=(.34, 0, 0), neck=(.22, 0, .10), head=(.20, 0, .34 + w))
        arms = [hand(q, (q * .27, -.60 + .01 * sin(a), .80), (0, -.12, -1), (q, .3, .1)) for q in pair]
        return P.solve(t, (0, 0, .14), limbs=legs((.30, -.08, .45), (-.30, -.08, .45), pole=(0, -1, .1)) + arms)

    def shove(a, u):  # both palms against a shoulder: the push, and the arms come back
        k = float(ss(.10, .32, u) * (1 - ss(.55, .95, u)))
        t = dict(hips=(.02 + .20 * k, 0, 0), spine=(.02 + .16 * k, 0, 0), chest=(.10 * k, 0, 0), neck=(-.04, 0, 0), head=(-.04 - .10 * k, 0, 0))
        arms = [hand(q, (q * .15, -.27 - .34 * k, 1.20 + .10 * k), (0, -.25 - .3 * k, .95), (q, .2, -.6)) for q in pair]
        return P.solve(t, (0, -.10 * k, -.02 - .04 * k), limbs=legs((LEG + .03, -.06 - .22 * k, .08), (-LEG - .03, .14, .08)) + arms)

    def stagger(a, u):  # she is pushed, or has no strength left: short crossed steps, the arms looking for something to hold
        t = dict(hips=(.20, .05 * sin(a), .08 * sin(a)), spine=(.20, 0, -.10 * sin(a)), chest=(.12, 0, .08 * sin(a)), neck=(.05, 0, 0), head=(.16, 0, .16 * sin(a)))
        arms = [hand(q, (q * (.30 + .05 * sin(a)), -.36 + .07 * q * sin(a), 1.02 + .08 * q * sin(a)), (q * .25, -.8, .05), (q, .4, -.4)) for q in pair]
        return P.solve(t, (.05 * sin(a), 0, -.07 - .015 * cos(2 * a)), limbs=legs(*gait(a, .18, .07, LEG - .01)) + arms)

    def fallen(a, u):  # 19:27: face down before the door, the hands on the threshold
        t = dict(hips=(1.50, 0, 0), spine=(-.03 + .008 * sin(a), 0, .05), chest=(-.03, 0, 0), neck=(-.06, 0, 0), head=(-.10, 0, .62))
        arms = [hand(1, (.17, -1.06, .11), (0, -1, 0), (1, .1, .4)), hand(-1, (-.24, -.94, .11), (.2, -1, 0), (-1, .1, .4))]
        return P.solve(t, (0, .02, -.76), limbs=legs((LEG + .02, .74, .10), (-LEG - .05, .66, .10), pole=(0, .2, -1), foot=(1.25, 0, 0)) + arms)

    def cling(a, u):  # 14:17, 16:16: she takes him by the arm and pulls, again and again
        pull = .5 - .5 * cos(2 * a)
        t = breath(2 * a)
        t.update(hips=(.10 - .10 * pull, 0, .04 * sin(a)), spine=(.08 - .06 * pull, 0, 0), chest=(.06, 0, .06 * sin(a)), neck=(-.04, 0, 0), head=(-.08 + .05 * pull, 0, .16 * sin(a)))
        arms = [hand(q, (q * .075, -.44 + .09 * pull, 1.10 + .03 * pull + .02 * q), (-q * .30, -.90, .15), (q, .30, -.45)) for q in pair]
        return P.solve(t, (0, .05 * pull, -.02 - .02 * pull), limbs=legs((LEG, -.10, .08), (-LEG, .10, .08)) + arms)

    def whisper(a, u):  # 14:17: a secret, behind the hand
        t = breath(a)
        t.update(hips=(.10, 0, .05), spine=(.12 + .01 * sin(a), 0, .05), chest=(.06, 0, .05), neck=(.02, 0, .05), head=(.02 + .03 * sin(2 * a), .05, .08 * sin(a)))
        arms = [hand(-1, (-.135, -.355 + .006 * sin(a), 1.500), (.30, -.25, .92), (-1, -.05, -.6)), hand(1, (.17, -.36, 1.06), (-.3, -.9, .1), (1, .3, -.4))]
        return P.solve(t, (0, 0, -.02), limbs=legs((LEG, -.08, .08), (-LEG, .06, .08)) + arms)

    def face(t, off, side=0.0):  # where the eyes are, more or less, once the trunk has bent
        p, a, z = np.array([0, off[1] - .01, .97 + off[2]]), 0.0, 0.0
        for k, l in (("hips", .10), ("spine", .20), ("chest", .22), ("neck", .09)):
            r = t.get(k, (0, 0, 0))
            a, z = a + r[0], z + r[2]
            p = p + l * np.array([sin(a) * sin(z), -sin(a) * cos(z), cos(a)])
        r = t.get("head", (0, 0, 0))
        a, z = a + r[0], z + r[2]
        f, u, w = np.array([cos(a) * sin(z), -cos(a) * cos(z), -sin(a)]), np.array([sin(a) * sin(z), -sin(a) * cos(z), cos(a)]), np.array([cos(z), sin(z), 0])
        return p + .075 * u + .135 * f + side * w, f, u, w

    def held(a, u):  # 16:21: on his knees, two men pull his arms apart; he throws his head from side to side
        w, q3 = sin(a), .006 * sin(13 * a)
        t = dict(hips=(.10 + .06 * sin(2 * a), 0, .08 * w), spine=(-.04 + q3, 0, .08 * w), chest=(-.10 + .05 * sin(2 * a), 0, .06 * w), neck=(-.06, 0, 0), head=(-.10 + .10 * sin(2 * a), 0, .40 * sin(2 * a + .6)))
        arms = [hand(q, (q * .56 + .02 * w, -.02 + .03 * sin(2 * a), .98 + .03 * q * w), (q * .9, -.1, .2), (q * .2, .5, -.8)) for q in pair]
        return P.solve(t, (.03 * w, .10, -.42), limbs=legs(*knelt, pole=(0, -1, -.25), foot=(.95, 0, 0)) + arms)

    def writhe(a, u):  # both palms on the eyes; the body folds, twists to one side and to the other, and trembles
        w, g, q3 = sin(a), sin(2 * a + .8), .010 * sin(19 * a)
        t = dict(hips=(.34 + .16 * g, 0, .26 * w + q3), spine=(.18 + .10 * g, 0, .20 * w), chest=(.10 + q3, 0, .14 * w), neck=(.04, 0, 0), head=(.02 - .10 * g, 0, .10 * w + q3))
        off = (.05 * w, .10, -.42 - .03 * g)
        arms = []
        for q in pair:
            p, f, up, side = face(t, off, q * .045)
            arms.append(hand(q, p - .085 * up + .035 * q * side + .015 * f + (.05 * w, 0, 0), tuple(up * .9 - side * q * .42), tuple(side * q * .9 - up * .8 + f * .2)))
        return P.solve(t, off, limbs=legs(*knelt, pole=(0, -1, -.25), foot=(.95, 0, 0)) + arms)

    def mill(a, u):  # 16:21: the same step as Push, with both fists on the bar of the millstone, at the height of the belt
        t = breath(2 * a)
        t.update(hips=(.26, 0, .03 * sin(a)), spine=(.22, 0, 0), chest=(.12, 0, -.03 * sin(a)), neck=(.02, 0, 0), head=(-.02 + .05 * sin(a), 0, .05 * sin(a)))
        arms = [hand(q, (q * .20, -.40, 1.05), (0, -.86, -.36), (q, .35, -.35)) for q in pair]
        return P.solve(t, (.012 * sin(a), .10, -.075 - .012 * cos(2 * a)), limbs=legs(*gait(a, .24, .10)) + arms)

    return [clip(title, frames, fn) for title, frames, fn in (
        ("Weep", 121, weep), ("Gird", 103, gird), ("Draw", 52, draw), ("Carry", 121, carry), ("Limp", 121, limp), ("Slump", 121, slump), ("Shove", 37, shove), ("Stagger", 41, stagger), ("Fallen", 121, fallen),
        ("Held", 91, held), ("Writhe", 101, writhe), ("Mill", 41, mill),
        ("Tie", 61, tie), ("Cling", 91, cling), ("Whisper", 91, whisper),
        ("Ache", 121, ache), ("Contemplate", 121, contemplate), ("Search", 151, search), ("Strain", 61, strain),
        ("Ears", 91, ears),
        ("Push", 33, push), ("Tread", 37, tread), ("Blow", 91, blow), ("Lift", 91, lift), ("Spear", 121, spear), ("Bound", 121, bound),
        ("Haul", 37, haul), ("Signal", 91, signal), ("Ready", 121, ready), ("Spent", 121, spent), ("Brace", 151, brace), ("Lap", 61, lap), ("Stoop", 61, stoop), ("Hammer", 31, hammer), ("Sling", 19, sling),
        ("Dance", 41, dance), ("Ride", 91, ride), ("Bear", 121, bear), ("Halt", 121, halt), ("Lie", 121, lie),
        ("Stocks", 211, stocks), ("Pinned", 61, pinned), ("Scream", 61, scream), ("PinnedFeet", 61, pinned_feet), ("Maimed", 91, maimed), ("Dying", 181, dying),
        ("Chop", 46, chop), ("Parry", 61, parry),
        ("Crouch", 91, crouch), ("Sneak", 37, sneak), ("Climb", 37, climb), ("Thrust", 31, thrust), ("Grapple", 31, grapple), ("Drive", 31, drive),
        ("Cup", 121, cup), ("Sip", 91, sip), ("Thresh", 43, thresh))]
