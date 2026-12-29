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
sequence(13, 26, "sentence");
sequence(14, 2, "bloom");
sequence(15, 16, "drink");
sequence(15, 20, "years");
sequence(15, 34, "bribe");
sequence(18, 5, "embers lamp");
sequence(18, 12, "hunger sickness dragged");
sequence(18, 17, "erased");
sequence(20, 5, "triumph");
sequence(20, 8, "dreamfall absence charity dust sweet taste");
sequence(20, 15, "disgorge");
sequence(20, 17, "honey restitution seizure");
sequence(20, 21, "famine burden wrath");
sequence(20, 25, "extraction");
export function insert(n, v) {
  const name = map.get(n * 100 + v);
  return name ? "image_" + name : null;
}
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
      person("M1", 1, -0.24, -1.1, "Point");
      job("Lament", -0.8, 0, 1.1);
      break;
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
export function createInserts(scene) {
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
  return ({ chapter: n, verse: v, progress, vt: t, focus, figures }) => {
    const s = focus.slice(6),
      k = T.MathUtils.clamp(progress, 0, 1),
      u = smooth(k);

    root.visible = focus.startsWith("image_") || focus === "eagle_prey";
    if (!root.visible) return;
    pools.forEach((m) => (m.count = 0));
    light.intensity = 0;
    fireGroup.visible = s === "bribe" && k > 0.43;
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
      )
    ) {
      const fire = s === "bribe";
      const home = fire ? -2.45 : -1.55;
      for (let d of [-1, 1]) {
        box(0xb47749, d * 1.46, 1.21, home, 1.56, 2.42, 0.44);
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
        bowl(-1.46, 0.02, 0.14, 0.49, gold);
        lantern(-1.46, 0.19, 0.14, 0.54);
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
      if (fire) {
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
