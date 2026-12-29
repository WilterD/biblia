import * as T from "three";

const { sin, cos, PI } = Math;
const fade = T.MathUtils.smoothstep;
const dummy = new T.Object3D();
const vec = (...args) => new T.Vector3(...args);
function piece(parent, geometry, color, x, y, z) {
  const obj = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ color, roughness: 0.92 }),
  );
  parent.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
function block(parent, color, x, y, z, w, h, d) {
  return piece(parent, new T.BoxGeometry(w, h, d), color, x, y, z);
}
function batch(parent, geo, count, colors = false) {
  const obj = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: colors }),
    count,
  );
  parent.add(obj);
  return obj;
}
function stamp(obj, i, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(rx, ry, rz, "YXZ");
  dummy.scale.set(w, h, d);
  dummy.updateMatrix();
  obj.setMatrixAt(i, dummy.matrix);
}

// The multitude: the same sheep and camels that Job feeds, thinned in Art/rebano.py. One draw call per herd;
// each animal lowers its head to graze in its own time.
const HERDS = {
  Oveja: { near: 34, far: 70, gap: 0.92, size: [0.9, 0.12], pen: [-8.4, -7.2, 3.55, 2.95], hills: [-9, -30, 13, 8] },
  Camello: { near: 10, far: 26, gap: 1.75, size: [0.92, 0.09], pen: [-8, -17.2, 3.1, 2.75], hills: [-12, -42, 15, 8] },
};
function scatter(count, [cx, cz, rx, rz], gap, free) {
  const out = [];
  for (let i = 1; out.length < count && i < 6000; i++) {
    const a = i * 2.39996, r = Math.sqrt((i * 0.7548777) % 1);
    const x = cx + rx * r * cos(a), z = cz + rz * r * sin(a);
    if (free && !free(x - cx, z - cz)) continue;
    if (out.every(([u, w]) => Math.hypot(u - x, w - z) > gap)) out.push([x, z]);
  }
  return out;
}
function flock(scene, models, species, groundY, shadow) {
  const own = HERDS[species], camel = species === "Camello";
  const herd = (tag, spots) => {
    const mesh = models[species + "_" + tag];
    const all = new T.InstancedMesh(mesh.geometry, mesh.material, spots.length);
    all.name = "Flock";
    all.frustumCulled = false;
    all.receiveShadow = true;
    const blots = new T.InstancedMesh(shadow.geometry, shadow.material, spots.length);
    blots.frustumCulled = false;
    scene.add(all, blots);
    return { all, blots, spots, pose: { morphTargetInfluences: [0, 0] } };
  };
  const herds = [
    // room at the gate for the animals that come to his hand, and around the trough
    herd("Cerca", scatter(own.near, own.pen, own.gap, (x, z) => (camel ? true : !(x > -0.6 && Math.abs(z) < 2.1)) && !(z > 0 && z < 1.8 && Math.abs(x) < 2.6))),
    herd("Lejos", scatter(own.far, own.hills, own.gap * 1.5)),
  ];
  const shade = new T.Color();
  let last = "";
  return (state, t, strike) => {
    for (const { all, blots } of herds) all.visible = blots.visible = state !== "hidden";
    if (state === "hidden") return;
    const key = state + (state === "fallen" ? 0 : Math.floor(t * (state === "fire" ? 24 : 12)));
    if (last === key) return;
    last = key;
    herds.forEach(({ all, blots, spots, pose }, far) => {
      spots.forEach(([x, z], i) => {
        const fall = state === "fallen" ? 1 : state === "fire" ? fade(strike, 0.5 + i * 0.03, 1.4 + i * 0.03) : 0;
        const lamb = !camel && i % 7 === 3;
        const size = (own.size[0] + own.size[1] * sin(i * 54)) * (lamb ? 0.64 : 1);
        // graze, look up, graze again
        const down = fade(sin(t * (0.23 + 0.05 * sin(i * 7)) + i * 2.1), -0.35, 0.25) * (1 - fall);
        pose.morphTargetInfluences[0] = 1 - Math.abs(2 * down - 1);
        pose.morphTargetInfluences[1] = Math.max(0, 2 * down - 1);
        all.setMorphAt(i, pose);
        const y = groundY(x, z), turn = i * 2.4 + 0.5 * sin(i * 37);
        stamp(all, i, x, y + 0.16 * size * fall, z, size, size, size, 0, turn + 0.05 * sin(t * 0.5 + i) * (1 - fall), fall * 1.5 * (i % 2 ? 1 : -1));
        stamp(blots, i, x, y + 0.02, z, size * (camel ? 1.15 : 0.62), 1, size * (camel ? 1.75 : 0.85), 0, turn);
        const tone = (0.93 + 0.09 * sin(i * 33)) * (1 - 0.86 * fall);
        all.setColorAt(i, shade.setRGB(tone, tone * (0.985 + 0.015 * sin(i * 5)), tone * (0.96 + 0.04 * sin(i * 9))));
      });
      all.instanceMatrix.needsUpdate = blots.instanceMatrix.needsUpdate = all.instanceColor.needsUpdate = all.morphTexture.needsUpdate = true;
    });
  };
}

function weaving(scene) {
  const frame = new T.Group();
  frame.position.set(0, 0, -8);
  scene.add(frame);
  for (const x of [-0.98, 0.98])
    block(frame, 0x623c24, x, 0.93, 0, 0.105, 1.95, 0.14);
  for (const y of [0.26, 1.75])
    block(frame, 0x936133, 0, y, 0, 2.22, 0.11, 0.12);
  const threads = batch(frame, new T.BoxGeometry(0.009, 1.45, 0.009), 78);
  const woven = batch(frame, new T.BoxGeometry(1.66, 1, 0.052), 12);
  for (let i = 0; i < 12; i++) {
    stamp(woven, i, 0, 0.31 + i * 0.064, 0.028, 1, 0.065, 1);
    woven.setColorAt(
      i,
      new T.Color([0x994125, 0xe6b773, 0x294f55, 0xe6b773][i % 4]),
    );
  }
  const shuttle = piece(
    frame,
    new T.OctahedronGeometry(),
    0xbf7335,
    0,
    1,
    0.125,
  );
  shuttle.scale.set(0.29, 0.07, 0.065);
  const bobbin = block(frame, 0xffdd9a, 0, 1, 0.16, 0.22, 0.068, 0.055);
  const line = block(frame, 0xfbe0a7, 0, 1, 0.12, 1, 0.014, 0.014);
  return (on, k) => {
    frame.visible = on;
    if (!on) return;
    const phase = PI * 10 * fade(k, 0, 0.88),
      x = 0.78 * cos(phase);
    const y = 0.53 + (0.51 * phase) / (10 * PI);
    woven.scale.y = (y - 0.31) / 0.76;
    woven.position.y = 0.31 * (1 - woven.scale.y);
    shuttle.position.set(x, y, 0.11);
    bobbin.position.set(x, y, 0.15);
    line.scale.x = x + 0.84;
    line.position.set((x - 0.84) / 2, y, 0.08);
    for (let i = 0; i < 78; i++) {
      stamp(
        threads,
        i,
        (i - 38.5) * 0.021,
        1,
        0.015,
        1,
        1,
        1,
        0.055 * cos(phase + i * PI),
      );
      threads.setColorAt(i, new T.Color(i % 5 ? 0xedcb92 : 0xb78248));
    }
    threads.instanceMatrix.needsUpdate =
      threads.instanceColor.needsUpdate = true;
  };
}

export function createUz(scene, props, glow, models, groundY, shadow) {
  const sheep = flock(scene, models, "Oveja", groundY, shadow),
    camels = flock(scene, models, "Camello", groundY, shadow);
  const loom = weaving(scene);
  const distant = [props.corral, props.corral2].map((p) => {
    const copy = p.clone();
    copy.position.z -= 19;
    scene.add(copy);
    return copy;
  });
  // Fine ash mottling in a single texture, with a few raised flecks of charcoal.
  const pixels = new Uint8Array(256 * 256 * 4);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const d = Math.hypot(x - 128, y - 128) / 128;
      const grain = sin(65 * x + 133 * y) * 12345.67;
      const c =
        87 +
        15 * sin(0.2 * x + sin(0.3 * y)) +
        9 * cos(0.17 * y) +
        52 * (grain - Math.floor(grain) - 0.5);
      pixels.set(
        [c, c * 0.96, c * 0.91, 255 * (1 - fade(d, 0.68, 1))],
        4 * (y * 256 + x),
      );
    }
  const texture = new T.DataTexture(pixels, 256, 256);
  texture.colorSpace = T.SRGBColorSpace;
  texture.needsUpdate = true;
  const ashBed = new T.Mesh(
    new T.PlaneGeometry(4.6, 3.65),
    new T.MeshStandardMaterial({
      map: texture,
      roughness: 1,
      transparent: true,
      depthWrite: false,
    }),
  );
  ashBed.rotation.x = -PI / 2;
  ashBed.position.set(0, 0.013, -4.25);
  scene.add(ashBed);
  const ashes = batch(scene, new T.IcosahedronGeometry(), 330);
  for (let i = 0; i < ashes.count; i++) {
    const r = 1.73 * Math.sqrt(i / ashes.count),
      s = 0.008 + 0.017 * (1 + sin(i * 12));
    stamp(
      ashes,
      i,
      r * cos(i * 2.4),
      0.016,
      -4.25 + 0.78 * r * sin(i * 2.4),
      s,
      0.011,
      s * 0.69,
      0,
      i,
    );
    ashes.setColorAt(
      i,
      new T.Color([0x252326, 0x736d6a, 0x888479, 0x484445][i % 4]),
    );
  }
  const shard = piece(
    scene,
    new T.CylinderGeometry(0.078, 0.066, 0.014, 5),
    0xde824a,
    0,
    0,
    0,
  );
  const ruins = new T.Group();
  scene.add(ruins);
  for (const [x, z] of [
    [-5.8, 0.8],
    [6.6, 1.8],
    [-8.4, -7.2],
    [-8, -17.2],
    [4, -12.6],
  ]) {
    const rubble = props.casaRuina.clone();
    rubble.visible = true;
    rubble.position.set(x, 0, z);
    rubble.rotation.y = x;
    ruins.add(rubble);
    for (let j = 0; j < 4; j++)
      block(
        ruins,
        0x40291d,
        x + sin(j),
        0.17,
        z + cos(j),
        2,
        0.13,
        0.17,
      ).rotation.set(0.2, j, 0.12 * j);
  }
  const house = new T.Group();
  scene.add(house);
  house.position.set(0, 0, -27);
  for (const x of [-2.4, 2.4])
    block(house, 0xb7754a, x, 1.35, -1.1, 0.28, 2.7, 4.7);
  block(house, 0xd59d68, 0, 1.35, -3.3, 5, 2.7, 0.28);
  block(house, 0x39251d, 0, 1, -3.12, 1.12, 2, 0.14);
  for (let i = -2; i <= 2; i++)
    block(house, 0x643820, i, 2.72, -1.1, 0.14, 0.17, 5.22);
  block(house, 0xb66b3a, 0, 2.92, -1.1, 5.5, 0.26, 5.3);
  const table = props.mesa.clone();
  table.position.set(0, 0, 0);
  table.rotation.y = 0;
  table.visible = true;
  house.add(table);
  const rubble = props.casaRuina.clone();
  rubble.position.set(0, 0, -27);
  scene.add(rubble);
  const dust = Array.from({ length: 36 }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color: 0xcda57b,
        transparent: true,
        depthWrite: false,
      }),
    );
    scene.add(sprite);
    return sprite;
  });
  const mat = new T.Group();
  scene.add(mat);
  block(mat, 0x735039, 0, 0, -4, 1.15, 0.05, 2.1);
  for (let i = 0; i < 8; i++)
    block(mat, 0xb89662, 0, 0.03, -4.9 + 0.24 * i, 1.15, 0.009, 0.036);
  block(mat, 0xd5af76, 0, 0.069, -4.64, 0.59, 0.11, 0.25);
  const bolt = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(
        Array.from({ length: 20 }, (_, i) =>
          vec(-8 + 0.28 * sin(23 * i), i * 0.58, -7 + 0.22 * cos(i * 18)),
        ),
      ),
      30,
      0.048,
      6,
    ),
    new T.MeshBasicMaterial({ color: 0xe2faff, toneMapped: false }),
  );
  scene.add(bolt);
  return ({
    focus: f,
    chapter: n,
    verse: v,
    time: t,
    vt,
    progress: k,
    job,
    figures,
    stock,
    sun,
    strike,
    mourned,
    lost,
    collapse,
    roaming,
  }) => {
    const fire = f === "fire_sheep",
      ruined = f === "dialogue" ? n < 38 : roaming && !stock;
    ruins.visible = ruined;
    sheep(
      fire
        ? "fire"
        : ruined
          ? "fallen"
          : stock && (n !== 1 || lost < 16)
            ? "live"
            : "hidden",
      t,
      strike,
    );
    camels(stock && (n !== 1 || lost < 17) ? "live" : "hidden", t, strike);
    bolt.visible = fire && strike > 0 && strike < 0.5;
    if (bolt.visible) sun.intensity += 4 * (1 - fade(strike, 0.03, 0.5));
    loom(f === "loom", k);
    distant[0].visible = stock && props.corral.visible;
    distant[1].visible = stock && props.corral2.visible;
    mat.visible = f === "dream";
    ashes.visible = ashBed.visible = props.cenizas.visible;
    shard.visible = f === "dialogue" && n === 2 && v === 8;
    if (shard.visible) {
      const hand = job.children
        .find((o) => o.visible && o.getObjectByName("handR"))
        ?.getObjectByName("handR");
      shard.position.set(0.32, 0.034, -4.28);
      if (hand && k > 0.19)
        shard.position.lerp(hand.getWorldPosition(vec()), fade(k, 0.19, 0.27));
      shard.rotation.set(0, 0.6, k > 0.25 ? 1.15 : 0);
    }
    const fall = f === "house_ruin" ? fade(vt, collapse + 0.1, collapse + 1.8) : 0;
    house.visible = f === "eldest" || (f === "house_ruin" && fall < 1);
    house.scale.y = 1 - 0.98 * fall;
    house.rotation.z = 0.11 * sin(vt * 14) * fall;
    rubble.visible = fall > 0.24;
    rubble.scale.setScalar(1.42 * fall);
    dust.forEach((o, i) => {
      o.visible = false;
      o.material.color.setHex(0xcda57b);
      if (f === "dream" && v === 14) {
        o.visible = true;
        const a = i * 2.4 + t * 2;
        o.position.set(
          1.1 * cos(a),
          0.86 + 0.64 * sin(i * 31 + t * 3),
          -3.5 + 0.59 * sin(a),
        );
        o.material.color.setHex(0x160d23);
        o.scale.set(0.7, 2.9, 1);
        o.material.opacity = 0.87;
      } else if (f === "house_ruin") {
        o.visible = true;
        const u = (vt * 0.73 + i * 0.13) % 1;
        o.position.set(
          (u - 0.5) * 13,
          1.6 + 0.93 * sin(i * 2.4) + fall,
          -26 + sin(i),
        );
        o.scale.set(4 + fall * 3, 1.4 + 3 * fall, 1);
        o.material.opacity = (0.32 + 0.55 * fall) * sin(PI * u);
      } else if (n === 2 && v === 12 && f === "dialogue") {
        // the dust leaves their hands at the top of the throw and settles on their heads
        const friend = figures[["Elifaz", "Bildad", "Zofar"][i % 3]];
        const u = (mourned - 0.83 - (i % 7) * 0.004) * 6.2;
        if (!friend || u < 0 || u > 1) return;
        o.visible = true;
        o.position
          .copy(friend.root.position)
          .add(
            vec(
              0.24 * sin(i * 13) * (1 + u),
              1.95 + 1.7 * u - 2.5 * u * u,
              0.18 * cos(i),
            ),
          );
        o.scale.setScalar(0.26 + 0.75 * u);
        o.material.color.setHex(0x795035);
        o.material.opacity = 1 - u;
      } else if (f === "cloud" && i < 18) {
        o.visible = true;
        o.position.set(
          sin(i) * 1.4 + k * 3,
          4 + cos(i * 2.3) * 0.42,
          -10 + cos(i),
        );
        o.scale.set(3, 1.7, 1);
        o.material.opacity = 0.7 * (1 - k);
      }
    });
  };
}
