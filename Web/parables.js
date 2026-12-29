// Verse-driven inserts. All times are sampled from the narration so that seeking
// forwards or backwards gives the same stage without a physics preroll.
import * as T from "three";
import { createVisions } from "./visions.js";
const { sin, cos, PI } = Math;
const ease = T.MathUtils.smoothstep;
const V = (...p) => new T.Vector3(...p);
const sphere = new T.SphereGeometry(1, 14, 9),
  cube = new T.BoxGeometry(),
  rock = new T.DodecahedronGeometry();
const materials = new Map();
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function mesh(parent, geo, color, x, y, z, w = 1, h = 1, d = 1) {
  if (!color.isMaterial && !materials.has(color))
    materials.set(
      color,
      new T.MeshStandardMaterial({ color, roughness: 0.68 }),
    );
  const m = new T.Mesh(geo, color.isMaterial ? color : materials.get(color));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
function lamp(parent, color, power, range, x, y, z) {
  const l = new T.PointLight(color, power, range);
  parent.add(l);
  l.position.set(x, y, z);
  return l;
}
function garden(scene) {
  const g = group(scene, 0, 0, -7),
    plant = group(g);
  const gravel = new T.InstancedMesh(rock, new T.MeshStandardMaterial(), 50);
  g.add(gravel);
  const stone = new T.Object3D();
  for (let i = 0; i < 50; i++) {
    const r = 0.29 + (0.88 * (i % 11)) / 10;
    stone.position.set(r * cos(i * 2.4), 0.02, 0.76 * r * sin(i * 2.4));
    stone.rotation.set(i * 0.2, i, 0);
    stone.scale.set(0.18, 0.078 + 0.045 * cos(i), 0.14);
    stone.updateMatrix();
    gravel.setMatrixAt(i, stone.matrix);
    gravel.setColorAt(i, new T.Color([0xaa7956, 0x745e48, 0xca9971][i % 3]));
  }
  const branches = [];
  function tendril(points, radius, color, delay, root = false) {
    const path = new T.CatmullRomCurve3(points.map((p) => V(...p)));
    const tube = mesh(
      plant,
      new T.TubeGeometry(path, 32, radius, 7),
      color,
      0,
      0,
      0,
    );
    branches.push({ tube, delay, root });
  }
  tendril(
    [
      [0, 0, 0],
      [0.06, 0.54, 0.04],
      [-0.14, 1.1, 0],
      [0, 1.78, 0.02],
    ],
    0.05,
    0x59612b,
    0,
  );
  const leaves = [];
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      y = 0.38 + i * 0.106,
      r = 1.09 - 0.052 * i;
    const end = [cos(a) * r, y + 0.27, sin(a) * r];
    tendril(
      [
        [y > 0.75 ? -0.1 : 0.02, y, 0],
        [end[0] * 0.55, y + 0.08, end[2] * 0.55],
        end,
      ],
      0.016,
      0x55752a,
      0.12 + i * 0.036,
    );
    for (let j = 0; j < 5; j++) {
      const u = 0.41 + j * 0.15;
      const leaf = mesh(
        plant,
        sphere,
        [0x649f32, 0x3d7c23, 0x95ba38][(i + j) % 3],
        end[0] * u,
        y + 0.23 * u,
        end[2] * u,
      );
      leaf.rotation.set(0.3, -a + (j % 2 ? -0.6 : 0.6), 0.58);
      leaves.push({ leaf, delay: 0.21 + i * 0.036 + j * 0.046 });
    }
    const roots = [[0, 0.02, 0]];
    for (let j = 1; j <= 10; j++) {
      const p = a + 0.14 * sin(j * 1.65);
      roots.push([
        cos(p) * j * 0.118,
        0.1 + 0.05 * sin(j * 2.2 + i),
        sin(p) * j * 0.09,
      ]);
    }
    tendril(roots, 0.027, 0x8b592d, 0.032 * i, true);
  }
  const sprouts = Array.from({ length: 9 }, (_, i) => {
    const stem = group(g, 0.81 * cos(i * 2.4), 0, 0.57 * sin(i * 2.4));
    mesh(stem, cube, 0x477522, 0, 0.21, 0, 0.018, 0.42, 0.018);
    for (const side of [-1, 1])
      mesh(
        stem,
        sphere,
        0x83bd31,
        side * 0.091,
        0.38,
        0,
        0.145,
        0.03,
        0.06,
      ).rotation.z = side * 0.66;
    stem.rotation.y = i;
    return stem;
  });
  const light = lamp(g, 0xffdc85, 8, 5, -1, 2.9, 1);
  return ({ focus, verse: v, progress: k, time: t }) => {
    g.visible = focus === "garden";
    if (!g.visible) return;
    const lift = v === 18 ? ease(k, 0.05, 0.63) : v > 18 ? 1 : 0;
    plant.position.set(0.7 * lift, 3.5 * lift, 0);
    plant.rotation.z = 0.027 * sin(t * 2) - 0.7 * lift;
    plant.visible = lift < 1;
    light.position.x = 2 * sin(t * 0.75);
    for (const { tube, delay, root } of branches) {
      const u = root ? v - 17 + k : v - 16 + k;
      tube.geometry.setDrawRange(
        0,
        42 * Math.floor(32 * ease(u, delay, delay + (root ? 0.56 : 0.32))),
      );
    }
    for (const { leaf, delay } of leaves) {
      const a = ease(v - 16 + k, delay, delay + 0.14);
      leaf.scale.set(0.204 * a, 0.024 * a, 0.083 * a);
      leaf.rotation.z = 0.44 + 0.12 * sin(t * 3 + delay * 27);
    }
    sprouts.forEach((o, i) =>
      o.scale.setScalar(ease(v - 19 + k, i * 0.043, 0.68 + i * 0.037)),
    );
  };
}

// A single pendulum drives both the passenger and the sling. Distances in metres.
export function liftPose(t) {
  const length = 4.5,
    angle = 0.107 * sin(Math.sqrt(9.81 / length) * t);
  return { x: -2.36 + length * sin(angle), y: 6.05 - length * cos(angle) };
}
function shaft(g) {
  const cage = group(g),
    lift = group(cage);
  lift.name = "MiningLift";
  for (let i = -2; i <= 2; i++)
    mesh(
      lift,
      cube,
      i % 2 ? 0x81512d : 0x976741,
      0,
      -0.061,
      0.19 * i,
      1.42,
      0.12,
      0.184,
    );
  const lines = [];
  for (const x of [-0.61, 0.61])
    for (const z of [-0.39, 0.39]) {
      const line = mesh(
        cage,
        new T.CylinderGeometry(0.019, 0.019, 4.5, 8),
        0xc69357,
        0,
        0,
        0,
      );
      lines.push({ line, x, z });
    }
  mesh(cage, cube, 0x603e2b, 0.84, 6.14, 0.07, 4.7, 0.22, 1.2);
  const arch = group(g);
  for (const side of [-1, 1]) {
    mesh(g, cube, 0x45383b, 3.56 * side, 3, 0, 1, 9, 14);
    for (let i = 0; i < 24; i++) {
      const stone = mesh(
        g,
        rock,
        i % 2 ? 0x504549 : 0x443839,
        side * (3.39 + 0.26 * sin(i)),
        (i % 4) * 2,
        -5 + 2.1 * Math.floor(i / 4),
        1.03,
        1.87,
        1.78,
      );
      stone.rotation.x = i;
    }
    for (const z of [-4.1, -1.6, 2.4]) {
      mesh(arch, cube, 0x775037, side * 2.18, 1.68, z, 0.21, 3.6, 0.23);
      mesh(
        arch,
        cube,
        0x936443,
        side * 1.84,
        2.87,
        z,
        0.18,
        1.22,
        0.18,
      ).rotation.z = side * 0.79;
      if (side > 0) mesh(arch, cube, 0x765137, 0, 3.36, z, 4.84, 0.28, 0.31);
    }
  }
  mesh(arch, cube, 0x372b29, 0, 3.95, 0, 7, 1, 13);
  mesh(g, cube, 0x201d24, 0, 3.2, -5.8, 7, 9, 1);
  const seam = group(g);
  for (let i = 0; i < 24; i++) {
    mesh(
      seam,
      rock,
      i % 5 ? 0xe5b33d : 0x185ae1,
      -0.51 + 0.038 * i,
      0.67 + 0.11 * sin(i * 0.45),
      0.36 + 0.07 * cos(i),
      0.04,
      0.046,
      0.032,
    );
  }
  const cache = group(g);
  for (let i = 0; i < 6; i++)
    mesh(
      cache,
      rock,
      i % 2 ? 0x316fff : 0xffca40,
      0.07 * sin(i),
      0,
      0.062 * cos(i),
      0.068,
      0.08,
      0.055,
    );

  const light = lamp(g, 0xffbf71, 9, 7, 1.4, 2.64, 1.2);
  const seep = group(g);
  for (let i = 0; i < 11; i++)
    mesh(
      seep,
      sphere,
      0x66b5cd,
      -0.54 + 0.04 * sin(i),
      0,
      0.23,
      0.016,
      0.066,
      0.016,
    );
  return (v, t, k, miner) => {
    seam.visible = v === 6 || v === 10;
    cache.visible = v === 11 && !!miner?.model;
    if (cache.visible) {
      const hands = ["handL", "handR"].map((n) =>
        miner.model.getObjectByName(n).getWorldPosition(V()),
      );
      cache.position.copy(g.worldToLocal(hands[0].lerp(hands[1], 0.5)));
    }
    const liftOn = v === 4;
    cage.visible = liftOn;
    arch.visible = !liftOn && v !== 9;
    light.color.setHex(v === 5 ? 0xff580a : 0xffbe78);
    light.intensity = (v === 3 ? 2.5 : v === 5 ? 18 : 10) + 0.53 * sin(t * 9);
    seep.visible = v === 11;
    seep.children.forEach((drop, i) => {
      drop.position.y = 3 - ((i / 11 + t * 0.71) % 1) ** 2 * 3;
      drop.visible = drop.position.y > 0.51 + 2.5 * ease(k, 0.34, 0.76);
    });
    if (!liftOn) return;
    const { x, y } = liftPose(t);
    lift.position.set(x + 3.2, y, 0.07);
    for (const r of lines) {
      r.line.position.set(
        (lift.position.x + 0.84) / 2 + r.x,
        (y + 6.05) / 2,
        0.07 + r.z,
      );
      r.line.rotation.z = Math.atan2(lift.position.x - 0.84, 6.05 - y);
    }
  };
}
// Job 10:10–11. Two separate images on the potter's turntable.
function formation(parent) {
  const bowl = group(parent, 0, 0.59, 0);
  const milk = new T.MeshStandardMaterial({ color: 0xfff5dc, roughness: 0.23 });
  const profile = [
    [0.001, 0],
    [0.24, 0],
    [0.42, 0.12],
    [0.49, 0.29],
    [0.49, 0.33],
    [0.45, 0.33],
    [0.43, 0.23],
    [0.24, 0.047],
    [0.001, 0.047],
  ];
  mesh(
    bowl,
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      48,
    ),
    0xa7522a,
    0,
    0,
    0,
  );
  mesh(
    bowl,
    new T.TorusGeometry(0.476, 0.021, 8, 42),
    0xe9ab62,
    0,
    0.32,
    0,
  ).rotation.x = PI / 2;
  const pool = mesh(bowl, sphere, milk, 0, 0, 0);
  const stream = mesh(
    bowl,
    new T.CylinderGeometry(0.046, 0.032, 1, 16),
    milk,
    0,
    0,
    0,
  );
  const curds = Array.from({ length: 42 }, (_, i) =>
    mesh(
      bowl,
      rock,
      0xffedc5,
      0.054 * Math.sqrt(i) * cos(i * 2.4),
      0,
      0.054 * Math.sqrt(i) * sin(i * 2.4),
    ),
  );
  const ripple = mesh(
    bowl,
    new T.TorusGeometry(1, 0.029, 6, 48),
    milk,
    0,
    0,
    0,
  );
  ripple.rotation.x = PI / 2;
  const anatomy = group(parent, 0, 0.59, 0),
    shell = group(anatomy),
    cords = group(anatomy);
  const skin = new T.MeshStandardMaterial({
    color: 0xcb8156,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  function link(par, a, b, r, color) {
    const d = b.clone().sub(a);
    const m = mesh(
      par,
      new T.CapsuleGeometry(r, d.length(), 6, 14),
      color,
      ...a.clone().lerp(b, 0.5).toArray(),
    );
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }
  const ivory = 0xffdeaa;
  mesh(anatomy, sphere, ivory, 0, 0.919, 0, 0.063, 0.078, 0.069);
  mesh(shell, sphere, skin, 0, 0.919, 0, 0.081, 0.101, 0.086);
  mesh(shell, sphere, skin, 0, 0.665, 0, 0.138, 0.188, 0.08);
  mesh(shell, sphere, skin, 0, 0.508, 0, 0.111, 0.114, 0.079);
  link(anatomy, V(0, 0.48, 0), V(0, 0.87, 0), 0.015, ivory);
  for (let i = 0; i < 6; i++)
    mesh(
      anatomy,
      new T.TorusGeometry(0.105 - 0.002 * i, 0.009, 6, 24),
      ivory,
      0,
      0.754 - i * 0.029,
      0,
      1,
      0.66,
      1,
    ).rotation.x = PI / 2;
  for (const s of [-1, 1]) {
    for (const chain of [
      [
        [0, 0.77],
        [0.13, 0.77],
        [0.193, 0.618],
        [0.237, 0.456],
      ],
      [
        [0, 0.49],
        [0.064, 0.476],
        [0.078, 0.26],
        [0.083, 0.047],
      ],
    ]) {
      for (let i = 1; i < chain.length; i++) {
        const [a, b] = chain
          .slice(i - 1, i + 1)
          .map(([x, y]) => V(x * s, y, 0));
        link(anatomy, a, b, 0.014, ivory);
        link(shell, a, b, chain[0][1] > 0.6 ? 0.033 : 0.048, skin);
        link(
          cords,
          a.clone().add(V(0, 0, 0.019)),
          b.clone().add(V(0.01 * s, 0, 0.018)),
          0.007,
          0xffb880,
        );
      }
    }
  }
  return (v, k, t) => {
    bowl.visible = v === 10;
    anatomy.visible = v === 11;
    if (v === 10) {
      const u = ease(k, 0, 0.58),
        y = 0.085 + 0.185 * u,
        thick = ease(k, 0.48, 0.92);
      pool.position.y = y;
      pool.scale.set(0.282 + 0.16 * u, 0.024 + 0.022 * thick, 0.282 + 0.16 * u);
      stream.position.y = (y + 1.73) / 2;
      stream.scale.set(1 - thick, 1.73 - y, 1 - thick);
      stream.visible = thick < 1;
      ripple.visible = thick < 0.72;
      ripple.position.y = y + 0.023;
      ripple.scale.setScalar(0.034 + ((t * 1.8) % 1) * 0.23);
      curds.forEach((c, i) => {
        c.position.y = y + 0.012 + 0.009 * sin(i + t);
        c.scale.setScalar(0.079 * ease(k, 0.46 + i * 0.006, 0.75 + i * 0.005));
      });
    }
    if (v === 11) {
      anatomy.rotation.y = -0.68 + 1.31 * k;
      skin.opacity = 1 - 0.84 * ease(k, 0.21, 0.51) + 0.84 * ease(k, 0.81, 1);
      cords.visible = k > 0.48;
    }
  };
}

function potter(scene) {
  const g = group(scene, 0, 0, -8),
    clay = 0xb56038;
  mesh(g, new T.CylinderGeometry(0.76, 0.9, 0.53, 42), 0x704331, 0, 0.25, 0);
  mesh(g, new T.CylinderGeometry(0.81, 0.81, 0.062, 48), 0xaa754a, 0, 0.54, 0);
  const form = formation(g);
  const body = group(g, 0, 0.57, 0);
  const profile = [
    [0.001, 0],
    [0.26, 0.01],
    [0.255, 0.06],
    [0.14, 0.19],
    [0.118, 0.39],
    [0.186, 0.59],
    [0.17, 0.65],
    [0.065, 0.695],
    [0.061, 0.745],
    [0.001, 0.75],
  ];
  mesh(
    body,
    new T.LatheGeometry(
      profile.map((p) => new T.Vector2(...p)),
      40,
    ),
    clay,
    0,
    0,
    0,
  );
  mesh(body, sphere, clay, 0, 0.838, 0, 0.106, 0.144, 0.106);
  mesh(body, sphere, clay, 0, 0.833, 0.099, 0.019, 0.034, 0.023);
  const hands = [];
  for (const s of [-1, 1]) {
    mesh(
      body,
      sphere,
      clay,
      0.16 * s,
      0.445,
      0,
      0.048,
      0.195,
      0.065,
    ).rotation.z = s * 0.13;
    const h = group(g);
    hands.push([s, h]);
    const skin = 0xcb8853;
    mesh(h, sphere, skin, 0, 0, 0, 0.082, 0.18, 0.17);
    // The cuff overlaps the wrist throughout the pinching motion.
    const arm = group(h);
    arm.rotation.z = -s * 0.24;
    const band = (offset, length, inner, outer, tint) => {
      const part = mesh(
        arm,
        new T.CylinderGeometry(outer, inner, length, 24),
        tint,
        s * offset,
        0,
        0,
      );
      part.rotation.z = (-s * PI) / 2;
    };
    band(0.26, 0.48, 0.098, 0.137, skin);
    band(1.66, 2.68, 0.176, 0.39, 0xffdda4);
    band(0.36, 0.04, 0.182, 0.185, 0xb77932);
    band(0.414, 0.012, 0.187, 0.188, 0xae6933);
    // Each fingertip follows the bend of its parent phalanx.
    h.userData.joints = [];
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4;
      let joint = group(
        h,
        thumb ? -s * 0.035 : 0,
        thumb ? -0.035 : 0.106,
        thumb ? 0.123 : 0.111 - 0.073 * i,
      );
      const len = thumb ? 0.092 : [0.09, 0.1, 0.094, 0.079][i];
      for (let j = 0; j < (thumb ? 2 : 3); j++) {
        const length = len * [1, 0.74, 0.62][j],
          radius = (thumb ? 0.043 : 0.033) * (1 - j * 0.11);
        mesh(
          joint,
          new T.CapsuleGeometry(radius, length, 5, 10),
          skin,
          0,
          length / 2,
          0,
        );
        h.userData.joints.push({ joint, i, j });
        joint = group(joint, 0, length, 0);
      }
    }
  }
  const dust = Array.from({ length: 70 }, () =>
    mesh(g, rock, clay, 0, 0, 0, 0.015, 0.013, 0.014),
  );
  lamp(g, 0xffcd88, 2, 3, -0.49, 1.77, 0.59);
  return ({ focus, verse: v, progress: k, vt }) => {
    g.visible = focus === "potter";
    if (!g.visible) return;
    form(v, k, vt);
    body.visible = v < 10;
    hands.forEach(([, h]) => (h.visible = v < 10));
    const rise = v === 8 ? ease(k, 0, 0.52) : 1;
    const smash = v === 8 ? ease(k, 0.62, 0.96) : 0;
    const fall = v === 8 ? 0.68 * smash : v === 9 ? 0.68 + 0.32 * ease(k, 0.25, 0.94) : 0;
    body.scale.set(
      0.98 + 0.27 * (1 - rise) + 0.34 * smash,
      (0.19 + 0.81 * rise) * (1 - 0.92 * fall),
      1 + 0.24 * smash,
    );
    body.rotation.y = 0.34 * sin(vt * 1.73);
    for (const [s, h] of hands) {
      h.position.set(
        s * (0.282 + 0.066 * (1 - rise) - 0.14 * smash + 0.29 * (v === 9 ? fall : 0) + 0.023 * cos(vt * 4)),
        0.682 + 0.39 * rise - 0.38 * fall + 0.053 * sin(vt * 3 + s),
        0.015,
      );
      const press = 0.5 + 0.5 * cos(vt * 4);
      h.rotation.z = s * (0.09 - 0.21 * fall);
      h.rotation.x = -0.32 + 0.21 * sin(vt * 2);
      for (const { joint, i, j } of h.userData.joints) {
        joint.rotation.z =
          s *
          (i === 4
            ? j
              ? 0.55
              : 1.39
            : 0.18 + 0.11 * j + 0.11 * press + 0.035 * i);
        joint.rotation.x = i === 4 ? 0.36 : (1.5 - i) * 0.05;
      }
    }
    dust.forEach((d, i) => {
      const u = Math.max(0, fall * 1.85 - i / 85);
      d.visible = u > 0;
      const r = (0.18 + 0.48 * Math.min(1, u)) * (0.75 + 0.25 * sin(i));
      d.position.set(
        r * cos(i * 13),
        0.583 + Math.max(0, 0.53 * (1 - u * u) - 0.44 * fall),
        r * sin(i * 13),
      );
    });
  };
}

// Job 26:10. Deep-water dispersion, a fixed waterline and a reflected sunset.
function sunset() {
  const scene = new T.Scene();
  const sky = new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { phase: { value: 0 } },
    vertexShader: `
 varying vec3 ray;
 void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
 varying vec3 ray;
 uniform float phase;
 void main(){
 vec3 d=normalize(ray-cameraPosition);
 vec3 sun=normalize(vec3(-.16,.051,-1.));
 float glow=distance(d,sun);
 vec3 c=mix(vec3(.91,.32,.089),vec3(.009,.018,.076),smoothstep(-.04,.37,d.y+.21*d.x));
 c+=vec3(1.,.52,.19)*exp(-glow*7.)+vec3(1.,.83,.52)*(1.-smoothstep(.036,.039,glow));
 if(d.y<0.){
 vec2 p=cameraPosition.xz-d.xz*cameraPosition.y/d.y;
 vec2 slope=vec2(0.);
 for(int i=0;i<5;i++){
 float j=float(i), k=.84*pow(2.24,j);
 vec2 axis=vec2(sin(j*2.4)*.65,1.);
 slope+=axis*cos(dot(p,axis)*k-phase*sqrt(9.81*k))*.065/(1.+j)*smoothstep(0.,k*.013,-d.y);
 }
 vec3 r=reflect(d,normalize(vec3(-slope.x,1.,-slope.y)));
 float streak=exp(-abs(r.x-sun.x)*39.-abs(r.y-sun.y)*9.);
 c=mix(vec3(.007,.034,.071),vec3(.22,.102,.095),exp(d.y*5.));
 c+=vec3(.095,.11,.17)*max(0.,r.y)+vec3(1.6,.61,.14)*streak;
 }
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(45, 42, 28), sky);
  dome.onBeforeRender = (_, s, c) =>
    (sky.uniforms.phase.value = scene.userData.t);
  scene.add(dome);
  return scene;
}

function quarry(scene) {
  const g = group(scene, -3.2, 0, -10),
    tool = group(g);
  // Local Y joins the two grips. Taper both ends of the forged head.
  mesh(
    tool,
    new T.CylinderGeometry(0.019, 0.025, 1.04, 14),
    0x905631,
    0,
    0.16,
    0,
  );
  for (const y of [-0.34, 0.54, 0.65])
    mesh(
      tool,
      new T.CylinderGeometry(0.032, 0.032, 0.049, 14),
      0x49332b,
      0,
      y,
      0,
    );
  mesh(tool, cube, 0x585961, 0, 0.613, 0, 0.09, 0.108, 0.146);
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const r = 0.054 - 0.0068 * i;
      const blade = mesh(
        tool,
        new T.CylinderGeometry(r - 0.0067, r, 0.052, 8),
        0x84919a,
        0,
        0.62 - 0.0025 * i * i,
        side * (0.06 + 0.045 * i),
      );
      blade.rotation.x = side * (PI / 2 + 0.11 * i);
    }
  const tip = group(tool, 0, 0.515, -0.35);
  const impact = V();
  const ingot = new T.MeshStandardMaterial({
    color: 0xffb226,
    emissive: 0xff6006,
    emissiveIntensity: 2,
  });
  const silver = new T.MeshStandardMaterial({
    color: 0xd5edf3,
    metalness: 0.48,
    roughness: 0.24,
    emissive: 0x526373,
  });
  const ore = group(g, -0.08, 0.18, 0);
  for (let i = 0; i < 11; i++) {
    const x = 0.54 * cos(2.4 * i),
      y = 0.26 + 0.19 * sin(i),
      z = 0.39 * sin(2.4 * i);
    mesh(ore, rock, 0x474452, x, y, z, 0.4, 0.32, 0.34).rotation.z = i;
    mesh(
      ore,
      rock,
      i % 4 ? silver : 0x3486be,
      x,
      y + 0.22,
      z + 0.16,
      0.15,
      0.12,
      0.17,
    );
  }
  const fire = group(g, -0.92, 0, 0.61);
  mesh(
    fire,
    new T.CylinderGeometry(0.38, 0.24, 0.61, 14),
    0x6b3523,
    0,
    0.31,
    0,
  );
  mesh(
    fire,
    new T.TorusGeometry(0.35, 0.049, 8, 30),
    0x30231a,
    0,
    0.63,
    0,
  ).rotation.x = PI / 2;
  mesh(fire, sphere, ingot, 0, 0.625, 0, 0.326, 0.037, 0.326);
  const flame = lamp(fire, 0xff7b16, 3, 3, 0, 0.9, 0);
  const back = group(g, 0, 0, -3.2);
  const crags = [];
  for (let i = 0; i < 17; i++) {
    const x = (i - 8) * 0.61,
      h = 2.6 + 1.4 * cos(x * 0.6) + 0.52 * sin(12 * i);
    const b = mesh(
      back,
      rock,
      i % 2 ? 0x564443 : 0x584c46,
      x,
      0.22,
      cos(i),
      1.2,
      h,
      1.14,
    );
    crags.push(b);
  }
  const tunnel = shaft(g);
  const sparks = Array.from({ length: 24 }, () =>
    mesh(g, rock, ingot, 0, 0, 0, 0.016, 0.024, 0.016),
  );
  return ({ focus, verse: v, figures, vt, time: t, progress: k }) => {
    g.visible = focus === "mine";
    if (!g.visible) return;
    const miner = figures.Servicio;
    tool.visible = [1, 2, 5, 9, 10].includes(v) && !!miner?.model;
    const a = ((miner?.rig?.actions.Quarry?.time || 0) % 1.8) / 1.8;
    if (tool.visible) {
      const hands = ["handL", "handR"].map((n) =>
        g.worldToLocal(
          miner.model.getObjectByName(n).localToWorld(V(0, 0.06, 0)),
        ),
      );
      const axis = hands[0].clone().sub(hands[1]).normalize();
      const across = V(-0.13, 0, 0.99);
      const x = across.clone().cross(axis).normalize();
      tool.position.copy(hands[0]).lerp(hands[1], 0.5);
      tool.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(x, axis, x.clone().cross(axis)),
      );
      g.worldToLocal(tip.getWorldPosition(impact));
    }
    tunnel(v, vt, k, miner);
    back.visible = v === 9 || v <= 2;
    fire.visible = v <= 2 || v === 5;
    ore.visible = ![4, 7, 8].includes(v);
    const split = v === 9 ? ease(k, 0.39, 0.95) : v === 10 || v === 11 ? 1 : 0;
    crags.forEach((b, i) => {
      b.position.x = (i - 8) * 0.61 + (i < 8 ? -1 : 1) * split * 1.75;
      b.rotation.z = (8 - i) * 0.04 + split * 0.52 * (i < 8 ? 1 : -1);
      b.position.y = 0.22 - split * (0.3 + 0.5 * sin(i) ** 2);
    });
    flame.intensity = 2.6 + sin(t * 11) + 1.2 * sin(t * 5);
    sparks.forEach((s, i) => {
      const smelt = (v === 1 && vt > 2.6) || v === 2;
      const u = smelt ? (t * 1.2 + i * 0.13) % 1 : ((a + 0.28) % 1) * 5;
      s.visible = u < 1 && tool.visible;
      s.position.set(
        (smelt ? -0.92 : impact.x) + u * 0.45 * cos(i * 41),
        (smelt ? 0.63 : impact.y) + (smelt ? u : 2.45 * u - 2.5 * u * u),
        (smelt ? 0.61 : impact.z) + u * 0.5 * sin(i),
      );
      s.scale.setScalar(Math.max(0.001, 0.034 * (1 - u)));
    });
  };
}

// Anchor small details in the skeleton's bind space so the skin carries them.
function mount(model, boneName, anchor) {
  let skin;
  model.traverse((o) => {
    if (!skin && o.isSkinnedMesh) skin = o;
  });
  const sk = skin.skeleton,
    b = sk.bones.find((o) => o.name === boneName);
  const transform = sk.boneInverses[sk.bones.indexOf(b)];
  const pivot = group(b);
  pivot.applyMatrix4(transform);
  return group(pivot, ...anchor);
}
function jaw(model) {
  const muzzle = mount(model, "head", [0, 0.925, 0.767]);
  const lower = group(muzzle);
  mesh(lower, sphere, 0xa86c31, 0, 0, 0.055, 0.076, 0.04, 0.126);
  mesh(lower, sphere, 0x551e21, 0, 0.025, 0.072, 0.07, 0.031, 0.113);
  const teeth = [-1, 1].map((side) =>
    mesh(
      muzzle,
      new T.ConeGeometry(0.014, 0.063, 10),
      0xfff0ce,
      side * 0.049,
      -0.025,
      0.113,
    ),
  );
  return (open, broken) => {
    muzzle.visible = open > 0.02 || broken;
    lower.rotation.x = 0.13 + 0.86 * open;
    teeth.forEach((o, i) => {
      o.rotation.z = PI + (i ? -1 : 1) * broken * 1.6;
      o.position.y = -0.022 - broken * broken * 0.86;
      o.position.x = (i ? 1 : -1) * (0.047 + 0.09 * broken);
      o.visible = broken < 0.95;
    });
  };
}
function sores(model) {
  const patches = [];
  for (const [tag, side] of [
    ["L", 1],
    ["R", -1],
  ]) {
    const leg = mount(model, "shin" + tag, [side * 0.108, 0.2, 0.047]);
    for (let i = 0; i < 9; i++) {
      const x = 0.022 * sin(i * 1.75 + side);
      const patch = group(
        leg,
        x,
        0.075 - i * 0.021,
        0.006 - 0.003 * i - 10 * x * x,
      );
      patch.rotation.y = x * 21;
      mesh(patch, sphere, 0x722e22, 0, 0, 0, 0.021, 0.015, 0.007);
      mesh(patch, rock, 0x4a3124, 0.004, 0.002, 0.004, 0.013, 0.01, 0.005);
      const segments =
        i % 2 === 1 && i > 5
          ? []
          : Array.from({ length: 8 }, () =>
              mesh(patch, sphere, 0xdbb884, 0, 0, 0, 0.0038, 0.0032, 0.0032),
            );
      patches.push({ patch, segments, hasWorms: segments.length > 0 });
    }
    const arm = mount(model, "forearm" + tag, [side * 0.315, 1.04, 0.012]);
    for (let i = 0; i < 5; i++) {
      const patch = group(
        arm,
        0.012 * cos(i * 2.1),
        0.06 - i * 0.028,
        0.016 + 0.008 * sin(i),
      );
      mesh(patch, sphere, 0x78291d, 0, 0, 0, 0.016, 0.012, 0.006);
      mesh(patch, rock, 0x4d2b20, 0.003, 0.001, 0.003, 0.009, 0.008, 0.004);
      const segments =
        i % 2
          ? []
          : Array.from({ length: 6 }, () =>
              mesh(patch, sphere, 0xdbb884, 0, 0, 0, 0.0032, 0.0028, 0.0028),
            );
      patches.push({ patch, segments, hasWorms: segments.length > 0 });
    }
  }
  return (showSores, showWorms, t) => {
    patches.forEach(({ patch, segments }, i) => {
      patch.visible = showSores;
      if (!showSores) return;
      patch.scale.setScalar(0.88 + 0.06 * sin(i + t * 3));
      segments.forEach((o, j) => {
        o.userData.worm = true;
        o.visible = showWorms;
        if (!showWorms) return;
        const a = t * 4 + j * 0.59 + i;
        o.position.set(
          (j - 3.5) * 0.0034 + 0.003 * cos(t + i),
          0.004 * sin(a),
          0.009 + 0.002 * cos(a),
        );
      });
    });
  };
}

function measure(space, glow) {
  const g = group(space);
  const gold = new T.MeshBasicMaterial({ color: 0xffdb82 });
  const tracks = [0, 1, 2].map((i) => {
    const ring = group(g);
    ring.rotation.set(
      0.18 + i * 0.4,
      0.23,
      i === 0 ? 0.31 : i === 1 ? 1.88 : -0.6,
    );
    const path = new T.CatmullRomCurve3(
      Array.from({ length: 121 }, (_, j) =>
        V(2.1 * sin((j * PI) / 60), 0, 2.1 * cos((j * PI) / 60)),
      ),
    );
    const arc = mesh(
      ring,
      new T.TubeGeometry(path, 120, 0.014, 6),
      gold,
      0,
      0,
      0,
    );
    const marks = Array.from({ length: 60 }, (_, j) => {
      const a = (j * PI) / 30;
      return mesh(
        ring,
        cube,
        gold,
        2.1 * sin(a),
        0,
        2.1 * cos(a),
        0.016,
        j % 5 ? 0.08 : 0.19,
        0.016,
      );
    });
    const tip = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    tip.scale.setScalar(0.63);
    ring.add(tip);
    return { arc, marks, tip, path };
  });
  return ({ chapter, verse, progress: k }) => {
    g.visible = chapter === 38 && verse === 5;
    if (!g.visible) return;
    tracks.forEach(({ arc, marks, tip, path }, i) => {
      const u = ease(k, i * 0.21, 0.49 + i * 0.24);
      arc.geometry.setDrawRange(0, 36 * Math.floor(120 * u));
      marks.forEach((m, j) => (m.visible = j / 60 < u));
      tip.position.copy(path.getPointAt(u));
    });
  };
}

// The two images share the same ravine. Light falls away as the camera
// travels from the springs to the threshold of the region of shadows.
function depths() {
  const sea = new T.Scene();
  sea.background = new T.Color(0x07354a);
  sea.fog = new T.FogExp2(0x075773, 0.084);
  const sky = new T.HemisphereLight(0x8eeaff, 0x192239, 1.8);
  sea.add(sky);
  const floor = new T.PlaneGeometry(42, 54, 88, 112);
  floor.rotateX(-PI / 2);
  const p = floor.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    p.setY(
      i,
      0.15 * sin(x * 1.6 + z * 0.6) + 0.08 * cos(z * 2.75 + x) + 0.023 * x * x,
    );
  }
  floor.computeVertexNormals();
  mesh(sea, floor, 0x467883, 0, 0, 0);
  const ripples = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, strength: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 point;
   void main(){point=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 point;
   uniform float clock,strength;
   void main(){
    vec2 p=point*2.5;
    p+=.44*sin(p.yx+clock*.75);
    float band=sin(p.x+clock)+sin(p.y-clock*.8)+.41*cos(p.x+p.y+.81*clock);
    float intensity=exp(-7.*abs(band)) * exp(-.029*dot(point,point));
    gl_FragColor=vec4(.24,.8,1.,strength*intensity*.38);
   }`,
  });
  mesh(sea, floor, ripples, 0, 0.016, 0);
  const surface = new T.PlaneGeometry(54, 52, 94, 86);
  surface.rotateX(PI / 2);
  const roof = mesh(
    sea,
    surface,
    new T.MeshPhongMaterial({
      color: 0x48c9dc,
      emissive: 0x195574,
      shininess: 42,
    }),
    0,
    9,
    0,
  );
  const key = new T.DirectionalLight(0xaeffff, 2.5);
  key.position.set(-4, -2, -1);
  sea.add(key);
  const light = lamp(sea, 0x6dfffb, 38, 10, -0.8, 3.1, -2.1);
  const vents = [];
  for (const [x, z, h] of [
    [-1, -2, 0.84],
    [1.16, -3.3, 0.54],
    [-1.7, -3.5, 0.45],
  ]) {
    const vent = group(sea, x, 0, z);
    mesh(vent, new T.CylinderGeometry(0.26, 0.58, h, 9), 0x183a41, 0, h / 2, 0);
    mesh(
      vent,
      new T.TorusGeometry(0.21, 0.07, 7, 16),
      0x8bb89d,
      0,
      h,
      0,
    ).rotation.x = PI / 2;
    mesh(
      vent,
      new T.CircleGeometry(0.2, 18),
      new T.MeshBasicMaterial({ color: 0x092633 }),
      0,
      h + 0.008,
      0,
    ).rotation.x = -PI / 2;
    vents.push([x, z, h]);
  }
  const bubbles = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshPhongMaterial({
      color: 0xa3ffff,
      emissive: 0x1b5766,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
    216,
  );
  bubbles.frustumCulled = false;
  sea.add(bubbles);
  const dummy = new T.Object3D();
  const rays = [];
  for (let i = 0; i < 13; i++) {
    const ray = mesh(
      sea,
      new T.CylinderGeometry(
        0.18 + 0.11 * sin(i),
        0.68 + 0.26 * sin(i),
        11,
        12,
        1,
        true,
      ),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
        blending: T.AdditiveBlending,
        color: 0x8ceaff,
      }),
      7 * sin(i * 4.3),
      5,
      2 - i * 0.86,
    );
    ray.rotation.z = 0.31;
    rays.push(ray);
  }
  const gates = group(sea, 0, 0, -13);
  const doors = [];
  for (const side of [-1, 1]) {
    for (let j = 0; j < 28; j++) {
      const stone = mesh(
        sea,
        rock,
        j % 2 ? 0x223442 : 0x172c3a,
        side * (5.6 + sin(j * 4)),
        0.5,
        -17 + j * 0.82,
        1.75 + 0.54 * cos(j),
        1.21 + (j % 5),
        1.45,
      );
      stone.rotation.y = j;
    }
    for (let i = 0; i < 8; i++)
      mesh(
        gates,
        cube,
        i % 2 ? 0x303244 : 0x40445a,
        side * 2.58,
        0.42 + i * 0.86,
        0,
        1.06,
        0.84,
        1.5,
      );
    const hinge = group(gates, side * 2.04, 0, 0.15);
    doors.push([hinge, side]);
    mesh(hinge, cube, 0x191927, -side * 1.02, 3.18, 0, 2.03, 6.36, 0.37);
    for (let i = 0; i < 5; i++)
      mesh(
        hinge,
        cube,
        0x514b52,
        -side * (0.15 + i * 0.421),
        3.15,
        0.19,
        0.056,
        6.29,
        0.085,
      );
    for (let i = 0; i < 3; i++)
      mesh(
        hinge,
        cube,
        0x716050,
        -side * 1.02,
        1 + 2.1 * i,
        0.25,
        2.03,
        0.146,
        0.12,
      );
    mesh(
      hinge,
      new T.TorusGeometry(0.21, 0.043, 8, 24),
      0xb48b53,
      -side * 1.55,
      2.71,
      0.34,
    );
  }
  mesh(gates, cube, 0x373844, 0, 6.76, 0, 6.68, 0.78, 1.58);
  mesh(
    gates,
    cube,
    new T.MeshBasicMaterial({ color: 0x010107 }),
    0,
    3.45,
    -3,
    12,
    9,
    0.15,
  );
  const threshold = lamp(gates, 0x998bfb, 36, 9, 0, 3.2, 2.7);
  const dark = new T.Color(0x070918);
  const blue = new T.Color(0x065370);
  function update({ verse: v, progress: k, vt, time: t }) {
    const shadow =
      v === 17 ? 0.63 + 0.37 * ease(k, 0, 0.72) : 0.63 * ease(k, 0.64, 1);
    ripples.uniforms.clock.value = t;
    ripples.uniforms.strength.value = 1 - shadow;
    sea.background.copy(blue).lerp(dark, shadow);
    sea.fog.color.copy(sea.background);
    sky.intensity = 1.85 - 1.51 * shadow;
    light.intensity = (39 + 4 * sin(t * 2.13)) * (1 - shadow);
    threshold.intensity = 33 + 8 * sin(t * 1.72);
    roof.visible = v === 16;
    if (roof.visible) {
      const a = surface.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i),
          z = a.getZ(i);
        a.setY(
          i,
          0.24 * sin(1.26 * x + 0.8 * z - 3.83 * t) +
            0.105 * sin(2.4 * z - 4.85 * t) +
            0.047 * sin(4 * x - z - 6.36 * t),
        );
      }
      a.needsUpdate = true;
      surface.computeVertexNormals();
    }
    rays.forEach((o, i) => {
      o.material.opacity = (1 - shadow) * (0.036 + 0.014 * sin(i + t));
      o.rotation.z = 0.28 + 0.064 * sin(i + t * 0.72);
    });
    for (let i = 0; i < bubbles.count; i++) {
      const [x, z, h] = vents[i % 3];
      const u = (t * (0.21 + 0.034 * sin(i)) + i * 0.619) % 1;
      const drift = 0.09 + u * 0.34;
      dummy.position.set(
        x + drift * sin(i + u * 13) + 0.57 * u * u,
        h + 0.06 + u * 7.86,
        z + drift * cos(i * 5 + u * 11),
      );
      const r = (0.014 + 0.013 * (1 + sin(41 * i))) * (1 + 0.46 * u);
      dummy.scale.set(r, r * 0.86, r);
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    for (const [door, side] of doors)
      door.rotation.y = -side * (v === 17 ? 0.93 * ease(vt, 1.4, 5.2) : 0);
  }
  return { sea, update };
}

function ocean(glow) {
  const sea = new T.Scene();
  sea.background = new T.Color(0x637d91);
  sea.fog = new T.FogExp2(0x69889c, 0.044);
  sea.add(new T.HemisphereLight(0xc3ebff, 0x3e4156, 1.62));
  const key = new T.DirectionalLight(0xffddad, 2.8);
  key.position.set(-4, 6, -5);
  sea.add(key);
  const surf = new T.PlaneGeometry(48, 44, 128, 112);
  surf.rotateX(-PI / 2);
  const pos = surf.attributes.position;
  const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  surf.setAttribute("color", colors);
  const water = mesh(
    sea,
    surf,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.26 }),
    0,
    0,
    0,
  );
  const gates = [];
  for (const side of [-1, 1]) {
    for (let j = 0; j < 12; j++) {
      const x = side * (4.7 + Math.abs(sin(j)) * 1.32),
        z = -16 + 1.8 * j;
      const b = mesh(
        sea,
        rock,
        0x34414b,
        x,
        -0.45,
        z,
        1.77,
        2.6 + 1.42 * cos(j),
        1.93,
      );
      b.rotation.y = j * 0.93;
    }
    const panel = group(sea, side * 3.57, 0, -1);
    for (let j = 0; j < 8; j++)
      mesh(
        panel,
        cube,
        j % 2 ? 0x724732 : 0x633c2a,
        -side * (j + 0.5) * 0.45,
        1.78,
        0,
        0.437,
        4.74,
        0.24,
      );
    for (const y of [0.63, 2.82, 3.82])
      mesh(panel, cube, 0xb3824b, -side * 1.8, y, 0.15, 3.66, 0.18, 0.1);
    mesh(panel, cube, 0xcd9650, 0, 1.98, 0, 0.31, 5.47, 0.4);
    gates.push(panel);
  }
  const bolt = mesh(sea, cube, 0xc28b4d, 0, 1.65, -0.68, 2.7, 0.22, 0.23);
  const clouds = Array.from({ length: 26 }, (_, i) => {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        depthWrite: false,
        transparent: true,
        color: 0x131e30,
      }),
    );
    o.scale.set(16, 6.4, 1);
    sea.add(o);
    return o;
  });
  const foam = new T.InstancedMesh(
    sphere,
    new T.MeshBasicMaterial({ color: 0xd6f5ff }),
    98,
  );
  foam.frustumCulled = false;
  sea.add(foam);
  const temp = new T.Object3D();
  function update({ verse: v, progress: k, time: t }) {
    const close = v < 10 ? 0 : v > 10 ? 1 : ease(k, 0.13, 0.83);
    const eruption = v === 8 ? sin(PI * k) : 0;
    const dark = v === 8 ? 0 : v === 9 ? ease(k, 0, 0.85) : 1;
    key.intensity = 3.4 - 2.3 * dark;
    sea.background.setRGB(
      0.31 - 0.26 * dark,
      0.51 - 0.42 * dark,
      0.68 - 0.51 * dark,
    );
    sea.fog.color.copy(sea.background);
    clouds.forEach((o, i) => {
      o.position.set(
        10 * sin(i + t * 0.17),
        5 + cos(i * 2.2) - dark * 1.9,
        -10 + 0.38 * i,
      );
      o.material.opacity = 0.25 + 0.6 * dark;
    });
    gates.forEach((g, i) => {
      g.rotation.y = (i ? 1 : -1) * (1 - close) * 1.55;
      g.position.y = v === 8 ? -5 * (1 - ease(k, 0.38, 1)) : 0;
    });
    bolt.visible = close > 0.7;
    bolt.position.x = 2 * (1 - ease(close, 0.7, 1));
    const crest =
      v === 11 ? -1.12 - 2.2 * (1 - k) ** 2 : -6 + 5.2 * ease(k, 0, 1);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i);
      const wave =
        sin(z * 2.7 - t * 3.8 + 0.43 * sin(x * 2)) +
        0.52 * sin(x * 2.1 + z * 1.4 - t * 2.7);
      const ridge = Math.exp(-((z - crest) ** 2) * 1.23);
      const surge =
        eruption * 3.32 * Math.exp(-0.34 * x * x - 0.51 * (z + 2) ** 2);
      const height = 0.23 * wave + surge + ridge * (1.46 + 0.3 * wave);
      const spill = close * ease(z, -1.33, -0.63);
      const y = height * (1 - 0.87 * spill) - 0.22 * spill;
      pos.setY(i, y);
      const f = ease(y, 0.72, 1.31);
      colors.setXYZ(
        i,
        0.007 + 0.66 * f,
        0.12 + 0.05 * wave + 0.64 * f,
        0.18 + 0.07 * wave + 0.63 * f,
      );
    }
    pos.needsUpdate = colors.needsUpdate = true;
    surf.computeVertexNormals();
    water.frustumCulled = false;
    for (let i = 0; i < foam.count; i++) {
      const u = (i * 0.37 + t * 1.27) % 1;
      const splash = v === 11 ? ease(k, 0.34, 0.72) : 0;
      temp.position.set(
        3.6 * sin(i * 43),
        0.98 +
          u * (1 - u) * (3.6 + 6 * eruption + 14 * splash) +
          0.28 * sin(i + t),
        crest + 0.35 * cos(i),
      );
      temp.scale.setScalar(0.014 + 0.039 * (1 - u));
      temp.updateMatrix();
      foam.setMatrixAt(i, temp.matrix);
    }
    foam.instanceMatrix.needsUpdate = true;
  }
  return { sea, update };
}

export function createParables(scene, space, glow) {
  const shape = potter(scene),
    horizon = sunset(),
    grow = garden(scene),
    dig = quarry(scene),
    tape = measure(space, glow),
    waves = ocean(glow),
    visions = createVisions(scene, glow);
  const gifts = group(scene, 4.15, 0.62, -12.58);
  const coin = mesh(
    gifts,
    new T.CylinderGeometry(0.065, 0.065, 0.014, 36),
    0xdde6ec,
    -0.105,
    0,
    0,
  );
  mesh(
    coin,
    new T.TorusGeometry(0.05, 0.0034, 6, 32),
    0x969da6,
    0,
    0.008,
    0,
  ).rotation.x = PI / 2;
  for (let i = 0; i < 8; i++)
    mesh(
      coin,
      rock,
      0x8f959b,
      0.033 * cos(i * 0.785),
      0.008,
      0.033 * sin(i * 0.785),
      0.004,
      0.002,
      0.004,
    );
  const ring = mesh(
    gifts,
    new T.TorusGeometry(0.058, 0.014, 10, 36),
    0xffbd37,
    0.115,
    0,
    0,
  );
  lamp(gifts, 0xffddb3, 0.41, 1, 0.2, 0.36, 0.19);
  const abyss = depths();
  const lights = group(space, 0, 0, 0);
  for (let i = 0; i < 27; i++) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    s.position.set(2.84 * cos(i * 2.4), 2, -0.5 + sin(i));
    lights.add(s);
  }
  // Silhouettes of the heavenly choir orbit the upper limb of the globe.
  const choir = group(space);
  const ivory = new T.MeshBasicMaterial({ color: 0xffedc3 });
  const singers = Array.from({ length: 7 }, (_, i) => {
    const figure = group(choir);
    mesh(figure, sphere, ivory, 0, 0.13, 0, 0.038, 0.041, 0.038);
    mesh(figure, new T.ConeGeometry(0.077, 0.224, 10), ivory, 0, -0.012, 0);
    const wings = [-1, 1].map((side) => {
      const wing = group(figure, side * 0.022, 0.055, 0);
      for (let j = 0; j < 4; j++)
        mesh(
          wing,
          sphere,
          ivory,
          side * (0.098 - 0.013 * j),
          0.072 - 0.038 * j,
          0,
          0.022,
          0.151 - 0.014 * j,
          0.012,
        ).rotation.z = -side * (0.86 + j * 0.14);
      return wing;
    });
    return { figure, wings };
  });
  let scars;
  function update(frame, lions, body) {
    const { chapter: n, verse: v, progress: k, vt, time: t, focus } = frame;
    lights.visible = n === 38 && v === 7;
    choir.visible = lights.visible && k > 0.28;
    if (choir.visible)
      singers.forEach(({ figure, wings }, i) => {
        const a = (i - 3) * 0.385;
        figure.position.set(
          2.55 * sin(a),
          2.47 * cos(a) + 0.055 * sin(vt * 3 + i),
          0.35,
        );
        figure.scale.setScalar(ease(k, 0.28, 0.62) * 0.85);
        wings.forEach(
          (wing, j) =>
            (wing.rotation.z = (j ? 1 : -1) * 0.38 * sin(4 * vt + i * 0.6)),
        );
      });
    if (lights.visible)
      lights.children.forEach((spark, i) => {
        const pulse = 0.55 + 0.45 * sin(3 * vt - 0.6 * i);
        spark.scale.setScalar(0.33 + 0.95 * pulse);
        spark.material.opacity = ease(k, 0, 0.19) * (0.55 + 0.45 * pulse);
        spark.position.y =
          1.62 + 0.62 * cos(i * 0.76) + 0.34 * k + 0.18 * pulse;
      });
    if (focus === "depths") abyss.update(frame);
    horizon.userData.t = t;
    shape(frame);
    grow(frame);
    dig(frame);
    tape(frame);
    visions(frame);
    if (focus === "tide") waves.update(frame);
    gifts.visible = n === 42 && v === 11 && vt > 8.82;
    if (gifts.visible) {
      const u = 1 - ease(vt, 9, 10.5);
      const host = frame.figures.M1?.model;
      const origin = host
        ? gifts.worldToLocal(
            host.getObjectByName("handL").getWorldPosition(V()),
          )
        : V(-0.42, 0.19, -0.6);
      coin.position.set(-0.105, 0, 0).lerp(origin, u);
      ring.position.set(0.115, 0.045, 0).lerp(origin, ease(u, 0, 0.82));
      coin.rotation.z = u * 4;

      ring.rotation.x = -0.78 + 0.42 * sin(3 * vt) * u;
    }
    const hasSoresBody =
      !!body?.getObjectByName("shinL") &&
      body.visible &&
      frame.job.visible &&
      ((n === 2 && v >= 7) || (n >= 3 && n <= 41) || (n === 42 && v < 10));
    if (hasSoresBody) scars ??= sores(body);
    // Keep the worms persistent after they appear in Job 7:5 until Job's restoration in 42:10
    const keepWorms =
      hasSoresBody && ((n === 7 && v >= 5) || (n > 7 && n <= 41) || (n === 42 && v < 10));
    scars?.(hasSoresBody, keepWorms, t);
    if (focus === "lion")
      lions.forEach((f, i) => {
        if (!f.loaded) return;
        f.animateJaw ??= jaw(f.model);
        const growl = i
          ? ease(vt, 1.35, 1.87) * (1 - ease(vt, 2.34, 3))
          : ease(vt, 0, 0.5) * (1 - ease(vt, 1.22, 1.68)) +
            0.94 * ease(vt, 2.82, 3.25);
        f.animateJaw(
          n === 4 && v === 10 && i < 2 ? growl * (0.9 + 0.1 * sin(t * 24)) : 0,
          n === 4 && v === 10 && !i ? ease(k, 0.73, 0.97) : 0,
        );
      });
  }
  return { sea: waves.sea, abyss: abyss.sea, horizon, update };
}
