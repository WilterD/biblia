// Judges 6:25-27, the night in which Gideon and ten men pull down the altar of Baal. Rules and physics only, nothing is drawn here.
// Three things obey their weight: the image (a post that is pulled until it passes its balance), the pole of Asherah, and the loose stones.
import { noise } from "./jueces-decorados.js";
const { min, max, sin, cos, abs, floor, round, hypot, PI } = Math;
const G = 9.8;
export const ALTAR = [0, -3.2, 1.25], NUEVO = [-3.1, -2.3, 1, 0.2], BAAL = [0, -5], ASERA = [2.2, -3.4];
// the steps of the mission, in their order
export const PASO = { atar: 0, tirar: 1, altar: 2, asera: 3, edificar: 4, madera: 5, poner: 6, encender: 7 };
// The patrol of the village: every so many seconds somebody goes by with a torch, and there must be no noise
export const RONDA = 15, AVISA = 8.6, PASA = [10, 14.4];
const sillares = ([x, z, s, y0 = 0]) => Array.from({ length: 24 }, (_, i) => {
  const r = floor(i / 8), c = floor((i % 8) / 2), q = i % 2 ? 1 : -1;
  return { p: [x + (c - 1.5) * 0.4 * s, y0 + r * 0.27 * s + 0.13 * s, z + q * 0.26 * s], m: [0.195 * s, 0.13 * s, 0.25 * s] };
});

export class Obra {
  constructor() {
    Object.assign(this, { t: 0, paso_: 0, baal: 0, wBaal: 0, cae: false, roto: false, asera: 0, wAsera: 0, talada: false, golpe: 0, puestas: [], sucesos: [], lena: false, arde: null, ruido: 0 });
    this.piedras = sillares(ALTAR).map((b) => ({ ...b, v: [0, 0, 0], r: [0, 0, 0], w: [0, 0, 0], suelta: false, quieta: true }));
    this.trozos = [];
    this.nuevo = sillares(NUEVO);
  }
  suceso(que, p) {
    this.sucesos.push({ que, t: this.t, p });
  }
  // somebody is near: warn first, and then danger
  get hora() {
    return this.t % RONDA;
  }
  get avisa() {
    return this.hora > AVISA && this.hora < PASA[0];
  }
  get vigila() {
    return this.hora >= PASA[0] && this.hora < PASA[1];
  }
  lanzar(b, k, fuerza = 1) {
    b.suelta = true;
    b.quieta = false;
    b.v = [(noise(k) - 0.5) * 3.4 * fuerza, 1.1 + 1.7 * noise(k + 9) * fuerza, (noise(k + 21) - 0.62) * 2.6 * fuerza];
    b.w = [(noise(k + 3) - 0.5) * 9, (noise(k + 5) - 0.5) * 5, (noise(k + 7) - 0.5) * 9];
  }
  // a blow (or a pull) of step k, the n-th of `de`
  dar(k, n, de) {
    this.golpe = 1;
    if (k === PASO.tirar) (this.wBaal += 0.55), n >= de && (this.cae = true);
    if (k === PASO.altar) {
      // the uppermost stones go first
      const quedan = this.piedras.filter((b) => !b.suelta).reverse(), cuantas = n >= de ? quedan.length : Math.ceil(quedan.length / (de - n + 1));
      quedan.slice(0, cuantas).forEach((b, i) => this.lanzar(b, n * 31 + i * 7));
      // whatever was resting on them falls as well
      for (const b of [...this.piedras, ...this.trozos]) if (b.suelta) b.quieta = false;
      this.suceso("piedra", [ALTAR[0], 0.6, ALTAR[1]]);
    }
    if (k === PASO.asera) (this.wAsera += 0.35), n >= de && (this.talada = true);
    if (k === PASO.edificar) while (this.puestas.length < Math.ceil((24 * n) / de)) this.puestas.push(this.t + 0.09 * (this.puestas.length % 4));
  }
  // caught in the middle of the noise: the men let go
  soltar() {
    if (!this.cae) this.wBaal = -0.4;
  }
  // height of the ground under a stone: the earth, or what already rests there
  suelo(b) {
    let y = 0;
    for (const q of [...this.piedras, ...this.trozos]) if (q !== b && q.suelta !== false && q.quieta && abs(q.p[0] - b.p[0]) < 0.24 && abs(q.p[2] - b.p[2]) < 0.24) y = max(y, q.p[1] + q.m[1] * 0.8);
    for (const q of this.piedras) if (!q.suelta && q !== b && abs(q.p[0] - b.p[0]) < q.m[0] && abs(q.p[2] - b.p[2]) < q.m[2]) y = max(y, q.p[1] + q.m[1]);
    return min(y, 0.62);
  }
  caer(b, dt) {
    if (b.quieta) return;
    b.v[1] -= G * dt;
    for (let i = 0; i < 3; i++) (b.p[i] += b.v[i] * dt), (b.r[i] += b.w[i] * dt);
    const alto = this.suelo(b) + min(...b.m) + 0.35 * (b.m[1] - min(...b.m));
    if (b.p[1] > alto || b.v[1] > 0) return;
    b.p[1] = alto;
    if (b.v[1] < -1.6) this.suceso("bota", b.p);
    b.v = [b.v[0] * 0.55, -b.v[1] * 0.26, b.v[2] * 0.55];
    b.w = b.w.map((w) => w * 0.5);
    // it lies down on its nearest face
    for (const i of [0, 2]) b.r[i] += (round(b.r[i] / PI) * PI - b.r[i]) * 0.35;
    if (hypot(...b.v) < 0.5) (b.quieta = true), (b.r[0] = round(b.r[0] / PI) * PI), (b.r[2] = round(b.r[2] / PI) * PI);
  }
  paso(dt) {
    this.t += dt;
    this.golpe *= Math.exp(-dt * 6);
    this.sucesos = this.sucesos.filter((s) => this.t - s.t < 1);
    // the image: it swings back while it is only pulled, and falls by itself beyond its balance
    if (!this.roto) {
      if (this.cae) this.wBaal += ((1.5 * G) / 2.4) * sin(max(0.12, this.baal)) * dt;
      else this.wBaal += (-26 * this.baal - 5 * this.wBaal) * dt;
      this.baal = max(0, this.baal + this.wBaal * dt);
      if (this.baal > 1.02) {
        this.roto = true;
        this.suceso("choca", [0, 1.1, -3.4]);
        for (let i = 0; i < 16; i++) {
          const s = i / 16, b = { p: [(noise(i) - 0.5) * 0.5, 1.15 + 0.5 * (1 - s), -4.5 + 2.1 * s], m: [0.07 + 0.09 * noise(i + 4), 0.06 + 0.06 * noise(i + 5), 0.07 + 0.09 * noise(i + 6)], r: [i, i * 2, 0], suelta: true };
          this.lanzar(b, i + 100, 0.9);
          b.v[2] += 1.1;
          this.trozos.push(b);
        }
        // the blow of the image already loosens the top of the altar
        this.piedras.slice(-3).forEach((b, i) => this.lanzar(b, 200 + i));
      }
    }
    if (this.talada) this.wAsera += ((1.5 * G) / 2.3) * sin(max(0.1, this.asera)) * dt;
    else this.wAsera += (-60 * this.asera - 7 * this.wAsera) * dt;
    this.asera = max(0, this.asera + this.wAsera * dt);
    if (this.asera > 1.5) {
      if (this.wAsera > 1) this.suceso("bota", [ASERA[0] + 1, 0.1, ASERA[1]]);
      this.asera = 1.5;
      this.wAsera *= -0.24;
    }
    for (const b of this.piedras) this.caer(b, dt);
    for (const b of this.trozos) this.caer(b, dt);
  }
  // where a stone of the new altar is: it comes down on its place
  puesta(i) {
    const s = this.t - this.puestas[i];
    return this.puestas[i] === undefined || s < 0 ? null : max(0, 0.45 - 4.9 * s * s);
  }
}
