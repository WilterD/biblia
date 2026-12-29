// Judges: text, collisions, camera and missions.
//   node Tests/jueces.mjs            staging of the 618 verses (no browser)
//   node Tests/jueces.mjs --web 1 5  chapters 1 to 5 in the browser: drawing, missions, controls
//   node Tests/jueces.mjs --todo     everything, two parts at a time (a part must begin in 1, 2, 6, 11 or 16)
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, statSync } from "node:fs";
import { CAPITULOS, persona } from "../Web/jueces-guion.js";
import { Kit, LUGARES, cerro } from "../Web/jueces-decorados.js";
import { Guerra } from "../Web/jueces-guerra.js";
import { Infiltracion, Forcejeo, FORTALEZA, LLEGAN } from "../Web/jueces-sigilo.js";
import { Torrente } from "../Web/jueces-torrente.js";
import { Suertes, FRENTES, CAMPANAS, frente, mencion, CARAS, CIUDADES, TRIBUS, SUERTES, PUEBLOS, FUERA, LUGARES_DE } from "../Web/jueces-mapa.js";
import { Vellon } from "../Web/jueces-vellon.js";
import { Obra, PASO } from "../Web/jueces-obra.js";
import { Escena, Reloj, Mapa, huella, vista, fuera, carroEn } from "../Web/jueces-escena.js";

const { hypot, atan2, abs, tan, PI } = Math;
const json = (f) => JSON.parse(readFileSync(new URL("../" + f, import.meta.url)));
const libro = json("Web/jueces.json"), VERSOS = [36, 23, 31, 24, 31, 40, 25, 35, 57, 18, 40, 15, 25, 20, 20, 31, 13, 31, 30, 48, 25];
export const ESCALA = (n) => { const e = persona(n)[1] ?? 1; return Array.isArray(e) ? e[1] : e; };

export function revisar(solo = null) {
  const faltas = [];
  CAPITULOS.forEach((c, i) => {
    if (solo && !solo.includes(i + 1)) return;
    const r = new Reloj(libro[i].cues);
    let espera = 1;
    for (const s of c.s) {
      assert.equal(s.v[0], espera, `${i + 1}: escenas seguidas`);
      espera = s.v[1] + 1;
      const k = new Kit();
      LUGARES[s.en](k, s.op);
      const e = new Escena(s, r, k.solids);
      e.estatura = ESCALA;
      const nota = (v, tipo, x, d = "") => faltas.push({ ref: `${i + 1}:${v}`, tipo, x, d });
      for (let v = s.v[0]; v <= s.v[1]; v++) {
        for (const q of r.cues) if (q[4] === v && !["Narradora", "Yahvé", ...(s.off || [])].includes(q[2]) && !e.voz(q[2], (q[0] + q[1]) / 2)) nota(v, "habla sin estar", q[2]);
        const [a, b] = r.v[v];
        for (let j = 0; j < 6; j++) {
          const t = a + ((b - a) * (j + 0.5)) / 6, g = e.cuadro(t), lista = Object.values(g);
          for (const x of lista) {
            if (!x.fijo) for (const o of e.solids) {
              const d = o.tall > 0 ? huella(o, x.x, x.z)[0] : 1;
              if (d < 0.2) nota(v, "dentro de un objeto", x.n, `${d.toFixed(2)} en ${x.x.toFixed(1)},${x.z.toFixed(1)}`);
            }
            for (const y of lista) if (x.n < y.n && !x.k.sobre && !y.k.sobre && abs(x.y - y.y) < 1.4 && hypot(x.x - y.x, x.z - y.z) < 0.55) nota(v, "se tocan", x.n + "/" + y.n, hypot(x.x - y.x, x.z - y.z).toFixed(2));
            for (const f of e.fauna) if (f.lleva !== x.n && !f.cae) {
              const q = e.bestia(f, t);
              if (hypot(q.x - x.x, q.z - x.z) < (f.de === "Zorra" ? 0.35 : f.de === "Oveja" ? 0.5 : 0.7)) nota(v, "toca un animal", x.n, f.de);
            }
          }
          const cam = e.camara(t, g), [ex, ey, ez] = cam.eye, [tx, ty, tz] = cam.target;
          for (const o of e.solids) if (ey < o.tall && huella(o, ex, ez)[0] < 0.12) nota(v, "cámara dentro", cam.plano.d);
          if (!vista(e.solids, cam.eye, cam.target)) nota(v, "vista tapada", cam.plano.d);
          for (const x of lista) if (hypot(x.x - ex, x.z - ez) < 0.5 && ey < 2.1 + x.y) nota(v, "cámara en alguien", x.n, cam.plano.d);
          if (cam.sujeto.n && !["Lie"].includes(g[cam.sujeto.n].accion.clip)) {
            const x = g[cam.sujeto.n], l2 = (tx - ex) ** 2 + (tz - ez) ** 2;
            for (const y of lista) if (y !== x && y.n !== cam.sujeto.de?.n && abs(y.y - x.y) < 1) {
              const u = ((y.x - ex) * (tx - ex) + (y.z - ez) * (tz - ez)) / l2;
              if (u > 0.05 && u < 0.9 && hypot(ex + (tx - ex) * u - y.x, ez + (tz - ez) * u - y.z) < 0.2) nota(v, "tapado por", y.n, cam.plano.d);
            }
          }
          if (cam.plano.d.includes(":") && !/^(detalle|fijo)/.test(cam.plano.d) && !cam.sujeto.n) nota(v, "sujeto ausente", cam.plano.d);
        }
      }
    }
    assert.equal(espera - 1, VERSOS[i], `${i + 1}: versículos completos`);
    for (const m of c.m) {
      const s = c.s.find((s) => m.tras >= s.v[0] && m.tras <= s.v[1]), k = new Kit();
      LUGARES[m.en || s.en](k, m.op || (m.en ? undefined : s.op));
      const mapa = new Mapa(k.solids), desde = m.ini || [0, 1.6];
      for (const p of m.p || []) if (hypot(...fuera(k.solids, ...p.en).map((q, j) => q - p.en[j])) > 0.5 || mapa.ruta(desde, p.en).length < 2) faltas.push({ ref: `misión ${i + 1}:${m.tras}`, tipo: "punto inalcanzable", x: p.b, d: p.en.join() });
    }
  });
  return faltas;
}
// Battles without drawing: whoever fights wins, whoever stands still falls, and every blow is announced
export function batallas() {
  let n = 0;
  for (const c of CAPITULOS) for (const m of c.m) if (m.guerra) {
    const k = new Kit(), donde = `${c.t}, tras ${m.tras}`;
    LUGARES[m.en](k, m.op);
    const juega = (modo) => {
      const g = new Guerra({ ...m.guerra, aliados: m.aliados.length }, k.solids, fuera(k.solids, ...m.ini));
      g.automatico = modo === "auto";
      const avisos = new Map();
      for (let i = 0; g.estado === "pelea" && i < 30 * 200; i++) {
        const vida = g.heroe.vida;
        g.paso(1 / 30, modo === "escudo" ? { cubre: true } : {});
        for (const e of g.vivos()) if (e.hace === "avisa") avisos.set(e, g.t);
        const listos = g.vivos().filter((e) => e.contra === g.heroe && e.hace === "avisa").length;
        assert.ok(listos <= 2, `${donde}: ${listos} avisan a la vez`);
        if (g.heroe.vida < vida) assert.ok(g.enemigos.some((e) => g.t - (avisos.get(e) ?? -9) < 0.4), `${donde}: golpe sin aviso`);
      }
      return g;
    };
    const bien = juega("auto"), quieto = juega("quieto"), escudo = juega("escudo");
    assert.equal(bien.estado, m.guerra.aguanta ? "resiste" : "victoria", donde);
    assert.ok(bien.t > 14 && bien.t < 120, `${donde}: dura ${bien.t.toFixed(0)} s`);
    assert.equal(quieto.estado, "derrota", `${donde}: sin pelear se pierde`);
    assert.ok(escudo.heroe.vida > 0 || escudo.t > quieto.t * 1.5, `${donde}: el escudo protege`);
    n++;
  }
  assert.equal(n, 13);
  return n;
}
// Whoever speaks is seen, and moves the mouth: `habla` names the figure whose lips follow the voice, and the camera has the face in front.
// `off` and a null voice are the declared exceptions: words told over the pictures.
export function hablantes() {
  let frases = 0, fuera_ = 0;
  const mal = [];
  CAPITULOS.forEach((c, i) => {
    const r = new Reloj(libro[i].cues);
    for (const s of c.s) {
      const k = new Kit();
      LUGARES[s.en](k, s.op);
      const e = new Escena(s, r, k.solids);
      e.estatura = ESCALA;
      for (const q of r.cues) {
        if (q[4] < s.v[0] || q[4] > s.v[1] || /^(Narradora|Yahvé)$/.test(q[2]) || q[1] - q[0] < 0.4) continue;
        const quien = e.voz(q[2], (q[0] + q[1]) / 2);
        if (!quien) { assert.ok(s.off?.includes(q[2]), `${i + 1}:${q[4]} ${q[2]} habla sin estar`); fuera_++; continue; }
        frases++;
        let ve = 0, n = 0;
        for (let t = q[0] + 0.15; t < q[1]; t += 0.4) {
          const g = e.cuadro(t);
          n++;
          ve += e.habla(t) === quien && e.seVe(quien, g, e.camara(t, g));
        }
        if (ve < n * 0.5) mal.push(`${i + 1}:${q[4]} ${quien} se ve ${ve} de ${n}`);
      }
    }
  });
  assert.deepEqual(mal, [], "quien habla se ve hablar");
  return [frases, fuera_];
}
// Chariots go by free ground, and stand apart from people
export function carros() {
  let n = 0;
  CAPITULOS.forEach((c, i) => {
    const r = new Reloj(libro[i].cues);
    for (const s of c.s) if (s.carros) {
      const k = new Kit();
      LUGARES[s.en](k, s.op);
      const e = new Escena(s, r, k.solids);
      for (let t = e.ini; t < e.fin; t += 0.25) {
        const g = Object.values(e.cuadro(t)), cs = s.carros.map((q) => carroEn(q, t, r)).filter((q) => abs(q.x) < 13 && q.cae < 1);
        cs.forEach((q, j) => {
          const donde = `${i + 1}:${r.verso(t)} carro ${j + 1} en ${q.x.toFixed(1)},${q.z.toFixed(1)}`;
          for (const u of [0, 1.7]) {
            const x = q.x + u * Math.sin(q.ry), z = q.z + u * Math.cos(q.ry);
            for (const o of k.solids) assert.ok(o.tall <= 0 || huella(o, x, z)[0] > 0.45, `${donde} choca con el decorado`);
            for (const p of g) assert.ok(hypot(p.x - x, p.z - z) > 0.9, `${donde} pasa por encima de ${p.n}`);
          }
          for (const w of cs.slice(j + 1)) assert.ok(hypot(w.x - q.x, w.z - q.z) > 1.5, `${donde} choca con otro`);
        });
        n++;
      }
    }
  });
  return n;
}
// The escape and the struggles without drawing: they can be won, and only by doing what they ask
export function lances() {
  const pulsar = (o, hz) => {
    const f = new Forcejeo(o);
    for (let i = 1; !["vencido", "perdido"].includes(f.estado) && i < 60 * 40; i++) {
      f.paso(1 / 60, f.dormir() === "duerme");
      if (hz && i % Math.round(60 / hz) === 0) f.pulsar();
    }
    return f;
  };
  let n = 0;
  for (const c of CAPITULOS) for (const m of c.m) if (m.forcejeo) {
    const bien = pulsar(m.forcejeo, 5);
    assert.equal(bien.estado, "vencido", m.t);
    assert.ok(bien.toques >= 12, `${m.t}: hay que pulsar muchas veces (${bien.toques})`);
    assert.equal(pulsar(m.forcejeo, 2).estado, "perdido", `${m.t}: el otro opone fuerza`);
    assert.equal(pulsar(m.forcejeo, 0).estado, "perdido", `${m.t}: sin hacer nada se pierde`);
    n++;
  }
  assert.equal(n, 2);
  const ruido = new Forcejeo({ calma: 9 });
  while (ruido.estado === "calma" && ruido.t < 20) ruido.paso(1 / 60, true);
  assert.equal(ruido.estado, "perdido", "Sísara se despierta si no se suelta a tiempo");

  // the torrent: whoever waits for all of them wins; too soon, or never, the chariots cross
  const rio = (orden) => { const q = new Torrente(); for (let i = 0; q.estado === "juega" && i < 30 * 200; i++) q.paso(1 / 30, { da: orden(q, i) }); return q; };
  const bien = rio((q) => q.pensar().da);
  assert.deepEqual([bien.estado, bien.barridos, bien.terreno], ["victoria", 11, 3]);
  assert.ok(bien.t > 20 && bien.t < 60, `el torrente dura ${bien.t.toFixed(0)} s`);
  assert.equal(rio(() => false).estado, "derrota", "sin orden, los carros cruzan");
  assert.equal(rio(() => true).estado, "derrota", "la orden a destiempo no sirve");
  // the lots: caught in the air, each tribe once, and pressing without looking is slower
  const suerte = (orden) => { const q = new Suertes(); for (let i = 0; q.estado === "juega" && i < 30 * 90; i++) q.paso(1 / 30, { da: orden(q, i) }); return q; };
  const reparte = suerte((q) => q.pensar().da);
  assert.deepEqual([reparte.estado, reparte.fallos, reparte.dadas], ["victoria", 0, SUERTES]);
  assert.equal(suerte((_, i) => i % 5 === 0).dadas.length, 0, "machacar la tecla no atrapa nada");
  for (const [c, l] of Object.entries(CAMPANAS)) {
    l.forEach((f, i) => assert.ok(f.v <= f.z && f.z <= VERSOS[c - 1] && (!i || f.v > l[i - 1].z) && f.a.length && f.de && f.desde, `campaña de ${c}:${f.v}`));
    // every battle that is played has its map
  }
  CAPITULOS.forEach((c, i) => c.m.forEach((m) => m.guerra && assert.ok(frente(i + 1, m.tras) || frente(i + 1, m.tras + 1), `mapa de la batalla ${i + 1}:${m.tras}`)));
  for (const f of [...FRENTES, ...Object.values(CAMPANAS).flat()]) {
    for (const x of [...f.van, ...(f.de ? [f.de] : [])]) assert.ok(CARAS.includes(x), `retrato de ${x}`);
    for (const x of f.a) assert.ok(CIUDADES[x], `${x} está en el mapa`);
  }
  assert.deepEqual([...SUERTES].sort(), Object.keys(TRIBUS).sort());

  const en = (k, pj = {}) => { const s = new Infiltracion(); s.control = k; s.volver(); Object.assign(s.pj, pj); return s; };
  // every stretch can be played by the rules, and the checkpoints open in order
  const s = new Infiltracion(), vistos = [0];
  for (let i = 0; s.estado !== "cumplida" && i < 30 * 600; i++) {
    s.paso(1 / 30, s.pensar());
    if (s.control !== vistos.at(-1)) vistos.push(s.control);
    if (["descubierto", "atrapado", "caida"].includes(s.estado)) {
      const k = s.control;
      s.intento = (s.intento || 0) + 1;
      s.volver();
      assert.deepEqual([s.pj.x, s.pj.z, s.control, s.estado], [...FORTALEZA.controles[k].en, k, "juega"], "vuelve al punto de control");
    }
  }
  assert.equal(s.estado, "cumplida", `la huida se completa (control ${s.control}, ${s.caidas} caídas)`);
  assert.deepEqual(vistos, FORTALEZA.controles.map((_, k) => k), "los puntos de control se abren en orden");
  assert.ok(s.caidas < 15, `${s.caidas} intentos fallidos`);
  // whoever stays in one place is found, also inside the straw
  let muertes = 0;
  for (let k = 0; k < FORTALEZA.controles.length; k++) {
    const q = en(k);
    while (q.estado === "juega" && q.t < 60) q.paso(1 / 30, { sigilo: true });
    assert.notEqual(q.estado, "juega", `quieto en ${FORTALEZA.controles[k].n} acaban por llegar`);
    muertes += q.estado === "atrapado";
  }
  assert.ok(muertes >= 2, "los que acuden atrapan y matan");
  const paja = en(1, { x: -16.6, z: 3 });
  paja.paso(1 / 30, { accion: true });
  assert.equal(paja.pj.hace, "oculto");
  while (paja.estado === "juega" && paja.t < 90) paja.paso(1 / 30, {});
  assert.ok(paja.estado === "atrapado" && paja.t > LLEGAN, `escondido se aguanta más, pero no siempre (${paja.t.toFixed(0)} s)`);
  // climbing only where there are holds; a leap from the outer wall kills, unless there is straw or he goes down the stones
  const empuja = (x, seg = 8) => { const q = en(1, { x, z: -1.5 }); q.guardias = []; for (let i = 0; i < 30 * seg; i++) q.paso(1 / 30, { dz: -1, sigilo: i > 120 }); return q; };
  assert.equal(empuja(-7).pj.y, 0, "un muro liso no se trepa");
  assert.ok(empuja(-11, 4).pj.y > 2 || empuja(-11, 4).pj.z < -2, "por las piedras se trepa");
  const salta = (x, sigilo) => { const q = en(2, { x, z: -17.8, y: 5 }); q.guardias = []; for (let i = 0; q.estado === "juega" && i < 30 * 7; i++) q.paso(1 / 30, { dz: q.pj.hace === "oculto" ? 0 : -1, sigilo }); return q; };
  assert.equal(salta(4, false).estado, "caida", "la caída desde la muralla exterior mata");
  assert.equal(salta(-0.4, false).pj.hace, "oculto", "la paja recibe al que salta");
  assert.ok(salta(-7.2, true).estado === "juega" && salta(-7.2, true).pj.z < -18.4, "por las piedras se baja");
  return s;
}
// every land that the text names has its map, and every map knows its places and portraits
const TIERRAS = /\b(Gilgal|Boquim|Egipto|Timnat|Gaas|Canaán|Líbano|Hamat|Mesopotamia|Seirat|Jordán|Hazor|Haroset|Ramá|Bet-?el|Cedes|Tabor|Cisón|Zaanaim|Seír|Edom|Sinaí|Taanac|Meguido|Meroz|Gaza|Ofra|Jezreel|Harod|Galaad|Bet-sita|Sucot|Penuel|Carcor|Siquem|Gerizim|Beer|Aruma|Zalmón|Tebes|Samir|Mizpa|Tob|Arnón|Jaboc|Cades|Hesbón|Aroer|Minit|Belén|Ajalón|Piratón|Zora|Estaol|Ascalón|Etam|Lehi|Hebrón|Sorec|Lais|Quiriat-jearim|Sidón|Silo|Jebús|Jerusalén|Gabaa|Beerseba|Rimón|Lebona|Moab|Siria)\b/;
export function tierras() {
  let n = 0;
  libro.forEach((c, i) => c.cues.forEach((q) => { const m = q[3].match(TIERRAS); if (m) assert.ok(frente(i + 1, q[4]) || mencion(i + 1, q[4]), `${i + 1}:${q[4]} nombra ${m[0]} y no tiene mapa`), n++; }));
  for (const c in LUGARES_DE) for (const m of LUGARES_DE[c]) {
    assert.ok(CARAS.includes(m.c), `retrato de ${m.c}`);
    for (const x of m.a) assert.ok(CIUDADES[x] || FUERA[x] || TRIBUS[x] || PUEBLOS[x], `${x} está en el mapa`);
  }
  return n;
}
// 6:38: the fleece is won by wringing over the bowl; holding still, always pressing or doing nothing does not fill it
export function vellon() {
  const juega = (f) => { const q = new Vellon(); let i = 0; for (; q.estado === "juega" && i < 30 * 60; i++) q.paso(1 / 30, f(q, i)); return [q.estado, i / 30]; };
  const [gana, seg] = juega((q) => q.pensar());
  assert.ok(gana === "victoria" && seg < 30, `el vellón se exprime en ${seg} s`);
  for (const f of [() => ({}), () => ({ aprieta: true }), (q, i) => ({ aprieta: q.fase === "suelo" || i % 45 < 25 })]) assert.notEqual(juega(f)[0], "victoria", "el tazón no se llena solo");
}
// 6:25-27: the image and the pole fall, and every loose stone ends still and on the ground
export function obra() {
  const o = new Obra(), espera = (s) => { for (let i = 0; i < s * 60; i++) o.paso(1 / 60); };
  for (const [k, n] of [[PASO.tirar, 10], [PASO.altar, 8], [PASO.asera, 6]]) {
    for (let i = 1; i <= n; i++) o.dar(k, i, n), espera(0.4);
    espera(5);
  }
  assert.ok(o.roto && o.talada && o.asera > 1.2, "caen la imagen y el árbol de Asera");
  for (const b of o.piedras) assert.ok(b.suelta && b.quieta && b.p.every(Number.isFinite) && b.p[1] > 0 && b.p[1] < 1, `piedra en el suelo: ${b.p}`);
}
// wordless scenes: the trumpet sounds wherever the text blows it, and no scene goes ahead of the verse that follows
export function actos() {
  const suena = (c, v) => CAPITULOS[c - 1].actos?.some((a) => (a.tras === v || a.tras === v - 1) && a.dura >= 3 && a.sones?.some(([x]) => x === "cuerno" || x === "cuernos"));
  for (const [c, v] of [[3, 27], [6, 34], [7, 19], [7, 20], [7, 22]]) assert.ok(suena(c, v), `trompeta de ${c}:${v}`);
  CAPITULOS.forEach((c, i) => (c.actos || []).forEach((a) => {
    if (a.frase) assert.ok(libro[i].cues.some((q) => q[4] === a.tras && q[3].includes(a.frase)), `${i + 1}:${a.tras} dice «${a.frase}»`);
    const m = JSON.stringify(a.reposo || "").match(/"(\d+):(\d+)"/);
    if (m) assert.deepEqual([+m[1], +m[2]], a.tras < VERSOS[i] ? [i + 1, a.tras + 1] : [i + 2, 1], `el reposo de ${i + 1}:${a.tras} da paso al versículo siguiente`);
  }));
}
// The cutaways while the narration goes on, and the acts of these chapters: nobody inside a wall or another person, and a free camera
export function planos() {
  const faltas = new Set();
  let n = 0;
  CAPITULOS.forEach((c, i) => {
    const seg = (a) => a.t ? a.t[1] - a.t[0] : a.dura, cues = libro[i].cues;
    for (const a of [...(c.apartes || []), ...(c.actos || []).filter((x) => NUEVOS.has(`${i + 1}:${x.tras}`))]) {
      const ref = a.t ? `${i + 1} [${a.t}]` : `${i + 1} tras ${a.tras}`, k = new Kit(), dura = seg(a);
      if (a.t) assert.ok(a.t[0] >= 0 && a.t[1] <= cues.at(-1)[1] + 0.5 && dura > 1, `${ref} cabe en la narración`);
      LUGARES[a.en](k, a.op);
      const e = new Escena({ ...a, v: [1, Math.ceil(dura)] }, new Reloj(Array.from({ length: 22 }, (_, j) => [j, j + 1, "Narradora", "", j + 1])), k.solids);
      e.estatura = ESCALA;
      for (let t = 0.2; t < dura; t += 0.4, n++) {
        const g = Object.values(e.cuadro(t)), p = a.planos.filter((q) => q[0] <= t).at(-1), fin = a.planos[a.planos.indexOf(p) + 1]?.[0] ?? dura, u = (t - p[0]) / (fin - p[0]);
        const ojo = p[1].map((x, j) => x + ((p[4] || p[1])[j] - x) * u), suelo = a.op?.cerros ? cerro(ojo[0], ojo[2]) : 0;
        if (ojo[1] < suelo + 0.4) faltas.add(`${ref}: cámara bajo el suelo`);
        for (const o of k.solids) if (ojo[1] < o.tall && huella(o, ojo[0], ojo[2])[0] < 0.1) faltas.add(`${ref}: cámara dentro de un objeto`);
        for (const x of g) {
          if (abs(x.y + 1 - ojo[1]) < 1.2 && hypot(x.x - ojo[0], x.z - ojo[2]) < 0.5) faltas.add(`${ref}: cámara encima de ${x.n}`);
          if (!x.fijo) for (const o of k.solids) if (o.tall > 0 && huella(o, x.x, x.z)[0] < 0.18) faltas.add(`${ref}: ${x.n} dentro de un objeto`);
          for (const y of g) if (x.n < y.n && !x.k.sobre && !y.k.sobre && !x.m && !y.m && hypot(x.x - y.x, x.z - y.z) < 0.5) faltas.add(`${ref}: ${x.n} y ${y.n} se tocan`);
        }
      }
    }
  });
  assert.deepEqual([...faltas], [], "planos y actos sin choques");
  return n;
}
const NUEVOS = new Set(["6:21", "6:1", "4:24", "4:16", "4:21", "3:10", "3:21", "3:23", "3:31", "2:4", "2:5", "2:18", "11:38", "16:12", "16:13", "16:20", "17:4", "17:5", "19:9", "19:28", "20:48"]);
// What is told is seen: the squads of Abimelech, the people that come down from the tops of the hills, the messengers, the Spirit and the column of smoke
export function direccion() {
  const de = (c, v) => CAPITULOS[c - 1].s.find((s) => v >= s.v[0] && v <= s.v[1]);
  const capitanes = (v) => Object.values(de(9, v).nombres).filter((n) => /escuadrón \d/i.test(n)).length;
  assert.deepEqual([capitanes(34), capitanes(43)], [4, 3], "cuatro escuadrones en 9:34 y tres en 9:43");
  const r = new Reloj(libro[8].cues), s = de(9, 36), k = new Kit();
  LUGARES[s.en](k, s.op);
  const e = new Escena(s, r, k.solids), alto = (v) => s.tropas.slice(0, 2).map((q) => { const t = e.tropa(q, r.de(v), e.cuadro(r.de(v))); return t.reduce((a, x) => a + x[7], 0) / t.length; });
  assert.ok(alto(35).every((y) => y > 3) && alto(38.5).every((y) => y < 0.5), "bajan de las cumbres (9:36-37)");
  assert.ok(cerro(0, 0) === 0 && cerro(-13.5, 29) > 5, "los montes dejan libre la puerta");
  for (const [c, v] of [[9, 30], [11, 12], [16, 3], [16, 20], [21, 11]]) assert.ok(CAPITULOS[c - 1].actos.some((a) => a.tras === v), `acto tras ${c}:${v}`);
  for (const [c, v, x] of [[9, 23, "discordia"], [11, 29, "luz"], [13, 25, "luz"], [14, 6, "luz"], [14, 19, "luz"], [15, 14, "luz"]]) assert.ok(de(c, v).fx.some((f) => f[0] === "espiritu" && f[3] === x), `el espíritu en ${c}:${v}`);
  // 2:16-19: the judge has a face of his own and is never "Israel"; the woman at the grave does not move from start to end
  const trasDe = (c, v, h) => CAPITULOS[c - 1].actos.find((x) => x.tras === v && (!h || x.h === h));
  for (const v of [16, 17, 18]) assert.ok("Juez" in de(2, v).g && !("Israel" in de(2, v).g), `el juez en 2:${v}`);
  assert.ok(!trasDe(2, 18, "P1").g.P1.slice(5).some((x) => x.a || x.clip !== "Lament"), "quien vela la tumba no se mueve");
  // What the player does with his own hands is told by an act only when nobody plays it
  for (const [c, v] of [[3, 21], [4, 21]]) assert.ok(trasDe(c, v)?.sinMision && CAPITULOS[c - 1].m.some((m) => m.tras === v), `${c}:${v} en la cinemática sin misiones`);
  // 4:15-16: Sisera never stops while he flees, and his army falls man by man until none is left
  const r4 = new Reloj(libro[3].cues), s15 = de(4, 15), s16 = de(4, 16), k15 = new Kit(), k16 = new Kit();
  LUGARES[s15.en](k15, s15.op), LUGARES[s16.en](k16, s16.op);
  const huye = new Escena(s15, r4, k15.solids), caza = new Escena(s16, r4, k16.solids);
  for (let t = 108.3; t < r4.de(16) - 0.15; t += 0.1) assert.ok(huye.cuadro(t).Sísara.anda, `Sísara corre en ${t.toFixed(1)}`);
  const caidos = (t) => caza.tropa(s16.tropas.find((q) => q.caen), t, caza.cuadro(t)), n1 = caidos(112).filter((x) => x[1] === "Fall").length, n2 = caidos(r4.de(17) - 0.05);
  assert.ok(n1 > 0 && n1 < n2.length && n2.every((x) => x[1] === "Fall"), "el ejército de Sísara cae poco a poco (4:16)");
  // 4:19-23, 5:26: the blanket
  for (const [c, v] of [[4, 19], [4, 20], [4, 21], [4, 23], [5, 26]]) assert.ok(de(c, v).manta?.Sísara, `la manta en ${c}:${v}`);
  // 6:29: a clue gives Gideon away before he is named; 6:36-40: the fleece is in his arms while he speaks of it, and what is left at the end does not vanish
  const pista = CAPITULOS[5].actos.find((x) => x.tras === 29);
  assert.ok(pista.frase === "buscando e investigando" && pista.g.Vecino.some((x) => x.lleva === "jirón") && pista.rasgado.Gedeón, "la pista de 6:29");
  for (const v of [36, 37, 39]) assert.equal(de(6, v).lana.pasos[0][1], "brazos", `el vellón en los brazos en 6:${v}`);
  assert.deepEqual(CAPITULOS[5].actos.filter((x) => x.tras === 37).map((x) => x.en), ["era", "casa", "era"], "lo deja de noche, se levanta y vuelve por la mañana");
  assert.ok(de(6, 38).lana.agua && de(6, 40).lana && de(6, 40).props.some((x) => x[0] === "rociada" && x[4] === undefined), "el agua en el tazón y el rocío hasta el final");
  assert.ok(CAPITULOS.every((c) => [c.s, c.actos || [], c.apartes || [], c.m].every((l) => l.length === Object.keys(l).length)), "sin huecos en el guion");
  // 9:51-54: the doors are shut with everybody inside, they climb without leaving the stair and stand on the roof; the stone falls on his head and he bleeds until he dies
  const dentro = (a) => Math.hypot(a.x, a.z + 5.2) < 2.2, s51 = de(9, 51), k51 = new Kit(), kt = new Kit(), sube = CAPITULOS[8].actos.find((a) => a.tras === 51);
  LUGARES.torre(k51, s51.op), LUGARES.torre(kt, sube.op);
  const e51 = new Escena(s51, r, k51.solids), q51 = e51.cuadro(r.de(s51.op.cierra) + 0.2);
  for (const n of ["P0", "P1", "P2", "N0", "Anciano", "Mujer de la torre"]) assert.ok(dentro(q51[n]) && q51[n].y < 0.1, `${n} dentro al cerrar (9:51)`);
  const acto = new Escena({ ...sube, v: [1, sube.dura] }, new Reloj(Array.from({ length: 12 }, (_, i) => [i, i + 1, "Narradora", "", i + 1])), kt.solids);
  for (const n in sube.g) {
    for (let t = 0, y = 0; t < sube.dura; t += 0.1) { const a = acto.cuadro(t)[n]; assert.ok(dentro(a) && a.y > y - 0.05, `${n} sube sin salirse ni caer (${t.toFixed(1)} s)`); y = a.y; }
    assert.ok(acto.cuadro(sube.dura)[n].y > 7.2, `${n} llega al techo`);
  }
  const s53 = de(9, 53), cae = s53.props.find((p) => p[0] === "muelaCae"), ab = new Escena(s53, r, k51.solids).cuadro(r.de(s53.golpe.v) + 1.3).Abimelec;
  assert.ok(Math.hypot(cae[1] - ab.x, cae[2] - ab.z) < 0.12, "la piedra cae sobre su cabeza (9:53)");
  assert.ok([s53, de(9, 54)].every((s) => s.g.Abimelec.some((x) => x?.sangra)), "sangra (9:53-54)");
  assert.ok(de(20, 38).fx.some((f) => f[0] === "columna"), "la columna de humo (20:38)");
  // 10:6: the gods that the text names are there, and they go down in 10:16
  const dioses = ["astarot", "siria", "sidon", "moab", "amon", "filisteos"];
  assert.deepEqual(de(10, 6).props.map((p) => p[0].replace("dios_", "")), dioses, "las imágenes de 10:6");
  assert.equal(CAPITULOS[9].m[0].p.filter((p) => /^dios_/.test(p.x)).length, 7, "siete imágenes que derribar");
  // 15:4-5: three pairs of foxes; each torch is lit after the knot and before they run
  const zorras = de(15, 4).fauna;
  assert.equal(zorras.length, 6);
  for (const [, , , , , z] of zorras) assert.ok(z.ata < z.v && (!z.arde || (z.ata < z.arde && z.arde < z.v)), "atar, encender, soltar");
  // 16: he sees until 16:21, and his hair begins to grow in 16:22
  assert.ok(de(16, 19).ojos === 1 && CAPITULOS[15].actos.find((a) => a.tras === 20).ojos === 1 && !de(16, 21).ojos, "sin venda hasta 16:21");
  assert.ok(de(16, 22).crece[0] >= 22 && [23, 26, 29, 31].every((v) => de(16, v).pelo === 1), "el cabello crece en 16:22");
  // 18:3: the levite is dressed as a priest, without the ephod
  assert.ok([3, 15].every((v) => de(18, v).viste.Levita === 2), "el levita viste de sacerdote");
  assert.ok(!JSON.stringify(CAPITULOS[18]).includes("Padre de ella"), "el suegro conserva su nombre");
  // the map tells each journey at its verse
  for (const [c, v, a, b] of [[9, 31, "Siquem", "Aruma"], [9, 48, "monte Zalmón", "Siquem"], [11, 12, "Mizpa de Galaad", "Amón"], [15, 12, "peña de Etam", "Lehi"], [20, 26, "Gabaa", "Betel"], [20, 47, "Gabaa", "peña de Rimón"]]) {
    assert.equal(frente(c, v), null, `${c}:${v} no lo tapa una guerra`);
    const m = mencion(c, v);
    assert.deepEqual([m?.a[0], m?.a.at(-1), !!m?.ruta], [a, b, true], `ruta de ${c}:${v}`);
  }
}
const resumen = (f) => {
  const m = new Map();
  for (const x of f) { const k = `${x.ref} ${x.tipo}: ${x.x}`; m.set(k, [(m.get(k)?.[0] || 0) + 1, x.d]); }
  return [...m].map(([k, [n, d]]) => `${k} ×${n} ${d}`);
};

if (process.argv.includes("--todo")) {
  const { spawn } = await import("node:child_process");
  const partes = [["--web", "1", "1"], ["--web", "2", "5"], [], ["--web", "6", "10"], ["--web", "11", "15"], ["--web", "16", "21"]];
  const una = async () => {
    for (let p; (p = partes.shift()); ) await new Promise((ok) => spawn(process.execPath, [process.argv[1], ...p], { stdio: "inherit" }).on("exit", (c) => ((process.exitCode ||= c), ok())));
  };
  await Promise.all([una(), una()]);
} else if (!process.argv.includes("--web")) {
  // the edition is not altered: turns, cues and file say the same
  const { chapters, sha256 } = json("Tools/jueces_turnos.json");
  assert.deepEqual(libro.map((c) => c.cues.at(-1)[4]), VERSOS);
  chapters.forEach((c, i) => {
    const junta = (x, t) => x.reduce((o, l) => ((o[l[t ? 4 : 0]] = ((o[l[t ? 4 : 0]] || "") + " " + l[t ? 3 : 2]).trim()), o), {});
    assert.deepEqual(junta(libro[i].cues, 1), junta(c, 0), `texto de Jueces ${i + 1}`);
    assert.equal(libro[i].english.length, VERSOS[i]);
  });
  assert.match(sha256, /^8903b446d7ab/);
  const t0 = Date.now(), f = revisar(process.argv.slice(2).map(Number).filter(Boolean).length ? process.argv.slice(2).map(Number) : null), r = resumen(f);
  console.log(r.slice(0, +(process.env.N || 60)).join("\n"));
  console.log(`${r.length} avisos, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  assert.equal(r.length, 0, "puesta en escena");
  vellon();
  obra();
  actos();
  direccion();
  console.log(`Jueces: ${planos()} instantes de planos sin palabras, sin choques`);
  console.log(`Jueces: ${tierras()} frases que nombran tierras, todas con mapa; el vellón, el altar y las trompetas cumplen`);
  console.log(`Jueces: ${batallas()} batallas se ganan peleando y se pierden sin hacer nada`);
  console.log(`Jueces: ${carros()} instantes con carros sin choques`);
  const [frases, sobre] = hablantes();
  console.log(`Jueces: ${frases} frases con quien las dice a la vista y moviendo la boca; ${sobre} narradas sobre la imagen`);
  const huida = lances();
  console.log(`Jueces: los forcejeos, la huida, el torrente y el reparto se ganan jugando (${huida.caidas} fallos del jugador automático)`);
  console.log("Jueces: 21 capítulos, 618 versículos sin choques ni planos tapados");
}
else {
  // ---- browser: each scene is drawn, each mission is completed and the controls answer
  const { chromium } = await import("playwright");
  const { spawn } = await import("node:child_process");
  const [de, a] = process.argv.slice(process.argv.indexOf("--web") + 1).map(Number), t0 = Date.now();
  const port = 8300 + de, server = spawn("python3", ["-u", "Tools/web.py", "--port", String(port)], { stdio: ["ignore", "pipe", "ignore"] });
  const url = await new Promise((ok) => server.stdout.on("data", (d) => { const m = String(d).match(/http:\S+/); if (m) ok(m[0]); }));
  const exe = [process.env.CHROME_BIN, "/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
  const browser = await chromium.launch({ ...(exe && { executablePath: exe }), args: ["--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
  const errores = [];
  const nueva = async (q) => {
    const p = await browser.newPage({ viewport: { width: 480, height: 270 } });
    p.on("pageerror", (e) => errores.push(e.message));
    p.on("console", (m) => m.type() === "error" && errores.push(m.text()));
    await p.goto(url + "jueces.html" + q);
    await p.waitForFunction(() => window.listo, null, { timeout: 60000 });
    return p;
  };
  try {
    const p = await nueva("?render");
    for (let c = de - 1; c < a; c++) {
      const r = await p.evaluate(async (c) => {
        const out = [];
        for (const s of jueces.CAPITULOS[c].s) {
          const v = s.v[0] + (s.v[1] - s.v[0] + 1) * 0.55, g = await jueces.fotograma(c, 0, { v }), e = jueces.estado, foco = g.c.sujeto?.n && g.gente[g.c.sujeto.n];
          let marco = 0;
          if (foco) {
            const q = jueces.puesta.fig[foco.n].h.head.getWorldPosition(new jueces.mundo.T.Vector3()).project(jueces.mundo.camera);
            marco = Math.max(Math.abs(q.x), Math.abs(q.y));
          }
          out.push({ ref: `${c + 1}:${Math.floor(v)}`, llamadas: e.llamadas, triangulos: e.triangulos, marco, plano: g.c.plano?.d });
        }
        return out;
      }, c);
      for (const x of r) {
        assert.ok(x.llamadas > 5, `${x.ref} se dibuja`);
        assert.ok(x.triangulos < 2.5e6, `${x.ref} ${x.triangulos} triángulos`);
        assert.ok(x.marco < 1.02, `${x.ref} cabeza dentro del cuadro (${x.plano}: ${x.marco.toFixed(2)})`);
      }
      for (let i = 0; i < CAPITULOS[c].m.length; i++) {
        const m = await p.evaluate(([c, i]) => jueces.jugar(c, i), [c, i]);
        assert.ok(m.acabada, `misión ${c + 1}.${i + 1}: queda ${m.quedan}`);
        assert.deepEqual(m.problemas, [], `misión ${c + 1}.${i + 1}`);
      }
    }
    if (de === 1) {
      // 1:6: whole before the blow, without thumbs and then without great toes after it, and he cries out
      for (const [seg, herido, grita] of [[2.4, 0, 0], [3, 1, 1], [4.6, 1, 1], [7, 1, 0], [7.6, 2, 1], [9, 2, 1], [12.5, 2, 0]]) {
        const r = await p.evaluate(async (s) => { const { d, ...r } = await jueces.verActo(0, 0, s); return r; }, seg);
        assert.equal(r.herido, herido, `acto en ${seg} s`);
        assert.equal(r.boca > 0.8, !!grita, `grito en ${seg} s: ${r.boca}`);
        if (herido) assert.equal(r.cortes.length, 4, "dos pulgares de manos y dos de pies");
      }
      // 3:25: the body lies on the ground, and each servant is seen with a face of fright
      const nActo = (c, f) => CAPITULOS[c].actos.findIndex(f);
      const susto = await p.evaluate(async (hallan) => {
        const out = [];
        for (const s of [1.5, 4.5, 6.8]) {
          await jueces.verActo(2, hallan, s);
          const m = (n) => { const o = jueces.puesta.fig[n].caras[0]; return o.morphTargetInfluences[o.morphTargetDictionary.Speak]; };
          out.push([jueces.puesta.fig["Eglón"].obj.visible, m("Siervo"), m("Siervo2")]);
        }
        return out;
      }, nActo(2, (a) => a.tras === 25));
      for (const [cuerpo, a, b] of susto) assert.ok(cuerpo && a > 0.6 && b > 0.6, `el cadáver y el susto: ${susto}`);
      // the years of rest: they run up to the number of the text, and the storm comes back
      for (const [c, i, anos] of [[2, nActo(2, (a) => a.reposo && a.tras === 11), 40], [2, nActo(2, (a) => a.reposo && a.tras === 30), 80], [4, nActo(4, (a) => a.reposo), 40]]) {
        const r = await p.evaluate(async ([c, i]) => { const a = []; for (const s of [0.5, 5, 10, 12.5]) a.push((await jueces.verActo(c, i, s)).anos); return a; }, [c, i]);
        assert.match(r[0], /^Año 1Y la tierra reposó/);
        assert.ok(+r[1].match(/\d+/)[0] > anos / 4 && +r[2].match(/\d+/)[0] >= anos * 0.97, `años de ${c + 1}: ${r}`);
        assert.match(r[3], /malo$/);
      }
    }
    await p.close();
    // the page as a person uses it: start, voice, verse, pause, mission by keyboard, progress kept
    const q = await nueva("");
    await q.evaluate((c) => jueces.abrir(c), de - 1);
    await q.waitForFunction(() => document.querySelector("#cartaBotones button"), null, { timeout: 40000 });
    // settings: their own button, and the choice is kept and applied
    await q.click("#opciones");
    assert.ok(await q.isVisible("#ajustes #idioma"));
    await q.selectOption("#idioma", "en");
    await q.uncheck("#subtitulos");
    assert.deepEqual(await q.evaluate(() => [jueces.guardado.idioma, jueces.guardado.sub]), ["en", false]);
    await q.check("#subtitulos");
    const placas = () => q.evaluate(() => { const c = [...Object.values(jueces.puesta.fig)].filter((f) => f.obj.visible); return [c.length, c.filter((f) => f.placa?.visible).length]; });
    assert.ok(await q.isChecked("#conNombres"), "los nombres se ven mientras no se quiten");
    await q.click("#ajustes form button");
    await q.click("#cartaBotones button");
    await q.waitForFunction(() => jueces.estado.t > 1.2 && jueces.estado.modo === "pelicula", null, { timeout: 20000 });
    assert.ok(await q.evaluate(() => jueces.estado.voz), "se oye la voz grabada");
    assert.equal(await q.evaluate(() => document.querySelector("#texto").lastChild.textContent), libro[de - 1].english[0], "subtítulo en inglés");
    const [hay, con] = await placas();
    assert.ok(hay > 0 && con > hay / 2, "los personajes llevan su nombre");
    await q.click("#opciones");
    await q.uncheck("#conNombres");
    await q.click("#ajustes form button");
    await q.waitForTimeout(300);
    assert.equal((await placas())[1], 0, "los nombres se quitan en Ajustes");
    // a wordless act has no map, so both are read at the same instant
    const [verso, modo, hayMapa] = await q.evaluate(() => [jueces.estado.v, jueces.estado.modo, !document.querySelector("#mapa").hidden]);
    assert.equal(hayMapa, modo !== "acto" && !!(frente(de, verso) || mencion(de, verso)), `el mapa acompaña a las tierras (${de}:${verso})`);
    await q.evaluate(() => jueces.ir(0));
    await q.waitForFunction(() => jueces.estado.modo === "pelicula" && jueces.estado.v === 1, null, { timeout: 5000 });
    await q.keyboard.press("ArrowRight");
    assert.equal(await q.evaluate(() => jueces.estado.v), 2);
    await q.keyboard.press("Space");
    const [x, y] = [await q.evaluate(() => jueces.estado.t), (await q.waitForTimeout(400), await q.evaluate(() => jueces.estado.t))];
    assert.equal(x, y, "la pausa detiene la escena");
    await q.keyboard.press("Space");
    await q.evaluate(() => jueces.ir(jueces.relojes[jueces.estado.cap].de(jueces.CAPITULOS[jueces.estado.cap].m[0].tras + 1) - 0.6));
    await q.waitForFunction(() => jueces.estado.modo === "mision" && !document.querySelector("#carta").hidden, null, { timeout: 30000 });
    await q.click("#cartaBotones button");
    const desde = await q.evaluate(() => jueces.estado.mision);
    await q.click("#ir");
    await q.waitForTimeout(1500);
    const hasta = await q.evaluate(() => jueces.estado.mision);
    assert.ok(hypot(desde.x - hasta.x, desde.z - hasta.z) > 0.2, "Ir lleva al personaje");
    await q.click("#dejar");
    await q.waitForFunction(() => jueces.estado.modo === "pelicula", null, { timeout: 20000 });
    if (de === 1) {
      // the scene of 1:6 enters by itself, can be paused and skipped
      const salto = (v) => q.evaluate((v) => jueces.ir(jueces.relojes[0].de(v) - 0.6), v);
      await salto(7);
      await q.waitForFunction(() => jueces.estado.acto > 0.6, null, { timeout: 30000 });
      await q.keyboard.press("Space");
      const s = await q.evaluate(() => jueces.estado.acto);
      await q.waitForTimeout(400);
      assert.equal(await q.evaluate(() => jueces.estado.acto), s, "la pausa detiene la escena de 1:6");
      await q.keyboard.press("Space");
      await q.keyboard.press("KeyE");
      await q.waitForFunction(() => jueces.estado.modo === "pelicula" && jueces.estado.v === 7, null, { timeout: 20000 });
      // a battle with the keyboard: walk, shield, blow, automatic
      await salto(5);
      await q.waitForFunction(() => jueces.estado.guerra && document.querySelector("#cartaBotones button"), null, { timeout: 30000 });
      await q.click("#cartaBotones button");
      await q.keyboard.down("KeyW");
      await q.waitForTimeout(700);
      await q.keyboard.up("KeyW");
      assert.ok((await q.evaluate(() => jueces.estado.mision.z)) < 2.4, "el héroe avanza con W");
      await q.keyboard.down("Space");
      await q.waitForFunction(() => jueces.estado.guerra.hace === "cubre", null, { timeout: 5000 });
      await q.keyboard.up("Space");
      await q.keyboard.press("KeyE");
      await q.waitForFunction(() => jueces.estado.guerra.hace === "golpea", null, { timeout: 5000 });
      await q.click("#ir");
      await q.waitForFunction(() => jueces.estado.guerra.caidos >= 2, null, { timeout: 30000 });
      await q.click("#dejar");
      await q.waitForFunction(() => jueces.estado.modo === "pelicula", null, { timeout: 20000 });
      // chapter 3: the struggle by pressing one key, and the escape with its stealth, its failure and its checkpoint
      const carta = (t) => q.waitForFunction((t) => !document.querySelector("#carta").hidden && document.querySelector("#cartaTitulo").textContent === t && document.querySelector("#cartaBotones button"), t, { timeout: 40000 });
      const mision3 = async (tras, t) => {
        await q.evaluate(() => jueces.abrir(2));
        await carta("3. " + CAPITULOS[2].t);
        await q.click("#cartaBotones button");
        await q.evaluate((v) => jueces.ir(jueces.relojes[2].de(v + 1) - 0.6), tras);
        await carta(t);
        await q.click("#cartaBotones button");
      };
      await mision3(21, "La mano izquierda");
      for (let i = 0; i < 80 && (await q.evaluate(() => jueces.estado.forcejeo?.estado)) === "lucha"; i++) await q.keyboard.press("KeyE", { delay: 15 }), await q.waitForTimeout(50);
      assert.equal(await q.evaluate(() => jueces.estado.forcejeo.estado), "vencido", "se vence pulsando E");
      await carta("Misión cumplida");
      await mision3(25, "La huida por las canteras");
      assert.ok((await q.isVisible("#sigilo")) && (await q.evaluate(() => jueces.estado.sigilo.sigilo)), "se empieza en sigilo");
      await q.keyboard.press("KeyC");
      await q.waitForFunction(() => jueces.estado.sigilo.sigilo === false, null, { timeout: 5000 });
      const z0 = await q.evaluate(() => jueces.estado.sigilo.z);
      await q.keyboard.down("KeyW");
      await q.waitForFunction((z) => jueces.estado.sigilo.z < z - 0.8, z0, { timeout: 8000 });
      await q.keyboard.press("Space");
      await q.waitForFunction(() => jueces.estado.sigilo.hace === "aire", null, { timeout: 5000 });
      await q.keyboard.up("KeyW");
      await q.evaluate(() => { const s = jueces.mision.sigilo; s.control = 2; s.volver(); s.acabar("atrapado"); });
      await carta("Misión fallida");
      assert.match(await q.evaluate(() => document.querySelector("#cartaTexto").textContent), /te han matado.*barrio de los siervos/);
      await q.click("#cartaBotones button");
      const s3 = await q.evaluate(() => jueces.estado.sigilo);
      assert.deepEqual([s3.control, s3.estado, s3.z < -3.2], [2, "juega", true], "vuelve al punto de control");
      await q.click("#dejar");
      await q.waitForFunction(() => jueces.estado.modo === "pelicula", null, { timeout: 20000 });
      await q.evaluate(() => jueces.abrir(0));
      await carta("1. " + CAPITULOS[0].t);
      await q.click("#cartaBotones button");
      await salto(16.5);
      await q.waitForFunction(() => jueces.guardado.v >= 15, null, { timeout: 10000 });
    }
    await q.reload();
    await q.waitForFunction(() => window.listo, null, { timeout: 60000 });
    const g = await q.evaluate(() => jueces.guardado);
    assert.equal(g.cap, de - 1);
    assert.ok(g.v >= CAPITULOS[de - 1].m[0].tras, "guarda el versículo");
    assert.deepEqual(errores, []);
    console.log(`Jueces ${de}-${a} en el navegador: escenas, misiones y controles correctos (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  } finally {
    await browser.close();
    server.kill();
  }
}
