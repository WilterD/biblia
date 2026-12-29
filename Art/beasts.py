"""Quadrupeds of Uz: one continuous swept body, IK gaits, grazing and eating from the hand.

Section tables run from tail to muzzle: (y, z, half width, height above, depth below).
"""
import math
import zlib

from sculpt import Poser, Sculpt, cos, curve, gauss, make_materials, np, pi, rgb, sin, ss

BEASTS = {
    "Oveja": dict(
        coat="e9dfcb", belly="d9ccb2", dark="2c211b", face="33261f", hoof="17110e", wool=.020,
        body=[(.385, .60, .04, .04, .04), (.36, .60, .13, .11, .12), (.24, .605, .195, .15, .18), (0, .595, .215, .16, .20), (-.18, .60, .20, .17, .19)],
        neck=[(-.31, .66, .150, .14, .15), (-.38, .745, .105, .10, .115), (-.43, .81, .080, .075, .085)],
        head=[(-.385, .845, .035, .035, .035), (-.415, .845, .062, .052, .058), (-.47, .825, .066, .050, .062), (-.54, .785, .050, .038, .046), (-.60, .748, .040, .030, .034), (-.625, .735, .022, .018, .018)],
        legs=dict(x=.115, front=-.215, back=.235, top=.55, knee=.285, r=(.085, .050, .027, .021, .025), hind=1.15),
        tail=[(.37, .62), (.42, .56), (.43, .46)], tail_r=(.035, .040, .020), ear=(.13, -.045, .030), eye=(.058, -.455, .845), stride=.15),
    "Camello": dict(
        coat="b98a55", belly="d6b98d", dark="5a3c22", face="b98a55", hoof="3a2a1d", hump=(.02, .30, .21),
        body=[(.70, 1.42, .05, .05, .05), (.66, 1.41, .19, .15, .20), (.44, 1.42, .28, .24, .31), (.02, 1.44, .325, .28, .38), (-.36, 1.43, .30, .25, .40)],
        neck=[(-.60, 1.36, .20, .19, .25), (-.82, 1.32, .145, .13, .165), (-.99, 1.44, .115, .105, .125), (-1.06, 1.66, .095, .09, .10), (-1.08, 1.86, .085, .08, .09)],
        head=[(-1.02, 1.95, .05, .045, .05), (-1.06, 1.95, .088, .070, .085), (-1.15, 1.945, .092, .065, .090), (-1.27, 1.90, .070, .055, .070), (-1.37, 1.865, .064, .050, .060), (-1.415, 1.85, .036, .028, .032)],
        legs=dict(x=.17, front=-.42, back=.47, top=1.32, knee=.70, r=(.155, .095, .050, .040, .052), hind=1.1, pad=1.5),
        tail=[(.70, 1.46), (.77, 1.25), (.76, 1.02)], tail_r=(.030, .020, .034), ear=(.085, .055, .024), eye=(.084, -1.13, 1.975), stride=.30),
    "Buey": dict(
        coat="6b3a1f", belly="8d5a37", dark="26160e", face="6b3a1f", hoof="17100c", hump=(-.36, .20, .07), dewlap=.12,
        body=[(.74, 1.02, .05, .05, .06), (.71, 1.02, .20, .13, .17), (.50, 1.02, .295, .20, .30), (.05, .99, .335, .21, .35), (-.34, 1.00, .30, .25, .34)],
        neck=[(-.58, 1.04, .215, .21, .27), (-.72, 1.09, .165, .165, .20), (-.82, 1.13, .135, .13, .15)],
        head=[(-.78, 1.195, .07, .05, .07), (-.82, 1.195, .125, .075, .11), (-.90, 1.155, .125, .080, .12), (-1.02, 1.04, .090, .070, .085), (-1.12, .945, .082, .062, .066), (-1.155, .91, .050, .035, .035)],
        legs=dict(x=.185, front=-.42, back=.46, top=.94, knee=.47, r=(.165, .092, .050, .042, .054), hind=1.2),
        tail=[(.73, 1.07), (.80, .82), (.78, .48)], tail_r=(.032, .018, .046), ear=(.17, -.02, .045), eye=(.112, -.93, 1.155), stride=.24,
        horns="ox"),
    "Asna": dict(
        coat="8d8176", belly="d9d1c6", dark="2f2823", face="8d8176", hoof="221c18", mane=.055, sink=-.045, muzzle="d9d1c6", cross=True,
        body=[(.52, .89, .04, .04, .05), (.50, .885, .145, .10, .13), (.33, .88, .205, .15, .20), (0, .86, .225, .155, .225), (-.25, .87, .20, .17, .22)],
        neck=[(-.42, .94, .135, .135, .16), (-.53, 1.06, .098, .10, .12), (-.60, 1.18, .080, .08, .095)],
        head=[(-.555, 1.265, .04, .04, .05), (-.59, 1.265, .078, .062, .088), (-.67, 1.225, .080, .060, .092), (-.79, 1.12, .058, .048, .060), (-.875, 1.045, .052, .042, .046), (-.905, 1.02, .030, .024, .025)],
        legs=dict(x=.125, front=-.30, back=.34, top=.82, knee=.43, r=(.115, .062, .034, .027, .034), hind=1.2),
        tail=[(.51, .92), (.565, .76), (.56, .50)], tail_r=(.022, .014, .030), ear=(.075, .235, .038), eye=(.074, -.665, 1.245), stride=.22),
    "Leon": dict(
        coat="c08a45", belly="e6c691", dark="4a2712", face="c79553", hoof="b07c3d", mane=.0, lion=True,
        body=[(.60, .80, .04, .04, .05), (.58, .80, .14, .10, .13), (.38, .80, .175, .14, .19), (0, .79, .185, .145, .20), (-.32, .80, .19, .17, .23)],
        neck=[(-.48, .87, .16, .15, .18), (-.58, .945, .14, .13, .15), (-.64, .99, .13, .12, .13)],
        head=[(-.60, 1.06, .07, .05, .07), (-.63, 1.06, .125, .085, .11), (-.72, 1.04, .128, .080, .115), (-.81, .99, .085, .052, .078), (-.875, .965, .074, .040, .066), (-.905, .955, .045, .025, .038)],
        legs=dict(x=.135, front=-.36, back=.42, top=.74, knee=.40, r=(.130, .078, .056, .050, .058), hind=1.15, paw=True),
        tail=[(.60, .83), (.76, .62), (.95, .56)], tail_r=(.028, .020, .050), ear=(.075, .075, .042), eye=(.070, -.795, 1.045), stride=.22),
    "Caballo": dict(
        coat="6e3a1d", belly="7d4826", dark="140d0a", face="6e3a1d", hoof="1a1410", mane=.24, sink=-.045, socks=True,
        body=[(.70, 1.20, .05, .05, .06), (.68, 1.19, .19, .14, .18), (.46, 1.18, .295, .23, .30), (.02, 1.14, .275, .19, .29), (-.34, 1.16, .273, .24, .34)],
        neck=[(-.54, 1.26, .175, .20, .23), (-.70, 1.44, .125, .15, .17), (-.80, 1.62, .095, .11, .125)],
        head=[(-.745, 1.725, .05, .05, .06), (-.79, 1.725, .092, .070, .110), (-.88, 1.675, .092, .066, .112), (-1.04, 1.53, .062, .052, .066), (-1.14, 1.44, .056, .046, .050), (-1.17, 1.41, .032, .026, .026)],
        legs=dict(x=.155, front=-.40, back=.45, top=1.10, knee=.57, r=(.155, .080, .042, .033, .046), hind=1.25),
        tail=[(.70, 1.25), (.86, 1.00), (.90, .39)], tail_r=(.040, .087, .029), ear=(.045, .125, .030), eye=(.088, -.885, 1.715), stride=.30),
    "Behemot": dict(
        coat="5d504a", belly="8f766a", dark="2c2523", face="5d504a", hoof="2c2523", tusks=True,
        body=[(1.10, 1.18, .08, .08, .10), (1.05, 1.17, .36, .26, .34), (.70, 1.18, .56, .42, .56), (0, 1.14, .64, .46, .62), (-.60, 1.14, .57, .44, .56)],
        neck=[(-.92, 1.18, .46, .38, .46), (-1.14, 1.20, .38, .31, .37), (-1.24, 1.20, .33, .27, .32)],
        head=[(-1.14, 1.26, .20, .15, .20), (-1.22, 1.25, .30, .21, .29), (-1.42, 1.19, .27, .18, .27), (-1.62, 1.09, .245, .15, .23), (-1.84, 1.04, .32, .16, .24), (-1.95, 1.02, .22, .10, .16)],
        legs=dict(x=.36, front=-.66, back=.72, top=1.00, knee=.56, r=(.29, .215, .165, .150, .175), hind=1.08, pad=1.12),
        tail=[(1.06, 1.28), (1.45, 1.22), (1.85, .86)], tail_r=(.18, .125, .035), ear=(.10, .085, .045), eye=(.235, -1.40, 1.345), stride=.26),
    "Ibice": dict(
        coat="96653a", belly="dcc49c", dark="33211a", face="96653a", hoof="1b1310", beard=.13,
        body=[(.42, .82, .04, .04, .04), (.40, .815, .12, .09, .11), (.26, .81, .165, .125, .16), (0, .79, .175, .125, .175), (-.20, .80, .16, .14, .18)],
        neck=[(-.33, .87, .110, .11, .13), (-.42, .98, .078, .08, .095), (-.47, 1.08, .064, .066, .075)],
        head=[(-.44, 1.155, .035, .035, .04), (-.465, 1.155, .060, .048, .060), (-.525, 1.13, .060, .046, .062), (-.61, 1.065, .043, .034, .042), (-.68, 1.015, .035, .028, .031), (-.70, 1.00, .020, .016, .016)],
        legs=dict(x=.105, front=-.23, back=.27, top=.76, knee=.40, r=(.090, .050, .027, .021, .026), hind=1.25),
        tail=[(.41, .86), (.47, .88), (.51, .84)], tail_r=(.022, .026, .010), ear=(.125, .030, .027), eye=(.058, -.51, 1.155), stride=.18, horns="ibex"),
}


# Keep the jaw pivot and the paw contact plane common to all three rigs.
BEASTS["Leona"] = dict(BEASTS["Leon"], lion=False, coat="c99556", face="d5a561",
    belly="f4d6ac", ear=(.058,.066,.043),
    neck=[(-.48,.87,.146,.14,.16),(-.58,.945,.13,.12,.14),(-.64,.99,.12,.11,.13)])
BEASTS["Cachorro"] = dict(BEASTS["Leona"], coat="d7a567", face="dfb374",
    head=[(y,z,w*1.15,h*1.35,d*1.08) for y,z,w,h,d in BEASTS["Leon"]["head"]],
    eye=(.083,-.795,1.055), ear=(.055,.084,.054),
    legs=dict(BEASTS["Leon"]["legs"], r=(.139,.092,.068,.063,.066)),
    body=[(y*.96,z,w*1.08,h,d*1.12) for y,z,w,h,d in BEASTS["Leon"]["body"]])

# Judges 15:4. Modelled at twice its size, so that the paws, eyes and nose of the big cats fit it: the page draws it at half
BEASTS["Zorra"] = dict(
    coat="b8561f", belly="efe2cc", dark="1d1512", face="bf6126", hoof="1d1512", fox=True,
    body=[(.50, .74, .03, .03, .04), (.47, .74, .105, .085, .10), (.30, .74, .128, .11, .125), (0, .73, .125, .105, .135), (-.27, .74, .135, .125, .175)],
    neck=[(-.40, .80, .112, .115, .15), (-.49, .875, .098, .10, .115), (-.545, .935, .095, .09, .095)],
    head=[(-.50, 1.00, .05, .04, .05), (-.53, 1.00, .108, .076, .092), (-.60, .985, .114, .070, .092), (-.68, .945, .066, .044, .056), (-.79, .905, .034, .027, .030), (-.85, .890, .020, .017, .018)],
    legs=dict(x=.092, front=-.31, back=.36, top=.70, knee=.38, r=(.084, .050, .033, .028, .036), hind=1.18, paw=True),
    tail=[(.50, .77), (.82, .70), (1.20, .62)], tail_r=(.040, .105, .050), ear=(.045, .165, .058), eye=(.064, -.655, .988), stride=.20)


def specs(c):
    L, h, n = c["legs"], c["head"], c["neck"]
    bz = c["body"][3][1]
    poll, muzzle = h[1], h[-1]
    base = n[0]
    out = [
        ("root", None, (0, 0, 0), (0, 0, .15), False, 0.0),
        ("hips", "root", (0, L["back"] * .85, bz), (0, 0, bz), False, 0.0),
        ("chest", "hips", (0, 0, bz), (0, L["front"], bz + .02), True, 0.0),
        ("neck", "chest", (0, base[0] * .92, base[1]), (0, poll[0], poll[1] - .02), False, 0.0),
        ("head", "neck", (0, poll[0], poll[1] - .02), (0, muzzle[0], muzzle[1]), True, 0.0),
        ("tail", "hips", (0, *c["tail"][0]), (0, *c["tail"][1]), False, 0.0),
        ("tail_tip", "tail", (0, *c["tail"][1]), (0, *c["tail"][2]), True, 0.0),
    ]
    for s, tag in ((1, "L"), (-1, "R")):
        e = ear_root(c, s)
        out.append((f"ear.{tag}", "head", tuple(e), tuple(e + ear_dir(c, s)), False, 0.0))
        for limb, bend in (("front", -.018), ("back", .065)):
            y, x = L[limb], s * L["x"]
            k = L["top"]
            out += [
                (f"{limb}_thigh.{tag}", "chest" if limb == "front" else "hips", (x, y, k * .97), (x, y + bend * k, L["knee"]), False, 0.0),
                (f"{limb}_shin.{tag}", f"{limb}_thigh.{tag}", (x, y + bend * k, L["knee"]), (x, y, .095 * max(1, k * .8)), True, 0.0),
                (f"{limb}_hoof.{tag}", f"{limb}_shin.{tag}", (x, y, .095 * max(1, k * .8)), (x, y - .06, .02), True, 0.0),
            ]
    return out


def ear_root(c, s):
    p = c["head"][1]
    return np.array([s * p[2] * .80, p[0] + .012, p[1] + p[3] * .62])


def ear_dir(c, s):
    out, up, _ = c["ear"]
    return np.array([s * out, .02, up])


def sculpt_beast(name, arm):
    c = BEASTS[name]
    ph = np.random.RandomState(zlib.crc32(name.encode()) % 2**31).uniform(0, 6, 6)
    s = Sculpt(name)
    cub = name == "Cachorro"
    if name in ("Leona", "Cachorro"):
        name = "Leon"
    HIDE, HOOF = ("Pelaje", .86 if name != "Behemot" else .48, 0, 0), ("Pezuña", .5, 0, 0)
    coat, belly, dark, face, hoof = (rgb(c[k]) for k in ("coat", "belly", "dark", "face", "hoof"))
    wool = c.get("wool", 0)
    segs = 32 if wool else 28
    an = np.arange(segs) * 2 * pi / segs
    up = np.sin(an)

    def sweep(table, rows, tint, weights, bump=None, caps=(True, True)):
        """Cross-sections stand perpendicular to the path; the profile gets a slightly keeled belly."""
        tb = np.array(table, float)
        q = np.linspace(0, len(tb) - 1, rows)
        sec = np.stack([curve(np.arange(len(tb)), tb[:, i], q) for i in range(5)], 1)
        tan = np.gradient(sec[:, :2], axis=0)
        tan /= np.linalg.norm(tan, axis=1)[:, None]
        rings, tones = [], []
        for j, (y, z, rx, ru, rd) in enumerate(sec):
            t = tan[j]
            nrm = np.array([t[1], -t[0]])
            if nrm[1] < 0 or abs(nrm[1]) < 1e-3 and nrm[0] < 0:
                nrm = -nrm
            r = np.where(up > 0, ru, rd) * np.sign(up) * np.abs(up) ** .92
            x = rx * np.sign(np.cos(an)) * np.abs(np.cos(an)) ** .90 * (1 - .10 * np.maximum(0, -up))
            k = 1 + (bump(j / (rows - 1), y, z) if bump is not None else 0)
            rings.append(np.stack([x * k, y + nrm[0] * r * k, z + nrm[1] * r * k], 1))
            tones.append(tint(j / (rows - 1), y, z))
        s.loft(HIDE, np.stack(rings), np.stack(tones), [weights(q[j], sec[j]) for j in range(rows)], True, caps)
        return sec

    n_body = len(c["body"])
    hump = c.get("hump")

    def body_tint(v, y, z):
        under = ss(-.35, -.85, up)[:, None]
        tone = coat * (1 - under) + belly * under
        tone = tone * (1 - .16 * ss(-.2, .9, up)[:, None] * (0 if wool else 1))
        if cub:
            spots = np.cos(11*an + 2*np.sin(y*14)) * np.sin(y*39 + 2*np.sin(5*an))
            tone *= (1 - .37 * ss(.48, .92, spots))[:, None]
        if c.get("cross"):  # dorsal stripe and shoulder cross of the wild ass
            stripe = np.maximum(gauss(np.cos(an), 0, .10) * (up > 0), .9 * gauss(y, c["legs"]["front"] * .9, .022) * (up > .1))[:, None]
            tone = tone * (1 - stripe) + dark * stripe
        if wool:
            w = np.sin(an * 7 + y * 60 + ph[0]) * np.sin(an * 5 - y * 74 + z * 30)
            tone = tone * (.80 + .20 * w)[:, None]
        elif name == "Behemot":
            tone = tone * (.86 + .14 * np.sin(y * 34 + np.sin(an * 5) * 1.4))[:, None]
        return tone

    def body_bump(v, y, z):
        k = np.zeros(segs)
        if wool:
            k += wool * 3.6 * np.sin(an * 7 + y * 60 + ph[0]) * np.sin(an * 5 - y * 74 + z * 30) + .02 * np.sin(an * 13 + y * 120)
        else:
            k += .012 * np.sin(an * 3 + y * 9 + ph[1])
        if name == "Behemot":
            k += .014 * np.sin(y * 34 + np.sin(an * 5) * 1.4) * (y < -.35)
        if hump:
            k += hump[2] / .30 * gauss(y, hump[0], hump[1] * .5) * ss(.35, 1, up) * 1.05
        if c.get("dewlap"):
            k += c["dewlap"] / .22 * gauss(y, -.60, .13) * ss(-.72, -1, up)
        return k

    joined = c["body"] + c["neck"]
    n_all = len(joined)

    def body_w(q, sec):
        y = sec[0]
        if q <= n_body - 1:
            f = float(ss(c["legs"]["back"] * .55, c["legs"]["front"] * .45, y))
            return {"hips": 1 - f, "chest": f}
        k = (q - (n_body - 1)) / (n_all - n_body)
        nk = float(ss(.02, .62, k))
        hd = .35 * float(ss(.8, 1, k))
        return {"chest": 1 - nk, "neck": nk * (1 - hd), "head": nk * hd}
    sweep(joined, 34 if not wool else 44, body_tint, body_w, body_bump)

    muzzle = rgb(c["muzzle"]) if "muzzle" in c else dark if name in ("Caballo", "Ibice") else face * .75

    def head_tint(v, y, z):
        m = float(ss(.66, .86, v))
        tone = np.broadcast_to(face * (1 - m) + muzzle * m, (segs, 3)).copy()
        if name == "Leon":
            pale = float(ss(.52, .72, v)) * ss(.55, -.1, up)[:, None]
            tone = tone * (1 - pale) + belly * pale
            nose = float(ss(.93, .97, v)) * ss(.1, .5, up)[:, None]
            tone = tone * (1 - nose) + dark * nose
        if name == "Zorra":  # white cheeks, chin and throat; black nose
            pale = float(ss(.24, .42, v)) * ss(.22, -.18, up)[:, None]
            tone = face * np.ones((segs, 1)) * (1 - pale) + belly * pale
            nose = float(ss(.90, .95, v))
            tone = tone * (1 - nose) + dark * nose
        if name == "Caballo":
            blaze = gauss(np.cos(an), 0, .15 + .18 * gauss(v,.38,.1)) * (up > 0) * float(ss(.22,.32,v)*ss(.91,.84,v))
            tone += (rgb("f6e4cc") - tone) * blaze[:,None]
        mouth = gauss(up, -.42, .07) * float(ss(.62, .74, v))
        nostril = float(gauss(v, .925, .018)) * gauss(np.abs(np.cos(an)), .62, .13) * (up > .1)
        return tone * (1 - .75 * np.maximum(mouth, nostril))[:, None]
    sweep(c["head"], 20, head_tint, lambda q, sec: {"head": 1.0}, lambda v, y, z: -.05 * gauss(v, .55, .12) * np.abs(np.cos(an)))

    ex, ey, ez = c["eye"]
    er = {"Behemot": .036, "Camello": .024, "Buey": .024, "Caballo": .023, "Leon": .017, "Zorra": .0165}.get(name, .0155)
    hw = {"head": 1.0}
    if cub:
        er = .022
    if name == "Leon":
        s.ball(HIDE, (0,-.907,.973), (.043,.019,.022), rgb("321b17"), hw, 12, 6)
        s.ball(HIDE, (0,-.855,.905), (.061,.052,.024), belly, hw, 10, 6)
    for sd, tag in ((-1, "R"), (1, "L")):
        if name == "Leon":
            s.ball(HIDE, (sd*.041,-.876,.944), (.044,.04,.034), belly, hw, 10, 6)
            for i in range(3):
                line = np.array([[sd*.068,-.903,.949-i*.008],[sd*.118,-.923,.955-i*.012],[sd*.163,-.92,.952-i*.018]])
                s.tube(HIDE,line,np.array([.002,.0014,.0004]),rgb("f4deb2"),hw,4)
        if name == "Caballo":
            s.ball(HIDE,(sd*.044,-1.147,1.451),(.014,.021,.014),rgb("140c09"),hw,10,6)
            s.ball(HIDE,(sd*.064,-.87,1.616),(.045,.075,.069),face*.88,hw,12,8)
            for i in range(5):
                x = sd*(.006+.008*i)
                path = np.array([[x,-.805,1.786],[x,-.86,1.774],[x+.014,-.925+.009*i,1.70+.012*i]])
                s.tube(("Crin",.8,0,0),path,np.array([.013,.011,.001]),dark*(1+i*.11),hw,6)
        o = np.array([sd * (ex - er * .32), ey, ez])
        s.ball(HIDE, o + np.array([-sd * er * .15, .002, er * .28]), (er * 1.05, er * 1.5, er * 1.02), face * .7, {"head": 1.0}, 12, 8)
        s.ball(("Ojo", .1, 0, 0), o, (er, er * 1.12, er), rgb("d9971f") if name in ("Leon", "Zorra") else rgb("140c08"), {"head": 1.0}, 12, 8)
        if name in ("Leon", "Zorra"):
            s.ball(("Ojo", .1, 0, 0), o + np.array([sd * er * .62, -er * .5, 0]), (er * .5, er * .5, er * .5), rgb("090605"), {"head": 1.0}, 8, 6)
        s.ball(("Brillo", .2, 0, 1.0), o + np.array([sd * er * .82, -er * .45, er * .5]), (er * .13,) * 3, rgb("fff8ea"), {"head": 1.0}, 6, 4)
        # leaf-shaped ear with a dark cup
        root_, d = ear_root(c, sd), ear_dir(c, sd)
        q = np.linspace(0, 1, 9)
        path = root_ + np.outer(q, d) + np.outer(.012 * np.sin(q * pi), [0, 0, 1])
        w = c["ear"][2] * np.sin(np.clip(q * .86 + .14, 0, 1) * pi) ** .75 + .002
        tone = np.broadcast_to(face, (9, 3))
        ew = {f"ear.{tag}": .9, "head": .1}
        if name == "Zorra":
            tone = np.where((q > .45)[:, None], dark, tone)
        s.tube(HIDE, path, w, tone, ew, 10, side=(0, 1, .2) if abs(d[2]) < abs(d[0]) else (1, .5, 0), flat=.30)
        s.tube(HIDE, path[1:-1] + np.array([0, -.35 * c["ear"][2], -.002]), w[1:-1] * .62, dark, ew, 8, side=(0, 1, .2) if abs(d[2]) < abs(d[0]) else (1, .5, 0), flat=.12)

        if c.get("horns") == "ox":
            q = np.linspace(0, 1, 14)
            path = np.stack([sd * (.075 + .235 * np.sin(q * 1.9)), -.805 - .10 * q ** 2, 1.255 + .03 * np.sin(q * 3) + .22 * q ** 2.2], 1)
            tone = rgb("e6dcc3")[None] * (1 - ss(.65, 1, q))[:, None] + rgb("2a211a")[None] * ss(.65, 1, q)[:, None]
            s.tube(("Cuerno", .42, 0, 0), path, .040 * (1 - q) ** .6 + .002, tone, {"head": 1.0}, 12)
        elif c.get("horns") == "ibex":
            q = np.linspace(0, 1, 46)
            ang = q * 2.5
            path = np.stack([sd * (.032 + .10 * q), -.475 + .30 * (1 - np.cos(ang)), 1.185 + .34 * np.sin(ang)], 1)
            ridge = .5 + .5 * np.cos(q * 2 * pi * 13)
            s.tube(("Cuerno", .55, 0, 0), path, (.034 * (1 - q) ** .55 + .002) * (1 + .24 * ridge), (rgb("6b5644")[None] * (.55 + .45 * ridge)[:, None]), {"head": 1.0}, 10)
        if c.get("tusks"):
            q = np.linspace(0, 1, 9)
            path = np.stack([np.full(9, sd * .20) + sd * .03 * q, -1.86 - .07 * np.sin(q * 2), .86 + .20 * q], 1)
            s.tube(("Marfil", .35, 0, 0), path, .034 * (1 - q) ** .5 + .003, rgb("e8dcbc"), {"head": 1.0}, 10)

    # ---- legs -------------------------------------------------------------
    L = c["legs"]
    r = L["r"]
    for sd, tag in ((-1, "R"), (1, "L")):
        for limb, bend in (("front", -.018), ("back", .065)):
            hind = limb == "back"
            y, x, top, kz = L[limb], sd * L["x"], L["top"], L["knee"]
            ky = y + bend * top
            az = .095 * max(1, top * .8)
            f = L["hind"] if hind else 1
            pts = [(x * .42, y + (.02 if hind else 0), top * 1.10, r[0] * .72 * f), (x * .92, y - (.02 if hind else 0), top * .92, r[0] * f), (x, y + (-.03 if hind else .012) * top, kz + (top - kz) * .48, r[1] * 1.25 * f),
                   (x, ky, kz + .012, r[2] * 1.42 if not hind else r[2] * 1.32), (x, ky + (y - ky) * .4, kz - (kz - az) * .38, r[2]), (x, y + .008, az + (kz - az) * .20, r[3]), (x, y, az, r[3] * 1.28), (x, y - .012, az * .55, r[4])]
            tb = np.array(pts)
            q = np.linspace(0, len(pts) - 1, 24)
            path = np.stack([curve(np.arange(len(pts)), tb[:, i], q) for i in range(3)], 1)
            rad = curve(np.arange(len(pts)), tb[:, 3], q)
            low = ss(kz * .95, kz * .55, path[:, 2])[:, None]
            tone = coat * (1 - low) + (dark if name in ("Oveja", "Buey", "Asna", "Caballo", "Ibice", "Zorra") else coat * .85) * low
            if c.get("socks") and (hind or sd > 0):
                sock = ss(az * 2.6, az * 2.2, path[:, 2])[:, None]
                tone = tone * (1 - sock) + rgb("d8cdbd") * sock
            if name == "Asna":
                tone = coat * (1 - .55 * low)
            par = "hips" if hind else "chest"

            def legw(p, limb=limb, tag=tag, kz=kz, top=top, par=par, az=az):
                b_ = float(ss(top * .86, top * 1.06, p[2]))
                k = float(ss(kz + .07 * top, kz - .07 * top, p[2]))
                h = float(ss(az * 1.05, az * .6, p[2]))
                return {par: b_, f"{limb}_thigh.{tag}": (1 - b_) * (1 - k), f"{limb}_shin.{tag}": k * (1 - h), f"{limb}_hoof.{tag}": h}
            s.tube(HIDE, path, rad, tone, legw, 14, side=(1, 0, 0), flat=np.interp(q, [0, 2, 3, 7], [1.45 if hind else 1.2, 1.25, 1.08, 1.0]))
            hw = {f"{limb}_hoof.{tag}": 1.0}
            if L.get("paw"):
                k, coat_ = (.60, dark) if name == "Zorra" else (1, coat)
                s.ball(HIDE, (x, y - .035 * k, .038 * k), (.062 * k, .085 * k, .040 * k), coat_, hw, 14, 8)
                for i in range(4):
                    s.ball(HIDE, (x + (i - 1.5) * .028 * k, y - (.105 - .006 * abs(i - 1.5)) * k, .028 * k), (.0175 * k, .026 * k, .026 * k), coat_ * .96, hw, 8, 6)
            else:
                pad = L.get("pad", 1)
                g = np.arange(16) * 2 * pi / 16
                rr = r[4] * 1.14 * pad
                hoofs = np.stack([np.stack([x + rr * m * np.cos(g), y - .014 - fwd + rr * m * 1.16 * np.sin(g), np.full(16, zz)], 1)
                                  for m, fwd, zz in ((.96, .0, az * .62), (1.06, .010, az * .36), (1.20 if pad < 1.2 and name != "Behemot" else 1.08, .024, .004), (1.05, .024, 0))])
                s.loft(HOOF, hoofs, hoof, hw, True, (True, True), flip=True)

    # ---- tail, mane, beard ------------------------------------------------
    tp = np.array([(0, *p) for p in c["tail"]], float)
    q = np.linspace(0, 1, 16)
    path = np.stack([curve([0, .5, 1], tp[:, i], q) for i in range(3)], 1)
    rad = curve([0, .5, 1], c["tail_r"], q)
    tone = np.broadcast_to(coat, (16, 3)).copy()
    if name in ("Buey", "Asna", "Leon", "Camello"):
        rad = np.where(q > .72, rad * np.sin(np.clip((q - .72) / .28, 0, 1) * pi * .92 + .25), np.interp(q, [0, .72], [c["tail_r"][0], c["tail_r"][1]]))
        tone[q > .70] = dark
    if name == "Caballo":
        tone[:] = dark
    if name == "Zorra":  # a brush: thin at the root, full in the middle, with a white tip
        rad = curve([0, .12, .45, .75, .93, 1], [.034, .050, .108, .104, .050, .008], q)
        tone[q > .55] = coat * .72
        tone[q > .74] = rgb("f4ead8")
    s.tube(HIDE, path, np.maximum(rad, .003), tone, lambda p: tail_w(p, c), 12, side=(1, 0, 0),
           wobble=(lambda v, a: .16 * np.sin(a * 6 + v * 6)) if name in ("Caballo", "Buey", "Asna", "Leon", "Oveja", "Zorra") else None)

    if c.get("mane"):
        tb = np.array(c["body"][-1:] + c["neck"] + [c["head"][1], c["head"][2]], float)
        n = 34
        q = np.linspace(.55, len(tb) - 1.35, n)
        sec = np.stack([curve(np.arange(len(tb)), tb[:, i], q) for i in range(5)], 1)
        tan = np.gradient(sec[:, :2], axis=0)
        tan /= np.linalg.norm(tan, axis=1)[:, None]
        nr = np.stack([tan[:, 1], -tan[:, 0]], 1)
        nr *= np.where(nr[:, 1:] < 0, -1, 1) if name == "Asna" else np.where((nr[:, 0:1] < 0) & (np.abs(nr[:, 1:]) < .5), -1, 1)
        nr = np.where(nr[:, :1] < 0, -nr, nr) if name == "Caballo" else nr
        length = c["mane"] * (.75 + .25 * np.sin(np.arange(n) * 2.4)) * np.sin(np.linspace(.35, 2.8, n)) ** .5
        rows, tones = [], []
        falls = name == "Caballo"
        for v in np.linspace(0, 1, 6):
            crest = sec[:, :2] + nr * (sec[:, 3:4] * .94 + (length[:, None] * v if not falls else .035 * np.sin(v * pi * .9)[..., None]))
            x = (sec[:, 2] * .92 * np.sin(v * 1.25) + .012) if falls else np.full(n, .012 * (1 - v))
            z = crest[:, 1] - (length * v ** 1.2 if falls else 0)
            rows.append(np.stack([x, crest[:, 0], z], 1))
            tones.append(dark * (.8 + .5 * (np.sin(np.arange(n) * 2.4)[:, None] * .5 + .5)))
        grid = np.stack(rows)
        base_q = [min(1, max(0, (qq - .6) / 2.2)) for qq in q]
        wmap = [{"chest": 1 - float(ss(.0, .5, k)), "neck": float(ss(.0, .5, k)) * (1 - float(ss(.8, 1, k))), "head": float(ss(.8, 1, k))} for k in base_q] * 6
        s.loft(("Crin", .8, 0, 0), grid, np.stack(tones), _flat(wmap), False)
        s.loft(("Crin", .8, 0, 0), grid * np.array([-1, 1, 1]), np.stack(tones), _flat(wmap), False)
    if c.get("lion"):
        o = np.array([0, -.665, 1.03])
        ax = np.array([0, -.80, .28]) / np.linalg.norm([0, -.80, .28])
        side, upv = np.array([1, 0, 0]), np.cross(ax, [1, 0, 0]) * -1
        upv = upv if upv[2] > 0 else -upv
        a = np.arange(60) * 2 * pi / 60
        for layer, (r0, r1, back, fwd, tint) in enumerate(((.115, .215, .10, .020, "8a5526"), (.14, .285, .20, -.03, "5e3417"), (.13, .315, .36, -.10, "3d2010"))):
            rows, tones = [], []
            for v in np.linspace(0, 1, 7):
                lock = .5 + .5 * np.sin(a * 15 + layer * 1.3 + .8 * np.sin(a * 4))
                rr = r0 + (r1 - r0) * np.sin(v * pi * .56) * (1 + .16 * (lock - .5) * v)
                rr = rr * (1 + .22 * np.maximum(0, -np.sin(a)) * v)
                dep = fwd - back * v ** 1.3 * (1 + .25 * lock * v)
                rows.append(o + np.outer(np.cos(a) * rr * .92, side) + np.outer(np.sin(a) * rr, upv) + np.outer(dep, ax))
                tones.append(rgb(tint) * (.60 + .55 * lock)[:, None])
            s.loft(("Crin", .85, 0, 0), np.stack(rows), np.stack(tones), {"head": .55, "neck": .40, "chest": .05} if layer < 2 else {"neck": .8, "chest": .2}, True)
    if c.get("beard"):
        q = np.linspace(0, 1, 9)
        p = np.array([0, -.60, 1.03])
        s.tube(("Crin", .85, 0, 0), p + np.stack([0 * q, .035 * q, -c["beard"] * q], 1), .020 * (1 - q) ** .6 + .001, dark, {"head": 1.0}, 8)
    if wool:
        s.ball(HIDE, (0, -.395, .885), (.062, .062, .040), coat * .95, {"head": 1.0}, 14, 8)
    return s.build(arm, make_materials())


def _flat(rows):
    """Marks an already per-vertex weight list for Sculpt.loft."""
    return PerVertex(rows)


class PerVertex:
    def __init__(self, maps):
        self.maps, self.i = maps, -1

    def __call__(self, p):
        self.i += 1
        return self.maps[self.i % len(self.maps)]


def tail_w(p, c):
    a, b = c["tail"][0], c["tail"][1]
    d = (np.array(b) - a)
    v = float(np.dot(p[1:] - np.array(a), d) / np.dot(d, d))
    tip = float(ss(.75, 1.25, v))
    base = float(ss(.12, -.05, v))
    return {"hips": base, "tail": (1 - base) * (1 - tip), "tail_tip": tip}


# ===========================================================================
def beast_clips(arm, name, write):
    c = BEASTS[name]
    P = Poser(arm)
    L = c["legs"]
    neck0, poll, muzzle = P.head["neck"], P.head["head"], P.tail["head"]

    def reach(height, pitch):
        """Neck and head pitch that place the muzzle at a height with the face tilted `pitch` below level."""
        rest = math.atan2(-(muzzle.z - poll.z), -(muzzle.y - poll.y))
        best = None
        for th in np.linspace(-.7, 2.5, 321):
            v = poll - neck0
            y, z = v.y * cos(th) - v.z * sin(th), v.y * sin(th) + v.z * cos(th)
            size = (muzzle - poll).length
            mz = neck0.z + z - size * sin(pitch)
            err = abs(mz - height) + .02 * abs(th)
            if best is None or err < best[0]:
                best = (err, float(th))
        return best[1], pitch - rest - best[1]

    low = reach(max(.05, .05 * L["top"]), 1.25) if name not in ("Leon","Leona","Cachorro") else reach(.62, .45)
    offer = reach({"Oveja": .74, "Ibice": .80}.get(name, .86), .55)

    def mix(a, b_, t):
        return a[0] + (b_[0] - a[0]) * t, a[1] + (b_[1] - a[1]) * t

    def feet(offsets=None):
        out = []
        for limb in ("front", "back"):
            for sd, tag in ((1, "L"), (-1, "R")):
                rest = P.tail[f"{limb}_shin.{tag}"]
                dy, dz, pit = (offsets or {}).get((limb, tag), (0, 0, 0))
                out.append((f"{limb}_thigh.{tag}", f"{limb}_shin.{tag}", f"{limb}_hoof.{tag}", (rest.x, rest.y + dy, rest.z + dz),
                            (0, -1 if limb == "front" else 1, 0), None, (pit, 0, 0)))
        return out

    big = name == "Behemot"
    swish = .16 if big else .30

    def living(a, neck, head, look=0.0):
        t = {
            "hips": (.004 * sin(2 * a), 0, 0), "chest": (.008 * sin(2 * a), 0, 0),
            "neck": (neck, 0, look), "head": (head, 0, look * .8),
            "tail": (.05 * sin(2 * a), swish * .5 * sin(3 * a) * (0 if not big else 1), swish * sin(3 * a)),
            "tail_tip": (0, 0, swish * 1.3 * sin(3 * a - .9)),
        }
        flick = max(0, sin(a * 2 + 1)) ** 12
        t["ear.L"] = (.10 * sin(a), .10 * sin(2 * a) - .45 * flick, .20 * sin(a + .4))
        t["ear.R"] = (.10 * sin(a + .5), -.10 * sin(2 * a + 1) + .45 * max(0, sin(a * 3 + 2)) ** 14, -.20 * sin(a - .3))
        return t

    def graze(a, u):
        lift = float(ss(.60, .72, u) * (1 - ss(.86, .99, u)))
        n, h = mix(low, (.25 * low[0], .15 * low[1]), lift)
        chew = sin(14 * a) * .020 + .035 * sin(5 * a) * (1 - lift)
        t = living(a, n + .03 * sin(3 * a) * (1 - lift), h + chew, .10 * sin(2 * a) + .18 * lift)
        paw = {}
        if name == "Caballo":  # Job 39:21, the horse paws the valley floor
            for k in (.15, .27, .39):
                g = float(gauss(u, k, .030))
                paw[("front", "R")] = tuple(x + y for x, y in zip(paw.get(("front", "R"), (0, 0, 0)), (-.16 * g, .15 * g, .5 * g)))
        return P.solve(t, (0, 0, -.006 * L["top"]), limbs=feet(paw))

    def idle(a, u):
        t = living(a, .03 * sin(a), .05 * sin(a + 1) + .014 * sin(12 * a), .22 * sin(a) + .08 * sin(2 * a))
        return P.solve(t, (.010 * sin(a) * L["top"], 0, 0), limbs=feet())

    def nuzzle(a, u):
        t = living(a, offer[0] + .035 * sin(2 * a), offer[1] + .05 * sin(8 * a) * (.6 + .4 * sin(a)), .05 * sin(3 * a))
        return P.solve(t, (0, -.03 * L["top"], -.008), limbs=feet())

    S = c["stride"]

    def walk(a, u):
        off = {}
        for key, ph in ((("back", "L"), 0), (("front", "L"), .25), (("back", "R"), .5), (("front", "R"), .75)):
            k = (u + ph + .185) % 1  # the seam falls between footfalls
            if k < .62:
                off[key] = (S * (-1 + 2 * k / .62), 0, 0)
            else:
                w = (k - .62) / .38
                e = float(ss(0, 1, w))
                off[key] = (S * (1 - 2 * e), .30 * S * sin(pi * w) ** 1.1 + .02, .75 * sin(pi * w) * (1 - w * .6))
        t = living(a, .05 * sin(2 * a) + .06, .02 * sin(2 * a + 1), 0)
        t["hips"] = (.012 * sin(2 * a), .022 * sin(a), .030 * sin(a))
        t["chest"] = (-.012 * sin(2 * a), -.018 * sin(a), -.045 * sin(a))
        t["tail"] = (.05, 0, .16 * sin(a))
        t["ear.L"], t["ear.R"] = (.10 * sin(a), 0, .12 * sin(a)), (.10 * sin(a + .5), 0, -.12 * sin(a))
        return P.solve(t, (.010 * sin(a) * L["top"], 0, (c.get("sink", -.018) + .010 * cos(2 * a)) * L["top"]), limbs=feet(off))

    def clip(title, frames, fn):
        return write(arm, title, 1, frames, lambda f, f0, f1: fn(2 * pi * (f - f0) / (f1 - f0), (f - f0) / (f1 - f0)))
    def roar(a,u):
        effort=(.5-.5*cos(a))**2
        t=living(a,-.31*effort,-.23*effort+.027*sin(7*a),.06*sin(a))
        for tag,side in (("L",1),("R",-1)):
            t["ear."+tag]=(.05*sin(a),-.18*effort,side*(.16+.21*effort))
        t["chest"]=(-.08*effort,0,0)
        return P.solve(t,(0,0,-.018*effort),limbs=feet())
    extra=[clip("Roar",61,roar)] if name in ("Leon","Leona","Cachorro") else []
    if name == "Zorra":
        def gallop(a, u):  # both hind feet push, the body flies, the fore feet land; the brush goes out behind, level with the back
            off = {}
            for key, ph in ((("back", "L"), 0), (("back", "R"), .08), (("front", "L"), .50), (("front", "R"), .58)):
                k = (u + ph) % 1
                w = 2 * pi * k
                off[key] = (.34 * cos(w), max(0, -sin(w)) * .20, .8 * max(0, -sin(w)))
            t = living(a, .28 + .10 * sin(a), -.22 - .06 * sin(a), 0)
            t["hips"], t["chest"] = (.16 * sin(a), 0, 0), (-.22 * sin(a), 0, 0)
            t["tail"], t["tail_tip"] = (.16 + .07 * sin(a + .6), 0, .10 * sin(a)), (.10 * sin(a - .5), 0, .10 * sin(a - .8))
            t["ear.L"], t["ear.R"] = (.35, 0, 0), (.35, 0, 0)
            return P.solve(t, (0, 0, -.03 + .045 * sin(a + .8)), limbs=feet(off))
        extra.append(clip("Run", 17, gallop))
    if name == "Leon":
        def collapse(a, u):
            # Front knees yield first. Keep each paw on the ground until the roll.
            sag = float(ss(.02, .56, u))
            curl = float(ss(.44, .99, u))
            t = living(0, .35*sag, .16*sag, .08*curl)
            t["chest"] = (.13*sag*(1-curl), 0, 0)
            offsets = {}
            for tag, delay in (("L", 0), ("R", .13)):
                bend = float(ss(.1+delay, .78+delay, u))
                offsets["front",tag] = (-.21*bend,.055*curl,.55*bend)
                offsets["back",tag] = (.10*bend,.09*curl,-.24*bend)
            return P.solve(t, (0,0,-.29*sag), limbs=feet(offsets))
        extra.append(clip("Collapse",61,collapse))
    return extra + [clip("Graze", 211, graze), clip("Idle", 181, idle), clip("Nuzzle", 121, nuzzle), clip("Walk", 37 if not big else 55, walk)]
