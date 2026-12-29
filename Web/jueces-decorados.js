// Judges: places. Every place is built from the same small kit and merged into one mesh.
// A piece marked solid also leaves its footprint, which actors, player and camera all respect.
import * as T from "three";
import { FORTALEZA } from "./jueces-sigilo.js";
const { PI, sin, cos, max, min, hypot, abs } = Math;
const V = (...p) => new T.Vector3(...p);
const UP = V(0, 1, 0);
const GEO = {
  box: new T.BoxGeometry(),
  ball: new T.IcosahedronGeometry(1, 1),
  rock: new T.DodecahedronGeometry(1),
  drum: new T.CylinderGeometry(1, 1, 1, 14),
  cone: new T.ConeGeometry(1, 1, 9),
  ring: new T.TorusGeometry(1, 0.08, 6, 26),
};
for (const k in GEO) if (GEO[k].index) GEO[k] = GEO[k].toNonIndexed();
// The images carved in Art/dioses.py. The page brings them; without a page (the rules) only their footprint counts
export const registrar = (n, geo) => {
  GEO[n] = geo.index ? geo.toNonIndexed() : geo;
  // the same carving in one matter: cast silver, bare wood
  (GEO[n + "_liso"] = GEO[n].clone()).deleteAttribute("color");
};
const paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, flatShading: true });
export const noise = (i) => {
  const s = sin(i * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

// The hills in front of a city (9:25-43): height of the ground at x, z. A valley is left open in the middle, and a wide one comes behind it
const CERROS = [[-13.5, 29, 11, 13, 7.4], [13, 30, 10.5, 13, 6.6], [0, 47, 17, 15, 9]];
export const cerro = (x, z) => {
  let y = 0;
  for (const [a, b, rx, rz, h] of CERROS) {
    // spurs and gullies around the slope, and a rounded top
    const g = Math.atan2(z - b, x - a), u = min(1, max(0, 1.18 * (1 - hypot((x - a) / rx, (z - b) / rz) * (1 + 0.13 * sin(g * 3 + a) + 0.07 * sin(g * 7 + b)))));
    y = max(y, h * u * u * (3 - 2 * u) * (1 + 0.06 * sin(x * 0.9 + z * 0.5) * (1 - u)));
  }
  return y;
};

// The stair of the tower: from beside the door, round the back, to the trapdoor
export const ESCALERA = [0.5, 4.95];

export class Kit {
  constructor(solids = null) {
    this.parts = [];
    this.solids = solids || [];
    this.fires = [];
    this.groups = {};
    this.level = 0;
    this.n = 0;
  }
  rand() {
    return noise(++this.n);
  }
  put(geo, color, x, y, z, w = 1, h = w, d = w, r = null) {
    if (!GEO[geo]) return this;
    const m = new T.Matrix4();
    const q = r?.isQuaternion ? r : new T.Quaternion().setFromEuler(new T.Euler(r?.[0] || 0, r?.[1] || 0, r?.[2] || 0, "YXZ"));
    this.parts.push([GEO[geo], m.compose(V(x, y + this.level, z), q, V(w, h, d)), color]);
    return this;
  }
  box(c, x, y, z, w, h, d, r) {
    return this.put("box", c, x, y + h / 2, z, w, h, d, r);
  }
  ball(c, x, y, z, w, h, d, r) {
    return this.put("ball", c, x, y, z, w, h, d, r);
  }
  drum(c, x, y, z, r, h, r2 = r) {
    return this.put("drum", c, x, y + h / 2, z, r, h, r2);
  }
  rod(c, a, b, r = 0.03) {
    const u = V(...a), d = V(...b).sub(u);
    return this.put("drum", c, ...u.clone().addScaledVector(d, 0.5).toArray(), r, d.length(), r, new T.Quaternion().setFromUnitVectors(UP, d.normalize()));
  }
  // Footprints: a disc, or a rectangle turned by ry. `tall` is what blocks the view of the camera.
  disc(x, z, r, tall = 1) {
    this.solids.push({ x, z, r, tall: tall + this.level });
    return this;
  }
  rect(x, z, w, d, ry = 0, tall = 2.4) {
    this.solids.push({ x, z, w: w / 2, d: d / 2, ry, c: cos(ry), s: sin(ry), tall: tall + this.level });
    return this;
  }
  group(name, x = 0, y = 0, z = 0) {
    const k = new Kit(this.solids);
    k.at = [x, y, z];
    k.n = this.n + 50;
    return (this.groups[name] = k);
  }
  mesh() {
    let count = 0;
    for (const [g] of this.parts) count += g.attributes.position.count;
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const c = new T.Color(), nm = new T.Matrix3();
    let i = 0, piece = 0;
    for (const [g, m, color] of this.parts) {
      nm.getNormalMatrix(m);
      const e = m.elements, f = nm.elements;
      const a = g.attributes.position, b = g.attributes.normal, propio = g.attributes.color;
      c.setHex(color).multiplyScalar(0.93 + 0.14 * noise(++piece));
      for (let j = 0; j < a.count; j++, i += 3) {
        // written out by hand: a place has a hundred thousand of these
        const x = a.array[j * 3], y = a.array[j * 3 + 1], z = a.array[j * 3 + 2], u = b.array[j * 3], v = b.array[j * 3 + 1], w = b.array[j * 3 + 2];
        pos[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
        pos[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        pos[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const nx = f[0] * u + f[3] * v + f[6] * w, ny = f[1] * u + f[4] * v + f[7] * w, nz = f[2] * u + f[5] * v + f[8] * w, l = hypot(nx, ny, nz) || 1;
        nor[i] = nx / l;
        nor[i + 1] = ny / l;
        nor[i + 2] = nz / l;
        col[i] = c.r * (propio ? propio.getX(j) : 1);
        col[i + 1] = c.g * (propio ? propio.getY(j) : 1);
        col[i + 2] = c.b * (propio ? propio.getZ(j) : 1);
      }
    }
    const geo = new T.BufferGeometry();
    for (const [k, v] of [["position", pos], ["normal", nor], ["color", col]]) geo.setAttribute(k, new T.BufferAttribute(v, 3));
    const out = new T.Mesh(geo, paint);
    out.castShadow = out.receiveShadow = true;
    if (this.at) out.position.set(...this.at);
    return out;
  }

  // ---- architecture and nature ------------------------------------------------------------------
  wall(x, z, w, d, h, c = 0xb98c60, ry = 0) {
    this.box(c, x, 0, z, w, h, d, [0, ry, 0]).box(0x9a6b45, x, h, z, w + 0.1, 0.12, d + 0.1, [0, ry, 0]);
    return this.rect(x, z, w, d, ry, h);
  }
  // Four walls with a doorway of 1.1 m that looks along ry
  house(x, z, w = 3.4, d = 3, h = 2.5, ry = 0, c = 0xbd8e61) {
    const at = (lx, lz) => [x + lx * cos(ry) + lz * sin(ry), z - lx * sin(ry) + lz * cos(ry)];
    const b = (col, lx, y, lz, bw, bh, bd) => {
      const [gx, gz] = at(lx, lz);
      return this.box(col, gx, y, gz, bw, bh, bd, [0, ry, 0]);
    };
    b(c, 0, 0, 0, w, h, d);
    b(0x94643f, 0, h, 0, w + 0.24, 0.16, d + 0.24);
    b(c, 0, h + 0.16, 0, w + 0.05, 0.3, d + 0.05);
    b(0x3a2a2a, 0, 0, d / 2 + 0.005, 0.86, 1.86, 0.03);
    b(0x6b4630, 0, 1.86, d / 2 + 0.03, 1.15, 0.13, 0.12);
    for (const s of [-1, 1]) {
      b(0x6b4630, s * 0.49, 0, d / 2 + 0.03, 0.1, 1.86, 0.1);
      b(0x3a2a2a, s * w * 0.34, 1.35, d / 2 + 0.01, 0.34, 0.42, 0.03);
    }
    for (let i = 0; i < 6; i++) b(0x6b4630, (i - 2.5) * (w / 6.4), h - 0.22, d / 2 + 0.1, 0.09, 0.09, 0.34);
    return this.rect(x, z, w + 0.1, d + 0.1, ry, h);
  }
  tent(x, z, ry = 0, c = 0x7c4a38, s = 1, solid = true) {
    const at = (lx, y, lz) => [x + (lx * cos(ry) + lz * sin(ry)) * s, y * s, z + (-lx * sin(ry) + lz * cos(ry)) * s];
    const slope = Math.atan2(0.85, 1.55);
    for (const q of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const [gx, gy, gz] = at(q * 0.76, 1.62, -1.35 + i * 0.9);
        this.put("box", i % 2 ? c : 0xd8bd92, gx, gy, gz, 1.8 * s, 0.045 * s, 0.9 * s, new T.Quaternion().setFromAxisAngle(UP, ry).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), -q * slope)));
        const [wx, wy, wz] = at(q * 1.5, 0.6, -1.35 + i * 0.9);
        this.put("box", i % 2 ? 0xd8bd92 : c, wx, wy, wz, 0.05 * s, 1.2 * s, 0.9 * s, [0, ry, 0]);
      }
    const [bx, by, bz] = at(0, 0.85, -1.78);
    this.put("box", c, bx, by, bz, 3 * s, 1.7 * s, 0.05, [0, ry, 0]);
    for (const lz of [-1.7, 1.75]) this.rod(0x5a3c27, at(0, 0, lz), at(0, 2.15, lz), 0.045 * s);
    for (const q of [-1, 1]) for (const lz of [-1.7, 1.75]) this.rod(0xb99a6b, at(q * 1.5, 1.2, lz), at(q * 2.2, 0, lz * 1.2), 0.012);
    return solid ? this.rect(x, z, 3.2 * s, 3.6 * s, ry, 1.9 * s) : this;
  }
  tree(x, z, h = 3, kind = "olivo") {
    if (kind === "palma") {
      for (let i = 0; i < 9; i++) this.drum(i % 2 ? 0x7d5a3a : 0x6d4c30, x + 0.05 * sin(i), (i * h) / 9, z, 0.17 - i * 0.006, h / 9);
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, r = 0.55 + 0.35 * (i % 3);
        for (let j = 0; j < 3; j++)
          this.put("ball", j % 2 ? 0x5d7236 : 0x6f8440, x + cos(a) * r * (0.6 + j * 0.62), h + 0.32 - 0.2 * j * j + 0.12 * (i % 2), z + sin(a) * r * (0.6 + j * 0.62), 0.42, 0.05, 0.13, [0, -a, -0.25 - 0.35 * j]);
      }
      for (let i = 0; i < 7; i++) this.ball(0x9a5a2a, x + 0.24 * cos(i), h - 0.12, z + 0.24 * sin(i), 0.09, 0.12, 0.09);
      return this.disc(x, z, 0.24, h);
    }
    if (kind === "cipres") {
      this.drum(0x5a3f2a, x, 0, z, 0.09, 0.5);
      this.put("cone", 0x40582f, x, h / 2 + 0.3, z, h * 0.16, h, h * 0.16);
      return this.disc(x, z, 0.25, h);
    }
    const big = kind === "encina", r = big ? 0.3 : 0.15, n = big ? 26 : 12;
    this.rod(0x5e4430, [x, 0, z], [x + 0.1 * h * 0.3, h * 0.5, z], r);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26;
      this.rod(0x5e4430, [x + 0.03 * h, h * 0.47, z], [x + cos(a) * h * 0.3, h * 0.82, z + sin(a) * h * 0.3], r * 0.5);
      if (big) this.rod(0x5e4430, [x, 0.4, z], [x + cos(a) * 0.75, 0, z + sin(a) * 0.75], 0.1);
    }
    const tones = kind === "higuera" ? [0x55752f, 0x64853a] : big ? [0x48602c, 0x5a7336] : [0x77835a, 0x66744a];
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, q = Math.sqrt((i + 0.5) / n) * h * 0.42;
      this.ball(tones[i % 2], x + q * cos(a), h * 0.88 + h * 0.13 * this.rand(), z + q * sin(a), h * 0.17, h * 0.11, h * 0.16, [0, a, 0]);
    }
    return this.disc(x, z, r + 0.12, h);
  }
  rock(x, z, s = 0.5, c = 0x8d7059, solid = s > 0.35) {
    this.put("rock", c, x, s * 0.42, z, s, s * (0.7 + 0.4 * this.rand()), s * 0.9, [0, this.rand() * 6, 0]);
    return solid ? this.disc(x, z, s * 0.92, s) : this;
  }
  hearth(x, z, s = 1) {
    for (let i = 0; i < 8; i++) this.put("rock", 0x6b5a50, x + 0.36 * s * cos(i * 0.785), 0.07, z + 0.36 * s * sin(i * 0.785), 0.12 * s);
    for (let i = 0; i < 4; i++) this.rod(0x3a2720, [x - 0.25 * s * cos(i), 0.05, z - 0.25 * s * sin(i)], [x + 0.25 * s * cos(i), 0.14, z + 0.25 * s * sin(i)], 0.04 * s);
    this.fires.push([x, 0.14, z, s]);
    return this.disc(x, z, 0.46 * s, 0.4);
  }
  torch(x, z, y = 1.9) {
    this.rod(0x4a3324, [x, 0, z], [x, y, z], 0.035);
    this.fires.push([x, y + 0.02, z, 0.42]);
    return this.disc(x, z, 0.1, 0);
  }
  lamp(x, y, z) {
    this.ball(0xa55d34, x, y + 0.04, z, 0.1, 0.045, 0.075);
    this.fires.push([x + 0.07, y + 0.07, z, 0.16]);
    return this;
  }
  jar(x, z, s = 1, c = 0xa8623a) {
    this.ball(c, x, 0.24 * s, z, 0.17 * s, 0.24 * s, 0.17 * s).drum(c, x, 0.42 * s, z, 0.075 * s, 0.13 * s).put("ring", 0x8a4b2b, x, 0.55 * s, z, 0.085 * s, 0.085 * s, 0.2 * s, [PI / 2, 0, 0]);
    return s > 0.8 ? this.disc(x, z, 0.18 * s, 0.4) : this;
  }
  altar(x, z, s = 1, c = 0x93806d) {
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4; i++) for (const q of [-1, 1]) this.box(c, x + (i - 1.5) * 0.4 * s, r * 0.27 * s, z + q * 0.26 * s, 0.39 * s, 0.26 * s, 0.5 * s);
    return this.rect(x, z, 1.7 * s, 1.1 * s, 0, 0.9 * s);
  }
  throne(x, z, y = 0, c = 0x7a2f2a) {
    this.level += y;
    this.box(0x6b4630, x, 0, z - 0.05, 0.95, 0.42, 0.75).box(c, x, 0.42, z, 0.8, 0.07, 0.66).box(0x6b4630, x, 0.4, z - 0.42, 0.95, 1.15, 0.12);
    for (const s of [-1, 1]) this.box(0x8a5d3b, x + s * 0.46, 0.4, z, 0.1, 0.3, 0.66).ball(0xd9a441, x + s * 0.46, 1.6, z - 0.42, 0.08, 0.08, 0.08);
    this.level -= y;
    return this;
  }
  column(x, z, r = 0.22, h = 3, c = 0xc9b08a) {
    this.box(0x9d8565, x, 0, z, r * 2.7, 0.16, r * 2.7).drum(c, x, 0.16, z, r, h - 0.4).drum(0x9d5a35, x, h - 0.36, z, r * 1.18, 0.14).box(0x9d8565, x, h - 0.22, z, r * 2.8, 0.22, r * 2.8);
    return this.disc(x, z, r * 1.35, h);
  }
  table(x, z, w = 1.8, d = 0.8, h = 0.42) {
    this.box(0x7c5438, x, h - 0.06, z, w, 0.07, d);
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.box(0x5e3d28, x + a * (w / 2 - 0.1), 0, z + b * (d / 2 - 0.1), 0.08, h - 0.06, 0.08);
    return this.rect(x, z, w, d, 0, h);
  }
  food(x, z, y = 0.44, n = 5) {
    for (let i = 0; i < n; i++) {
      const px = x + (i - (n - 1) / 2) * 0.3, pz = z + 0.12 * (i % 2 ? 1 : -1);
      if (i % 3 === 2) this.drum(0xa8623a, px, y, pz, 0.08, 0.05).ball(0x6a2450, px, y + 0.06, pz, 0.07, 0.04, 0.07);
      else if (i % 3) this.drum(0xc99556, px, y, pz, 0.11, 0.045);
      else this.ball(0x9c5532, px, y + 0.1, pz, 0.06, 0.1, 0.06);
    }
    return this;
  }
  rug(x, z, w, d, c = 0x8a3029, ry = 0) {
    this.box(c, x, 0.004, z, w, 0.014, d, [0, ry, 0]);
    for (const s of [-1, 1]) this.box(0xe0bb72, x + s * (w / 2 - 0.12) * cos(ry), 0.008, z - s * (w / 2 - 0.12) * sin(ry), 0.05, 0.014, d * 0.96, [0, ry, 0]);
    return this;
  }
  chariot(x, z, ry = 0) {
    const at = (a, y, b) => [x + a * cos(ry) + b * sin(ry), y, z - a * sin(ry) + b * cos(ry)];
    for (const s of [-1, 1]) {
      this.put("ring", 0x3c3a40, ...at(s * 0.62, 0.48, 0), 0.46, 0.46, 0.55, [0, ry + PI / 2, 0]);
      for (let i = 0; i < 3; i++) this.rod(0x54433a, at(s * 0.62, 0.48 + 0.44 * cos(i * 1.05), 0.44 * sin(i * 1.05)), at(s * 0.62, 0.48 - 0.44 * cos(i * 1.05), -0.44 * sin(i * 1.05)), 0.022);
      this.put("box", 0x7d3327, ...at(s * 0.45, 0.86, 0), 0.05, 0.62, 0.8, [0, ry, 0]);
    }
    this.put("box", 0x6b4630, ...at(0, 0.54, 0), 0.92, 0.07, 0.85, [0, ry, 0]).put("box", 0x7d3327, ...at(0, 0.9, 0.42), 0.92, 0.7, 0.05, [0, ry, 0]).put("box", 0x8d8f98, ...at(0, 1.24, 0.42), 0.98, 0.06, 0.08, [0, ry, 0]);
    this.rod(0x6b4630, at(0, 0.5, 0.4), at(0, 0.85, 2.1), 0.035).rod(0x6b4630, at(-0.6, 0.87, 2.05), at(0.6, 0.87, 2.05), 0.03);
    return this.disc(x, z, 0.72, 1);
  }
  sheaf(x, z, s = 1) {
    for (let i = 0; i < 9; i++) this.rod(i % 2 ? 0xd9ae4c : 0xc79a3c, [x + 0.05 * cos(i * 2.4) * s, 0, z + 0.05 * sin(i * 2.4) * s], [x + 0.17 * cos(i * 2.4) * s, 0.78 * s, z + 0.17 * sin(i * 2.4) * s], 0.028 * s);
    return this.put("ring", 0x8a6230, x, 0.38 * s, z, 0.11 * s, 0.11 * s, 0.4 * s, [PI / 2, 0, 0]);
  }
  vine(x, z, l = 4, ry = 0) {
    const at = (a, y, b = 0) => [x + a * cos(ry) + b * sin(ry), y, z - a * sin(ry) + b * cos(ry)];
    for (let a = -l / 2; a <= l / 2; a += 1) {
      this.rod(0x5b3f2b, at(a, 0), at(a + 0.05, 1.12), 0.035);
      for (let j = 0; j < 5; j++) this.ball(j % 2 ? 0x587535 : 0x6d8a3e, ...at(a + 0.45 * noise(a * 7 + j) - 0.1, 0.72 + 0.12 * j, 0.16 * sin(j * 2.4 + a)), 0.24, 0.14, 0.17);
      this.ball(0x4f1f49, ...at(a + 0.25, 0.62, 0.13), 0.06, 0.1, 0.06);
    }
    this.rod(0x7a5a3c, at(-l / 2, 1.05), at(l / 2, 1.05), 0.018);
    return this.rect(x, z, l + 0.3, 0.42, ry, 0.9);
  }
  // One of the gods of 10:6, h metres tall
  dios(n, x, z, h = 1.5, ry = 0) {
    return this.put("dios_" + n, 0xffffff, x, 0, z, h, h, h, [0, ry, 0]).rect(x, z, 0.36 * h, (n === "siria" ? 0.6 : 0.36) * h, ry, 0.95 * h);
  }
  idol(x, z, s = 1) {
    this.box(0x6f6258, x, 0, z, 0.8 * s, 0.5 * s, 0.7 * s).drum(0x9a7b3f, x, 0.5 * s, z, 0.2 * s, 0.85 * s).ball(0xb08c45, x, 1.52 * s, z, 0.17 * s, 0.2 * s, 0.17 * s).box(0xb08c45, x, 1.08 * s, z, 0.62 * s, 0.16 * s, 0.2 * s);
    for (const q of [-1, 1]) this.rod(0xb08c45, [x + q * 0.12 * s, 1.62 * s, z], [x + q * 0.26 * s, 1.86 * s, z], 0.03 * s);
    return this.rect(x, z, 0.85 * s, 0.75 * s, 0, 1.6 * s);
  }
  asherah(x, z, h = 2.3) {
    this.drum(0x6d4a2f, x, 0, z, 0.13, h);
    for (let i = 0; i < 4; i++) this.put("ring", 0xa9824c, x, 0.5 + i * 0.45, z, 0.15, 0.15, 0.6, [PI / 2, 0, 0]);
    this.ball(0x8a5d3b, x, h + 0.12, z, 0.17, 0.2, 0.15);
    return this.disc(x, z, 0.2, h);
  }
  // City wall with towers and an open gate of 2.4 m in the middle, seen from +z
  cityWall(z, w = 15, h = 3.7, c = 0xb28a62, gate = true) {
    const half = gate ? 1.35 : 0, side = w / 2 - half;
    for (const s of [-1, 1]) {
      const x = s * (half + side / 2);
      this.box(c, x, 0, z, side, h, 0.9).rect(x, z, side, 0.9, 0, h);
      for (let i = 0; i < side / 0.72; i++) this.box(c, s * (half + 0.36 + i * 0.72), h, z + 0.28, 0.42, 0.42, 0.3);
      if (gate) this.box(0xa67e57, s * (half + 0.72), 0, z + 0.25, 1.5, h + 1, 1.6).rect(s * (half + 0.72), z + 0.25, 1.5, 1.6, 0, h + 1);
      for (let i = 0; gate && i < 3; i++) this.box(c, s * (half + 0.25 + i * 0.48), h + 1, z + 0.9, 0.3, 0.36, 0.3);
    }
    if (gate) this.box(0x8f6a49, 0, 2.95, z, 2.8, h - 2.95 + 0.35, 1);
    return this;
  }
  gateLeaves(name, z, open = 0) {
    for (const s of [-1, 1]) {
      const g = this.group(name + (s < 0 ? "L" : "R"), s * 1.32, 0, z + 0.5);
      for (let i = 0; i < 4; i++) g.box(i % 2 ? 0x6b4630 : 0x7a5338, -s * (0.16 + i * 0.32), 0.03, 0, 0.31, 2.85, 0.1);
      for (const y of [0.5, 1.45, 2.4]) g.box(0x44383a, -s * 0.64, y, 0.07, 1.26, 0.1, 0.04);
      g.turn = s * open;
    }
    return this;
  }
}

// ---- places ------------------------------------------------------------------------------------
const back = (k, n, z0, dz, r = 1) => {
  for (let i = 0; i < n; i++) k.rock((k.rand() - 0.5) * 30, z0 - k.rand() * dz, r * (0.3 + k.rand()), 0x8d7059);
};
const street = (k, c = 0xbd8e61) => {
  k.house(-6.2, -3.4, 3.4, 3.2, 2.5, PI / 2 - 0.12, c).house(-3.9, -7.0, 3.6, 3, 2.7, 0.18, 0xb08259).house(0.4, -8.2, 3.8, 3, 2.45, 0, c).house(4.7, -7.0, 3.6, 3, 2.75, -0.2, 0xc49a6c).house(6.4, -2.9, 3.4, 3.2, 2.5, -PI / 2 + 0.12, 0xb08259);
  k.jar(-4.0, -4.6).jar(-3.6, -4.9, 0.85).jar(4.2, -4.8, 1.05);
};
// Room open towards the camera: floor, back wall, two sides and beams
const room = (k, w, d, h = 3, c = 0xc2a27c, floor = 0xa88a68) => {
  k.box(floor, 0, -0.05, 0, w, 0.056, d);
  k.wall(0, -d / 2, w + 0.4, 0.3, h, c);
  for (const s of [-1, 1]) k.wall((s * w) / 2, 0, 0.3, d, h, c);
  for (let i = 0; i < 6; i++) k.box(0x5e3d28, 0, h + 0.12, -d / 2 + 0.3 + (i * d) / 9, w + 0.6, 0.16, 0.16);
};
export const LUGARES = {
  // The palace, the town and the quarries of 3:26. Every block comes from the level, so what is seen is what can be climbed.
  fortaleza(k) {
    k.llano = true;
    const { bloques, caras, escondites, meta } = FORTALEZA;
    for (const o of bloques) {
      const { x, z, y, c, tipo } = o, w = o.x1 - o.x0, d = o.z1 - o.z0;
      k.rect(x, z, w, d, 0, y);
      if (tipo === "pilar") { k.box(0x9d8565, x, 0, z, 0.72, 0.18, 0.72).drum(c, x, 0.18, z, 0.25, y - 0.5).drum(0x9d5a35, x, y - 0.42, z, 0.3, 0.14).box(0x9d8565, x, y - 0.28, z, 0.72, 0.28, 0.72); continue; }
      if (tipo === "estela") { k.box(0x7f7068, x, 0, z, 0.7, 0.3, 0.7).box(0x9a8a78, x, 0.3, z, 0.5, y - 0.6, 0.34).ball(0x9a8a78, x, y - 0.3, z, 0.25, 0.28, 0.17); for (const q of [-1, 1]) k.ball(0x4a3f38, x + q * 0.09, y - 0.35, z + 0.15, 0.04, 0.03, 0.03); continue; }
      if (tipo === "podio") { k.level = meta.y; k.box(0x9d8565, x, 0, z, 1.3, 0.12, 1.3).box(0xb39a78, x, 0.12, z, 0.92, 0.14, 0.92).drum(c, x, 0.26, z, 0.3, 0.6).box(0x9d5a35, x, 0.84, z, 0.7, 0.07, 0.7).box(0xd8c09a, x, 0.91, z, 0.82, 0.14, 0.82); k.level = 0; continue; }
      if (tipo === "pozo") { k.drum(0x8f7f70, x, 0, z, 1, y).drum(0x25333d, x, y - 0.04, z, 0.76, 0.05); for (const q of [-1, 1]) k.rod(0x6b4630, [x + q * 0.9, y, z], [x + q * 0.9, y + 1.2, z], 0.05); k.rod(0x6b4630, [x - 1, y + 1.2, z], [x + 1, y + 1.2, z], 0.05); continue; }
      k.box(c, x, 0, z, w, y - 0.1, d).box(tipo === "caja" ? 0x8f6844 : tipo === "cantera" || tipo === "monte" ? 0xa3917d : 0xc9a077, x, y - 0.1, z, w + 0.06, 0.1, d + 0.06);
      if (tipo === "caja") for (const s of [-1, 1]) k.box(0x5e3d28, x + s * w * 0.32, 0, z, 0.09, y - 0.1, d + 0.05).box(0x5e3d28, x, 0, z + s * d * 0.32, w + 0.05, y - 0.1, 0.09);
      if (tipo === "casa") {
        k.box(0x3a2a2a, x, 0, o.z1 + 0.005, 0.95, 1.9, 0.03).box(0x6b4630, x, 1.9, o.z1 + 0.04, 1.25, 0.14, 0.12);
        for (const s of [-1, 1]) k.box(0x3a2a2a, x + s * w * 0.32, 1.45, o.z1 + 0.01, 0.4, 0.45, 0.03).box(0x3a2a2a, x + s * w * 0.32, 1.45, o.z0 - 0.01, 0.4, 0.45, 0.03);
        for (let i = 0; i < w / 0.7; i++) for (const s of [-1, 1]) k.box(0x6b4630, o.x0 + 0.35 + i * 0.7, y - 0.36, s > 0 ? o.z1 + 0.12 : o.z0 - 0.12, 0.1, 0.1, 0.26);
      }
      if (tipo === "porton") for (let i = 0; i < 7; i++) k.box(i % 2 ? 0x6b4630 : 0x5e3d28, o.x0 + 0.2 + i * 0.4, 0, o.z1 + 0.05, 0.38, y - 0.9, 0.1).box(0x44383a, x, 0.6 + (i % 3) * 1, o.z1 + 0.12, w - 0.1, 0.1, 0.05);
      if (tipo === "muralla") {
        // battlements on both edges, open where the wall can be climbed; courses of stone on the faces
        for (let a = o.x0 + 0.4; a < o.x1; a += 0.95) for (const s of [-1, 1]) if (!caras.some((q) => q.nz === s && abs(q.y - y) < 0.1 && abs(q.plano - (s > 0 ? o.z1 : o.z0)) < 0.1 && a > q.a - 0.5 && a < q.b + 0.5)) k.box(c, a, y, s > 0 ? o.z1 - 0.06 : o.z0 + 0.06, 0.5, 0.42, 0.18);
        for (let i = 0; i < w * 1.1; i++) for (const s of [-1, 1]) k.box(i % 2 ? 0xa67b52 : 0xc79c70, o.x0 + 0.5 + k.rand() * (w - 1), 0.2 + k.rand() * (y - 0.9), s > 0 ? o.z1 : o.z0, 0.7, 0.3, 0.05);
      }
      if (tipo === "palacio" || tipo === "camara") for (let a = o.x0 + 1.2; a < o.x1 - 0.6; a += 2.1) k.box(0x9d5a35, a, y - 0.75, o.z0 - 0.02, 0.9, 0.22, 0.06).box(0x3a2a2a, a, y - 2.1, o.z0 - 0.01, 0.42, 0.95, 0.04);
      if (tipo === "camara") k.box(0x4a3226, 0, 4.2, o.z0 - 0.05, 1.2, 2.1, 0.1).box(0x6b4630, 0, 6.3, o.z0 - 0.07, 1.6, 0.18, 0.16);
      if (tipo === "cantera") for (let i = 1; i < y / 0.55; i++) k.box(0x7a6a5a, x, i * 0.55, z, w + 0.03, 0.04, d + 0.03);
      if (tipo === "monte" || tipo === "risco") {
        const n = (tipo === "risco" ? 1.1 : 0.9) * max(w, d);
        for (let i = 0; i < n; i++) {
          const s = k.rand() > 0.5 ? 1 : -1, r = (tipo === "risco" ? 0.8 : 0.28) + 0.4 * k.rand();
          if (tipo === "risco") w > d ? k.put("rock", 0x7d6856, o.x0 + k.rand() * w, k.rand() * y, z, r * 1.6, r * 1.8, r) : k.put("rock", 0x7d6856, x, k.rand() * y, o.z0 + k.rand() * d, r, r * 1.8, r * 1.6);
          else k.put("rock", 0x86705c, s > 0 ? o.x1 : o.x0, y * 0.55 * k.rand(), o.z0 + k.rand() * d, r, r, r);
        }
      }
    }
    // stones that stick out and ivy: here it can be climbed
    for (const { nx, nz, plano, a, b, y } of caras) {
      const base = nx ? k.n : 0, fila = Math.round(y / 0.42);
      for (let i = 0; i < fila; i++) for (let u = a + 0.25 + 0.25 * (i % 2); u < b; u += 0.55) {
        const at = nx ? [plano + nx * 0.07, u] : [u, plano + nz * 0.07];
        k.box(0xe2c79c, at[0], 0.25 + i * 0.42, at[1], nx ? 0.18 : 0.3, 0.13, nx ? 0.3 : 0.18);
      }
      for (let i = 0; i < 26; i++) {
        const u = noise(i + base) > 0.5 ? a - 0.1 + 0.3 * noise(i * 3) : b + 0.1 - 0.3 * noise(i * 3), q = [nx ? plano + nx * 0.08 : u, 0.1 + (i / 26) * y, nx ? u : plano + nz * 0.08];
        k.ball(i % 2 ? 0x587535 : 0x6d8a3e, ...q, nx ? 0.08 : 0.2, 0.16, nx ? 0.2 : 0.08);
      }
    }
    for (const { x, z, tipo, r } of escondites) {
      if (tipo === "paja") {
        k.put("cone", 0xc79a3c, x, 0.62, z, r * 1.15, 1.25, r * 1.15).ball(0xd9ae4c, x, 0.3, z, r, 0.55, r);
        for (let i = 0; i < 44; i++) { const g = i * 2.4, h = noise(i) * 0.95, q = r * (1.12 - 0.8 * h); k.rod(i % 2 ? 0xe2bd60 : 0xb98a34, [x + q * cos(g), h, z + q * sin(g)], [x + q * 1.1 * cos(g + 0.5), max(0.02, h - 0.25), z + q * 1.1 * sin(g + 0.5)], 0.014); }
      } else for (let i = 0; i < 20; i++) k.ball(i % 2 ? 0x66803a : 0x7d8246, x + 0.75 * cos(i * 2.4) * noise(i), 0.25 + 0.95 * noise(i + 7), z + 0.75 * sin(i * 2.4) * noise(i), 0.42, 0.34, 0.42);
    }
    for (const [x, z, y] of [[-3.6, 21.7, 4.2], [3.6, 21.7, 4.2], [-1.9, -1.8, 0], [1.9, -1.8, 0], [-9.3, 12.8, 0], [8.7, 8, 0], [-4.7, -8.5, 0], [4.2, -7.5, 0], [-2.6, -16.9, 0], [11.4, -16.9, 0], [-1.2, -41.6, 3], [1.2, -41.6, 3]]) (k.level = y), k.torch(x, z, 1.9);
    k.level = 0;
    k.fires.forEach((f, i) => (f[1] += i < 2 ? 4.2 : i > 9 ? 3 : 0));
    k.jar(-3.6, 21.4).jar(6.9, 13.6).jar(7.3, 13.5, 0.85).jar(-12.1, -7.1).jar(11.1, -9.4).jar(-9.2, 9.5, 0.9);
    const h = k.group("cuernoPodio", 0, meta.y + 1.05, -41.6);
    for (const s of [-1, 1]) h.box(0x6b4630, s * 0.16, 0, 0, 0.04, 0.12, 0.14);
    for (let i = 0; i < 11; i++) h.ball(i > 8 ? 0xf0dcb4 : 0x7a5434, -0.28 + i * 0.056, 0.13 + 0.0016 * (i - 4) ** 2, 0, 0.034, 0.018 + i * 0.0052, 0.018 + i * 0.0052);
  },
  campamento(k, { fuego = true, tiendas = 0x7c4a38 } = {}) {
    [[-6, -3.5, 0.9], [-3.6, -7, 0.35], [0.4, -8.4, 0], [4.3, -7, -0.4], [6.6, -3.2, -1], [-8.8, -8.5, 0.6], [8.8, -8.8, -0.6]].forEach(([x, z, r], i) => k.tent(x, z, r, i % 2 ? tiendas : 0x5d5a3f, 1.05));
    if (fuego) k.hearth(0, -2.6);
    k.jar(-3.9, -3.2).jar(4.4, -3.6, 0.9).rock(2.1, -3.4, 0.4).rock(-2.0, -3.6, 0.42);
    k.tree(-10, -2, 3.4).tree(10, -1.5, 3.2);
  },
  ciudad(k, { quemada = false, puertas = 1.35, c = 0xb28a62, torre = false, asalto = false } = {}) {
    k.cityWall(-6, 19, 3.7, quemada ? 0x7a5c48 : c).gateLeaves("puerta", -6, puertas);
    [[-6, -11], [-2.4, -12.5], [2.6, -12], [6.3, -10.8], [0.5, -15]].forEach(([x, z], i) => k.house(x, z, 3, 3, 3.6 + (i % 3) * 0.7, 0, quemada ? 0x6d5142 : 0xbd8e61));
    if (torre) k.box(0xa67e57, 4.2, 0, -14, 3.2, 8, 3.2);
    k.tree(-6.2, -2.6, 2.8).tree(6.4, -2.4, 3);
    if (!asalto) k.rock(-4.2, -3.9, 0.45).rock(4.6, -4.0, 0.5);
    // wooden bastions that the people of Zephath have raised before the wall
    else [-4.4, 4.4].forEach((x, i) => {
      const g = k.group("bastion" + i, x, 0, -4.7);
      g.solids = [];
      for (const a of [-1, 1]) for (const b of [-1, 1]) g.rod(0x6b4630, [a * 0.6, 0, b * 0.5], [a * 0.52, 2.7, b * 0.42], 0.07);
      for (let j = 0; j < 7; j++) g.box(j % 2 ? 0x8a6238 : 0x7a5338, 0, 0.12 + j * 0.24, 0.52 - j * 0.01, 1.3, 0.2, 0.07);
      g.box(0x7a5338, 0, 1.85, 0, 1.4, 0.1, 1.2).box(0x8a3a2c, 0, 2.7, 0, 1.4, 0.06, 1.2).rod(0x6b4630, [-0.55, 0.1, -0.45], [0.55, 1.8, -0.45], 0.05);
      k.rect(x, -4.7, 1.3, 1.1, 0, 2.6);
    });
    if (quemada) k.fires.push([-6, 4.3, -10, 1.9], [2.6, 4.7, -11, 2.3], [6.3, 4.2, -9.6, 1.8], [-2.4, 4.9, -11.4, 2]);
  },
  llanura(k, { carros = 0, arboles = true } = {}) {
    back(k, 16, -9, 9, 1.1);
    if (arboles) k.tree(-8, -6, 3).tree(8.5, -7, 3.2).tree(-10, 2, 2.8);
    for (let i = 0; i < carros; i++) k.chariot((i - (carros - 1) / 2) * 3.1, -5.6 - (i % 2) * 1.6, 0);
  },
  encina(k, { altar = true, pueblo = false } = {}) {
    k.tree(-2.9, -3.2, 5.2, "encina");
    if (altar) k.altar(1.9, -2.6);
    if (pueblo) k.house(5.9, -6.2, 3.4, 3, 2.5, -0.5).house(1.6, -9, 3.6, 3, 2.7, 0).house(-7.3, -7, 3.4, 3, 2.5, 0.5);
    else back(k, 12, -8, 8);
    k.rock(-4.7, -0.9, 0.5).rock(4.8, -1.4, 0.45).tree(8.6, -4, 3);
  },
  altarBaal(k, { caido = false, noche = false, obra = false } = {}) {
    if (obra) {
      // for the mission: the idol and the pole can fall; the stones of the altar are loose, and the page moves them
      const s = k.solids;
      for (const [n, x, z, f] of [["baal", 0, -5.0, (g) => g.dios("baal", 0, 0, 2.5)], ["asera", 2.2, -3.4, (g) => g.dios("asera", 0, 0, 2.6)]]) {
        const g = k.group(n, x, 0, z);
        g.solids = [];
        f(g);
      }
      k.solids = s;
      k.rect(0, -3.2, 2.2, 1.45, 0, 1.1).rect(0, -5, 1.1, 1, 0, 2.9).disc(2.2, -3.4, 0.2, 3);
    } else if (!caido) k.altar(0, -3.2, 1.25, 0x7f7068).dios("baal", 0, -5.0, 2.5).dios("asera", 2.2, -3.4, 2.6);
    else {
      for (let i = 0; i < 9; i++) k.put(i % 3 ? "box" : "rock", i % 2 ? 0xb08c45 : 0x9a7b3f, -0.7 + 1.7 * k.rand(), 0.62 + 0.12 * k.rand(), -4.2 + 1.3 * k.rand(), 0.2, 0.15, 0.17, [i, i * 2, 0]);
      for (let i = 0; i < 16; i++) k.rock(-0.9 + 2.1 * k.rand(), -4.6 + 1.9 * k.rand(), 0.17 + 0.16 * k.rand(), 0x7f7068, false);
      k.rect(0.2, -3.7, 2.4, 1.9, 0, 0.5).rod(0x6d4a2f, [1.6, 0.12, -2.4], [3.6, 0.12, -3.3], 0.13);
      // the splinters of the felled Asherah: one of them keeps a piece of cloth (6:29)
      k.rod(0x8a6238, [2.02, 0.18, -2.58], [1.98, 0.56, -2.44], 0.022).rod(0x7a5430, [2.2, 0.18, -2.66], [2.3, 0.4, -2.6], 0.018).rod(0x7a5430, [1.62, 0.14, -2.4], [1.42, 0.24, -2.28], 0.03);
    }
    if (noche) k.torch(-2.6, -3).torch(3.6, -4.4);
    k.tree(-5, -4.6, 3.8).tree(5.6, -5, 3.6).house(-7.6, -8.6, 3.4, 3, 2.5, 0.4).house(7.6, -9, 3.4, 3, 2.5, -0.4);
    // the crag of 6:26: the new altar stands on it
    k.box(0x8d7a68, -3.1, 0, -2.3, 2.5, 0.2, 1.9, [0, 0.12, 0]).rock(-4.5, -1.6, 0.36).rock(-2.1, -3.4, 0.3);
    if (caido) {
      k.level += 0.2;
      k.altar(-3.1, -2.3, 1, 0xa99a86);
      k.level -= 0.2;
      for (let i = 0; i < 5; i++) k.rod(0x3a2a20, [-3.6, 1.04 + 0.03 * (i % 2), -2.55 + 0.13 * i], [-2.6, 1.06 + 0.03 * (i % 2), -2.5 + 0.12 * i], 0.045);
    }
  },
  sala(k, { c = 0xb89873, puerta = false } = {}) {
    room(k, 9.4, 8.4, 3.5, c, 0x8d6b52);
    k.box(0x9d8565, 0, 0, -3.1, 3.4, 0.16, 1.9).rect(0, -3.4, 1.0, 0.8, 0, 0.45).rect(0, -3.84, 1.0, 0.16, 0, 1.4).throne(0, -3.4, 0.16).rug(0, -0.6, 1.5, 3.9);
    for (const s of [-1, 1]) k.column(s * 2.75, -2.5, 0.2, 3.5).column(s * 2.75, 0.5, 0.2, 3.5).torch(s * 1.95, -3.75, 1.8);
    k.jar(-4.1, -3.4, 1.2).jar(-3.6, -3.7).jar(4.1, -3.5, 1.1);
    if (puerta) for (const s of [-1, 1]) k.box(0x5e3d28, 4.55, 0, 1.6 + s * 0.42, 0.1, 2.2, 0.8);
  },
  // The upper room and, outside its double door (z = 2.2), the corridor where the servants wait
  corredor(k) {
    LUGARES.sala(k);
    const c = 0xb89873;
    for (const s of [-1, 1]) k.box(c, s * 2.85, 0, 2.2, 3.9, 3.5, 0.24).column(s * 1.12, 2.42, 0.13, 2.7).torch(s * 2.3, 2.62, 1.8).rect(s * 2.85, 2.2, 3.9, 0.24, 0, 3.5);
    k.box(c, 0, 2.55, 2.2, 1.9, 0.95, 0.24).box(0x6b4630, 0, 2.46, 2.36, 2.1, 0.14, 0.12);
    k.box(c, 0, 0, 8.3, 9.6, 6, 0.2).box(c, -4.8, 0, 5.2, 0.2, 6, 6.2).box(c, 4.8, 0, 5.2, 0.2, 6, 6.2);
    k.box(0x7f624b, 0, -0.02, 5.4, 9.4, 0.03, 6).rug(0, 3.6, 5.2, 1.1);
    k.jar(-3.9, 2.9, 1.1).jar(3.7, 2.9);
    k.group("cerrojo", 0, 1.32, 2.29).box(0x8a6a3c, 0, 0, 0, 0.95, 0.075, 0.05).box(0x3a3230, -0.3, -0.03, 0.01, 0.05, 0.13, 0.07);
    for (const s of [-1, 1]) {
      const h = k.group("hoja" + (s < 0 ? "L" : "R"), s * 0.92, 0, 2.2);
      h.box(0x5e3d28, -s * 0.46, 0.02, 0, 0.9, 2.5, 0.08);
      for (const y of [0.4, 1.25, 2.1]) h.box(0x3d2a1e, -s * 0.46, y, 0.05, 0.86, 0.09, 0.03);
      h.ball(0xb08d57, -s * 0.8, 1.2, 0.08, 0.045, 0.045, 0.045);
    }
  },
  vado(k, { carros = 0, monte = false } = {}) {
    k.river = { z: -3.7, w: 2.5 };
    for (let i = 0; i < 34; i++) {
      const s = i % 2 ? 1 : -1, x = (k.rand() - 0.5) * 26;
      if (Math.abs(x) < 1.7) continue;
      k.rock(x, -3.7 + s * (2.6 + 0.3 * k.rand()), 0.14 + 0.24 * k.rand(), 0x7f6f62, false);
      for (let j = 0; j < 4; j++) k.rod(0x72823f, [x + 0.3 * j, 0, -3.7 + s * 2.75], [x + 0.3 * j + 0.1, 0.7 + 0.5 * k.rand(), -3.7 + s * 2.8], 0.018);
    }
    for (let i = 0; i < 7; i++) k.rock(-1.1 + 0.36 * i, -5.6 + 0.62 * i, 0.19, 0x8f8378, false);
    k.tree(-6.5, -8, 3.4).tree(6.8, -8.4, 3.2).tree(-8.2, -0.4, 2.9);
    for (let i = 0; i < carros; i++) k.chariot(-4.4 + i * 2.9, -3.4 - 0.7 * (i % 2), 0.5 * i);
    if (monte) k.ball(0x7c7047, 0, -1, -34, 17, 10, 9);
  },
  // The coast of Dan and Asher (5:17): the sea, two ships by the jetty, nets and baskets of fish
  costa(k) {
    k.river = { z: -23, w: 19 };
    const nave = (x, z, c, vela) => {
      for (let i = 0; i < 11; i++) {
        const u = i / 10 - 0.5, w = 0.95 * Math.sqrt(Math.max(0.06, 1 - 3.4 * u * u)), y = 0.9 * Math.pow(Math.abs(2 * u), 2.4);
        k.box(c, x + u * 5.2, 0.05 + 0.5 * y, z, 0.54, 0.62, 2 * w).box(0x4a3020, x + u * 5.2, 0.62 + 0.5 * y, z - w, 0.55, 0.1, 0.09).box(0x4a3020, x + u * 5.2, 0.62 + 0.5 * y, z + w, 0.55, 0.1, 0.09);
      }
      k.rod(0x5a3c27, [x, 0.4, z], [x, 4.2, z], 0.06).rod(0x5a3c27, [x - 1.5, 3.7, z], [x + 1.5, 3.7, z], 0.045);
      if (vela) for (let i = 0; i < 8; i++) k.box(i % 2 ? 0xe4d6b8 : 0xb8564a, x - 1.3 + i * 0.37, 1.7, z + 0.10 + 0.14 * Math.sin((i / 7) * Math.PI), 0.38, 1.95, 0.03);
      else k.rod(0xd8caa8, [x - 1.4, 3.6, z], [x + 1.4, 3.6, z], 0.13);
      k.rod(0x5a3c27, [x - 1.9, 1.6, z + 0.7], [x - 2.4, 0.0, z + 1.5], 0.03);
      k.rect(x, z, 5.4, 2.1, 0, 1);
    };
    nave(-3.4, -5.4, 0x7a4c2c, true);
    nave(4.6, -7.4, 0x6a4632, false);
    for (let i = 0; i < 9; i++) k.box(i % 2 ? 0x8b6a48 : 0x7a5a3c, 0.75, 0.16, -2.4 - i * 0.62, 1.1, 0.08, 0.58);
    for (const z of [-3, -5, -7]) for (const s of [-1, 1]) k.rod(0x5a3c27, [0.75 + s * 0.5, -0.2, z], [0.75 + s * 0.5, 0.7, z], 0.06);
    k.rect(0.75, -5, 1.1, 5.2, 0, 0.3);
    for (const [x, z] of [[2.7, -0.9], [3.3, -0.6]]) k.drum(0xa9834f, x, 0, z, 0.26, 0.3).disc(x, z, 0.3, 0.3);
    for (let i = 0; i < 12; i++) k.ball(i % 2 ? 0x9fb3bd : 0xc3ced2, 2.7 + 0.6 * (i % 2) + 0.12 * Math.sin(i * 2), 0.33, -0.9 + 0.3 * (i % 2) + 0.12 * Math.cos(i * 2), 0.1, 0.035, 0.04);
    k.rod(0x5a3c27, [-6.4, 0, -0.8], [-6.4, 1.5, -0.8], 0.05).rod(0x5a3c27, [-4.4, 0, -0.8], [-4.4, 1.5, -0.8], 0.05).rect(-5.4, -0.8, 2.1, 0.2, 0, 1.5);
    for (let i = 0; i < 11; i++) k.rod(0xcbb98c, [-6.4 + i * 0.2, 1.42 - 0.12 * Math.sin((i / 10) * Math.PI), -0.8], [-6.4 + i * 0.2, 0.35, -0.8], 0.008);
    for (let i = 0; i < 6; i++) k.rod(0xcbb98c, [-6.4, 1.36 - i * 0.19, -0.8], [-4.4, 1.36 - i * 0.19, -0.8], 0.008);
    for (let i = 0; i < 18; i++) k.rock((k.rand() - 0.5) * 24, -2.6 - 0.5 * k.rand(), 0.1 + 0.12 * k.rand(), 0x9a8b78, false);
  },
  palmera(k) {
    k.tree(-0.95, -3.0, 4.6, "palma").box(0x8d7660, 0.25, 0, -2.75, 1.1, 0.46, 0.6).rect(0.25, -2.95, 1.0, 0.2, 0, 0.4).rug(0.2, -1.6, 2, 1.5);
    k.tree(-6.2, -5, 4, "palma").tree(5.9, -6, 3.4).tree(8.6, -2.6, 3).rock(-3.4, -3.4, 0.45).rock(3.2, -4.2, 0.4).house(4.4, -10, 3.2, 3, 2.4, -0.3).house(-3.5, -11, 3.4, 3, 2.5, 0.2);
  },
  tienda(k, { dentro = false } = {}) {
    if (!dentro) {
      k.tent(-1.6, -3.6, 0.3, 0x6e4a5c, 1.45).tree(4.4, -4.6, 4.6, "encina").hearth(2.0, -1.6, 0.8).jar(-3.6, -0.9).jar(0.75, -2.1, 0.8).tent(-8, -6.5, 0.7, 0x5d5a3f, 1);
      return;
    }
    // Inside: cloth on three sides over the tent poles
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++) k.box(i % 2 ? 0x6e4a5c : 0xcfb48a, s * 3.1, 0, -2.6 + i * 0.86, 0.06, 2.0, 0.86).put("box", i % 2 ? 0x6e4a5c : 0xcfb48a, s * 1.6, 2.52, -2.6 + i * 0.86, 3.25, 0.05, 0.86, [0, 0, -s * 0.33]);
    k.box(0x5a3d4c, 0, 0, -3.0, 6.3, 2.9, 0.06).rect(0, -3.0, 6.3, 0.2, 0, 3).rect(-3.1, -0.5, 0.2, 5.2, 0, 2).rect(3.1, -0.5, 0.2, 5.2, 0, 2);
    k.rod(0x5a3c27, [0, 0, -2.6], [0, 3.05, -2.6], 0.05).rug(-0.9, -1.4, 2.1, 1.1, 0x8a3029).box(0xd8c7a0, -1.72, 0.02, -1.4, 0.36, 0.13, 0.55).rug(1.2, -0.6, 1.4, 1.8, 0x40586b);
    k.jar(2.3, -2.2).jar(2.6, -1.7, 0.9).jar(1.9, -2.5, 0.85).box(0x7c5438, -2.5, 0, -2.5, 0.6, 0.4, 0.5).lamp(-2.5, 0.4, -2.5);
    k.lampAt = [-2.5, 1.5, -2.2];
  },
  lagar(k, { mesa = false } = {}) {
    k.tree(-2.9, -3.3, 4.8, "encina");
    const [x, z, w, d] = [1.4, -2.3, 2.6, 1.7];
    k.box(0x857769, x, 0, z, w, 0.06, d);
    for (const s of [-1, 1]) k.box(0x978a7d, x, 0, z + (s * d) / 2, w + 0.24, 0.42, 0.2).box(0x978a7d, x + (s * w) / 2, 0, z, 0.2, 0.42, d);
    k.rect(x, z - d / 2, w, 0.24, 0, 0.4).rect(x - w / 2, z, 0.24, d, 0, 0.4).rect(x + w / 2, z, 0.24, d, 0, 0.4).rect(x, z + d / 2, w, 0.24, 0, 0.4);
    for (let i = 0; i < 26; i++) k.rod(0xd9ae4c, [x - 1 + 2 * k.rand(), 0.08, z - 0.6 + 1.2 * k.rand()], [x - 1 + 2 * k.rand(), 0.11, z - 0.6 + 1.2 * k.rand()], 0.014);
    // the sheaf that he beats, spread in front of him
    for (let i = 0; i < 30; i++) k.rod(i % 2 ? 0xe0b654 : 0xc99f42, [1.15 + 0.5 * k.rand(), 0.09 + 0.06 * k.rand(), -1.62 + 0.2 * k.rand()], [1.3 + 0.5 * k.rand(), 0.1 + 0.1 * k.rand(), -1.98 + 0.2 * k.rand()], 0.016);
    // a slab over two stones at the foot of the oak: the seat of 6:11
    for (const s of [-1, 1]) k.box(0x978a7d, -1.95 + s * 0.36 * cos(0.95), 0, -2.75 - s * 0.36 * sin(0.95), 0.24, 0.34, 0.42, [0, 0.95, 0]);
    k.box(0xa89a8a, -1.95, 0.34, -2.75, 1.2, 0.1, 0.52, [0, 0.95, 0]).rect(-1.95, -2.75, 1.2, 0.52, 0.95, 0.44);
    k.sheaf(3.4, -2.8).sheaf(3.7, -2.3).house(6.8, -7, 3.4, 3, 2.5, -0.5).house(-7.6, -7.4, 3.4, 3, 2.5, 0.5).tree(6.8, -1.6, 2.8);
    // the rock of 6:20: broad and flat on top, so that what is laid on it can be seen
    if (mesa) k.box(0x8d7f72, -0.5, 0, -1.75, 1.5, 0.5, 0.95, [0, 0.06, 0]).box(0x9b8d7f, -0.5, 0.5, -1.75, 1.36, 0.06, 0.82, [0, -0.05, 0]).rock(-1.25, -1.45, 0.24, 0x85786b, false).rock(0.24, -2.1, 0.26, 0x85786b, false).rect(-0.5, -1.75, 1.56, 1.0, 0, 0.56);
    else k.rock(-0.75, -2.35, 0.42);
  },
  era(k) {
    k.drum(0xc9a673, 0, 0, -2.6, 3.3, 0.02);
    for (let i = 0; i < 22; i++) k.rock(3.45 * cos(i * 0.2856), -2.6 + 3.45 * sin(i * 0.2856), 0.15, 0x8f7b66, false);
    k.sheaf(-2.7, -4.3).sheaf(-2.2, -4.7).sheaf(2.7, -4.2).ball(0xd9b25c, 2.2, 0.1, -4.2, 0.7, 0.34, 0.6).tree(-6, -5.4, 3.2).tree(6.4, -6, 3.4).house(5.6, -10, 3.4, 3, 2.5, -0.3);
  },
  casa(k, { tipo = "mesa" } = {}) {
    room(k, 7.2, 5.8, 2.9);
    if (tipo === "mesa") k.table(0, -1.3, 2.2, 0.8).food(0, -1.3).rug(0, -1.3, 3.2, 2.2, 0x40586b).jar(-3, -2.2).jar(-2.6, -2.5, 0.9);
    if (tipo === "lecho") k.rug(-0.4, -1.2, 2.3, 1.2, 0x7d5a3c).box(0xcdbb95, -0.4, 0.012, -1.2, 2.05, 0.05, 0.86).jar(-3, -2.2).jar(-2.6, -2.5, 0.9).sheaf(2.9, -2.4);
    if (tipo === "telar") {
      k.rug(-0.6, -0.7, 2.4, 1.6, 0x7b2c46).box(0xd8c7a0, -1.7, 0.01, -0.8, 0.4, 0.14, 0.5).jar(-3, -2.2);
      // the loom of 16:13-14 lies on the ground: two beams held by four pegs, the warp between them and the woven cloth
      for (const z of [-1.72, -2.62]) {
        k.rod(0x6b4630, [0.2, 0.2, z], [1.8, 0.2, z], 0.035);
        for (const x of [0.28, 1.72]) k.rod(0x4a3020, [x, -0.05, z + (z < -2 ? -0.06 : 0.06)], [x, 0.34, z + (z < -2 ? -0.06 : 0.06)], 0.028);
      }
      for (let i = 0; i < 27; i++) k.rod(i % 4 ? 0xe7d7b4 : 0x9a3b52, [0.42 + i * 0.045, 0.215, -1.72], [0.42 + i * 0.045, 0.215, -2.62], 0.006);
      k.rod(0x8a6238, [0.24, 0.27, -2.2], [1.76, 0.27, -2.2], 0.02).rect(1.0, -2.2, 1.7, 1.0, 0, 0.36);
      k.ball(0x9a3b52, 0.0, 0.07, -2.62, 0.08, 0.07, 0.08).ball(0xe7d7b4, -0.16, 0.06, -2.55, 0.07, 0.06, 0.07);
      // the cloth comes away in his hair (16:14): its origin is the edge where the braids go in
      const t = k.group("tela", 1.0, 0.235, -1.98);
      for (let i = 0; i < 12; i++) t.box(i % 3 === 1 ? 0xe2c98f : i % 3 ? 0x8a2f48 : 0xa84f61, 0, 0, -0.025 - i * 0.05, 1.18, 0.022, 0.051);
      for (let i = 0; i < 24; i++) t.rod(0xe7d7b4, [-0.57 + i * 0.05, 0.01, -0.58], [-0.57 + i * 0.05 + 0.02 * noise(i), 0.0, -0.7 - 0.08 * noise(i + 3)], 0.006);
      k.group("clavija", 1.0, 0, -1.9).drum(0x8a6238, 0, 0, 0, 0.034, 0.44).put("cone", 0x8a6238, 0, -0.05, 0, 0.034, 0.12, 0.034, [PI, 0, 0]).drum(0x5e3d28, 0, 0.4, 0, 0.05, 0.06);
      // a corner closed with a curtain: whoever stands behind it is not seen from the room (16:9, 16:12)
      k.rod(0x5e3d28, [2.12, 2.0, 0.22], [3.5, 2.0, 0.22], 0.028).rod(0x5e3d28, [2.2, 2.0, 0.24], [2.2, 2.0, -0.92], 0.028);
      const pliegue = (i) => (i % 2 ? 0x5d6b4a : 0x6d7c56);
      for (let i = 0; i < 17; i++) k.box(pliegue(i), 2.22 + i * 0.079, 0.03, 0.22 + 0.026 * sin(i * 1.7), 0.088, 1.95, 0.03, [0, 0.35 * cos(i * 1.7), 0]);
      for (let i = 0; i < 14; i++) k.box(pliegue(i), 2.2 + 0.026 * sin(i * 1.7), 0.03, 0.16 - i * 0.079, 0.03, 1.95, 0.088, [0, 0.35 * cos(i * 1.7), 0]);
      k.rect(2.87, 0.22, 1.36, 0.07, 0, 2).rect(2.2, -0.36, 0.07, 1.12, 0, 2);
    }
    if (tipo === "santuario") {
      k.box(0x8d7660, 0, 0, -2.35, 2.6, 0.7, 0.6).rect(0, -2.35, 2.6, 0.6, 0, 0.9).rug(0, -0.9, 1.4, 2);
      // 17:4-5: the cast image, of silver, the carved one, of wood, and the teraphim of the house
      const im = k.group("imagenes");
      im.put("dios_sidon_liso", 0xd5dae1, -0.32, 0.7, -2.35, 0.82).put("dios_amon_liso", 0x9a6a3e, 0.4, 0.7, -2.35, 0.8);
      [-0.98, -0.76, 0.82, 1.0].forEach((x, i) => im.put(i % 2 ? "dios_astarot_liso" : "dios_dagon_liso", i % 2 ? 0xc08a5a : 0xb57a4e, x, 0.7, -2.2 - 0.12 * (i % 2), 0.27));
      k.lamp(-1.1, 0.7, -2.3).lamp(1.1, 0.7, -2.3).jar(-3, -2.2);
    }
    k.lamp(-3.3, 1.5, -1.2).box(0x5e3d28, -3.35, 1.42, -1.2, 0.3, 0.06, 0.3);
    k.lampAt = [-2.3, 2.1, -0.4];
  },
  madianitas(k, { escondite = 0 } = {}) {
    // 7:11-15: a tent between the listeners and the fire, and rocks on the way down
    if (escondite) k.tent(-3.3, -1.75, 0, 0x4a4038, 0.95).rock(-7.0, 0.9, 0.5).rock(-6.5, 1.1, 0.34).rock(-7.6, 0.7, 0.36);
    [escondite ? [-10.4, -4.8, 0.7] : [-5.4, -4.4, 0.7], [-2.1, -7.4, 0.2], [2.4, -7.6, -0.2], [5.8, -4.6, -0.8], [-8.6, -8.6, 0.5], [8.8, -9, -0.5], [0.2, -11.4, 0]].forEach(([x, z, r], i) => k.tent(x, z, r, [0x7a3040, 0x3d5262, 0x7d5a2c][i % 3], 1.05));
    k.hearth(0.1, -3.4).hearth(6.9, -1.3, 0.8).jar(escondite ? -1.2 : -3.0, escondite ? -3.6 : -3.0);
    if (!escondite) k.hearth(-7.8, -1.6, 0.8);
    k.rock(3.0, -3.5, 0.42);
  },
  // corte: without its front half, to see the stair. cierra: the verse in which the doors are shut
  torre(k, { fuego = 0, corte = false } = {}) {
    const muro = 0xa67e57, C = -5.2;
    for (let i = 0; i < 20; i++) {
      const a = (i + 0.5) * 0.31416, puerta = i === 0 || i === 19;
      if (corte && cos(a) > -0.05) continue;
      const y = puerta ? 2 : 0;
      k.box(muro, 2.36 * sin(a), y, C + 2.36 * cos(a), 0.8, 7 - y, 0.28, [0, a, 0]).box(0x6d5038, 2.2 * sin(a), y, C + 2.2 * cos(a), 0.74, 7 - y, 0.06, [0, a, 0]);
      if (!puerta) k.rect(2.36 * sin(a), C + 2.36 * cos(a), 0.8, 0.32, a, 7);
    }
    k.drum(0x94643f, 0, 7, C, 2.7, 0.24).drum(0x7d5f45, 0, 0, C, 2.3, 0.02).drum(0x8d6a4a, 0, 0, C, 0.3, 7);
    // the winding stair, a landing under the roof and the trapdoor open over it
    for (let i = 0; i < 27; i++) {
      const a = ESCALERA[0] + ((ESCALERA[1] - ESCALERA[0]) * (i + 0.5)) / 27, y = ((i + 0.5) / 27) * 7;
      k.box(i % 2 ? 0xb08a63 : 0xa27c57, 1.28 * sin(a), y - 0.16, C + 1.28 * cos(a), 0.44, 0.17, 1.72, [0, a, 0]);
    }
    const f = ESCALERA[1], hx = 1.62 * sin(f - 0.25), hz = C + 1.62 * cos(f - 0.25);
    k.box(0x17100b, hx, 7.225, hz, 1.05, 0.03, 1.05, [0, f, 0]).box(0x6b4630, hx - 0.62 * cos(f), 7.24, hz + 0.62 * sin(f), 0.06, 0.9, 1.0, [0, f, 0]);
    if (corte) k.fires.push([1.5, 2.2, -6.6, 0.3], [-1.6, 4.6, -6.3, 0.3]);
    for (let i = 0; i < 16; i++) k.box(0xa67e57, 2.45 * cos(i * 0.3927), 7.2, -5.2 + 2.45 * sin(i * 0.3927), 0.5, 0.55, 0.5);
    for (let i = 0; i < 26; i++) (!corte || sin(i * 2.4) < -0.1) && abs(cos(i * 2.4)) > 0.3 && k.box(0x957049, 2.42 * cos(i * 2.4), 0.3 + (i * 6.4) / 26, -5.2 + 2.42 * sin(i * 2.4), 0.5, 0.26, 0.24, [0, -i * 2.4 + PI / 2, 0]);
    if (!corte) {
      k.box(0x6b4630, 0, 1.95, -2.72, 1.75, 0.18, 0.26).box(0x6b4630, -0.8, 0, -2.76, 0.12, 1.95, 0.2).box(0x6b4630, 0.8, 0, -2.76, 0.12, 1.95, 0.2);
      for (const s of [-1, 1]) {
        const h = k.group(s < 0 ? "torreL" : "torreR", 0.74 * s, 0, -2.72);
        h.box(0x4a3226, -0.37 * s, 0.01, 0, 0.73, 1.93, 0.08);
        for (const y of [0.3, 1.5]) h.box(0x2e2a28, -0.37 * s, y, 0.045, 0.68, 0.09, 0.02);
        h.put("ring", 0x8a7a50, -0.64 * s, 1.0, 0.07, 0.05, 0.05, 0.3);
      }
    }
    k.house(-6.4, -5, 3.2, 3, 2.4, 0.5).house(6.4, -5.2, 3.2, 3, 2.5, -0.5).house(-4.6, -10, 3.4, 3, 2.7).house(4.9, -10.4, 3.4, 3, 2.6);
    for (let i = 0; i < fuego; i++) k.rod(0x5a3f2a, [-1.5 + i * 0.32, 0, -2.0 - 0.1 * (i % 3)], [-1.2 + i * 0.3, 0.7, -2.6], 0.05);
    if (fuego) k.fires.push([-1.2, 0.3, -2.3, 1.5], [0.1, 0.3, -2.1, 1.9], [1.3, 0.3, -2.4, 1.5]);
  },
  monte(k, { altar = false, arbolado = true, cueva = false, ciudad = false } = {}) {
    k.summit = true;
    for (let i = 0; i < 26; i++) {
      const z = -1.6 + 7.2 * sin(i * 0.2417), front = z > 1.5;
      k.rock((front ? 11.5 : 8.6) * cos(i * 0.2417) + (front ? 4 * Math.sign(cos(i * 0.2417)) : 0) + 0.8 * k.rand(), front ? z - 2 : z, 0.5 + 0.7 * k.rand(), 0x86705c);
    }
    if (altar) k.altar(0, -3.2);
    if (arbolado) k.tree(-4.4, -4.2, 3.2).tree(4.6, -4.4, 3.4).tree(-5.6, -0.6, 2.8);
    if (cueva) {
      // a gallery that goes nine metres into the hill: rings of rock, each narrower, lower and darker than the one before
      const tono = (c, u) => new T.Color(c).multiplyScalar(u).getHex(), HONDO = 9;
      for (let j = 0; j <= HONDO; j++) {
        const u = j / HONDO, z = -3.7 - j * 0.82, w = 2.15 - 0.75 * u + 0.18 * sin(j * 2.1), h = 2.75 - 0.95 * u + 0.16 * sin(j * 1.7), cx = 0.35 * sin(j * 0.55), n = 11, luz_ = 1 - 0.42 * u;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * PI, r = 0.62 + 0.3 * k.rand(), sale = r * 0.66;
          k.put("rock", tono(i % 3 ? 0x8a7360 : 0x75614f, luz_ * (0.88 + 0.24 * k.rand())), cx + (w + sale) * cos(a), (h + sale) * sin(a) * (i === 0 || i === n ? 0 : 1) + 0.2, z + 0.25 * (k.rand() - 0.5), r, r * (0.85 + 0.4 * k.rand()), r * 1.05, [k.rand() * 3, k.rand() * 3, 0]);
        }
        k.box(tono(0x8f7862, luz_), cx, -0.02, z, 2 * w + 0.5, 0.04, 0.9);
        for (let i = 0; i < 3; i++) k.rock(cx + (k.rand() < 0.5 ? -1 : 1) * (w - 0.25 - 0.25 * k.rand()), z, 0.1 + 0.1 * k.rand(), tono(0x7d6856, luz_), false);
      }
      const fondo = -3.7 - HONDO * 0.82;
      for (let i = 0; i < 16; i++) k.put("rock", tono(i % 2 ? 0x75614f : 0x665343, 0.7), 0.35 * sin(5) + 1.5 * (((i % 4) - 1.5) / 1.5), 0.3 + 0.62 * (i >> 2), fondo - 0.55 + 0.2 * k.rand(), 0.62, 0.6, 0.5, [i, i * 2, 0]);
      // the hill over it, without a straight edge
      for (let i = 0; i < 120; i++) {
        const a = PI * k.rand(), j = k.rand(), r = 3.6 + 2.1 * k.rand() + 0.7 * j, s = 0.95 + 0.95 * k.rand();
        k.put("rock", tono([0x9a836c, 0x8b745f, 0x7c6753][i % 3], 0.9 + 0.2 * k.rand()), r * 1.12 * cos(a), r * 0.82 * sin(a) - 0.25, -4.4 - 7.2 * j, s, s * 0.85, s, [k.rand() * 6, k.rand() * 6, 0]);
      }
      for (let i = 0; i < 16; i++) k.ball(i % 2 ? 0x77803f : 0x8a8a4c, (i % 2 ? 1 : -1) * (2.7 + 2.4 * k.rand()), 0.1 + 1.6 * k.rand() * (i % 3), -3.3 - 0.5 * k.rand(), 0.24, 0.16, 0.2);
      for (const s of [-1, 1]) k.rect(s * 3.55, -7.6, 2.7, 8.2, 0, 3.6);
      k.rect(0, fondo - 0.6, 5, 1, 0, 3.4);
      k.hearth(0.55, -7.7, 0.75).jar(-1.35, -6.3, 0.9).jar(-1.1, -6.75, 0.75).rug(-0.75, -8.6, 1.1, 1.5, 0x6d5140, 0.2);
    }
    if (ciudad) for (let i = 0; i < 24; i++) k.box(0xbb9268, -11 + 22 * k.rand(), -7, -26 - 9 * k.rand(), 2, 1.6 + k.rand(), 2);
  },
  vinas(k, { camino = true } = {}) {
    for (let r = 0; r < 5; r++) for (const s of [-1, 1]) k.vine(s * (camino ? 5.0 : 4.2), -1.2 - r * 2.05, 5.4, 0);
    k.tree(-9.2, -5, 3.2).tree(9.2, -6, 3.4);
    // the watchtower of the vineyard (Isaiah 5:2)
    k.box(0xa8845f, 0, 0, -13.5, 2.5, 3.2, 2.5).box(0x8a6445, 0, 3.2, -13.5, 2.8, 0.14, 2.8).rect(0, -13.5, 2.5, 2.5, 0, 3.2).box(0x3a2a2a, 0, 0, -12.24, 0.8, 1.7, 0.04).box(0x3a2a2a, 0.6, 2.1, -12.24, 0.35, 0.45, 0.04).rod(0x6b4630, [-1.5, 0, -12], [-0.95, 3.3, -12.3], 0.035).rod(0x6b4630, [-1.85, 0, -12], [-1.3, 3.3, -12.3], 0.035);
    for (let i = 0; i < 8; i++) k.rod(0x6b4630, [-1.5 + 0.069 * i, 0.4 * (i + 0.5), -12 - 0.036 * i], [-1.85 + 0.069 * i, 0.4 * (i + 0.5), -12 - 0.036 * i], 0.022);
    for (const x of [-1.1, 1.1]) for (const z of [-14.6, -12.4]) k.rod(0x6b4630, [x, 3.3, z], [x, 4.7, z], 0.05);
    for (let i = 0; i < 9; i++) k.box(i % 2 ? 0x8b7a45 : 0x9c8a52, -1.2 + i * 0.3, 4.7, -13.5, 0.31, 0.12, 2.9);
  },
  // The hills of 11:37-38: nothing but slopes, bushes and trees
  cumbres(k) {
    for (const [x, z, r] of [[-7.4, 21, 0.6], [-17.6, 24, 0.8], [-10.2, 32.5, 0.7], [-18.4, 31, 0.9], [-4.8, 12, 0.6]]) (k.level = cerro(x, z) - 0.1), k.rock(x, z, r, 0x86705c);
    for (const [x, z, h, t] of [[-18.8, 27.6, 3.4], [-7.2, 30.6, 3], [-5.4, 17.4, 2.8, "cipres"], [-15.6, 34.6, 3.2]]) (k.level = cerro(x, z) - 0.1), k.tree(x, z, h, t);
    for (let i = 0; i < 90; i++) {
      const x = -13 + 15 * (noise(i) - 0.5), z = 12 + 23 * noise(i + 40);
      k.level = cerro(x, z);
      k.ball(i % 3 ? 0x77803f : 0x8a8a4c, x, 0.08, z, 0.2, 0.14, 0.2);
    }
    k.level = 0;
  },
  trigal(k, { quemado = false } = {}) {
    k.wheat = { x: 0, z: -7.4, w: 17, d: 8.4, burnt: quemado };
    k.rect(0, -7.6, 17, 7.8, 0, 0);
    [[-4.6, -2.0], [-3.9, -2.3], [3.9, -2.1], [4.6, -1.7], [5.2, -2.4]].forEach(([x, z]) => k.sheaf(x, z, 1.1).disc(x, z, 0.24, 0.5));
    k.tree(-8.6, -1.4, 3.2).tree(8.8, -0.8, 3).house(7.6, -13.6, 3.4, 3, 2.5, -0.3);
    if (quemado) for (let i = 0; i < 9; i++) k.fires.push([-7 + i * 1.75, 0.1, -4.6 - 3.8 * k.rand(), 1.4]);
  },
  pueblo(k, { fuego = false, pozo = false, fragua = false, c = 0xbd8e61 } = {}) {
    street(k, c);
    if (fragua) {
      // the founder's yard: furnace with its bellows, bench, clay, charcoal and tools
      k.drum(0x8a5a40, -0.2, 0, -3.5, 0.62, 0.55).put("cone", 0x7a4c36, -0.2, 0.95, -3.5, 0.62, 0.85, 0.62).drum(0x3a2620, -0.2, 1.2, -3.5, 0.2, 0.2).ball(0xff9a3c, -0.2, 0.34, -2.95, 0.2, 0.18, 0.08).disc(-0.2, -3.5, 0.68, 1.4);
      k.ball(0x6b4630, 0.85, 0.22, -3.35, 0.3, 0.16, 0.2).rod(0x4a3020, [0.6, 0.2, -3.25], [0.2, 0.2, -3.1], 0.035).rod(0x4a3020, [1.1, 0.3, -3.4], [1.45, 0.5, -3.45], 0.02);
      k.box(0x7a5336, 1.95, 0, -2.6, 0.9, 0.62, 0.5).rect(1.95, -2.6, 0.9, 0.5, 0, 0.7).ball(0xb08a68, 2.2, 0.68, -2.6, 0.14, 0.09, 0.12).rod(0x9aa0a6, [1.7, 0.64, -2.5], [1.95, 0.64, -2.65], 0.012).rod(0x9aa0a6, [1.72, 0.64, -2.72], [1.9, 0.64, -2.78], 0.014);
      for (let i = 0; i < 16; i++) k.rock(-1.35 + 0.42 * (k.rand() - 0.5), -3.6 + 0.4 * (k.rand() - 0.5), 0.08 + 0.05 * k.rand(), 0x2a2422, false);
      k.fires.push([-0.2, 0.36, -2.98, 0.5]);
    }
    if (pozo) k.drum(0x8f7f70, 1.9, 0, -3.1, 0.62, 0.62).drum(0x25333d, 1.9, 0.6, -3.1, 0.47, 0.03).disc(1.9, -3.1, 0.7, 0.5);
    if (fuego) k.hearth(0, -3.2);
    k.tree(-9.6, -1, 3.2).tree(9.8, -0.4, 3);
  },
  molino(k) {
    room(k, 8.4, 7.4, 3.3, 0x7b6655, 0x6d594b);
    k.drum(0x85786c, 0, 0, -0.9, 0.85, 0.5).drum(0x6e6259, 0, 0.5, -0.9, 0.85, 0.04).disc(0, -0.9, 0.92, 0.9);
    const g = k.group("muela", 0, 0, -0.9);
    g.rod(0x5e3d28, [0, 0.5, 0], [0, 1.5, 0], 0.06).rod(0x6b4630, [-0.2, 1.16, 0], [1.75, 1.16, 0], 0.045);
    g.put("drum", 0x9a8d80, 0.45, 0.9, 0, 0.38, 0.26, 0.38, [0, 0, PI / 2]).rod(0x6b4630, [0.3, 0.9, 0], [0.8, 0.9, 0], 0.04);
    k.jar(-3.6, -3, 1.2).jar(-3.1, -3.2).box(0xb8996a, 3.3, 0, -2.9, 0.7, 0.7, 0.6).rect(3.3, -2.9, 0.7, 0.6, 0, 0.6).torch(-3.6, 0.6, 1.9).torch(3.6, -0.4, 1.9);
    for (let i = 0; i < 6; i++) k.box(0x3a3338, -1.1 + i * 0.44, 1.7, -3.52, 0.06, 0.9, 0.06);
  },
  templo(k, { dios = "dagon" } = {}) {
    room(k, 11.5, 9.4, 4.4, 0x9c7453, 0x7d6150);
    k.box(0x8d7660, 0, 0, -3.7, 4.2, 0.5, 1.5).rect(0, -3.7, 4.2, 1.5, 0, 2.6);
    // Dagon, rendered as a figure of stone
    k.box(0x6f8076, 0, 0.5, -3.7, 1.5, 0.4, 1.1).put("dios_" + dios, 0xffffff, 0, 0.9, -3.7, 2.7, 2.7, 2.7);
    for (const s of [-1, 1]) k.torch(s * 2.5, -3.7, 2.2).column(s * 4.3, -2.6, 0.24, 4.4).column(s * 4.3, 1.3, 0.24, 4.4).rug(s * 2.9, 1.2, 1.7, 1.7, 0x40586b);
    for (const [name, s] of [["pilarL", -1], ["pilarR", 1]]) {
      const g = k.group(name, s * 0.78, 0, -0.6);
      g.box(0x9d8565, 0, 0, 0, 0.5, 0.18, 0.5).drum(0xcdb48c, 0, 0.18, 0, 0.17, 3.8).box(0x9d8565, 0, 3.98, 0, 0.6, 0.3, 0.6);
      for (let i = 0; i < 3; i++) g.put("ring", 0x9d5a35, 0, 0.9 + i * 1.2, 0, 0.18, 0.18, 0.4, [PI / 2, 0, 0]);
      k.disc(s * 0.78, -0.6, 0.2, 4);
    }
    const roof = k.group("techo", 0, 4.3, 0);
    for (let i = 0; i < 7; i++) roof.box(0x7a5338, 0, 0, -4.3 + i * 0.95, 11.6, 0.2, 0.62);
  },
  camino(k, { olivos = true } = {}) {
    k.road = true;
    for (let i = 0; i < 9; i++) k.rock((i % 2 ? 1 : -1) * (2.7 + 2 * k.rand()), 2.4 - i * 1.9, 0.22 + 0.25 * k.rand());
    if (olivos) k.tree(-4.6, -3.4, 3.1).tree(4.9, -4.8, 3.3).tree(-5.8, -8.6, 3.2).tree(6.2, -10, 3.4).tree(-7, 1.4, 2.9);
    back(k, 10, -12, 7);
  },
  // "Y reposó la tierra": a sword left in the ground, and the years that grow around it
  reposo(k) {
    k.wheat = { x: 0, z: -5.2, w: 15, d: 7.6 };
    const g = (n, x, z, f) => {
      const s = k.group(n, x, 0, z);
      s.solids = [];
      f(s);
    };
    g("arbol", -3.5, -0.9, (s) => s.tree(0, 0, 4.4, "encina"));
    g("casa0", -7.2, -11.5, (s) => s.house(0, 0, 3.6, 3, 2.6, 0.35));
    g("casa1", 0.6, -13.2, (s) => s.house(0, 0, 4, 3, 2.8, 0, 0xb08259).house(4.2, -0.6, 3.2, 3, 2.4, -0.1));
    g("casa2", 7.8, -11, (s) => s.house(0, 0, 3.6, 3, 2.6, -0.4, 0xc49a6c));
    g("espada", 0.9, 0.3, (s) => {
      const r = [0.1, 0.4, 0.16];
      // one piece: blade, guard, grip and pommel in a straight line, and the whole of it leans; the earth it was thrust into
      s.put("box", 0xaeb4ba, 0, 0.4, 0, 0.06, 0.86, 0.012).put("box", 0xd6dade, 0, 0.4, 0, 0.014, 0.86, 0.018).put("box", 0x9b7a3c, 0, 0.85, 0, 0.27, 0.045, 0.05).put("box", 0x4a3324, 0, 0.955, 0, 0.034, 0.17, 0.034).put("ball", 0x9b7a3c, 0, 1.06, 0, 0.036, 0.036, 0.036);
    });
    g("tierra", 0.9, 0.3, (s) => {
      for (let i = 0; i < 12; i++) s.put("rock", i % 2 ? 0x7d6246 : 0x8d7152, 0.1 * cos(i * 2.4) * (0.6 + noise(i)), 0.015, 0.09 * sin(i * 2.4) * (0.6 + noise(i)), 0.06, 0.035, 0.05);
    });
    g("flores", 0.9, 0.3, (s) => {
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4, d = 0.12 + 0.85 * noise(i), h = 0.12 + 0.3 * noise(i + 9), x = d * cos(a), z = d * sin(a);
        s.rod(0x6d8a3e, [x, 0, z], [x + 0.03, h, z], 0.007).ball([0xd9483a, 0xf3e2a4, 0xc85f9a][i % 3], x + 0.03, h, z, 0.035, 0.025, 0.035);
      }
    });
    k.rock(3.6, -0.6, 0.4).rock(-5.4, 0.8, 0.34).tree(9, -3, 3).tree(-9.5, -4, 3.2);
  },
  campo(k, { pena = true } = {}) {
    if (pena) k.box(0x8d7a68, 1.7, 0, -2.7, 1.7, 0.62, 1.15, [0, 0.2, 0]).box(0x9b8875, 1.7, 0.62, -2.7, 1.4, 0.12, 0.95, [0, 0.2, 0]).rect(1.7, -2.7, 1.75, 1.2, 0.2, 0.7);
    k.tree(-4.3, -4.3, 3.4).tree(5.8, -5.6, 3.2).house(-6.8, -8.6, 3.4, 3, 2.5, 0.5).rock(-2.2, -3.3, 0.4).tree(7.8, -1, 2.9);
    for (let i = 0; i < 5; i++) k.sheaf(-6.6 + i * 0.7, -4.9 - 0.3 * (i % 2)).disc(-6.6 + i * 0.7, -4.9, 0.2, 0.4);
  },
};
