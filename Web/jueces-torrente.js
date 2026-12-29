// Judges 4:14 and 5:21: Deborah gives the order when the chariots are in the bed of the Kishon. Only rules; nothing is drawn here.
const { min, max } = Math;
export const CAUCE = [-5.7, -1.9]; // the river, seen from the bank where Deborah stands
export const OLEADAS = [{ n: 1, v: 3.4 }, { n: 2, v: 4 }, { n: 2, v: 4.8, fila: 0.9 }, { n: 3, v: 5 }, { n: 3, v: 5.8, fila: 0.7 }];
export const TERRENO = 3; // times that they may cross
export class Torrente {
  constructor() {
    Object.assign(this, { t: 0, oleada: 0, terreno: TERRENO, estado: "juega", sucesos: [], barridos: 0 });
    this.preparar();
  }
  preparar() {
    const { n, fila = 0 } = OLEADAS[this.oleada];
    this.carros = Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 3.3, z: -17 - fila * i, metros: 0, hace: "viene", desde: this.t }));
    this.crecida = null; // second in which the flood came down
    this.pausa = 0;
  }
  suceso(que) {
    this.sucesos.push({ que, t: this.t });
  }
  dentro(c) {
    return c.z > CAUCE[0] && c.z < CAUCE[1];
  }
  // da: Deborah gives the order in this instant
  paso(dt, { da = false } = {}) {
    this.t += dt;
    this.sucesos = this.sucesos.filter((s) => this.t - s.t < 1);
    if (this.estado !== "juega") return;
    const { v } = OLEADAS[this.oleada], vivos = this.carros.filter((c) => c.hace === "viene");
    if (da && this.crecida === null && vivos.length) {
      this.crecida = this.t;
      this.suceso("orden");
      this.dentroTodos = vivos.every((c) => this.dentro(c));
    }
    const u = this.crecida === null ? -1 : this.t - this.crecida;
    this.ola = u >= 0 && u < 2 ? -15 + 15 * u : null; // where the head of the flood is
    for (const c of vivos) {
      if (this.ola !== null && this.ola > c.x - 0.5 && this.ola < c.x + 2.5 && this.dentro(c)) {
        c.hace = "arrastrado";
        c.desde = this.t;
        this.barridos++;
        this.suceso("barre");
        continue;
      }
      // the wheels sink in the bed; when the water is coming they no longer advance
      const s = v * (this.dentro(c) ? (u >= 0 ? 0.08 : 0.4) : 1) * dt;
      c.z += s;
      c.metros += s;
      if (c.z > 0.2) {
        c.hace = "cruza";
        c.desde = this.t;
        this.cruzaron = true;
        this.suceso("cruza");
      }
    }
    for (const c of this.carros) if (c.hace === "cruza") (c.z += v * dt), (c.metros += v * dt);
    if (!this.carros.some((c) => c.hace === "viene")) {
      this.pausa += dt;
      if (this.pausa < 2.4) return;
      if (this.cruzaron) this.terreno--;
      this.cruzaron = false;
      if (this.terreno <= 0) return void ((this.estado = "derrota"), this.suceso("derrota"));
      if (++this.oleada >= OLEADAS.length) return void ((this.estado = "victoria"), (this.oleada = OLEADAS.length - 1), this.suceso("victoria"));
      this.preparar();
    }
  }
  pensar() {
    const c = this.carros.filter((c) => c.hace === "viene");
    return { da: c.length > 0 && c.every((q) => q.z > CAUCE[0] + 0.3 && q.z < CAUCE[1]) };
  }
}
