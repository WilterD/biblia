// The book of Judges: 21 chapters of film with missions between verses.
import { CAPITULOS, REPARTO } from "./jueces-guion.js";
import { Escena, Reloj, Mapa, carroEn, BRAZOS, PASO, CARRERA, CUERPO, clamp, suave, fuera, huella, vista, enRuta, estorba, caeEn } from "./jueces-escena.js";
import { Guerra, VIDA, GOLPE, AVISO, giro as desvio } from "./jueces-guerra.js";
import { Infiltracion, Forcejeo, FORTALEZA } from "./jueces-sigilo.js";
import { Torrente, CAUCE } from "./jueces-torrente.js";
import { Suertes, MANO, CARAS, LADO, dibujarTierra, cara as retratar, frente, mencion, describe } from "./jueces-mapa.js";
import { crearLana, crearTazon, gotas } from "./jueces-lana.js";
import { Vellon, LARGO, ALTO, BORDE, RADIO } from "./jueces-vellon.js";
import { Obra, PASO as TAREA, PASA } from "./jueces-obra.js";
import { crearMundo } from "./jueces-mundo.js";
import { noise } from "./jueces-decorados.js";

const $ = (s) => document.querySelector(s);
const { sin, cos, hypot, atan2, min, max, abs, floor, PI } = Math;
const offline = new URLSearchParams(location.search).has("render");
const [libro, mundo] = await Promise.all([fetch("jueces.json").then((r) => r.json()), crearMundo({ offline })]);
const { scene, camera, renderer, V } = mundo;
const relojes = libro.map((c) => new Reloj(c.cues));

// ---- saved progress and settings ----------------------------------------------------------------
const CLAVE = "uz.jueces.v1";
const guardado = { cap: 0, v: 1, hechas: [], vistos: [], sub: true, idioma: "es", misiones: true, nombres: true, mapa: true, ...JSON.parse(localStorage.getItem(CLAVE) || "{}") };
if (!(guardado.cap >= 0 && guardado.cap < 21)) guardado.cap = 0;
const guardar = () => !offline && localStorage.setItem(CLAVE, JSON.stringify(guardado));

// ---- state --------------------------------------------------------------------------------------
let cap = guardado.cap, modo = "carta", t = 0, vida = 0, mision = null, cargando = false, sigue = null;
let escena = null, puesta = null, turno = 0;
const audio = new Audio();
audio.preload = "auto";
let voz = true, enPausa = false;
audio.onerror = () => (voz = false);

// ---- staging: from a scene of the script to figures, animals and set ------------------------------
const figuras = new Map(), lugares = new Map(), puestas = new Map();
const escenaDe = (c, seg) => {
  const r = relojes[c], v = seg >= r.fin ? r.ultimo : r.verso(seg);
  return CAPITULOS[c].s.findIndex((s) => v >= s.v[0] && v <= s.v[1]);
};
async function figura(n) {
  if (!figuras.has(n)) figuras.set(n, mundo.figura(n));
  return figuras.get(n);
}
function decorado(en, op) {
  const k = en + JSON.stringify(op || {});
  if (!lugares.has(k)) lugares.set(k, mundo.lugar(en, op));
  return lugares.get(k);
}
// A stage: the scene plus everything it needs to be drawn
async function preparar(guion, reloj, clave) {
  if (!puestas.has(clave))
    puestas.set(clave, (async () => {
      const lugar = decorado(guion.en, guion.op), e = new Escena(guion, reloj, lugar.solids);
      const fig = {}, bichos = [], utiles = [], carros = [];
      const nombres = Object.keys(guion.g || {});
      await Promise.all(nombres.map(async (n) => (fig[n] = await figura(n))));
      for (const f of e.fauna) bichos.push({ f, ...(await mundo.bestia(f)) });
      for (const c of guion.carros || []) carros.push({ c, ...(await mundo.carro()) });
      for (const [n, x, z, v0 = 0, v1 = 999, y = 0, mas = {}] of guion.props || []) {
        const o = mundo.util(n);
        o.position.set(x, y, z);
        o.rotation.y = mas.ry || 0;
        utiles.push({ o, n, v0, v1, x, z, ...mas });
      }
      e.estatura = (n) => fig[n]?.escala || 1;
      return { guion, e, reloj, lugar, fig, bichos, utiles, carros, estaca: guion.clavo ? mundo.util("estaca") : null, clave };
    })());
  return puestas.get(clave);
}
const claveDe = (c, i) => c + "." + i;
const prepararEscena = (c, i) => preparar(CAPITULOS[c].s[i], relojes[c], claveDe(c, i));
function montar(p) {
  if (puesta === p) return;
  secar();
  if (puesta) {
    scene.remove(puesta.lugar.g);
    for (const f of Object.values(puesta.fig)) mundo.asir(f, "", 0), mundo.asirOtra(f, "", 0), mundo.arropar(f, 0), mundo.rasgar(f, 0), mundo.embrazar(f, false), mundo.atar(f, null), scene.remove(f.obj), f.placa && scene.remove(f.placa);
    if (puesta.guion.clavo) soltarClavo(puesta);
    for (const c of puesta.carros) scene.remove(c.g);
    for (const b of puesta.bichos) scene.remove(b.obj);
    for (const u of puesta.utiles) scene.remove(u.o), u.placa && scene.remove(u.placa);
    for (const o of [...(puesta.teas?.values() || []), puesta.telar?.g, puesta.lana?.g]) o && scene.remove(o);
  }
  puesta = p;
  scene.add(p.lugar.g);
  for (const f of Object.values(p.fig)) scene.add(f.obj);
  for (const b of p.bichos) scene.add(b.obj);
  for (const c of p.carros) scene.add(c.g);
  for (const u of p.utiles) scene.add(u.o);
}
// Models are shared; what one chapter leaves behind is released when another begins
function limpiar(c) {
  for (const k of [...puestas.keys()]) if (!k.startsWith(c + ".")) puestas.delete(k);
  const usados = new Set(CAPITULOS[c].s.flatMap((s) => Object.keys(s.g || {})).concat(CAPITULOS[c].m.flatMap((m) => [m.h, ...(m.aliados || []), ...Object.keys(m.gente || {}), ...(m.guerra ? ENEMIGOS : []), ...(m.sigilo ? GUARDIAS : []), ...(m.forcejeo ? [m.forcejeo.rival] : [])])).concat([...(CAPITULOS[c].actos || []), ...apartes(c)].flatMap((a) => Object.keys(a.g))));
  for (const k of apartesListos.keys()) if (!k.startsWith(c + ".")) apartesListos.delete(k);
  for (const k of [...figuras.keys()]) if (!usados.has(k)) figuras.delete(k);
  for (const [k, l] of lugares) if (l !== puesta?.lugar) {
    l.g.traverse((o) => o.geometry && o.geometry.type !== "PlaneGeometry" && o.geometry.dispose());
    lugares.delete(k);
  }
}

// ---- drawing one instant ------------------------------------------------------------------------
const COSAS_ALTAS = new Set(["efod"]);
const VENTANA = 5;
function posar(f, a, e, seg, tiempo) {
  // the clip is read at several instants so that changes blend, whatever the order of the frames
  const pesos = new Map();
  for (let i = 0; i < VENTANA; i++) {
    const q = max(e.ini, seg - i * 0.075), x = e.accion ? e.accion(a.n, q) : a.accion, k = x.clip + "|" + (x.brazos || "");
    const m = pesos.get(k);
    if (m) m[1] += 1 / VENTANA;
    else pesos.set(k, [x, 1 / VENTANA]);
  }
  aplicar(f, [...pesos.values()], tiempo);
}
function aplicar(f, lista, tiempo) {
  const { clips, brazos, piernas } = mundo, mix = [];
  for (const [x, w] of lista) {
    const c = clips[x.clip] ? x.clip : "Idle", d = clips[c].duration;
    let s = tiempo + f.semilla;
    if (x.fr !== undefined) s = clamp(x.fr) * (d - 0.02);
    else if (x.seg !== undefined) s = min(x.seg, d - 0.02);
    else if (x.metros !== undefined) s = (x.metros / (c === "Run" ? 2.24 : c === "Push" || c === "Climb" ? 0.9 : c === "Sneak" || c === "Stagger" ? 0.72 : 1.43) / f.escala) * d;
    else if (c === "Brace" || c === "Strain" || c === "Struck" || c === "Shove" || c === "Chop" || c === "Gird" || c === "Draw" || ((c === "Thrust" || c === "Grapple") && x.desde !== undefined)) s = x.desde;
    else if (c === "Drive" && x.desde !== undefined) s = 0.97 * martillo(x.desde);
    if (x.brazos) mix.push([piernas, c, w, s], [brazos, x.brazos, w, tiempo + f.semilla]);
    else mix.push([piernas, c, w, s], [brazos, c, w, s]);
  }
  // the same clip can arrive twice with different arms: join the weights
  const junto = new Map();
  for (const m of mix) {
    const k = m[1] + (m[0] === brazos ? "a" : "p"), o = junto.get(k);
    o ? (o[2] += m[2]) : junto.set(k, m);
  }
  f.pose([...junto.values()]);
}
const boca = (seg) => (libro[cap].mouth?.[floor(seg * 25)] ?? 90 * abs(sin(seg * 9))) / 125;

// A blow of the hammer every 1.1 seconds: slow to rise, sudden to fall
const COMPAS = 1.1, martillo = (s) => ((s = (s % COMPAS) / COMPAS) < 0.12 ? 1 : s < 0.62 ? 1 - suave(s, 0.12, 0.62) : s < 0.86 ? 0 : (s - 0.86) / 0.14);
// Whose name goes over each head
const TIPO = ["Hombre", "Mujer", "Joven", "Mujer", "Hombre", "Hombre"];
const ANGEL = "Ángel de Yahvé";
const nombreDe = (n) => (n === "Ángel" ? ANGEL : n === "Sansón rapado" ? "Sansón" : REPARTO[n] ? n.replace(/ ?\d+$/, "") : n[0] === "S" ? "Soldado" : n[0] === "E" ? "Enemigo" : n[0] === "N" ? "Niño" : TIPO[+n.slice(1) % 6]);
function nombrar(f, n, si, eye, otro) {
  if (!si) return void (f.placa && (f.placa.visible = false));
  const texto = otro || nombreDe(n);
  if (f.rotulo !== texto) (f.placa && scene.remove(f.placa)), (f.rotulo = texto), (f.placa = mundo.placa(texto, !REPARTO[n]));
  if (!f.placa.parent) scene.add(f.placa);
  const p = f.h.head.getWorldPosition(f.placa.position), d = hypot(p.x - eye[0], p.y - eye[1], p.z - eye[2]), alto = clamp(d * 0.03, 0.045, 0.34);
  p.y += 0.3 * max(1, f.escala) + alto * 0.7;
  f.placa.scale.set(alto * f.placa.userData.ancho, alto, 1);
  f.placa.visible = true;
}
// The temple of the sleeper turned up, the peg on it, and the hammer looking for the peg (4:21, 5:26)
const SIEN = [-0.09, 0.085, 0];
function clavar(quien, ella, el, estaca, hondo, agita = 0) {
  const h = el.h.head, { T } = mundo;
  // the mixer only writes what changes: undo the turn of the last frame before making this one
  if (quien.cuello?.o === h && h.quaternion.equals(quien.cuello.sale)) h.quaternion.copy(quien.cuello.entra);
  const entra = h.quaternion.clone(), padre = h.parent.getWorldQuaternion(new T.Quaternion()), giroX = new T.Quaternion().setFromAxisAngle(mundo.V(1, 0, 0), -1.2 + agita);
  h.quaternion.copy(padre.clone().invert().multiply(giroX).multiply(padre).multiply(entra));
  quien.cuello = { o: h, entra, sale: h.quaternion.clone() };
  el.obj.updateMatrixWorld(true);
  const q = h.getWorldPosition(mundo.V()), sien = [q.x + SIEN[0], q.y + SIEN[1], q.z + SIEN[2]];
  estaca.position.set(sien[0], sien[1] - hondo, sien[2]);
  ella.apunta = mundo.V(sien[0], sien[1] - hondo + 0.34, sien[2]);
  return sien;
}
function soltarClavo(p) {
  const { de, a } = p.guion.clavo;
  scene.remove(p.estaca);
  if (p.cuello) p.cuello.o.quaternion.copy(p.cuello.entra), (p.cuello = null);
  for (const n of [de, a]) if (p.fig[n]) delete p.fig[n].apunta;
  p.herida = null;
  secar();
}
const CAIDA = 1.35; // seconds that the millstone is in the air
// clavo: { de, a, v0 (the first blow), v1 (the last) }
function escenaClavo(p, seg) {
  const { de, a, v0, v1 } = p.guion.clavo, t0 = p.reloj.de(v0), t1 = p.reloj.de(v1), u = seg - t0, golpes = seg < t0 ? 0 : 1 + floor(min(u, t1 - t0) / COMPAS), total = 1 + floor((t1 - t0) / COMPAS);
  if (!p.estaca.parent) scene.add(p.estaca);
  const acerca = suave(seg, p.e.ini + 0.5, t0 - 0.8), hondo = golpes ? 0.02 + 0.15 * min(1, golpes / total) : -0.015 - 0.16 * (1 - acerca);
  p.herida = clavar(p, p.fig[de], p.fig[a], p.estaca, hondo, golpes && u < t1 - t0 ? 0.07 * max(0, 1 - (u % COMPAS) / 0.25) * sin(seg * 60) : 0);
  if (seg > t1) delete p.fig[de].apunta;
  if (golpes < (p.golpes || 0)) secar();
  if (!sangre.g) brotar(p.herida, 0, [0, 0, 0]);
  if (!sangre.g.parent) scene.add(sangre.g);
  const w = 0.012 + 0.03 * min(1, golpes / total);
  sangre.llaga.visible = golpes > 0;
  sangre.llaga.position.set(...p.herida);
  sangre.llaga.scale.set(w, w * 0.35, w);
  if (golpes > (p.golpes || 0)) {
    brotar(p.herida, golpes === total ? 22 : 9, [0, 0.9, 0.3], 0.03);
    if (modo === "pelicula" && !enPausa) son("golpe");
  }
  if (golpes >= total && u < t1 - t0 + 3 && noise(floor(seg * 30)) > 0.5) brotar(p.herida, 1, [0, 0.1, -0.35], 0.03);
  p.golpes = golpes;
  correrSangre(clamp(seg - (p.sangro ?? seg), 0, 0.08));
  p.sangro = seg;
}
// The stain under a body that has been lying for a while
function charco([x, y, z] = [0, 0, 0], s) {
  const { T } = mundo;
  if (s < 0 && !charco.g) return;
  charco.g ??= (() => {
    const g = new T.CircleGeometry(1, 40).rotateX(-PI / 2), p = g.attributes.position;
    for (let i = 1; i < p.count; i++) {
      const a = ((i - 1) / 40) * 2 * PI, r = 0.8 + 0.13 * sin(3 * a + 1) + 0.09 * sin(5 * a) + 0.05 * sin(9 * a + 2);
      p.setXYZ(i, p.getX(i) * r, 0, p.getZ(i) * r);
    }
    return new T.Mesh(g, new T.MeshStandardMaterial({ color: 0x3a0605, roughness: 0.72 }));
  })();
  if (!charco.g.parent) scene.add(charco.g);
  charco.g.visible = s >= 0;
  charco.g.position.set(x, y, z);
  charco.g.scale.set(0.42, 1, 0.5);
}
// 16:30: the roof is a hundred and ten slabs with their beams. Each one comes away at its time, turns in the air and stays in the heap
function hundir(p, s, fuentes) {
  const { T } = mundo, N = 11, F = 10;
  p.losas ??= (() => {
    const g = new T.InstancedMesh(new T.BoxGeometry(1.06, 0.26, 0.94), new T.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), N * F);
    for (let i = 0; i < N * F; i++) g.setColorAt(i, new T.Color([0x9c7453, 0x7a5338, 0xb08a66, 0x8b6748][i % 4]));
    g.castShadow = g.receiveShadow = true;
    g.frustumCulled = false;
    p.lugar.g.add(g);
    return g;
  })();
  p.losas.visible = true;
  p.lugar.partes.techo.visible = false;
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = V(), S = V(1, 1, 1);
  let caen = 0;
  for (let i = 0; i < N * F; i++) {
    const x = ((i % N) - 5) * 1.05, z = (floor(i / N) - 4.5) * 0.94, u = s ? s - caeEn(x, z) : -1, h = noise(i + 2), piso = 0.12 + 0.55 * noise(i * 3) * (0.4 + 0.6 * h), T1 = Math.sqrt((4.36 - piso) / 4.9), w = clamp(u, 0, T1), k = min(1, w / T1);
    if (u > 0 && u < T1 + 0.5) caen++;
    if (u > T1 - 0.05 && u < T1 + 0.7 && i % 3 === 0) fuentes.push(["polvo", x, 0.3, z, 1.5, 1 - (u - T1) / 0.8]);
    P.set(x + 0.5 * (h - 0.5) * k, 4.36 - 4.9 * w * w + (u < 0 && s ? 0.02 * sin(s * 40 + i) : 0), z + 0.5 * (noise(i + 9) - 0.5) * k);
    Q.setFromEuler(E.set(2.2 * (h - 0.5) * k, 1.2 * (noise(i + 4) - 0.5) * k, 2.2 * (noise(i + 6) - 0.5) * k));
    p.losas.setMatrixAt(i, M.compose(P, Q, S));
  }
  p.losas.instanceMatrix.needsUpdate = true;
  if (s > 1) for (const [x, z] of [[-3, 1], [3, 1.4], [0, 2.4], [-1.8, -2.4], [2.4, -2]]) fuentes.push(["polvo", x, 0.5, z, 2.8, 0.85 * suave(s, 1, 2.6) * (1 - 0.6 * suave(s, 6, 9))]);
  // the noise of it, once at each moment
  const fase = s <= 0 ? 0 : 1 + floor(s / 1.05);
  if (fase > (p.fase ?? fase) && fase < 6 && modo === "pelicula" && !enPausa) son("derrumbe"), fase === 2 && son("multitud"), fase === 4 && son("multitud");
  p.fase = fase;
}
// 16:14: seven braids go from the head to the cloth. She weaves them in, the peg holds them, and he gets up with the cloth and the peg in his hair
// { de, teje: [from, to], clava, arranca }
// 6:36-40: the fleece in the story. `lana`: { h: who carries it, en: [x, z, turn] on the ground, pasos: [[verse, "suelo"|"brazos"|"exprime", seconds]],
// moja and perlas: a number or [from, to, v0, v1]; tazón: [x, z]; agua: [v0, v1] while it is wrung; lleno: how full the bowl already is }
function escenaLana(p, seg, tiempo) {
  const { T } = mundo, L = p.guion.lana, de = (v) => p.reloj.de(v), f = p.fig[L.h];
  if (!p.lana) {
    const g = new T.Group(), piel = crearLana(T, mundo.lento), taza = L.tazón ? crearTazon(T) : null;
    g.add(piel.g);
    p.lana = { g, piel, taza };
    if (taza) {
      const gotea = (p.lana.gotea = new T.InstancedMesh(new T.SphereGeometry(0.0085, 8, 6), taza.agua, 90));
      gotea.frustumCulled = false;
      for (const o of [taza.tazon, taza.nivel, taza.mesa]) (o.position.x = L.tazón[0]), (o.position.z = L.tazón[1]), g.add(o);
      g.add(gotea);
    }
  }
  const o = p.lana, entre = (x) => (Array.isArray(x) ? x[0] + (x[1] - x[0]) * suave(seg, de(x[2]), de(x[3])) : x || 0), ES = { suelo: [0, 0], brazos: [1, 0], exprime: [1, 1] };
  if (!o.g.parent) scene.add(o.g);
  let [alza_, exprime] = ES[L.pasos[0][1]];
  for (const [v, que, dura = 1.1] of L.pasos.slice(1)) {
    const k = suave(seg, de(v), de(v) + dura), [a, x] = ES[que];
    alza_ += (a - alza_) * k;
    exprime += (x - exprime) * k;
  }
  const i = f.h.handL.getWorldPosition(V()), d = f.h.handR.getWorldPosition(V()), s = L.agua ? seg - de(L.agua[0]) : -1, dura = L.agua ? de(L.agua[1]) - de(L.agua[0]) : 1, largo = 0.4;
  const mano = L.agua ? suave(s, -0.3, 0.4) * (1 - suave(s, dura, dura + 0.6)) * (0.84 + 0.16 * sin(s * 5.2)) : 0;
  o.piel.g.visible = alza_ < 0.02 || f.obj.visible;
  o.piel.poner({ suelo: L.en, i, d, ry: f.obj.rotation.y, alza: alza_, exprime, mano, th: 0.05 * sin(tiempo * 1.7) * exprime, largo, moja: entre(L.moja), perlas: entre(L.perlas), vida: tiempo });
  if (!o.taza) return;
  const alto = (i.y + d.y) / 2 - largo, M = new T.Matrix4(), caen = L.agua && s > 0 ? gotas(s, dura, alto) : [];
  for (let k = 0; k < 90; k++) {
    const q = caen[k];
    M.makeScale(q ? 1 : 0, q ? q[3] : 0, q ? 1 : 0);
    if (q) M.setPosition(L.tazón[0] + q[0], q[1], L.tazón[1] + q[2]);
    o.gotea.setMatrixAt(k, M);
  }
  o.gotea.instanceMatrix.needsUpdate = true;
  o.taza.llenar(L.agua ? 0.95 * clamp((s - 0.25) / dura) : L.lleno || 0, caen.length ? 0.004 * sin(tiempo * 40) : 0);
  if (caen.length && !enPausa && (modo === "pelicula" || modo === "acto") && floor(s * 4) !== o.suena) (o.suena = floor(s * 4)), son("gota");
}
function escenaTelar(p, seg) {
  const { T } = mundo, { de, teje, clava, arranca } = p.guion.telar, q = (v) => (v === undefined ? 1e9 : p.reloj.de(v)), { tela, clavija } = p.lugar.partes, f = p.fig[de];
  if (!f || !f.obj.visible) return;
  p.telar ??= (() => {
    const g = new T.InstancedMesh(new T.SphereGeometry(1, 7, 6), new T.MeshStandardMaterial({ color: 0x2c1a12, roughness: 0.9 }), 7 * 26);
    g.frustumCulled = false;
    g.castShadow = true;
    return { g };
  })();
  const { g } = p.telar;
  if (!g.parent) scene.add(g);
  const cabeza = f.h.head.getWorldPosition(V()), ry = f.obj.rotation.y, u = suave(seg, q(teje[0]), q(teje[1])), s = seg - q(arranca), k = suave(s, 0, 0.45), c = suave(seg, q(clava), q(clava) + 0.5);
  // the cloth: on the loom, and then hanging behind him
  const atras = V(cabeza.x - 0.34 * sin(ry), cabeza.y - 0.42, cabeza.z - 0.34 * cos(ry)), vuelo = 0.16 * sin(max(0, s) * 5) * Math.exp(-max(0, s) * 0.9);
  tela.position.set(1.0, 0.235, -1.98).lerp(atras, k);
  if (tela.position.y > 0.3) tela.position.y += 0.25 * sin(PI * k);
  tela.rotation.set((-PI / 2 + 0.22 + vuelo) * k, (((ry + PI * 3) % (PI * 2)) - PI) * k, 0, "YXZ");
  tela.scale.setScalar(1 - 0.28 * k);
  tela.updateMatrixWorld(true);
  clavija.visible = seg >= q(clava) - 1.6;
  if (s <= 0) clavija.position.set(1.0, 0.24 * (1 - c), -1.9), clavija.rotation.set(0, 0, 0);
  else {
    // the peg swings from the threads
    clavija.position.copy(tela.localToWorld(V(0.2, 0.05, -0.62))).add(V(0, -0.3 * k, 0));
    clavija.rotation.set(0.5 * vuelo, 0, 0.7 + 2 * vuelo);
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = V(), a = V(), b = V(), m = V(), S = V(), ej = V(0, 1, 0), pt = (o, t) => o.set(0, 0, 0).addScaledVector(a, (1 - t) ** 2).addScaledVector(m, 2 * t * (1 - t)).addScaledVector(b, t * t);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) / 3, w = suave(u * 7, i, i + 1);
    f.h.head.localToWorld(a.set(0, 0, 0));
    // out of the crown of the head, towards the loom
    a.copy(cabeza).add(k < 0.5 ? V(0.075 * x, 0.02 + 0.05 * (1 - x * x), -0.15) : V(0.085 * x * cos(ry) - 0.1 * sin(ry), 0.1, -0.085 * x * sin(ry) - 0.1 * cos(ry)));
    // free on the ground, or in its place in the cloth
    b.set(cabeza.x + 0.26 * x, 0.045, cabeza.z - 0.42 + 0.06 * sin(i * 2)).lerp(E.copy(tela.localToWorld(V(0.46 * x, 0.012, -0.05 * (1 - k)))), w);
    m.copy(a).lerp(b, 0.5).add(V(0, (s > 0 ? -0.05 : 0.02 + 0.07 * w * (1 - w) * 4), 0));
    for (let j = 0; j < 26; j++) {
      const t = (j + 0.5) / 26, P = pt(V(), t), D = pt(V(), min(1, t + 0.03)).sub(pt(V(), t - 0.03)).normalize();
      g.setMatrixAt(i * 26 + j, M.compose(P, Q.setFromUnitVectors(ej, D), S.set(0.016 + 0.004 * (j % 2), max(0.014, (a.distanceTo(b) / 26) * 0.85), 0.013 + 0.004 * ((j + 1) % 2))));
    }
  }
  g.instanceMatrix.needsUpdate = true;
}
const TIERNO = /^(Lament|Ears|Supplication|Worship)$/;
function dibujar(p, seg, tiempo, { sin: ocultos = null, jugador = null, cuerpos = null, dolor = null, extra = [], ajuste = null, vista: ver = null, cielo = null, sitios = null } = {}) {
  montar(p);
  const { e, guion, lugar } = p, de = (v) => p.reloj.de(v), gente = e.cuadro(seg, ocultos), fuentes = [];
  let haz = null;
  const quien = modo === "mision" ? null : e.habla(seg);
  if (jugador) gente[jugador.n] = jugador;
  if (cuerpos) Object.assign(gente, cuerpos);
  for (const n in p.fig) {
    const f = p.fig[n], a = gente[n];
    f.obj.visible = !!a;
    if (!a) {
      mundo.asir(f, "", 0);
      mundo.asirOtra(f, "", 0);
      mundo.arropar(f, 0);
      continue;
    }
    f.obj.position.set(a.x, a.y, a.z);
    f.obj.rotation.y = a.ry;
    if (a.k?.tiembla) f.obj.position.x += 0.006 * sin(tiempo * 36), (f.obj.rotation.y += 0.012 * sin(tiempo * 29));
    if (a.m) {
      const b = p.bichos.find((b) => b.f === a.m);
      f.obj.position.y = b.lomo - 0.98 * f.escala + 0.05;
    }
    a.mezcla ? aplicar(f, a.mezcla, tiempo) : a === jugador ? aplicar(f, [[jugador.accion, 1]], tiempo) : posar(f, a, e, seg, tiempo);
    f.coronar(a.k?.corona);
    f.herir(a.k?.herido);
    const va = guion.esfuma?.[n], se = va ? clamp((seg - de(va[0])) / (de(va[1]) - de(va[0]))) * (va[2] ?? 1) : 0;
    f.esfumar(se);
    if (se) haz = { x: a.x, y: a.y, z: a.z, f: suave(se, 0.05, 0.45) * (1 - suave(se, 0.86, 1)), t: tiempo };
    f.llorar(a.k?.llanto, tiempo + f.semilla);
    f.sangrar(a.k?.sangra);
    if (f.op.venda) {
      // he sees until 16:21; from there on the bandage covers his eyes
      const ve = a.k?.ojos ?? guion.ojos ?? 0;
      f.vendar(ve === 0);
      f.cegar(ve === 2);
      f.crecer(guion.crece ? 0.04 + 0.96 * suave(seg, de(guion.crece[0]), de(guion.crece[1])) : guion.pelo || 0);
    }
    for (const o of f.acero) o.visible = !(a.k?.desarmado || a.k?.lleva || a.lleva);
    const grita = a.accion.clip === "Scream" || a.k?.grita || dolor === n;
    f.cara(a.k?.cara === "susto" ? max(0.9, boca(seg)) : grita ? 1.2 : quien === n ? clamp(boca(seg) * 1.1) : a.k?.dice ? 0.75 * abs(sin(tiempo * 7.3) * sin(tiempo * 2.1 + 1)) : 0, tiempo, a.k?.cara || (n === "Yahvé" && quien === n ? "ira" : "") || (grita || a.accion.clip === "Maimed" ? "dolor" : a.accion.clip === "Lie" ? "sueño" : a.accion.clip === "Writhe" || a.accion.clip === "Strain" ? "dolor" : TIERNO.test(a.accion.clip) ? "pena" : a.accion.clip === "Dance" ? "alegre" : /Accuse|Halt|Lift/.test(a.accion.clip) ? "firme" : ""));
    f.obj.updateMatrixWorld(true);
    if (a.k?.toca) f.apunta = V(...a.k.toca), (f.tocaba = true);
    else if (f.tocaba) delete f.apunta, (f.tocaba = false);
    // tied wrists: the rope is where the hands are
    const manos_ = a.accion.brazos || a.accion.clip, preso = /^(Bound|Strain|Mill)$/.test(manos_) || a.k?.atado;
    f.empuñar(/^(Strain|Mill)$/.test(manos_) ? 1 : 0);
    if (preso || f.atado) mundo.atar(f, preso ? (typeof a.k?.atado === "string" ? a.k.atado : a.atado || (n === "Sansón rapado" ? "bronce" : "soga")) : null, manos_ === "Strain" ? (a.gasto ?? suave(a.accion.desde ?? 0, 0.3, 1.5)) : 0);
    f.vestir(a.k?.viste ?? guion.viste?.[n] ?? 0);
    const otra = a.k?.otra || a.otra || "";
    if (f.otra || otra) {
      const q = mundo.asirOtra(f, otra, a.ry);
      if (q) fuentes.push(["fuego", q.x, q.y, q.z, otra === "tea" ? 0.14 : 0.4]);
    }
    // the dagger passes from the hand to the sheath, and from the sheath to the hand (3:16, 3:21)
    const gesto = a.accion.clip, hace = a.accion.desde ?? 9, guarda = gesto === "Gird", saca = gesto === "Draw", dentro = (guarda && hace > 2.27) || (saca && hace < 0.78);
    f.baja = guarda ? suave(hace, 0.4, 1.35) : saca ? 1 - suave(hace, 0.95, 1.4) : 0;
    f.sopla = gesto === "Blow" && hace > 0.3;
    f.ceñir(guarda ? (dentro ? (hace > 2.95 ? 3 : 1) : 2) : saca ? (dentro ? 1 : 2) : a.k?.ceñido ?? guion.ceñido?.[n] ?? 0);
    const punta = mundo.asir(f, dentro ? "" : a.k?.lleva || a.lleva || "", a.ry, a.k?.vierte);
    mundo.embrazar(f, !!a.escudo, a.ry, a.escudo || 0xffffff);
    mundo.arropar(f, a.k?.manta ?? guion.manta?.[n]);
    mundo.rasgar(f, a.k?.rasgado ?? guion.rasgado?.[n], a.ry);
    if (punta && (a.k?.lleva || a.lleva) === "antorcha") fuentes.push(["fuego", punta.x, punta.y, punta.z, 0.4]);
    if (f.op.luz) fuentes.push(["luz", a.x, a.y, a.z, 0.8, 0.55]);
  }
  ajuste?.(p.fig);
  mundo.columna(haz);
  if (guion.clavo) escenaClavo(p, seg);
  if (guion.golpe) {
    // 9:53: the stone lands and the blood springs from the head
    const u = seg - de(guion.golpe.v) - (guion.golpe.tras ?? CAIDA);
    if (sangre.g) correrSangre(clamp(seg - (p.sangro ?? seg), 0, 0.08));
    p.sangro = seg;
    if (u < 0) p.dado && secar(), (p.dado = false);
    else if (!p.dado) {
      p.dado = true;
      const q = p.fig[guion.golpe.de].h.head.getWorldPosition(V());
      if (u < 0.6) {
        for (let i = 0; i < 3; i++) brotar([q.x + 0.03, q.y + 0.17, q.z + 0.05], 26, [0.3 * (i - 1), 1.1, 0.7]);
        if (modo === "pelicula" && !enPausa) son("caer"), son("herido");
      }
    }
  }
  charco(guion.charco, guion.charco ? seg - (guion.charco[3] ? de(guion.charco[3]) : 0) : -1);
  const aurigas = p.carros.map((c, i) => {
    const s = sitios ? sitios[i] : carroEn(c.c, seg, p.reloj);
    c.g.visible = !!s;
    if (!s) return null;
    c.pose(s, tiempo);
    // the driver leans on the rail; the torrent throws him down
    return s.cae > 0.9 ? null : ["Soldado", s.anda ? "Lift" : "Guard", s.x - 0.05 * sin(s.ry), s.z - 0.05 * cos(s.ry), s.ry, 0.98, tiempo / 1.7 + i * 0.3, 0xe08a70, 0.56 - 0.5 * suave(s.cae || 0, 0.1, 0.9)];
  }).filter(Boolean);
  for (const b of p.bichos) {
    const s = e.bestia(b.f, seg);
    b.obj.position.set(s.x, 0, s.z);
    b.obj.rotation.y = s.ry;
    if (b.f.sale !== undefined) b.obj.visible = seg >= de(b.f.sale);
    const cae = b.f.cae === undefined ? -1 : b.f.cae ? seg - de(b.f.cae) : 9;
    if (cae >= 0) b.pose("Collapse", cae);
    else if (s.clip === "Run" && b.clips.Run) b.pose("Run", (s.d / 1.55) * b.clips.Run.getClip().duration);
    else b.pose(s.clip, s.d ? (s.d / (b.f.corre ? 1.7 : 1.25)) * b.clips.Walk.getClip().duration : tiempo + noise(b.f.x * 7) * 5);
    if (b.f.par === 1) {
      // one torch for every two tails
      p.teas ??= new Map();
      if (!p.teas.has(b)) p.teas.set(b, mundo.util("teaZorra"));
      const o = p.teas.get(b), salta = s.d ? 0.035 * sin(s.d * 4.1) : 0;
      if (!o.parent) scene.add(o);
      o.visible = !!s.nudo;
      if (s.nudo) {
        const [x, z, r] = s.nudo, cae = s.d ? 0.42 : 0.08;
        o.position.set(x, 0.36 + salta, z);
        o.rotation.set(-cae, r, 0.05 * sin(s.d * 3), "YXZ");
        if (seg >= de(b.f.arde ?? 0)) fuentes.push(["fuego", x - 0.6 * sin(cae) * sin(r), 0.36 + salta + 0.6 * cos(cae), z - 0.6 * sin(cae) * cos(r), 0.34]);
      }
    }
  }
  for (const u of p.utiles) {
    // what has no end is still there when the chapter ends (the fleece and the dew of 6:40)
    u.o.visible = seg >= de(u.v0) - 0.01 && (seg < de(u.v1) || u.v1 > p.reloj.ultimo);
    if (u.cae !== undefined) {
      const s = seg - de(u.cae);
      mundo.quebrar(u.o, s);
      u.o.rotation.z = s < 0 && s > -0.4 ? 0.05 * sin(s * 50) : 0;
      if (s > 0 && s < 1.6) fuentes.push(["polvo", u.x, 0.1, u.z, 0.8, 1 - s / 1.6]);
    }
    if (u.n === "muelaCae") {
      // from her hands to his head, a little slower than it would fall, and from there to the ground
      const s = max(0, seg - de(u.v0)), k = min(1, s / CAIDA), w = min(0.72, max(0, s - CAIDA));
      u.o.position.set(u.x + 1.0 * w, 8.35 - 6.62 * k * k + (k < 1 ? 0 : 1.1 * w - 4.65 * w * w), -2.35 + (u.z + 2.35) * k + 1.0 * w);
      if (w >= 0.72) u.o.position.y = 0.02;
      u.o.rotation.set(w >= 0.72 ? 0.08 : 0.9 * s + 5 * w, 0.6 * s, w >= 0.72 ? 0 : 0.4 * s);
    }
  }
  if (guion.telar) escenaTelar(p, seg);
  if (guion.lana) escenaLana(p, seg, tiempo);
  let tiembla = 0;
  // moving parts of the set
  const op = guion.op || {}, g = lugar.partes;
  for (const s of ["L", "R"]) {
    const h = g["puerta" + s];
    if (!h) continue;
    h.rotation.y = h.userData.turn;
    h.visible = op.robadas === undefined || (op.robadas === 0 ? !mision?.puertas : seg < de(op.robadas));
    if (mision?.golpe && op.robadas === 0) h.rotation.y += 0.04 * sin(tiempo * 40) * mision.golpe;
  }
  if (g.torreL) {
    // the doors of the tower: open until everybody is inside
    const k = op.cierra ? 1 - suave(seg, de(op.cierra), de(op.cierra) + 1.1) : 0;
    g.torreL.rotation.y = -1.9 * k;
    g.torreR.rotation.y = 1.9 * k;
  }
  if (g.hojaL) {
    const k = op.cierra ? 1 - suave(seg, de(op.cierra), de(op.cierra) + 1.1) : op.abre === undefined ? op.abierta ? 1 : 0 : suave(seg, de(op.abre), de(op.abre) + 0.9);
    // the bolt runs along the outside of the doors: it slides home at `cerrojo`, and back just before they open
    const echado = op.cerrojo ? suave(seg, de(op.cerrojo), de(op.cerrojo) + 0.7) : op.abre ? 1 - suave(seg, de(op.abre) - 0.6, de(op.abre) - 0.05) : 1;
    g.cerrojo.position.x = -1.25 * (1 - echado);
    g.cerrojo.visible = k < 0.02 && !(op.cierra && !op.cerrojo);
    g.hojaL.rotation.y = 1.75 * k;
    g.hojaR.rotation.y = -1.75 * k;
  }
  if (g.muela) {
    const o = Object.values(gente).find((a) => a.k?.orbita);
    g.muela.rotation.y = o ? atan2(-(o.z + 0.9), o.x) + 0.32 : 0;
  }
  if (g.imagenes) g.imagenes.visible = !op.sin || seg < de(op.sin);
  if (g.techo) {
    // the two pillars tremble under his arms, lean, and at last fall outwards
    const s = op.cae ? max(0, seg - de(op.cae)) : 0, k = suave(s, 0, 3.6), antes = op.cae ? suave(seg, de(op.cae) - 2.6, de(op.cae)) : 0, f = max(mision?.esfuerzo && mision.m.p[objetivo()]?.clip === "Brace" ? mision.esfuerzo : 0, mision?.gesto?.clip === "Brace" && mision.gesto.k >= 0 ? 1 : 0, antes * (s ? 0 : 1)), t2 = 0.011 * f * sin(tiempo * 43);
    g.pilarL.rotation.z = t2 + 0.02 * f + 0.3 * k * k + 1.2 * max(0, s - 3.4) ** 2 * (s < 4.5 ? 1 : 1);
    g.pilarL.rotation.z = min(1.5, g.pilarL.rotation.z);
    g.pilarR.rotation.z = -min(1.5, -0.8 * t2 + 0.02 * f + 0.3 * k * k + 1.2 * max(0, s - 3.6) ** 2);
    tiembla = max(f * 0.35, s ? 1 - suave(s, 4.8, 7) : 0);
    // dust from the joints of the roof
    if (f > 0.15) for (const x of [-0.78, 0.78]) fuentes.push(["polvo", x, 3.7, -0.6, 0.45, 0.8 * f]);
    if (op.cae) hundir(p, s, fuentes);
  }
  const c = ver?.(gente) || e.camara(seg, gente);
  if (tiembla) c.eye = c.eye.map((x, i) => x + 0.022 * tiembla * sin(tiempo * (31 + 7 * i) + i)), (c.target = c.target.map((x, i) => x + 0.02 * tiembla * sin(tiempo * (37 + 5 * i) + 2 * i)));
  // nobody of the crowd steps between the camera and what it looks at
  // chariots out of the picture are not drawn: each one is two horses with their skeletons
  const vx = c.target[0] - c.eye[0], vz = c.target[2] - c.eye[2], vl = hypot(vx, vz) || 1, ancho = Math.tan((c.fov * PI) / 360) * camera.aspect;
  if (hypot(vx, vz) > 0.5 && abs(c.target[1] - c.eye[1]) < vl)
    for (const q of p.carros) if (q.g.visible) {
      const x = q.g.position.x - c.eye[0], z = q.g.position.z - c.eye[2], al = (x * vx + z * vz) / vl;
      q.g.visible = al > -3 && abs(x * vz - z * vx) / vl < max(0, al) * ancho * 1.15 + 4.5;
    }
  mundo.tropas((guion.tropas || []).flatMap((q) => e.tropa(q, seg, gente, tiempo).map((x) => [...x.slice(0, 7), q.c, x[7]])).concat(aurigas).filter((x) => c.eye[1] > 2.4 || !estorba(c.eye, c.target, x[2], x[3])));
  // effects
  let soplo = null, rayo = 0, lluvia = false, crece = 0, astros = false, apagada = guion.apaga && seg > de(guion.apaga) ? suave(seg, de(guion.apaga), de(guion.apaga) + 1.2) : 0;
  for (const f of lugar.fires) fuentes.push(["fuego", ...f, 1 - apagada]);
  if (lugar.lampara) fuentes.push(["fuego", lugar.lampara[0], lugar.lampara[1], lugar.lampara[2], 0.02, 1 - apagada]);
  for (const [tipo, ...x] of guion.fx || []) {
    const on = (v0, v1 = 999) => (v0 === undefined ? 1 : suave(seg, de(v0), de(v0) + 1) * (1 - suave(seg, de(v1), de(v1) + 1)));
    if (tipo === "fuego") fuentes.push(["fuego", x[0], x[1], x[2], x[3], on(x[4], x[5])]);
    if (tipo === "humo") fuentes.push(["humo", x[0], 0.6, x[1], x[2], on(x[3], x[4])]);
    if (tipo === "columna") fuentes.push(["columna", x[0], 0.8, x[1], x[2], x[3] === undefined ? 1 : suave(seg, de(x[3]), de(x[3]) + 4)]);
    if (tipo === "espuma") fuentes.push(["espuma", x[0], x[1], x[2], x[3], on(x[4], x[5])]);
    if (tipo === "espiritu") soplo = [seg - de(x[0]), 1 - suave(seg, de(x[1]) - 1, de(x[1])), x[2], x[3]];
    if (tipo === "polvo") fuentes.push(["polvo", x[0], 0, x[1], x[2]]);
    if (tipo === "luz") fuentes.push(["luz", x[0], 0, x[1], 1.6, on(x[2], x[3])]);
    // Yahweh in the storm: smoke under and behind him, fire at both sides, lightning
    if (tipo === "ira") {
      const [gx, gy, gz, v0, v1] = x, f = on(v0, v1);
      if (f > 0.01) {
        for (const [dx, dy, dz, r] of [[0, -0.7, 0.5, 1.5], [-1.9, -0.5, 0, 1.5], [1.9, -0.5, 0, 1.5], [-1.4, 1.6, -1.6, 1.7], [1.4, 1.6, -1.6, 1.7]]) fuentes.push(["humo", gx + dx, gy + dy, gz + dz, r, f]);
        for (const s of [-1, 1]) fuentes.push(["fuego", gx + 1.75 * s, gy + 0.5, gz - 0.7, 1.1, f], ["fuego", gx + 1.05 * s, gy + 2.5, gz - 1.1, 1.0, f]);
        rayo = max(rayo, f * max(0, 1 - ((tiempo % 3.1) / 0.3)) * (0.7 + 0.3 * sin(tiempo * 70)));
      }
    }
    if (tipo === "abejas") fuentes.push(["abejas", x[0], x[1], x[2], 1]);
    if (tipo === "rocío") fuentes.push(["luz", x[0], -0.1, x[1], x[2] * 0.5, 0.5 * on(x[3])]);
    if (tipo === "estrellas") fuentes.push(...mundo.estrellas(tiempo, on(x[0], x[1]))), (astros = true);
    if (tipo === "crecida") {
      // the head of the flood goes down the river, and behind it the water stays high
      const s = seg - de(x[0]), frente = -17 + 11 * s;
      crece = suave(s, 0, 2.2);
      if (s > 0 && frente < 18) fuentes.push(["espuma", frente, 0, lugar.partes.agua.position.z, 1.7]);
      if (s > 0) for (let i = 0; i < 4; i++) fuentes.push(["espuma", ((i * 7.3 + tiempo * 4) % 28) - 14, -0.1, lugar.partes.agua.position.z, 0.7, 0.55 * crece * (((i * 7.3 + tiempo * 4) % 28) - 14 < frente ? 1 : 0)]);
    }
    if (tipo === "lluvia") lluvia = true;
    if (tipo === "rayo") rayo = max(0, 1 - ((tiempo % 7.3) / 0.35)) * (0.6 + 0.4 * sin(tiempo * 70));
  }
  for (const x of extra) crece = x(fuentes) ?? crece;
  if (!astros) mundo.estrellas(0, 0);
  mundo.espiritu(soplo, tiempo);
  if (lugar.partes.agua) lugar.partes.agua.position.y = -0.17 + 0.2 * crece;
  // a name is not written over the face of somebody who stands in front
  const tapado = (a) => Object.values(gente).some((b) => {
    const lx = a.x - c.eye[0], lz = a.z - c.eye[2], u = ((b.x - c.eye[0]) * lx + (b.z - c.eye[2]) * lz) / (lx * lx + lz * lz);
    return b !== a && u > 0.05 && u < 0.93 && c.eye[1] < 2.3 && hypot(c.eye[0] + lx * u - b.x, c.eye[2] + lz * u - b.z) < 0.24;
  });
  for (const n in p.fig) nombrar(p.fig[n], n, guardado.nombres && p.fig[n].obj.visible && !tapado(gente[n]) && vista(e.solids, c.eye, [gente[n].x, gente[n].y + 1.5, gente[n].z]), c.eye, guion.nombres?.[n]);
  for (const u of p.utiles) if (u.nombre) {
    // the name of each image
    if (!u.placa) u.placa = mundo.placa(u.nombre, true);
    if (!u.placa.parent) scene.add(u.placa);
    const alto = clamp(hypot(u.x - c.eye[0], 1.7 - c.eye[1], u.z - c.eye[2]) * 0.03, 0.045, 0.34);
    u.placa.position.set(u.x, u.o.position.y + (u.alto || 1.6) + alto, u.z);
    u.placa.scale.set(alto * u.placa.userData.ancho, alto, 1);
    u.placa.visible = u.o.visible && guardado.nombres && !(u.cae !== undefined && seg >= de(u.cae));
  }
  mundo.gotas.visible = lluvia && !lugar.dentro;
  const foco = gente[guion.foco] || { x: 0, z: -2 };
  mundo.iluminar(cielo?.[0] || guion.luz, tiempo, { hacia: cielo?.[1], rayo, apagada, dentro: lugar.dentro, ciego: mision?.m.ciego ? 1 : 0, centro: mision?.sigilo?.pj });
  mundo.efectos(fuentes, tiempo, foco);
  // camera
  camera.position.set(...c.eye);
  camera.fov = clamp(c.fov * (camera.aspect < 1.2 ? 1.35 : 1), 20, 75);
  camera.lookAt(...c.target);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return { gente, c };
}

// ---- interface ----------------------------------------------------------------------------------
const ui = Object.fromEntries(["velo", "cita", "titulo", "nota", "menu", "pantalla", "pelicula", "texto", "tiempo", "antes", "pausa", "despues", "saltar", "tarea", "orden", "avance", "usar", "ir", "dejar", "touch", "carta", "cartaTitulo", "cartaTexto", "cartaBotones", "indice", "ajustes", "opciones", "herida", "fuerzas", "cubrir", "sigilo", "saltarse", "teclas", "subtitulos", "idioma", "conMisiones", "conNombres", "conMapa", "mapa", "anos", "lista"].map((n) => [n, $("#" + n)]));
const poner = (el, x) => el.textContent !== x && (el.textContent = x);
function carta(titulo, texto, botones) {
  poner(ui.cartaTitulo, titulo);
  poner(ui.cartaTexto, texto);
  ui.cartaBotones.replaceChildren(...botones.map(([n, f]) => {
    const b = document.createElement("button");
    b.textContent = n;
    b.onclick = f;
    return b;
  }));
  ui.carta.hidden = false;
  if (!offline) ui.cartaBotones.firstChild?.focus({ preventScroll: true });
}
function pantalla() {
  ui.pelicula.hidden = modo !== "pelicula" && modo !== "acto";
  ui.tarea.hidden = modo !== "mision" || !ui.carta.hidden;
  ui.touch.hidden = ui.tarea.hidden;
  const pelea = !!mision?.guerra;
  ui.cubrir.hidden = ui.fuerzas.hidden = !pelea;
  if (!pelea) ui.herida.style.opacity = 0;
  const escapa = !!mision?.sigilo, lana = mision?.m.lance === "vellon", forcejea = !!mision?.forcejeo || !!mision?.lance;
  ui.sigilo.hidden = ui.saltarse.hidden = !escapa;
  ui.ir.hidden = forcejea;
  ui.touch.classList.toggle("solo", forcejea && !lana);
  ui.tarea.classList.toggle("compacta", escapa || !!mision?.lance);
  ui.usar.hidden = ui.teclas.hidden = false;
  if (!pelea) ui.ir.disabled = false;
  if (!pelea) poner(ui.ir, escapa ? "Mostrar el camino" : "Ir");
  poner(ui.dejar, pelea ? "Omitir batalla" : "Omitir misión");
  poner(ui.teclas, pelea ? "WASD o flechas para moverte, Mayús para correr, E o clic para golpear, Espacio para cubrirte. El aro rojo avisa de quién va a golpear." : escapa ? "WASD o flechas para moverte y trepar por las piedras salientes, Mayús para correr, C para el sigilo, Espacio para saltar, E para esconderte o soltarte, clic derecho y arrastrar para mirar" : lana ? "Mantén pulsada E, o el botón, para retorcer; suéltala para coger otro pliegue. A y D, o las flechas, mueven las manos" : mision?.lance ? "Pulsa E, o el botón, en el momento justo" : forcejea ? "Pulsa E, o el botón, tantas veces como puedas" : "WASD o flechas para caminar, Mayús para correr, E para actuar, clic derecho y arrastrar para mirar");
  if (modo !== "carta" && modo !== "mision") ui.carta.hidden = true;
}
function rotulos() {
  const r = relojes[cap], q = r.frase(t), v = q[4], s = CAPITULOS[cap].s[escenaDe(cap, t)];
  poner(ui.cita, `Jueces ${cap + 1}:${v}`);
  poner(ui.titulo, CAPITULOS[cap].t);
  poner(ui.nota, s.nota || "");
  ui.texto.hidden = !guardado.sub || t > q[1] + 0.25;
  const clave = cap + "|" + q[0] + guardado.idioma;
  if (ui.texto.dataset.c !== clave) {
    ui.texto.dataset.c = clave;
    const b = document.createElement("b");
    b.textContent = q[2] === "Narradora" ? `${v}` : `${v} · ${q[2] === "Ángel" ? ANGEL : q[2]}`;
    ui.texto.replaceChildren(b, guardado.idioma === "en" ? libro[cap].english[v - 1] : q[3]);
  }
  if (document.activeElement !== ui.tiempo || !arrastra) ui.tiempo.value = t;
  poner(ui.pausa, enPausa ? "Continuar" : "Pausa");
}
let arrastra = false;

// ---- film ---------------------------------------------------------------------------------------
async function abrir(c, v = 1, directo = false) {
  const yo = ++turno;
  if (mision) terminarMision(false);
  if (acto) callar();
  audio.pause();
  cap = c;
  modo = "carta";
  t = relojes[c].de(v);
  enPausa = true;
  carta(CAPITULOS[c].t, "Preparando la escena…", []);
  poner(ui.cita, `Jueces ${c + 1}`);
  poner(ui.titulo, "");
  poner(ui.nota, "");
  pantalla();
  limpiar(c);
  voz = true;
  audio.src = `Jueces${c + 1}.mp3`;
  ui.tiempo.max = relojes[c].fin;
  puestaLista = await prepararEscena(c, escenaDe(c, t));
  if (yo !== turno) return;
  adelantar(escenaDe(c, t));
  const empezar = () => reproducir(relojes[c].de(v));
  if (directo && c !== 18) return empezar();
  const botones = [[v > 1 ? `Continuar en ${c + 1}:${v}` : "Comenzar el capítulo", empezar]];
  if (v > 1) botones.push(["Desde el principio", () => reproducir(0)]);
  if (c === 18) botones.push(["Omitir capítulo", () => abrir(19)]);
  carta(`${c + 1}. ${CAPITULOS[c].t}`, CAPITULOS[c].ctx, botones);
}
let puestaLista = null;
function adelantar(i) {
  const c = cap, ocioso = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  // the shots of a scene are chosen in spare moments, before they are needed
  const ensayar = (p) => {
    let v = p.guion.v[0];
    const paso = () => {
      if (cap !== c || v > p.guion.v[1]) return;
      const a = p.reloj.de(v);
      p.e.plano(a + 0.01);
      const falta = p.e.planos.get(v)?.find((q) => !q.eleccion);
      falta ? (falta.eleccion = p.e.encuadre(falta)) : v++;
      ocioso(paso);
    };
    ocioso(paso);
  };
  if (puestaLista) ensayar(puestaLista);
  (CAPITULOS[c].actos || []).forEach((a, k) => a.seguido && a.tras >= CAPITULOS[c].s[i].v[0] && a.tras <= CAPITULOS[c].s[i].v[1] && prepararActo(c, k));
  const ini = relojes[c].de(CAPITULOS[c].s[i].v[0]), hasta = relojes[c].de((CAPITULOS[c].s[i + 1] || CAPITULOS[c].s[i]).v[1] + 1);
  apartes(c).forEach((a, k) => a.t[1] > ini && a.t[0] < hasta && prepararAparte(c, k));
  if (CAPITULOS[c].s[i + 1]) prepararEscena(c, i + 1).then(ensayar);
}
function reproducir(seg) {
  modo = "pelicula";
  t = seg;
  enPausa = false;
  ui.carta.hidden = true;
  pantalla();
  sonar();
}
function sonar() {
  if (abs(audio.currentTime - t) > 0.05) audio.currentTime = t;
  audio.play().catch(() => audio.error && (voz = false));
}
function ir(seg) {
  if (modo === "acto") {
    // the bar and the verse buttons leave the scene without words and go where they say
    callar();
    modo = "pelicula";
    pantalla();
    if (!enPausa) audio.play().catch(() => {});
  }
  t = clamp(seg, 0, relojes[cap].fin);
  audio.currentTime = t;
  if (modo !== "pelicula") return;
  sigue = null;
}
function versiculo(d) {
  const r = relojes[cap], v = r.verso(t);
  // going back inside a verse first returns to its beginning
  const n = d < 0 && t - r.de(v) > 1.5 ? v : v + d;
  if (n > r.ultimo) return acabar();
  ir(r.de(max(1, n)) + 0.01);
}
function pausa(si = !enPausa) {
  if (modo === "acto") {
    enPausa = si;
    si ? ac?.suspend() : ac?.resume();
    return grito && (si ? grito.pause() : !grito.ended && grito.currentTime > 0 && grito.play().catch(() => {}));
  }
  if (modo !== "pelicula") return;
  enPausa = si;
  si ? audio.pause() : sonar();
}
function acabar() {
  audio.pause();
  if (!guardado.vistos.includes(cap)) guardado.vistos.push(cap);
  guardado.cap = min(20, cap + 1);
  guardado.v = 1;
  guardar();
  modo = "carta";
  enPausa = true;
  cap < 20
    ? carta(`Fin del capítulo ${cap + 1}`, `Sigue: ${CAPITULOS[cap + 1].t}.`, [["Capítulo siguiente", () => abrir(cap + 1)], ["Repetir", () => abrir(cap)]])
    : carta("Fin del libro de los Jueces", "«En aquellos días no había rey en Israel; cada uno hacía lo que bien le parecía.»", [["Elegir capítulo", indice], ["Repetir", () => abrir(cap)]]);
  pantalla();
}
function pelicula(dt) {
  const r = relojes[cap], antes = t;
  if (!enPausa && !cargando) {
    if (voz && !audio.paused && audio.readyState > 2 && !audio.ended) {
      // the clock of the audio element advances in steps: glide between them
      const a = audio.currentTime;
      t += dt;
      if (abs(a - t) > 0.12) t = a;
      else t += (a - t) * 0.1;
    } else if (!voz) t += dt;
    else if (audio.ended) t += dt;
  }
  if (!enPausa && dt) {
    const i = (CAPITULOS[cap].actos || []).findIndex((a) => !(a.sinMision && porJugar(a.tras)) && antes < momento(a, r) - 0.12 && t >= momento(a, r) - 0.12);
    if (i >= 0) return empezarActo(i);
  }
  if (!enPausa && guardado.misiones && dt) {
    const i = CAPITULOS[cap].m.findIndex((m, i) => !guardado.hechas.includes(cap + "." + i) && antes < r.de(m.tras + 1) - 0.12 && t >= r.de(m.tras + 1) - 0.12);
    if (i >= 0) return empezarMision(i);
  }
  if (t >= r.fin + 1.2) return acabar();
  const i = escenaDe(cap, t), k = claveDe(cap, i);
  if (puestaLista?.clave !== k) {
    if (!cargando) {
      cargando = true;
      const yo = turno;
      audio.pause();
      prepararEscena(cap, i).then((p) => {
        cargando = false;
        if (yo !== turno) return;
        puestaLista = p;
        adelantar(i);
        if (!enPausa && modo === "pelicula") sonar();
      }, (e) => ((cargando = false), console.error(e)));
    }
  }
  const v = r.verso(t);
  if (guardado.cap !== cap || guardado.v !== v) (guardado.cap = cap), (guardado.v = v), guardar();
  ui.saltar.hidden = cap !== 18;
  poner(ui.saltar, "Omitir capítulo (E)");
  rotulos();
  if (puestaLista?.clave !== k) return void (ui.velo.style.opacity = 1);
  const e = puestaLista.e, j = aparteEn(cap, t), ap = j >= 0 && apartesListos.get(cap + ".p" + j);
  if (ap) {
    // another place while the voice goes on
    ui.velo.style.opacity = 0;
    return void dibujarActo(ap, ap.guion, t - ap.guion.t[0]);
  }
  dibujar(puestaLista, t, t);
  ui.velo.style.opacity = velo(e, t);
}
function velo(e, seg) {
  const fin = e.g.funde ? max(suave(seg, e.reloj.de(e.g.funde), e.reloj.de(e.g.funde) + 0.5)) : 0;
  return max(fin, 1 - suave(seg, e.ini, e.ini + 0.4), suave(seg, e.fin - 0.3, e.fin - 0.02));
}

// ---- acts: a scene without narration between two verses ------------------------------------------
let acto = null, grito = null;
// An act comes after its verse, or in the middle of it, after the phrase that contains `frase`
// What the player is about to do with his own hands is not shown first (`sinMision`)
const porJugar = (v) => guardado.misiones && CAPITULOS[cap].m.some((m, i) => m.tras === v && !guardado.hechas.includes(cap + "." + i));
function momento(a, r) {
  if (a.corte) return a.corte;
  if (!a.frase) return r.de(a.tras + 1);
  const i = r.cues.findIndex((c) => c[4] === a.tras && c[3].includes(a.frase));
  return i + 1 < r.cues.length ? r.cues[i + 1][0] : r.fin;
}
// Asides: a stretch of the narration, in seconds of the voice, that is seen in another place or at another hour
const apartes = (c) => CAPITULOS[c].apartes || [], apartesListos = new Map();
const aparteEn = (c, seg) => apartes(c).findIndex((a) => seg >= a.t[0] && seg < a.t[1]);
async function prepararAparte(c, i) {
  const a = apartes(c)[i], q = { ...a, dura: a.t[1] - a.t[0] }, k = c + ".p" + i, p = await preparar({ ...q, v: [1, Math.ceil(q.dura)] }, relojActo(q), k);
  if (cap === c) apartesListos.set(k, p);
  return p;
}
const relojActo = (a) => new Reloj(Array.from({ length: Math.ceil(a.dura) }, (_, i) => [i, i + 1, "Narradora", "", i + 1]));
const prepararActo = (c, i) => {
  const a = CAPITULOS[c].actos[i];
  return preparar({ ...a, v: [1, Math.ceil(a.dura)] }, relojActo(a), c + ".a" + i);
};
async function empezarActo(i) {
  const yo = ++turno, a = CAPITULOS[cap].actos[i], fin = momento(a, relojes[cap]);
  audio.pause();
  t = fin - 0.1;
  modo = "acto";
  if (!a.seguido) ui.velo.style.opacity = 1;
  pantalla();
  if (!offline && a.gritos) {
    grito ??= new Audio("Grito.mp3");
    grito.preload = "auto";
  }
  const p = await prepararActo(cap, i);
  if (yo !== turno) return;
  acto = { i, a, p, s: 0, fin };
}
// Pieces and drops that leave the block at the blow: a throw under gravity, until they rest on the wood or the ground
let trozos = null;
function salpicar(a, s) {
  const { T } = mundo;
  trozos ??= (() => {
    const g = new T.Group(), piel = new T.MeshStandardMaterial({ color: 0x9a6440, roughness: 0.6 }), sangre = new T.MeshStandardMaterial({ color: 0x5c0b08, roughness: 0.95 });
    const m = (geo, mat) => { const q = new T.Mesh(geo, mat); q.castShadow = true; g.add(q); return q; };
    return { g, dedos: [0, 1].map(() => m(new T.CapsuleGeometry(0.0125, 0.032, 4, 10), piel)), gotas: Array.from({ length: 16 }, () => m(new T.SphereGeometry(0.0062, 8, 6), sangre)), manchas: [0, 1].map(() => m(new T.CircleGeometry(1, 24).rotateX(-PI / 2), sangre)) };
  })();
  if (!trozos.g.parent) scene.add(trozos.g);
  const k = a.cortes.findLastIndex(([c]) => s >= c), u = k < 0 ? -1 : s - a.cortes[k][0];
  trozos.g.visible = k >= 0;
  if (k < 0) return;
  const pies = a.cortes[k][1] > 1, deDonde = pies ? [[-0.075, 0.66, 0.66], [0.075, 0.66, 0.66]] : [[-0.05, 0.5, 0.69], [0.05, 0.5, 0.69]], tabla = 0.488;
  const cae = (o, [x, y, z], [vx, vy, vz], r) => {
    let v = max(0, u), alto = y + vy * v - 4.9 * v * v;
    const sobre = hypot((x + vx * v) / 0.34, (z + vz * v - 0.76) / 0.23) < 1, piso = (sobre ? tabla : 0) + r;
    if (alto < piso) (v = (vy + Math.sqrt(max(0, vy * vy + 19.6 * (y - piso)))) / 9.8), (alto = piso);
    o.position.set(x + vx * v, alto, z + vz * v);
    return v;
  };
  trozos.dedos.forEach((o, j) => {
    const lado = j ? 1 : -1, v = cae(o, deDonde[j], [lado * -0.06, 0.95, 0.3 - 0.12 * j], 0.012);
    o.rotation.set(PI / 2 + 9 * v, 0, 0.7 * lado + 5 * v);
  });
  trozos.gotas.forEach((o, j) => {
    cae(o, deDonde[j % 2], [0.5 * sin(j * 2.4), 0.5 + 0.09 * (j % 7), 0.38 * cos(j * 1.9)], 0.003);
    o.scale.set(1, 1, 1).multiplyScalar(0.6 + 0.5 * noise(j));
    o.visible = u < 1.6 || o.position.y < 0.6;
  });
  trozos.manchas.forEach((o, j) => {
    o.position.set((j ? 1 : -1) * 0.06, tabla + 0.001 + 0.0012 * j, 0.7);
    o.scale.set(1, 1, 0.8).multiplyScalar(0.012 + 0.05 * suave(k ? 9 : u, 0, 1.6));
  });
}
// 8:25: rings of gold thrown on the cloak: each one leaves a hand, falls by its weight, jumps once and stays
let oro = null;
function echarOro({ en, de, v0, v1, n }, s) {
  const { T } = mundo;
  oro ??= new T.InstancedMesh(new T.TorusGeometry(0.034, 0.0085, 8, 20), new T.MeshStandardMaterial({ color: 0xf2bd3e, metalness: 0.55, roughness: 0.28, emissive: 0x5a3a08, emissiveIntensity: 0.5 }), n);
  oro.castShadow = true;
  oro.frustumCulled = false;
  if (!oro.parent) scene.add(oro);
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = V(), S = V();
  for (let i = 0; i < n; i++) {
    const u = s - (v0 + ((v1 - v0) * i) / n + 0.12 * noise(i)), [x0, z0] = de[i % de.length], r = 0.4 * Math.sqrt(noise(i + 7)), a = i * 2.4, x1 = en[0] + r * 1.15 * cos(a), z1 = en[1] + r * 0.85 * sin(a), piso = 0.035 + 0.075 * (i / n) * (1 - r / 0.4);
    const l = hypot(en[0] - x0, en[1] - z0), hx = x0 + ((en[0] - x0) / l) * 0.42, hz = z0 + ((en[1] - z0) / l) * 0.42, h = 1.05, T1 = 0.56, vy = (piso - h) / T1 + 4.9 * T1, T2 = 0.2;
    if (u < 0) { oro.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
    const k = min(1, u / T1) * 0.9 + 0.1 * clamp((u - T1) / T2), y = u < T1 ? h + vy * u - 4.9 * u * u : u < T1 + T2 ? piso + 4.9 * (u - T1) * (T1 + T2 - u) : piso, g = min(u, T1 + T2);
    P.set(hx + (x1 - hx) * k, y, hz + (z1 - hz) * k);
    const acaba = clamp((u - T1) / T2);
    E.set((PI / 2 + 0.7 * (noise(i + 3) - 0.5)) * acaba + g * 13 * (1 - acaba), g * 5, i);
    oro.setMatrixAt(i, M.compose(P, Q.setFromEuler(E), S.setScalar(1)));
  }
  oro.instanceMatrix.needsUpdate = true;
}
function callar() {
  if (oro?.parent) scene.remove(oro);
  grito?.pause();
  if (trozos?.g.parent) scene.remove(trozos.g);
  ui.anos.hidden = true;
  ac?.resume?.();
  acto = null;
}
function terminarActo() {
  const { fin, a } = acto;
  callar();
  // a mission of the same verse begins where the act ends
  const i = fin < relojes[cap].de(a.tras + 1) - 0.2 || !guardado.misiones ? -1 : CAPITULOS[cap].m.findIndex((m, i) => m.tras === a.tras && !guardado.hechas.includes(cap + "." + i));
  if (i >= 0) return empezarMision(i);
  reproducir(fin + 0.02);
}
function dibujarActo(p, a, s) {
  if (a.cortes) salpicar(a, s);
  if (a.aretes) echarOro(a.aretes, s);
  const i = a.planos.findLastIndex((q) => s >= q[0]), [de, eye, target, fov, hacia, sigue_] = a.planos[i], hasta = a.planos[i + 1]?.[0] ?? a.dura, k = suave(s, de, hasta);
  if (a.reposo) return dibujarReposo(p, a, s, { eye: eye.map((x, j) => x + (hacia[j] - x) * k), target, fov });
  // the picture trembles at each blow
  const golpe = max(0, ...(a.cortes || []).map(([c]) => (s >= c ? 1 - (s - c) / 0.3 : 0))), ojo = eye.map((x, j) => x + ((hacia?.[j] ?? x) - x) * k + 0.018 * golpe * sin(s * 70 + j * 2));
  return dibujar(p, s, s, { dolor: a.gritos?.some((g) => s >= g - 0.05 && s < g + 2.6) ? a.h : null, vista: () => ({ eye: ojo, target: sigue_ ? target.map((x, j) => x + (sigue_[j] - x) * k) : target, fov }) });
}
// The years of rest: days that run, wheat, a tree and houses that grow, and at the end the storm that comes back
const DIAS = ["alba", "dia", "ocaso", "noche"];
function dibujarReposo(p, a, s, camara) {
  const g = p.lugar.partes, fin = a.dura - 3.2, u = clamp(s / fin), d = s / 0.95, i = floor(d) % 4, vuelve = a.paz ? 0 : suave(s, fin - 0.2, fin + 1.6);
  g.trigo.scale.y = 0.18 + 0.82 * suave(u, 0.05, 0.6) + 0.05 * sin(s * (2 + 5 * vuelve));
  g.trigo.rotation.x = 0.03 * sin(s * 2.1) + 0.06 * vuelve * sin(s * 7);
  g.arbol.scale.setScalar(0.12 + 0.88 * suave(u, 0.04, 0.95));
  g.flores.scale.setScalar(0.01 + suave(u, 0.25, 0.8));
  // thrust a hand deep, leaning; the years make it lean and sink a little more
  g.espada.rotation.set(0.1, 0.35, -0.13 - 0.1 * suave(u, 0.1, 1));
  g.espada.position.y = -0.14 - 0.12 * suave(u, 0.1, 1);
  [0, 1, 2].forEach((k) => (g["casa" + k].scale.y = max(0.001, suave(u, 0.12 + 0.2 * k, 0.3 + 0.2 * k))));
  const cielo = vuelve > 0 ? [DIAS[i], ["tormenta", vuelve]] : [DIAS[i], [DIAS[(i + 1) % 4], suave(d % 1)]];
  const n = max(1, Math.round(a.reposo * suave(u, 0, 1)));
  ui.anos.hidden = false;
  poner(ui.anos.children[0], s < fin ? `Año ${n}` : a.despues);
  poner(ui.anos.children[1], s < fin ? `Y la tierra reposó ${a.reposo === 40 ? "cuarenta" : "ochenta"} años` : a.cita);
  ui.anos.style.opacity = suave(s, 0.4, 1.2) * (s < fin ? 1 - suave(s, fin - 0.5, fin - 0.05) : suave(s, fin + 0.2, fin + 0.9) * (1 - suave(s, a.dura - 0.6, a.dura - 0.1)));
  return dibujar(p, s, s, { cielo, vista: () => camara, extra: [(f) => void (vuelve > 0.1 && f.push(["polvo", 0, 0, -20, 11, vuelve]))] });
}
function actoCuadro(dt) {
  if (!acto) return;
  const { a, p } = acto, antes = acto.s;
  if (!enPausa) acto.s += dt;
  const s = acto.s;
  if (a.reposo && antes === 0 && s > 0) son(a.paz ? "paz" : "reposo");
  if (a.aretes && s > a.aretes.v0 && floor(s * 5) !== floor(antes * 5) && s < a.aretes.v1 + 0.6) son("oro");
  for (const [q, cuando] of a.sones || []) if (antes < cuando && s >= cuando) son(q);
  (a.gritos || []).forEach((g, i) => {
    if (antes >= g || s < g) return;
    son("golpe");
    grito.currentTime = 0;
    grito.preservesPitch = false;
    grito.playbackRate = i ? 0.93 : 1;
    grito.play().catch(() => {});
  });
  if (s >= a.dura) return terminarActo();
  ui.texto.hidden = true;
  ui.saltar.hidden = false;
  poner(ui.saltar, "Omitir escena (E)");
  poner(ui.pausa, enPausa ? "Continuar" : "Pausa");
  dibujarActo(p, a, s);
  // whoever grows does it in the dark of a night
  if (a.seguido) return void (ui.velo.style.opacity = 0);
  const noches = max(0, ...(a.noches || []).map((n) => 1 - abs(s - n) / 0.4));
  ui.velo.style.opacity = max(suave(noches), 1 - suave(s, 0, 0.5), suave(s, a.dura - 0.7, a.dura - 0.05));
}

// ---- missions -----------------------------------------------------------------------------------
const teclas = new Set();
let giro = 0, alza = 0.28;
async function empezarMision(i, directo = false) {
  const m = CAPITULOS[cap].m[i], r = relojes[cap], yo = ++turno, fin = r.de(m.tras + 1) - 0.15;
  audio.pause();
  modo = "mision";
  ui.velo.style.opacity = 1;
  const base = CAPITULOS[cap].s.find((s) => m.tras >= s.v[0] && m.tras <= s.v[1]);
  if (m.guerra) return empezarGuerra(i, m, base, yo, fin, directo);
  if (m.sigilo) return empezarSigilo(i, m, base, yo, fin, directo);
  if (m.forcejeo) return empezarForcejeo(i, m, base, yo, fin, directo);
  if (m.lance) return empezarLance(i, m, base, yo, fin, directo);
  const guion = m.en
    ? { v: base.v, en: m.en, op: m.op, luz: base.luz, foco: m.h, nombres: m.nombres, g: { [m.h]: [...(m.ini || [0, 2]), 0], ...m.gente }, tropas: m.tropas, fx: m.fx }
    : { ...base, op: m.op || base.op, g: { ...base.g, ...(base.g[m.h] ? {} : { [m.h]: [...(m.ini || [0, 2]), 0] }), ...m.gente }, cam: null };
  const p = await preparar(guion, r, cap + ".m" + i);
  if (yo !== turno) return;
  const e = p.e, marcas = m.p.map((q) => {
    if (!q.x || q.x === "burro") return null;
    const o = mundo.util(q.x);
    o.position.set(q.en[0], 0, q.en[1]);
    o.rotation.y = q.ry || 0;
    return o;
  });
  const asnas = [];
  for (const [k, q] of m.p.entries()) if (q.x === "burro") {
    const b = await mundo.bestia({ de: "Asna" });
    b.obj.position.set(q.en[0] + 0.7, 0, q.en[1] - 0.4);
    asnas.push({ ...b, k });
  }
  const guardias = [];
  for (const [k, g] of (m.ronda || []).entries()) {
    const f = await mundo.figura("E" + (k + 5));
    f.obj.position.set(g.en[0], 0, g.en[1]);
    const cono = new mundo.T.Mesh(new mundo.T.CircleGeometry(g.r, 24, -0.5, 1).rotateX(-PI / 2).rotateY(-PI / 2 + 0), new mundo.T.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.36, depthWrite: false, side: 2 }));
    cono.position.set(g.en[0], 0.03, g.en[1]);
    guardias.push({ ...g, f, cono });
  }
  if (yo !== turno) return;
  for (const o of [...marcas, ...asnas.map((a) => a.obj), ...guardias.flatMap((g) => [g.f.obj, g.cono])]) o && scene.add(o);
  const donde = m.ini || (() => { const a = e.cuadro(fin)[m.h]; return a ? [a.x, a.z] : [0, 1.6]; })();
  const obst = e.solids.concat(guardias.map((g) => ({ x: g.en[0], z: g.en[1], r: 0.3, tall: 1.7 })), m.p.filter((q) => ["estandarte", "ídolo", "cesto", "cántaro", "cuerno", "antorcha"].includes(q.x) || /^dios_/.test(q.x)).map((q) => ({ x: q.en[0], z: q.en[1], r: /^dios_/.test(q.x) ? 0.36 : 0.14, tall: 0.6 })));
  const [x, z] = fuera(obst, ...donde);
  mision = { i, m, p, fin, marcas, asnas, guardias, obst, mapa: new Mapa(obst), hechos: new Set(), errores: 0, golpes: 0, quieto: 0, golpe: 0, lleva: "", fuerza: null, sigue: [], van: [], cosas: [], otra: "", salida: [x, z], aviso: "", avisoT: 0, puertas: false, pj: { n: m.h, x, z, y: 0, ry: PI, accion: { clip: "Idle", desde: 0 }, metros: 0 } };
  if (m.obra) mision.obra = new Obra(), mision.obst.push({ x: -3.1, z: -2.3, w: 1.0, d: 0.75, ry: 0, c: 1, s: 0, tall: 1.1 }), (mision.mapa = new Mapa(mision.obst));
  if (m.filas) for (const f of Object.values(m.filas)) {
    const o = mundo.placa(f.t);
    o.position.set(f.en[0], 2.3, f.en[1] + 0.8);
    o.scale.set(0.2 * o.userData.ancho, 0.2, 1);
    marcas.push(o);
    scene.add(o);
  }
  giro = m.giro || 0;
  vida = 0;
  poner(ui.titulo, m.t);
  poner(ui.nota, "");
  carta(m.t, m.d, [["Comenzar la misión", () => ((ui.carta.hidden = true), pantalla())], ["Omitir", () => terminarMision(true)]]);
  if (directo) ui.carta.hidden = true;
  pantalla();
}
const pendientes = () => mision.m.p.map((_, k) => k).filter((k) => !mision.hechos.has(k) && mision.m.p[k].vale !== 0);
function objetivo() {
  const { m, pj } = mision, quedan = pendientes();
  if (!quedan.length) return -1;
  if (m.orden) return quedan[0];
  // with a choice to make, every option is offered; otherwise, the nearest one that is left
  const lista = m.p.some((q) => q.vale !== undefined) ? m.p.map((_, k) => k).filter((k) => !mision.hechos.has(k)) : quedan;
  return lista.reduce((a, k) => (hypot(m.p[k].en[0] - pj.x, m.p[k].en[1] - pj.z) < hypot(m.p[a].en[0] - pj.x, m.p[a].en[1] - pj.z) ? k : a));
}
const alAlcance = (k) => k >= 0 && hypot(mision.m.p[k].en[0] - mision.pj.x, mision.m.p[k].en[1] - mision.pj.z) < 0.95;
function avisar(x, s = 4) {
  mision.aviso = x;
  mision.avisoT = vida + s;
}
function usar() {
  if (!mision || !ui.carta.hidden) return;
  if (mision.guerra) return void (mision.ataca = true);
  if (mision.lance) return void (mision.da = true);
  if (mision.sigilo) return void (mision.accion = true);
  if (mision.forcejeo) return golpear();
  const k = objetivo(), q = mision.m.p[k], { pj } = mision;
  if (!alAlcance(k) || mision.gesto) return;
  mision.camino = null;
  pj.ry = atan2(q.en[0] - pj.x, q.en[1] - pj.z) || pj.ry;
  if (q.vale === 0) {
    mision.errores++;
    mision.hechos.add(k);
    son("no");
    return avisar(q.no, 6);
  }
  if (q.mira !== undefined) pj.ry = q.mira;
  if (mision.obra && k >= TAREA.tirar && k <= TAREA.asera && mision.obra.vigila) {
    // somebody was going by with a torch
    mision.golpes = 0;
    mision.visto = (mision.visto || 0) + 1;
    mision.obra.soltar();
    son("alarma");
    return avisar("Os ha oído un vecino. Suelta y espera a que pase con su antorcha.", 5);
  }
  if (q.golpes && vida - (mision.ultimo ?? -9) > 1.6) mision.tanda = vida;
  mision.ultimo = q.golpes ? vida : -9;
  if (q.golpes) mision.obra?.dar(k, mision.golpes + 1, q.golpes);
  if (q.golpes && ++mision.golpes < q.golpes) {
    mision.golpe = 1;
    if (q.clip === "Brace") son("esfuerzo"), son("piedra");
    else son(q.son || "golpe");
    mision.gesto = { clip: q.clip || "Serve", hasta: vida + 0.28, k: -1, desde: vida };
    return;
  }
  if (q.quieto) return void (mision.espera = { k, desde: vida });
  hacer(k);
}
function hacer(k) {
  const q = mision.m.p[k];
  mision.golpes = 0;
  mision.espera = null;
  mision.hechos.add(k);
  mision.salida = [mision.pj.x, mision.pj.z];
  if (mision.m.atado && q.clip === "Strain") {
    // the ropes give way: everybody around recoils
    mision.suelto = vida;
    son("rompe");
    const c = mundo.util("sogas");
    c.position.set(mision.pj.x + 0.35 * sin(mision.pj.ry), 0, mision.pj.z + 0.35 * cos(mision.pj.ry));
    setTimeout(() => mision && scene.add(c), 420);
    mision.cosas.push(c);
  }
  if (/^dios_/.test(q.x)) (mision.rotos ??= {})[k] = vida + 0.12;
  if (q.lleva) mision.lleva = q.lleva;
  mision.gesto = { clip: q.clip || "Serve", hasta: vida + (q.clip === "Blow" ? 2.6 : 1.5), k, desde: vida };
  son(q.clip === "Blow" ? "cuerno" : q.son || (q.golpes ? "golpe" : "bien"));
  if (q.hombre) mision.van.push({ q, desde: vida });
  if (q.di) avisar(q.di, 7);
  if (q.trae) mision.sigue.push(q.trae);
}
function trasGesto(k) {
  const q = mision.m.p[k];
  if (k < 0 || !q) return;
  if (q.quita) mision.lleva = "";
  if (q.otra) mision.otra = q.otra;
  if (q.rompe) {
    const c = mundo.util("cascos");
    c.position.copy(mision.marcas[k].position);
    mision.marcas[k].visible = false;
    mision.marcas.push(c);
    scene.add(c);
  }
  if (q.da) mision.lleva = q.da;
  else if (q.lleva) mision.lleva = q.clip === "Lift" ? q.lleva : "";
  const o = mision.marcas[k];
  if (o && (q.da || /ídolo|cesto/.test(q.x)) && q.x !== "agua") o.visible = false;
  if (/puertas/.test(q.b)) (mision.puertas = true), (mision.lleva = "puertas");
}
// Where a guard looks: from side to side, always at the same pace
const mirada = (g, s) => g.mira + g.gira * 0.62 * sin(s * 0.75 + g.en[0]);
function andar(dt) {
  const { pj, m, p } = mision;
  if (mision.gesto && vida >= mision.gesto.hasta) {
    trasGesto(mision.gesto.k);
    mision.gesto = null;
  }
  mision.golpe *= 0.85;
  let ax = (teclas.has("KeyD") || teclas.has("ArrowRight") ? 1 : 0) - (teclas.has("KeyA") || teclas.has("ArrowLeft") ? 1 : 0), az = (teclas.has("KeyS") || teclas.has("ArrowDown") ? 1 : 0) - (teclas.has("KeyW") || teclas.has("ArrowUp") ? 1 : 0);
  let v = teclas.has("ShiftLeft") || teclas.has("ShiftRight") ? CARRERA : 1.75, dx = 0, dz = 0;
  if (ax || az) {
    mision.camino = null;
    mision.espera = null;
    const l = hypot(ax, az), c = cos(giro), s = sin(giro);
    (dx = (ax * c + az * s) / l), (dz = (-ax * s + az * c) / l);
  } else if (mision.camino) {
    const c = mision.camino;
    c.d += v * dt;
    const [x, z] = enRuta(c.p, c.d + 0.25), d = hypot(x - pj.x, z - pj.z);
    if (hypot(c.p.at(-1)[0] - pj.x, c.p.at(-1)[1] - pj.z) < 0.3 || c.d > c.l + 1.5) mision.camino = null;
    else if (d > 0.01) (dx = (x - pj.x) / d), (dz = (z - pj.z) / d);
  }
  if (m.lento) v = min(v, 1.1);
  if (mision.gesto) dx = dz = 0;
  const ox = pj.x, oz = pj.z;
  if (dx || dz) {
    let x = clamp(pj.x + dx * v * dt, -13, 13), z = clamp(pj.z + dz * v * dt, -14, 9);
    [x, z] = fuera(mision.obst, x, z);
    for (const a of Object.values(mision.gente || {})) if (a !== pj && a.n !== pj.n && !mision.sigue.includes(a.n)) {
      const d = hypot(x - a.x, z - a.z);
      if (d < 0.58 && d > 1e-3) (x = a.x + ((x - a.x) / d) * 0.58), (z = a.z + ((z - a.z) / d) * 0.58);
    }
    [x, z] = fuera(mision.obst, x, z, CUERPO - 0.03);
    pj.x = x;
    pj.z = z;
    const q = atan2(dx, dz), g = ((q - pj.ry + PI * 3) % (PI * 2)) - PI;
    pj.ry += g * min(1, dt * 11);
  }
  const paso = hypot(pj.x - ox, pj.z - oz), rapido = paso / max(dt, 1e-3);
  pj.metros += paso;
  const dos = /cántaro|cesto|panal|piedra|leña|gavilla/.test(mision.lleva);
  if (m.atado_) pj.k = { atado: m.atado_ };
  pj.lleva = mision.lleva || m.mano || "";
  pj.otra = mision.otra;
  // whoever stops pulling loses ground
  const tanda = m.p[objetivo()], sigue_ = tanda?.golpes && vida - (mision.ultimo ?? -9) < 0.75;
  if (tanda?.afloja && mision.golpes && vida - mision.ultimo > 1.4) mision.golpes--, (mision.ultimo = vida - 0.7);
  const atado = m.atado && !mision.suelto, columnas = tanda?.clip === "Brace" && mision.gesto?.clip !== "Halt";
  pj.atado = m.atado;
  // the strain follows the blows on the key: each one lifts it, and it sinks when he rests
  const tira = (atado || columnas) && tanda?.golpes ? 0.45 * (mision.golpes / tanda.golpes) + 0.55 * Math.exp(-2.6 * (vida - (mision.golpes ? mision.ultimo : -9))) : 0;
  mision.esfuerzo = (mision.esfuerzo || 0) + (tira - (mision.esfuerzo || 0)) * min(1, dt * 11);
  pj.gasto = tanda?.golpes ? mision.golpes / tanda.golpes : 0;
  if (mision.suelto && mision.gesto?.clip === "Strain") (pj.gasto = 1), (pj.accion = { clip: "Strain", fr: 0.7 + 0.3 * min(1, (vida - mision.gesto.desde) / 0.45), desde: 2 });
  else if (columnas && mision.esfuerzo > 0.03 && !(rapido > 0.25)) pj.accion = { clip: "Brace", fr: 0.06 + 0.6 * mision.esfuerzo + 0.008 * sin(vida * 55) * mision.esfuerzo };
  else if (mision.gesto?.clip === "Brace" && mision.gesto.k >= 0) pj.accion = { clip: "Brace", fr: 0.62 + 0.38 * suave(vida - mision.gesto.desde, 0, 1.3) };
  else if (atado && !(rapido > 0.25)) pj.accion = mision.esfuerzo > 0.06 ? { clip: "Strain", fr: 0.68 * min(1, mision.esfuerzo) + 0.006 * sin(vida * 60) * mision.esfuerzo, desde: 1 } : { clip: "Bound", desde: 0 };
  else if (sigue_ && !(rapido > 0.25)) pj.accion = { clip: tanda.clip || "Serve", desde: (vida - mision.tanda) % 1.5 };
  else if (mision.gesto) pj.accion = { clip: mision.gesto.clip, desde: vida - mision.gesto.desde };
  else if (rapido > 0.25) pj.accion = { clip: rapido > 2.3 ? "Run" : mision.lleva === "puertas" ? "Haul" : "Walk", metros: pj.metros, brazos: atado ? "Bound" : dos ? "Bear" : m.ciego ? "Offer" : m.lento ? "Ache" : null };
  else if (mision.espera) pj.accion = { clip: m.p[mision.espera.k].clip || "Contemplate", desde: 0 };
  else pj.accion = { clip: dos ? "Bear" : m.ciego ? "Halt" : m.lento ? "Ache" : mision.lleva === "antorcha" ? "Lift" : m.p[0].clip === "Bound" && !mision.hechos.size ? "Bound" : "Idle", desde: 0 };
  // guards look from side to side; whoever steps into the light of their eyes goes back
  for (const g of mision.guardias) {
    g.ry = mirada(g, vida);
    const d = hypot(pj.x - g.en[0], pj.z - g.en[1]), a = atan2(pj.x - g.en[0], pj.z - g.en[1]), q = abs(((a - g.ry + PI * 3) % (PI * 2)) - PI);
    if (d < g.r && q < 0.5 && vista(p.e.solids, [g.en[0], 1.5, g.en[1]], [pj.x, 1.2, pj.z])) {
      [pj.x, pj.z] = mision.salida;
      mision.camino = null;
      mision.visto = (mision.visto || 0) + 1;
      son("no");
      avisar("Te han visto. Espera a que miren hacia otro lado.");
    }
  }
  if (mision.espera) {
    const q = m.p[mision.espera.k];
    if (vida - mision.espera.desde >= q.quieto) hacer(mision.espera.k);
  }
}
// Those who are present and have nothing to do in the mission live: they shift from one gesture to another, look at each other and at the player,
// take a few steps and come back. Whoever is sitting, tied, praying or busy goes on with it.
const CALMA = /^(Idle|Contemplate|Guard|Speak|Offer|Halt|Spear|Bear|Lift|Point|Accuse)$/;
function ambiente(dt, ocultos) {
  const { p, pj, m } = mision, vivos = (mision.vivos ??= {}), base = (mision.base ??= p.e.cuadro(mision.fin)), out = {}, azar = (V) => noise((V.n0 += 1.37));
  Object.entries(base).forEach(([n, a], orden) => {
    if (ocultos.includes(n) || n === pj.n || a.m || a.fijo || !CALMA.test(a.accion.clip)) return;
    const V = (vivos[n] ??= { x: a.x, z: a.z, ry: a.ry, n0: orden * 13.1 + 3, hasta: vida + 0.4 + 2.2 * noise(orden * 5), metros: 0, mira: a.ry, ahora: { clip: a.accion.clip, desde: 0 }, antes: null, cambio: -9 });
    const pasa = (accion) => { if (accion.clip !== V.ahora.clip) (V.antes = V.ahora), (V.cambio = vida); V.ahora = accion; };
    const lejos = hypot(pj.x - V.x, pj.z - V.z), hacia = (x, z) => atan2(x - V.x, z - V.z), arma = a.k?.lleva || a.lleva, soldado = /^(Guard|Spear)$/.test(a.accion.clip);
    // the ropes have burst: a leap back, arms over the head
    if (mision.suelto && vida - mision.suelto < 3.2 && lejos < 6) {
      if (!V.huye) V.huye = true, V.meta = null;
      const s = min(1, dt * 1.6) * (vida - mision.suelto < 0.7 ? 1 : 0), d = lejos || 1;
      [V.x, V.z] = fuera(mision.obst, V.x + ((V.x - pj.x) / d) * s, V.z + ((V.z - pj.z) / d) * s);
      V.mira = hacia(pj.x, pj.z);
      pasa({ clip: vida - mision.suelto < 2.2 ? "Ears" : "Halt", desde: 0 });
    } else if (V.meta) {
      const d = hypot(V.meta[0] - V.x, V.meta[1] - V.z), s = min(d, 0.95 * dt), nx = V.x + ((V.meta[0] - V.x) / (d || 1)) * s, nz = V.z + ((V.meta[1] - V.z) / (d || 1)) * s;
      const choca = lejos < 0.95 || Object.values(vivos).some((o) => o !== V && hypot(o.x - nx, o.z - nz) < 0.72);
      if (d < 0.05 || choca) (V.meta = null), (V.hasta = vida + 2 + 3 * azar(V)), pasa({ clip: "Idle", desde: 0 });
      else {
        V.mira = hacia(...V.meta);
        (V.x = nx), (V.z = nz), (V.metros += s);
        pasa({ clip: "Walk", metros: V.metros, brazos: arma ? (arma === "lanza" ? "Spear" : a.accion.clip === "Idle" ? null : a.accion.clip) : null });
      }
    } else if (vida > V.hasta) {
      const q = azar(V);
      V.hasta = vida + 2.6 + 3.4 * azar(V);
      if (q < 0.4) {
        // some steps away, or back to the place
        const r = 0.5 + 0.7 * azar(V), g = azar(V) * PI * 2, x = V.x === a.x ? a.x + r * sin(g) : a.x + 0.4 * r * sin(g), z = V.z === a.z ? a.z + r * cos(g) : a.z + 0.4 * r * cos(g), [lx, lz] = fuera(mision.obst, x, z);
        if (hypot(lx - x, lz - z) < 0.04 && hypot(pj.x - x, pj.z - z) > 1.2 && !m.p.some((o) => hypot(o.en[0] - x, o.en[1] - z) < 0.9) && !Object.values(vivos).some((o) => o !== V && hypot((o.meta?.[0] ?? o.x) - x, (o.meta?.[1] ?? o.z) - z) < 0.85)) V.meta = [x, z];
      }
      if (!V.meta) {
        const otros = Object.values(vivos).filter((o) => o !== V && hypot(o.x - V.x, o.z - V.z) < 4), w = azar(V);
        V.vista = w < 0.45 ? "pj" : w < 0.8 && otros.length ? otros[floor(azar(V) * otros.length)] : null;
        const gestos = arma ? [a.accion.clip] : soldado ? ["Guard", "Idle", "Guard", "Search"] : a.accion.clip === "Lift" || a.accion.clip === "Accuse" ? [a.accion.clip, "Idle", "Point"] : ["Idle", "Contemplate", "Idle", "Offer", a.accion.clip];
        const c = gestos[floor(azar(V) * gestos.length)];
        pasa({ clip: c === "Speak" ? "Idle" : c, desde: 0 });
      }
    }
    if (!V.meta && !V.huye) V.mira = V.vista === "pj" ? hacia(pj.x, pj.z) : V.vista ? hacia(V.vista.x, V.vista.z) : a.ry;
    V.ry += (((V.mira - V.ry + PI * 3) % (PI * 2)) - PI) * min(1, dt * 4.5);
    const k = suave(vida - V.cambio, 0, 0.4);
    out[n] = { ...a, x: V.x, z: V.z, ry: V.ry, accion: V.ahora, mezcla: k < 1 && V.antes ? [[V.antes, 1 - k], [V.ahora, k]] : [[V.ahora, 1]] };
  });
  return out;
}
function misionCuadro(dt) {
  if (!mision) return;
  if (mision.guerra) return guerraCuadro(dt);
  if (mision.lance) return lanceCuadro(dt);
  if (mision.sigilo) return sigiloCuadro(dt);
  if (mision.forcejeo) return forcejeoCuadro(dt);
  const { m, p, pj } = mision, activa = ui.carta.hidden;
  vida += dt;
  if (activa) andar(dt);
  const k = objetivo(), q = m.p[k], cerca = alAlcance(k);
  // every open option is marked, or only the next step when there is an order
  mundo.marcar(k < 0 ? [] : m.orden ? [m.p[k].en] : m.p.filter((_, j) => !mision.hechos.has(j)).map((o) => o.en), vida);
  const extra = [(f) => {
    m.p.forEach((o, j) => {
      const e = o.x === "lámpara" && mision.hechos.has(j);
      if (e) f.push(["fuego", o.en[0] + 0.07, 0.07, o.en[1], 0.2]);
      if (o.x === "antorcha" && mision.hechos.has(j)) f.push(["fuego", o.en[0], 0.9, o.en[1], 0.3]);
    });
  }];
  for (const g of mision.guardias) {
    aplicar(g.f, [[{ clip: "Guard", desde: 0 }, 1]], vida);
    g.f.obj.rotation.y = g.ry ?? g.mira;
    g.cono.rotation.y = g.ry ?? g.mira;
  }
  for (const a of mision.asnas) {
    const suelta = !mision.hechos.has(a.k), o = a.obj;
    if (!suelta) {
      const orden = [...mision.hechos].indexOf(a.k), d = hypot(pj.x - o.position.x, pj.z - o.position.z), lejos = 1.5 + orden * 1.1;
      a.anda = d > lejos;
      if (a.anda) {
        const s = min(d - lejos, 1.9 * dt), nx = o.position.x + ((pj.x - o.position.x) / d) * s, nz = o.position.z + ((pj.z - o.position.z) / d) * s;
        [o.position.x, o.position.z] = fuera(mision.obst, nx, nz, 0.5);
        o.rotation.y = atan2(pj.x - o.position.x, pj.z - o.position.z);
        a.d = (a.d || 0) + s;
      }
    }
    a.pose(a.anda ? "Walk" : suelta ? "Graze" : "Idle", a.anda ? (a.d / 1.25) * 1.2 : vida);
  }
  // those who have been called walk behind the player
  const ocultos = [...(m.oculta || []), pj.n, ...mision.sigue], acomp = mision.sigue.map((n, j) => {
    const f = p.fig[n], o = (mision.pos ??= {}), base = o[n] ?? (o[n] = (() => { const a = p.e.cuadro(mision.fin)[n]; return a ? { n, x: a.x, z: a.z, ry: a.ry, y: 0, metros: 0, accion: { clip: "Idle" } } : null; })());
    if (!base) return null;
    const meta = [pj.x - 0.9 * (j + 1) * sin(pj.ry) + 0.4 * (j % 2 ? 1 : -1), pj.z - 0.9 * (j + 1) * cos(pj.ry)], d = hypot(meta[0] - base.x, meta[1] - base.z);
    if (d > 0.5) {
      const s = min(d, 1.8 * dt), a = base.x, b = base.z;
      [base.x, base.z] = fuera(mision.obst, a + ((meta[0] - a) / d) * s, b + ((meta[1] - b) / d) * s);
      base.ry = atan2(meta[0] - a, meta[1] - b);
      base.metros += hypot(base.x - a, base.z - b);
      base.accion = { clip: "Walk", metros: base.metros };
    } else base.accion = { clip: "Idle", desde: 0 };
    return [f, base];
  });
  // the images shake at each blow, lean, and break with the last one
  m.p.forEach((o, j) => {
    if (!/^dios_/.test(o.x)) return;
    const s = vida - (mision.rotos?.[j] ?? 1e9), malla = mision.marcas[j], suya = j === k && mision.golpes;
    mundo.quebrar(malla, s);
    malla.rotation.z = s >= 0 ? 0 : suya ? 0.05 * mision.golpe * sin(vida * 47) + 0.035 * mision.golpes : 0;
    if (s >= 0 && s - dt < 0) son("derrumbe");
    if (s > 0 && s < 1.8) extra.push((f) => void f.push(["polvo", o.en[0], 0.1, o.en[1], 0.9, 1 - s / 1.8]));
    if (o.n) {
      const q = (mision.letreros ??= {})[j] ??= (() => { const x = mundo.placa(o.n, true); scene.add(x); mision.cosas.push(x); return x; })(), alto = clamp(hypot(o.en[0] - camera.position.x, o.en[1] - camera.position.z) * 0.03, 0.045, 0.34);
      q.position.set(o.en[0], 1.65 + alto, o.en[1]);
      q.scale.set(alto * q.userData.ancho, alto, 1);
      q.visible = guardado.nombres && s < 0;
    }
  });
  const cuerpos = m.obra ? obraCuadro(dt, activa) : m.filas ? filasCuadro(dt) : ambiente(dt, ocultos);
  if (mision.obra) extra.push(obraLuces);
  const fuera_ = cuerpos ? [...ocultos, ...Object.keys(cuerpos)] : ocultos;
  for (const n in cuerpos) if (!cuerpos[n]) delete cuerpos[n];
  const r = dibujar(p, mision.fin, vida, { sin: fuera_, cuerpos, jugador: pj, extra, vista: camaraMision });
  mision.gente = r.gente;
  for (const x of acomp) if (x) {
    x[0].obj.visible = true;
    x[0].obj.position.set(x[1].x, 0, x[1].z);
    x[0].obj.rotation.y = x[1].ry;
    aplicar(x[0], [[x[1].accion, 1]], vida);
    x[0].cara(0, vida, "");
  }
  if (acomp.length) renderer.render(scene, camera);
  ui.velo.style.opacity = 0;
  const total = m.p.filter((o) => o.vale !== 0).length, van = total - pendientes().length;
  if (k < 0 && !mision.gesto && activa && !mision.acabada) {
    mision.acabada = true;
    son("fin");
    carta("Misión cumplida", m.fin, [["Continuar el relato", () => terminarMision(true, true)]]);
    pantalla();
  }
  if (k < 0) return;
  poner(ui.orden, vida < mision.avisoT ? mision.aviso : mision.espera && q.oye ? q.oye : mision.obra?.vigila && k >= TAREA.tirar && k <= TAREA.asera ? "¡Quietos! Pasa un vecino. No hagas ruido." : mision.obra?.avisa && k >= TAREA.tirar && k <= TAREA.asera ? "Se acerca una antorcha…" : `${van} de ${total}. ${q.b.replace(/[.»]*$/, (x) => x)}${q.golpes ? `. Pulsa ${q.golpes} veces` : ""}${q.quieto ? `. Quédate quieto ${Math.round(q.quieto)} segundos` : ""}.`);
  ui.avance.hidden = !(q.golpes || mision.espera);
  ui.avance.value = q.golpes ? mision.golpes / q.golpes : mision.espera ? (vida - mision.espera.desde) / q.quieto : 0;
  ui.usar.disabled = !cerca || !!mision.gesto || !!mision.espera;
  poner(ui.usar, cerca ? `${q.b} (E)` : "Acércate al aro de luz");
  ui.ir.disabled = cerca || !!mision.camino;
}
function irAlObjetivo() {
  if (mision?.guerra) return void (mision.guerra.automatico = !mision.guerra.automatico);
  if (mision?.sigilo) return mostrarCamino();
  if (!mision || mision.forcejeo || mision.lance) return;
  const k = objetivo();
  if (k < 0 || !mision) return;
  const { pj } = mision, c = mision.mapa.ruta([pj.x, pj.z], mision.m.p[k].en);
  mision.camino = { p: c, d: 0, l: c.slice(1).reduce((s, q, i) => s + hypot(q[0] - c[i][0], q[1] - c[i][1]), 0) };
}
function camaraMision() {
  const { pj, p } = mision, h = p.lugar.dentro ? 1.5 : 1.35, objetivo = [pj.x, h, pj.z];
  let d = p.lugar.dentro ? 3.4 : 4.6, eye;
  const solidos = mision.obra ? p.e.solids.filter((o) => o.x !== 0 || o.z !== -5) : p.e.solids;
  for (; d > 0.9; d -= 0.25) {
    eye = [pj.x + sin(giro) * cos(alza) * d, h + sin(alza) * d, pj.z + cos(giro) * cos(alza) * d];
    // the arms of the image are wider than its base: the camera does not go in among them
    const idolo = mision.obra && abs(eye[0]) < 1.25 && abs(eye[2] + 5) < 0.95 && eye[1] < 3.4;
    if (!idolo && vista(solidos, objetivo, eye)) break;
  }
  return { eye, target: objetivo, fov: 50 };
}
function terminarMision(sigueRelato, cumplida = false) {
  if (mision.cuello) mision.cuello.o.quaternion.copy(mision.cuello.entra);
  for (const n in mision.p.fig) delete mision.p.fig[n].apunta;
  if (mision.lote) scene.remove(mision.lote);
  for (const o of mision.cosas || []) scene.remove(o);
  const { i, marcas = [], asnas = [], guardias = [], vistas = [], estaca, fin } = mision;
  for (const o of [...vistas.flatMap((v) => [v.suelo, v.marca]), estaca]) o && scene.remove(o);
  secar();
  mundo.marcar([], 0);
  for (const o of [...marcas, ...asnas.map((a) => a.obj), ...guardias.flatMap((g) => [g.f.obj, g.cono])]) o && scene.remove(o);
  const id = cap + "." + i;
  mision = null;
  teclas.clear();
  puestas.delete(cap + ".m" + i);
  ui.herida.style.opacity = 0;
  if (!sigueRelato) return;
  if (!guardado.hechas.includes(id)) guardado.hechas.push(id);
  if (cumplida) guardado.ganadas = [...new Set([...(guardado.ganadas || []), id])];
  guardar();
  reproducir(fin + 0.15);
}

// ---- battles ------------------------------------------------------------------------------------
const ENEMIGOS = ["E1", "E2", "E3", "E4", "E5", "E6"];
async function empezarGuerra(i, m, base, yo, fin, directo) {
  const op = m.guerra, quienes = [m.h, ...m.aliados], rivales = ENEMIGOS.slice(0, op.juntos + 2), g = Object.fromEntries([...quienes, ...rivales].map((n) => [n, [0, 0, 0]]));
  const p = await preparar({ v: base.v, en: m.en, op: m.op, luz: m.luz || base.luz, foco: m.h, tropas: m.tropas, fx: m.fx, carros: m.carros, g }, relojes[cap], cap + ".m" + i);
  if (yo !== turno) return;
  const guerra = new Guerra({ ...op, aliados: m.aliados.length }, p.e.solids, fuera(p.e.solids, ...m.ini));
  // each body of the simulation has a figure
  const papeles = [[m.h, guerra.heroe, op.arma, m.h === "Sansón" ? 0 : 0xc9d6e6], ...m.aliados.map((n, k) => [n, guerra.aliados[k], n[0] === "S" && n.length === 2 ? "" : "espada", 0xc9d6e6]), ...rivales.map((n, k) => [n, guerra.enemigos[k], k % 3 === 1 ? "lanza" : "", 0xe0a08a])];
  mision = { i, m, p, fin, guerra, papeles, hechos: new Set(), errores: 0, sonados: new Set(), pj: guerra.heroe, sangre: 0 };
  giro = op.giro || 0;
  alza = 0.34;
  vida = 0;
  poner(ui.titulo, m.t);
  poner(ui.nota, "");
  carta(m.t, m.d, [["Comenzar la batalla", () => ((ui.carta.hidden = true), pantalla(), son("cuerno"))], ["Omitir", () => terminarMision(true)]]);
  if (directo) ui.carta.hidden = true;
  pantalla();
}
// What the body shows for what it does
function gestoDe(c) {
  const u = mision.guerra.lleva(c), anda = c.rapidez > 0.3;
  if (c.hace === "cae") return { clip: "Fall", seg: u };
  if (c.hace === "tocado") return { clip: "Fall", seg: 0.26 * sin(PI * clamp(u / 0.45)) };
  if (c.hace === "aturdido") return { clip: "Fall", seg: 0.2 + 0.05 * sin(u * 9) };
  if (c.hace === "avisa") return { clip: "Attack", seg: 0.1 + (0.5 * u) / AVISO };
  if (c.hace === "golpea") {
    // the clips land their blow at 0.865 and 0.765 seconds
    if (c.bando === "enemigo") return { clip: "Attack", seg: 0.6 + 1.66 * u };
    return (c.golpes + c.i) % 2 ? { clip: "Attack", seg: 0.44 + (0.92 * u) / GOLPE } : { clip: "Chop", seg: 0.34 + (0.92 * u) / GOLPE };
  }
  const brazos = c.hace === "cubre" ? "Parry" : "Guard";
  return anda ? { clip: c.rapidez > 2.7 ? "Run" : "Walk", metros: c.metros, brazos } : { clip: brazos, desde: 0 };
}
function actuar(c, n, arma, escudo, ahora) {
  const accion = gestoDe(c), clave = accion.clip + (accion.brazos || "") + (accion.seg === undefined ? "" : c.hace);
  if (c.clave !== clave) (c.previa = c.actual), (c.clave = clave), (c.cambio = ahora);
  c.actual = accion;
  const w = c.previa ? suave(ahora - c.cambio, 0, 0.14) : 1, u = mision.guerra.lleva(c);
  return { n, x: c.x, z: c.z, y: c.hace === "cae" && c.bando === "enemigo" ? -0.75 * max(0, u - 1.9) : 0, ry: c.ry, accion, lleva: arma, escudo, mezcla: w < 1 ? [[c.previa, 1 - w], [accion, w]] : [[accion, 1]] };
}
const SONIDO = { acierto: "acero", cae: "caer", escudo: "escudo", justo: "justo", herida: "herido", aire: "aire", madera: "golpe", derrumba: "caer" };
function guerraCuadro(dt) {
  const { guerra: g, m, p, papeles } = mision, activa = ui.carta.hidden, h = g.heroe;
  vida += dt;
  if (activa) {
    const tecla = (...k) => k.some((x) => teclas.has(x)), ax = tecla("KeyD", "ArrowRight") - tecla("KeyA", "ArrowLeft"), az = tecla("KeyS", "ArrowDown") - tecla("KeyW", "ArrowUp"), l = hypot(ax, az) || 1, c = cos(giro), s = sin(giro);
    if (ax || az || mision.ataca || tecla("Space")) g.automatico &&= !!mision.prueba;
    g.paso(dt, { dx: (ax * c + az * s) / l, dz: (-ax * s + az * c) / l, corre: tecla("ShiftLeft", "ShiftRight"), ataca: mision.ataca, cubre: tecla("Space") });
    mision.ataca = false;
    // the camera turns by itself, slowly, towards those who fight
    const cerca = g.vivos().filter((e) => hypot(e.x - h.x, e.z - h.z) < 6);
    if (cerca.length && vida > (mision.mirado || 0)) {
      const q = desvio(giro, atan2(h.x - cerca.reduce((s, e) => s + e.x, 0) / cerca.length, h.z - cerca.reduce((s, e) => s + e.z, 0) / cerca.length));
      if (abs(q) > 0.45) giro += Math.sign(q) * min(1.1, abs(q) - 0.45) * dt;
    }
  }
  for (const s of g.sucesos) if (!mision.sonados.has(s)) {
    mision.sonados.add(s);
    son(SONIDO[s.que]);
    if (s.que === "herida") mision.sangre = 1;
  }
  mision.sangre = max(0, mision.sangre - dt * 1.4);
  const avisan = g.vivos().filter((e) => e.hace === "avisa" && e.contra === h);
  mundo.marcar(avisan.map((e) => [e.x, e.z]), vida * 4, 0xff4a2a);
  const cuerpos = {}, ocultos = Object.keys(p.guion.g);
  for (const [n, c, arma, escudo] of papeles) if (!c.fuera) cuerpos[n] = actuar(c, n, arma, escudo, vida);
  const extra = [(f) => {
    for (const s of g.sucesos) {
      const u = g.t - s.t, k = 1 - u / 0.7;
      if (s.que === "cae") f.push(["polvo", s.x, 0, s.z, 0.8, k]);
      else if (s.que === "madera" || s.que === "derrumba") f.push(["polvo", s.x, 0.2, s.z, s.que === "derrumba" ? 1.8 : 0.7, k]);
      else if (s.que !== "aire" && u < 0.16) f.push(["fuego", s.x, 1.15, s.z, 0.16, 1 - u / 0.16]);
    }
    // what falls burns: "la destruyeron por completo"
    for (const r of g.ruinas) if (r.vida <= 0) f.push(["fuego", r.x, 0.2, r.z - 0.3, 1.5], ["humo", r.x, 1, r.z - 0.6, 1.8]);
  }];
  for (const r of g.ruinas) {
    const o = p.lugar.partes[r.n], u = g.t - r.golpe, tiembla_ = u < 0.3 ? 0.04 * (1 - u / 0.3) * sin(u * 60) : 0;
    if (r.n === "puerta") (mision.golpe = u < 0.3 ? 1 - u / 0.3 : 0), (mision.puertas = r.vida <= 0);
    else (o.rotation.x = r.vida <= 0 ? -1.35 * suave(u, 0, 0.9) ** 2 : 0), (o.rotation.z = tiembla_);
  }
  const faltan = g.ruinas.filter((r) => r.vida > 0);
  // whoever runs for the ford is marked in gold
  if (!avisan.length && m.guerra.huyen) mundo.marcar(g.vivos().filter((e) => e.huye).map((e) => [e.x, e.z]), vida * 2, 0xffc23a);
  if (!avisan.length && !g.vivos().length && faltan.length) mundo.marcar(faltan.map((r) => [r.x, r.z + 1.1]), vida);
  dibujar(p, mision.fin, vida, { sin: ocultos, cuerpos, extra, vista: camaraGuerra });
  ui.velo.style.opacity = 0;
  ui.herida.style.opacity = max(mision.sangre * 0.9, h.vida <= 2 && h.vida > 0 ? 0.28 + 0.1 * sin(vida * 5) : 0);
  if (ui.fuerzas.dataset.v !== String(h.vida)) {
    ui.fuerzas.dataset.v = h.vida;
    ui.fuerzas.setAttribute("aria-label", `Fuerzas: ${h.vida} de ${VIDA}`);
    ui.fuerzas.replaceChildren(...Array.from({ length: VIDA }, (_, k) => Object.assign(document.createElement("i"), { className: k < h.vida ? "" : "vacia" })));
  }
  ui.avance.hidden = false;
  ui.avance.value = m.guerra.aguanta ? g.t / m.guerra.aguanta : (g.caidos + g.ruinas.length * 2 - faltan.length * 2) / (g.op.enemigos + g.ruinas.length * 2);
  poner(ui.orden, m.guerra.aguanta ? `Resiste: quedan ${max(0, Math.ceil(m.guerra.aguanta - g.t))} segundos.` : g.quedan <= 0 && faltan.length ? `Derriba las defensas: quedan ${faltan.length}.` : g.quedan === 1 ? "Queda uno, el más fuerte." : `Quedan ${g.quedan} enemigos.${m.guerra.huyen ? ` Han cruzado ${g.escapan}; no dejes pasar a más de ${m.guerra.huyen.dejan}.` : ""}`);
  ui.usar.disabled = ui.ir.disabled = false;
  poner(ui.usar, "Golpear (E)");
  poner(ui.ir, g.automatico ? "Pelear yo" : "Automático");
  if (g.estado === "pelea" || mision.acabada || !activa) return;
  mision.acabada = true;
  mundo.marcar([], 0);
  // a battle that Israel lost is told as lost, whatever the player does
  if (g.estado === "derrota" && !m.guerra.aguanta)
    carta(h.vida > 0 ? "Se escapan por el vado" : "Has caído", h.vida > 0 ? "Han cruzado demasiados. Colócate delante del paso y corre primero hacia los del aro dorado." : "Cubre los golpes cuando veas el aro rojo y responde después. Puedes intentarlo otra vez o seguir con el relato.", [["Volver a intentarlo", repetirGuerra], ["Continuar el relato", () => terminarMision(true)]]);
  else son("fin"), carta(m.guerra.aguanta ? "La batalla está perdida" : "Fin de la batalla", m.fin, [["Continuar el relato", () => terminarMision(true, true)]]);
  pantalla();
}
function repetirGuerra() {
  const { i } = mision;
  terminarMision(false);
  empezarMision(i, true);
}
function camaraGuerra() {
  const { guerra: g, p, sangre } = mision, { x, z } = g.heroe, h = 1.25, target = [x - 0.6 * sin(giro), h, z - 0.6 * cos(giro)];
  let d = 5, eye;
  for (; d > 1.4; d -= 0.25) {
    eye = [x + sin(giro) * cos(alza) * d, h + sin(alza) * d, z + cos(giro) * cos(alza) * d];
    if (vista(p.e.solids, [x, h + 0.4, z], eye)) break;
  }
  return { eye: eye.map((q, j) => q + 0.05 * sangre * sin(vida * 60 + j * 2)), target, fov: 52 };
}

// ---- the escape and the struggles ---------------------------------------------------------------
const GUARDIAS = FORTALEZA.guardias.map((_, i) => "E" + (i + 1));
// Two gestures in a row melt into each other
function fundir(c, accion, clave, dura = 0.16) {
  if (c.clave !== clave) (c.previa = c.actual), (c.clave = clave), (c.cambio = vida);
  c.actual = accion;
  const w = c.previa ? suave(vida - c.cambio, 0, dura) : 1;
  return w < 1 ? [[c.previa, 1 - w], [accion, w]] : [[accion, 1]];
}
const pulsada = (...k) => k.some((x) => teclas.has(x));
// Where the keys point, seen from the camera
function rumbo() {
  const ax = pulsada("KeyD", "ArrowRight") - pulsada("KeyA", "ArrowLeft"), az = pulsada("KeyS", "ArrowDown") - pulsada("KeyW", "ArrowUp"), l = hypot(ax, az) || 1, c = cos(giro), s = sin(giro);
  return { dx: (ax * c + az * s) / l, dz: (-ax * s + az * c) / l };
}
async function empezarSigilo(i, m, base, yo, fin, directo) {
  const p = await preparar({ v: base.v, en: m.en, op: m.op, luz: m.luz, foco: m.h, g: Object.fromEntries([m.h, ...GUARDIAS].map((n) => [n, [0, 0, 0]])) }, relojes[cap], cap + ".m" + i);
  if (yo !== turno) return;
  const sigilo = new Infiltracion(), { T } = mundo;
  // what each guard sees, drawn on the ground, and how sure he is, over his head
  const vistas = sigilo.guardias.map(() => {
    const g = new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array((RAYOS + 2) * 3), 3));
    g.setIndex(Array.from({ length: RAYOS }, (_, k) => [0, k + 1, k + 2]).flat());
    const suelo = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, fog: false })), marca = new T.Mesh(new T.OctahedronGeometry(0.15), new T.MeshBasicMaterial({ fog: false }));
    suelo.frustumCulled = false;
    scene.add(suelo, marca);
    return { suelo, marca };
  });
  mision = { i, m, p, fin, sigilo, vistas, hechos: new Set(), errores: 0, sonados: new Set(), pj: sigilo.pj, agachado: true, aviso: "", avisoT: 0, camara: null };
  giro = 0;
  alza = 0.42;
  vida = 0;
  poner(ui.titulo, m.t);
  poner(ui.nota, "");
  const empezar = (agachado) => () => {
    mision.agachado = agachado;
    ui.carta.hidden = true;
    pantalla();
    avisar(FORTALEZA.controles[0].tarea, 8);
  };
  carta(m.t, m.d, [["Escapar con sigilo", empezar(true)], ["Escapar corriendo", empezar(false)], ["Omitir", () => terminarMision(true)]]);
  if (directo) ui.carta.hidden = true;
  pantalla();
}
const RAYOS = 18, tactil = matchMedia("(pointer: coarse)").matches;
// the arrows of a touch screen stay over the panel, whatever its height
new ResizeObserver(() => ui.tarea.offsetHeight && (ui.touch.style.bottom = `${innerHeight - ui.tarea.getBoundingClientRect().top + 8}px`)).observe(ui.tarea);
function dibujarVista({ suelo, marca }, g, S) {
  const cerca = hypot(g.x - S.pj.x, g.z - S.pj.z) < 24, T = S.suelo, pos = suelo.geometry.attributes.position;
  suelo.visible = cerca && S.estado === "juega" && g.hace !== "hiere";
  marca.visible = cerca && (g.nota > 0.02 || g.hace !== "ronda");
  marca.position.set(g.x, g.y + 2.15 + 0.05 * sin(vida * 6), g.z);
  marca.rotation.y = vida * 3;
  marca.scale.setScalar(g.hace === "caza" ? 1.3 : 0.7 + 0.6 * g.nota);
  marca.material.color.set(g.hace === "caza" || g.nota > 0.7 ? 0xff3a22 : g.nota > 0.3 || g.hace === "mira" ? 0xffa030 : 0xffe9a8);
  if (!suelo.visible) return;
  suelo.material.color.set(g.hace === "caza" || g.nota > 0.7 ? 0xff3a22 : g.nota > 0.25 || g.hace === "mira" ? 0xff8a30 : 0xffd27a);
  pos.setXYZ(0, g.x, g.y + 0.06, g.z);
  for (let k = 0; k <= RAYOS; k++) {
    const a = g.ry - 0.6 + (1.2 * k) / RAYOS;
    let r = 0.4;
    for (; r < g.ve; r += 0.3) if (T.alto[T.celda(g.x + sin(a) * r, g.z + cos(a) * r)] > g.y + 1.2) break;
    pos.setXYZ(k + 1, g.x + sin(a) * r, g.y + 0.06, g.z + cos(a) * r);
  }
  pos.needsUpdate = true;
}
function gestoSigilo(a) {
  const S = mision.sigilo, u = S.lleva(a);
  if (a === S.pj) {
    if (a.hace === "muere") return { clip: "Fall", seg: u + vida - (mision.finV ?? vida) };
    if (a.hace === "trepa") return { clip: "Climb", metros: a.trepado };
    if (a.hace === "sube") return u / a.salto.dura < 0.55 ? { clip: "Climb", metros: a.trepado + u } : { clip: "Crouch", desde: 0 };
    if (a.hace === "aire") return { clip: "Jump", seg: 0.32 + 0.2 * clamp(u) };
    if (a.hace === "oculto") return { clip: "Crouch", desde: 0 };
    if (a.hace === "toca") return u < 0.8 ? { clip: "Receive", desde: 0 } : { clip: "Blow", desde: 0 };
    if (S.t < (a.pesa || 0)) return { clip: "Crouch", desde: 0 };
    if (a.rapidez > 0.25) return a.sigilo ? { clip: "Sneak", metros: a.metros } : { clip: a.rapidez > 3 ? "Run" : "Walk", metros: a.metros };
    return { clip: a.sigilo ? "Crouch" : "Idle", desde: 0 };
  }
  if (a.hace === "hiere") return { clip: "Attack", seg: 0.45 + vida - (mision.finV ?? vida) };
  if (a.sube) return { clip: "Climb", metros: a.trepado };
  return a.rapidez > 0.25 ? { clip: a.rapidez > 2.4 ? "Run" : "Walk", metros: a.metros, brazos: "Guard" } : { clip: a.hace === "ronda" ? "Spear" : "Guard", desde: 0 };
}
const cuerpoSigilo = (a, n, lleva) => {
  const accion = gestoSigilo(a);
  return { n, x: a.x, y: a.y, z: a.z, ry: a.ry, accion, lleva, mezcla: fundir(a, accion, accion.clip + (accion.brazos || "") + (accion.seg === undefined ? "" : a.hace)) };
};
const AVISOS = {
  sospecha: "Llevas mucho tiempo aquí. Muévete: empiezan a buscarte.",
  alarma: "¡Vienen a por ti! Cambia de sitio y no dejes que te alcancen.",
  oye: "Un guardia ha notado algo. Apártate de su vista.",
};
const SON_SIGILO = { sospecha: "no", alarma: "alarma", oye: "aire", cae: "caer", paja: "aire", control: "bien", descubierto: "alarma", atrapado: "herido", caida: "caer", cuerno: "bien" };
function sigiloCuadro(dt) {
  const { sigilo: S, m, p, vistas } = mision, activa = ui.carta.hidden, { pj } = S;
  vida += dt;
  if (activa) {
    const orden = mision.prueba ? S.pensar() : { ...rumbo(), corre: pulsada("ShiftLeft", "ShiftRight") || (tactil && !mision.agachado), salta: mision.salta, accion: mision.accion, sigilo: mision.agachado };
    if (orden.corre && (orden.dx || orden.dz)) orden.sigilo = false;
    S.paso(dt, orden);
    mision.salta = mision.accion = false;
  }
  for (const s of S.sucesos) if (!mision.sonados.has(s)) {
    mision.sonados.add(s);
    son(SON_SIGILO[s.que]);
    if (AVISOS[s.que] && (s.que !== "oye" || vida > mision.avisoT)) avisar(AVISOS[s.que], 4);
    if (s.que === "control") avisar(`Punto de control: ${S.nivel.controles[S.control].n}. ${S.nivel.controles[S.control].tarea}.`, 7);
  }
  if (pj.hace === "toca" && !mision.toca && S.lleva(pj) > 0.8) (mision.toca = true), son("cuerno");
  const cuerpos = { [m.h]: cuerpoSigilo(pj, m.h, mision.toca ? "cuerno" : "") };
  S.guardias.forEach((g, k) => {
    dibujarVista(vistas[k], g, S);
    if (hypot(g.x - pj.x, g.z - pj.z) < 30) cuerpos[GUARDIAS[k]] = cuerpoSigilo(g, GUARDIAS[k], k % 2 ? "" : "lanza");
  });
  const { en, y } = S.nivel.meta, seg = S.nivel.controles[S.control + 1]?.en || en;
  mundo.marcar(mision.pista ? mision.pista.filter((q) => hypot(q[0] - pj.x, q[1] - pj.z) > 0.8).slice(0, 5) : S.control === S.nivel.controles.length - 1 ? [[...en, y]] : [], vida);
  if (mision.pista && vida > mision.pistaT) mision.pista = null;
  const cuerno = p.lugar.partes.cuernoPodio;
  cuerno.visible = !mision.toca;
  dibujar(p, mision.fin, vida, { sin: [m.h, ...GUARDIAS], cuerpos, extra: [(f) => f.push(["luz", en[0], y, en[1] - 1.1, 0.9, 0.6])], vista: camaraSigilo });
  ui.velo.style.opacity = 0;
  const peligro = S.caza ? 0.4 + 0.12 * sin(vida * 7) : S.alarma * 0.45;
  ui.herida.style.opacity = S.estado === "atrapado" || S.estado === "caida" ? 0.95 : peligro;
  if (S.estado !== "juega") {
    mision.finV ??= vida;
    if (vida - mision.finV < (S.estado === "cumplida" ? 0.2 : 1.7) || mision.acabada || !activa) return;
    mundo.marcar([], 0);
    if (S.estado === "cumplida") {
      mision.acabada = true;
      son("fin");
      carta("Misión cumplida", m.fin, [["Continuar el relato", () => terminarMision(true, true)]]);
    } else if (mision.prueba) return volverAlControl();
    else {
      const n = S.nivel.controles[S.control].n;
      carta("Misión fallida", { descubierto: "Te han descubierto y han dado la voz de alarma.", atrapado: "Los guardias te han alcanzado y te han matado.", caida: "La caída era demasiado alta. Busca piedras salientes para bajar, o un montón de paja que te reciba." }[S.estado] + ` Vuelves a «${n}».`, [["Volver al punto de control", volverAlControl], ["Omitir misión", () => terminarMision(true)]]);
    }
    return pantalla();
  }
  const paja = pj.hace === "suelo" && S.escondite, hacer = S.enMeta ? "Tocar el cuerno" : paja ? "Esconderse" : pj.hace === "trepa" ? "Soltarse" : "";
  const estado = S.caza ? "Te buscan" : S.alarma > 0.5 ? "¡Te están viendo!" : S.alarma > 0.02 ? "Alguien mira hacia ti" : pj.hace === "oculto" ? "Escondido. Muévete para salir" : `${S.control + 1} de ${S.nivel.controles.length}. ${S.nivel.controles[S.control].n}`;
  poner(ui.orden, vida < mision.avisoT ? mision.aviso : estado + ".");
  ui.avance.hidden = false;
  ui.avance.value = S.alarma;
  ui.avance.setAttribute("aria-label", "Cuánto te ven los guardias");
  ui.usar.disabled = ui.usar.hidden = !hacer;
  if (hacer) poner(ui.usar, hacer + " (E)");
  // the keys are explained at the beginning; afterwards the picture needs the room
  ui.teclas.hidden = vida > 25;
  poner(ui.sigilo, mision.agachado ? "Sigilo: sí (C)" : "Sigilo: no (C)");
  ui.sigilo.setAttribute("aria-pressed", String(mision.agachado));
}
function volverAlControl() {
  const { sigilo: S } = mision;
  S.intento = (S.intento || 0) + 1;
  S.volver();
  Object.assign(mision, { pj: S.pj, finV: undefined, toca: false, camara: null, pista: null, avisoT: 0 });
  mision.sonados.clear();
  teclas.clear();
  giro = 0;
  ui.carta.hidden = true;
  pantalla();
  avisar(S.nivel.controles[S.control].tarea + ".", 7);
}
// The next steps of a way that can be walked, for whoever gets lost
function mostrarCamino() {
  const { sigilo: S } = mision, { pj } = S, r = S.suelo.ruta([pj.x, pj.z], S.nivel.controles[S.control + 1]?.en || S.nivel.meta.en, "heroe");
  mision.pista = r?.slice(1).map((q) => [...q, S.suelo.altura(...q)]);
  mision.pistaT = vida + 12;
}
function camaraSigilo() {
  const { sigilo: S } = mision, { pj } = S, T = S.suelo, h = pj.sigilo || pj.hace === "oculto" ? 1.15 : 1.45, quiere = [pj.x, pj.y + h, pj.z];
  // the point it looks at follows with a little delay, so that vaults and falls do not shake the picture
  const c = (mision.camara ??= { t: quiere, d: 5, alto: alza });
  c.t = c.t.map((q, j) => q + (quiere[j] - q) * (j === 1 ? 0.16 : 0.35));
  const ojo = (d, a) => [c.t[0] + sin(giro) * cos(a) * d, c.t[1] + sin(a) * d, c.t[2] + cos(giro) * cos(a) * d];
  const libre = (a) => {
    for (let d = 5.4; d > 0.6; d -= 0.2) {
      const e = ojo(d, a);
      if (T.altura(e[0], e[2]) < e[1] - 0.5 && T.ve(c.t, e, 0.4) && T.ve([pj.x, pj.y + 0.4, pj.z], e)) return d;
    }
    return 0.6;
  };
  // with a wall behind him it rises to look over it, instead of sticking to his back
  let sube = max(alza, 0.05);
  while (sube < 1.05 && libre(sube) < 3) sube += 0.15;
  c.alto += (sube - c.alto) * 0.09;
  const d = libre(c.alto);
  c.d = d < c.d ? d : min(d, c.d + 0.06);
  const eye = ojo(c.d, c.alto);
  eye[1] = max(eye[1], T.altura(eye[0], eye[2]) + 0.15);
  return { eye, target: c.t, fov: 55 };
}

async function empezarForcejeo(i, m, base, yo, fin, directo) {
  const { rival } = m.forcejeo, p = await preparar({ v: base.v, en: m.en, op: m.op, luz: m.luz, foco: m.h, g: { [m.h]: [0, 0, 0], [rival]: [0, 0, 0] }, manta: rival === "Sísara" ? { Sísara: 1 } : undefined }, relojes[cap], cap + ".m" + i);
  if (yo !== turno) return;
  mision = { i, m, p, fin, forcejeo: new Forcejeo(m.forcejeo, ayuda), hechos: new Set(), errores: 0, pj: { x: 0, z: 0 }, k: 0.3, golpe: -9, aviso: "", avisoT: 0, estaca: rival === "Sísara" ? mundo.util("estaca") : null };
  if (mision.estaca) scene.add(mision.estaca);
  giro = 0;
  vida = 0;
  poner(ui.titulo, m.t);
  poner(ui.nota, "");
  carta(m.t, m.d, [["Comenzar", () => ((ui.carta.hidden = true), pantalla())], ["Omitir", () => terminarMision(true)]]);
  if (directo) ui.carta.hidden = true;
  pantalla();
}
// After each defeat the other is a little weaker
let ayuda = 0;
function repetirForcejeo() {
  const { i } = mision;
  ayuda++;
  terminarMision(false);
  empezarMision(i, true);
}
// Blood: drops under gravity and stains that stay where they fall
const sangre = { g: null, gotas: [], manchas: [] };
function brotar([x, y, z], n, [dx, dy, dz], piso = 0.012) {
  const { T } = mundo;
  if (!sangre.g) {
    sangre.g = new T.Group();
    const m = new T.MeshStandardMaterial({ color: 0x6a0d09, roughness: 0.35 }), bola = new T.SphereGeometry(0.011, 8, 6), disco = new T.CircleGeometry(1, 20).rotateX(-PI / 2);
    for (let i = 0; i < 90; i++) sangre.gotas.push({ o: new T.Mesh(bola, m), t: 9 });
    for (let i = 0; i < 40; i++) sangre.manchas.push(new T.Mesh(disco, m));
    sangre.llaga = new T.Mesh(new T.SphereGeometry(1, 14, 10), m);
    sangre.llaga.visible = false;
    sangre.g.add(sangre.llaga, ...sangre.gotas.map((q) => q.o), ...sangre.manchas);
    sangre.n = sangre.k = 0;
    for (const q of sangre.manchas) q.visible = false;
  }
  if (!sangre.g.parent) scene.add(sangre.g);
  for (let i = 0; i < n; i++) {
    const q = sangre.gotas[sangre.n++ % 90], r = (k) => noise(sangre.n * 7.3 + k) - 0.5;
    Object.assign(q, { t: 0, piso, p: [x + 0.03 * r(1), y + 0.03 * r(2), z + 0.03 * r(3)], v: [dx + 1.3 * r(4), dy + 1.2 * noise(sangre.n), dz + 1.3 * r(5)], s: 0.6 + 1.1 * noise(sangre.n + 0.5) });
  }
}
function correrSangre(dt) {
  for (const q of sangre.gotas) {
    q.o.visible = q.t < 2;
    if (!q.o.visible) continue;
    q.t += dt;
    q.v[1] -= 9.8 * dt;
    q.p = q.p.map((x, j) => x + q.v[j] * dt);
    q.o.position.set(...q.p);
    q.o.scale.set(q.s, q.s * 1.5, q.s);
    // the pillow and the bed are higher than the ground
    const piso = q.piso === 0.03 && abs(q.p[0] + 1.72) < 0.19 && abs(q.p[2] + 1.4) < 0.28 ? 0.155 : q.piso;
    if (q.p[1] > piso) continue;
    q.t = 9;
    const m = sangre.manchas[sangre.k++ % 40];
    m.visible = true;
    m.position.set(q.p[0], piso + 0.0004 * (sangre.k % 40), q.p[2]);
    m.scale.set(1, 1, 0.7 + 0.5 * noise(sangre.k)).multiplyScalar(0.012 + 0.03 * noise(sangre.k + 3));
  }
}
function secar() {
  if (sangre.g?.parent) scene.remove(sangre.g);
  if (sangre.llaga) sangre.llaga.visible = false;
  for (const q of sangre.gotas) q.t = 9;
  for (const q of sangre.manchas) q.visible = false;
}
function forcejeoCuadro(dt) {
  const { forcejeo: F, m, p } = mision, activa = ui.carta.hidden, jael = !!mision.estaca, { arma, rival } = m.forcejeo;
  vida += dt;
  if (activa) {
    if (mision.prueba && F.estado === "lucha" && F.t - F.ultimo > 0.16) golpear();
    F.paso(dt, mision.prueba ? F.dormir() === "duerme" : pulsada("KeyE"));
  }
  const acaba = F.estado === "vencido" || F.estado === "perdido";
  if (acaba) mision.finV ??= vida;
  const u = acaba ? vida - mision.finV : 0, gana = F.estado === "vencido", tiembla = F.estado === "lucha" ? 0.012 * sin(vida * 31) + 0.008 * sin(vida * 47) : 0;
  mision.k += ((F.estado === "calma" ? 0.2 : F.barra) - mision.k) * min(1, dt * 12);
  const cuerpos = {}, golpe = vida - mision.golpe;
  let ajuste = null;
  if (jael) {
    // he lies with his temple up; she kneels at his head and the hammer falls with each press
    const cerca = F.estado === "calma" ? F.calma / F.callar : 1, baja = golpe < 0.07 ? golpe / 0.07 : golpe < 0.13 ? 1 : max(0, 1 - (golpe - 0.13) / 0.12), k = F.estado === "lucha" ? baja : gana ? 1 : 0.15;
    const accion = gana && u > 1.4 ? { clip: "Sit", desde: 0 } : { clip: "Drive", seg: 0.97 * k };
    cuerpos[m.h] = { n: m.h, x: JAEL[0], y: 0, z: JAEL[1] + 0.3 * (1 - cerca), ry: PI, accion, lleva: arma, mezcla: fundir((mision.a ??= {}), accion, accion.clip, 0.6) };
    cuerpos[rival] = { n: rival, x: -0.75, y: 0, z: -1.4, ry: PI / 2, accion: { clip: "Lie", desde: 0 } };
    const agita = (F.estado === "calma" ? (F.sueño === "se mueve" ? 0.14 * sin(vida * 9) : F.sueño === "vela" ? 0.35 : 0) : 0) + (golpe < 0.25 ? 0.07 * (1 - golpe / 0.25) * sin(vida * 60) : 0);
    ajuste = (f) => {
      mision.herida = clavar(mision, f[m.h], f[rival], mision.estaca, F.estado === "calma" ? -0.015 - 0.16 * (1 - cerca) : 0.02 + 0.15 * (gana ? 1 : F.hondo), agita);
    };
  } else {
    const k = gana ? 1 : mision.k, cae = gana && u > 0.9;
    cuerpos[m.h] = { n: m.h, x: AOD[0] + tiembla, y: 0.16, z: AOD[1] + 0.05 * (1 - k) + 0.6 * suave(u, 0.8, 1.6), ry: PI, accion: { clip: "Thrust", seg: 0.97 * k }, lleva: cae ? "" : arma };
    cuerpos[m.h].mezcla = fundir(cuerpos[m.h] && (mision.a ??= {}), cae && u > 1.5 ? { clip: "Contemplate", desde: 0 } : cuerpos[m.h].accion, cae && u > 1.5 ? "fin" : "lucha", 0.5);
    const accion = cae ? { clip: "Fall", seg: u - 0.9 } : { clip: "Grapple", seg: 0.6 * k };
    cuerpos[rival] = { n: rival, x: EGLON[0] - tiembla, y: 0.16, z: EGLON[1], ry: 0, accion, mezcla: fundir((mision.b ??= {}), accion, accion.clip, 0.25) };
    mision.herida = [0.03, 1.08, EGLON[1] + 0.42];
  }
  for (const c of Object.values(cuerpos)) c.mezcla ??= [[c.accion, 1]];
  correrSangre(activa ? dt : 0);
  dibujar(p, mision.fin, vida, { sin: [m.h, rival], cuerpos, ajuste, dolor: F.estado === "lucha" && (jael ? golpe < 0.3 : F.barra > 0.55) || (gana && u < 0.9) ? rival : null, vista: () => camaraForcejeo(jael, golpe, u) });
  ui.velo.style.opacity = gana ? suave(u, 2.6, 3.2) * 0.65 : 0;
  ui.herida.style.opacity = F.estado === "lucha" && F.barra < 0.25 ? 0.8 - 2.4 * F.barra : 0;
  // the wound itself, and the blood that goes on running from it
  if (F.estado !== "calma" && (jael || F.barra > 0.5 || gana)) {
    if (!sangre.g) brotar(mision.herida, 0, [0, 0, 0]);
    if (!sangre.g.parent) scene.add(sangre.g);
    const w = 0.012 + 0.03 * (gana ? min(1, 0.6 + u) : F.hondo * 0.6);
    sangre.llaga.visible = !(gana && !jael && u > 0.9);
    sangre.llaga.position.set(...mision.herida);
    jael ? sangre.llaga.scale.set(w, w * 0.35, w) : sangre.llaga.scale.set(w * 1.3, w * 1.6, 0.012);
    if (activa && gana && u > 0.1 && u < (jael ? 2.2 : 0.9)) brotar(mision.herida, 1, jael ? [0, 0.1, -0.35] : [0, -0.2, 0.3], jael ? 0.03 : 0.175);
  }
  if (gana && !mision.remate) {
    mision.remate = true;
    son("herido");
    brotar(mision.herida, 26, jael ? [0, 1.3, 0.35] : [0, 0.4, 0.5], jael ? 0.03 : 0.175);
  }
  ui.avance.hidden = false;
  ui.avance.value = F.estado === "calma" ? F.calma / F.callar : F.barra;
  ui.avance.setAttribute("aria-label", F.estado === "calma" ? "Cuánto te has acercado" : "Fuerza");
  ui.usar.disabled = acaba;
  if (F.estado === "calma") poner(ui.orden, F.sueño === "duerme" ? "Duerme: mantén pulsado para acercar la estaca." : F.sueño === "se mueve" ? "¡Suelta! Se está moviendo." : "Quieta. Tiene los ojos entreabiertos."), poner(ui.usar, "Mantener (E)");
  else poner(ui.orden, acaba ? "" : jael ? "¡Golpea! Pulsa sin parar." : F.barra < 0.35 ? "¡Te aparta la mano! Más rápido." : "¡Empuja! Pulsa sin parar."), poner(ui.usar, jael ? "Golpear (E)" : "Empujar (E)");
  if (!acaba || mision.acabada || !activa || u < (gana ? 3 : 1.1)) return;
  if (gana) {
    mision.acabada = true;
    ayuda = 0;
    son("fin");
    carta("Misión cumplida", m.fin, [["Continuar el relato", () => terminarMision(true, true)]]);
  } else carta("Misión fallida", jael ? (F.callar && F.calma < F.callar ? "Sísara se ha despertado. Suelta en cuanto se mueva y espera a que respire tranquilo." : "Has dejado de golpear y Sísara se ha levantado.") : "Eglón te ha apartado la mano y ha gritado. Pulsa más deprisa.", [["Volver a intentarlo", repetirForcejeo], ["Continuar el relato", () => terminarMision(true)]]);
  pantalla();
}
const JAEL = [-1.7, -0.86], AOD = [0.05, -0.93], EGLON = [0, -1.85];
function golpear() {
  const { forcejeo: F, estaca } = mision;
  if (F.estado !== "lucha") return;
  F.pulsar();
  mision.golpe = vida;
  son(estaca ? "golpe" : "aire");
  if (mision.herida && (estaca || F.barra > 0.5)) brotar(mision.herida, estaca ? 5 : 3, estaca ? [0, 0.7, 0.3] : [0, 0.1, 0.4], estaca ? 0.03 : 0.175);
}
function camaraForcejeo(jael, golpe, u) {
  const s = golpe < 0.2 ? 0.014 * (1 - golpe / 0.2) : 0, a = giro * 0.35, [target, d, az, el] = jael ? [[-1.6, 0.56, -1.2], 1.85, 2.5, 0.36] : [[0.02, 1.25, -1.45], 2.2 + 0.7 * suave(u, 0.8, 1.6), 1.15, 0.12];
  return { eye: [target[0] + d * sin(az + a) * cos(el) + s * sin(vida * 90), target[1] + d * sin(el) + s * cos(vida * 80), target[2] + d * cos(az + a) * cos(el)], target, fov: 42 };
}

// ---- the torrent (4:14, 5:21) and the lots (1:3): one key at the right moment --------------------
async function empezarLance(i, m, base, yo, fin, directo) {
  const torrente = m.lance === "torrente", lana = m.lance === "vellon", p = await preparar({ v: base.v, en: m.en, op: m.op, luz: m.luz || base.luz, foco: m.h, g: m.gente, tropas: m.tropas, fx: m.fx, props: m.props, carros: torrente ? [{ x: 0, z: -30 }, { x: 3, z: -30 }, { x: -3, z: -30 }] : [] }, relojes[cap], cap + ".m" + i);
  if (yo !== turno) return;
  const [x, z] = m.gente[m.h];
  mision = { i, m, p, fin, cosas: [], lance: torrente ? new Torrente() : lana ? new Vellon() : new Suertes(), hechos: new Set(), errores: 0, sonados: new Set(), pj: { x, z }, aviso: "", avisoT: 0, dado: -9 };
  if (lana) tenderLana();
  else if (!torrente) {
    const { T } = mundo, g = (mision.lote = new T.Group()), teja = new T.Mesh(new T.CylinderGeometry(0.13, 0.11, 0.04, 7).rotateX(PI / 2), new T.MeshStandardMaterial({ color: 0xd9824a, roughness: 0.7, emissive: 0x9a4a1c, emissiveIntensity: 0.7, depthTest: false, transparent: true })), aro = new T.Mesh(new T.TorusGeometry(0.26, 0.018, 8, 40), new T.MeshBasicMaterial({ color: 0xffd888, transparent: true, depthTest: false, fog: false }));
    teja.castShadow = true;
    teja.renderOrder = 6;
    aro.renderOrder = 7;
    g.add(teja, aro);
    scene.add(g);
  }
  giro = 0;
  vida = 0;
  poner(ui.titulo, m.t);
  poner(ui.nota, "");
  carta(m.t, m.d, [["Comenzar", () => ((ui.carta.hidden = true), pantalla(), lana || son("cuerno"))], ["Omitir", () => terminarMision(true)]]);
  if (directo) ui.carta.hidden = true;
  pantalla();
}
function lanceCuadro(dt) {
  const { lance: L, m, p } = mision, activa = ui.carta.hidden, torrente = m.lance === "torrente";
  vida += dt;
  if (activa) {
    const orden = mision.prueba ? L.pensar() : m.lance === "vellon" ? { aprieta: pulsada("KeyE"), dx: rumbo().dx } : { da: !!mision.da };
    if (orden.da) mision.dado = vida;
    L.paso(dt, orden);
  }
  mision.da = false;
  for (const s of L.sucesos) if (!mision.sonados.has(s)) mision.sonados.add(s), son({ orden: "cuerno", barre: "agua", cruza: "no", salta: "aire", atrapa: "bien", cae: "no", seco: "bien", aprieta: "lana", gota: "gota", lleno: "bien" }[s.que]);
  m.lance === "vellon" ? vellonCuadro(L, p, m) : torrente ? torrenteCuadro(L, p, m) : suertesCuadro(L, p, m);
  ui.velo.style.opacity = 0;
  if (L.estado === "juega" || mision.acabada || !activa) return;
  mision.acabada = true;
  ui.mapa.classList.remove("grande");
  if (L.estado === "victoria") son("fin"), carta("Misión cumplida", m.fin, [["Continuar el relato", () => terminarMision(true, true)]]);
  else carta("Misión fallida", m.falla, [["Volver a intentarlo", () => { const { i } = mision; terminarMision(false); empezarMision(i, true); }], ["Continuar el relato", () => terminarMision(true)]]);
  pantalla();
}
function gestoLance(n, accion, extra = {}) {
  const [x, z, mira = 0] = mision.p.guion.g[n], ry = typeof mira === "number" ? mira : 0;
  return { n, x, y: 0, z, ry, accion, mezcla: fundir((mision[n] ??= {}), accion, accion.clip, 0.25), ...extra };
}
function torrenteCuadro(L, p, m) {
  const u = L.crecida === null ? 9 : L.t - L.crecida, manda = vida - mision.dado < 1.6, dentro = L.carros.filter((c) => c.hace === "viene" && L.dentro(c)).length, vienen = L.carros.filter((c) => c.hace === "viene").length;
  const cuerpos = { [m.h]: gestoLance(m.h, { clip: manda ? "Point" : "Contemplate", desde: 0 }) }, sitios = L.carros.map((c) => {
    const cae = c.hace === "arrastrado" ? L.t - c.desde : 0;
    return cae > 4 || c.z > 7 ? null : { x: c.x + 2.4 * max(0, cae - 0.1), z: c.z, ry: 0.5 * cae, metros: c.metros, anda: c.hace === "viene" && L.dentro(c) ? 1 : c.hace === "arrastrado" ? 0 : 3.5, cae, hundido: L.dentro(c) };
  });
  const extra = [(f) => {
    for (const s of sitios) if (s && s.anda > 2) f.push(["polvo", s.x, 0, s.z - 1, 1.3]);
    if (L.ola !== null) f.push(["espuma", L.ola, 0, -3.7, 1.9], ["espuma", L.ola - 1.6, 0, -3.7, 1.5]);
    if (u < 4) for (let i = 0; i < 4; i++) f.push(["espuma", ((i * 7.3 + vida * 5) % 28) - 14, -0.1, -3.7, 0.8, (1 - suave(u, 2.4, 4)) * (L.ola === null || ((i * 7.3 + vida * 5) % 28) - 14 < L.ola ? 0.6 : 0)]);
    return suave(u, 0, 1.2) * (1 - suave(u, 2.4, 4));
  }];
  dibujar(p, mision.fin, vida, { sin: Object.keys(cuerpos), cuerpos, sitios, extra, vista: () => ({ eye: [2.4 + 2 * sin(giro), 2.9 + alza, 6.4], target: [0.5, 0.1, -4], fov: 50 }) });
  ui.avance.hidden = false;
  ui.avance.value = (L.oleada + (vienen ? 0 : 0.8)) / 5;
  ui.avance.setAttribute("aria-label", "Oleadas de carros");
  ui.usar.disabled = L.crecida !== null || !vienen;
  poner(ui.usar, "¡Levántate, Barac! (E)");
  const pierde = L.terreno < 3 ? ` Terreno: ${L.terreno} de 3.` : "";
  poner(ui.orden, (!vienen ? (L.cruzaron ? "Los carros han cruzado." : "El Cisón los ha arrastrado.") : L.crecida !== null ? "Baja la crecida…" : dentro === vienen ? "¡Ahora! Las ruedas se hunden en el cauce." : dentro ? "Espera a que entren todos." : `Oleada ${L.oleada + 1} de 5. Espera a que entren en el río.`) + pierde);
}
const BOCA = [-0.75, 1.12, 0.1], PALMA = [0.62, 1.42, 0.62];
function suertesCuadro(S, p, m) {
  const { lote } = mision, [teja, aro] = lote.children, vuela = S.hace === "vuela", listo = vuela && S.u >= MANO[0] && S.u <= MANO[1], s = S.t - S.desde, agita = S.hace === "agita" ? 0.05 * sin(vida * 34) : 0;
  // it goes up from the jar and comes down to the hand of Judah
  const u = vuela ? S.u : S.hace === "muestra" ? 0.71 : S.hace === "cae" ? 1 + s * 0.5 : 0, q = u / 0.71;
  lote.visible = S.hace !== "agita" && S.estado === "juega";
  lote.position.set(BOCA[0] + (PALMA[0] - BOCA[0]) * q, max(0.03, S.hace === "muestra" ? PALMA[1] + 0.12 : BOCA[1] + (PALMA[1] - BOCA[1]) * q + 2.6 * q * (1 - q)), BOCA[2] + (PALMA[2] - BOCA[2]) * min(q, 1.4));
  S.hace === "muestra" ? teja.rotation.set(0, 0.25 * sin(vida * 3), 0) : teja.rotation.set(vida * 9, vida * 5, 0);
  aro.visible = vuela && !S.torpe;
  aro.scale.setScalar(listo ? 0.75 : 0.8 + 2.4 * abs(S.u - 0.7));
  aro.material.color.set(listo ? 0x9dff8a : 0xffd888);
  aro.lookAt(camera.position);
  const coge = vida - mision.dado < 0.5 || S.hace === "muestra";
  const cuerpos = { Israel: gestoLance("Israel", { clip: "Bear", desde: 0 }, { lleva: "cántaro" }), Judá: gestoLance("Judá", { clip: coge ? "Offer" : "Idle", desde: 0 }) };
  cuerpos.Israel.x += agita;
  cuerpos.Israel.y = abs(agita);
  dibujar(p, mision.fin, vida, { sin: Object.keys(cuerpos), cuerpos, vista: () => ({ eye: [0.5 + sin(giro * 0.4), 1.75, 4.1], target: [0.45, 1.25, 0.2], fov: 44 }) });
  ui.avance.hidden = false;
  ui.avance.value = S.dadas.length / 10;
  ui.avance.setAttribute("aria-label", "Suertes repartidas");
  ui.usar.disabled = !vuela;
  poner(ui.usar, "Atrapar la suerte (E)");
  poner(ui.orden, S.hace === "muestra" ? `La suerte es de ${S.tribu}. ${S.dadas.length} de 10.` : S.hace === "cae" ? "Se ha caído. Vuelve al cántaro." : S.torpe ? "Demasiado pronto." : listo ? "¡Ahora!" : "Atrapa la suerte cuando el aro se cierre.");
}

// ---- the fleece (6:37-38): wool that twists and swings, and water that falls by its weight --------
function tenderLana() {
  const { T } = mundo, g = new T.Group(), piel = crearLana(T, mundo.lento), taza = crearTazon(T), { tazon, nivel, mesa } = taza;
  const gotas = new T.InstancedMesh(new T.SphereGeometry(0.0125, 8, 6), taza.agua, 90), manchas = new T.InstancedMesh(new T.CircleGeometry(0.05, 14).rotateX(-PI / 2), new T.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.5 }), 90);
  for (const o of [gotas, manchas]) o.frustumCulled = false;
  g.add(piel.g, gotas, manchas, tazon, nivel, mesa);
  scene.add(g);
  mision.cosas.push(g);
  mision.lana = { g, piel, taza, gotas, manchas, nivel, tazon, mesa, z: null, M: new T.Matrix4(), Q: new T.Quaternion(), P: V(), S: V() };
}
function vellonCuadro(L, p, m) {
  const o = mision.lana, alza_ = L.fase === "suelo" ? 0 : suave(L.t - L.desde, 0, 0.9), baja = 1 - alza_, { M, Q, P, S } = o, ZG = -1.35;
  const palpa = L.fase === "suelo", gente = { [m.h]: gestoLance(m.h, { clip: palpa ? (L.toca > 0 ? "Scoop" : "Contemplate") : L.fase === "lleno" && L.t - L.desde > 0.9 ? "Cup" : "Bear", desde: 0 }) }, a = gente[m.h];
  if (L.fase === "lleno" && L.t - L.desde > 0.9) a.lleva = "cuenco";
  o.tazon.visible = !a.lleva;
  a.x = palpa ? -0.85 : -0.85 * baja + L.x * alza_;
  a.z = ZG - 0.05;
  a.ry = palpa ? 0.45 : 0;
  a.k = { cara: L.fase === "lleno" ? "alegre" : L.mano > 0.4 ? "firme" : "" };
  const ajuste = (fig) => {
    const f = fig[m.h], i = f.h.handL.getWorldPosition(V()), d = f.h.handR.getWorldPosition(V()), my = palpa ? ALTO : (i.y + d.y) / 2, mz = (i.z + d.z) / 2 + 0.03;
    if (!palpa && o.z === null) o.z = mz;
    const z = o.z ?? ZG + 0.36, lleno = L.fase === "lleno", dy = clamp(my - ALTO, -0.3, 0.45);
    o.mesa.position.z = o.tazon.position.z = o.nivel.position.z = z;
    o.mesa.position.x = o.tazon.position.x = o.nivel.position.x = palpa ? 0.95 : 0.95 * baja;
    const cae = lleno ? suave(L.t - L.desde, 0.3, 1.1) : 0, moja = clamp(L.lana / 1.8);
    o.piel.g.visible = cae < 1;
    o.piel.poner({ suelo: [0, ZG, 0], i, d, ry: 0, alza: alza_, exprime: alza_ * alza_, mano: L.mano, th: L.th, largo: LARGO + 0.06, moja, perlas: palpa ? 1 : baja, vida, cae });
    for (let k = 0; k < 90; k++) {
      const q = L.gotas[k], s = L.manchas.at(-1 - k);
      if (q) P.set(q.x, q.y + dy * clamp((q.y - BORDE) / (ALTO - LARGO * 0.9 - BORDE)), z + q.z), S.set(1, 1 + min(1.6, -q.vy * 0.5), 1);
      o.gotas.setMatrixAt(k, M.compose(P, Q, q ? S : S.setScalar(0)));
      if (s) P.set(s[0], 0.006 + k * 0.00005, z + s[1]);
      o.manchas.setMatrixAt(k, M.compose(P, Q, S.setScalar(s ? 1 : 0)));
    }
    o.gotas.instanceMatrix.needsUpdate = o.manchas.instanceMatrix.needsUpdate = true;
    const late = L.sucesos.some((q) => q.que === "gota" && L.t - q.t < 0.2) ? 0.004 * sin(vida * 40) : 0;
    o.taza.llenar(L.tazon, late);
  };
  const cerca_ = suave(alza_, 0, 1), mezcla = (x, y) => x.map((v, i) => v + (y[i] - v) * cerca_);
  dibujar(p, mision.fin, vida, { sin: [m.h], cuerpos: gente, ajuste, vista: () => ({ eye: mezcla([0.75, 1.25, 1.15], [0.5 + 0.5 * sin(giro), 1.5, 1.15]), target: mezcla([-0.25, 0.42, ZG], [0, 1.08, -1.0]), fov: 46 }) });
  ui.avance.hidden = false;
  ui.avance.value = palpa ? L.toca : L.tazon;
  ui.avance.setAttribute("aria-label", palpa ? "Tocar la tierra" : "Agua en el tazón");
  ui.usar.disabled = L.fase === "lleno";
  poner(ui.usar, palpa ? "Tocar la tierra (mantén E)" : "Retorcer el vellón (mantén E)");
  const fuera_ = abs(L.punta) > RADIO * 0.85;
  poner(ui.orden, palpa ? "1 de 2. La lana brilla de rocío. Toca la tierra de al lado: ¿está seca?" : L.fase === "lleno" ? "Un tazón lleno de agua, y la tierra seca. Es la señal que pidió." : `2 de 2. Tazón: ${Math.round(L.tazon * 100)} %. ` + (L.t - L.desde < 3 ? "La tierra está seca. Mantén E para retorcer la lana." : fuera_ ? `Las gotas caen fuera: mueve las manos hacia la ${L.punta > 0 ? "izquierda (A)" : "derecha (D)"}.` : L.pliegue < 0.35 && L.mano > 0.25 ? "Este pliegue ya no gotea. Suelta E y coge otro." : L.mano > 0.3 ? "Bien: el agua cae en el tazón." : "Mantén E para retorcer."));
}

// ---- the night of the altar of Baal (6:27) -------------------------------------------------------
function obraPiezas() {
  const { T } = mundo, g = new T.Group(), caja = new T.BoxGeometry(1, 1, 1), mat = new T.MeshStandardMaterial({ roughness: 0.95 }), I = (n, geo, c) => {
    const o = new T.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) o.setColorAt(i, new T.Color(c).multiplyScalar(0.86 + 0.26 * noise(i + n)));
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    g.add(o);
    return o;
  };
  const q = { g, piedras: I(24, caja, 0x7f7068), trozos: I(16, caja, 0xb08c45), nuevo: I(24, caja, 0xa99a86), soga: I(2 * 14, new T.CylinderGeometry(0.016, 0.016, 1, 6), 0xc9a873), lena: mundo.util("leña"), M: new T.Matrix4(), Q: new T.Quaternion(), E: new T.Euler(), S: V(), P: V() };
  q.lena.position.set(-3.1, 1.02, -2.3);
  q.lena.scale.setScalar(1.7);
  g.add(q.lena);
  scene.add(g);
  mision.cosas.push(g);
  return q;
}
const CUERDA = 14;
function obraCuadro(dt, activa) {
  const O = mision.obra, { m, p, hechos } = mision, q = (mision.piezas ??= obraPiezas()), { M, Q, E, S, P } = q, partes = p.lugar.partes;
  if (activa) O.paso(dt);
  for (const s of O.sucesos) if (!mision.oidos?.has(s)) (mision.oidos ??= new Set()).add(s), s.que === "choca" ? son("derrumbe") : s.que === "piedra" || (s.que === "bota" && noise(vida * 91) > 0.6 && son("caer"));
  const atada = hechos.has(TAREA.atar), tira = objetivo() === TAREA.tirar && vida - (mision.ultimo ?? -9) < 0.9;
  if (O.avisa && !mision.avisado) (mision.avisado = true), objetivo() >= TAREA.tirar && objetivo() <= TAREA.asera && son("aire");
  if (!O.avisa) mision.avisado = false;
  partes.baal.rotation.x = O.baal;
  partes.baal.visible = !O.roto;
  partes.asera.rotation.z = -O.asera;
  partes.asera.visible = !hechos.has(TAREA.madera);
  q.lena.visible = hechos.has(TAREA.poner);
  const bloque = (malla, i, b, y = 0) => malla.setMatrixAt(i, b ? M.compose(P.set(b.p[0], b.p[1] + y, b.p[2]), Q.setFromEuler(E.set(...(b.r || [0, 0, 0]))), S.set(b.m[0] * 2, b.m[1] * 2, b.m[2] * 2)) : M.makeScale(0, 0, 0));
  O.piedras.forEach((b, i) => bloque(q.piedras, i, b));
  for (let i = 0; i < 16; i++) bloque(q.trozos, i, O.trozos[i]);
  O.nuevo.forEach((b, i) => { const y = O.puesta(i); bloque(q.nuevo, i, y === null ? null : b, y || 0); });
  // two ropes: slack while nobody pulls, a straight line under the strain
  const tenso = O.cae ? 1 : (mision.tenso = (mision.tenso || 0) + ((tira ? 1 : 0.35) - (mision.tenso || 0)) * min(1, dt * 7)), arriba = [1.95 * cos(O.baal), -5 + 1.95 * sin(O.baal)];
  for (let l = 0; l < 2; l++) {
    const s = l ? 1 : -1, en = (u) => {
      // from the neck of the image to the first man, and along the line of men
      if (u < 0.55) { const k = u / 0.55; return [s * (0.16 + 0.62 * k), arriba[0] + (1.2 - arriba[0]) * k - 0.75 * (1 - tenso) * sin(PI * k), arriba[1] + (-1.2 - arriba[1]) * k]; }
      const k = (u - 0.55) / 0.45;
      return [s * 0.78, 1.2 - 0.1 * k + 0.02 * sin(vida * 9 + k * 8) * tenso, -1.2 + 3.7 * k];
    };
    for (let i = 0; i < CUERDA; i++) {
      const a = V(...en(i / CUERDA)), b = V(...en((i + 1) / CUERDA)), d = b.clone().sub(a);
      q.soga.setMatrixAt(l * CUERDA + i, atada && !O.roto ? M.compose(a.addScaledVector(d, 0.5), Q.setFromUnitVectors(P.set(0, 1, 0), d.clone().normalize()), S.set(1, d.length() * 1.04, 1)) : M.makeScale(0, 0, 0));
    }
  }
  for (const o of [q.piedras, q.trozos, q.nuevo, q.soga]) o.instanceMatrix.needsUpdate = true;
  // the ten: they pull, they crouch when the torch goes by, they cheer the fall and then help with the stones
  const cuerpos = {}, peligro = (O.vigila || O.avisa) && !hechos.has(TAREA.asera), fiesta = O.roto && !hechos.has(TAREA.altar) && O.sucesos.length;
  const poner_ = (n, x, z, ry, accion) => (cuerpos[n] = { n, x, y: 0, z, ry, accion, mezcla: fundir(((mision.poses ??= {})[n] ??= {}), accion, accion.clip, 0.3) });
  m.cuadrilla.forEach((n, i) => {
    const s = i % 2 ? 1 : -1, f = floor(i / 2), jala = tira || (O.cae && !O.roto), x0 = 0.78 * s, z0 = -0.85 + 0.78 * f + (jala ? 0.05 * sin(vida * 6 + f) : 0);
    if (!O.roto) return poner_(n, x0, z0, !atada ? PI + 0.2 * s : 0, peligro ? { clip: "Crouch", desde: 0 } : jala ? { clip: "Haul", metros: (mision.tirado = (mision.tirado || 0) + dt * 0.03) } : { clip: atada ? "Bear" : "Contemplate", desde: 0 });
    // afterwards they open a ring, look at the work, and two of them carry stones to the crag
    const r = [[-5.2, -0.6], [4.6, -1.4], [-4.4, 0.6], [4.2, 0.2], [-3.2, 1.3], [3.4, 1.4], [-1.9, 1.7], [2.2, 1.9], [-0.7, 2.3], [0.9, 2.4]][i], c = ((mision.van_ ??= {})[n] ??= { x: x0, z: z0, d: 0 }), dx = r[0] - c.x, dz = r[1] - c.z, d = hypot(dx, dz);
    if (d > 0.08) {
      const v = min(d, 1.5 * dt);
      (c.x += (dx / d) * v), (c.z += (dz / d) * v), (c.d += v);
      return poner_(n, c.x, c.z, atan2(dx, dz), { clip: "Walk", metros: c.d });
    }
    const foco = objetivo() >= TAREA.edificar || objetivo() < 0 ? [-3.1, -2.3] : objetivo() === TAREA.asera ? [2.2, -3.4] : [0, -3.2];
    poner_(n, c.x, c.z, atan2(foco[0] - c.x, foco[1] - c.z), { clip: peligro ? "Crouch" : fiesta ? "Lift" : objetivo() < 0 ? "Pray" : i % 3 ? "Contemplate" : "Idle", desde: 0 });
  });
  // the neighbour goes along the back of the square with his torch
  const u = (O.hora - PASA[0] + 0.7) / (PASA[1] - PASA[0] + 0.7);
  if (u > 0 && u < 1) {
    const ida = floor(O.t / 15) % 2 ? 1 : -1, x = ida * (-10 + 20 * u);
    poner_("Vecino", x, -7.1, (ida * PI) / 2, { clip: "Walk", metros: 20 * u, brazos: "Lift" });
    cuerpos.Vecino.lleva = "antorcha";
  } else cuerpos.Vecino = undefined;
  return cuerpos;
}
const obraLuces = (f) => {
  const O = mision.obra, { hechos } = mision;
  for (const s of O.sucesos) if (s.p && s.que !== "bota") f.push(["polvo", s.p[0], 0.1, s.p[2], s.que === "choca" ? 2.2 : 1.1, 1 - (O.t - s.t)]);
  if (hechos.has(TAREA.encender)) f.push(["fuego", -3.1, 1.1, -2.3, 1.1], ["humo", -3.1, 2.2, -2.3, 1.1]);
};

// ---- the test of the water (7:5-7): each man goes to the row of his way of drinking --------------
function filasCuadro(dt) {
  const { m, p, van } = mision, cuerpos = {};
  for (const [i, v] of van.entries()) {
    const n = v.q.hombre, g = p.guion.g[n], fila = m.filas[v.q.fila], orden = van.slice(0, i).filter((o) => o.q.fila === v.q.fila).length, meta = [fila.en[0], fila.en[1] + orden * 0.8];
    v.x ??= g[0];
    v.z ??= g[1];
    const s = vida - v.desde, dx = meta[0] - v.x, dz = meta[1] - v.z, d = hypot(dx, dz);
    let ry = 0, accion = { clip: "Idle", desde: 0 };
    // he stands up, turns and goes
    if (s < 0.9) ry = PI + (atan2(dx, dz) - PI) * suave(s, 0.3, 0.9);
    else if (d > 0.05) {
      const w = min(d, 1.7 * dt);
      (v.x += (dx / d) * w), (v.z += (dz / d) * w), (v.d = (v.d || 0) + w);
      ry = atan2(dx, dz);
      accion = { clip: "Walk", metros: v.d };
    } else {
      ry = fila.en[0] > 0 ? -PI / 2 : PI / 2;
      accion = { clip: v.q.fila === "quedan" ? "Guard" : "Contemplate", desde: 0 };
    }
    cuerpos[n] = { n, x: v.x, y: 0, z: v.z, ry, accion, mezcla: fundir(v, accion, accion.clip, 0.3) };
  }
  return cuerpos;
}

// ---- the map of the conquests -------------------------------------------------------------------------
let atlas = null, pintado = 0;
function mapa() {
  const lotes = mision?.m.lance === "suertes", v = mision?.m.mapa || relojes[cap].verso(mision ? mision.fin : t), f = frente(cap + 1, v), sitios = mencion(cap + 1, v), si = !!(f || sitios) && guardado.mapa && modo !== "carta" && modo !== "acto" && (ui.carta.hidden || lotes) && !(mision && (mision.m.sigilo || mision.m.forcejeo));
  ui.mapa.hidden = !si;
  if (!si) return;
  if (!atlas) (atlas = new Image()), (atlas.src = "Caras.webp");
  if (vida_mapa() - pintado < 0.045 && vida_mapa() >= pintado) return;
  pintado = vida_mapa();
  ui.mapa.classList.toggle("grande", lotes && !mision.acabada);
  const c = ui.mapa, k = min(2, devicePixelRatio || 1) * 1.25, w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k), x = c.getContext("2d"), lista = atlas.complete && atlas.naturalWidth ? atlas : null;
  if (c.width !== w || c.height !== h) (c.width = w), (c.height = h);
  if (!w || !h) return;
  x.clearRect(0, 0, w, h);
  if (lotes) return dibujarTierra(x, 0, 0, w, h, { t: pintado, atlas: lista, dadas: mision.lance.dadas, nueva: mision.lance.hace === "muestra" ? mision.lance.tribu : null });
  const pie = h * 0.24, u = h / 460;
  dibujarTierra(x, 0, 0, w, h - pie, { cap: cap + 1, v, t: pintado, atlas: lista, u: u * 1.12 });
  // who wants it, and whose it is
  x.fillStyle = "#101924";
  x.fillRect(0, h - pie, w, pie);
  x.textAlign = "center";
  const clave = cap + 1 + ":" + v;
  if (c.dataset.v !== clave) (c.dataset.v = clave), c.setAttribute("aria-label", "Mapa. " + describe(cap + 1, v));
  if (!f) {
    // no war here: who it is about, and what happens in those places
    retratar(x, lista, sitios.c, w * 0.15, h - pie / 2, 32 * u, "#ffda90");
    x.fillStyle = "#fff6e2";
    x.textAlign = "left";
    x.font = `600 ${14.5 * u}px system-ui, sans-serif`;
    const l = [""];
    for (const q of sitios.di.split(" ")) x.measureText(l.at(-1) + " " + q).width > w * 0.66 && l.at(-1) ? l.push(q) : (l[l.length - 1] += (l.at(-1) ? " " : "") + q);
    l.forEach((q, i) => x.fillText(q, w * 0.29, h - pie / 2 + (5 + 18 * (i - (l.length - 1) / 2)) * u));
    return;
  }
  const ficha = (n, texto, titulo, cx, borde) => {
    retratar(x, lista, n, cx, h - pie + 43 * u, 24 * u, borde);
    x.font = `600 ${11 * u}px system-ui, sans-serif`;
    x.fillStyle = borde;
    x.fillText(titulo, cx, h - pie + 14 * u);
    x.fillStyle = "#fff6e2";
    x.font = `600 ${12 * u}px system-ui, sans-serif`;
    // long names go in two lines
    const t = texto.split(" "), l = [""];
    for (const q of t) x.measureText(l.at(-1) + " " + q).width > w * 0.47 && l.at(-1) ? l.push(q) : (l[l.length - 1] += (l.at(-1) ? " " : "") + q);
    l.slice(0, 2).forEach((q, i) => x.fillText(q, cx, h - pie + (82 + 14 * i) * u));
  };
  ficha(f.van[0], f.q || f.van.join(" y "), f.ti || (f.fin === "queda" || f.fin === "tributo" ? "No los arrojan" : "Conquista"), w * 0.26, "#ffda90");
  if (f.de) ficha(f.de, f.n || f.de, f.td || "Vive allí", w * 0.74, "#ff9a78");
}
const vida_mapa = () => performance.now() / 1000;

// ---- sound of the missions ----------------------------------------------------------------------
let ac = null, gritoB = null;
// Men and women who cry out at once: the recorded scream at many heights, from many sides
async function gentio() {
  gritoB ??= fetch("Grito.mp3").then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b));
  const b = await gritoB, q = ac.currentTime;
  for (let i = 0; i < 16; i++) {
    const n = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(), l = ac.createBiquadFilter();
    n.buffer = b;
    // men lower, women higher
    n.playbackRate.value = i % 2 ? 1.25 + 0.4 * noise(i) : 0.78 + 0.25 * noise(i);
    l.type = "lowpass";
    l.frequency.value = 1700 + 2600 * noise(i + 4);
    g.gain.value = 0.1 + 0.13 * noise(i + 8);
    p.pan.value = 1.6 * noise(i + 2) - 0.8;
    n.connect(l).connect(g).connect(p).connect(ac.destination);
    n.start(q + 2.6 * noise(i + 11));
  }
}
function son(que) {
  if (offline) return;
  ac ??= new AudioContext();
  const q = ac.currentTime, nota = (f, a, d, tipo = "sine", g = 0.12, f2 = f) => {
    const o = ac.createOscillator(), v = ac.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(f, q + a);
    o.frequency.linearRampToValueAtTime(f2, q + a + d);
    v.gain.setValueAtTime(0, q + a);
    v.gain.linearRampToValueAtTime(g, q + a + 0.03);
    v.gain.exponentialRampToValueAtTime(0.0008, q + a + d);
    o.connect(v).connect(ac.destination);
    o.start(q + a);
    o.stop(q + a + d);
  };
  // A ram's horn: a low call that leaps a fifth and holds, with breath, a slight tremor and the echo of the hills
  const trompeta = (a, tono = 1, g = 1) => {
    const d = 2.5, sale = ac.createGain(), eco = ac.createDelay(1), vuelve = ac.createGain(), v = ac.createGain();
    eco.delayTime.value = 0.31;
    vuelve.gain.value = 0.3;
    sale.gain.value = g;
    v.connect(sale).connect(ac.destination);
    v.connect(eco).connect(vuelve).connect(eco);
    vuelve.connect(ac.destination);
    v.gain.setValueAtTime(0, q + a);
    for (const [s, x] of [[0.05, 0.75], [0.42, 0.55], [0.52, 0.9], [1.7, 1], [d, 0.0001]]) v.gain.linearRampToValueAtTime(x, q + a + s);
    for (const [f, fuerza, ancho] of [[430, 0.5, 2.2], [980, 0.34, 3], [2100, 0.13, 4]]) {
      const o = ac.createOscillator(), b = ac.createBiquadFilter(), w = ac.createGain(), lfo = ac.createOscillator(), hondo = ac.createGain();
      o.type = "sawtooth";
      o.detune.value = f % 11;
      o.frequency.setValueAtTime(208 * tono, q + a);
      o.frequency.setValueAtTime(220 * tono, q + a + 0.4);
      o.frequency.exponentialRampToValueAtTime(330 * tono, q + a + 0.55);
      o.frequency.setValueAtTime(330 * tono, q + a + 1.9);
      o.frequency.linearRampToValueAtTime(312 * tono, q + a + d);
      lfo.frequency.value = 5.4;
      hondo.gain.value = 2.6;
      lfo.connect(hondo).connect(o.frequency);
      b.type = "bandpass";
      b.frequency.value = f;
      b.Q.value = ancho;
      w.gain.value = fuerza;
      o.connect(b).connect(w).connect(v);
      for (const x of [o, lfo]) x.start(q + a), x.stop(q + a + d);
    }
    setTimeout(() => (vuelve.disconnect(), sale.disconnect()), (a + d + 2.5) * 1000);
  };
  if (que === "cuerno") trompeta(0);
  if (que === "cuernos") [[0, 1, 0.55], [0.14, 0.96, 0.4], [0.3, 1.06, 0.36], [0.42, 0.89, 0.32], [0.6, 1.12, 0.26]].forEach((x) => trompeta(...x));
  // A man at the limit of his strength: the held breath and the voice squeezed in the throat, over the creak of the rope
  const garganta = (a, d, f0, f1, g) => {
    const v = ac.createGain();
    v.connect(ac.destination);
    v.gain.setValueAtTime(0, q + a);
    v.gain.linearRampToValueAtTime(g, q + a + 0.05);
    v.gain.setValueAtTime(g, q + a + d * 0.6);
    v.gain.exponentialRampToValueAtTime(0.0006, q + a + d);
    for (const [f, fuerza, ancho] of [[560, 0.9, 5], [1080, 0.45, 7], [2500, 0.16, 8]]) {
      const o = ac.createOscillator(), b = ac.createBiquadFilter(), w = ac.createGain(), tiembla = ac.createOscillator(), hondo = ac.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f0, q + a);
      o.frequency.linearRampToValueAtTime(f1, q + a + d * 0.5);
      o.frequency.linearRampToValueAtTime(f0 * 0.86, q + a + d);
      // the roughness of the effort
      tiembla.frequency.value = 27 + 5 * Math.random();
      hondo.gain.value = 9;
      tiembla.connect(hondo).connect(o.frequency);
      b.type = "bandpass";
      b.frequency.value = f * (0.96 + 0.08 * Math.random());
      b.Q.value = ancho;
      w.gain.value = fuerza;
      o.connect(b).connect(w).connect(v);
      for (const x of [o, tiembla]) x.start(q + a), x.stop(q + a + d);
    }
  };
  if (que === "golpe") nota(150, 0, 0.16, "triangle", 0.3, 60);
  const ruido = (a, d, f, g) => {
    const n = ac.createBufferSource(), b = ac.createBuffer(1, Math.ceil(ac.sampleRate * d), ac.sampleRate), x = b.getChannelData(0), q2 = ac.createBiquadFilter(), v = ac.createGain();
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 2;
    q2.type = "bandpass";
    q2.frequency.value = f;
    v.gain.value = g;
    n.buffer = b;
    n.connect(q2).connect(v).connect(ac.destination);
    n.start(q + a);
  };
  if (que === "esfuerzo") garganta(0, 0.42 + 0.14 * Math.random(), 92 + 14 * Math.random(), 128 + 26 * Math.random(), 0.5), ruido(0, 0.32, 1500, 0.12), ruido(0.03, 0.2, 340, 0.55), nota(74, 0, 0.24, "sawtooth", 0.04, 61);
  if (que === "rompe") garganta(0, 1.05, 118, 205, 0.75), [0, 0.07, 0.12, 0.2, 0.26].forEach((a) => ruido(a, 0.07, 2100 + 900 * Math.random(), 0.9)), ruido(0.1, 0.5, 260, 0.9);
  if (que === "piedra") ruido(0, 0.9, 120, 1.3), ruido(0.05, 0.5, 420, 0.5), nota(46, 0, 0.8, "sawtooth", 0.09, 39);
  if (que === "dolor") garganta(0, 1.6, 150, 262, 0.75), garganta(1.8, 1.2, 170, 214, 0.55), garganta(3.3, 1.5, 120, 176, 0.45);
  if (que === "multitud") gentio();
  if (que === "acero") ruido(0, 0.09, 3200, 0.5), nota(2100, 0, 0.22, "triangle", 0.05, 1900), nota(3170, 0, 0.16, "sine", 0.035);
  if (que === "escudo") nota(170, 0, 0.14, "triangle", 0.3, 90), ruido(0, 0.08, 900, 0.5);
  if (que === "justo") nota(190, 0, 0.14, "triangle", 0.3, 90), nota(1400, 0, 0.5, "sine", 0.07), nota(2090, 0.02, 0.5, "sine", 0.05);
  if (que === "caer") ruido(0, 0.12, 700, 0.6), nota(110, 0.16, 0.24, "triangle", 0.3, 48);
  if (que === "herido") nota(130, 0, 0.3, "sawtooth", 0.13, 62), ruido(0, 0.1, 500, 0.5);
  if (que === "aire") ruido(0, 0.16, 1500, 0.16);
  if (que === "alarma") nota(330, 0, 0.3, "sawtooth", 0.09, 415), nota(330, 0.34, 0.3, "sawtooth", 0.09, 415);
  if (que === "quiebra") for (let i = 0; i < 9; i++) ruido(0.07 * i + 0.05 * Math.random(), 0.14, 1800 + 900 * Math.random(), 0.75), nota(900 + 700 * Math.random(), 0.07 * i, 0.1, "triangle", 0.05);
  if (que === "gota") nota(900 + 500 * Math.random(), 0, 0.09, "sine", 0.06, 1500);
  if (que === "lana") ruido(0, 0.35, 520, 0.4);
  if (que === "soga") ruido(0, 0.18, 380, 0.5), nota(96, 0, 0.2, "sawtooth", 0.05, 88);
  if (que === "derrumbe") ruido(0, 1.3, 190, 1.5), ruido(0.05, 0.7, 700, 0.8), nota(70, 0, 0.7, "triangle", 0.35, 34);
  if (que === "arde") ruido(0, 1.4, 640, 0.7);
  if (que === "agua") ruido(0, 1.9, 420, 1.1), ruido(0.25, 1.5, 900, 0.6);
  if (que === "oro") nota(2300 + 1500 * Math.random(), 0, 0.22, "sine", 0.035), nota(3900 + 900 * Math.random(), 0.02, 0.14, "sine", 0.02);
  if (que === "reposo" || que === "paz") {
    // a slow harp over a low note, and at the end the horn of war, far away
    nota(98, 0, 9.5, "sine", 0.07), nota(147, 0.4, 9, "sine", 0.04);
    [294, 392, 440, 587, 494, 392, 330, 440, 587, 659, 587, 494].forEach((f, i) => nota(f, 0.5 + i * 0.72, 1.9, "triangle", 0.045));
    if (que === "reposo") nota(110, 9.6, 2.8, "sawtooth", 0.05, 104), ruido(9.4, 3, 240, 0.7);
  }
  if (que === "bien") nota(392, 0, 0.35), nota(523, 0.12, 0.5);
  if (que === "no") nota(180, 0, 0.35, "triangle", 0.16, 130);
  if (que === "fin") nota(392, 0, 0.4), nota(494, 0.14, 0.4), nota(587, 0.28, 0.9);
}

// ---- controls -----------------------------------------------------------------------------------
const partidas = (c) => {
  const b = c.m.filter((m) => m.guerra).length, n = c.m.length - b;
  return [n && (n === 1 ? "1 misión" : `${n} misiones`), b && (b === 1 ? "1 batalla" : `${b} batallas`)].filter(Boolean).join(", ");
};
function indice() {
  ui.lista.replaceChildren(...CAPITULOS.map((c, i) => {
    const li = document.createElement("li"), b = document.createElement("button"), s = document.createElement("small"), g = (guardado.ganadas || []).filter((x) => x.startsWith(i + ".")).length;
    b.append(`${i + 1}. ${c.t}`);
    s.textContent = `${relojes[i].ultimo} versículos, ${partidas(c)}${g ? ` (${g} ${g === 1 ? "cumplida" : "cumplidas"})` : ""}${guardado.vistos.includes(i) ? ", visto" : ""}`;
    b.append(s);
    b.setAttribute("aria-current", String(i === cap));
    b.onclick = () => {
      // choosing a chapter plays its missions again
      guardado.hechas = guardado.hechas.filter((x) => !x.startsWith(i + "."));
      reanudar = false;
      ui.indice.close();
      abrir(i);
    };
    li.append(b);
    return li;
  }));
  mostrar(ui.indice);
}
// Both dialogs stop what is playing and let it go on when they close
let reanudar = false;
const enDialogo = () => ui.indice.open || ui.ajustes.open;
function mostrar(dialogo) {
  reanudar = (modo === "pelicula" || modo === "acto") && !enPausa;
  teclas.clear();
  pausa(true);
  dialogo.showModal();
}
ui.indice.onclose = ui.ajustes.onclose = () => reanudar && pausa(false);
ui.menu.onclick = indice;
ui.opciones.onclick = () => mostrar(ui.ajustes);
ui.subtitulos.checked = guardado.sub;
ui.idioma.value = guardado.idioma;
ui.conMisiones.checked = guardado.misiones;
ui.conNombres.checked = guardado.nombres;
ui.conMapa.checked = guardado.mapa;
ui.conNombres.onchange = () => ((guardado.nombres = ui.conNombres.checked), guardar());
ui.conMapa.onchange = () => ((guardado.mapa = ui.conMapa.checked), guardar());
ui.subtitulos.onchange = () => ((guardado.sub = ui.subtitulos.checked), guardar());
ui.idioma.onchange = () => ((guardado.idioma = ui.idioma.value), guardar());
ui.conMisiones.onchange = () => ((guardado.misiones = ui.conMisiones.checked), guardar());
ui.antes.onclick = () => versiculo(-1);
ui.despues.onclick = () => versiculo(1);
ui.pausa.onclick = () => pausa();
const omitir = () => (modo === "acto" ? acto && terminarActo() : cap === 18 && abrir(19));
ui.saltar.onclick = omitir;
ui.tiempo.oninput = () => ((arrastra = true), ir(+ui.tiempo.value));
ui.tiempo.onchange = () => ((arrastra = false), ui.tiempo.blur());
// a button that keeps the focus would also answer to the space bar, which raises the shield
const especial = () => mision?.guerra || mision?.sigilo || mision?.forcejeo || mision?.lance;
ui.usar.onclick = () => (sostiene() || usar(), especial() && ui.usar.blur());
// in a struggle the button can also be held, and it answers when it is touched, not when it is released
const sostiene = () => mision?.forcejeo || mision?.m.lance === "vellon";
ui.usar.onpointerdown = () => sostiene() && (usar(), teclas.add("KeyE"));
ui.usar.onpointerup = ui.usar.onpointercancel = ui.usar.onpointerleave = () => sostiene() && teclas.delete("KeyE");
const agacharse = () => mision?.sigilo && (mision.agachado = !mision.agachado);
ui.sigilo.onclick = () => (agacharse(), ui.sigilo.blur());
ui.saltarse.onpointerdown = (e) => (e.preventDefault(), mision?.sigilo && (mision.salta = true));
ui.ir.onclick = () => (irAlObjetivo(), especial() && ui.ir.blur());
ui.cubrir.onpointerdown = (e) => (e.preventDefault(), ui.cubrir.setPointerCapture(e.pointerId), teclas.add("Space"));
ui.cubrir.onpointerup = ui.cubrir.onpointercancel = () => teclas.delete("Space");
ui.dejar.onclick = () => terminarMision(true);
const completa = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
ui.pantalla.onclick = completa;
addEventListener("keydown", (ev) => {
  if (enDialogo() || /SELECT|TEXTAREA/.test(ev.target.tagName)) return;
  if (ev.code === "KeyF") return completa();
  if (modo === "pelicula" || modo === "acto") {
    if (ev.code === "Space" && ev.target.tagName !== "BUTTON") return ev.preventDefault(), pausa();
    if (ev.target === ui.tiempo) return;
    if (ev.code === "ArrowLeft") versiculo(-1);
    if (ev.code === "ArrowRight") versiculo(1);
    if (ev.code === "KeyE") omitir();
  } else if (modo === "mision" && ui.carta.hidden) {
    if (/^(Arrow|Space)/.test(ev.code) && ev.target.tagName !== "BUTTON") ev.preventDefault();
    if (mision.guerra) {
      if (ev.code === "Space") ev.preventDefault();
      if (ev.code === "KeyE") usar();
      return void teclas.add(ev.code);
    }
    if (mision.sigilo || mision.forcejeo || mision.lance) {
      if (ev.code === "Space") ev.preventDefault();
      if (ev.repeat) return;
      if (ev.code === "KeyE") usar();
      if (mision.sigilo && ev.code === "Space") mision.salta = true;
      if (mision.sigilo && ev.code === "KeyC") agacharse();
      return void teclas.add(ev.code);
    }
    if (ev.code === "KeyE" && !(ev.repeat && mision.m.p[objetivo()]?.golpes === undefined)) usar();
    teclas.add(ev.code);
  }
});
addEventListener("keyup", (ev) => teclas.delete(ev.code));
addEventListener("blur", () => teclas.clear());
for (const b of ui.touch.querySelectorAll("button")) {
  b.onpointerdown = (e) => (e.preventDefault(), b.setPointerCapture(e.pointerId), teclas.add(b.dataset.key));
  b.onpointerup = b.onpointercancel = () => teclas.delete(b.dataset.key);
}
const lienzo = renderer.domElement;
lienzo.oncontextmenu = (e) => e.preventDefault();
lienzo.onpointerdown = (e) => {
  lienzo.setPointerCapture(e.pointerId);
  if (e.button === 0 && e.pointerType === "mouse" && modo === "mision" && mision?.guerra) usar();
};
lienzo.onpointermove = (e) => {
  if (!(e.buttons & 2 || (e.pointerType === "touch" && e.buttons))) return;
  if (mision) mision.mirado = vida + 2.5;
  giro -= e.movementX * 0.006;
  alza = clamp(alza + e.movementY * 0.004, 0.02, 1.15);
};
document.addEventListener("visibilitychange", () => document.hidden && pausa(true));

// ---- loop ---------------------------------------------------------------------------------------
// Picture quality follows the machine: fewer pixels when frames take too long
let ritmo = 1 / 45, nitidez = min(devicePixelRatio || 1, 2), revisado = 0;
function calidad(real, ahora) {
  if (real > 0.4 || document.hidden) return;
  ritmo += (real - ritmo) * 0.03;
  if (ahora - revisado < 2500) return;
  revisado = ahora;
  const antes = nitidez;
  if (ritmo > 1 / 26) nitidez = max(0.55, nitidez * 0.8);
  else if (ritmo < 1 / 52 && nitidez < min(devicePixelRatio || 1, 1.5)) nitidez = min(devicePixelRatio || 1, nitidez * 1.1);
  if (nitidez !== antes) renderer.setPixelRatio(nitidez);
}
let previo = performance.now();
function bucle(ahora) {
  requestAnimationFrame(bucle);
  const dt = min(0.08, (ahora - previo) / 1000);
  calidad((ahora - previo) / 1000, ahora);
  previo = ahora;
  if (modo === "pelicula") pelicula(enDialogo() ? 0 : dt);
  else if (modo === "acto") actoCuadro(enDialogo() ? 0 : dt);
  else if (modo === "mision" && !enDialogo()) misionCuadro(dt);
  else if (modo === "carta" && puestaLista && !cargando && puestaLista.clave === claveDe(cap, escenaDe(cap, t))) {
    vida += dt;
    dibujar(puestaLista, max(t, puestaLista.e.ini + 0.5), vida);
    ui.velo.style.opacity = 0;
  }
  mapa();
}

if (!offline) {
  requestAnimationFrame(bucle);
  abrir(cap, guardado.v || 1);
} else ui.carta.hidden = true;

// ---- for the tests and the stills ----------------------------------------------------------------
async function fotograma(i, seg, ver = null) {
  if (cap !== i) limpiar(i);
  cap = i;
  modo = "pelicula";
  const r = relojes[i];
  if (ver?.v) seg = r.de(ver.v);
  t = clamp(seg, 0, r.fin);
  puestaLista = await prepararEscena(i, escenaDe(i, t));
  pantalla();
  rotulos();
  ui.velo.style.opacity = 0;
  let vistaFija = null;
  const j = ver?.eye || ver?.d ? -1 : aparteEn(i, t);
  if (j >= 0) {
    const p = await prepararAparte(i, j);
    return dibujarActo(p, p.guion, t - p.guion.t[0]);
  }
  if (ver?.eye) vistaFija = () => ({ fov: 42, ...ver });
  if (ver?.d) vistaFija = (gente) => {
    const e = puestaLista.e, s = e.sujeto(ver.d, t, gente);
    return e.ojo(s, (ver.az || 0) + (s.n ? s.ry : 0), ver.k || 1);
  };
  return dibujar(puestaLista, t, t, { vista: vistaFija });
}
window.renderShot = async (i, seg, ver) => {
  await fotograma(i, seg, ver);
  return renderer.domElement.toDataURL("image/jpeg", 0.9);
};
// A battle by its automatic mode, in simulated time. Nobody may walk through a wall or through another body.
function jugarGuerra() {
  const g = mision.guerra, dibuja = renderer.render, problemas = new Set();
  let pasos = 0;
  g.automatico = mision.prueba = true;
  renderer.render = () => {};
  try {
    while (!mision.acabada && pasos++ < 30 * 240) {
      misionCuadro(1 / 30);
      for (const c of [g.heroe, ...g.aliados, ...g.vivos()]) {
        if (!Number.isFinite(c.x + c.z + c.ry)) problemas.add("posición imposible");
        for (const o of g.solids) if (o.tall > 0 && huella(o, c.x, c.z)[0] < 0.18) problemas.add(`${c.bando} dentro de un sólido en ${c.x.toFixed(1)},${c.z.toFixed(1)}`);
        for (const e of g.vivos()) if (e !== c && hypot(e.x - c.x, e.z - c.z) < 0.45) problemas.add("dos cuerpos en el mismo sitio");
      }
    }
  } finally {
    renderer.render = dibuja;
  }
  const r = { acabada: !!mision.acabada, estado: g.estado, segundos: +(pasos / 30).toFixed(1), vida: g.heroe.vida, caidos: g.caidos, problemas: [...problemas].slice(0, 3), quedan: g.quedan };
  ui.carta.hidden = true;
  terminarMision(false);
  return r;
}
let fotos = null;
function retrato(s, dibuja) {
  const q = fotos?.find((f) => !f[1] && s >= f[0]);
  if (!q) return;
  dibuja.call(renderer, scene, camera);
  q[1] = renderer.domElement.toDataURL("image/jpeg", 0.9);
  q[2] = ui.orden.textContent;
}
// The escape and the struggles, by their automatic player
function jugarLance() {
  const { sigilo: S, forcejeo: F, lance: L } = mision, dibuja = renderer.render, problemas = new Set();
  let pasos = 0;
  mision.prueba = true;
  renderer.render = () => {};
  try {
    while (!mision.acabada && pasos++ < 30 * 400) {
      misionCuadro(1 / 30);
      retrato(pasos / 30, dibuja);
      if (F?.estado === "perdido" || L?.estado === "derrota") break;
      if (!S) continue;
      const { pj } = S;
      if (!Number.isFinite(pj.x + pj.y + pj.z + pj.ry + camera.position.x)) problemas.add("posición imposible");
      if (pj.hace === "suelo" && abs(S.suelo.altura(pj.x, pj.z) - pj.y) > 0.4) problemas.add(`fuera del suelo en ${pj.x.toFixed(1)},${pj.z.toFixed(1)}`);
      if (S.suelo.altura(camera.position.x, camera.position.z) > camera.position.y + 0.05) problemas.add("cámara dentro de un muro");
    }
  } finally {
    renderer.render = dibuja;
  }
  const r = { acabada: !!mision.acabada, estado: (S || F || L).estado, segundos: +(pasos / 30).toFixed(1), caidas: S?.caidas, toques: F?.toques, problemas: [...problemas].slice(0, 3), quedan: S ? S.nivel.controles.length - S.control : 1 };
  ui.carta.hidden = true;
  terminarMision(false);
  return r;
}
window.jueces = {
  mundo, get puesta() { return puesta; }, get mision() { return mision; },
  CAPITULOS, relojes, fotograma, guardado, abrir, reproducir, ir,
  get estado() {
    return { cap, modo, t, enPausa, voz, cargando, v: relojes[cap].verso(t), llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, acto: acto && +acto.s.toFixed(2), sigilo: mision?.sigilo && { estado: mision.sigilo.estado, control: mision.sigilo.control, hace: mision.sigilo.pj.hace, x: mision.sigilo.pj.x, y: mision.sigilo.pj.y, z: mision.sigilo.pj.z, agachado: mision.agachado, sigilo: mision.sigilo.pj.sigilo, quieto: mision.sigilo.quieto }, forcejeo: mision?.forcejeo && { estado: mision.forcejeo.estado, barra: mision.forcejeo.barra, toques: mision.forcejeo.toques }, guerra: mision?.guerra && { estado: mision.guerra.estado, vida: mision.guerra.heroe.vida, caidos: mision.guerra.caidos, automatico: mision.guerra.automatico, hace: mision.guerra.heroe.hace }, mision: mision && { i: mision.i, x: mision.pj.x, z: mision.pj.z, hechos: [...mision.hechos], visto: mision.visto || 0, errores: mision.errores, acabada: !!mision.acabada } };
  },
  // Plays a mission by its own controls, in simulated time
  // The same automatic game, with its picture at some seconds of it
  async retratar(c, i, segundos) {
    fotos = segundos.map((s) => [s, null]);
    const r = await jueces.jugar(c, i), f = fotos;
    fotos = null;
    return { r, fotos: f.filter((q) => q[1]).map((q) => q[1]), orden: f.map((q) => q[2]) };
  },
  async jugar(c, i) {
    if (cap !== c) limpiar(c);
    cap = c;
    await empezarMision(i, true);
    const m = CAPITULOS[c].m[i], dt = 1 / 30, problemas = [];
    if (m.guerra) return jugarGuerra();
    if (m.sigilo || m.forcejeo || m.lance) return jugarLance();
    let pasos = 0, atasco = 0;
    const dibuja = renderer.render;
    renderer.render = () => {};
    try {
      while (!mision.acabada && pasos++ < 30 * 240) {
        const k = objetivo(), q = m.p[k];
        if (k >= 0 && !mision.gesto && !mision.espera) {
          if (q.vale === 0) {
            // a wrong option was the nearest: try it once, the mission must explain itself and go on
            usar();
            if (!alAlcance(k)) irAlObjetivo();
          } else if (mision.obra && (mision.obra.vigila || mision.obra.avisa)) mision.ultimo = vida; // the player waits for the torch to go by
          else if (alAlcance(k)) usar();
          else if (!mision.camino) irAlObjetivo(), atasco++;
          // wait while a guard is going to look at the next steps
          if (mision.camino && mision.guardias.some((g) => {
            for (let s = 0; s < 3.2; s += 0.2) {
              const [x, z] = enRuta(mision.camino.p, mision.camino.d + s * 1.75), a = abs(((atan2(x - g.en[0], z - g.en[1]) - mirada(g, vida + s) + PI * 3) % (PI * 2)) - PI);
              if (hypot(x - g.en[0], z - g.en[1]) < g.r + 0.2 && a < 0.62) return true;
            }
          })) mision.camino = null;
        }
        misionCuadro(dt);
        retrato(pasos * dt, dibuja);
        for (const o of mision.obst) if (o.tall > 0 && huella(o, mision.pj.x, mision.pj.z)[0] < 0.18) problemas.push(`dentro de un sólido en ${mision.pj.x.toFixed(1)},${mision.pj.z.toFixed(1)}`);
      }
    } finally {
      renderer.render = dibuja;
    }
    const r = { acabada: !!mision.acabada, segundos: +(pasos * dt).toFixed(1), visto: mision.visto || 0, errores: mision.errores, problemas: [...new Set(problemas)].slice(0, 3), quedan: pendientes().map((k) => m.p[k].b) };
    ui.carta.hidden = true;
    terminarMision(false);
    return r;
  },
  // One instant of a scene without narration
  async verActo(c, i, s) {
    if (cap !== c) limpiar(c);
    cap = c;
    modo = "acto";
    const a = CAPITULOS[c].actos[i], p = await prepararActo(c, i), r = dibujarActo(p, a, s), f = p.fig[a.h];
    const d = renderer.domElement.toDataURL("image/jpeg", 0.9), cortes = (f?.cortes || []).map((q) => ({ mano: q.mano, p: q.p.toArray() })), boca = f ? f.caras[0].morphTargetInfluences[f.caras[0].morphTargetDictionary.Speak] : 0;
    const textoAnos = ui.anos.textContent;
    callar();
    return { d, cortes, boca, anos: a.reposo ? textoAnos : null, clip: r.gente[a.h]?.accion.clip, herido: r.gente[a.h]?.k.herido || 0 };
  },
  async verMision(c, i, pasos = 60, donde = null) {
    if (cap !== c) limpiar(c);
    cap = c;
    await empezarMision(i, true);
    if (mision.sigilo && donde) {
      const S = mision.sigilo;
      S.control = donde.control || 0;
      S.volver();
      mision.pj = Object.assign(S.pj, donde.pj);
      if (donde.giro !== undefined) giro = donde.giro;
      if (donde.alza !== undefined) alza = donde.alza;
      if (donde.teclas) donde.teclas.forEach((k) => teclas.add(k));
      if (donde.agachado !== undefined) mision.agachado = donde.agachado;
      mision.prueba = !!donde.auto;
    } else if (mision.forcejeo || mision.lance) mision.prueba = !!donde?.auto;
    else if (donde) [mision.pj.x, mision.pj.z] = donde;
    if (mision.guerra) mision.guerra.automatico = mision.prueba = true;
    for (let k = 0; k < pasos; k++) misionCuadro(1 / 30);
    const d = renderer.domElement.toDataURL("image/jpeg", 0.9);
    ui.carta.hidden = true;
    terminarMision(false);
    return d;
  },
  // The portraits of the map, one beside the other (Tools/caras.mjs keeps them in Caras.webp)
  async retratos() {
    const hoja = document.createElement("canvas"), x = hoja.getContext("2d");
    hoja.width = LADO * CARAS.length;
    hoja.height = LADO;
    const { T } = mundo, sala = new T.Scene(), ojo = new T.PerspectiveCamera(24, 1, 0.05, 20), luz = new T.DirectionalLight(0xfff0d8, 3);
    sala.background = new T.Color(0x3a4a58);
    luz.position.set(-1.5, 2.6, 3);
    sala.add(luz, new T.HemisphereLight(0xdfe8ff, 0x8a6a50, 1.7));
    renderer.setPixelRatio(1);
    renderer.setSize(LADO * 3, LADO * 3, false);
    for (const [i, n] of CARAS.entries()) {
      const f = await mundo.figura(n);
      if (f.escala > 1.6) f.obj.scale.setScalar(1 / f.escala);
      sala.add(f.obj);
      f.obj.rotation.y = 0.28;
      f.pose([[mundo.clips.Idle ? mundo.clips : mundo.brazos, "Idle", 1, 0.5]]);
      f.cara(0, 1.5, "");
      f.obj.updateMatrixWorld(true);
      const h = f.h.head.getWorldPosition(mundo.V());
      ojo.position.set(h.x, h.y + 0.12, h.z + 0.98);
      ojo.lookAt(h.x, h.y + 0.1, h.z);
      renderer.render(sala, ojo);
      x.drawImage(renderer.domElement, i * LADO, 0, LADO, LADO);
      sala.remove(f.obj);
    }
    return hoja.toDataURL("image/webp", 0.9);
  },
  Escena, huella, vista,
};
window.listo = true;
