// Judges 6:38, "he wrung the fleece and drew the dew from it, a bowl full of water". Only rules and physics, nothing is drawn here.
// The fleece hangs from the hands like a pendulum. Closing the hands wrings out the water of the fold that is held; to get more, the hands
// have to open and take another fold. The drops fall by their weight: only those that meet the bowl count.
import { noise } from "./jueces-decorados.js";
const { min, max, sin, cos, abs } = Math;
export const LARGO = 0.36, ALTO = 1.0, BORDE = 0.6, RADIO = 0.17, GOTA = 0.0125, LANA = 1.8, SECO = 1.1;

export class Vellon {
  constructor() {
    Object.assign(this, { t: 0, fase: "suelo", estado: "juega", desde: 0, toca: 0, mano: 0, pliegue: 1, lana: LANA, tazon: 0, perdida: 0, x: 0.3, vx: 0, th: 0, w: 0, debe: 0, n: 0, gotas: [], manchas: [], sucesos: [] });
  }
  suceso(que) {
    this.sucesos.push({ que, t: this.t });
  }
  // where the lower end of the fleece is
  get punta() {
    return this.x + LARGO * sin(this.th);
  }
  paso(dt, { aprieta = false, dx = 0 } = {}) {
    this.t += dt;
    this.sucesos = this.sucesos.filter((s) => this.t - s.t < 1);
    if (this.estado !== "juega") return;
    if (this.fase === "suelo") {
      this.toca = aprieta ? this.toca + dt / SECO : max(0, this.toca - dt);
      if (this.toca >= 1) (this.fase = "exprime"), (this.desde = this.t), this.suceso("seco"), (this.suelta = true);
      return;
    }
    if (this.suelta && !aprieta) this.suelta = false; // the key that touched the ground does not wring yet
    const cierra = aprieta && !this.suelta && this.fase === "exprime", antes = this.mano;
    this.mano = min(1, max(0, this.mano + (cierra ? 2.6 : -3.4) * dt));
    if (antes < 0.3 && this.mano >= 0.3) this.suceso("aprieta"), (this.w += this.n % 2 ? 0.8 : -0.8);
    if (this.mano < 0.25) this.pliegue = min(1, this.pliegue + 2.2 * dt);
    // the hands move the fleece, and the fleece swings behind them
    const v0 = this.vx;
    this.vx += (dx * 0.85 - this.vx) * min(1, dt * 7);
    this.x = min(0.62, max(-0.62, this.x + this.vx * dt));
    this.w += (-(9.8 / LARGO) * sin(this.th) * 0.6 - 2.1 * this.w - ((this.vx - v0) / max(dt, 1e-3)) * 1.1) * dt;
    this.th += this.w * dt;
    // the water: much while the fold is full, and almost nothing when it has been wrung
    if (this.fase === "exprime") {
      const sale = min(this.lana, (this.mano > 0.3 ? 0.34 * this.mano * this.pliegue ** 1.3 : 0) * dt);
      this.lana -= sale;
      this.pliegue = max(0, this.pliegue - sale * 4.2);
      for (this.debe += sale; this.debe >= GOTA; this.debe -= GOTA) {
        const k = ++this.n;
        this.gotas.push({ x: this.punta + 0.1 * (noise(k) - 0.5), z: 0.1 * (noise(k + 50) - 0.5), y: ALTO - LARGO * cos(this.th), vx: LARGO * this.w * 0.6 + 0.12 * (noise(k + 9) - 0.5), vy: -0.25 });
      }
    }
    this.gotas = this.gotas.filter((g) => {
      const y = g.y;
      g.vy -= 9.8 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      if (y >= BORDE && g.y < BORDE && Math.hypot(g.x, g.z) < RADIO) {
        this.tazon = min(1, this.tazon + GOTA);
        this.suceso("gota");
        return false;
      }
      if (g.y > 0.02) return true;
      this.perdida += GOTA;
      this.manchas.push([g.x, g.z]);
      return false;
    });
    if (this.fase === "exprime" && this.tazon >= 1) (this.fase = "lleno"), (this.desde = this.t), this.suceso("lleno");
    else if (this.fase === "exprime" && this.lana < GOTA && !this.gotas.length) this.estado = "derrota";
    if (this.fase === "lleno" && this.t - this.desde > 2.6) this.estado = "victoria";
  }
  // plays alone: for the tests, and for whoever only wants to watch
  pensar() {
    if (this.fase === "suelo") return { aprieta: true };
    const lejos = this.punta, dx = abs(this.x) > 0.03 ? -Math.sign(this.x) * min(1, abs(this.x) * 5) : 0;
    this.abre = this.abre ? this.pliegue < 0.95 : this.pliegue < 0.3;
    return { dx, aprieta: !this.abre && abs(lejos) < RADIO * 0.8 && abs(this.x) < 0.1 };
  }
}
