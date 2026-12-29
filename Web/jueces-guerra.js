// Judges: the battles that are played. Only positions, blows and wounds; nothing is drawn here, so it can be tested alone.
// The enemy always announces a blow before it lands, and no more than two strike at the hero at the same time.
import { clamp, fuera, enRuta, Mapa } from "./jueces-escena.js";
import { noise } from "./jueces-decorados.js";
const { PI, sin, cos, hypot, atan2, min, max, abs } = Math;

export const VIDA = 6, GOLPE = 0.62, IMPACTO = 0.29, AVISO = 0.8, CAIDA = 2.6;
export const giro = (a, b) => ((b - a + PI * 3) % (PI * 2)) - PI;
const lejos = (a, b) => hypot(a.x - b.x, a.z - b.z);

export class Guerra {
  // derriba: what has to be torn down as well, [{ x, z, n }]; entran: where the enemy comes from
  // huyen: { x, z, dejan }: part of the enemy runs for a way out; if more than `dejan` reach it, the battle is lost
  // op: { enemigos, juntos, aliados, aguanta, campo:[x0,x1,z0,z1], alcance, fuerza }
  constructor(op, solids, [x, z]) {
    this.op = { enemigos: 9, juntos: 3, aliados: 2, campo: [-8.5, 8.5, -6.5, 5.5], alcance: 1.6, fuerza: 1, ...op };
    this.solids = solids;
    this.mapa = new Mapa(solids);
    this.t = 0;
    this.caidos = 0;
    this.salidos = 0;
    this.escapan = 0;
    this.sucesos = [];
    this.estado = "pelea"; // pelea | victoria | resiste | derrota
    this.heroe = this.cuerpo("heroe", x, z, PI, VIDA);
    this.aliados = Array.from({ length: this.op.aliados }, (_, i) => this.cuerpo("aliado", ...fuera(solids, x + (i % 2 ? 1.7 : -1.7), z + 0.7), PI, 99, i));
    // figures of the enemy: one more than those who fight, so that the fallen stay a moment on the ground
    this.enemigos = Array.from({ length: this.op.juntos + 2 }, (_, i) => ({ ...this.cuerpo("enemigo", 0, -99, 0, 0, i), fuera: true }));
    this.automatico = false;
    this.ruinas = (this.op.derriba || []).map((r) => ({ ...r, vida: 5, golpe: -9 }));
  }
  cuerpo(bando, x, z, ry, vida, i = 0) {
    return { bando, i, x, z, ry, vida, hace: "libre", desde: 0, metros: 0, rapidez: 0, golpes: 0, dado: false, espera: 0.8 + noise(i * 5 + 3), fuera: false };
  }
  suceso(que, a) {
    this.sucesos.push({ que, x: a.x, z: a.z, t: this.t });
  }
  pasar(a, hace) {
    a.hace = hace;
    a.desde = this.t;
    a.dado = false;
  }
  lleva(a) {
    return this.t - a.desde;
  }
  get quedan() {
    return this.op.enemigos - this.caidos;
  }
  vivos() {
    return this.enemigos.filter((e) => !e.fuera && e.hace !== "cae");
  }
  // Those who come in: from the edges of the field, never on top of the hero
  entrar() {
    const vivos = this.vivos().length;
    if (vivos >= this.op.juntos || (!this.op.aguanta && this.salidos >= this.op.enemigos)) return;
    // each wave waits until the previous one is almost over
    if (this.salidos && vivos > 1 && this.salidos % this.op.juntos === 0) return;
    const e = this.enemigos.find((q) => q.fuera);
    if (!e) return;
    const [x0, x1, z0, z1] = this.op.campo, n = this.salidos, h = this.heroe;
    let mejor = null, d = -1;
    const { entran } = this.op;
    for (let k = 0; k < 7; k++) {
      const u = noise(n * 7 + k * 3 + 1), p = entran ? entran[(n + k) % entran.length] : k % 3 === 0 ? [x0, z0 + (z1 - z0) * 0.6 * u] : k % 3 === 1 ? [x1, z0 + (z1 - z0) * 0.6 * u] : [x0 + (x1 - x0) * u, z0];
      const [x, z] = fuera(this.solids, ...p), l = min(9, hypot(x - h.x, z - h.z)) + noise(n + k);
      if (l > d) (d = l), (mejor = [x, z]);
    }
    const jefe = !this.op.aguanta && n === this.op.enemigos - 1;
    Object.assign(e, this.cuerpo("enemigo", ...mejor, atan2(h.x - mejor[0], h.z - mejor[1]), jefe ? 4 : 2, e.i), { jefe, espera: 0.5 + noise(n + 9), huye: !!this.op.huyen && !jefe && n % 3 === 1, ruta: null, lado: noise(n + 4) > 0.5 ? 1 : -1 });
    this.salidos++;
  }
  mover(a, dx, dz, v, dt, mira) {
    const l = hypot(dx, dz);
    let x = a.x, z = a.z;
    if (l > 1e-4 && v > 0) (x += (dx / l) * v * dt), (z += (dz / l) * v * dt);
    const [x0, x1, z0, z1] = this.op.campo;
    [x, z] = fuera(this.solids, clamp(x, x0, x1), clamp(z, z0, z1));
    const s = hypot(x - a.x, z - a.z);
    a.metros += s;
    a.rapidez += (s / max(dt, 1e-3) - a.rapidez) * min(1, dt * 14);
    a.x = x;
    a.z = z;
    const q = mira ?? (l > 1e-4 ? atan2(dx, dz) : a.ry);
    a.ry += giro(a.ry, q) * min(1, dt * 12);
  }
  // Bodies do not pass through each other
  separar() {
    const todos = [this.heroe, ...this.aliados, ...this.vivos()];
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < todos.length; i++)
        for (let j = i + 1; j < todos.length; j++) {
          const a = todos[i], b = todos[j], d = lejos(a, b) || 1e-3, falta = 0.74 - d;
          if (falta <= 0) continue;
          const wa = a === this.heroe ? 0.25 : 0.5, nx = (b.x - a.x) / d || 1, nz = (b.z - a.z) / d;
          (a.x -= nx * falta * wa), (a.z -= nz * falta * wa), (b.x += nx * falta * (1 - wa)), (b.z += nz * falta * (1 - wa));
        }
      for (const a of todos) [a.x, a.z] = fuera(this.solids, a.x, a.z);
    }
  }
  blanco(a, lista, alcance = 99) {
    return lista.filter((e) => lejos(a, e) < alcance).sort((p, q) => lejos(a, p) - lejos(a, q))[0];
  }
  herir(e, cuanto, de) {
    e.vida -= cuanto;
    const d = lejos(e, de) || 1;
    [e.x, e.z] = fuera(this.solids, e.x + ((e.x - de.x) / d) * 0.28, e.z + ((e.z - de.z) / d) * 0.28);
    if (e.vida <= 0) {
      this.pasar(e, "cae");
      this.caidos++;
      this.suceso("cae", e);
    } else {
      this.pasar(e, "tocado");
      this.suceso("acierto", e);
    }
  }
  // orders: { dx, dz, corre, ataca, cubre } in directions of the field
  paso(dt, orden = {}) {
    if (this.estado !== "pelea") return;
    this.t += dt;
    this.sucesos = this.sucesos.filter((s) => this.t - s.t < 0.7);
    this.entrar();
    if (this.automatico) orden = this.pensar();
    this.moverHeroe(dt, orden);
    for (const e of this.enemigos) if (!e.fuera) this.moverEnemigo(e, dt);
    for (const a of this.aliados) this.moverAliado(a, dt);
    this.separar();
    if (this.heroe.vida <= 0 && this.heroe.hace === "cae" && this.lleva(this.heroe) > 1.6) this.estado = "derrota";
    else if (this.escapan > (this.op.huyen?.dejan ?? 99)) this.estado = "derrota";
    else if (this.op.aguanta && this.t >= this.op.aguanta && this.heroe.vida > 0) this.estado = "resiste";
    else if (!this.op.aguanta && this.caidos >= this.op.enemigos && this.ruinas.every((r) => r.vida <= 0) && this.enemigos.every((e) => e.fuera || this.lleva(e) > 1.2)) this.estado = "victoria";
  }
  moverHeroe(dt, o) {
    const h = this.heroe, u = this.lleva(h);
    if (h.hace === "cae") return void (h.rapidez = 0);
    if (h.hace === "tocado") {
      if (u > 0.36) this.pasar(h, "libre");
      return this.mover(h, 0, 0, 0, dt, h.ry);
    }
    if (h.hace === "golpea") {
      const e = this.blanco(h, this.vivos(), 2.7), ruina = !e && this.ruinas.find((r) => r.vida > 0 && lejos(h, r) < this.op.alcance + 0.7), a = e || ruina, mira = a ? atan2(a.x - h.x, a.z - h.z) : h.ry;
      // a short step carries the blow to whoever is just out of reach
      this.mover(h, sin(mira), cos(mira), u < IMPACTO && e && lejos(h, e) > 1.05 ? 2.6 : 0, dt, mira);
      if (!h.dado && u >= IMPACTO) {
        h.dado = true;
        let alguno = false;
        for (const q of this.vivos()) if (lejos(h, q) < this.op.alcance && abs(giro(h.ry, atan2(q.x - h.x, q.z - h.z))) < 1.05) (alguno = true), this.herir(q, this.op.fuerza, h);
        if (!alguno) {
          const r = this.ruinas.find((r) => r.vida > 0 && lejos(h, r) < this.op.alcance + 0.7);
          if (r) (r.vida -= this.op.fuerza), (r.golpe = this.t), this.suceso(r.vida > 0 ? "madera" : "derrumba", r);
          else this.suceso("aire", h);
        }
      }
      if (o.ataca && u > 0.3) h.pide = true;
      if (u > GOLPE) {
        this.pasar(h, "libre");
        if (h.pide) this.atacar(h);
      }
      return;
    }
    if (o.ataca) return this.atacar(h);
    if (o.cubre) {
      if (h.hace !== "cubre") this.pasar(h, "cubre");
      const e = this.blanco(h, this.vivos().filter((q) => q.contra === h && q.hace === "avisa"), 3) || this.blanco(h, this.vivos(), 3);
      return this.mover(h, o.dx || 0, o.dz || 0, o.dx || o.dz ? 0.9 : 0, dt, e ? atan2(e.x - h.x, e.z - h.z) : h.ry);
    }
    if (h.hace === "cubre") this.pasar(h, "libre");
    this.mover(h, o.dx || 0, o.dz || 0, o.dx || o.dz ? (o.corre ? 3.9 : 2.5) : 0, dt);
  }
  atacar(h) {
    this.pasar(h, "golpea");
    h.pide = false;
    h.golpes++;
  }
  moverEnemigo(e, dt) {
    const u = this.lleva(e), h = this.heroe;
    if (e.hace === "cae") {
      e.rapidez = 0;
      if (u > CAIDA) e.fuera = true;
      return;
    }
    if (e.hace === "tocado") {
      if (u > 0.45) this.pasar(e, "libre"), (e.espera = 0.35 + 0.5 * noise(this.t * 9 + e.i));
      return this.mover(e, 0, 0, 0, dt, e.ry);
    }
    if (e.hace === "aturdido") {
      if (u > 1.3) this.pasar(e, "libre"), (e.espera = 0.5);
      return this.mover(e, 0, 0, 0, dt, e.ry);
    }
    // each of the allies keeps one enemy busy; the others look for the hero
    if (!e.contra || e.contra.hace === "cae" || (e.hace === "libre" && noise(e.i + Math.floor(this.t / 4)) > 0.75)) {
      const ocupa = this.aliados.find((a) => !this.vivos().some((q) => q !== e && q.contra === a) && lejos(a, e) < 5);
      e.contra = ocupa && this.vivos().filter((q) => q !== e && q.contra === h).length ? ocupa : h;
    }
    // who only wants to cross does not stop to fight, unless the hero is in the way
    if (e.huye && e.hace === "libre" && !(lejos(e, h) < 1.5 && e.espera <= 0)) {
      const { huyen } = this.op;
      e.espera -= dt;
      if (lejos(e, huyen) < 0.7) {
        e.fuera = true;
        this.escapan++;
        this.caidos++;
        return this.suceso("escapa", e);
      }
      return this.acercar(e, huyen, dt, 1.6);
    }
    const b = e.contra, d = lejos(e, b), mira = atan2(b.x - e.x, b.z - e.z);
    if (e.hace === "avisa") {
      this.mover(e, sin(mira), cos(mira), d > 1.25 ? 1.5 : 0, dt, mira);
      if (u >= AVISO) this.pasar(e, "golpea");
      return;
    }
    if (e.hace === "golpea") {
      this.mover(e, sin(mira), cos(mira), u < 0.14 && d > 1.0 ? 2.4 : 0, dt, e.ry);
      if (!e.dado && u >= 0.16) {
        e.dado = true;
        if (d < 1.65 && abs(giro(e.ry, mira)) < 0.9) this.recibir(b, e);
      }
      if (u > 0.75) this.pasar(e, "libre"), (e.espera = 0.9 + 0.9 * noise(this.t * 7 + e.i));
      return;
    }
    e.espera -= dt;
    const turnos = this.vivos().filter((q) => q.contra === h && (q.hace === "avisa" || q.hace === "golpea")).length;
    if (d > 2.7) return this.acercar(e, b, dt);
    if (e.espera <= 0 && (b !== h || (turnos < (this.op.aguanta ? 2 : 1 + (this.caidos > 3)) && h.hace !== "cae"))) return this.pasar(e, "avisa");
    // wait for a turn, circling at the reach of a spear
    const r = d < 1.9 ? -0.8 : d > 2.3 ? 0.6 : 0;
    this.mover(e, sin(mira) * r + cos(mira) * 0.7 * e.lado, cos(mira) * r - sin(mira) * 0.7 * e.lado, 0.8, dt, mira);
  }
  acercar(a, b, dt, v = 3) {
    // around the walls: the route is asked again now and then
    if (!a.ruta || this.t - a.pide > 0.8) (a.ruta = this.mapa.ruta([a.x, a.z], [b.x, b.z])), (a.pide = this.t), (a.anda = 0);
    a.anda += v * dt;
    const [x, z] = enRuta(a.ruta, a.anda + 0.5);
    this.mover(a, x - a.x, z - a.z, v, dt);
  }
  recibir(b, e) {
    if (b !== this.heroe) {
      if (b.hace === "libre") this.pasar(b, "cubre");
      return this.suceso("escudo", b);
    }
    if (b.hace === "cae" || this.t < (b.salvo || 0)) return;
    if (b.hace === "cubre" && abs(giro(b.ry, atan2(e.x - b.x, e.z - b.z))) < 1.3) {
      // the shield raised at the last moment leaves the enemy open
      const justo = this.lleva(b) < 0.34;
      this.pasar(e, justo ? "aturdido" : "tocado");
      this.paradas = (this.paradas || 0) + 1;
      return this.suceso(justo ? "justo" : "escudo", b);
    }
    b.vida--;
    b.salvo = this.t + 1;
    this.suceso("herida", b);
    this.pasar(b, b.vida <= 0 ? "cae" : "tocado");
  }
  moverAliado(a, dt) {
    const u = this.lleva(a), e = this.blanco(a, this.vivos().filter((q) => q.contra === a)) || this.blanco(a, this.vivos(), 5);
    if (a.hace === "cubre") {
      if (u > 0.6) this.pasar(a, "libre");
      return this.mover(a, 0, 0, 0, dt, a.ry);
    }
    if (a.hace === "golpea") {
      if (!a.dado && u >= IMPACTO) {
        a.dado = true;
        if (e && lejos(a, e) < 1.7) this.herir(e, 0.5, a);
      }
      if (u > GOLPE) this.pasar(a, "libre"), (a.espera = 2 + 1.2 * noise(this.t * 5 + a.i));
      return this.mover(a, 0, 0, 0, dt, e ? atan2(e.x - a.x, e.z - a.z) : a.ry);
    }
    a.espera -= dt;
    if (!e) {
      // nobody near: stay beside the hero
      const h = this.heroe, x = h.x + (a.i % 2 ? 1.8 : -1.8), z = h.z + 1.1, d = hypot(x - a.x, z - a.z);
      return this.mover(a, x - a.x, z - a.z, d > 0.5 ? min(3, d * 1.6) : 0, dt, d > 0.5 ? undefined : PI);
    }
    const d = lejos(a, e), mira = atan2(e.x - a.x, e.z - a.z);
    if (d > 1.35) return d > 3 ? this.acercar(a, e, dt) : this.mover(a, e.x - a.x, e.z - a.z, 1.7, dt);
    if (a.espera <= 0) return this.pasar(a, "golpea");
    this.mover(a, 0, 0, 0, dt, mira);
  }
  // The hero fights alone: for those who prefer to watch, and for the tests
  pensar() {
    const h = this.heroe, vivos = this.vivos(), urge = this.blanco(this.op.huyen || h, vivos.filter((q) => q.huye)), e = urge && !vivos.some((q) => !q.huye && lejos(q, h) < 1.6) ? urge : this.blanco(h, vivos);
    const golpe = vivos.find((q) => q.contra === h && lejos(q, h) < 2.2 && ((q.hace === "avisa" && this.lleva(q) > AVISO - 0.2) || (q.hace === "golpea" && !q.dado)));
    if (golpe && h.hace !== "golpea") return { cubre: true };
    if (!e) {
      const r = this.blanco(h, this.ruinas.filter((r) => r.vida > 0));
      if (!r) return {};
      if (lejos(h, r) < this.op.alcance + 0.6) return { ataca: h.hace !== "golpea" };
      if (h.meta !== r) (h.meta = r), (h.camino = this.mapa.ruta([h.x, h.z], [r.x, r.z])), (h.mapeado = this.t);
      const [x, z] = enRuta(h.camino, 2.5 * (this.t - h.mapeado) + 0.6);
      return { dx: x - h.x, dz: z - h.z };
    }
    h.meta = null;
    if (lejos(h, e) < this.op.alcance + 0.1) return { ataca: h.hace !== "golpea" };
    if (lejos(h, e) < 3) return { dx: e.x - h.x, dz: e.z - h.z };
    if (!h.camino || this.t - h.mapeado > 0.7) (h.camino = this.mapa.ruta([h.x, h.z], [e.x, e.z])), (h.mapeado = this.t);
    const [x, z] = enRuta(h.camino, 2.5 * (this.t - h.mapeado) + 0.6);
    return { dx: x - h.x, dz: z - h.z };
  }
}
