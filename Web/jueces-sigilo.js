// Judges: the escape of Ehud (3:26) and the two struggles (3:21, 4:21). Only rules and positions; nothing is drawn here.
// The level is a field of heights made of blocks: whoever moves can step, vault, climb the marked faces, jump and fall.
import { huella, clamp } from "./jueces-escena.js";
const { PI, sin, cos, hypot, atan2, min, max, abs, floor, ceil, sign } = Math;
const giro = (a, b) => ((((b - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;

// ---- the level ----------------------------------------------------------------------------------
const MURO = 0xb98c60, MURO2 = 0xa67b52, CASA = 0xbd8e61, MADERA = 0x7a5338, PIEDRA = 0x93806d, ROCA = 0x86705c;
// block: x0, x1, z0, z1, height, colour, kind
const b = (x0, x1, z0, z1, y, c = MURO, tipo = "muro") => ({ x0, x1, z0, z1, y, c, tipo, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: (x1 - x0) / 2, d: (z1 - z0) / 2 });
// face that can be climbed: normal, plane, from, to, top
const cara = (nx, nz, plano, a, b, y) => ({ nx, nz, plano, a, b, y });
const pilar = (x, z, y = 3.4, tipo = "pilar", l = 0.32) => b(x - l, x + l, z - l, z + l, y, 0xc9b08a, tipo);

export const FORTALEZA = {
  limites: [-20, 20, -46, 27],
  bloques: [
    // palace: the terrace of the upper room
    b(-8, 8, 14, 27, 4.2, MURO, "palacio"), b(-3.2, 3.2, 22, 27, 7.4, MURO2, "camara"),
    b(-5.5, 8, 14, 14.3, 4.85, MURO2), b(7.7, 8, 14.3, 27, 4.85, MURO2), b(-8, -7.7, 17.4, 27, 4.85, MURO2),
    // courtyard
    b(-14.6, -9.6, 9, 17, 3.2, CASA, "casa"), b(-14.6, -13.1, 7.5, 9, 2.1, MADERA, "caja"), b(-13.1, -11.7, 7.6, 9, 1.05, MADERA, "caja"),
    b(9, 15, 3, 12, 3.2, CASA, "casa"), b(-1, 1, 5, 7, 0.9, PIEDRA, "pozo"), b(-7.4, 1.2, -21.3, -20.7, 1.08, MURO2, "murete"),
    ...[-5, 5].flatMap((x) => [1.5, 5.6, 10].map((z) => pilar(x, z))),
    b(-7.4, -3.6, 2.7, 3.3, 1.08, MURO2, "murete"), b(2.8, 6.6, 7.4, 8, 1.08, MURO2, "murete"), b(2.6, 6, -0.2, 0.4, 1.08, MURO2, "murete"), b(-12.6, -9, 3.2, 3.8, 1.08, MURO2, "murete"),
    // inner wall, with its gate shut
    b(-20, -1.4, -3.2, -2, 4.2, MURO, "muralla"), b(1.4, 20, -3.2, -2, 4.2, MURO, "muralla"), b(-1.4, 1.4, -3.2, -2, 4.2, MADERA, "porton"),
    // the servants' quarter: roofs to run over
    b(-17, -12.5, -12, -7.5, 2.8, CASA, "casa"), b(-9.5, -5, -10.5, -6.5, 2.6, CASA, "casa"), b(-3, 2, -14, -9.5, 3, CASA, "casa"), b(4.5, 9, -9.5, -5.5, 2.7, CASA, "casa"), b(11.5, 16.5, -14, -9, 2.9, CASA, "casa"),
    b(-10.7, -9.5, -7.7, -6.5, 1, MADERA, "caja"), b(-10.7, -9.5, -9, -7.7, 1.9, MADERA, "caja"), b(2, 3.1, -13.2, -12, 1, MADERA, "caja"), b(2, 3.1, -12, -10.8, 2, MADERA, "caja"),
    b(-8.6, -5.4, -14.4, -13.8, 1.08, MURO2, "murete"), b(5.2, 8.4, -13.2, -12.6, 1.08, MURO2, "murete"),
    // outer wall
    b(-20, 20, -18.4, -17.2, 5, MURO, "muralla"),
    // quarries: cut blocks and carved stones
    b(-9, -4, -25, -22, 1.1, PIEDRA, "cantera"), b(-2, 3, -27, -24, 2.2, PIEDRA, "cantera"), b(-3.1, -2, -26.4, -25, 1.1, PIEDRA, "cantera"), b(6, 11, -24.5, -21.5, 1.1, PIEDRA, "cantera"),
    b(-14, -10, -30, -26.5, 3, ROCA, "cantera"), b(5, 9, -30, -27, 2.4, PIEDRA, "cantera"), b(-6, -3, -30.5, -28.5, 1.05, PIEDRA, "cantera"), pilar(3.6, -21.4, 2.6, "estela"), pilar(-1.6, -31.6, 2.6, "estela"), pilar(12, -28, 2.6, "estela"),
    // the hill of Seirah, in three steps, and the pedestal of the horn
    b(-10, 10, -46, -34, 1, ROCA, "monte"), b(-7.5, 7.5, -46, -36.2, 2, ROCA, "monte"), b(-5, 5, -46, -38.4, 3, ROCA, "monte"), b(-0.45, 0.45, -42.05, -41.15, 4.05, 0xc9b08a, "podio"),
    // what closes the place
    b(-21.2, -20, -18.4, 28, 6.6, MURO2, "cerca"), b(20, 21.2, -18.4, 28, 6.6, MURO2, "cerca"), b(-20, 20, 27, 28.2, 6.6, MURO2, "cerca"), b(-22, -20, -48, -18.4, 6, ROCA, "risco"), b(20, 22, -48, -18.4, 6, ROCA, "risco"), b(-20, 20, -48, -46, 6, ROCA, "risco"),
  ],
  caras: [
    cara(0, -1, 14, -7.9, -5.7, 4.2), cara(-1, 0, 9, 5.5, 8, 3.2), // down from the terrace; east storehouse
    cara(0, 1, -2, -12.6, -9.8, 4.2), cara(0, 1, -2, 12.4, 15, 4.2), cara(0, -1, -3.2, -6.4, -4, 4.2), // inner wall
    cara(-1, 0, 4.5, -8.6, -6.6, 2.7), cara(0, 1, -9, 12.6, 15, 2.9), // houses
    cara(0, 1, -17.2, -1.8, 1, 5), cara(0, 1, -17.2, 12.8, 15.2, 5), cara(0, -1, -18.4, -8.4, -6, 5), // outer wall
    cara(0, 1, -26.5, -13.2, -11, 3),
  ],
  // straw and thickets: they hide, and straw breaks any fall
  escondites: [
    [-6.7, 12.6, "paja"], [-16.6, 3, "paja"], [7.4, 1.8, "paja"], [-11.4, -4.6, "paja"], [10.4, -4.6, "paja"], [-3.9, -15.4, "paja"], [9.8, -15.6, "paja"], [-0.4, -19.8, "paja"], [14, -19.8, "paja"],
    [-10.4, -21.2, "mata"], [3.9, -29.4, "mata"], [-8.6, -31.8, "mata"], [10.9, -31.6, "mata"], [-3.4, -37.4, "mata"],
  ].map(([x, z, tipo]) => ({ x, z, tipo, r: 0.95 })),
  // route of each guard; with a single point he keeps his post and looks towards `mira`
  guardias: [
    { p: [[-2.6, 11.6], [7, 12.2], [7, 4.4], [-2.6, 3.9]] },
    { p: [[-15, 1], [-3, 0.4], [12.6, 1.2], [-3, 0.4]] },
    { p: [[0, -1.2]], mira: 0 },
    { p: [[-17, -2.6], [17, -2.6]] },
    { p: [[-11, -13.2], [-4.1, -12.2], [-4.1, -5], [-11.2, -5.6]] },
    { p: [[3.4, -4.6], [10.2, -5], [10.2, -11.8], [3.6, -11]] },
    { p: [[15, -17.8], [-15, -17.8]] },
    { p: [[-12, -23.6], [-1, -22.6], [12.6, -23.4], [-1, -22.6]], ve: 7 },
    { p: [[3.9, -28.4], [3.6, -32.4], [-7.6, -32.6], [-7.6, -27]], ve: 7 },
    { p: [[8.6, -35], [-8.6, -35]], ve: 6.5 },
  ],
  // each checkpoint opens when the player crosses its line
  controles: [
    { n: "La cámara alta", en: [-4.6, 20], tarea: "Sal de la terraza: salta al tejado del oeste, descuélgate o déjate caer en la paja" },
    { n: "El patio", en: [-15.6, 6.4], cruza: 8, suelo: 1, tarea: "Cruza el patio y trepa la muralla interior por las piedras salientes" },
    { n: "El barrio de los siervos", en: [-13.4, -5.4], cruza: -3.5, suelo: 1, tarea: "Ve por los tejados o las callejas hasta la muralla exterior y trépala. Es muy alta: al otro lado baja agachado por las piedras o déjate caer en la paja" },
    { n: "Fuera de la ciudad", en: [-3.2, -20.2], cruza: -18.8, suelo: 1, tarea: "Pasa las canteras sin que te vean" },
    { n: "El pie de Seirat", en: [-9.4, -32.9], cruza: -31, suelo: 1, tarea: "Sube al monte y toca el cuerno del podio" },
  ],
  meta: { en: [0, -40.5], y: 3 },
};

// ---- walking over blocks ------------------------------------------------------------------------
export const PASA = 0.36, SUBE = 1.15, MORTAL = 4.6, R = 0.3;
const Q = 0.5;
export class Terreno {
  constructor(nivel) {
    this.nivel = nivel;
    this.bloques = nivel.bloques.map((o) => ({ ...o, c: 1, s: 0 }));
    const [x0, x1, z0, z1] = nivel.limites;
    Object.assign(this, { x0, z0, w: ceil((x1 - x0) / Q), h: ceil((z1 - z0) / Q) });
    this.alto = new Float32Array(this.w * this.h);
    for (let i = 0; i < this.alto.length; i++) this.alto[i] = this.altura(...this.punto(i));
  }
  punto(i) {
    return [this.x0 + ((i % this.w) + 0.5) * Q, this.z0 + (floor(i / this.w) + 0.5) * Q];
  }
  celda(x, z) {
    return clamp(floor((z - this.z0) / Q), 0, this.h - 1) * this.w + clamp(floor((x - this.x0) / Q), 0, this.w - 1);
  }
  // Ground under a point; `tope` ignores what is higher than that
  altura(x, z, tope = 1e9) {
    let y = 0;
    for (const o of this.bloques) if (o.y > y && o.y <= tope && x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1) y = o.y;
    return y;
  }
  // Out of everything taller than y; also says which wall was touched
  empuja(x, z, y, r = R) {
    let toca = null;
    for (let k = 0; k < 3; k++)
      for (const o of this.bloques) {
        if (o.y <= y || abs(x - o.x) > o.w + r || abs(z - o.z) > o.d + r) continue;
        const [d, nx, nz] = huella(o, x, z);
        if (d >= r) continue;
        (x += nx * (r - d)), (z += nz * (r - d));
        toca = { o, nx, nz };
      }
    return [x, z, toca];
  }
  // A line from eye to body is free if it stays above the blocks
  ve([ax, ay, az], [bx, by, bz], margen = 0) {
    const n = ceil(hypot(bx - ax, bz - az) / 0.25);
    for (let i = 1; i < n; i++) {
      const u = i / n;
      if (this.altura(ax + (bx - ax) * u, az + (bz - az) * u) > ay + (by - ay) * u - margen) return false;
    }
    return true;
  }
  cara(x, z, y, fuera = 0.5, dentro = 0) {
    return this.nivel.caras.find((c) => {
      const s = c.nx ? (x - c.plano) * c.nx : (z - c.plano) * c.nz, l = c.nx ? z : x;
      return s > -dentro && s < fuera && l > c.a - 0.1 && l < c.b + 0.1 && y < c.y + 0.1;
    });
  }
  llano(a, b, y) {
    const n = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 0.2);
    for (let i = 0; i <= n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n;
      if (abs(this.altura(x, z) - y) > 0.05 || this.empuja(x, z, y + PASA, 0.28)[2]) return false;
    }
    return true;
  }
  // A* over the heights. modo: "ronda" keeps the level, "caza" climbs anywhere, "heroe" obeys the rules of the player
  ruta(a, b, modo) {
    const { w, h, alto } = this, s = this.celda(...a), g = this.celda(...b), [gx, gz] = this.punto(g);
    const coste = new Float32Array(alto.length).fill(1e9), de = new Int32Array(alto.length).fill(-1), listo = new Uint8Array(alto.length), monton = [];
    const mete = (f, i) => {
      let k = monton.push([f, i]) - 1;
      while (k && monton[(k - 1) >> 1][0] > monton[k][0]) ([monton[k], monton[(k - 1) >> 1]] = [monton[(k - 1) >> 1], monton[k]]), (k = (k - 1) >> 1);
    };
    const saca = () => {
      const r = monton[0], u = monton.pop();
      if (monton.length) {
        monton[0] = u;
        for (let k = 0; ; ) {
          let m = k;
          for (const q of [2 * k + 1, 2 * k + 2]) if (q < monton.length && monton[q][0] < monton[m][0]) m = q;
          if (m === k) break;
          [monton[k], monton[m]] = [monton[m], monton[k]];
          k = m;
        }
      }
      return r[1];
    };
    coste[s] = 0;
    mete(0, s);
    while (monton.length) {
      const i = saca();
      if (i === g) break;
      if (listo[i]) continue;
      listo[i] = 1;
      const cx = i % w, cz = floor(i / w);
      for (let dz = -1; dz < 2; dz++)
        for (let dx = -1; dx < 2; dx++) {
          if ((!dx && !dz) || cx + dx < 0 || cx + dx >= w || cz + dz < 0 || cz + dz >= h) continue;
          const j = i + dz * w + dx, sube = alto[j] - alto[i];
          if (listo[j]) continue;
          let c = hypot(dx, dz) * Q;
          // corners are only cut on flat ground
          if (dx && dz && (abs(sube) > PASA || abs(alto[i + dx] - alto[i]) > PASA || abs(alto[i + dz * w] - alto[i]) > PASA)) continue;
          if (abs(sube) > PASA) {
            if (modo === "ronda") continue;
            if (modo === "heroe") {
              const [x, z] = this.punto(i), [x2, z2] = this.punto(j), s = sube > 0 ? -1 : 1, arriba = max(alto[i], alto[j]);
              const porCara = () => this.nivel.caras.some((q) => abs(q.y - arriba) < 0.1 && (q.nx ? dx === s * q.nx && abs((x + x2) / 2 - q.plano) < 0.3 && z > q.a && z < q.b : dz === s * q.nz && abs((z + z2) / 2 - q.plano) < 0.3 && x > q.a && x < q.b));
              if ((sube > SUBE || -sube > MORTAL - 0.2) && !porCara()) continue;
            }
            c += sube > 0 ? 1 + 2 * sube : 1 - sube * 0.3;
          }
          if (coste[i] + c >= coste[j]) continue;
          coste[j] = coste[i] + c;
          de[j] = i;
          mete(coste[j] + abs(gx - this.punto(j)[0]) * 0.7 + abs(gz - this.punto(j)[1]) * 0.7, j);
        }
    }
    if (de[g] < 0) return null;
    const p = [b];
    for (let i = de[g]; i >= 0 && i !== s; i = de[i]) p.push(this.punto(i));
    p.push(a);
    p.reverse();
    const out = [p[0]];
    for (let i = 0; i < p.length - 1; ) {
      let j = i + 1;
      const y = this.altura(...p[i]);
      while (j + 1 < p.length && this.llano(p[i], p[j + 1], y)) j++;
      out.push(p[(i = j)]);
    }
    return out;
  }
}

// ---- the escape ---------------------------------------------------------------------------------
export const AVISA = 10, LLEGAN = 16; // seconds in the same place
export const ANDA = { sigilo: 1.2, paso: 2.1, corre: 4 };
export class Infiltracion {
  constructor(nivel = FORTALEZA) {
    this.nivel = nivel;
    this.suelo = new Terreno(nivel);
    this.control = 0;
    this.caidas = 0;
    this.rondas = nivel.guardias.map((g) => (g.p.length < 2 ? null : g.p.map((a, i) => this.suelo.ruta(a, g.p[(i + 1) % g.p.length], "ronda"))));
    this.volver();
  }
  // Everything begins again from the last checkpoint
  volver() {
    const [x, z] = this.nivel.controles[this.control].en;
    this.t = 0;
    this.estado = "juega"; // juega | descubierto | atrapado | caida | cumplida
    this.finT = 0;
    this.sucesos = [];
    this.quieto = 0;
    this.ancla = [x, z];
    this.pj = { x, z, y: this.suelo.altura(x, z), ry: PI, hace: "suelo", desde: 0, metros: 0, trepado: 0, rapidez: 0, sigilo: false, vx: 0, vy: 0, vz: 0 };
    this.guardias = this.nivel.guardias.map((g, i) => {
      const [gx, gz] = g.p[0];
      return { i, x: gx, z: gz, y: this.suelo.altura(gx, gz), ry: g.mira ?? 0, base: g.mira ?? 0, ve: g.ve || 8, hace: "ronda", desde: 0, tramo: 0, punto: 1, nota: 0, metros: 0, rapidez: 0, espera: 0 };
    });
  }
  suceso(que, o = this.pj) {
    this.sucesos.push({ que, x: o.x, y: o.y, z: o.z, t: this.t });
  }
  pasar(a, hace) {
    a.hace = hace;
    a.desde = this.t;
  }
  lleva(a) {
    return this.t - a.desde;
  }
  get alarma() {
    return max(0, ...this.guardias.map((g) => g.nota));
  }
  get caza() {
    return this.guardias.some((g) => g.hace === "caza");
  }
  get escondite() {
    const { pj } = this;
    return pj.hace === "suelo" && pj.y < this.nivel.meta.y - 0.1 ? this.nivel.escondites.find((e) => hypot(e.x - pj.x, e.z - pj.z) < e.r + 0.35) : null;
  }
  get enMeta() {
    const { en, y } = this.nivel.meta, { pj } = this;
    return pj.hace === "suelo" && abs(pj.y - y) < 0.4 && hypot(en[0] - pj.x, en[1] - pj.z) < 1.1;
  }
  acabar(como) {
    this.estado = como;
    this.finT = this.t;
    this.suceso(como);
    if (como !== "cumplida") this.caidas++;
    if (como === "atrapado" || como === "caida") this.pasar(this.pj, "muere");
  }
  // orders: { dx, dz, corre, salta, accion, sigilo }
  paso(dt, orden = {}) {
    this.t += dt;
    this.sucesos = this.sucesos.filter((s) => this.t - s.t < 1);
    if (this.estado !== "juega") return;
    this.mover(dt, orden);
    if (this.estado !== "juega") return;
    this.vigilar(dt);
    // the last checkpoint whose line has been crossed
    const { pj } = this, c = this.nivel.controles;
    for (let k = c.length - 1; k > this.control; k--) if (pj.z < c[k].cruza && pj.hace === "suelo" && pj.y < 0.5) {
      this.control = k;
      this.suceso("control");
      break;
    }
  }
  mover(dt, o) {
    const { pj, suelo } = this, l = hypot(o.dx || 0, o.dz || 0), dx = l ? (o.dx || 0) / l : 0, dz = l ? (o.dz || 0) / l : 0, u = this.lleva(pj), ax = pj.x, az = pj.z;
    if (pj.hace === "toca") return void (u > 3.2 && this.acabar("cumplida"));
    if (pj.hace === "sube") {
      // over an edge: first up, then forward
      const { de, a, dura } = pj.salto, k = clamp(u / dura), s = clamp((k - 0.45) / 0.55);
      pj.y = de[1] + (a[1] - de[1]) * clamp(k / 0.7);
      pj.x = de[0] + (a[0] - de[0]) * s;
      pj.z = de[2] + (a[2] - de[2]) * s;
      if (k >= 1) this.pasar(pj, "suelo");
      return;
    }
    if (pj.hace === "oculto") {
      if (l && u > 0.35) {
        const e = pj.en;
        this.pasar(pj, "suelo");
        [pj.x, pj.z] = suelo.empuja(e.x + dx * 0.9, e.z + dz * 0.9, pj.y + PASA);
      }
      return;
    }
    if (pj.hace === "trepa") {
      const c = pj.cara, sube = -(dx * c.nx + dz * c.nz), lado = c.nx ? dz : dx, v = o.corre ? 1.9 : 1.3;
      if (o.salta || o.accion) {
        Object.assign(pj, { vx: o.salta ? c.nx * 2.6 : 0, vz: o.salta ? c.nz * 2.6 : 0, vy: o.salta ? 2.4 : 0, cae: pj.y });
        return this.pasar(pj, "aire");
      }
      const y0 = pj.y;
      pj.y += (abs(sube) > 0.35 ? sube : 0) * v * dt;
      if (abs(lado) > 0.35) c.nx ? (pj.z = clamp(pj.z + lado * 0.9 * dt, c.a, c.b)) : (pj.x = clamp(pj.x + lado * 0.9 * dt, c.a, c.b));
      pj.trepado += abs(pj.y - y0) + hypot(pj.x - ax, pj.z - az);
      pj.ry = atan2(-c.nx, -c.nz);
      const piso = suelo.altura(pj.x, pj.z);
      if (pj.y >= c.y - 1) return this.encaramar(pj.x - c.nx * 0.75, pj.z - c.nz * 0.75, c.y, 0.6);
      if (pj.y <= piso) (pj.y = piso), this.pasar(pj, "suelo");
      return;
    }
    if (pj.hace === "aire") {
      pj.vy -= 12 * dt;
      pj.y += pj.vy * dt;
      let [x, z, toca] = suelo.empuja(pj.x + pj.vx * dt, pj.z + pj.vz * dt, pj.y + 0.05);
      if (toca && pj.vy < 3 && -(pj.vx * toca.nx + pj.vz * toca.nz) > 0.4) {
        (pj.x = x), (pj.z = z);
        const c = suelo.cara(x, z, pj.y);
        if (toca.o.y - pj.y < 1.6 && this.saltarA(toca, 1.6)) return;
        if (c && pj.y < c.y - 0.9) return this.agarrar(c);
        pj.vx = pj.vz = 0;
      }
      (pj.x = x), (pj.z = z);
      const piso = suelo.altura(x, z, pj.y - pj.vy * dt + 0.1);
      if (pj.y > piso) return;
      const alto = pj.cae - piso, e = this.nivel.escondites.find((q) => q.tipo === "paja" && piso < 0.1 && hypot(q.x - x, q.z - z) < q.r + 0.45);
      pj.y = piso;
      pj.vx = pj.vz = pj.vy = 0;
      if (e && alto > 1) return this.ocultar(e);
      if (alto > MORTAL) return this.acabar("caida");
      this.pasar(pj, "suelo");
      if (alto > 2.6) (pj.pesa = this.t + 0.45), this.ruido(5.5), this.suceso("cae");
      return;
    }
    // on foot
    pj.sigilo = !!o.sigilo;
    const v = this.t < (pj.pesa || 0) ? 0 : l ? (pj.sigilo ? ANDA.sigilo : o.corre ? ANDA.corre : ANDA.paso) : 0;
    if (o.accion) {
      if (this.enMeta) {
        pj.ry = PI;
        this.suceso("cuerno");
        return this.pasar(pj, "toca");
      }
      const e = this.escondite;
      if (e) return this.ocultar(e);
    }
    let [x, z, toca] = suelo.empuja(pj.x + dx * v * dt, pj.z + dz * v * dt, pj.y + PASA);
    if (toca && l && -(dx * toca.nx + dz * toca.nz) > 0.5) {
      // against a wall: climb where there are holds, vault what is low. Crouched, only when asked
      const c = suelo.cara(x, z, pj.y);
      if (c && pj.y < c.y - SUBE && -(dx * c.nx + dz * c.nz) > 0.5) return this.agarrar(c);
      if ((!pj.sigilo || o.salta) && this.saltarA(toca, SUBE)) return;
    }
    if (o.salta) {
      const w = v ? (o.corre ? 4.3 : 2.8) : 0;
      Object.assign(pj, { vx: dx * w, vz: dz * w, vy: 4.4, cae: pj.y, sigilo: false });
      return this.pasar(pj, "aire");
    }
    const piso = suelo.altura(x, z, pj.y + PASA);
    if (pj.y - piso > PASA) {
      // an edge: crouched, he does not fall; he goes down by the holds if there are any
      if (pj.sigilo && pj.y - piso > SUBE) {
        const c = suelo.cara(x, z, pj.y, 0.7, 0.4);
        if (c && dx * c.nx + dz * c.nz > 0.5 && abs(c.y - pj.y) < 0.2) {
          c.nx ? (pj.x = c.plano + c.nx * R) : (pj.z = c.plano + c.nz * R);
          pj.y = c.y - 1.05;
          return this.agarrar(c);
        }
        return void (pj.rapidez = 0);
      }
      (pj.x = x), (pj.z = z);
      Object.assign(pj, { vx: dx * v, vz: dz * v, vy: 0, cae: pj.y });
      return this.pasar(pj, "aire");
    }
    const s = hypot(x - ax, z - az);
    Object.assign(pj, { x, z, y: piso });
    pj.metros += s;
    pj.rapidez += (s / max(dt, 1e-3) - pj.rapidez) * min(1, dt * 14);
    if (l) pj.ry += giro(pj.ry, atan2(dx, dz)) * min(1, dt * 12);
    if (pj.rapidez > 3 && floor(pj.metros / 2.2) !== floor((pj.metros - s) / 2.2)) this.ruido(4.2);
  }
  agarrar(c) {
    const { pj } = this;
    pj.cara = c;
    c.nx ? (pj.x = c.plano + c.nx * R) : (pj.z = c.plano + c.nz * R);
    pj.ry = atan2(-c.nx, -c.nz);
    this.pasar(pj, "trepa");
  }
  saltarA({ nx, nz }, alcance) {
    const { pj, suelo } = this;
    for (const m of [0.4, 0.14]) {
      const x = pj.x - nx * (R + m), z = pj.z - nz * (R + m), y = suelo.altura(x, z);
      if (y - pj.y > -0.3 && y - pj.y <= alcance && y > suelo.altura(pj.x, pj.z, pj.y + PASA) + PASA) return this.encaramar(x, z, y, 0.28 + 0.22 * max(0, y - pj.y)), true;
    }
    return false;
  }
  encaramar(x, z, y, dura) {
    const { pj } = this;
    pj.salto = { de: [pj.x, pj.y, pj.z], a: [x, y, z], dura };
    pj.ry = atan2(x - pj.x, z - pj.z);
    this.pasar(pj, "sube");
  }
  ocultar(e) {
    const { pj } = this;
    Object.assign(pj, { x: e.x, z: e.z, en: e, rapidez: 0 });
    this.pasar(pj, "oculto");
    this.suceso("paja");
  }
  // A player that obeys the same rules: each new attempt waits a different time and changes its pace
  pensar() {
    const { pj, t } = this, n = this.intento || 0, c = this.nivel.controles, k = this.control;
    if (pj.hace === "toca" || pj.hace === "sube") return {};
    if (t < (n * 2.3) % 9.5) return { sigilo: true };
    if (this.enMeta) return { accion: true };
    if (!this.plan || this.plan.k !== k || t < this.plan.t || (pj.hace === "suelo" && t - this.plan.t > 1)) {
      const p = c[k + 1]?.en || this.nivel.meta.en;
      this.plan = { k, t, i: 1, r: this.suelo.ruta([pj.x, pj.z], p, "heroe") || [[pj.x, pj.z], p] };
    }
    const { r } = this.plan;
    while (this.plan.i < r.length - 1 && hypot(r[this.plan.i][0] - pj.x, r[this.plan.i][1] - pj.z) < 0.3) this.plan.i++;
    const q = r[this.plan.i], cerca = this.guardias.some((g) => abs(g.y - pj.y) < 2.5 && hypot(g.x - pj.x, g.z - pj.z) < 5);
    // on a wall he goes on up, or down if he has just come over the edge
    if (pj.hace === "trepa") {
      const s = this.plan.baja ? 1 : -1;
      return { dx: s * pj.cara.nx, dz: s * pj.cara.nz };
    }
    this.plan.baja = pj.y > MORTAL;
    if (this.plan.baja) return { dx: q[0] - pj.x, dz: q[1] - pj.z, sigilo: true };
    return { dx: q[0] - pj.x, dz: q[1] - pj.z, sigilo: n % 3 === 1 && cerca, corre: n % 3 === 2 && !cerca };
  }
  // Whoever hears a noise turns towards it
  ruido(r) {
    for (const g of this.guardias) if (g.hace !== "caza" && hypot(g.x - this.pj.x, g.z - this.pj.z) < r && abs(g.y - this.pj.y) < 2.5) this.fijar(g);
  }
  fijar(g) {
    if (g.hace !== "mira") this.pasar(g, "mira"), this.suceso("oye", g);
    g.hacia = [this.pj.x, this.pj.z];
    g.hasta = this.t + 2.2;
  }
  // How fast a guard makes sure of what he sees: 0 when he sees nothing
  nitidez(g) {
    const { pj, suelo } = this;
    if (pj.hace === "oculto") return 0;
    const d = hypot(pj.x - g.x, pj.z - g.z), dy = pj.y - g.y, ve = g.ve * (dy > 1.8 ? 0.5 : 1), a = abs(giro(g.ry, atan2(pj.x - g.x, pj.z - g.z)));
    if (d > ve || abs(dy) > 6 || (a > 0.6 && !(d < (pj.sigilo ? 0.8 : 1.4) && abs(dy) < 1.5))) return 0;
    if (!suelo.ve([g.x, g.y + 1.55, g.z], [pj.x, pj.y + (pj.sigilo && pj.hace === "suelo" ? 0.7 : 1.4), pj.z])) return 0;
    return (1.15 - d / ve) * (pj.sigilo ? 0.9 : pj.rapidez > 3 ? 2.6 : 1.8) + (d < 1.5 ? 1.5 : 0);
  }
  vigilar(dt) {
    const { pj } = this;
    // staying in the same place: first a warning, then they come
    if (hypot(pj.x - this.ancla[0], pj.z - this.ancla[1]) > 2.5) (this.ancla = [pj.x, pj.z]), (this.quieto = 0);
    else if (pj.hace !== "toca") {
      const antes = this.quieto;
      this.quieto += dt * (pj.hace === "oculto" ? 0.6 : 1);
      if (antes < AVISA && this.quieto >= AVISA) this.suceso("sospecha");
      if (antes < LLEGAN && this.quieto >= LLEGAN) {
        this.suceso("alarma");
        for (const g of [...this.guardias].sort((p, q) => hypot(p.x - pj.x, p.z - pj.z) - hypot(q.x - pj.x, q.z - pj.z)).slice(0, 2)) {
          this.pasar(g, "caza");
          Object.assign(g, { hacia: [pj.x, pj.z], ruta: null, llega: 0 });
        }
      }
    }
    for (const g of this.guardias) {
      const ve = this.nitidez(g);
      if (ve) {
        g.nota = min(1, g.nota + ve * dt * (g.hace === "caza" ? 1.6 : 1));
        if (g.nota > 0.3 && g.hace === "ronda") this.fijar(g);
        else if (g.hace === "mira") this.fijar(g);
        else if (g.hace === "caza") (g.llega = 0), (g.hacia = [pj.x, pj.z]);
      } else g.nota = max(0, g.nota - 0.35 * dt);
      if (g.nota >= 1 && g.hace !== "caza") { // whoever is hunting does not shout: he comes for him
        g.ry = atan2(pj.x - g.x, pj.z - g.z);
        return (this.quien = g), this.acabar("descubierto");
      }
      if (g.hace === "caza" && hypot(pj.x - g.x, pj.z - g.z) < 1.05 && abs(pj.y - g.y) < 1.2) {
        g.ry = atan2(pj.x - g.x, pj.z - g.z);
        this.pasar(g, "hiere");
        return (this.quien = g), this.acabar("atrapado");
      }
      this.mandar(g, dt);
    }
  }
  mandar(g, dt) {
    const u = this.lleva(g), antes = [g.x, g.z];
    if (g.hace === "mira") {
      g.ry += giro(g.ry, atan2(g.hacia[0] - g.x, g.hacia[1] - g.z)) * min(1, dt * 5);
      if (this.t > g.hasta && g.nota < 0.3) this.pasar(g, "ronda");
    } else if (g.hace === "caza") {
      if (g.llega) {
        g.ry += 1.6 * dt * sin(u * 1.3);
        if (this.t > g.llega + 3) this.pasar(g, "vuelve"), (g.ruta = null);
      } else {
        this.seguir(g, g.hacia, 3.2, dt);
        if (hypot(g.hacia[0] - g.x, g.hacia[1] - g.z) < 0.5 || u > 25) g.llega = this.t;
      }
    } else if (g.hace === "vuelve") {
      const p = this.nivel.guardias[g.i].p[g.tramo];
      this.seguir(g, p, 1.6, dt);
      if (hypot(p[0] - g.x, p[1] - g.z) < 0.4 || u > 40) {
        Object.assign(g, { x: p[0], z: p[1], y: this.suelo.altura(...p), punto: 1 });
        this.pasar(g, "ronda");
      }
    } else if (!this.rondas[g.i]) {
      const q = g.base + 0.75 * sin(this.t * 0.7);
      g.ry += giro(g.ry, q) * min(1, dt * 4);
    } else if (g.espera > 0) {
      g.espera -= dt;
      g.ry += giro(g.ry, g.base + 0.7 * sin(g.espera * 2.4)) * min(1, dt * 4);
    } else {
      const r = this.rondas[g.i][g.tramo], p = r[g.punto], d = hypot(p[0] - g.x, p[1] - g.z), s = min(d, 1.15 * dt);
      if (d < 0.02) {
        if (++g.punto >= r.length) (g.punto = 1), (g.tramo = (g.tramo + 1) % this.rondas[g.i].length), (g.espera = 1.7), (g.base = g.ry);
      } else {
        g.x += ((p[0] - g.x) / d) * s;
        g.z += ((p[1] - g.z) / d) * s;
        g.ry += giro(g.ry, atan2(p[0] - g.x || 1e-6, p[1] - g.z || 1e-6)) * min(1, dt * 5);
      }
    }
    const s = hypot(g.x - antes[0], g.z - antes[1]);
    g.metros += s;
    g.rapidez += (s / max(dt, 1e-3) - g.rapidez) * min(1, dt * 12);
  }
  // Towards a point by any way, ladders included
  seguir(g, meta, v, dt) {
    if (!g.ruta || this.t - g.pide > 0.8) (g.ruta = this.suelo.ruta([g.x, g.z], meta, "caza") || [[g.x, g.z], meta]), (g.pide = this.t), (g.k = 1);
    while (g.k < g.ruta.length - 1 && hypot(g.ruta[g.k][0] - g.x, g.ruta[g.k][1] - g.z) < 0.12) g.k++;
    const p = g.ruta[min(g.k, g.ruta.length - 1)], d = hypot(p[0] - g.x, p[1] - g.z) || 1e-6, s = min(d, v * dt), x = g.x + ((p[0] - g.x) / d) * s, z = g.z + ((p[1] - g.z) / d) * s, y = this.suelo.altura(x, z);
    g.ry += giro(g.ry, atan2(p[0] - g.x, p[1] - g.z)) * min(1, dt * 9);
    g.sube = y > g.y + PASA;
    if (g.sube) return void ((g.y += 2.4 * dt), (g.trepado = (g.trepado || 0) + 2.4 * dt));
    (g.x = x), (g.z = z);
    g.y = y < g.y ? max(y, g.y - 6 * dt) : y;
  }
}

// ---- the struggles ------------------------------------------------------------------------------
// One button against the strength of another. The effort falls by itself and falls faster near the end.
export class Forcejeo {
  // pulso: what each press gives; resiste: what is lost in a second; calma: seconds held in silence before the first blow
  constructor({ pulso = 0.07, resiste = 0.17, calma = 0, tiron = 0.12 } = {}, ayuda = 0) {
    Object.assign(this, { pulso, resiste: resiste * 0.8 ** ayuda, tiron, t: 0, toques: 0, barra: 0.3, hondo: 0, calma: 0, callar: calma, estado: calma ? "calma" : "lucha", ultimo: -9, sueño: "duerme" });
  }
  // The sleeper breathes, stirs (a warning) and half opens his eyes
  dormir() {
    const u = this.t % 4.2;
    return u < 2.4 ? "duerme" : u < 3 ? "se mueve" : "vela";
  }
  pulsar() {
    if (this.estado !== "lucha") return;
    this.barra = min(1, this.barra + this.pulso);
    this.toques++;
    this.ultimo = this.t;
    if (this.barra >= 1) (this.hondo = 1), (this.estado = "vencido");
  }
  paso(dt, mantiene = false) {
    this.t += dt;
    if (this.estado === "calma") {
      this.sueño = this.dormir();
      if (mantiene) {
        if (this.sueño === "vela") return void (this.estado = "perdido");
        this.calma += dt;
      }
      if (this.calma >= this.callar) (this.estado = "lucha"), (this.t = 0), (this.gracia = 2.5);
      return;
    }
    if (this.estado !== "lucha") return;
    // the other pulls in waves; nothing is lost until the first press or a short grace
    if (this.toques || this.t > (this.gracia || 2)) this.barra -= (this.resiste * (0.8 + 0.5 * this.barra) + this.tiron * max(0, sin(this.t * 2.1)) ** 4) * dt;
    this.hondo = max(this.hondo, this.barra);
    if (this.barra <= 0) this.estado = "perdido";
  }
}
