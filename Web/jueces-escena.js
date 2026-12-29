// Judges: where everybody is at a given second. No drawing here, only positions, clips and shots.
// Everything is a function of time, so any frame can be repeated, sought and tested.
import { noise, cerro } from "./jueces-decorados.js";
const { PI, sin, cos, hypot, atan2, min, max, floor, abs, ceil } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const suave = (x, a = 0, b = 1) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x));
export const PASO = 1.3, CARRERA = 3.2, CUERPO = 0.32;

// ---- footprints ---------------------------------------------------------------------------------
const local = (o, x, z) => [(x - o.x) * o.c - (z - o.z) * o.s, (x - o.x) * o.s + (z - o.z) * o.c];
// Distance to a footprint (negative inside) and the direction that leads out
export function huella(o, x, z) {
  if (o.r !== undefined) {
    const d = hypot(x - o.x, z - o.z) || 1e-6;
    return [d - o.r, (x - o.x) / d, (z - o.z) / d];
  }
  const [a, b] = local(o, x, z);
  const qa = abs(a) - o.w, qb = abs(b) - o.d;
  let na, nb, d;
  if (qa > 0 && qb > 0) (d = hypot(qa, qb)), (na = (Math.sign(a) * qa) / d), (nb = (Math.sign(b) * qb) / d);
  else if (qa > qb) (d = qa), (na = Math.sign(a) || 1), (nb = 0);
  else (d = qb), (na = 0), (nb = Math.sign(b) || 1);
  return [d, na * o.c + nb * o.s, -na * o.s + nb * o.c];
}
export function fuera(solids, x, z, r = CUERPO) {
  for (let k = 0; k < 3; k++)
    for (const o of solids) {
      if (o.tall <= 0) continue;
      const [d, nx, nz] = huella(o, x, z);
      if (d < r) (x += nx * (r - d)), (z += nz * (r - d));
    }
  return [x, z];
}
const libre = (solids, x, z, r = CUERPO) => solids.every((o) => o.tall <= 0 || huella(o, x, z)[0] >= r);
function tramo(solids, a, b, r) {
  const n = ceil(hypot(b[0] - a[0], b[1] - a[1]) / 0.12);
  for (let i = 1; i < n; i++) if (!libre(solids, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, r)) return false;
  return true;
}
// Is the line from a to b (3D points) free of walls?
export function vista(solids, a, b) {
  const lx = b[0] - a[0], lz = b[2] - a[2], l = hypot(lx, lz), n = ceil(l / 0.15);
  // only what stands near the line and is taller than its lowest end can block it
  const abajo = min(a[1], b[1]);
  solids = solids.filter((o) => {
    if (o.tall <= abajo) return false;
    const u = clamp(((o.x - a[0]) * lx + (o.z - a[2]) * lz) / (l * l || 1));
    return hypot(a[0] + lx * u - o.x, a[2] + lz * u - o.z) < (o.r ?? hypot(o.w, o.d)) + 0.1;
  });
  if (!solids.length) return true;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + (b[2] - a[2]) * u;
    for (const o of solids) if (y < o.tall && huella(o, x, z)[0] < 0.06) return false;
  }
  return true;
}

// Route around the footprints: A* over a grid, then the corners that are not needed are removed
const Q = 0.4, X0 = -17, Z0 = -25, W = 86, H = 115;
export class Mapa {
  constructor(solids) {
    this.solids = solids;
    this.celdas = new Int8Array(W * H).fill(-1);
  }
  abierta(i) {
    if (this.celdas[i] < 0) this.celdas[i] = libre(this.solids, X0 + (i % W) * Q, Z0 + floor(i / W) * Q, CUERPO + 0.06) ? 1 : 0;
    return this.celdas[i];
  }
  cerca([x, z]) {
    const cx = clamp(Math.round((x - X0) / Q), 1, W - 2), cz = clamp(Math.round((z - Z0) / Q), 1, H - 2);
    let best = -1, d = 1e9;
    for (let k = 0; k < 9 && best < 0; k++)
      for (let b = max(1, cz - k); b <= min(H - 2, cz + k); b++)
        for (let a = max(1, cx - k); a <= min(W - 2, cx + k); a++) {
          const e = hypot(X0 + a * Q - x, Z0 + b * Q - z);
          if (e < d && this.abierta(b * W + a)) (d = e), (best = b * W + a);
        }
    return best;
  }
  ruta(a, b) {
    const r = CUERPO - 0.02;
    if (tramo(this.solids, a, b, r)) return [a, b];
    const s = this.cerca(a), g = this.cerca(b), punto = (i) => [X0 + (i % W) * Q, Z0 + floor(i / W) * Q];
    if (s < 0 || g < 0) return [a, b];
    const coste = new Float32Array(W * H).fill(1e9), de = new Int32Array(W * H).fill(-1), [gx, gz] = punto(g);
    const cola = [[0, s]];
    coste[s] = 0;
    while (cola.length) {
      const [, i] = cola.shift();
      if (i === g) break;
      const cx = i % W, cz = floor(i / W);
      if (cx < 1 || cz < 1 || cx > W - 2 || cz > H - 2) continue;
      for (let dz = -1; dz < 2; dz++)
        for (let dx = -1; dx < 2; dx++) {
          const j = i + dz * W + dx, c = coste[i] + hypot(dx, dz) * Q;
          if (c >= coste[j] - 1e-6 || !this.abierta(j) || (dx && dz && !(this.abierta(i + dx) && this.abierta(i + dz * W)))) continue;
          coste[j] = c;
          de[j] = i;
          const p = punto(j), f = c + hypot(p[0] - gx, p[1] - gz);
          let lo = 0, hi = cola.length;
          while (lo < hi) cola[(lo + hi) >> 1][0] < f ? (lo = ((lo + hi) >> 1) + 1) : (hi = (lo + hi) >> 1);
          cola.splice(lo, 0, [f, j]);
        }
    }
    if (de[g] < 0) return [a, b];
    const pts = [b];
    for (let i = g; i >= 0; i = de[i]) pts.push(punto(i));
    pts.push(a);
    pts.reverse();
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; ) {
      let j = pts.length - 1;
      while (j > i + 1 && !tramo(this.solids, pts[i], pts[j], r)) j--;
      out.push(pts[(i = j)]);
    }
    return out;
  }
}
const largo = (p) => p.slice(1).reduce((s, q, i) => s + hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
export function enRuta(p, d) {
  for (let i = 1; i < p.length; i++) {
    const l = hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (d <= l || i === p.length - 1) {
      const u = l ? min(1, d / l) : 1;
      return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u];
    }
    d -= l;
  }
  return p[0];
}

// ---- time ---------------------------------------------------------------------------------------
export class Reloj {
  constructor(cues) {
    this.cues = cues;
    this.v = {};
    for (const c of cues) (this.v[c[4]] ??= [c[0], 0])[1] = c[1];
    this.ultimo = cues.at(-1)[4];
    this.fin = cues.at(-1)[1];
    for (let v = 1; v < this.ultimo; v++) this.v[v][1] = this.v[v + 1][0];
  }
  de(v) {
    const n = floor(v);
    const [a, b] = this.v[n] || (n < 1 ? [0, 0] : [this.fin, this.fin]);
    return a + (b - a) * (v - n);
  }
  frase(t) {
    let lo = 0, hi = this.cues.length - 1;
    while (lo < hi) this.cues[(lo + hi + 1) >> 1][0] <= t ? (lo = (lo + hi + 1) >> 1) : (hi = ((lo + hi) >> 1));
    return this.cues[lo];
  }
  verso(t) {
    return this.frase(t)[4];
  }
}

// ---- chariots -----------------------------------------------------------------------------------
// { x, z, ry, pasos: [[verse, [x, z], speed], ...], arrastra: verse in which the torrent takes it }
export function carroEn(c, seg, reloj) {
  let { x, z, ry = 0 } = c, metros = 0, anda = 0;
  (c.pasos || []).forEach(([v, a, vel = 3.4], i, l) => {
    const t0 = reloj.de(v), t1 = min(seg, i + 1 < l.length ? reloj.de(l[i + 1][0]) : 1e9);
    if (seg <= t0) return;
    const d = hypot(a[0] - x, a[1] - z), s = min(d, (t1 - t0) * vel), giro = atan2(a[0] - x, a[1] - z), k = clamp((t1 - t0) / 0.7);
    if (d > 0.01) (x += ((a[0] - x) / d) * s), (z += ((a[1] - z) / d) * s), (ry += (((giro - ry + PI * 3) % (PI * 2)) - PI) * k);
    metros += s;
    anda = s < d && t1 === seg ? vel : 0;
  });
  const u = c.arrastra === undefined ? 0 : max(0, seg - reloj.de(c.arrastra));
  return { x: x + 1.5 * max(0, u - 0.3), z: z + 0.2 * sin(u), ry: ry + 0.3 * u, metros, anda: u ? 0 : anda, cae: u };
}

// ---- people -------------------------------------------------------------------------------------
// What the arms may do while the legs walk. Haul, Dance and Push already move on their own.
export const BRAZOS = new Set(["Bear", "Spear", "Bound", "Lift", "Ache", "Lament", "Offer", "Point", "Ready", "Signal", "Spent", "Strain", "Cling", "Carry"]);
export const ALTURA = { Sit: 1.0, SitSpeak: 1.0, Worship: 0.5, Pray: 1.05, Lament: 0.78, Lie: 0.24, Lap: 1.12, Stoop: 0.62, Brace: 1.25, Supplication: 1.2, Scoop: 1.0, Ride: 1.6, Push: 1.35, Haul: 1.45, Serve: 1.35, Struck: 0.5, Hammer: 1.0, Maimed: 0.75, Dying: 0.8, Tie: 1.05, Held: 1.1, Writhe: 0.9, Limp: 1.05, Slump: 1.25, Fallen: 0.25 };
const ALIAS = { Sansón: "Sansón rapado", Anciano: "Anciano de Efraín", Ángel: "Ángel" };
const A_DOS_MANOS = new Set(["mimbres", "cuerdas", "crisol", "efodDoblado", "bebé", "muela", "ropas", "olla2", "panes", "canasta", "cántaro", "cesto", "cofre", "bolsa", "ídolo", "cuenco", "panal", "piedra", "leña", "gavilla"]);
const deMano = (x) => (A_DOS_MANOS.has(x) ? "Bear" : x === "lanza" ? "Spear" : x === "rama" || x === "puertas" ? "Haul" : "Idle");
// animals: length, width as a footprint
const BESTIA = { Asna: 0.62, Camello: 0.95, Caballo: 0.85, Buey: 0.85, Leon: 0.7, Oveja: 0.42, Zorra: 0.2 };

// Does somebody of the crowd at x, z stand in front of the camera?
export function estorba(eye, target, x, z) {
  const lx = target[0] - eye[0], lz = target[2] - eye[2], u = ((x - eye[0]) * lx + (z - eye[2]) * lz) / (lx * lx + lz * lz);
  return hypot(x - eye[0], z - eye[2]) < 1.5 || (u > 0 && u < 0.95 && hypot(eye[0] + lx * u - x, eye[2] + lz * u - z) < 0.5);
}

// Up a winding stair: [cx, cz, radius, angle from, angle to, height, part already climbed]. x, z, height and heading
const SUBIDA = 1.25;
function helice(k, t) {
  const [cx, cz, r, a0, a1, h, ya = 0] = k.helice, u = min(1, ya + ((t - k.t) * SUBIDA) / (r * abs(a1 - a0))), a = a0 + (a1 - a0) * u;
  return [cx + r * sin(a), cz + r * cos(a), h * u, a + (a1 > a0 ? PI / 2 : -PI / 2)];
}
// When each piece of the roof comes down, in seconds from the first crack: first the edges, and last what is over the two pillars
export const caeEn = (x, z) => 0.8 + 3.1 * (0.35 * noise(Math.round(x * 0.9) * 13 + Math.round(z) * 7) + 0.65 * (1 - min(1, hypot(x, z + 0.6) / 6)));
export class Escena {
  constructor(guion, reloj, solids) {
    this.g = guion;
    this.reloj = reloj;
    this.ini = reloj.de(guion.v[0]);
    this.fin = guion.v[1] >= reloj.ultimo ? reloj.fin + 2 : reloj.de(guion.v[1] + 1);
    this.fauna = (guion.fauna || []).map(([de, x, z, ry, clip, o = {}]) => ({ de, x, z, ry, clip, ...o }));
    const quietos = this.fauna.filter((f) => !f.a && !f.lleva && !f.cae).map((f) => ({ x: f.x, z: f.z, r: BESTIA[f.de] || 0.5, tall: 1 }));
    // a chariot that stands still takes the room of its box and its two horses
    for (const { x, z, ry = 0, pasos, arrastra } of guion.carros || []) if (!pasos && arrastra === undefined) quietos.push({ x: x + 0.9 * sin(ry), z: z + 0.9 * cos(ry), w: 0.85, d: 1.9, c: cos(ry), s: sin(ry), tall: 1.4 });
    this.solids = solids.concat(quietos);
    this.mapa = new Mapa(this.solids);
    this.gente = {};
    for (const [n, e] of Object.entries(guion.g || {})) this.gente[n] = this.pista(e);
    this.planos = new Map();
    for (const f of this.fauna) if (f.a && !f.par) f.ruta = f.lleva || f.de === "Leon" ? [[f.x, f.z], f.a] : this.mapa.ruta([f.x, f.z], f.a);
  }
  pista([x, z, mira, clip, lleva = "", ...eventos]) {
    let k = { t: -1e9, x, z, mira, clip: clip || deMano(lleva), lleva, y: 0 };
    const claves = [k];
    for (const e of eventos.sort((a, b) => a.v - b.v)) {
      const t = e.v <= this.g.v[0] ? this.ini : this.reloj.de(e.v);
      const [px, pz] = this.lugar(claves, t), sigue = !e.a && !e.orbita && k.ruta && t < k.llega;
      const { v, a, ...cambios } = e;
      k = { ...k, helice: null, ruta: null, llega: 0, corre: 0, ...(sigue && { ruta: k.ruta, sale: k.sale, llega: k.llega, corre: k.corre }), sube: 0, ...cambios, t };
      if (e.lleva !== undefined && !e.clip) k.clip = deMano(e.lleva);
      if (!sigue) (k.x = px), (k.z = pz);
      if (a) {
        k.ruta = k.y > 1 ? [[px, pz], a] : this.mapa.ruta([px, pz], a); // on a roof there is nothing to go round
        k.sale = t;
        k.llega = t + largo(k.ruta) / (k.corre ? CARRERA : PASO);
        if (!e.clip) k.clip = deMano(k.lleva);
        if (e.mira === undefined) k.mira = undefined;
      }
      if (k.monta === 0 && !e.clip) k.clip = "Idle";
      claves.push(k);
    }
    return claves;
  }
  clave(claves, t) {
    let i = claves.length - 1;
    while (i && claves[i].t > t) i--;
    return claves[i];
  }
  lugar(claves, t) {
    const k = this.clave(claves, t);
    if (k.helice) return helice(k, t);
    if (k.orbita) {
      const [cx, cz, r] = k.orbita, a = ((t - k.t) * 0.7) / r;
      return [cx + r * cos(a), cz - r * sin(a)];
    }
    return k.ruta ? enRuta(k.ruta, (t - k.sale) * (k.corre ? CARRERA : PASO)) : [k.x, k.z];
  }
  altura(claves, t) {
    const k = this.clave(claves, t);
    return k.helice ? helice(k, t)[2] : k.y || 0;
  }
  visible(n, t) {
    return n in this.gente && !this.clave(this.gente[n], t).oculto;
  }
  // Which person on stage says the current phrase
  habla(t) {
    const c = this.reloj.frase(t);
    if (t > c[1] + 0.05) return null;
    return this.voz(c[2], t);
  }
  // `voz` may change along the verses, [[verse, name], ...]; null is a voice over the pictures
  voz(quien, t) {
    let otro = this.g.voz?.[quien];
    if (Array.isArray(otro)) {
      otro = otro.findLast(([v]) => this.reloj.de(v) <= t + 0.01)?.[1];
      if (otro === null) return null;
    }
    for (const n of [otro, quien, ALIAS[quien]]) if (n && this.visible(n, t)) return n;
    return null;
  }
  montura(n, t) {
    const f = this.fauna.find((f) => f.lleva === n);
    return f && this.clave(this.gente[n], t).monta !== 0 ? f : null;
  }
  // Two foxes tied by their tails (15:4): f.x, f.z is the knot. Each one pulls to its own side and the torch stands between them
  atada(f, t) {
    const V = 3.4, LARGO = 0.62, ata = this.reloj.de(f.ata), s = this.reloj.de(f.v), ax = f.a[0] - f.x, az = f.a[1] - f.z, l = hypot(ax, az), d = clamp((t - s) * V, 0, l);
    const huye = atan2(ax, az), rumbo = f.ry + ((((huye - f.ry + PI * 3) % (PI * 2)) - PI) * suave(t, s, s + 0.4));
    const x = f.x + (ax / l) * d, z = f.z + (az / l) * d, q = rumbo + f.par * (0.42 + (d && d < l ? 0.07 * sin(d * 2.3) : 0.03 * sin(t * 3 + f.par))), p = [x + LARGO * sin(q), z + LARGO * cos(q)];
    if (f.desde && t < ata) {
      // still free: it comes running before the hunter
      const bx = p[0] - f.desde[0], bz = p[1] - f.desde[1], lejos = hypot(bx, bz), va = clamp((t - this.ini - (f.tarda || 0)) * V, 0, lejos);
      if (va < lejos) return { x: f.desde[0] + (bx / lejos) * va, z: f.desde[1] + (bz / lejos) * va, ry: atan2(bx, bz), clip: va ? "Run" : "Idle", d: va };
    }
    return { x: p[0], z: p[1], ry: q, clip: d && d < l ? "Run" : "Idle", d, nudo: t >= ata ? [x, z, rumbo] : null };
  }
  bestia(f, t) {
    if (f.par) return this.atada(f, t);
    const s = f.ruta ? this.reloj.de(f.v ?? this.g.v[0]) : 1e9;
    if (t <= s || !f.ruta) return { x: f.x, z: f.z, ry: f.ry, clip: f.ruta && f.clip === "Walk" ? "Idle" : f.clip, d: 0 };
    const l = largo(f.ruta), d = min(l, (t - s) * (f.corre ? 3.4 : 1.15)), p = enRuta(f.ruta, d), q = enRuta(f.ruta, min(l, d + 0.3)), r = enRuta(f.ruta, max(0, min(l, d + 0.3) - 0.35));
    return { x: p[0], z: p[1], ry: atan2(q[0] - r[0], q[1] - r[1]), clip: d < l ? "Walk" : f.fin || "Idle", d };
  }
  rumbo(n, t) {
    const claves = this.gente[n], k = this.clave(claves, t), [x, z] = this.lugar(claves, t);
    if (k.helice) return helice(k, t)[3];
    if (k.orbita) return PI + atan2(cos(((t - k.t) * 0.7) / k.orbita[2]), -sin(((t - k.t) * 0.7) / k.orbita[2]));
    const m = this.montura(n, t);
    if (m) return this.bestia(m, t).ry;
    if (k.ruta && t < k.llega) {
      const v = k.corre ? CARRERA : PASO, a = enRuta(k.ruta, (t - k.sale) * v), b = enRuta(k.ruta, (t - k.sale) * v + 0.3);
      if (hypot(b[0] - a[0], b[1] - a[1]) > 0.05) return atan2(b[0] - a[0], b[1] - a[1]);
      return atan2(k.ruta.at(-1)[0] - k.ruta.at(-2)[0], k.ruta.at(-1)[1] - k.ruta.at(-2)[1]);
    }
    let m2 = k.mira;
    if (typeof m2 === "number") return m2;
    if (m2 === undefined || (typeof m2 === "string" && !this.visible(m2, t))) {
      m2 = this.voz(this.reloj.frase(t)[2], t);
      if (!m2 || m2 === n) m2 = this.g.foco;
    }
    if (typeof m2 === "string") m2 = m2 !== n && this.visible(m2, t) ? this.lugar(this.gente[m2], t) : null;
    return m2 && hypot(m2[0] - x, m2[1] - z) > 0.1 ? atan2(m2[0] - x, m2[1] - z) : 0;
  }
  // The clip of a person: { name, phase in metres when walking, seconds since it began }
  accion(n, t) {
    const k = this.clave(this.gente[n], t), habla = this.habla(t) === n;
    if (this.montura(n, t)) return { clip: this.clave(this.gente[n], t).clip === "Slump" ? "Slump" : "Ride", desde: 0 };
    if (k.helice) return { clip: "Walk", metros: (t - k.t) * SUBIDA };
    if (k.orbita) return { clip: "Mill", metros: (t - k.t) * 0.7 };
    if (k.ruta && t < k.llega) return { clip: k.corre ? "Run" : k.paso || (k.clip === "Haul" ? "Haul" : "Walk"), metros: (t - k.sale) * (k.corre ? CARRERA : PASO), brazos: BRAZOS.has(k.clip) && !k.corre && !k.paso ? k.clip : null };
    let c = k.clip;
    if (habla && (c === "Idle" || c === "Contemplate")) c = "Speak";
    if (habla && c === "Sit") c = "SitSpeak";
    if (!habla && c === "Speak") c = "Idle";
    if (!habla && c === "SitSpeak") c = "Sit";
    return { clip: c, desde: t - max(k.t, k.llega || 0) + (k.hecho || 0) };
  }
  // Everybody at second t: positions kept apart, headings and heights averaged over the last instants
  cuadro(t, sin_ = null) {
    const todos = [];
    for (const n in this.gente) {
      const claves = this.gente[n], k = this.clave(claves, t);
      if (k.oculto || sin_?.includes(n)) continue;
      const m = this.montura(n, t), en = m ? this.bestia(m, t) : null;
      const [x, z] = m ? [en.x, en.z] : this.lugar(claves, t);
      let s = 0, c = 0, y = 0;
      const u = max(this.ini, t);
      for (let i = 0; i < 7; i++) {
        const q = max(this.ini, u - i * 0.11), a = this.rumbo(n, q), w = 1.02 ** -i;
        (s += sin(a) * w), (c += cos(a) * w), (y += this.altura(claves, q) / 7);
      }
      if (k.sube) y += k.sube * suave(t, k.t, k.t + 7);
      if (this.g.op?.cerros) y += cerro(x, z);
      const anda = !!(k.ruta && t < k.llega) || !!k.orbita || !!k.helice;
      todos.push({ n, x, z, y, ry: hypot(s, c) > 0.2 ? atan2(s, c) : this.rumbo(n, u), k, anda, m, fijo: !!(m || k.y || k.orbita || k.helice || y > 0.05), accion: this.accion(n, t) });
    }
    // carried in somebody's arms (19:28): she lies across them, and goes where he goes
    const enBrazos = () => {
      for (const x of todos) if (x.k.sobre) {
        const q = todos.find((y) => y.n === x.k.sobre);
        if (q) (x.x = q.x + 0.43 * sin(q.ry)), (x.z = q.z + 0.43 * cos(q.ry)), (x.ry = q.ry + PI / 2), (x.y = q.y), (x.fijo = x.anda = true);
      }
    };
    enBrazos();
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < todos.length; i++)
        for (let j = i + 1; j < todos.length; j++) {
          const a = todos[i], b = todos[j];
          if (a.m || b.m || a.k.sobre || b.k.sobre || abs(a.y - b.y) > 1.4) continue;
          let dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz);
          const falta = 0.66 - d;
          if (falta <= 0) continue;
          if (d < 1e-3) (dx = 1), (dz = 0), (d = 1);
          const wa = a.fijo ? 0 : a.anda ? 1 : 0.35, wb = b.fijo ? 0 : b.anda ? 1 : 0.35, w = wa + wb || 1;
          (a.x -= (dx / d) * falta * (wa / w)), (a.z -= (dz / d) * falta * (wa / w));
          (b.x += (dx / d) * falta * (wb / w)), (b.z += (dz / d) * falta * (wb / w));
        }
      for (const a of todos) if (!a.fijo) [a.x, a.z] = fuera(this.solids, a.x, a.z, CUERPO - 0.03);
    }
    enBrazos();
    return Object.fromEntries(todos.map((a) => [a.n, a]));
  }
  // Crowd: list of [type, pose, x, z, heading]
  tropa(q, t, gente, reposo = t) {
    const out = [], s = this.reloj.de(q.v ?? 1e6), [w, d] = q.area, cols = max(1, Math.round(Math.sqrt((q.n * w) / d))), filas = ceil(q.n / cols);
    if ((q.hasta && t > this.reloj.de(q.hasta)) || (q.desde && t < this.reloj.de(q.desde))) return out;
    const COPIAS = { Soldado: /^(Guard|Attack|Lift|Pelea)$/, Pueblo: /^(Idle|Struck|Lament|Lift)$/, Mujer: /^(Idle|Lament|Dance)$/ };
    // where the march has taken them at an instant: a man who falls stays where he was struck
    const marcha = (t) => {
      if (!q.a || q.v === undefined || t <= s) return [0, 0, false, q.mira || 0, 0];
      const l = hypot(q.a[0] - q.en[0], q.a[1] - q.en[1]), m = min(l, (t - s) * (q.corre ? 2.6 : 1.25)), anda = m < l;
      return [((q.a[0] - q.en[0]) / l) * m, ((q.a[1] - q.en[1]) / l) * m, anda, anda ? atan2(q.a[0] - q.en[0], q.a[1] - q.en[1]) : q.mira || 0, m];
    };
    // { caen: [v0, v1] } they die one by one between both moments; { vencen } the same, for the man in front of each one
    const plazo = q.caen || q.vencen, p0 = plazo && this.reloj.de(plazo[0]), p1 = plazo && this.reloj.de(plazo[1]);
    // 16:30: { cae } they fall with the roof, { huye } they run for the door until something strikes them down
    const golpe = q.cae ?? q.huye, t0 = golpe === undefined ? 1e9 : this.reloj.de(golpe);
    for (let i = 0; i < q.n; i++) {
      const a = (i % cols) - (cols - 1) / 2, b = floor(i / cols) - (filas - 1) / 2, h = noise(i + 3), g = noise(i + 77);
      const suya = plazo ? p0 + (p1 - p0) * ((i * 0.618 + 0.21) % 1) : 1e9, muere = q.caen && t > suya, [dx, dz, anda, ry, metros] = marcha(muere ? suya : t);
      const px = q.en[0] + a * (w / cols) + (h - 0.5) * 0.34 + dx, pz = q.en[1] + b * (d / filas) + (g - 0.5) * 0.34 + dz;
      const [x, z] = golpe !== undefined ? [px, pz] : fuera(this.solids, px, pz, 0.36);
      if (hypot(x - px, z - pz) > 1.1 || Object.values(gente).some((o) => hypot(o.x - x, o.z - z) < 0.6)) continue;
      if (t > t0) {
        const caido = q.de === "Mujer" ? "Fallen" : "Struck", u = t - t0, suyo = q.cae ? caeEn(x, z) : 0.9 + 2.8 * h, e = 0.94 + 0.1 * g;
        if (q.cae) {
          const w = u - suyo, y = max(0.16 + 0.3 * g, q.y - 4.9 * max(0, w) ** 2);
          out.push([q.de, w > 0 && y < q.y - 3 ? caido : i % 3 ? "Ears" : "Lament", x + (w > 0 ? 0.3 * sin(i) * min(1, w) : 0.05 * sin(u * 9 + i)), z + (w > 0 ? 0.25 * min(1, w) : 0), ry + 4 * h + (w > 0 ? 2 * min(1, w) : 0), e, reposo * 1.7 + h, y]);
        } else {
          const l = max(0, min(u, suyo) - 0.35 - 0.5 * g) * (2.3 + 0.8 * g), hacia = Math.sign(x || 1) * 0.5 + 0.5 * (h - 0.5), x1 = clamp(x + l * sin(hacia), -5.2, 5.2), z1 = min(z + l * cos(hacia), 4.6);
          out.push([q.de, u < 0.35 + 0.5 * g ? "Ears" : u < suyo ? "Run" : caido, x1, z1, u < suyo ? hacia : hacia + 2 * h, e, u < suyo ? l / 2.24 + h : reposo / 3 + h, 0]);
        }
        continue;
      }
      // each one goes at his own time: [type, clip, x, z, heading, size, phase]
      const escala = 0.94 + 0.1 * g;
      if (muere) {
        out.push([q.de, "Fall", x, z, ry + (h - 0.5) * 0.9, escala, 0.875 * clamp((t - suya) / (0.95 + 0.3 * g)), (q.y || 0) + (this.g.op?.cerros ? cerro(x, z) : 0)]);
        continue;
      }
      const ha = q.vencen && !anda && t > suya + 0.5;
      let clip = ha ? "Lift" : COPIAS[q.de].test(q.clip) ? q.clip : q.de === "Soldado" ? "Guard" : "Idle", fase = reposo / (4 + h) + 7 * h;
      if (anda) (clip = q.corre && q.de === "Soldado" ? "Run" : "Walk"), (fase = metros / (clip === "Run" ? 2.24 : 1.43) / escala + h);
      else if (clip === "Dance") fase = reposo / 1.35 + h;
      else if (clip === "Attack" || clip === "Pelea") {
        const n = reposo / 1.9 + 5 * h, golpe = clip === "Attack" || noise(floor(n) * 3 + i) > 0.35;
        (clip = golpe ? "Attack" : "Guard"), (fase = golpe ? n % 1 : reposo / 4 + h);
      }
      out.push([q.de, clip, x, z, ry + (h - 0.5) * (anda ? 0.12 : 0.6), escala, fase, (q.y || 0) + (this.g.op?.cerros ? cerro(x, z) : 0)]);
    }
    return out;
  }

  // ---- direction --------------------------------------------------------------------------------
  // The shots of a verse: [start, end, description]
  montaje(v) {
    const [a, b] = this.reloj.v[v], frases = this.reloj.cues.filter((c) => c[4] === v), dura = b - a;
    let lista = this.g.cam?.[v];
    if (typeof lista === "string") lista = [lista];
    if (!lista) {
      const n = clamp(Math.round(dura / 6.5), 1, 4), quien = frases.map((c) => this.voz(c[2], c[0] + 0.05)).find(Boolean), foco = this.g.foco && this.visible(this.g.foco, (a + b) / 2) ? this.g.foco : null;
      const otro = quien && Object.keys(this.gente).find((m) => m !== quien && this.visible(m, a) && (this.clave(this.gente[quien], a).mira === m || this.clave(this.gente[m], a).mira === quien));
      const con = quien ? [`medio:${quien}`, `primer:${quien}`, ...(otro ? [`hombro:${otro}>${quien}`, `primer:${otro}`] : [`bajo:${quien}`])] : ["general", ...(foco ? [`medio:${foco}`, `primer:${foco}`] : ["alto"]), "alto"];
      lista = Array.from({ length: n }, (_, i) => con[(i + (quien || !(v % 2) ? 0 : 1) + (quien ? v % 2 : 0)) % con.length]);
      if (v === this.g.v[0] && lista[0] !== "general") lista = ["general", ...lista.slice(0, max(1, n - 1))];
    }
    const cortes = lista.map((_, i) => {
      const ideal = a + (dura * i) / lista.length;
      if (!i) return a;
      const f = frases.map((c) => c[0]).sort((p, q) => abs(p - ideal) - abs(q - ideal))[0];
      return abs(f - ideal) < 1.6 && f > a + 1 ? f : ideal;
    });
    return lista.map((d, i) => [cortes[i], cortes[i + 1] ?? b, d]).filter(([p, q]) => q > p);
  }
  plano(t) {
    const v = clamp(this.reloj.verso(t), this.g.v[0], this.g.v[1]);
    let lista = this.planos.get(v);
    if (!lista) {
      lista = this.montaje(v).map(([a, b, d], i) => ({ a, b, d, i, v }));
      this.planos.set(v, (lista = this.caras(lista, v)));
    }
    const p = lista.findLast((q) => q.a <= t) || lista[0];
    p.eleccion ??= this.encuadre(p);
    return p;
  }
  // Can the face of n be seen from this camera?
  seVe(n, cuadro, { eye, target }) {
    const a = cuadro[n];
    if (!a) return false;
    const dx = eye[0] - a.x, dz = eye[2] - a.z, d = hypot(dx, dz) || 1e-6, vx = target[0] - eye[0], vz = target[2] - eye[2];
    return d < 8 && (dx * sin(a.ry) + dz * cos(a.ry)) / d > 0.15 && (-dx * vx - dz * vz) / d / (hypot(vx, vz) || 1) > 0.8;
  }
  // Whoever speaks is seen speaking: phrases that the shots of the verse leave without a face get a shot of their own
  caras(lista, v) {
    let k = 0;
    for (const c of this.reloj.cues) {
      const [a, b] = c, quien = c[4] === v && b - a > 0.4 ? this.voz(c[2], (a + b) / 2) : null;
      if (!quien) continue;
      let ve = 0, n = 0, largo_ = b - a > 4.5, detalle = false;
      for (let t = a + 0.15; t < b; t += 0.4) {
        const p = lista.findLast((q) => q.a <= t) || lista[0], g = this.cuadro(t);
        p.eleccion ??= this.encuadre(p);
        detalle ||= p.d.startsWith("detalle");
        n++;
        ve += this.seVe(quien, g, this.camara(t, g, p));
      }
      if (ve >= n * (largo_ ? 0.5 : 0.7)) continue;
      // in a long phrase the listeners, or what is told, take the end
      let ini = a - 0.12, fin = b + 0.12;
      if (largo_) fin = a + (b - a) * (detalle ? 0.55 : 0.68);
      const primero = lista[0].a, ultimo = lista.at(-1).b;
      const quedan = [];
      for (const q of lista) {
        if (q.b <= ini || q.a >= fin) quedan.push(q);
        else {
          if (ini - q.a > 1.1) quedan.push({ ...q, b: ini, eleccion: undefined });
          else ini = min(ini, q.a);
          if (q.b - fin > 1.1) quedan.push({ ...q, a: fin, eleccion: undefined });
          else fin = max(fin, q.b);
        }
      }
      quedan.push({ a: max(primero, ini), b: min(ultimo, fin), d: `${(k++ + v) % 2 ? "primer" : "medio"}:${quien}`, i: 9 + k, v });
      lista = quedan.sort((p, q) => p.a - q.a);
    }
    return lista;
  }
  sujeto(d, t, cuadro) {
    const [tipo, quien = ""] = [d.split(":")[0], d.slice(d.indexOf(":") + 1)];
    if (tipo === "detalle") {
      const [x, y, z, r] = quien.split(",").map(Number);
      return { tipo, p: [x, y, z], r, ry: 0 };
    }
    if (tipo === "fijo") {
      const [ex, ey, ez, x, y, z, fov = 40] = quien.split(",").map(Number);
      return { tipo, eye: [ex, ey, ez], p: [x, y, z], fov, ry: 0 };
    }
    const lista = Object.values(cuadro).filter((a) => abs(a.x) < 7 && a.z > -9 && a.z < 5);
    if (tipo === "general" || tipo === "alto" || !d.includes(":")) return { tipo, ...this.grupo(lista) };
    const [a, b] = quien.split(">"), s = cuadro[b || a];
    if (!s) return { tipo: "general", ...this.grupo(lista) };
    const e = this.estatura?.(s.n) || 1, h = (u) => ALTURA[this.accion(s.n, u).clip] || 1.56, u = max(this.ini, t);
    const alto = e * ([0, 1, 2, 3, 4, 5].reduce((q, i) => q + h(max(this.ini, u - i * 0.12)), 0) / 6) + s.y + (s.m ? 0.12 : 0);
    return { tipo, n: s.n, p: [s.x, alto, s.z], ry: s.ry, de: b ? cuadro[a] : null };
  }
  grupo(lista) {
    if (!lista.length) return { p: [0, 1, -1.5], r: 3.4, ry: 0 };
    const f = lista.find((a) => a.n === this.g.foco), xs = lista.map((a) => a.x), zs = lista.map((a) => a.z);
    let x = (min(...xs) + max(...xs)) / 2, z = (min(...zs) + max(...zs)) / 2;
    if (f) (x = x * 0.6 + f.x * 0.4), (z = z * 0.6 + f.z * 0.4);
    return { p: [x, 1.05, z], r: clamp(max(...lista.map((a) => hypot(a.x - x, (a.z - z) * 0.6))) + 0.7, 1.9, 4.6), ry: 0 };
  }
  // The camera of a shot from its angle and distance
  ojo(s, az, k, deriva = 0) {
    const [x, y, z] = s.p, a = az + deriva * 0.07, z1 = 1 - 0.055 * deriva;
    const en = (r, h, dy = 0) => ({ eye: [x + sin(a) * r * k * z1, max(0.35, y + h), z + cos(a) * r * k * z1], target: [x, y + dy, z] });
    switch (s.tipo) {
      case "fijo": return { eye: s.eye.map((q, i) => q + (s.p[i] - q) * 0.05 * deriva), target: s.p, fov: s.fov };
      case "alto": return { ...en(s.r * 1.45 + 2.6, 4.3, -0.5), fov: 42 };
      case "medio": return { ...en(3.1, 0.12, -0.28), fov: 36 };
      case "primer": return { ...en(1.75, 0.05, -0.04), fov: 30 };
      case "bajo": return { ...en(2.7, -0.95, -0.12), fov: 40 };
      case "detalle": return { ...en(s.r, s.r * 0.42), fov: 38 };
      case "hombro": {
        const d = s.de;
        if (!d) return { ...en(2.4, 0.1, -0.15), fov: 36 };
        const l = hypot(x - d.x, z - d.z) || 1, ux = (x - d.x) / l, uz = (z - d.z) / l, q = az < 0 ? -1 : 1, atras = 0.95 * k;
        return { eye: [d.x - ux * atras - uz * 0.52 * q, max(1.55, y + 0.12), d.z - uz * atras + ux * 0.52 * q], target: [x - uz * 0.1 * q, y - 0.12, z + ux * 0.1 * q], fov: 36 - 4 * clamp(l - 2) };
      }
      default: return { ...en(s.r * 1.55 + 2.2, 0.85, -0.15), fov: 42 };
    }
  }
  // Try angles around the subject and keep the clearest one
  encuadre(p) {
    const mitad = [p.a + 0.2, (p.a + p.b) / 2, p.b - 0.2], cuadros = mitad.map((t) => this.cuadro(t)), sujetos = cuadros.map((c, i) => this.sujeto(p.d, mitad[i], c));
    const masas = cuadros.map((c, i) => (this.g.tropas || []).flatMap((q) => this.tropa(q, mitad[i], c)));
    const s = sujetos[1], lado = (p.v + p.i) % 2 ? 1 : -1;
    const abiertos = ["general", "alto", "detalle"].includes(s.tipo), hombro = s.tipo === "hombro" && s.de;
    if (s.tipo === "fijo") return { g: 0, k: 1, mal: 0 };
    const hablan = mitad.map((t) => this.habla(t));
    const giros = hombro ? [lado, -lado] : abiertos ? [0.22, -0.22, 0.45, -0.45, 0, 0.75, -0.75, 1.05, -1.05].map((a) => a * lado) : [0.5, -0.5, 0.25, 0.85, -0.85, 1.2, -1.2, 0, 1.6, -1.6].map((a) => a * lado);
    let mejor = null, nota = 1e9;
    giros.forEach((g, i) => {
      for (const k of hombro ? [1, 1.35, 0.5, 1.8] : [1, 0.82, 1.22, 0.66]) {
        let mal = i * 0.32 + abs(k - 1) * 2.4;
        sujetos.forEach((su, j) => {
          if (mal > nota) return; // already worse than the best one
          const az = hombro ? g : (abiertos ? 0 : s.ry) + g, { eye, target } = this.ojo(su, az, k);
          if (!vista(this.solids, eye, target)) mal += 30;
          if (su.n && hablan[j] === su.n && cos(atan2(eye[0] - su.p[0], eye[2] - su.p[2]) - su.ry) < 0.4) mal += 14;
          for (const o of this.solids) if (eye[1] < o.tall + 0.1 && huella(o, eye[0], eye[2])[0] < 0.25) mal += 40;
          if (this.g.en.match(/^(corredor|sala|casa|molino|templo)$/) && eye[2] < -2.2) mal += 12;
          if (/^(corredor|sala|casa|molino|templo)$/.test(this.g.en) || this.g.op?.dentro) mal += 7 * clamp(target[2] - eye[2] + 0.4);
          for (const a of Object.values(cuadros[j])) {
            const de = hypot(a.x - eye[0], a.z - eye[2]), quien = a.n === su.n || (hombro && a.n === su.de.n);
            if (!quien && de < 0.75) mal += 25;
            if (quien || abiertos) continue;
            // people between the camera and the subject
            const lx = target[0] - eye[0], lz = target[2] - eye[2], l2 = lx * lx + lz * lz, u = ((a.x - eye[0]) * lx + (a.z - eye[2]) * lz) / l2;
            if (u > 0.05 && u < 0.93) mal += 9 * clamp(1 - hypot(eye[0] + lx * u - a.x, eye[2] + lz * u - a.z) / 0.55);
          }
          for (const f of this.fauna) if (f.lleva !== su.n) {
            const b = this.bestia(f, mitad[j]);
            if (hypot(b.x - eye[0], b.z - eye[2]) < 1.3) mal += 20;
          }
          for (const [, , x, z] of masas[j]) if (eye[1] < 2.3 && estorba(eye, target, x, z)) mal += 5;
        });
        if (mal < nota) (nota = mal), (mejor = { g: hombro ? g : (abiertos ? 0 : s.ry) + g, k, mal });
      }
    });
    return mejor;
  }
  camara(t, cuadro, p = this.plano(t)) {
    const s = this.sujeto(p.d, t, cuadro);
    return { ...this.ojo(s, p.eleccion.g, p.eleccion.k, s.tipo === "hombro" ? 0 : clamp((t - p.a) / max(2, p.b - p.a))), sujeto: s, plano: p };
  }
}
