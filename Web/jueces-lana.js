// The fleece of Judges 6:36-40: one hide of wool that lies on the ground, is carried over the arms and is wrung over the bowl.
// The story and the mission draw it with the same tufts, so it never turns into another object.
import { noise } from "./jueces-decorados.js";
import { BORDE, RADIO } from "./jueces-vellon.js";
const { PI, sin, cos, min, max, abs, exp, sqrt } = Math;
const clamp = (x) => min(1, max(0, x)), suave = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
export const LARGA = 1.12, FILAS = 30, COLS = 20;
// Half width of the hide: narrow at the neck, wide where the four legs were
export const ancho = (v) => (0.33 + 0.13 * (exp(-(((v - 0.17) / 0.075) ** 2)) + exp(-(((v - 0.85) / 0.075) ** 2)))) * sqrt(clamp(0.12 + v / 0.09)) * sqrt(clamp(0.2 + (1 - v) / 0.06));

export function crearTazon(T) {
  const barro = new T.MeshStandardMaterial({ color: 0xb5683a, roughness: 0.85, side: 2 }), R = RADIO * 1.12;
  const agua = new T.MeshStandardMaterial({ color: 0x9fd4ee, roughness: 0.08, metalness: 0.1, emissive: 0x3f7f9f, emissiveIntensity: 0.35 });
  const tazon = new T.Mesh(new T.LatheGeometry([[0.001, 0], [0.09, 0], [0.13, 0.03], [R, 0.1], [R + 0.012, 0.17], [R - 0.004, 0.17], [R - 0.012, 0.1], [0.12, 0.045], [0.001, 0.02]].map(([x, y]) => new T.Vector2(x, y)), 36), barro);
  const nivel = new T.Mesh(new T.CircleGeometry(1, 36).rotateX(-PI / 2), agua), mesa = new T.Mesh(new T.CylinderGeometry(0.27, 0.33, BORDE - 0.17, 9), new T.MeshStandardMaterial({ color: 0x8f7b66, roughness: 0.95, flatShading: true }));
  mesa.position.y = (BORDE - 0.17) / 2;
  tazon.position.y = BORDE - 0.17;
  for (const o of [tazon, mesa]) (o.castShadow = true), (o.receiveShadow = true);
  // how full it is, from 0 to 1, with a tremble when drops fall
  const llenar = (k, tiembla = 0) => {
    nivel.visible = k > 0.01 && tazon.visible;
    nivel.position.y = BORDE - 0.135 + 0.12 * k + tiembla;
    const radio = RADIO * (0.72 + 0.34 * k);
    nivel.scale.set(radio, 1, radio);
  };
  return { tazon, nivel, mesa, agua, llenar };
}

export function crearLana(T, lento) {
  const g = new T.Group(), n = FILAS * COLS;
  // a tuft: a ball with curls
  const bola = new T.IcosahedronGeometry(1, lento ? 1 : 2), q = bola.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)], r = 1 + 0.16 * sin(5 * x + 2 * y) * sin(5 * y + 1) * cos(5 * z + 2 * x);
    q.setXYZ(i, x * r, y * r, z * r);
  }
  bola.computeVertexNormals();
  const lana = new T.InstancedMesh(bola, new T.MeshStandardMaterial({ roughness: 1 }), n), rocio = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ color: 0xe8f7ff, roughness: 0.05, metalness: 0.15, emissive: 0x86b8d8, emissiveIntensity: 0.55 }), n / 5);
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
  for (let i = 0; i < n; i++) lana.setColorAt(i, C.set(0xf6efdf).lerp(new T.Color(0xd9c8a4), 0.55 * noise(i * 3 + 1) ** 2));
  for (const o of [lana, rocio]) (o.frustumCulled = false), g.add(o);
  lana.castShadow = lana.receiveShadow = !lento;
  // suelo [x, z, ry]; i, d the hands; ry where the bearer looks; alza 0 on the ground - 1 held; exprime 0 over the arms - 1 hanging to be wrung;
  // mano how closed the hands are; th the swing; largo the length that hangs; moja and rocio from 0 to 1
  function poner({ suelo: [sx, sz, sr], i, d, ry = 0, alza = 0, exprime = 0, mano = 0, th = 0, largo = 0.42, moja = 0, perlas = 0, vida = 0, cae = 0 }) {
    const lx = cos(ry), lz = -sin(ry), fx = sin(ry), fz = cos(ry), cx = cos(sr), cz = -sin(sr), nx = sin(sr), nz = cos(sr);
    const mx = i ? (i.x + d.x) / 2 : 0, my = i ? (i.y + d.y) / 2 : 0, mz = i ? (i.z + d.z) / 2 : 0;
    for (let c = 0, k = 0; c < FILAS; c++) {
      const v = c / (FILAS - 1), w = ancho(v);
      // the middle rises first and the ends hang behind
      const s = suave(alza * 1.5 - 0.5 * min(1, abs(v - 0.42) * 2)), apr = mano * sin(PI * min(1, v * 0.86 + 0.07)), fi = mano * 6.2 * v + 0.05 * sin(vida * 3 + c) * exprime, ang = th * (0.55 + 0.45 * v), cuelga = v * largo * (1 + 0.1 * mano);
      for (let h = 0; h < COLS; h++, k++) {
        const b = noise(c * 31 + h * 7), b2 = noise(c * 13 + h * 41 + 5), u = clamp((h + 0.5 + 0.7 * (b - 0.5)) / COLS) * 2 - 1, vv = v + 0.025 * (b2 - 0.5);
        // on the ground
        let x = sx + cx * u * w + nx * (vv - 0.5) * LARGA, z = sz + cz * u * w + nz * (vv - 0.5) * LARGA, y = 0.035 + (0.045 + 0.03 * b) * (1 - 0.65 * abs(u) ** 3) + 0.012 * sin(c * 0.9 + h * 0.7);
        if (s > 0) {
          // over the forearms: it goes over them and falls before and behind
          const r = 0.085, l = (vv - 0.36) * LARGA * 0.9, a = l / r, vuelta = PI / 2, sobra = max(0, abs(l) - r * vuelta), g1 = abs(a) < vuelta ? r * sin(a) : r * (a < 0 ? -1 : 1);
          const ax = u * w * (0.8 - 0.35 * sobra), ay = my + 0.045 + (abs(a) < vuelta ? r * cos(a) : 0) - sobra * (0.94 + 0.06 * cos(u * 5 + 1)) - 0.09 * u * u + 0.012 * b, az = (l > 0 ? 1 : 0.45) * g1 + 0.02 + 0.03 * (b2 - 0.5) + 0.03 * sin(u * 7 + 1) * (sobra > 0 ? 1 : 0);
          let px = mx + lx * ax + fx * az, py = ay, pz = mz + lz * ax + fz * az;
          if (exprime > 0) {
            // wrung: the rows turn round each other between the hands and hang
            const an = 0.2 * (1 - 0.72 * apr) * (1 + 0.1 * sin(c * 1.3)), gr = (k % 2 ? 1 : -1) * (0.02 + 0.032 * apr + 0.014 * b), ex = u * an * cos(fi) - gr * sin(fi) + cuelga * sin(ang), ez = (u * an * sin(fi) + gr * cos(fi)) * 0.85 + 0.03;
            px += (mx + lx * ex + fx * ez - px) * exprime;
            py += (my + 0.05 - cuelga * cos(ang) - 0.03 * (1 - u * u) * (1 - mano) * v - py) * exprime;
            pz += (mz + lz * ex + fz * ez - pz) * exprime;
          }
          x += (px - x) * s;
          y += (py - y) * s + 0.1 * sin(PI * s);
          z += (pz - z) * s;
        }
        const t = (0.036 + 0.015 * b) * (1 - 0.16 * exprime * apr);
        P.set(x, y - 1.4 * cae * cae, z);
        lana.setMatrixAt(k, M.compose(P, Q.setFromEuler(E.set(b * 6, b2 * 6, b * 3)), S.set(t * 1.12, t, t * 1.12)));
        // the dew shines on top of the tufts
        if (k % 5 === 0) {
          const e = perlas * (0.0065 + 0.006 * b2) * (0.85 + 0.15 * sin(vida * 2 + k));
          P.y += t * 0.92;
          rocio.setMatrixAt(k / 5, M.compose(P, Q, S.setScalar(max(1e-5, e))));
        }
      }
    }
    lana.instanceMatrix.needsUpdate = rocio.instanceMatrix.needsUpdate = true;
    lana.material.color.setRGB(1, 0.985, 0.95).multiplyScalar(1 - 0.27 * moja);
    lana.material.roughness = 1 - 0.5 * moja;
    rocio.visible = perlas > 0.01;
  }
  return { g, lana, rocio, poner };
}

// The water that falls from the wrung wool, for any instant: `s` seconds since it began, `dura` seconds that it lasts
export const PASO = 0.016;
export function gotas(s, dura, alto, fondo = BORDE) {
  const out = [], cae = sqrt((2 * max(0.02, alto - fondo)) / 9.8), n = Math.floor(min(s, dura) / PASO);
  for (let k = max(0, Math.floor((s - cae) / PASO)); k <= n; k++) {
    const e = s - k * PASO, w = k * PASO;
    // it comes in gushes, with each turn of the hands
    if (e < 0 || e > cae || noise(k * 3) > 0.35 + 0.6 * abs(sin(w * 2.6)) * (1 - 0.6 * (w / dura))) continue;
    out.push([0.05 * (noise(k) - 0.5) * (1 + e * 2), alto - 4.9 * e * e, 0.05 * (noise(k + 50) - 0.5) * (1 + e * 2), 1 + e * 5]);
  }
  return out;
}
