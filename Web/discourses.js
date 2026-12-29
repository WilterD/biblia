// Figurative inserts. The speakers' claims are images in their arguments.
// Positions below are local to the strip of level ground just beyond Job.
import * as T from "three";
const { PI, sin, cos } = Math,
  V = (...p) => new T.Vector3(...p);
const smooth = (k, a = 0, b = 1) => T.MathUtils.smoothstep(k, a, b);
const map = new Map();
function sequence(ch, first, shots) {
  shots.split(" ").forEach((s, i) => map.set(ch * 100 + first + i, s));
}

sequence(11, 6, "facets");
sequence(
  11,
  7,
  "mystery depthsOfHeaven coast judgment witness colt prayer repentance courage current sunrise",
);
sequence(11, 18, "shelter rest exile");
sequence(13, 23, "scales veil");
sequence(13, 26, "sentence stocks");
sequence(14, 2, "bloom");
sequence(14, 10, "lastbreath");
sequence(15, 16, "drink");
sequence(15, 20, "years");
sequence(15, 21, "dread ambush bread king");
sequence(15, 34, "bribe ashes");
sequence(18, 5, "embers lamp");
sequence(18, 7, "path path snare snare");
sequence(18, 12, "hunger sickness dragged");
sequence(18, 17, "erased");
sequence(20, 5, "triumph");
sequence(24, 11, "press");
sequence(20, 8, "dreamfall absence charity dust sweet taste");
sequence(20, 15, "disgorge");
sequence(20, 17, "honey restitution seizure");
sequence(20, 21, "famine burden wrath");
sequence(20, 25, "extraction");
export function insert(n, v) {
  const name = map.get(n * 100 + v);
  return name ? "image_" + name : null;
}
// 18:7-10 is one continuous walk: where he is, and since when the noose holds him.
const SNARE = { x: 0, z: 0.1 },
  SPRUNG = 0.9;
// 24:11: the man at the beam walks around the mill at the speed of his own steps.
const MILL = { x: 1.45, z: -0.75, r: 1.18, turn: 0.62 };
const millAngle = (t) => 0.55 - MILL.turn * t;
// 11:18-19: the fire burns by the wall, out of the way of those who come to the mat.
export const HEARTH = { x: -2.05, z: -0.86 };
// 14:10: he breathes out for the last time, and the lamp goes out with him.
const EXHALE = 2.75,
  DARK = 4.25;
const parched = (k) => smooth(k, 0.7, 0.8);
export function staging(n, v, k, t, put, lead) {
  const s = map.get(n * 100 + v);
  const person = (name, x, z, yaw, clip = "Idle", clock = 0, y = 0) =>
    put(name, x, z - 8, yaw, clip, clock, y);
  const worker = (clip = "Idle", x = 0, z = 0, yaw = 0.15, clock = 0, y = 0) =>
    person("Servicio", x, z, yaw, clip, clock, y);
  const job = (clip = "Idle", x = 0, z = 0, r = 0.18, c = 0) =>
    lead(x, z - 8, r, clip, c);
  const crowd = () =>
    ["M1", "M2", "Hijo1", "Hijo2"].forEach((name, i) =>
      person(
        name,
        (i % 2 ? 1 : -1) * (1.35 + 0.53 * Math.floor(i / 2)),
        0.25 - i * 0.2,
        i % 2 ? -1.34 : 1.34,
        i < 2 ? "Contemplate" : "Idle",
      ),
    );
  switch (s) {
    case "dread": {
      // He hears what nobody else hears, breathes again, and only then the destroyer comes in.
      const enter = 2.75,
        hit = 4.05,
        run = smooth(t, enter, hit - 0.15);
      worker(
        t < 1.95 ? "Ears" : t < hit ? "Idle" : "Struck",
        0.1,
        0.35,
        0.25 - 0.55 * smooth(t, 0.4, 1.2) + 0.45 * smooth(t, 1.9, 2.5),
        0.66 + t - hit - 0.12,
      );
      if (t > enter - 0.1)
        person(
          "Banda1",
          -1.12 * run,
          -3.3 + 3.45 * run,
          -0.3 * run * (1 - run) * 4 + (PI / 2 - 0.1) * smooth(run, 0.7, 1),
          t < hit - 0.75 ? "Run" : "Attack",
          t - hit + 0.75,
        );
      break;
    }
    case "ambush": {
      // Out of the darkness he sees the blade that waits at the only way out.
      const step = Math.min(1, t / 1.75);
      worker(
        step < 1 ? "Walk" : "Halt",
        -0.42,
        -2.5 + 2.05 * step + 0.25 * -smooth(t, 2.3, 3.2),
        0.2 * step,
      );
      person("Banda1", 0.62, 1.6, PI + 0.42, "Guard");
      break;
    }
    case "bread": {
      const step = Math.min(1, t / 1.9);
      const leave = Math.max(0, t - 4.1);
      worker(
        step < 1 || leave ? "Walk" : t < 3.1 ? "Offer" : "Contemplate",
        -2.35 + 2.1 * step - 1.05 * leave,
        0.45 + 0.22 * leave,
        leave ? -PI / 2 + 0.2 : PI / 2 - 0.24 * smooth(t, 1.7, 2.1),
        t - 1.4,
      );
      if (t < 4.6)
        person("Hija1", 0.98, 0.18, -PI / 2 + 0.2, t > 2.2 ? "Halt" : "Idle");
      break;
    }
    case "king": {
      // The army of his own fear closes in at a marching pace until he drops to his knees.
      const near = Math.min(1, t / 3.3),
        give = 0.55 * smooth(t, 0.3, 2.4),
        z = -4.3 + 2.75 * near;
      worker(t < 2.5 ? "Receive" : "Fall", 0, 0.35 + give, PI, t < 2.5 ? 3.3 + t : (t - 2.5) * 0.9);
      const gait = near < 1 ? "Walk" : "Guard";
      person("M1", 0, z, 0, near < 1 ? "Walk" : "Point");
      for (const d of [-1, 1]) {
        person(d < 0 ? "Banda1" : "Banda2", d * 1.12, z - 0.35, -d * 0.12, gait);
        person(d < 0 ? "Banda3" : "Banda4", d * 2.15, z - 0.95, -d * 0.2, gait);
      }
      break;
    }
    case "ashes": {
      // The same night and the same door as 15:34: he turns, gathers the coins and finds only ash.
      const turn = smooth(t, 0.1, 0.9);
      worker(
        t < 0.9 ? "Contemplate" : "Scoop",
        0.86 - 0.42 * turn,
        0.32 + 0.3 * turn,
        -PI / 2 - 1.24 + (PI / 2 + 0.95) * turn,
        Math.min(4.0, 0.95 + (t - 0.9) * 0.95),
      );
      const come = smooth(t, 0.9, 2.5);
      person(
        "Pastor",
        -1.75 + 0.95 * come,
        0.42 + 0.06 * come,
        1.35,
        come < 1 ? "Walk" : "Tempt",
      );
      break;
    }
    case "path":
    case "snare": {
      const from = -3.1;
      if (s === "path") {
        const u = (v - 7 + k) / 2;
        // "Sus pasos firmes se harán cortos": the pace falls as the path narrows
        worker("Walk", SNARE.x, from + (SNARE.z - 0.55 - from) * (1 - (1 - u) ** 1.35), 0);
      } else if (v === 9 && t < SPRUNG)
        worker("Walk", SNARE.x, SNARE.z - 0.55 + 0.55 * (t / SPRUNG), 0);
      else worker("Snared", SNARE.x, SNARE.z, 0, v === 9 ? 0.55 + (t - SPRUNG) * 1.15 : 3);
      break;
    }
    case "press": {
      const thirst = parched(k);
      worker(thirst < 0.5 ? "Tread" : "Drained", -1.86, -0.6, 0.35 + 0.75 * thirst, 0, 0.2);
      person("Ayudante", -0.66, -1.02, thirst < 0.5 ? -0.25 : 0.1, "Tread", 0, 0.2);
      const a = millAngle(Math.min(t, 4.95));
      const back = 0.62;
      person(
        "Pastor",
        MILL.x + MILL.r * cos(a) - back * sin(a),
        MILL.z + MILL.r * sin(a) + back * cos(a),
        PI + Math.atan2(-sin(a), cos(a)) - 0.0,
        t < 4.95 ? "Push" : "Lament",
      );
      person("M1", 0.42, 0.42, -PI / 2 - 0.35, thirst < 0.5 ? "Idle" : "Drink", 1.1 + (t - 4.9));
      break;
    }
    case "embers":
    case "lamp":
      worker("Sit", 0.26, -0.33);
      break;
    case "mystery":
      worker("Contemplate", 0, 0, Math.PI);
      break;
    case "judgment":
      worker(
        k < 0.38 ? "Walk" : "Contemplate",
        -1.1 + 1.1 * smooth(k, 0, 0.4),
        0,
        1.48 - 1.32 * smooth(k, 0.28, 0.52),
      );
      break;
    case "years":
      worker("Ache", -0.42, 0, 0.4);
      break;
    case "bribe":
      if (k < 0.51) person("Pastor", -0.6, 0, PI / 2, "Offer", 6 * k);
      worker(
        "Receive",
        0.6 + 0.26 * smooth(k, 0.56, 0.75),
        0.32 * smooth(k, 0.56, 0.75),
        -PI / 2 - 1.24 * smooth(k, 0.48, 0.69),
        k * 6,
      );
      break;
    case "drink":
      worker("Drink", 0, 0, 0.34, k * 4);
      break;
    case "colt":
      person("Menor", 0.92, 0, -0.9);
      break;
    case "witness":
      person("M1", 1, -0.24, -1.1, "Point");
      worker("Contemplate", -0.91, 0, 1.1);
      break;
    case "sentence":
      // nobody else: only he and the dark
      job("Maimed", 0, 0, 0.35);
      break;
    case "stocks":
      job("Stocks", 0, 0, 0, t);
      break;
    case "lastbreath": {
      const gone = t > EXHALE + 0.9;
      person("Servicio", 0, 0, PI / 2, "Lie", 0, 0.16);
      person("Hija3", -0.5, -0.92, 0.12, gone ? "Lament" : "Pray");
      person("Hijo2", 0.62, -0.95, -0.35, gone ? "Lament" : "Contemplate");
      person("Pequeño", -1.55, 0.05, PI / 2, gone ? "Worship" : "Pray");
      break;
    }
    case "veil":
      job("Pray");
      break;
    case "prayer":
      worker("Supplication", 0, 0, 0.15, k * 3.4);
      break;
    case "repentance":
      worker("Receive", 0, 0, -0.22, 1.63);
      break;
    case "courage":
      worker(k < 0.32 ? "Contemplate" : "Idle", 0, 0, 0.31);
      break;
    case "shelter":
      worker("Sleep", -0.86, 0, 0);
      break;
    case "rest":
      worker("Sit", 0, -0.46);
      for (const d of [-1, 1]) {
        const step = smooth(k, d < 0 ? 0 : 0.12, d < 0 ? 0.55 : 0.76);
        person(
          d < 0 ? "Hija1" : "M1",
          d * (2.65 - 1.36 * step),
          0.27,
          -d * 1.95,
          step < 1 ? "Walk" : "Pray",
        );
      }
      break;
    case "exile":
      person("M1", 0, 0, 0.27, k < 0.68 ? "Search" : "Lament");
      break;
    case "sickness":
    case "hunger":
    case "burden":
      worker("Ache");
      break;
    case "dragged":
      worker("Walk", 0, 1.2 - 3.6 * k, PI);
      break;
    case "triumph":
      worker("Speak");
      crowd();
      break;
    case "dreamfall":
      if (k < 0.64) worker("Idle", 0, 0, 0.12, 0, 1.8 * k);
      break;
    case "absence":
      person("M1", -1.5, 0, 1.2, "Search");
      break;
    case "charity":
      person("Pequeño", -0.49, 0.2, 1.4, "Pray");
      person("Hija1", -1.24, 0, 1, "Contemplate");
      person("M1", 0.99, 0.2, -1.4, "Feed");
      break;
    case "dust":
      worker("Fall", 0, 0, 0.24, k * 1.52);
      break;
    case "sweet":
    case "taste":
    case "disgorge":
    case "famine":
    case "wrath":
      worker(s === "disgorge" ? "Ache" : "Serve");
      break;
    case "restitution":
    case "seizure":
      worker("Serve", -0.77, 0, 1.4);
      person("M1", 0.84, 0, -1.4, s === "seizure" ? "Lament" : "Feed");
      break;
    case "extraction":
      worker("Struck", 0, 0.1, 0, 1.14 + 0.82 * k);
      break;
  }
}
export function cameraFor(name, k, t) {
  const s = name.slice(6);
  const view = (x, y, z, a, b, c = 0) => [
    [x, y, z - 8],
    [a, b, c - 8],
  ];
  const u = smooth(k);
  switch (s) {
    case "dread":
      return t < 2.6
        ? view(1.15 - 0.16 * t, 1.62, 2.75 - 0.3 * t, 0.05, 1.42)
        : view(1.75 - 0.5 * smooth(t, 2.6, 5), 1.5, 3.15, -0.15, 1.0, -0.4);
    case "ambush":
      return t < 2.35
        ? view(-0.35 + 0.1 * t, 1.75, 3.7 - 0.22 * t, 0, 1.12, -0.8)
        : view(0.72 - 0.05 * t, 1.62, -2.3, 0.12, 1.22, 1.2);
    case "bread":
      return t < 2.9
        ? view(-0.9 + 0.32 * t, 1.42, 3.6, -0.55 + 0.3 * t, 1.05)
        : view(0.75 - 0.42 * (t - 2.9), 0.95, 3.3 + 0.35 * (t - 2.9), -0.75 - 0.35 * (t - 2.9), 1.35);
    case "king":
      return t < 2.2
        ? view(0.75 - 0.2 * t, 1.75, 3.2 - 0.12 * t, 0, 1.25, -2)
        : view(-1.55 + 0.2 * t, 0.62, 2.9, 0.05, 1.12, -0.7);
    case "ashes":
      return view(1.45 - 0.75 * u, 1.45 - 0.45 * u, 3.55 - 0.85 * u, -0.05, 0.92 - 0.12 * u);
    case "path":
      return view(1.9 - 0.7 * u, 1.05, 3.4, 0, 0.85, -1.2);
    case "snare":
      return t < 1.05
        ? view(0.8, 0.42, 1.55, 0, 0.2, 0)
        : view(2.05 - 0.55 * u, 1.3, 2.6, 0.12, 0.62, -0.15);
    case "press":
      if (k < 0.36) return view(1.15 - 1.6 * k, 1.75, 3.5, 0.35, 0.9, -0.7);
      if (k < 0.7) return view(-0.75 - 1.1 * (k - 0.36), 1.2, 2.05, -1.25, 0.92, -0.8);
      return view(-0.95 + 0.7 * (k - 0.7), 1.45, 3.0, -0.72, 0.98, -0.35);
    case "embers":
      return view(
        0.71 - 0.45 * u,
        1.08 - 0.73 * u,
        3.5 - 1.66 * u,
        0.13,
        0.59 - 0.42 * u,
        0.87,
      );
    case "lamp":
      return view(
        -1.29 + 0.81 * u,
        1.18,
        1.54 + 1.69 * u,
        -0.92 + 0.73 * u,
        1.03 - 0.26 * u,
      );
    case "mystery":
      return view(1.1 - u, 0.7, 3, 0, 1.4 + u * 2, -1.9);
    case "depthsOfHeaven":
      return k < 0.43
        ? view(0, 1 + k * 4, 2, 0, 6, -2)
        : view(0.3, 5.2 - 3.2 * smooth(k, 0.43, 1), 1.2, 0, 0);
    case "coast":
      return view(-3 + 6 * u, 2 + 2 * u, 4, 0, 0.2, -2);
    case "judgment":
      return view(1.5 - u, 1.42, 4 - u, 0, 1);
    case "colt":
      return view(-1 + 2 * u, 0.77, 3.1, 0, 0.64);
    case "prayer":
      return view(1.6 - u, 1.49 - 0.52 * u, 2.38, 0, 1.27);
    case "repentance":
      return view(0.7, 1.27, 1.73 + 2.7 * u, 0, 0.96);
    case "courage":
      return view(1.1 - u, 1.85 - 1.24 * u, 1.36 + 1.8 * u, 0, 1.56 - 0.49 * u);
    case "current":
      return view(-1.8 + 3.6 * u, 1.1, 1.58, -1.96 + 3.92 * u, 0.14);
    case "sunrise":
      return view(0.24, 0.5, 4, 0, 2.25, -3);
    case "sentence":
      return view(1.9 - 0.9 * u, 1.35 - 0.45 * u, 3.7 - 1.25 * u, 0, 0.5);
    case "stocks":
      return t < 1.5
        ? view(1.05 - 0.12 * t, 0.62, 1.95 - 0.1 * t, 0.02, 0.33, 0.35)
        : t < 3.5
          ? view(-1.75 + 0.1 * t, 1.5, 3.1, 0, 0.42, 0.25)
          : view(1.35 - 0.16 * (t - 3.5), 1.95 + 0.12 * (t - 3.5), 4.35, 0.25, 0.1, 1.05);
    case "lastbreath":
      if (t < 2.35) return view(1.5 - 0.22 * t, 1.5 - 0.06 * t, 2.7 - 0.14 * t, -0.1, 0.5, -0.3);
      if (t < 4.7) return view(-0.25 - 0.05 * (t - 2.35), 0.78, 1.05 - 0.07 * (t - 2.35), -0.78, 0.42, -0.1);
      // the question has no answer: the eye leaves the house and looks for him above
      return view(0.35, 1.7 + 1.9 * smooth(t, 4.7, 6.9), 3.1 + 1.6 * smooth(t, 4.7, 6.9), 0, 0.9 + 3.1 * smooth(t, 5.1, 6.9), -0.6 - 2.4 * smooth(t, 5.1, 6.9));
    case "shelter":
      return view(1.45 - u, 1.25, 3.31 - u, 0, 0.49);
    case "exile":
      return view(
        0.3 + 1.4 * u,
        1.61 + 1.92 * u,
        1.95 + 2 * u,
        0,
        1.37 - 0.59 * u,
      );
    case "bloom":
      return view(
        0.26 - 0.49 * u,
        0.48 + 1.53 * smooth(k, 0.54, 0.94),
        1.29,
        0.8 * smooth(k, 0.55, 1),
        0.49 - 0.46 * smooth(k, 0.45, 0.89),
      );
    case "years":
      return k < 0.49
        ? view(0.87 - k, 1.41, 1.97 - k, -0.42, 1.28)
        : view(1.35, 3.08 - 1.49 * u, 1.3, 0.57, 0.27, 0.35);
    case "bribe":
      if (k < 0.43)
        return view(0.12, 0.1 * sin(t) + 1.46, 2.14 - 1.58 * k, 0, 1.18);
      if (k < 0.63) return view(-0.87, 1.61, -0.8, 0.64, 1.51);
      return view(1.87, 1.54, 3.1 + 2.8 * (k - 0.63), 0, 1.46, -1.28);
  }
  let x = 1.44 - 2 * k,
    y = 1.44 + 0.28 * sin(k * PI),
    z = 4.32 - 0.55 * k,
    h = 1.02;

  if (["scales", "facets"].includes(s)) {
    z = 2.34 - 0.34 * k;
    x = 0.57 - 0.94 * k;
    y = 1.4;
    h = 1.06;
  }
  if (["drink", "sickness", "sweet", "taste", "disgorge"].includes(s)) {
    z = 2.18 - 0.46 * k;
    h = 1.34;
    y = 1.47;
    x = 1.09 - k;
  }
  if (["dust", "extraction"].includes(s)) {
    z = 2.81;
    x = 1.12 - k;
    y = 0.78;
    h = 0.4;
  }
  if (["triumph", "rest"].includes(s)) {
    z = 6.4;
    y = 2.4;
  }
  return [
    [x, y, z - 8],
    [0, h, -8],
  ];
}

// Reuse a bounded set of GPU buffers across all inserts, including on seek.
export function createInserts(scene, glowTex) {
  const root = new T.Group();
  scene.add(root);
  root.position.z = -8;
  const pools = [],
    o = new T.Object3D(),
    color = new T.Color(),
    up = V(0, 1, 0);
  function batch(geo, unlit = false) {
    const m = new T.InstancedMesh(
      geo,
      unlit
        ? new T.MeshBasicMaterial()
        : new T.MeshStandardMaterial({ roughness: 0.63 }),
      512,
    );
    root.add(m);
    m.frustumCulled = false;
    pools.push(m);
    return (c, x, y, z, w, h = w, d = w, rz = 0, ry = 0, rx = 0, q = null) => {
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      if (q) o.quaternion.copy(q);
      else o.rotation.set(rx, ry, rz, "YXZ");
      o.updateMatrix();
      m.setMatrixAt(m.count, o.matrix);
      m.setColorAt(m.count++, color.setHex(c));
    };
  }
  const box = batch(new T.BoxGeometry()),
    ball = batch(new T.SphereGeometry(1, 12, 8)),
    stone = batch(new T.DodecahedronGeometry()),
    gem = batch(new T.OctahedronGeometry()),
    drum = batch(new T.CylinderGeometry(1, 1, 1, 18)),
    ring = batch(new T.TorusGeometry(1, 0.047, 6, 32)),
    glow = batch(new T.SphereGeometry(1, 9, 6), true);
  // Three overlapping curtains of flame, attached to the lintel, roof and door.
  // Noise is sampled in verse time so scrubbing does not reset the fire.
  const heat = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, spread: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec2 st;
      uniform float clock,spread;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p), u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
                   mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
      }
      void main(){
        float y=st.y;
        vec2 p=vec2(st.x*12.,y*3.-clock*3.4);
        p.x+=y*(noise(p*.74)-.5)*3.5;
        float turbulence=noise(p)*.54+noise(p*2.2)*.28+noise(p*4.35)*.18;
        float edge=abs(st.x-.5)*2.;
        float burn=spread*(.42+turbulence)-y-.37;
        float alpha=smoothstep(-.11,.14,burn)*smoothstep(0.,.08,y)*(1.-smoothstep(.72,1.,edge));
        vec3 c=mix(vec3(1.,.045,.003),vec3(1.,.54,.024),smoothstep(.02,.38,burn));
        c=mix(c,vec3(1.,.96,.49),smoothstep(.32,.62,burn));
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const fireGroup = new T.Group();
  root.add(fireGroup);
  const sheet = new T.PlaneGeometry(1, 1);
  for (const [w, h, y, z] of [
    [5.8, 2.92, 2.06, -1.59],
    [4.8, 3.85, 1.44, -2.12],
    [2.04, 3.53, -0.16, -1.93],
  ]) {
    const face = new T.Mesh(sheet, heat);
    face.scale.set(w, h, 1);
    face.position.set(0, y + h / 2, z);
    fireGroup.add(face);
  }
  const light = new T.PointLight(0xffbe6a, 0, 6);
  light.name = "NarrativeLight";
  root.add(light);
  // A small fire: tongues that rise from the logs, thin out and break at the tip.
  const tongue = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, life: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: heat.vertexShader,
    fragmentShader: `varying vec2 st;
      uniform float clock,life;
      float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);}
      void main(){
        float y=st.y/max(.05,life), x=(st.x-.5)*2.;
        x+=(noise(vec2(3.7,y*2.1-clock*2.3))-.5)*1.15*y;
        float w=.74*pow(max(0.,1.-y),.72)*smoothstep(-.2,.24,y);
        float d=1.-abs(x)/max(w,.001);
        d+=(noise(vec2(x*2.4+7.,y*3.6-clock*3.4))*.65+noise(vec2(x*5.1,y*7.-clock*5.6))*.35-.5)*1.55*y;
        float a=smoothstep(.0,.42,d)*smoothstep(0.,.07,y)*smoothstep(1.,.8,y);
        vec3 c=mix(vec3(.85,.10,.01),vec3(1.,.42,.05),smoothstep(.05,.5,d));
        c=mix(c,vec3(1.,.83,.38),smoothstep(.42,1.,d)*(1.-.55*y));
        c=mix(c,vec3(.25,.35,.9),.55*smoothstep(.12,0.,y));
        gl_FragColor=vec4(c*a*1.25,a);
        #include <colorspace_fragment>
      }`,
  });
  const tongues = [0, 1, 2].map(() => {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1).translate(0, 0.5, 0), tongue);
    m.renderOrder = 6;
    root.add(m);
    return m;
  });
  function flame(x, y, z, size, life = 1) {
    tongue.uniforms.life.value = life;
    tongues.forEach((m, i) => {
      m.visible = life > 0.02;
      m.position.set(x + 0.05 * size * (i - 1), y, z + 0.03 * size * (i % 2));
      m.scale.set(size * [0.78, 0.6, 0.66][i], size * [1.25, 0.9, 1][i], 1);
      m.rotation.y = i * 1.05;
    });
  }
  const mist = Array.from({ length: 14 }, () => {
    const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
    m.renderOrder = 7;
    root.add(m);
    return m;
  });
  // One shaft of cold light in the dark (13:26)
  const shaft = new T.Mesh(
    new T.CylinderGeometry(0.34, 1.25, 5, 40, 1, true).translate(0, 2.5, 0),
    new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: "varying vec2 st;varying vec3 n,e;void main(){st=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}",
      fragmentShader: "varying vec2 st;varying vec3 n,e;void main(){float f=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(vec3(.50,.62,.85)*.085*f*f*smoothstep(0.,.25,st.y),1.);}",
    }),
  );
  root.add(shaft);
  // Prints of bare feet pressed into the earth: a dark hollow with a raised edge (13:27)
  const PRINTS = 15;
  const prints = (() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const x = c.getContext("2d");
    // a left foot, toes up; the right one is its mirror image
    const foot = () => {
      x.beginPath();
      x.moveTo(50, 236);
      x.bezierCurveTo(26, 236, 24, 200, 30, 172);
      x.bezierCurveTo(35, 146, 20, 122, 20, 98);
      x.bezierCurveTo(20, 70, 46, 60, 68, 60);
      x.bezierCurveTo(94, 60, 104, 80, 98, 104);
      x.bezierCurveTo(92, 130, 74, 146, 76, 172);
      x.bezierCurveTo(80, 206, 74, 236, 50, 236);
      x.closePath();
      for (const [a, b, r, l] of [[90, 38, 15, 19], [66, 33, 9, 12], [48, 40, 8, 10.5], [33, 51, 7.4, 9.5], [21, 66, 6.6, 8.5]]) {
        x.moveTo(a + r, b);
        x.ellipse(a, b, r, l, 0, 0, 2 * PI);
      }
    };
    x.lineJoin = "round";
    foot();
    x.strokeStyle = "rgba(255,226,186,.5)";
    x.lineWidth = 9;
    x.filter = "blur(3px)";
    x.stroke();
    x.filter = "blur(1.5px)";
    x.fillStyle = "rgba(26,13,7,.92)";
    x.fill();
    x.filter = "none";
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const left = new T.PlaneGeometry(0.15, 0.3).rotateX(-PI / 2).rotateY(PI);
    return Array.from({ length: PRINTS }, () => {
      const m = new T.Mesh(left, new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.receiveShadow = true;
      root.add(m);
      return m;
    });
  })();
  // They wander in from afar and end where the beam holds him
  const trail = new T.CatmullRomCurve3([V(3.1, 0, 3.7), V(1.9, 0, 3.1), V(0.9, 0, 2.55), V(0.35, 0, 1.75), V(0.05, 0, 1.0)]);
  const dark = 0x302637,
    wood = 0x794432,
    gold = 0xffbd42,
    linen = 0xffe6b0,
    leaf = 0x628039,
    blue = 0x3189a5;
  function rod(c, a, b, r = 0.016) {
    const u = V(...a),
      d = V(...b).sub(u);
    drum(
      c,
      ...u.addScaledVector(d, 0.5).toArray(),
      r,
      d.length(),
      r,
      0,
      0,
      0,
      new T.Quaternion().setFromUnitVectors(up, d.normalize()),
    );
  }
  function bowl(x, y, z, r, c) {
    drum(0xa55032, x, y + 0.155 * r, z, 0.31 * r, 0.31 * r, 0.31 * r);
    ring(
      0xe1a35b,
      x,
      y + 0.3 * r,
      z,
      0.32 * r,
      0.32 * r,
      0.74 * r,
      0,
      0,
      PI / 2,
    );
    ball(c, x, y + 0.304 * r, z, 0.299 * r, 0.022 * r, 0.299 * r);
  }
  let cast = {};
  const ash = new T.Color(0x3d3a3c);
  // A joint of someone on stage, in the coordinates of these images.
  function joint(who, bone) {
    const fig = cast[who];
    const b = fig?.root.visible && fig.model?.getObjectByName(bone);
    if (!b) return null;
    const p = b.getWorldPosition(V());
    p.z += 8;
    return p;
  }
  const BODY = [
    ["head", "neck", 0.15], ["neck", "hips", 0.2], ["hips", "shinL", 0.14], ["hips", "shinR", 0.14], ["shinL", "footL", 0.09],
    ["shinR", "footR", 0.09], ["upper_armL", "forearmL", 0.08], ["upper_armR", "forearmR", 0.08], ["forearmL", "handL", 0.07],
    ["forearmR", "handR", 0.07],
  ];
  const N = 13,
    knots = Array.from({ length: N * N }, () => V()),
    loose = new Float32Array(N * N);
  // The net rests on the capsules of the body and on the ground, and hangs between them.
  function drapeNet(cx, cz, half, fallen, x0, y0, z0) {
    const bones = BODY.map(([a, b, r]) => [joint("Servicio", a), joint("Servicio", b), r]).filter(([a, b]) => a && b);
    knots.forEach((p, i) => {
      const x = cx + ((i % N) / (N - 1) - 0.5) * 2 * half,
        z = cz + (Math.floor(i / N) / (N - 1) - 0.5) * 2 * half;
      let h = 0.018;
      for (const [a, b, r] of bones) {
        const dx = b.x - a.x, dz = b.z - a.z;
        const f = T.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / Math.max(1e-4, dx * dx + dz * dz), 0, 1);
        const d = Math.hypot(x - a.x - dx * f, z - a.z - dz * f),
          reach = r + 0.05;
        if (d < reach) h = Math.max(h, a.y + (b.y - a.y) * f + Math.sqrt(reach * reach - d * d) + 0.01);
      }
      p.set(x, h, z);
      loose[i] = h;
    });
    for (let pass = 0; pass < 5; pass++)
      for (let i = 0; i < N * N; i++) {
        const c = i % N, r = Math.floor(i / N);
        const around = [c && i - 1, c < N - 1 && i + 1, r && i - N, r < N - 1 && i + N].filter((q) => q !== false && q !== 0 || q === 0 && i === 1 || q === 0 && i === N);
        loose[i] = Math.max(knots[i].y, around.reduce((sum, q) => sum + loose[q], 0) / around.length - 0.018);
      }
    knots.forEach((p, i) => {
      p.y = loose[i];
      const late = smooth(fallen, 0.05, 1);
      p.set(x0 + (p.x - x0) * (0.16 + 0.84 * late), y0 + (p.y - y0) * late, z0 + (p.z - z0) * (0.16 + 0.84 * late));
    });
    for (let i = 0; i < N * N; i++) {
      if (i % N < N - 1) rod(0xb58a4e, knots[i].toArray(), knots[i + 1].toArray(), 0.0065);
      if (i < N * (N - 1)) rod(0xb58a4e, knots[i].toArray(), knots[i + N].toArray(), 0.0065);
    }
  }
  function snareSet(s, n, v, k, t) {
    // A bent sapling is the spring; its rope runs to the noose hidden among the leaves.
    const since = v < 9 ? -9 : v === 9 ? t - SPRUNG : 9,
      free = smooth(since, 0, 0.28),
      sway = since > 0 ? 0.13 * Math.exp(-2.2 * since) * sin(15 * since) : 0;
    const base = [1.0, 0, -1.15],
      tip = [0.52 - 0.12 * free + sway, 1.0 + 1.5 * free, -0.55 - 0.1 * free];
    const mid = [1.02 + 0.06 * free, 1.35 + 0.25 * free, -1.12];
    const bend = (f) => base.map((a, i) => (1 - f) ** 2 * a + 2 * f * (1 - f) * mid[i] * (i === 1 ? 1.25 : 1) + f * f * tip[i]);
    for (let i = 0; i < 12; i++) rod(0x6b4a2e, bend(i / 12), bend((i + 1) / 12), 0.055 - 0.0033 * i);
    for (let i = 3; i < 12; i++) {
      const p = bend(i / 12);
      ball(i % 2 ? leaf : 0x75833f, p[0] + 0.13 * cos(i * 2.4), p[1] + 0.05, p[2] + 0.13 * sin(i * 2.4), 0.12, 0.035, 0.075, 0.5 * sin(i), i);
    }
    // The tree that carries the net leans over the road from the other side.
    const crown = [-0.12, 2.75, 0.05];
    rod(0x573d29, [-1.5, 0, -0.7], [-1.34, 1.7, -0.6], 0.1);
    rod(0x573d29, [-1.34, 1.7, -0.6], crown, 0.055);
    rod(0x573d29, [-1.34, 1.7, -0.6], [-1.95, 2.6, -0.9], 0.05);
    for (let i = 0; i < 15; i++)
      ball(i % 3 ? 0x5e6f38 : 0x788445, -1.6 + 0.9 * cos(i * 2.4), 2.6 + 0.3 * sin(i * 1.7), -0.8 + 0.6 * sin(i * 2.4), 0.36, 0.2, 0.32);
    for (let i = 0; i < 16; i++) {
      const d = i % 2 ? 1 : -1;
      stone(i % 3 ? 0x8e6547 : 0x6f4f3d, d * (0.95 + 0.25 * cos(i) ** 2), 0.05, -3.4 + i * 0.32, 0.17, 0.12, 0.15, 0, i);
      for (let j = 0; j < 5; j++)
        rod(j % 2 ? 0x7d7a3c : 0x5e6a35, [d * (1.3 + 0.75 * sin(i * 3) ** 2), 0, -3.3 + i * 0.34 + 0.3 * sin(i * 7)],
          [d * (1.3 + 0.75 * sin(i * 3) ** 2) + 0.13 * cos(j * 2.4), 0.16 + 0.08 * cos(i + j), -3.3 + i * 0.34 + 0.3 * sin(i * 7) + 0.13 * sin(j * 2.4)], 0.009);
    }
    const heel = joint("Servicio", "footL"),
      knee = joint("Servicio", "shinL");
    if (free > 0 && heel && knee) {
      const up = knee.clone().sub(heel).normalize(),
        at = heel.clone().addScaledVector(up, 0.07);
      const q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), up);
      for (const lay of [0, 0.022]) ring(0xd0a566, at.x + up.x * lay, at.y + up.y * lay, at.z + up.z * lay, 0.066, 0.066, 0.17, 0, 0, 0, q);
      rod(0xd0a566, tip, [at.x, at.y + 0.02, at.z], 0.011);
    } else {
      ring(0xd0a566, SNARE.x + 0.1, 0.022, SNARE.z, 0.27, 0.27, 0.22, 0, 0, PI / 2);
      rod(0xd0a566, tip, [SNARE.x + 0.36, 0.03, SNARE.z - 0.06], 0.011);
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = 0.1 + 0.075 * Math.sqrt(i), f = since > 0 ? smooth(since, 0, 0.7) : 0;
      ball(i % 3 ? 0x8a7a3c : 0xa1642f, SNARE.x + 0.1 + r * cos(a) * (1 + 1.3 * f), 0.03 + 0.7 * f * (1 - f) * (1 + sin(i)), SNARE.z + r * sin(a) * (1 + 1.3 * f), 0.065, 0.008, 0.034, 0, a);
    }
    const cast_ = v < 9 ? 0 : v === 9 ? smooth(t, SPRUNG + 1.05, SPRUNG + 1.75) : 1;
    drapeNet(SNARE.x + 0.02, SNARE.z + 0.05, 0.98, cast_, crown[0], crown[1] - 0.22, crown[2]);
    light.position.set(1.4, 2.2, 1.9);
    light.intensity = 3;
  }
  function pressSet(k, t) {
    // The rich man's yard: a wall on three sides, a gate, the vat and the mill apart from each other.
    box(0xb58a5e, 0, 1.2, -3.0, 6.6, 2.4, 0.3);
    box(0x94643f, 0, 2.45, -3.0, 6.8, 0.14, 0.42);
    for (const d of [-1, 1]) {
      box(0xa87c53, d * 3.3, 1.2, -1.5, 0.3, 2.4, 3.2);
      box(0x94643f, d * 3.3, 2.45, -1.5, 0.42, 0.14, 3.3);
    }
    for (let i = 0; i < 3; i++) {
      drum(0x9c5631, 2.75, 0.34, -2.5 + 0.55 * i, 0.2, 0.68, 0.2);
      drum(0x7a3f26, 2.75, 0.72, -2.5 + 0.55 * i, 0.12, 0.1, 0.12);
    }
    // Vat: floor, four sides and a spout. The must covers the ankles.
    const [x, z, w, d] = [-1.25, -0.8, 2.5, 1.4];
    box(0x80746a, x, 0.1, z, w, 0.2, d);
    for (const q of [-1, 1]) {
      box(0x978a7d, x, 0.26, z + (q * d) / 2, w + 0.16, 0.52, 0.15);
      box(0x978a7d, x + (q * w) / 2, 0.26, z, 0.15, 0.52, d);
    }
    box(0x5f1431, x, 0.262 + 0.006 * sin(9 * t), z, w - 0.14, 0.02, d - 0.14);
    for (let i = 0; i < 74; i++) {
      const gx = x + (((i * 0.618) % 1) - 0.5) * (w - 0.3), gz = z + (((i * 0.383) % 1) - 0.5) * (d - 0.3);
      ball(i % 3 ? 0x5b1c45 : 0x7b2a53, gx, 0.285 + 0.018 * sin(i + 6 * t), gz, 0.047);
    }
    box(0x978a7d, x - 0.2, 0.2, z + d / 2 + 0.16, 0.2, 0.07, 0.26);
    rod(0x7c1b3e, [x - 0.2, 0.24, z + d / 2 + 0.26], [x - 0.2, 0.1, z + d / 2 + 0.34], 0.022);
    bowl(x - 0.2, 0, z + d / 2 + 0.36, 0.62, 0x7c1b3e);
    // Two posts and a pole above the vat, as treaders held on to
    // Mill: the stone rolls on the basin, driven by the beam that the man pushes.
    const a = millAngle(Math.min(t, 4.95)),
      { x: mx, z: mz } = MILL;
    drum(0x85786c, mx, 0.23, mz, 0.62, 0.46, 0.62);
    drum(0x6e6259, mx, 0.47, mz, 0.62, 0.03, 0.62);
    for (let i = 0; i < 40; i++)
      ball(i % 2 ? 0x4c5230 : 0x6b7038, mx + 0.5 * Math.sqrt((i + 1) / 40) * cos(i * 2.4), 0.5, mz + 0.5 * Math.sqrt((i + 1) / 40) * sin(i * 2.4), 0.032);
    rod(wood, [mx, 0.4, mz], [mx, 1.3, mz], 0.05);
    const dir = [cos(a), sin(a)];
    const out = V(dir[0], 0, dir[1]);
    drum(0x9a8d80, mx + 0.33 * dir[0], 0.8, mz + 0.33 * dir[1], 0.31, 0.2, 0.31, 0, 0, 0, new T.Quaternion().setFromUnitVectors(up, out));
    rod(wood, [mx + 0.12 * dir[0], 0.8, mz + 0.12 * dir[1]], [mx + 0.6 * dir[0], 0.8, mz + 0.6 * dir[1]], 0.035);
    rod(wood, [mx - 0.1 * dir[0], 1.14, mz - 0.1 * dir[1]], [mx + 1.55 * dir[0], 1.14, mz + 1.55 * dir[1]], 0.038);
    rod(0xd9a82b, [mx - 0.2, 0.36, mz + 0.62], [mx - 0.2, 0.1, mz + 0.7], 0.018);
    bowl(mx - 0.2, 0, mz + 0.76, 0.5, 0xd9a82b);
    const cup = joint("M1", "handR");
    if (cup) bowl(cup.x, cup.y - 0.03, cup.z, 0.27, 0x7c1b3e);
    light.position.set(-0.3, 2.3, 1.7);
    light.intensity = 3;
  }
  return ({ chapter: n, verse: v, progress, vt: t, focus, figures }) => {
    cast = figures;
    const s = focus.slice(6),
      k = T.MathUtils.clamp(progress, 0, 1),
      u = smooth(k);

    root.visible = focus.startsWith("image_") || focus === "eagle_prey";
    if (!root.visible) return;
    heat.uniforms.clock.value = tongue.uniforms.clock.value = t;
    pools.forEach((m) => (m.count = 0));
    light.intensity = 0;
    light.color.setHex(0xffbe6a);
    for (const m of [...tongues, ...mist, ...prints, shaft]) m.visible = false;
    fireGroup.visible = (s === "bribe" && k > 0.43) || s === "ashes";
    const is = (...a) => a.includes(s);
    function lantern(x, y, z, p = 1) {
      light.position.set(x, y, z);
      light.intensity = p * (5 + 0.54 * sin(18 * t));
      for (let i = 0; i < 6; i++)
        glow(
          i % 2 ? 0xff7b28 : 0xffe57a,
          x + 0.034 * sin(i + 9 * t),
          y + i * 0.025,
          z,
          0.083 - i * 0.01,
          0.083 + 0.043 * cos(i + 15 * t),
          0.055,
        );
    }
    // A ring of stones, crossed logs over live coals, the flames, their sparks and a light that breathes with them
    function hearth(x, z, size = 0.5) {
      for (let i = 0; i < 11; i++) {
        const a = i * 0.571;
        stone(i % 3 ? 0x6f5a4c : 0x8a7260, x + 0.29 * cos(a), 0.05, z + 0.29 * sin(a), 0.085, 0.07, 0.075, 0, i);
      }
      drum(0x1d1310, x, 0.012, z, 0.25, 0.024, 0.25);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4, r = 0.045 * Math.sqrt(i);
        glow(sin(t * 3 + i * 2) > 0.1 ? 0xff5a14 : 0xa82608, x + r * cos(a), 0.035, z + r * sin(a), 0.03, 0.018, 0.028);
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257 + 0.3;
        rod(i % 2 ? 0x3b2418 : 0x55351f, [x + 0.24 * cos(a), 0.05, z + 0.24 * sin(a)], [x - 0.05 * cos(a), 0.2, z - 0.05 * sin(a)], 0.027);
      }
      flame(x, 0.05, z, size);
      for (let i = 0; i < 9; i++) {
        const f = (t * (0.42 + 0.05 * (i % 4)) + i * 0.37) % 1;
        glow(0xffa238, x + 0.1 * sin(i * 7 + 4 * f) + 0.09 * f * sin(i), 0.3 + 0.95 * f, z + 0.1 * cos(i * 5), 0.0085 * (1 - f));
      }
      light.position.set(x + 0.02 * sin(11 * t), 0.52, z + 0.16);
      light.intensity = 3.6 + 0.5 * sin(9.1 * t) + 0.35 * sin(23 * t + 1);
    }
    function cloud(x, y, z, r, c) {
      for (let j = 0; j < 8; j++)
        ball(
          c,
          x + r * 0.49 * cos(j * 2.4),
          y + 0.19 * r * sin(j * 4),
          z + 0.26 * r * sin(j),
          r * 0.53,
          r * 0.29,
          r * 0.39,
        );
    }
    function coins(x, y, z, size = 1) {
      for (let i = 0; i < 30; i++)
        drum(
          gold,
          x + 0.36 * size * sin(i * 2.3),
          y + 0.024 + Math.floor(i / 9) * 0.051,
          z + 0.24 * size * cos(i * 2.3),
          0.085 * size,
          0.041,
          0.085 * size,
        );
    }

    // Zophar's questions move from the sky, down into the abyss and across the coast.
    if (is("mystery", "depthsOfHeaven")) {
      const below = s === "depthsOfHeaven" && k >= 0.43;
      if (!below) {
        for (let i = 0; i < 155; i++) {
          const a = i * 2.4 + 0.13 * t,
            r = 0.28 + Math.sqrt(i) * 0.39;
          glow(
            i % 4 ? 0xffdf9c : 0x9eceff,
            r * cos(a),
            3.9 + r * sin(a) + 0.56 * t,
            -3 - 0.013 * i,
            0.015 + 0.023 * (1 + sin(i + t * 3)),
          );
        }
        for (let i = 0; i < 8; i++)
          cloud(
            -4 + i * 1.2 + 0.15 * t,
            2.8 + 0.35 * sin(i),
            -4,
            1.1,
            0x566482,
          );
      } else {
        drum(0x090615, 0, 0.04, 0, 1.93, 0.05, 1.93);
        for (let j = 0; j < 10; j++) {
          const f = ((j + 0.9 * t) % 10) / 10,
            r = 0.14 + 1.78 * f * f;
          for (let i = 0; i < 18; i++) {
            const a = (i * PI) / 9 + 0.1 * j;
            stone(
              j % 2 ? 0x41334d : 0x282339,
              r * cos(a),
              0.065 + 0.26 * f * f,
              r * sin(a),
              0.23 * r,
              0.09 * f,
              0.17 * r,
              0,
              -a,
            );
          }
        }
      }
    }
    if (is("coast", "current")) {
      const sea = s === "coast",
        width = sea ? 16 : 1.55;
      for (let i = 0; i < 56; i++) {
        const x = (i - 28) * (sea ? 0.41 : 0.17),
          shore = sea ? 0.43 * x + sin(x) : 0.12 * sin(x * 2);
        ball(
          i % 3 ? blue : 0x419cb1,
          x,
          0.035 + 0.018 * sin(i * 0.7 - 5 * t),
          shore - (sea ? 7 : 0),
          sea ? 0.72 : 0.31,
          0.094,
          width * 0.5,
        );
        for (let d of sea ? [1] : [-1, 1])
          stone(
            i % 3 ? 0xa37b5c : 0x775346,
            x,
            0.055,
            shore + d * 0.76,
            0.21,
            0.11 + 0.12 * cos(i) ** 2,
            0.19,
          );
        const foam = (((i * 0.37 + 0.22 * t) % 1) - 0.5) * 7;
        ball(
          linen,
          foam,
          0.152,
          0.44 * sin(i * 2.4) + (sea ? -1 + foam * 0.43 : 0),
          0.08,
          0.007,
          0.017,
        );
      }
      if (sea)
        for (let i = 0; i < 22; i++)
          stone(
            0x916345,
            i - 11,
            0.1,
            (i - 11) * 0.43 + 2 + sin(i),
            1.15,
            0.55 + 0.61 * sin(i) ** 2,
            1.26,
          );
      else {
        const x = -3 + 6 * k;
        ball(
          0xd58324,
          x,
          0.165,
          0.11 * sin(3 * t),
          0.18,
          0.013,
          0.082,
          0.09 * sin(4 * t),
          0.45 * sin(t * 3),
        );
        for (let j = 0; j < 3; j++)
          ring(
            linen,
            x - 0.12 * j,
            0.144,
            0.11 * sin(3 * t),
            0.22 + j * 0.08,
            0.13 + j * 0.07,
            0.02,
            0,
            0,
            PI / 2,
          );
      }
    }
    if (is("judgment")) {
      const y = 3 * (1 - smooth(k, 0.34, 0.66));
      for (let i = -4; i <= 4; i++)
        rod(dark, [i * 0.34, y, 0.64], [i * 0.34, y + 2.4, 0.64], 0.031);
      for (let h of [0.12, 2.32]) box(wood, 0, h + y, 0.64, 2.96, 0.13, 0.12);
      for (let d of [-1, 1])
        box(0xbb926c, d * 1.62, 1.34, 0.64, 0.4, 2.68, 0.52);
    }
    if (is("witness")) {
      const x = -1.72 + 2.7 * u;
      light.position.set(x, 1.77, 0.54);
      light.intensity = 7;
      box(wood, -0.38, 0.43, 0.38, 0.87, 0.83, 0.43);
      coins(-0.38, 0.85, 0.38, 0.84);
      // The hidden hoard is uncovered by the passing light.
      box(
        linen,
        -0.38 - 0.75 * smooth(k, 0.1, 0.52),
        1.045 - 0.27 * smooth(k, 0.32, 0.72),
        0.38,
        0.76,
        0.035,
        0.55,
        0.95 * smooth(k, 0.32, 0.72),
      );
    }
    if (
      is(
        "absence",
        "seizure",
        "dragged",
        "repentance",
        "courage",
        "rest",
        "shelter",
        "bribe",
        "embers",
        "lamp",
        "dread",
        "ashes",
      )
    ) {
      const fire = is("bribe", "ashes");
      const home = fire || s === "dread" ? -2.45 : -1.55;
      // Once burnt, the walls keep the soot of 15:34.
      const wall = s === "ashes" ? 0x5b3d30 : 0xb47749;
      for (let d of [-1, 1]) {
        box(wall, d * 1.46, 1.21, home, 1.56, 2.42, 0.44);
        box(wood, d * 0.71, 1.11, home + 0.27, 0.13, 2.22, 0.21);
        box(0x87472c, d * 2.14, 1.18, home - 1, 0.26, 2.36, 2);
      }
      box(0x9e633e, 0, 2.25, home, 1.4, 0.4, 0.49);
      box(wood, 0, 2.48, home - 0.72, 4.83, 0.18, 3.08);
      box(0x392730, 0, 1.24, home - 1.94, 4.33, 2.48, 0.27);
      for (let j = 0; j < 13; j++)
        rod(
          wood,
          [0.37 * j - 2.22, 2.41, home - 0.5],
          [0.37 * j - 2.22, 2.41, home + 0.83],
          0.062,
        );
      if (is("repentance", "courage")) {
        const clean = s === "courage" ? 1 : smooth(k, 0.1, 0.96);
        const hand = figures.Servicio?.model?.getObjectByName("handL");
        if (s === "repentance" && hand) {
          const p = hand.localToWorld(V(0, 0.07, 0));
          for (let i = 0; i < 12; i++) {
            const f = smooth(k, i * 0.019, 0.49 + i * 0.019);
            drum(
              0x996733,
              p.x + 0.45 * sin(i) * f,
              0.025 + (p.y + i * 0.014) * (1 - f * f),
              p.z + 8 + 0.81 * f,
              0.054 * (1 - f),
              0.015,
              0.054 * (1 - f),
              f * 4,
            );
          }
        }
        light.position.set(0, 2.2, 0.6);
        light.intensity = clean * 6;
      }
      if (is("shelter", "rest")) {
        box(0x883025, 0, 0.03, 0, 2.49, 0.06, 1.35);
        for (let d of [-1, 1])
          for (let j = 0; j < 3; j++)
            box(linen, d * (0.96 + j * 0.085), 0.063, 0, 0.032, 0.006, 1.34);
        if (s === "shelter") ball(linen, 0.79, 0.15, 0, 0.33, 0.144, 0.4);
        hearth(HEARTH.x, HEARTH.z);
      }
      if (is("embers", "lamp")) {
        const fade = s === "embers" ? 1 - smooth(k, 0.06, 0.73) : 0;
        const wick = s === "lamp" ? 1 - smooth(k, 0.18, 0.73) : 1;
        const x = 0.13,
          z = 0.87;
        for (let i = 0; i < 11; i++) {
          const a = (2 * PI * i) / 11;
          stone(
            0x675049,
            x + 0.33 * cos(a),
            0.067,
            z + 0.32 * sin(a),
            0.124,
            0.086,
            0.091,
          );
          rod(
            0x372029,
            [x - 0.21, 0.1, z + 0.19 * sin(a)],
            [x + 0.21, 0.14, z + 0.16 * cos(a)],
            0.032,
          );
          const f = (t * 1.26 + i * 0.19) % 1;
          glow(
            i % 2 ? 0xff6024 : 0xffbe40,
            x + 0.18 * cos(a) + 0.1 * f,
            0.16 + f * fade * 0.45,
            z + 0.14 * sin(a),
            0.077 * fade * (1 - f),
            0.24 * fade * (1 - f),
            0.061 * fade,
          );
        }
        for (let i = 0; i < 6; i++) {
          const f = (t * 0.78 + i * 0.16) % 1;
          glow(
            0xffb846,
            x + 0.17 * f,
            0.12 + 0.58 * f,
            z + 0.12 * sin(i),
            0.017 * (1 - smooth(k, 0.58, 0.9)) * (s === "embers" ? 1 : 0),
          );
        }
        box(wood, -0.92, 0.43, 0.07, 0.51, 0.86, 0.48);
        bowl(-0.92, 0.88, 0.07, 0.58, dark);
        glow(
          0xffac34,
          -0.92,
          1.16,
          0.07,
          0.048 * wick,
          wick * (0.13 + 0.034 * sin(19 * t)),
          0.054 * wick,
        );
        light.position.set(-0.92 + fade, 1.32 - 0.85 * fade, 0.35);
        light.intensity = (1 + 0.08 * sin(t * 20)) * (2 * wick + 6 * fade);
        if (s === "lamp")
          for (let i = 0; i < 13; i++) {
            const f = (i / 13 + t * 0.7) % 1;
            ball(
              0x574e5c,
              -0.92 + 0.08 * sin(5 * f + t),
              1.12 + 0.51 * f,
              0.07,
              0.047 * (1 - f) * (1 - wick),
            );
          }
      }
      if (s === "ashes") {
        heat.uniforms.clock.value = t + 6;
        const left = 1 - 0.62 * smooth(k, 0.1, 0.95);
        heat.uniforms.spread.value = left;
        light.position.set(-0.3, 2.0, -1.31);
        light.intensity = 5 + left * (24 + 5 * sin(23 * t));
        for (let i = 0; i < 56; i++) {
          const f = (t * (0.5 + 0.05 * (i % 5)) + i * 0.38) % 1,
            x = 2.15 * sin(3.92 * i) + 0.6 * f,
            y = 2.45 + 2.1 * f;
          if (i % 2)
            glow(0xffa23c, x, y, home + 0.7, 0.016 * (1 - f), 0.03 * (1 - f), 0.016 * (1 - f));
          else ball(dark, x, y + 0.5, home - 0.3, 0.5 * f + 0.1, 0.55 * f + 0.1, 0.45 * f + 0.1);
        }
        // The pot lies where it fell. What he lifts from the ground turns to ash in his palms.
        ball(0xad5527, 0.21, 0.1, 0.34, 0.108, 0.1, 0.104);
        const l = joint("Servicio", "handL"),
          r = joint("Servicio", "handR"),
          rot = smooth(t, 2.5, 3.9);
        for (let i = 0; i < 16; i++) {
          let x = 0.24 + 0.4 * sin(i * 3) + 0.1 * cos(i * 5),
            y = 0.02,
            z = 0.62 + 0.34 * cos(i * 2);
          if (i < 9 && l && r && t > 1.75) {
            const lift = smooth(t, 1.75, 2.3),
              drop = smooth(t, 3.0 + i * 0.13, 3.7 + i * 0.13),
              px = (l.x + r.x) / 2 + 0.03 * cos(i * 2.4),
              pz = (l.z + r.z) / 2 + 0.03 * sin(i * 2.4) + 0.03;
            x += (px - x) * lift;
            z += (pz - z) * lift;
            y += ((l.y + r.y) / 2 + 0.03 - y) * lift;
            y = y * (1 - drop * drop) + 0.015;
          }
          drum(color.setHex(gold).lerp(ash, rot).getHex(), x, y, z, 0.04, 0.016, 0.04, 0.3 * sin(i));
        }
      } else if (s === "dread") {
        box(wood, 0.95, 0.36, -0.35, 0.62, 0.07, 0.5);
        for (const d of [-1, 1]) box(wood, 0.95 + 0.25 * d, 0.17, -0.35, 0.06, 0.34, 0.42);
        bowl(0.95, 0.39, -0.35, 0.5, dark);
        lantern(0.95, 0.6, -0.35, 0.85);
        light.position.set(0.95, 1.25, 0.25);
      } else if (fire) {
        const a = figures.Pastor?.model?.getObjectByName("handR"),
          b = figures.Servicio?.model?.getObjectByName("handL");
        if (b) {
          const p = b.localToWorld(V(0, 0.075, 0));
          if (a && k < 0.32)
            p.lerp(a.localToWorld(V(0, 0.075, 0)), 1 - smooth(k, 0.205, 0.32));
          const drop = smooth(k, 0.475, 0.62);
          const x = T.MathUtils.lerp(p.x, 0.21, drop),
            y = T.MathUtils.lerp(p.y, 0.113, drop * drop),
            z = T.MathUtils.lerp(p.z + 8, 0.34, drop);
          ball(0xad5527, x, y - 0.014, z, 0.108, 0.117, 0.104);
          ring(gold, x, y + 0.062, z, 0.074, 0.074, 0.15, 0, 0, PI / 2);
          for (let i = 0; i < 8; i++)
            drum(
              gold,
              x + 0.056 * cos(i) + drop * 0.51 * sin(i * 3),
              y + 0.093 + 0.012 * (i % 3) - 0.176 * drop,
              z + 0.041 * sin(i) + 0.44 * drop * cos(i),
              0.04,
              0.019,
              0.04,
            );
        }
        const fireUp = smooth(k, 0.43, 0.8);
        heat.uniforms.clock.value = t;
        heat.uniforms.spread.value = fireUp;
        light.position.set(-0.3, 2.15, -1.31);
        light.intensity = 2 + fireUp * (29 + 5 * sin(23 * t));
        for (let i = 0; i < 62; i++) {
          const f = (t * (0.83 + 0.07 * (i % 5)) + i * 0.38) % 1,
            r = fireUp * (1 - f);
          const x = 0.18 * sin(t * 6 + i) + 2.15 * sin(3.92 * i) * fireUp;
          const y = (i % 3 ? 2.45 : 0.2) + f * (i % 3 ? 1.53 : 2.14) * fireUp;
          const z = home + (i % 3 ? 0.75 : 0.41);
          if (i % 2 === 0)
            glow(
              0xffb142,
              x + 0.4 * f,
              y + 1.5 * f,
              z,
              0.018 * r,
              0.06 * r,
              0.018 * r,
            );
          if (i % 3 === 0)
            ball(
              dark,
              x + f,
              2.94 + f * 2,
              home - 0.34,
              0.52 * r,
              0.88 * r,
              0.56 * r,
            );
        }
      }
    }
    if (is("sunrise")) {
      const h = 3.78 - 3.4 * smooth(k, 0.17, 0.58) + 1.87 * smooth(k, 0.66, 1);

      for (let i = 0; i < 15; i++)
        cloud(
          -6 + i * 0.82 + 0.21 * t,
          0.39 + 0.17 * sin(i),
          -3.1,
          0.93,
          0xe6bba5,
        );
      light.position.set(0, h, -2.5);
      light.intensity = 12;
    }
    if (is("exile")) {
      for (let d of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const x = d * (0.73 + 1.37 * (1 - u));
          stone(
            dark,
            x,
            1.04,
            -2.75 + i * 0.77,
            0.62,
            1.4 + 0.32 * cos(i),
            0.68,
            0.22 * sin(i),
          );
        }
      box(0x261e2b, 0, 1, -2.92, 5, 3, 0.26);
      light.position.set(0, 1.65, 0.81);
      light.intensity = 5 * (1 - smooth(k, 0.31, 0.95));
    }
    if (is("years")) {
      // The moving shadow crosses a finite row of marks, then the last mark goes dark.
      const phase = smooth(k, 0.47, 0.98),
        x = 0.63,
        z = 0.38;
      drum(0xbd925c, x, 0.13, z, 0.68, 0.25, 0.68);
      drum(wood, x, 0.26, z, 0.68, 0.029, 0.68);
      drum(linen, x, 0.28, z, 0.63, 0.022, 0.63);
      rod(wood, [x, 0.28, z], [x, 0.79, z], 0.026);
      for (let j = 0; j < 13; j++) {
        const a = PI * (j / 12 - 0.5);
        rod(
          j <= phase * 12 ? dark : 0xb26929,
          [x + 0.45 * sin(a), 0.294, z + 0.45 * cos(a)],
          [x + 0.58 * sin(a), 0.294, z + 0.58 * cos(a)],
          0.017,
        );
      }
      const a = PI * (phase - 0.5);
      rod(
        dark,
        [x, 0.299, z],
        [x + 0.59 * sin(a), 0.299, z + 0.59 * cos(a)],
        0.029,
      );
      light.position.set(x - 1.3 * sin(a), 1.18, z - 1.3 * cos(a));
      light.intensity = 5 * (1 - phase);
    }
    if (is("sentence")) {
      shaft.visible = true;
      light.color.setHex(0x9db6e0);
      light.position.set(0.55, 2.4, 0.75);
      light.intensity = 13 + 0.8 * sin(1.3 * t);
      // ash falls through the only light there is
      for (let i = 0; i < 44; i++) {
        const f = (t * 0.055 + i * 0.618) % 1, a = i * 2.4 + 0.25 * t, r = 0.95 * Math.sqrt((i % 23) / 23);
        glow(0x59657c, r * cos(a), 3.2 * (1 - f), r * sin(a), 0.0065);
      }
    }
    if (is("stocks")) {
      light.color.setHex(0xc9d4ee);
      light.position.set(-0.9, 2.7, 1.7);
      light.intensity = 15;
      // Two planks between posts. The upper one falls on its pegs, and a bar locks it.
      const shut = smooth(t, 0.02, 0.24),
        jerk = 0.006 * sin(38 * t) * smooth(t, 0.7, 1.4) * (1 - smooth(t, 2.6, 3.1)),
        z = 0.47,
        gap = 0.26 * (1 - shut);
      const hole = 0.222,
        legs = [-0.165, 0.165];
      for (const [side, y, h, c] of [[0, 0.11, 0.2, 0x5b3a22], [1, 0.325, 0.2, 0x6d462a]]) {
        const lift = side * (gap + Math.abs(jerk));
        // the plank is cut around both ankles
        const cuts = [-0.62, legs[0] - 0.062, legs[0] + 0.062, legs[1] - 0.062, legs[1] + 0.062, 0.62];
        for (let i = 0; i < 5; i++) {
          const a = cuts[i], b = cuts[i + 1], notch = i % 2;
          const low = y - h / 2 + (notch && side ? 0.062 : 0), high = y + h / 2 - (notch && !side ? 0.05 : 0);
          box(c, (a + b) / 2 + jerk, (low + high) / 2 + lift, z, b - a, high - low, 0.12);
        }
        for (const f of [-0.31, 0.02, 0.36]) box(0x3e2716, f + jerk, y + lift + 0.045 * sin(f * 9), z + 0.0615, 0.24, 0.006, 0.002);
      }
      for (const x of legs) ring(0x24160d, x + jerk, hole, z + 0.063, 0.062, 0.062, 0.5);
      for (const d of [-1, 1]) {
        drum(0x452b19, d * 0.69, 0.27, z, 0.055, 0.54, 0.055);
        drum(0x39424c, d * 0.53, 0.445 + gap * 1.4, z, 0.017, 0.09, 0.017);
        box(0x39424c, d * 0.4, 0.22, z + 0.066, 0.05, 0.4 * shut + 0.01, 0.012);
      }
      const bar = smooth(t, 0.26, 0.5);
      rod(0x4a545f, [-1.5 + 0.74 * bar, 0.475, z], [0.02 + 0.74 * bar, 0.475, z], 0.019);
      if (t > 0.18 && t < 1.1) for (let i = 0; i < 12; i++) {
        const f = (t - 0.18) / 0.92;
        ball(0x8c6d50, (i - 5.5) * 0.12 * (1 + 0.5 * f), 0.05 + 0.3 * f * (1 - f) * (1 + sin(i)), z + 0.12 + 0.2 * f * cos(i), 0.03 * (1 - f));
      }
      // "hasta marcas el rastro de mis pies": each step burns for a moment and stays pressed in the ground
      prints.forEach((m, i) => {
        const u = i / (PRINTS - 1), born = 1.1 + 3.5 * u, p = trail.getPoint(u), q = trail.getTangent(u), d = i % 2 ? 1 : -1, new_ = smooth(t, born, born + 0.22);
        m.visible = new_ > 0;
        m.position.set(p.x + d * 0.1 * q.z, 0.006 + 0.0004 * i, p.z - d * 0.1 * q.x);
        m.rotation.y = Math.atan2(q.x, q.z);
        m.scale.set(d * 1.12, 1, 1.12);
        m.material.side = T.DoubleSide;
        m.material.opacity = new_;
        m.material.emissive.setHex(0xff8a2a);
        m.material.emissiveMap = m.material.map;
        m.material.emissiveIntensity = 2.6 * new_ * (1 - smooth(t, born + 0.15, born + 1.3));
      });
    }
    if (is("lastbreath")) {
      const dark_ = smooth(t, DARK - 0.55, DARK), high = smooth(t, 4.7, 6.6);
      // one room of a poor house, open towards us
      box(0xa9744b, 0, 1.15, -1.95, 5.2, 2.3, 0.24);
      box(0x7d5133, 0, 2.34, -1.95, 5.4, 0.12, 0.36);
      for (const d of [-1, 1]) {
        box(0x96653f, d * 2.6, 1.15, -0.85, 0.24, 2.3, 2.4);
        box(0x7d5133, d * 2.6, 2.34, -0.85, 0.36, 0.12, 2.5);
      }
      box(0x1b2338, 1.35, 1.5, -1.825, 0.5, 0.5, 0.02);
      for (const d of [-1, 0, 1]) box(wood, 1.35 + d * 0.16, 1.5, -1.81, 0.03, 0.5, 0.03);
      for (let i = 0; i < 9; i++) rod(i % 2 ? 0x9c7a45 : 0x86663a, [-1.35 + 0.02 * sin(i * 5), 0.03, -0.4 + 0.1 * i], [1.2 + 0.03 * cos(i * 3), 0.03, -0.4 + 0.1 * i], 0.035);
      box(0x76372c, -0.05, 0.1, 0, 2.3, 0.1, 0.84);
      for (const x of [-0.75, 0.55, 0.75]) box(linen, x, 0.152, 0, 0.05, 0.006, 0.84);
      ball(0xd9c6a0, -1.0, 0.17, 0, 0.2, 0.075, 0.3);
      // his lamp
      const lx = -1.62, lz = -0.78;
      drum(0x6b4a30, lx, 0.24, lz, 0.17, 0.48, 0.17);
      bowl(lx, 0.47, lz, 0.42, 0x5a3a14);
      flame(lx, 0.6, lz, 0.17, (1 - dark_) * (0.88 + 0.12 * sin(13 * t) * smooth(t, 2.4, 3.6)));
      light.position.set(lx + 0.25, 0.98, lz + 0.35);
      light.intensity = (7.5 + 0.4 * sin(9 * t) + 1.4 * sin(21 * t) * smooth(t, 2.6, DARK)) * (1 - dark_);
      if (dark_ > 0.6) {
        light.color.setHex(0x8fa8d8);
        light.position.set(1.2, 2.6, 1.3);
        light.intensity = 4.5 * smooth(t, DARK, DARK + 0.5);
      }
      // the breath: short ones first, then the last, which does not come back
      const head = joint("Servicio", "head");
      if (head) mist.forEach((m, i) => {
        if (i < 5) {
          const f = ((t + 0.12 * i) % 1.15) / 1.15;
          m.visible = t < EXHALE - 0.2;
          m.position.set(head.x + 0.03 * sin(i * 3), head.y + 0.13 + 0.17 * f, head.z + 0.06 + 0.03 * i * f);
          m.scale.setScalar(0.07 + 0.13 * f);
          m.material.opacity = 0.2 * Math.sin(PI * f);
          m.material.color.setHex(0xaebbd4);
          return;
        }
        const f = Math.max(0, t - EXHALE - 0.07 * (i - 5)), up_ = f * 0.24 + 0.17 * f * f;
        m.visible = f > 0;
        m.position.set(head.x + 0.16 * sin(i * 2.1 + 1.1 * f) * Math.min(1, f) + 0.17 * f * high, head.y + 0.12 + up_, head.z + 0.06 + 0.1 * cos(i * 1.7 + f) * Math.min(1, f) - 0.3 * high);
        m.scale.setScalar(0.1 + 0.15 * Math.min(2.4, f));
        m.material.opacity = 0.34 * smooth(f, 0, 0.3) * (1 - 0.72 * smooth(t, 6, 7.4));
        m.material.color.setHex(i % 2 ? 0xdfe8ff : 0xffedc8);
      });
    }
    if (is("bloom")) {
      const grow = smooth(k, 0, 0.23),
        open = smooth(k, 0.12, 0.33),
        wilt = smooth(k, 0.34, 0.61),
        flee = smooth(k, 0.58, 0.96);
      const point = (f) => [
        0.24 * wilt * f ** 4 + 0.022 * sin(4 * f + t * 2) * f,
        0.035 + grow * (0.69 * f - 0.38 * wilt * f ** 5),
        0.018 * f,
      ];
      for (let i = 0; i < 15; i++)
        rod(
          wilt < 0.58 ? leaf : wood,
          point(i / 15),
          point((i + 1) / 15),
          0.015 - (0.005 * i) / 15,
        );
      for (let d of [-1, 1])
        ball(
          wilt < 0.52 ? leaf : 0x986132,
          d * 0.099 * grow,
          0.034 + 0.31 * grow - 0.1 * wilt,
          0,
          0.17 * grow,
          0.022 * grow,
          0.058 * grow,
          d * (0.68 - wilt * 1.36),
        );
      const [x, y, z] = point(1);
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4,
          fall = smooth(k, 0.39 + i * 0.011, 0.52 + i * 0.011),
          pitch = 1.35 - 1.26 * open - 1.41 * fall;
        const radius = (0.111 * cos(pitch) + 0.32 * fall) * grow;
        ball(
          fall > 0.53 ? 0xaa5130 : i % 2 ? 0xe6463d : 0xff8460,
          x + radius * cos(a),
          Math.max(0.02, y + 0.116 * sin(pitch) - 0.4 * fall * fall),
          z + radius * sin(a),
          0.139 * grow,
          0.019 * grow,
          0.063 * grow,
          pitch * (1 - fall),
          -a,
        );
      }
      ball(0xffb527, x, y + 0.02, z, 0.074 * grow, 0.052 * grow, 0.074 * grow);
      // A flattened silhouette skims the ground and leaves the frame.
      const length = 0.19 + 3.82 * flee,
        shade = 0.014 * (1 - flee);
      for (let j = 0; j < 20; j++)
        ball(
          0x49312a,
          0.02 + (length * j) / 20,
          0.009,
          (-0.09 * j) / 20,
          length * 0.039,
          shade,
          0.019 * (1 - flee),
        );
      for (let j = 0; j < 9; j++)
        ball(
          0x49312a,
          length,
          0.009,
          -0.09,
          0.212 * (1 - flee),
          shade,
          0.06 * (1 - flee),
          0,
          j * 0.7,
        );
      light.position.set(-0.71, 1.5 - flee, 0.5);
      light.intensity = 3.5 * (1 - flee);
    }
    if (focus === "eagle_prey") {
      if (k < 0.31) {
        for (let j = 0; j < 24; j++)
          ball(
            blue,
            0,
            0.056 + 0.054 * sin(t * 5 + j),
            j * 0.25 - 3,
            6,
            0.14,
            0.3,
          );
        for (const a of [0, 1]) {
          const x = -3.3 + 19 * k - a * 1.3,
            z = -a * 0.9;
          ball(wood, x, 0.32, z, 1.01, 0.24, 0.34);
          rod(wood, [x, 0.32, z], [x, 1.58, z], 0.028);
          box(linen, x, 0.99, z, 1.05, 0.92, 0.04, 0.11 * sin(t * 3), 0.18);
        }
      } else {
        // Keep the shallows in frame through the dive and the cut to the beak.
        for (let j = 0; j < 35; j++)
          ball(
            blue,
            0,
            -0.052 + 0.011 * sin(t * 4 + j),
            j * 0.25 - 6,
            7,
            0.09,
            0.36,
          );
        for (let j = 0; j < 3; j++) {
          const r = 0.15 + ((t * 0.28 + j / 3) % 1);
          ring(0x9ccad4, 0, 0.046, 0.33, r, r, 0.009, 0, 0, PI / 2);
        }
        const bite = smooth(k, 0.76, 0.99),
          x = 0.45 * (1 - smooth(k, 0.33, 0.67));
        ball(0x79b4b7, x, 0.078, 0.33, 0.203 * (1 - 0.74 * bite), 0.072, 0.066);
        gem(0x477789, x - 0.21 * (1 - bite), 0.086, 0.33, 0.075, 0.096, 0.028);
        ball(dark, x + 0.114 * (1 - bite), 0.101, 0.38, 0.012 * (1 - bite));
      }
    }
    if (s === "ambush") {
      // An alley with one way out. The blade stands in the only light.
      for (const d of [-1, 1]) {
        box(0x574447, d * 1.55, 1.35, -1.1, 0.4, 2.7, 4.6);
        box(0x6b5148, d * 1.55, 2.75, -1.1, 0.5, 0.14, 4.7);
        box(wood, d * 1.34, 1.0, -1.6, 0.05, 1.9, 0.78);
      }
      box(0x2a2028, 0, 1.35, -3.6, 3.5, 2.7, 0.3);
      light.position.set(-0.4, 2.9, 2.3);
      light.intensity = 9;
    }
    if (s === "bread") {
      for (const [x, w, h] of [[-2.7, 1.9, 2.3], [-0.4, 2.2, 2.55], [1.9, 2.0, 2.35]]) {
        box(0xb17a50, x, h / 2, -1.5, w, h, 1.7);
        box(0x8d5a38, x, h, -1.5, w + 0.16, 0.14, 1.86);
        box(0x33222a, x + 0.25, 0.85, -0.64, 0.66, 1.7, 0.03);
        box(wood, x + 0.25, 1.74, -0.62, 0.86, 0.1, 0.08);
      }
      const palm = joint("Servicio", "handR");
      if (palm) bowl(palm.x + 0.02, palm.y - 0.03, palm.z, 0.38, dark);
      box(wood, 1.62, 0.3, 0.15, 0.5, 0.6, 0.4);
      for (let i = 0; i < 4; i++) ball(0xc98b45, 1.5 + 0.08 * i, 0.64, 0.1 + 0.06 * (i % 2), 0.09, 0.045, 0.08);
      // The day of darkness reaches the street behind him.
      const night = smooth(t, 2.9, 6.1);
      light.position.set(-1.4, 1.9, 1.4);
      light.intensity = 3 * (1 - night);
    }
    if (s === "king") {
      const head = joint("M1", "head"),
        fist = joint("M1", "handL");
      if (head) {
        ring(gold, head.x, head.y + 0.17, head.z + 0.01, 0.125, 0.125, 0.5, 0, 0, PI / 2);
        for (let i = 0; i < 9; i++) {
          const a = (i * PI * 2) / 9;
          gem(gold, head.x + 0.125 * cos(a), head.y + 0.215, head.z + 0.01 + 0.125 * sin(a), 0.017, 0.055, 0.017);
        }
      }
      if (fist) {
        rod(wood, [fist.x, 0.02, fist.z + 0.05], [fist.x, 2.25, fist.z + 0.05], 0.016);
        gem(0xc9d2da, fist.x, 2.36, fist.z + 0.05, 0.045, 0.17, 0.018);
      }
      for (const [i, who] of ["Banda1", "Banda2", "Banda3", "Banda4"].entries()) {
        const p = figures[who]?.root.position;
        if (!p) continue;
        const x = p.x + (i % 2 ? 0.42 : -0.42), z = p.z + 7.82;
        rod(wood, [x, 0, z], [x, 2.5, z], 0.018);
        box(0x7c1f22, x + 0.2, 2.2, z, 0.4, 0.46, 0.02, 0.05 * sin(t * 5 + i), 0.2 * sin(t * 3 + i));
      }
      light.position.set(0, 2.6, -3.4);
      light.intensity = 12;
    }
    if (is("path", "snare")) snareSet(s, n, v, k, t);
    if (s === "press") pressSet(k, t);
    if (s === "facets") {
      const c = 0x487cdc;
      drum(dark, 0, 0.295, 0, 0.73, 0.59, 0.73);
      drum(gold, 0, 0.589, 0, 0.735, 0.026, 0.735);
      coins(0, 0.61, 0);
      gem(c, 0, 1.19 + 0.06 * sin(3 * t), 0, 0.328, 0.378, 0.328, 0.26, t);
      ring(gold, 0, 1.16, 0, 0.46, 0.46, 0.39, 0, t * 0.8, 0.39);
    } else if (s === "scales") {
      rod(wood, [0, 0, 0], [0, 1.74, 0], 0.037);
      const dy = 0.19 * cos(3 * t);
      rod(gold, [-0.69, 1.56 - dy, 0], [0.69, 1.56 + dy, 0], 0.02);
      for (const side of [-1, 1]) {
        const x = 0.56 * side,
          y = 1 + dy * side;
        for (const d of [-1, 1])
          rod(gold, [x, 1.56 + dy * side, 0], [x + 0.2 * d, y, 0], 0.006);
        ball(gold, x, y, 0, 0.24, 0.048, 0.22);
      }
    } else if (s === "triumph") coins(0, 0.01, 0.68, 1.75);
    if (s === "veil") cloud(sin(2 * k), 1.77, 0.64, 1.03, 0x666071);
    if (s === "drink") {
      const hand = figures.Servicio?.model?.getObjectByName("handR");
      if (hand) {
        const p = hand.localToWorld(V(0, 0.058, 0)),
          sip = smooth(k, 0.38, 0.74);
        bowl(
          p.x + 0.025,
          p.y - 0.029,
          p.z + 8,
          0.36,
          sip > 0.32 ? 0x291b33 : blue,
        );
        for (let i = 0; i < 15; i++)
          ball(
            dark,
            p.x + 0.025 + 0.078 * cos(i * 2.4),
            p.y + 0.086,
            p.z + 8 + 0.064 * sin(i * 2.4),
            0.026 * sip,
            0.006,
            0.026 * sip,
          );
      }
    }

    if (s === "extraction") {
      const z = -0.04 + 0.83 * u,
        y = 0.63 - 0.44 * u;
      rod(wood, [0, y, z - 0.86], [0, y, z], 0.021);
      gem(0xc57a3b, 0, y, z, 0.057, 0.058, 0.131);
    }
    if (is("dreamfall", "dust", "erased")) {
      for (let i = 0; i < 7; i++)
        cloud(
          1.56 * cos(i * 2.4) + k,
          s === "dreamfall" ? 0.26 + 1.82 * k : 0.08,
          1.36 * sin(i * 2.4),
          Math.max(0.01, 1 - k) * 0.68,
          0xa09085,
        );
      if (s === "erased")
        for (let i = 0; i < 9; i++)
          ball(
            wood,
            (i % 2 ? 1 : -1) * 0.11,
            0.015,
            1.4 - 0.34 * i,
            0.067 * (1 - u),
            0.016,
            0.14 * (1 - u),
          );
    }
    if (is("burden")) {
      for (let i = 0; i < 16; i++)
        stone(
          dark,
          1.9 * cos(i * 2.4),
          0.17,
          2 * sin(i * 2.4) - 1,
          0.64,
          k * 1.45,
          0.61,
        );
    }
    if (
      is(
        "sweet",
        "taste",
        "disgorge",
        "famine",
        "wrath",
        "restitution",
        "charity",
        "hunger",
      )
    ) {
      if (is("restitution", "charity", "disgorge")) {
        for (let i = 0; i < 28; i++) {
          const f = smooth(k, i * 0.014, 0.59 + i * 0.014);
          drum(
            gold,
            s === "disgorge" ? 0.31 * sin(i) * f : -0.49 + f,
            1.24 * (1 - f * f) + 0.06,
            0.3 + 0.44 * f,
            0.062,
            0.019,
            0.062,
            i + 7 * f,
          );
        }
      } else if (s !== "hunger") {
        bowl(0, 0.89, 0.41, 0.85, gold);
        for (let i = 0; i < 7; i++) {
          const a = k * PI;
          const f = s === "sweet" ? u : s === "taste" ? 1 : 0;
          ball(
            0xb24228,
            0.15 * cos(i) * (1 - f),
            1.21 + 0.38 * f + 0.09 * sin(a),
            0.43 - 0.28 * f + 0.068 * sin(i),
            0.058 * (s === "famine" ? 1 - u : 1),
          );
        }
      } else bowl(0, 0.02, 0.66, 1, dark);
    }

    if (s === "wrath") {
      lantern(0, 2.35, 0.34, 2);
      for (let i = 0; i < 88; i++) {
        const f = (i * 0.161 + t * 1.27) % 1,
          x = 2.63 * sin(i * 76),
          z = 1.66 * cos(i * 15);
        rod(0xec853c, [x, 2.64 * f, z], [x - 0.057, 2.64 * f - 0.21, z], 0.009);
      }
    }
    if (s === "honey")
      for (let i = 0; i < 43; i++) {
        const f = (i / 43 + t * 0.23) % 1;
        for (const d of [-1, 1])
          ball(
            d === 1 ? gold : linen,
            cos(f * 5) * 0.57 + d * 0.46,
            0.042 + 0.028 * sin(i + t * 4),
            f * 5 - 2.5,
            0.42,
            0.072,
            0.17,
          );
      }
    for (const m of pools) {
      m.visible = m.count > 0;
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor.needsUpdate = true;
      }
    }
  };
}
