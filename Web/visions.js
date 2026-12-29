// Verse-driven narrative inserts for Bildad, Zophar, Eliphaz, Job, Elihu and the Whirlwind.
// Purely deterministic functions of (chapter, verse, progress, vt, time) so seeking forwards
// or backwards always reconstructs the exact stage without any physics preroll.
import * as T from "three";

const { sin, cos, PI, max, min, abs } = Math;
const ease = T.MathUtils.smoothstep;
const mix = T.MathUtils.lerp;
const V = (...p) => new T.Vector3(...p);

const sphere = new T.SphereGeometry(1, 14, 10),
  cube = new T.BoxGeometry(1, 1, 1),
  rock = new T.DodecahedronGeometry(1),
  cone = new T.ConeGeometry(1, 1, 10),
  cyl = new T.CylinderGeometry(1, 1, 1, 14),
  torus = new T.TorusGeometry(1, 0.08, 8, 32);

const matCache = new Map();
function getMat(color, rough = 0.68, metal = 0, emissive = 0, opacity = 1) {
  if (color && color.isMaterial) return color;
  const key = `${color}_${rough}_${metal}_${emissive}_${opacity}`;
  if (!matCache.has(key)) {
    const m = new T.MeshStandardMaterial({
      color,
      roughness: rough,
      metalness: metal,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    });
    if (emissive) {
      m.emissive.setHex(emissive);
      m.emissiveIntensity = 1.4;
    }
    matCache.set(key, m);
  }
  return matCache.get(key);
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function mesh(parent, geo, color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) {
  const m = new T.Mesh(geo, getMat(color));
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

// ============================================================================
// 1. Job 8:14-15 — Bildad: Cobweb & Fragile House that collapses when leaned on
// ============================================================================
function cobwebHouse(scene) {
  const g = group(scene, 0, 0, -7.2);
  const silkMat = new T.MeshBasicMaterial({
    color: 0xeef3ff,
    transparent: true,
    opacity: 0.78,
  });
  const brokenSilk = new T.MeshBasicMaterial({
    color: 0xdce4f5,
    transparent: true,
    opacity: 0.5,
  });

  // Radial spiderweb (8:14)
  const web = group(g, 0, 1.35, 0.35);
  const spokes = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    const s = mesh(web, cyl, silkMat, 0.62 * cos(a), 0.62 * sin(a), 0, 0.006, 1.25, 0.006);
    s.rotation.z = a - PI / 2;
    spokes.push({ s, a });
  }
  const rings = [];
  for (let r = 1; r <= 6; r++) {
    const rad = r * 0.19;
    const ring = mesh(web, new T.TorusGeometry(rad, 0.0045, 5, 24), brokenSilk, 0, 0, 0);
    rings.push({ ring, rad });
  }
  // Fragile mudbrick/timber house behind the web (8:15)
  const house = group(g, 0, 0, -0.4);
  const pillars = [];
  for (const sx of [-0.95, 0.95]) {
    for (const sz of [-0.55, 0.55]) {
      const p = mesh(house, cube, 0x9c7450, sx, 0.9, sz, 0.18, 1.8, 0.18);
      pillars.push({ p, sx, sz });
    }
  }
  const walls = [
    mesh(house, cube, 0xb88b63, -0.95, 0.9, 0, 0.12, 1.72, 1.1),
    mesh(house, cube, 0xb88b63, 0.95, 0.9, 0, 0.12, 1.72, 1.1),
    mesh(house, cube, 0xa87c56, 0, 0.9, -0.55, 1.9, 1.72, 0.12),
  ];
  const roof = mesh(house, cube, 0x785032, 0, 1.86, 0, 2.25, 0.16, 1.45);
  const light = lamp(g, 0xffd79b, 6, 6, 0.6, 2.4, 1.4);

  return ({ focus, verse: v, progress: k, time: t }) => {
    g.visible = focus === "cobweb_house";
    if (!g.visible) return;
    const snap = v === 14 ? ease(k, 0.58, 0.96) : 1;
    const collapse = v === 15 ? ease(k, 0.24, 0.88) : 0;
    light.intensity = 6 - 3 * collapse;

    spokes.forEach(({ s, a }, i) => {
      const fray = snap * (0.35 + 0.25 * sin(i * 3));
      s.position.set(
        (0.62 + fray * 0.45) * cos(a),
        (0.62 + fray * 0.2) * sin(a) - fray * 0.42 - collapse * 0.55,
        fray * 0.18 * sin(i),
      );
      s.rotation.z = a - PI / 2 + fray * 0.8 * (i % 2 ? 1 : -1) + 0.04 * sin(t * 3 + i);
      s.scale.y = 1.25 * (1 - 0.38 * snap);
    });
    rings.forEach(({ ring }, i) => {
      const tear = ease(snap, i * 0.08, 0.55 + i * 0.07);
      ring.scale.set(1 + tear * 0.3, 1 - tear * 0.55, 1);
      ring.position.y = -tear * 0.48 - collapse * 0.5;
      ring.rotation.x = tear * 0.7;
    });
    house.visible = v === 15 || k > 0.45;
    const lean = v === 15 ? 0.14 * ease(k, 0.02, 0.32) * (1 - collapse) : 0;
    house.rotation.z = -lean;
    pillars.forEach(({ p, sx, sz }, i) => {
      p.position.set(
        sx + collapse * sx * (0.65 + 0.2 * (i % 2)),
        0.9 * (1 - 0.82 * collapse),
        sz + collapse * 0.35 * (i < 2 ? -1 : 1),
      );
      p.rotation.z = collapse * sx * 1.38;
      p.rotation.x = collapse * sz * 0.7;
    });
    walls.forEach((w, i) => {
      w.position.y = 0.9 * (1 - 0.86 * collapse);
      w.rotation.z = collapse * (i === 0 ? -1.45 : i === 1 ? 1.45 : 0.2);
      w.rotation.x = collapse * (i === 2 ? -1.35 : 0.15);
    });
    roof.position.y = 1.86 - 1.66 * collapse * collapse;
    roof.rotation.set(collapse * 0.28, collapse * 0.18, -lean - collapse * 0.34);
  };
}

// ============================================================================
// 3. Job 13:25-28 — Job's argument & Moth-Eaten Garment:
//    Driven Leaf/Dry Straw (13:25), Stocks on feet (13:27), Moth-eaten robe (13:28)
// ============================================================================
function mothGarment(scene) {
  const g = group(scene, 0, 0, -7.2);
  // Driven leaf & dry straw (13:25-26)
  const leaves = Array.from({ length: 16 }, (_, i) =>
    mesh(g, sphere, i % 2 ? 0xc28e3e : 0x9c6628, 0, 0, 0, 0.09, 0.015, 0.048),
  );
  // Wooden stocks / cepo around ankles & marked footprints (13:27)
  const stocks = group(g, 0, 0, 0.2);
  const lowerBeam = mesh(stocks, cube, 0x613e24, 0, 0.16, 0, 1.35, 0.22, 0.26);
  const upperBeam = mesh(stocks, cube, 0x734b2c, 0, 0.38, 0, 1.35, 0.22, 0.26);
  for (const sx of [-0.32, 0.32]) {
    mesh(stocks, cyl, 0x26180f, sx, 0.27, 0, 0.09, 0.12, 0.28).rotation.x = PI / 2;
    mesh(stocks, cyl, getMat(0x4b5059, 0.4, 0.8), sx * 1.75, 0.28, 0, 0.03, 0.52, 0.03);
  }
  const prints = Array.from({ length: 7 }, (_, i) => {
    const ring = mesh(stocks, new T.TorusGeometry(0.14, 0.012, 6, 20), getMat(0xe0a958, 0.5, 0, 0x8f5f1a), (i - 3) * 0.42, 0.02, 0.55 + (i % 2) * 0.22);
    ring.rotation.x = PI / 2;
    return ring;
  });

  // Hanging woven robe on wooden crossbeam eaten by moths (13:28)
  const stand = group(g, 0, 0, -0.2);
  mesh(stand, cyl, 0x5e3c23, 0, 1.05, -0.18, 0.04, 2.1, 0.04);
  mesh(stand, cyl, 0x754c2e, 0, 1.98, 0, 0.038, 1.45, 0.038).rotation.z = PI / 2;

  // Cloth grid of patches that dissolve/fray as moths eat holes through it
  const patches = [];
  const cols = 11,
    rows = 14;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * 0.105;
      const y = 1.88 - r * 0.105;
      const isSleeve = r < 4 && (c < 2 || c > cols - 3);
      if (r >= 4 && (c === 0 || c === cols - 1)) continue;
      const hue = (r + c) % 5 === 0 ? 0x9e5631 : 0x874526;
      const p = mesh(stand, cube, hue, x, y, 0.02 * sin(c + r), 0.108, 0.108, 0.022);
      const eatOrder = ((c * 7 + r * 13) % 19) / 19;
      patches.push({ p, x, y, eatOrder, isSleeve });
    }
  }
  // Fluttering moths circling and feeding on the cloth
  const moths = Array.from({ length: 18 }, () => {
    const m = group(stand);
    mesh(m, sphere, 0xd8c8a8, 0, 0, 0, 0.012, 0.032, 0.012);
    const wl = mesh(m, sphere, 0xefe3c8, -0.024, 0, 0, 0.028, 0.022, 0.004);
    const wr = mesh(m, sphere, 0xefe3c8, 0.024, 0, 0, 0.028, 0.022, 0.004);
    return { m, wl, wr };
  });
  const crumbs = Array.from({ length: 32 }, () =>
    mesh(stand, rock, 0x6e3a20, 0, 0, 0, 0.012, 0.012, 0.012),
  );
  lamp(g, 0xffd18c, 7, 6, 0.8, 2.3, 1.5);

  return ({ focus, verse: v, progress: k, time: t }) => {
    g.visible = focus === "moth_garment";
    if (!g.visible) return;
    const windStage = v === 25 || v === 26;
    const stockStage = v === 27;
    const mothStage = v === 28;

    leaves.forEach((lf, i) => {
      lf.visible = windStage;
      if (!windStage) return;
      const u = (t * 0.55 + i * 0.17) % 1;
      lf.position.set(
        -2.4 + u * 4.8,
        0.35 + 1.25 * sin(u * PI) + 0.25 * sin(t * 3 + i),
        0.6 * cos(i * 2.1 + t * 2),
      );
      lf.rotation.set(t * 4 + i, t * 2.5, i);
    });

    stocks.visible = stockStage;
    if (stockStage) {
      const clamp = ease(k, 0.08, 0.46);
      upperBeam.position.y = 0.68 - 0.3 * clamp;
      lowerBeam.position.y = 0.16;
      prints.forEach((pr, i) => {
        pr.visible = k > 0.3 + i * 0.08;
        pr.scale.setScalar(0.85 + 0.15 * sin(t * 3 + i));
      });
    }

    stand.visible = mothStage;
    if (mothStage) {
      const eaten = ease(k, 0.06, 0.92);
      patches.forEach(({ p, x, y, eatOrder }) => {
        const dmg = ease(eaten, eatOrder * 0.68, eatOrder * 0.68 + 0.28);
        p.visible = dmg < 0.96;
        p.scale.set(0.108 * (1 - 0.75 * dmg), 0.108 * (1 - 0.75 * dmg), 0.022);
        p.position.set(x, y - 0.04 * dmg, 0.02 * sin(t * 2 + x * 8));
      });
      moths.forEach(({ m, wl, wr }, i) => {
        const a = t * (2.6 + (i % 4) * 0.35) + i * 1.9;
        const rx = 0.48 * cos(a * 0.7 + i),
          ry = 1.18 + 0.55 * sin(a * 0.5 + i * 2),
          rz = 0.09 + 0.16 * sin(a);
        m.position.set(rx, ry, rz);
        m.rotation.set(0.2 * sin(a), a + PI / 2, 0.15 * cos(a));
        const flap = 0.85 * sin(t * 34 + i * 1.7);
        wl.rotation.y = flap;
        wr.rotation.y = -flap;
      });
      crumbs.forEach((cr, i) => {
        const u = (t * 0.65 + i * 0.11) % 1;
        cr.visible = eaten > 0.15;
        cr.position.set(
          0.45 * sin(i * 7.3),
          (1.65 - 1.55 * u) * (1 - 0.1 * (i % 3)),
          0.06 * cos(i * 3),
        );
      });
    }
  };
}

// ============================================================================
// 4. Job 15:20-24 & 15:33-35 — Eliphaz's second speech:
//    15:20 and 15:34 are staged with actors in discourses.js.
//    15:33: Vine shedding unripe green grapes & Olive tree dropping blossoms
//    15:34-35: Fire consuming houses of bribery & dark deceit smoke
// ============================================================================
function eliphazVineBlight(scene, glow) {
  const g = group(scene, 0, 0, -7.6);

  // 15:21-24: Cloak sleeve trembling/clutching against unseen sword & counted years
  const sleeveGroup = group(g, 0, 1.18, 0.2);
  const sleeve = group(sleeveGroup);
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const seg = mesh(
      sleeve,
      new T.CylinderGeometry(0.11 + 0.12 * u, 0.12 + 0.14 * u, 0.14, 16),
      i === 8 ? 0xc08a3e : 0x6d2320,
      -0.48 + i * 0.11,
      0.04 * sin(i),
      0,
    );
    seg.rotation.z = PI / 2;
  }
  const fist = mesh(sleeve, sphere, 0x94592f, 0.54, 0, 0, 0.085, 0.075, 0.075);
  // Floating blade of dread ("sabe que la espada lo está esperando") & falling sand grains of counted years
  const dreadBlade = group(sleeveGroup, 0.95, 0.25, 0);
  mesh(dreadBlade, cone, getMat(0xcfd6de, 0.25, 0.85), 0, -0.28, 0, 0.045, 0.62, 0.015).rotation.z = PI;
  mesh(dreadBlade, cube, 0x8f6b32, 0, 0.05, 0, 0.18, 0.03, 0.04);
  const yearSands = Array.from({ length: 22 }, () =>
    mesh(sleeveGroup, sphere, 0xe8c374, 0, 0, 0, 0.016, 0.016, 0.016),
  );

  // 15:33: Vine with green unripe grapes + Olive branch with white blossoms
  const orchard = group(g, 0, 0, 0);
  const vineTrunk = mesh(orchard, cyl, 0x573a24, -0.85, 0.85, 0, 0.075, 1.7, 0.075);
  vineTrunk.rotation.z = -0.14;
  mesh(orchard, cyl, 0x5f4228, -0.45, 1.62, 0, 0.045, 0.95, 0.045).rotation.z = -1.25;
  const grapes = Array.from({ length: 26 }, (_, i) => {
    const cluster = i % 3;
    const gx = -0.68 + cluster * 0.26 + 0.055 * cos(i * 2.3);
    const gy = 1.48 - (i % 5) * 0.055;
    const gz = 0.055 * sin(i * 2.3);
    const berry = mesh(orchard, sphere, 0x6c9c38, gx, gy, gz, 0.036, 0.04, 0.036);
    return { berry, gx, gy, gz, delay: 0.06 + (i / 26) * 0.58 };
  });

  const oliveTrunk = mesh(orchard, cyl, 0x634c38, 0.85, 0.92, -0.1, 0.09, 1.85, 0.09);
  oliveTrunk.rotation.z = 0.12;
  for (const [bx, by, bz, r] of [
    [0.65, 1.82, 0, 0.45],
    [1.05, 1.75, 0.1, 0.4],
    [0.82, 1.98, -0.1, 0.38],
  ]) {
    mesh(orchard, sphere, 0x586e3b, bx, by, bz, r, r * 0.72, r * 0.85);
  }
  const blossoms = Array.from({ length: 34 }, (_, i) => {
    const bx = 0.42 + ((i * 0.37) % 1) * 0.86;
    const by = 1.62 + ((i * 0.61) % 1) * 0.45;
    const bz = -0.25 + ((i * 0.29) % 1) * 0.5;
    const fl = mesh(orchard, sphere, 0xf7f2de, bx, by, bz, 0.024, 0.012, 0.024);
    return { fl, bx, by, bz, delay: 0.18 + (i / 34) * 0.68 };
  });

  // 15:34-35: House of bribery consumed by fire & dark smoke of deceit
  const bribeHouse = group(g, 0, 0, -0.4);
  mesh(bribeHouse, cube, 0x8a6547, 0, 0.78, 0, 1.75, 1.56, 1.25);
  mesh(bribeHouse, cube, 0x2c1b12, 0, 0.48, 0.64, 0.44, 0.96, 0.05);
  const pouch = mesh(bribeHouse, sphere, 0xd9a438, 0, 0.22, 0.92, 0.14, 0.16, 0.14);
  const fireSprites = Array.from({ length: 20 }, (_, i) => {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: i < 12 ? 0xff6214 : 0x1d1624,
        transparent: true,
        blending: i < 12 ? T.AdditiveBlending : T.NormalBlending,
        depthWrite: false,
      }),
    );
    bribeHouse.add(sp);
    return sp;
  });
  const light = lamp(g, 0xff9a3c, 7, 7, 0, 2.2, 1.5);

  return ({ focus, verse: v, progress: k, time: t }) => {
    g.visible = focus === "eliphaz_blight";
    if (!g.visible) return;

    const inSleeve = v >= 21 && v <= 24;
    sleeveGroup.visible = inSleeve;
    if (inSleeve) {
      const tremor = 0.045 * sin(t * 22);
      sleeve.position.set(tremor, 0.06 * sin(t * 4), 0);
      sleeve.rotation.z = 0.18 * sin(t * 3.2) + tremor;
      fist.scale.setScalar(0.08 + 0.01 * sin(t * 9));
      dreadBlade.position.set(0.85 - 0.35 * ease(k, 0, 1), 0.28 + 0.08 * sin(t * 3), 0);
      dreadBlade.rotation.z = 0.35 + 0.15 * sin(t * 5);
      yearSands.forEach((s, i) => {
        const u = (t * 0.9 + i / 22) % 1;
        s.position.set(-0.2 + 0.03 * sin(i), 0.55 - 1.15 * u * u, 0.25);
      });
    }

    orchard.visible = v === 33;
    if (orchard.visible) {
      grapes.forEach(({ berry, gx, gy, gz, delay }) => {
        const fall = ease(k, delay, delay + 0.28);
        berry.position.set(gx, max(0.035, gy - 1.48 * fall * fall), gz);
      });
      blossoms.forEach(({ fl, bx, by, bz, delay }, i) => {
        const fall = ease(k, delay, delay + 0.32);
        fl.position.set(
          bx + 0.24 * fall * sin(t * 2 + i),
          max(0.02, by - 1.75 * fall),
          bz + 0.14 * fall * cos(i),
        );
        fl.rotation.z = fall * 3;
      });
    }

    const burning = v === 35;
    bribeHouse.visible = burning;
    if (burning) {
      const darkDeceit = v === 35 ? ease(k, 0.1, 0.85) : 0;
      pouch.scale.setScalar(0.14 * (1 - 0.6 * darkDeceit));
      fireSprites.forEach((sp, i) => {
        const u = (t * 1.25 + i * 0.19) % 1;
        const smoke = i >= 12 || darkDeceit > 0.45;
        sp.material.color.setHex(smoke ? 0x1a1321 : i % 2 ? 0xff5500 : 0xffbe3b);
        sp.position.set(
          0.75 * sin(i * 2.7),
          0.35 + u * (smoke ? 2.5 : 1.65),
          0.55 * cos(i * 1.9),
        );
        sp.scale.setScalar((smoke ? 1.35 : 0.95) * (1 - 0.45 * u));
        sp.material.opacity = 0.82 * (1 - u);
      });
      light.intensity = 10 * (1 - 0.65 * darkDeceit) + 2 * sin(t * 13);
    } else {
      light.intensity = 6;
    }
  };
}

// ============================================================================
// 5. Job 16:12-13 — Arrows converging on Job as a target after he is shaken
// ============================================================================
function targetArrows(scene) {
  const g = group(scene, 0, 0, 0);
  const arrows = Array.from({ length: 9 }, (_, i) => {
    const a = group(g);
    const shaft = mesh(a, cyl, 0x8a5b32, 0, 0, -0.38, 0.011, 0.76, 0.011);
    shaft.rotation.x = PI / 2;
    const tip = mesh(a, cone, getMat(0xcfd6de, 0.3, 0.85), 0, 0, 0.03, 0.024, 0.08, 0.024);
    tip.rotation.x = PI / 2;
    const fletch = mesh(a, cube, 0xc9422c, 0, 0, -0.73, 0.006, 0.055, 0.11);
    return { a, fletch, angle: -1.15 + (i / 8) * 2.3, h: 0.35 + (i % 3) * 0.24, delay: 0.56 + i * 0.04 };
  });

  return ({ chapter: n, verse: v, progress: k, vt, job }) => {
    const active = n === 16 && (v === 12 || v === 13) && job.visible;
    g.visible = active;
    if (!active) return;
    g.position.copy(job.position);
    arrows.forEach(({ a, angle, h, delay }, i) => {
      const u = v === 12 ? ease(k, delay, min(0.99, delay + 0.18)) : 1;
      a.visible = u > 0.01;
      if (!a.visible) return;
      const dist = mix(4.6, 0.52 + (i % 2) * 0.14, u);
      const sx = sin(angle) * dist,
        sz = -cos(angle) * dist,
        sy = mix(h + 1.4, 0.22 + (i % 3) * 0.18, u);
      a.position.set(sx, sy, sz);
      a.lookAt(g.position.x, g.position.y + 0.42, g.position.z);
      if (u >= 0.99) {
        const vib = 0.035 * Math.exp(-3 * max(0, vt - 5.5)) * sin(vt * 42 + i);
        a.rotation.x += vib;
      }
    });
  };
}

// ============================================================================
// 6. Job 18:5-18 — Bildad's Traps:
//    Extinguished lamp (18:5-6), Heel snare & closing net (18:8-10),
//    Pursuing terrors (18:11-14), Brimstone on tent & withered roots/boughs (18:15-18)
// ============================================================================
function bildadSnare(scene, glow) {
  const g = group(scene, 0, 0, -8.2);
  // Hanging oil lamp that goes dark (18:5-6 & 18:18)
  const lantern = group(g, 0, 1.85, 0.4);
  mesh(lantern, cyl, 0x5c3e26, 0, 0.55, 0, 0.015, 1.1, 0.015);
  mesh(lantern, sphere, 0xa85b31, 0, 0, 0, 0.18, 0.11, 0.24);
  const lampFlame = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color: 0xffb83d,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lampFlame.position.set(0, 0.14, 0.14);
  lantern.add(lampFlame);
  const lampLight = lamp(g, 0xffa838, 9, 8, 0, 1.95, 0.55);

  // Hidden rope snare & net on the path (18:8-10)
  const trap = group(g, 0, 0, 0);
  const noose = mesh(trap, new T.TorusGeometry(0.46, 0.018, 8, 32), 0xc79b5e, 0, 0.03, 0.25);
  noose.rotation.x = PI / 2;
  const ropeLine = mesh(trap, cyl, 0xc79b5e, 0, 1.35, 0.25, 0.014, 2.6, 0.014);
  const netCord = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * PI) / 5;
    const strand = mesh(trap, cyl, 0xa8824c, 0.7 * cos(a), 0.65, 0.25 + 0.7 * sin(a), 0.01, 1.45, 0.01);
    netCord.push({ strand, a });
  }

  // Dark terror shadows pursuing around the path (18:11-14)
  const terrors = Array.from({ length: 12 }, () => {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: 0x120a1c,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    g.add(sp);
    return sp;
  });

  // Brimstone raining on dwelling & withered tree with dry roots (18:15-17)
  const sulfur = Array.from({ length: 34 }, () =>
    mesh(g, rock, getMat(0xe8d935, 0.5, 0, 0x8f7e0a), 0, 0, 0, 0.028, 0.028, 0.028),
  );
  const deadTree = group(g, 0, 0, -0.5);
  const trunk = mesh(deadTree, cyl, 0x4d3b2f, 0, 0.95, 0, 0.11, 1.9, 0.11);
  const roots = Array.from({ length: 6 }, (_, i) => {
    const a = (i * PI) / 3;
    const r = mesh(deadTree, cyl, 0x3b2d24, 0.38 * cos(a), 0.06, 0.38 * sin(a), 0.035, 0.82, 0.035);
    r.rotation.z = 1.35 * cos(a);
    r.rotation.x = 1.35 * sin(a);
    return r;
  });
  const boughs = Array.from({ length: 6 }, (_, i) => {
    const a = (i * PI) / 3 + 0.3;
    const b = mesh(deadTree, cyl, 0x574335, 0.32 * cos(a), 1.85, 0.32 * sin(a), 0.032, 0.85, 0.032);
    b.rotation.z = -0.85 * cos(a);
    b.rotation.x = -0.85 * sin(a);
    return b;
  });

  return ({ focus, verse: v, progress: k, time: t }) => {
    g.visible = focus === "bildad_snare";
    if (!g.visible) return;
    const darkOut =
      v <= 6 ? ease(k, 0.25, 0.92) : v === 18 ? ease(k, 0.1, 0.88) : v >= 7 ? 0.68 : 0;
    lampFlame.scale.setScalar(max(0.01, 0.62 * (1 - darkOut) + 0.06 * sin(t * 14)));
    lampFlame.material.opacity = max(0, 1 - darkOut);
    lampLight.intensity = max(0.35, 10 * (1 - darkOut));
    lantern.visible = v <= 6 || v === 18;

    const snareOn = v >= 7 && v <= 10;
    trap.visible = snareOn;
    if (snareOn) {
      const spring = v < 9 ? 0 : v === 9 ? ease(k, 0.22, 0.72) : 1;
      noose.scale.setScalar(1 - 0.68 * spring);
      noose.position.y = 0.03 + 0.42 * spring;
      ropeLine.visible = spring > 0.05;
      ropeLine.position.y = 0.45 + 1.3 * (1 - 0.2 * spring);
      netCord.forEach(({ strand, a }) => {
        const rad = mix(0.95, 0.26, spring);
        strand.position.set(rad * cos(a), 0.75 + 0.3 * spring, 0.25 + rad * sin(a));
        strand.rotation.z = cos(a) * (0.55 * spring - 0.25);
        strand.rotation.x = -sin(a) * (0.55 * spring - 0.25);
      });
    }

    const terrorOn = v >= 11 && v <= 14;
    terrors.forEach((sp, i) => {
      sp.visible = terrorOn || v === 18;
      if (!sp.visible) return;
      const a = i * 0.52 + t * 1.45;
      const r = mix(2.1, 0.72, v === 14 || v === 18 ? k : 0.35);
      sp.position.set(cos(a) * r, 0.95 + 0.45 * sin(t * 2 + i), 0.2 + sin(a) * r * 0.7);
      sp.scale.set(0.95, 2.35, 1);
      sp.material.opacity = 0.82;
    });

    sulfur.forEach((s, i) => {
      s.visible = v === 15;
      if (!s.visible) return;
      const u = (t * 0.85 + i / 34) % 1;
      s.position.set(1.4 * sin(i * 4.1), 2.8 * (1 - u), -0.3 + 1.1 * cos(i * 2.7));
    });

    deadTree.visible = v === 16 || v === 17;
    if (deadTree.visible) {
      const wither = v === 16 ? ease(k, 0.05, 0.88) : 1;
      const vanish = v === 17 ? ease(k, 0.35, 0.96) : 0;
      trunk.scale.set(0.11 * (1 - 0.35 * wither), 1.9 * (1 - 0.45 * vanish), 0.11 * (1 - 0.35 * wither));
      roots.forEach((r) => r.scale.set(0.035 * (1 - 0.55 * wither), 0.82 * (1 - 0.4 * wither), 0.035));
      boughs.forEach((b, i) => {
        b.rotation.y = wither * 0.4 * (i % 2 ? 1 : -1);
        b.position.y = 1.85 - 0.45 * wither - 0.9 * vanish;
        b.scale.y = 0.85 * (1 - 0.5 * wither);
      });
    }
  };
}

// ============================================================================
// 7. Job 20:5-26 — Zophar's second speech ("La dulzura breve"):
//    20:5-9: Proud tower touching clouds that vanishes like a dream/smoke
//    20:10-16: Sweet morsel turning into viper venom & coiling serpent
//    20:18-23: Stolen riches vomited / fury raining down on the feast
//    20:24-26: Bronze arrow piercing & unblown fire consuming dark treasures
// ============================================================================
function zopharVenom(scene, glow) {
  const g = group(scene, 0, 0, -8.2);

  // 20:5-9: Proud monument rising to the clouds then dissolving into mist
  const tower = group(g, 0, 0, -0.3);
  const tiers = Array.from({ length: 6 }, (_, i) =>
    mesh(tower, cube, i % 2 ? 0xc29860 : 0xa87e48, 0, 0.32 + i * 0.52, 0, 1.55 - i * 0.19, 0.5, 1.55 - i * 0.19),
  );
  const crownClouds = Array.from({ length: 10 }, () => {
    const sp = new T.Sprite(
      new T.SpriteMaterial({ map: glow, color: 0xdce6f7, transparent: true, depthWrite: false }),
    );
    g.add(sp);
    return sp;
  });

  // 20:12-16 & 20:20-23: Banquet chalice/sweet morsel turning into green viper venom + striking serpent
  const feast = group(g, 0, 0, 0.2);
  mesh(feast, cyl, 0x6b4326, 0, 0.38, 0, 0.85, 0.08, 0.85);
  const morsel = mesh(feast, sphere, getMat(0xf5b942, 0.3, 0.1, 0x8f5c0a), 0, 0.62, 0, 0.18, 0.15, 0.18);
  // Coiled viper made of articulated segments
  const viper = group(feast, 0, 0.44, 0);
  const coils = Array.from({ length: 18 }, (_, i) =>
    mesh(viper, sphere, i === 17 ? 0x2b5922 : i % 2 ? 0x3b7a2e : 0x6e8c32, 0, 0, 0, 0.055, 0.045, 0.065),
  );
  const fangs = [-1, 1].map((s) =>
    mesh(coils[17], cone, 0xfff3d6, s * 0.35, -0.4, 0.85, 0.12, 0.55, 0.12),
  );
  fangs.forEach((f) => (f.rotation.x = PI));

  // Coins/riches spilling & bronze arrow + unblown fire (20:15, 18-26)
  const coins = Array.from({ length: 28 }, (_, i) =>
    mesh(g, cyl, getMat(0xf0bd3e, 0.28, 0.85), 0, 0, 0, 0.065, 0.016, 0.065),
  );
  const bronzeArrow = group(g);
  mesh(bronzeArrow, cyl, 0x7a4e28, 0, 0, -0.45, 0.016, 0.9, 0.016).rotation.x = PI / 2;
  mesh(bronzeArrow, cone, getMat(0xd48a3b, 0.25, 0.88, 0x5c3309), 0, 0, 0.05, 0.038, 0.14, 0.038).rotation.x = PI / 2;

  const darkFire = Array.from({ length: 22 }, (_, i) => {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: i % 2 ? 0xff4d00 : 0xffae2b,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    g.add(sp);
    return sp;
  });
  const light = lamp(g, 0xffb85c, 8, 8, 0.6, 2.5, 1.4);

  return ({ focus, verse: v, progress: k, time: t }) => {
    g.visible = focus === "zophar_venom";
    if (!g.visible) return;

    const prideStage = v >= 5 && v <= 9;
    const venomStage = v >= 10 && v <= 16;
    const greedStage = v >= 18 && v <= 23;
    const fireStage = v >= 24 && v <= 26;

    tower.visible = prideStage;
    if (prideStage) {
      const grow = v <= 6 ? ease(v - 5 + k, 0, 1.6) : 1;
      const vanish = v >= 7 ? ease(v - 7 + k, 0, 2.2) : 0;
      tiers.forEach((tr, i) => {
        const u = ease(grow * 1.2 - i * 0.12, 0, 1) * (1 - vanish);
        tr.visible = u > 0.02;
        tr.scale.set((1.55 - i * 0.19) * u, 0.5 * u, (1.55 - i * 0.19) * u);
        tr.position.y = (0.32 + i * 0.52) * grow + vanish * (0.4 + i * 0.22);
        tr.position.x = vanish * 0.6 * sin(i + t);
      });
    }
    crownClouds.forEach((sp, i) => {
      sp.visible = prideStage && v >= 6;
      if (!sp.visible) return;
      const fadeMist = v >= 8 ? 1 - ease(v - 8 + k, 0, 1.8) : 1;
      sp.position.set(1.1 * sin(i * 1.9 + t * 0.4), 2.5 + 0.55 * cos(i), -0.3 + 0.6 * cos(i));
      sp.scale.set(2.4, 1.1, 1);
      sp.material.opacity = 0.52 * fadeMist;
    });

    feast.visible = venomStage || greedStage;
    if (feast.visible) {
      const bitter = venomStage ? ease(v - 12 + k, 1.2, 2.8) : 1;
      morsel.visible = v >= 12 && v <= 15;
      morsel.material = getMat(bitter > 0.5 ? 0x4b8f29 : 0xf5b942, 0.3, 0.1, bitter > 0.5 ? 0x1e4710 : 0x8f5c0a);
      morsel.position.y = 0.62 + 0.08 * sin(t * 3);
      viper.visible = (v >= 14 && v <= 16) || v === 20;
      if (viper.visible) {
        const strike = v === 16 ? ease(k, 0.25, 0.7) : 0;
        coils.forEach((c, i) => {
          const u = i / 17;
          const a = u * PI * 3.4 + t * 3.5;
          const r = 0.36 * (1 - u * 0.65);
          c.position.set(
            r * cos(a),
            u * 0.52 + (i > 13 ? strike * 0.28 : 0),
            r * sin(a) + (i > 13 ? strike * 0.65 * (u - 0.7) * 3 : 0),
          );
        });
      }
    }

    const showCoins = v === 10 || v === 15 || greedStage || v === 26;
    coins.forEach((c, i) => {
      c.visible = showCoins;
      if (!c.visible) return;
      if (v === 26) {
        const sink = ease(k, 0, 0.85);
        c.position.set(0.45 * cos(i * 2.4), 0.05 + (i % 5) * 0.02 * (1 - sink), 0.45 * sin(i * 2.4));
      } else {
        const u = (t * 0.85 + i / 28) % 1;
        const rainFury = v === 23;
        c.position.set(
          (rainFury ? 1.4 : 0.75) * sin(i * 3.7) * (rainFury ? 1 : u),
          rainFury ? 2.6 * (1 - u) : 0.55 + 0.9 * u - 1.35 * u * u,
          0.2 + 0.65 * cos(i * 2.3) * u,
        );
        c.rotation.set(t * 5 + i, i, t * 3);
      }
    });

    bronzeArrow.visible = v === 24 || v === 25;
    if (bronzeArrow.visible) {
      const fly = v === 24 ? ease(k, 0.15, 0.85) : 1;
      const draw = v === 25 ? ease(k, 0.2, 0.85) : 0;
      bronzeArrow.position.set(mix(-2.4, 0, fly) + draw * 0.75, 1.05, 0.2);
      bronzeArrow.rotation.y = PI / 2;
    }

    darkFire.forEach((sp, i) => {
      sp.visible = v === 23 || v === 26;
      if (!sp.visible) return;
      const u = (t * 1.4 + i * 0.17) % 1;
      sp.position.set(
        0.65 * sin(i * 2.9),
        v === 23 ? 2.8 - 2.5 * u : 0.15 + 1.85 * u,
        0.55 * cos(i * 2.1),
      );
      sp.scale.setScalar((1.15 - 0.5 * u) * (v === 26 ? 1.25 : 0.85));
      sp.material.opacity = 0.88 * (1 - u);
    });
    light.color.setHex(fireStage || v === 23 ? 0xff6219 : venomStage ? 0x9be868 : 0xffcb7d);
    light.intensity = v === 26 ? 11 + 3 * sin(t * 12) : 8;
  };
}

// ============================================================================
// 8. Job 21:24-26 — Vessels overflowing with milk & strong bones, then dust & worms
// ============================================================================
function vesselsMilk(scene) {
  const g = group(scene, 0, 0, -7.2);
  const milkMat = getMat(0xfff8e6, 0.22);
  const jars = [-0.62, 0, 0.62].map((x, idx) => {
    const j = group(g, x, 0, 0.15 * (idx === 1 ? 1 : -1));
    const profile = [
      [0.01, 0],
      [0.18, 0],
      [0.29, 0.24],
      [0.26, 0.52],
      [0.15, 0.66],
      [0.19, 0.75],
      [0.16, 0.76],
      [0.12, 0.65],
      [0.01, 0.05],
    ];
    mesh(
      j,
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        28,
      ),
      0xa65832,
      0,
      0,
      0,
    );
    const surface = mesh(j, cyl, milkMat, 0, 0.72, 0, 0.145, 0.03, 0.145);
    return { j, surface };
  });
  // Strong ivory bone / marrow gleaming beside the vessels (21:24), settling into dust & worms (21:26)
  const bones = [-0.38, 0.38].map((x) => {
    const b = group(g, x, 0.14, 0.62);
    mesh(b, cyl, 0xfff0cc, 0, 0, 0, 0.045, 0.56, 0.045).rotation.z = PI / 2;
    for (const s of [-0.28, 0.28]) {
      mesh(b, sphere, 0xfff0cc, s, 0.025, 0, 0.065, 0.055, 0.055);
      mesh(b, sphere, 0xfff0cc, s, -0.025, 0, 0.065, 0.055, 0.055);
    }
    return b;
  });
  const worms = Array.from({ length: 18 }, () =>
    mesh(g, sphere, 0xdbb884, 0, 0, 0, 0.022, 0.01, 0.01),
  );
  lamp(g, 0xffe4ad, 7, 6, 0.5, 2.2, 1.4);

  return ({ focus, verse: v, progress: k, time: t }) => {
    g.visible = focus === "vessels_milk";
    if (!g.visible) return;
    const full = v === 24 ? ease(k, 0, 0.7) : v === 25 ? 0.35 : 0;
    const dust = v === 26 ? ease(k, 0.1, 0.8) : 0;
    jars.forEach(({ j, surface }, i) => {
      j.rotation.z = dust * (i === 0 ? -1.35 : i === 2 ? 1.35 : 1.15);
      j.position.y = dust * 0.16;
      surface.visible = full > 0.05 && dust < 0.3;
      surface.position.y = 0.45 + 0.29 * full + 0.01 * sin(t * 3 + i);
    });
    bones.forEach((b, i) => {
      b.position.y = 0.14 - 0.09 * dust;
      b.rotation.y = (i ? -0.3 : 0.35) + 0.04 * sin(t * 2) * (1 - dust);
    });
    worms.forEach((w, i) => {
      w.visible = v === 26 && k > 0.25;
      if (!w.visible) return;
      const a = t * 3.6 + i * 0.9;
      w.position.set(
        (i % 2 ? 0.38 : -0.38) + 0.22 * cos(i * 2.1) + 0.02 * sin(a),
        0.045,
        0.62 + 0.12 * sin(i * 3.4),
      );
      w.rotation.y = i + 0.35 * cos(a);
    });
  };
}

// ============================================================================
// 9. Job 24:6-11 & 24:19 — Injustice & Snow Consumed by Drought:
//    24:6-8: Gleaning in alien field, mountain rain drenching the shelterless clinging to rock
//    24:9-11: Carrying sheaves in hunger, olive press & winepress behind rich walls
//    24:19: Drought & heat consuming snow into dry earth
// ============================================================================
function injusticePress(scene) {
  const g = group(scene, 0, 0, -9.2);

  // Shelterless cliff rock in mountain rain (24:6-8)
  const crag = group(g, -1.35, 0, -0.4);
  mesh(crag, rock, 0x594d47, 0, 0.95, 0, 1.25, 1.65, 1.05);
  mesh(crag, rock, 0x4a3f3a, 0.75, 0.55, 0.25, 0.75, 0.85, 0.7);

  // Sheaves of grain & walled wine/oil press (24:6, 10-11)
  const sheaves = Array.from({ length: 6 }, (_, i) => {
    const s = group(g, -0.8 + i * 0.42, 0.14, 0.65);
    mesh(s, cyl, 0xd8ad48, 0, 0, 0, 0.11, 0.62, 0.11).rotation.z = PI / 2;
    mesh(s, torus, 0x8f5d28, 0, 0, 0, 0.115, 0.115, 0.18).rotation.y = PI / 2;
    return s;
  });

  const press = group(g, 0.65, 0, -0.2);
  // Rich estate wall behind them
  mesh(press, cube, 0xb89368, 0, 1.15, -1.15, 3.6, 2.3, 0.24);
  // Stone winepress vat + purple grape juice + stone olive millwheel
  mesh(press, cyl, 0x7c7065, -0.45, 0.28, 0.15, 0.72, 0.56, 0.72);
  const winePool = mesh(press, cyl, getMat(0x5e1530, 0.22), -0.45, 0.52, 0.15, 0.64, 0.06, 0.64);
  const millBase = mesh(press, cyl, 0x85786c, 0.85, 0.26, 0.15, 0.58, 0.52, 0.58);
  const millPivot = group(press, 0.85, 0.68, 0.15);
  mesh(millPivot, cyl, 0x6b472a, 0.35, 0, 0, 0.035, 0.9, 0.035).rotation.z = PI / 2;
  const wheel = mesh(millPivot, cyl, 0x695e54, 0.38, 0, 0, 0.28, 0.16, 0.28);
  wheel.rotation.x = PI / 2;
  const oilStream = mesh(press, cyl, getMat(0xd9a82b, 0.2), 0.85, 0.28, 0.76, 0.025, 0.42, 0.025);

  // 24:19: Snow bank melting rapidly under scorching sun/heat
  const snowPatch = group(g, 0, 0, 0.3);
  const mounds = Array.from({ length: 9 }, (_, i) =>
    mesh(
      snowPatch,
      sphere,
      getMat(0xf2f7ff, 0.35),
      (i - 4) * 0.34,
      0.16,
      0.24 * sin(i * 2),
      0.46,
      0.28,
      0.38,
    ),
  );
  const heatLight = lamp(g, 0xffae42, 6, 8, 0, 2.8, 1.2);

  return ({ focus, verse: v, progress: k, time: t, figures }) => {
    g.visible = focus === "injustice_fields" || focus === "snow_drought";
    if (!g.visible) return;
    const drought = focus === "snow_drought";

    crag.visible = !drought && v <= 8;
    sheaves.forEach((s, i) => {
      s.visible = !drought && (v === 6 || v === 10);
      if (v === 10 && i === 0 && figures.Servicio?.root.visible) {
        s.position.set(
          figures.Servicio.root.position.x - g.position.x,
          1.18,
          figures.Servicio.root.position.z - g.position.z - 0.28,
        );
      } else {
        s.position.set(-0.8 + i * 0.42, 0.14, 0.65);
      }
    });
    press.visible = !drought && v >= 9 && v <= 11;
    if (press.visible) {
      millPivot.rotation.y = t * 1.4;
      wheel.rotation.z = -t * 2.8;
      winePool.position.y = 0.48 + 0.04 * sin(t * 4);
      oilStream.visible = v === 11;
      millBase.visible = true;
    }

    snowPatch.visible = drought;
    if (drought) {
      const melt = ease(k, 0.08, 0.92);
      mounds.forEach((m, i) => {
        const u = max(0.01, 1 - ease(melt, i * 0.05, 0.65 + i * 0.04));
        m.visible = u > 0.02;
        m.scale.set(0.46 * u, 0.28 * u * u, 0.38 * u);
        m.position.y = 0.12 * u * u;
      });
      heatLight.intensity = 5 + 14 * melt;
    } else {
      heatLight.intensity = v === 7 || v === 8 ? 2.5 : 6;
    }
  };
}

// ============================================================================
// 10. Job 28:3 & 28:15-19 & 28:25-26 —
//     28:3: Blazing Torch attached to Miner's hand ending the darkness
//     28:15-19: Balance scales weighing Wisdom above Ophir gold, onyx, sapphire, crystal, coral & topaz
//     28:25-26: Weight/force of the wind, measure of waters & path of lightning
// ============================================================================
function minerTorchAndWisdom(scene, glow) {
  // Torch mounted dynamically to miner's right hand in 28:3
  const torch = group(scene);
  const stick = mesh(torch, cyl, 0x5e3a1e, 0, 0.22, 0, 0.022, 0.52, 0.022);
  mesh(torch, cyl, 0x3b2416, 0, 0.46, 0, 0.042, 0.12, 0.042);
  const headEmber = mesh(torch, sphere, getMat(0xff7b19, 0.4, 0, 0xff4800), 0, 0.54, 0, 0.052, 0.075, 0.052);
  const torchLight = lamp(torch, 0xff9d3b, 22, 11, 0, 0.62, 0);
  const torchFlames = Array.from({ length: 8 }, (_, i) => {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: i % 2 ? 0xffa82e : 0xff5100,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    torch.add(sp);
    return sp;
  });

  // 28:15-19: Scales of Wisdom vs Gems (Ophir gold, onyx, sapphire, crystal, coral, jasper, topaz)
  const treasury = group(scene, -3.2, 0, -10.2);
  mesh(treasury, cyl, 0x593b24, 0, 0.42, 0, 0.92, 0.84, 0.92);
  mesh(treasury, cyl, getMat(0xc79646, 0.3, 0.8), 0, 1.38, 0, 0.032, 1.12, 0.032);
  const beam = group(treasury, 0, 1.92, 0);
  mesh(beam, cyl, getMat(0xd9a64e, 0.28, 0.85), 0, 0, 0, 0.024, 1.56, 0.024).rotation.z = PI / 2;

  const panL = group(beam, -0.74, -0.52, 0); // Wisdom (pure light)
  const panR = group(beam, 0.74, -0.52, 0); // Gold & Gems
  for (const pan of [panL, panR]) {
    mesh(pan, cyl, getMat(0xd9a64e, 0.3, 0.85), 0, 0, 0, 0.28, 0.025, 0.28);
    for (const s of [-1, 1]) {
      mesh(pan, cyl, 0xb88b44, s * 0.14, 0.26, 0, 0.006, 0.54, 0.006).rotation.z = s * 0.26;
    }
  }
  const wisdomOrb = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color: 0xfff3c4,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  wisdomOrb.position.set(0, 0.22, 0);
  wisdomOrb.scale.setScalar(0.85);
  panL.add(wisdomOrb);

  // 7 distinct treasures added across 28:15-19:
  // 0: gold ingot (15), 1: Ophir gold (16), 2: onyx & sapphire (16), 3: crystal vessel (17),
  // 4: red coral (18), 5: jasper/pearls (18), 6: Ethiopian topaz (19)
  const gems = [
    mesh(panR, cube, getMat(0xffc42e, 0.22, 0.9), -0.08, 0.06, 0, 0.14, 0.07, 0.09),
    mesh(panR, rock, getMat(0xffb319, 0.25, 0.88), 0.09, 0.07, 0.06, 0.08, 0.07, 0.08),
    mesh(panR, rock, getMat(0x1e5ce8, 0.15, 0.2, 0x0b256e), -0.02, 0.08, -0.09, 0.075, 0.095, 0.075),
    mesh(panR, cyl, getMat(0xdff6ff, 0.08, 0.1, 0, 0.65), 0.02, 0.14, 0.02, 0.055, 0.18, 0.055),
    mesh(panR, cyl, getMat(0xe04836, 0.45), -0.11, 0.12, 0.08, 0.022, 0.18, 0.022),
    mesh(panR, sphere, getMat(0xb83c2a, 0.3), 0.12, 0.06, -0.07, 0.058, 0.058, 0.058),
    mesh(panR, rock, getMat(0xf59b1b, 0.14, 0.2, 0x6e3f05), 0, 0.16, -0.02, 0.08, 0.1, 0.08),
  ];
  lamp(treasury, 0xffe09e, 9, 6, 0, 2.35, 1.1);

  // 28:25-26: Cosmic measure of Wind, Sea Waters & Lightning Path
  const decree = group(scene, 0, 0, -10.5);
  const windRibbons = Array.from({ length: 7 }, (_, i) => {
    const pts = Array.from({ length: 24 }, (_, j) => {
      const u = j / 23;
      return V(-3.8 + u * 7.6, 1.2 + i * 0.34 + 0.35 * sin(u * PI * 2 + i), 0.8 * cos(u * PI + i));
    });
    return mesh(
      decree,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts), 32, 0.018, 5),
      getMat(0xcce6ff, 0.3, 0, 0x5c96d6, 0.55),
      0,
      0,
      0,
    );
  });
  const waterCup = mesh(
    decree,
    new T.CylinderGeometry(1.35, 1.1, 0.9, 32, 1, true),
    getMat(0xffd27d, 0.3, 0.7, 0x6e4b14, 0.48),
    0,
    0.55,
    0,
  );
  const measuredSea = mesh(decree, cyl, getMat(0x1f7ea1, 0.18, 0.1, 0x0b364a, 0.85), 0, 0.42, 0, 1.22, 0.65, 1.22);
  const lightningPath = mesh(
    decree,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        V(-1.6, 4.4, -0.5),
        V(-0.7, 3.3, 0.1),
        V(-1.05, 2.5, 0),
        V(0.15, 1.45, 0.2),
        V(-0.1, 0.7, 0.1),
        V(0.6, 0.05, 0.3),
      ]),
      24,
      0.036,
      6,
    ),
    new T.MeshBasicMaterial({ color: 0xe8f8ff }),
    0,
    0,
    0,
  );

  return ({ chapter: n, focus, verse: v, progress: k, time: t, figures }) => {
    // 28:3 Miner's torch
    const miner = figures.Servicio;
    const hasTorch = n === 28 && v === 3 && focus === "mine" && !!miner?.model;
    torch.visible = hasTorch;
    if (hasTorch) {
      const hand = miner.model.getObjectByName("handR");
      if (hand) {
        hand.getWorldPosition(torch.position);
        torch.rotation.set(0.18, miner.root.rotation.y, 0.08 * sin(t * 5));
      }
      stick.visible = headEmber.visible = true;
      torchLight.intensity = 24 + 4 * sin(t * 15);
      torchFlames.forEach((sp, i) => {
        const u = (t * 2.4 + i / 8) % 1;
        sp.position.set(0.03 * sin(t * 11 + i), 0.56 + 0.34 * u, 0.03 * cos(t * 9 + i));
        sp.scale.setScalar(0.28 * (1 - 0.65 * u));
        sp.material.opacity = 0.92 * (1 - u);
      });
    }

    // 28:15-19 Wisdom scales
    treasury.visible = focus === "wisdom_gems";
    if (treasury.visible) {
      const idx = max(0, v - 15);
      gems.forEach((gm, i) => (gm.visible = i <= idx + 2));
      // Despite piling gold & gems onto panR, Wisdom (panL) outweighs them all!
      const tilt = -0.26 - 0.04 * sin(t * 1.8);
      beam.rotation.z = tilt;
      panL.rotation.z = -tilt;
      panR.rotation.z = -tilt;
      wisdomOrb.scale.setScalar(0.92 + 0.12 * sin(t * 3.4));
    }

    // 28:25-26 Wind, water measure & lightning path
    decree.visible = focus === "wind_measure";
    if (decree.visible) {
      windRibbons.forEach((r, i) => {
        r.visible = v === 25;
        r.position.x = 0.35 * sin(t * 2.2 + i);
      });
      waterCup.visible = measuredSea.visible = v === 25;
      if (v === 25) {
        const fill = ease(k, 0.15, 0.88);
        measuredSea.scale.y = 0.1 + 0.62 * fill;
        measuredSea.position.y = 0.12 + 0.31 * fill;
      }
      lightningPath.visible = v === 26;
      if (v === 26) {
        const draw = ease(k, 0.18, 0.76);
        lightningPath.geometry.setDrawRange(0, 36 * Math.floor(24 * draw));
      }
    }
  };
}

// ============================================================================
// 11. Job 29:3-6 — Lamp of God above Job's head, steps bathed in cream,
//     streams of oil pouring from the rock
// ============================================================================
function memoryBlessing(scene, glow) {
  const g = group(scene, 0, 0, 0);
  const lampHalo = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color: 0xffe9a6,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  g.add(lampHalo);
  const overhead = lamp(g, 0xffdf96, 14, 10, 0, 3.1, 0);

  // Cream pools at his steps & rock pouring golden olive oil (29:6)
  const oilRock = group(g, 1.55, 0, -2.8);
  mesh(oilRock, rock, 0x6e5949, 0, 0.62, 0, 0.95, 0.82, 0.85);
  mesh(oilRock, rock, 0x59473a, 0.55, 0.38, 0.25, 0.55, 0.48, 0.52);
  const oilStream = mesh(
    oilRock,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        V(-0.25, 0.78, 0.35),
        V(-0.48, 0.52, 0.55),
        V(-0.78, 0.15, 0.82),
        V(-1.35, 0.03, 1.15),
      ]),
      24,
      0.065,
      8,
    ),
    getMat(0xebb42c, 0.16, 0.1, 0x593e06),
    0,
    0,
    0,
  );
  const creamSteps = Array.from({ length: 7 }, (_, i) =>
    mesh(g, cyl, getMat(0xfff5d9, 0.2), -0.3 + (i % 2) * 0.36, 0.02, -0.4 - i * 0.52, 0.32, 0.025, 0.32),
  );

  return ({ focus, verse: v, progress: k, time: t, job }) => {
    g.visible = focus === "lamp_blessing";
    if (!g.visible) return;
    lampHalo.position.set(job.position.x, 2.55 + 0.08 * sin(t * 2.5), job.position.z);
    lampHalo.scale.setScalar(2.1 + 0.18 * sin(t * 3));
    overhead.position.copy(lampHalo.position);
    overhead.intensity = v === 3 ? 18 : 11;

    const showOil = v === 6;
    oilRock.visible = showOil;
    if (showOil) {
      const flow = ease(k, 0.08, 0.75);
      oilStream.geometry.setDrawRange(0, 48 * Math.floor(24 * flow));
    }
    creamSteps.forEach((c, i) => {
      c.visible = showOil && k > i * 0.09;
      c.scale.x = c.scale.z = 0.28 + 0.08 * ease(k, i * 0.09, i * 0.09 + 0.25);
    });
  };
}

// ============================================================================
// 12. Job 30:14-15 — Breached Ruin Wall, Rushing Terrors & Dissolving Honor Cloud
// ============================================================================
function breachRuin(scene, glow) {
  const g = group(scene, 0, 0, -8.4);
  const leftWall = mesh(g, cube, 0x8f6b4e, -2.2, 1.15, -0.8, 2.4, 2.3, 0.45);
  const rightWall = mesh(g, cube, 0x8f6b4e, 2.2, 1.15, -0.8, 2.4, 2.3, 0.45);
  const blocks = Array.from({ length: 14 }, (_, i) =>
    mesh(g, cube, i % 2 ? 0x9c7656 : 0x78583f, 0, 0, 0, 0.44, 0.3, 0.38),
  );
  const clouds = Array.from({ length: 16 }, (_, i) => {
    const sp = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: i < 8 ? 0x171024 : 0xefe3c8,
        transparent: true,
        depthWrite: false,
      }),
    );
    g.add(sp);
    return sp;
  });

  return ({ focus, verse: v, progress: k, time: t }) => {
    g.visible = focus === "breach_ruin";
    if (!g.visible) return;
    const burst = v === 14 ? ease(k, 0.08, 0.72) : 1;
    leftWall.position.x = -1.65 - 0.65 * burst;
    rightWall.position.x = 1.65 + 0.65 * burst;
    blocks.forEach((b, i) => {
      const side = i % 2 ? 1 : -1;
      const spread = 0.25 + (i % 7) * 0.24;
      b.position.set(
        side * spread * (0.3 + 1.4 * burst),
        max(0.15, 1.65 - (i % 5) * 0.28 - 1.5 * burst * burst),
        -0.8 + burst * (0.4 + (i % 4) * 0.48),
      );
      b.rotation.set(burst * i, burst * 0.6, side * burst * 1.2);
    });
    clouds.forEach((sp, i) => {
      const darkTerror = i < 8;
      sp.visible = darkTerror ? true : v === 15;
      if (darkTerror) {
        const rush = v === 14 ? burst : 1;
        sp.position.set(
          0.95 * sin(i * 2.1 + t * 1.8),
          0.9 + 0.4 * cos(i + t * 2),
          -1.8 + rush * 2.9,
        );
        sp.scale.set(1.2, 2.3, 1);
        sp.material.opacity = 0.8;
      } else {
        // 30:15: honor blown away like wind & welfare passing like a cloud
        const gone = ease(k, 0.12, 0.94);
        sp.position.set((i - 11.5) * 0.75 + gone * 4.2, 2.35 + 0.3 * sin(i), -0.4);
        sp.scale.set(2.4 * (1 + 0.5 * gone), 1.15, 1);
        sp.material.opacity = 0.72 * (1 - gone);
      }
    });
  };
}

// ============================================================================
// 13. Job 37:8 — Wild beasts running into their rocky dens/caves in the storm
// ============================================================================
function beastDens(scene) {
  const g = group(scene, -2.0, 0, -16.2);
  // Cavernous rock archway over the den
  for (let i = 0; i < 11; i++) {
    const a = (i / 10) * PI;
    mesh(
      g,
      rock,
      i % 2 ? 0x4d433e : 0x3d3532,
      2.25 * cos(a),
      1.65 * sin(a) + 0.25,
      -0.6 + 0.2 * sin(i),
      0.85,
      0.78,
      1.15,
    );
  }
  mesh(g, new T.CircleGeometry(1.75, 20), new T.MeshBasicMaterial({ color: 0x09070a }), 0, 0.85, -0.95);

  return ({ focus }) => {
    g.visible = focus === "beast_dens";
  };
}

// ============================================================================
// 14. Job 38:14 & 38:25-30 —
//     38:14: Clay taking form under a cylinder seal & garment folds under dawn light
//     38:25-27: Flood channel carved in desert & fresh green grass sprouting
//     38:28-30: Dewdrops & frost crystals forming; sea hardening & freezing like stone
// ============================================================================
function whirlwindCreation(scene, glow) {
  const g = group(scene, 0, 0, -8.5);

  // 38:14: Cylinder seal rolling across soft clay, raising relief ridges like folds of a garment
  const sealStage = group(g, 0, 0, 0.5);
  const clayGeo = new T.PlaneGeometry(4.6, 2.6, 64, 32).rotateX(-PI / 2);
  const clayPos = clayGeo.attributes.position;
  const clayMat = getMat(0xb85e35, 0.62);
  const clayTablet = new T.Mesh(clayGeo, clayMat);
  clayTablet.position.y = 0.12;
  sealStage.add(clayTablet);

  const roller = group(sealStage, 0, 0.56, 0);
  const sealCyl = mesh(roller, new T.CylinderGeometry(0.36, 0.36, 1.85, 28), getMat(0x28568f, 0.28, 0.25), 0, 0, 0);
  sealCyl.rotation.x = PI / 2;
  for (let i = -3; i <= 3; i++) {
    mesh(roller, new T.TorusGeometry(0.37, 0.022, 6, 24), getMat(0xe3b14b, 0.3, 0.8), 0, 0, i * 0.24);
  }
  const dawnKey = lamp(sealStage, 0xffb35c, 12, 9, -2.5, 1.4, 0.5);

  // 38:25-27: Carved desert flood channel + rushing water + sprouting green grass blades
  const desertRain = group(g, 0, 0, -0.5);
  const channel = mesh(
    desertRain,
    new T.PlaneGeometry(2.2, 11, 20, 40).rotateX(-PI / 2),
    getMat(0x2a89ab, 0.18, 0.1, 0x0d3b4f),
    0,
    0.05,
    -1.5,
  );
  const channelBolt = mesh(
    desertRain,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        V(-0.8, 4.5, -2.5),
        V(0.2, 3.1, -2.0),
        V(-0.35, 2.0, -1.6),
        V(0.3, 0.9, -1.1),
        V(0, 0.05, -0.8),
      ]),
      20,
      0.042,
      6,
    ),
    new T.MeshBasicMaterial({ color: 0xe8fbff }),
    0,
    0,
    0,
  );
  const grass = new T.InstancedMesh(
    new T.ConeGeometry(0.032, 0.44, 5).translate(0, 0.22, 0),
    getMat(0x5eb835, 0.72),
    220,
  );
  desertRain.add(grass);
  const dummy = new T.Object3D();

  // 38:28-30: Dewdrops, hoarfrost crystals & freezing sea surface turning hard as stone
  const frostStage = group(g, 0, 0, -0.5);
  const dewdrops = Array.from({ length: 28 }, () =>
    mesh(frostStage, sphere, getMat(0xc9f2ff, 0.08, 0.1, 0x2d6b85, 0.82), 0, 0, 0, 0.055, 0.072, 0.055),
  );
  const iceSheetGeo = new T.PlaneGeometry(9.5, 8.5, 48, 48).rotateX(-PI / 2);
  const icePos = iceSheetGeo.attributes.position;
  const iceMat = getMat(0x237491, 0.16, 0.15);
  const iceSheet = new T.Mesh(iceSheetGeo, iceMat);
  iceSheet.position.y = 0.06;
  frostStage.add(iceSheet);
  const crystals = Array.from({ length: 24 }, (_, i) =>
    mesh(
      frostStage,
      rock,
      getMat(0xdff6ff, 0.18, 0.1, 0x4b7f99, 0.88),
      (i % 6 - 2.5) * 1.1 + 0.2 * sin(i),
      0.08,
      (Math.floor(i / 6) - 1.5) * 1.05,
      0.01,
      0.01,
      0.01,
    ),
  );
  const frostGlow = new T.Sprite(
    new T.SpriteMaterial({
      map: glow,
      color: 0xbfeaff,
      transparent: true,
      opacity: 0.45,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  frostGlow.position.set(0, 1.8, -1);
  frostGlow.scale.set(6, 3, 1);
  frostStage.add(frostGlow);

  return ({ focus, verse: v, progress: k, time: t }) => {
    const on =
      focus === "clay_seal" ||
      focus === "desert_channel" ||
      focus === "ice_waters";
    g.visible = on;
    if (!on) return;

    // 38:14 Clay under seal & folds of a garment
    sealStage.visible = focus === "clay_seal";
    if (sealStage.visible) {
      const roll = ease(k, 0.05, 0.86);
      const sealX = mix(-1.85, 1.85, roll);
      roller.position.x = sealX;
      roller.rotation.z = -roll * PI * 3.2;
      dawnKey.position.set(-2.6 + roll * 2.2, 0.85 + roll * 1.1, 0.6);
      for (let i = 0; i < clayPos.count; i++) {
        const x = clayPos.getX(i),
          z = clayPos.getZ(i);
        const stamped = ease(sealX - x, -0.15, 0.25);
        const folds =
          0.095 * sin(x * 7.5) * cos(z * 3.2) +
          0.055 * sin(x * 16 + z * 5);
        clayPos.setY(i, 0.04 + stamped * (0.09 + folds));
      }
      clayPos.needsUpdate = true;
      clayGeo.computeVertexNormals();
    }

    // 38:25-27 Flood channel & desert grass sprouting
    desertRain.visible = focus === "desert_channel";
    if (desertRain.visible) {
      const rush = v === 25 ? ease(k, 0.08, 0.85) : 1;
      channel.scale.set(0.35 + 0.65 * rush, 1, rush);
      channel.position.z = mix(-5.5, -1.2, rush);
      channelBolt.visible = v === 25 && k > 0.22 && k < 0.78;
      const sprout = v === 27 ? ease(k, 0.08, 0.92) : v === 26 ? 0.12 * ease(k, 0.6, 1) : 0;
      for (let i = 0; i < grass.count; i++) {
        const side = i % 2 ? 1 : -1;
        const gx = side * (1.18 + ((i * 0.37) % 1) * 2.9);
        const gz = -4.5 + ((i * 0.618) % 1) * 6.4;
        const s = max(0.001, ease(sprout, (i % 15) * 0.035, 0.45 + (i % 15) * 0.035));
        dummy.position.set(gx, 0, gz);
        dummy.rotation.set(0, i, 0.14 * sin(t * 2.5 + i));
        dummy.scale.set(s, s * (0.7 + 0.6 * ((i * 0.29) % 1)), s);
        dummy.updateMatrix();
        grass.setMatrixAt(i, dummy.matrix);
      }
      grass.instanceMatrix.needsUpdate = true;
    }

    // 38:28-30 Dew, frost & frozen sea surface
    frostStage.visible = focus === "ice_waters";
    if (frostStage.visible) {
      const isDew = v === 28;
      const freeze = v === 29 ? 0.45 * ease(k, 0.15, 0.95) : v === 30 ? 0.45 + 0.55 * ease(k, 0.05, 0.88) : 0;
      dewdrops.forEach((d, i) => {
        d.visible = isDew;
        if (!isDew) return;
        const u = (t * 0.48 + i / 28) % 1;
        d.position.set(
          (i % 7 - 3) * 0.55 + 0.1 * sin(i),
          2.5 * (1 - u * u),
          -1.8 + (i % 4) * 0.75,
        );
        const s = 0.055 * ease(k, 0, 0.45);
        d.scale.set(s, s * 1.32, s);
      });
      iceSheet.visible = v >= 29;
      if (iceSheet.visible) {
        iceSheet.material = getMat(
          freeze > 0.65 ? 0xd0ecfa : freeze > 0.3 ? 0x7abdd6 : 0x237491,
          mix(0.16, 0.36, freeze),
          0.12,
        );
        for (let i = 0; i < icePos.count; i++) {
          const x = icePos.getX(i),
            z = icePos.getZ(i);
          const wave =
            (1 - freeze) *
            (0.16 * sin(x * 1.5 + t * 3.2) + 0.1 * cos(z * 1.8 - t * 2.5));
          const facets = freeze * 0.05 * sin(x * 3.1) * cos(z * 2.9);
          icePos.setY(i, wave + facets);
        }
        icePos.needsUpdate = true;
        iceSheetGeo.computeVertexNormals();
      }
      crystals.forEach((c, i) => {
        c.visible = v >= 29;
        if (!c.visible) return;
        const s = 0.24 * ease(freeze, (i % 8) * 0.06, 0.45 + (i % 8) * 0.06);
        c.scale.set(s, s * (1.2 + 0.5 * (i % 3)), s);
        c.rotation.y = i * 0.8;
      });
      frostGlow.visible = v >= 29;
      frostGlow.material.opacity = 0.22 + 0.35 * freeze;
    }
  };
}

export function createVisions(scene, glow) {
  const fns = [
    cobwebHouse(scene),
    mothGarment(scene),
    eliphazVineBlight(scene, glow),
    targetArrows(scene),
    bildadSnare(scene, glow),
    zopharVenom(scene, glow),
    vesselsMilk(scene),
    injusticePress(scene),
    minerTorchAndWisdom(scene, glow),
    memoryBlessing(scene, glow),
    breachRuin(scene, glow),
    beastDens(scene),
    whirlwindCreation(scene, glow),
  ];
  return (frame) => {
    for (const fn of fns) fn(frame);
  };
}
