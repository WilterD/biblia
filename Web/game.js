import { insert, staging, cameraFor, createInserts, HEARTH } from "./discourses.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { WADI, wadiY, createWadi } from "./arroyo.js";
import { SEA, GOD_ANSWERS, leviathanShot, createLeviathan } from "./leviatan.js";

const $ = (s) => document.querySelector(s);
const [story, tracks, direction, english] = await Promise.all([
  fetch("story.json").then((r) => r.json()),
  fetch("tracks.json").then((r) => r.json()),
  fetch("direction.json").then((r) => r.json()),
  fetch("english.json").then((r) => r.json()),
]);

const offline = new URLSearchParams(location.search).has("render");
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(54, 1, 0.05, 220);
const renderer = new T.WebGLRenderer({
  antialias: !new URLSearchParams(location.search).has("render"),
  powerPreference: "high-performance",
});
const glCtx = renderer.getContext();
const dbgInfo = glCtx.getExtension("WEBGL_debug_renderer_info");
const rendererName =
  (dbgInfo && glCtx.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL)) ||
  glCtx.getParameter(glCtx.RENDERER) ||
  "";
const isSoftwareGL = /SwiftShader|llvmpipe|Software/i.test(rendererName);
renderer.setPixelRatio(
  isSoftwareGL ? 1 : Math.min(window.devicePixelRatio || 1, 2),
);
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.AgXToneMapping || T.NeutralToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = !isSoftwareGL;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.append(renderer.domElement);

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
window.onresize = resize;
resize();

const V = (...args) => new T.Vector3(...args);

// Three-point + atmospheric lighting rig (blender-lighting-lookdev + blender-weather-fx principles)
const sun = new T.DirectionalLight(0xffdeaa, 2.25);
sun.position.set(-14, 18, 10);
sun.castShadow = !isSoftwareGL;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 65;
sun.shadow.camera.left = -22;
sun.shadow.camera.right = 22;
sun.shadow.camera.top = 22;
sun.shadow.camera.bottom = -22;
sun.shadow.bias = -0.0006;

const hemiLight = new T.HemisphereLight(0xc6eaff, 0xad725a, 1.55);
scene.add(sun, sun.target, hemiLight);
let rimLight = null,
  altarFireLight = null;
if (!isSoftwareGL) {
  rimLight = new T.DirectionalLight(0x9ecbff, 0.72);
  rimLight.position.set(12, 7, -18);
  altarFireLight = new T.PointLight(0xff6b22, 0, 11, 1.6);
  scene.add(rimLight, altarFireLight);
}
scene.fog = new T.FogExp2(0xeeb687, 0.021);

const sky = new T.Mesh(
  new T.SphereGeometry(150, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: {
      night: { value: 0 },
      dawn: { value: 0 },
      storm: { value: 0 },
      flash: { value: 0 },
      zenith: { value: new T.Color(0x0e2b4a) },
      horizon: { value: new T.Color(0xfc9d62) },
    },
    vertexShader:
      "varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 ray;
      uniform float dawn;uniform float night;uniform float storm;uniform float flash;
      uniform vec3 zenith;uniform vec3 horizon;
      void main(){
        vec3 v=normalize(ray);float h=max(v.y,0.);
        vec3 c=mix(horizon,zenith,smoothstep(0.,.58,h));
        c=mix(c,vec3(.045,.055,.080)+vec3(.06,.055,.05)*(1.-smoothstep(0.,.3,h)),storm*.8);
        float d=distance(v,normalize(vec3(.42,.08+.12*dawn,-1.)));
        vec3 disc=(1.-night)*(1.-storm*.75)*vec3(1.,.74,.38)*(.025/(d+.006)+1.-smoothstep(.036,.038,d));
        vec3 col=mix(c,vec3(.004,.009,.028)+vec3(.012,.018,.040)*(1.-h),night)+disc+vec3(.75,.84,1.)*flash;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  }),
);
scene.add(sky);

function mesh(geo, color, x, y, z, sx, sy, sz, lit = true) {
  const m = new T.Mesh(
    geo,
    new (lit ? T.MeshStandardMaterial : T.MeshBasicMaterial)({
      color,
      flatShading: true,
      roughness: 0.85,
    }),
  );
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  if (lit) {
    m.castShadow = sx * sz > 0.5 && sx < 20;
    m.receiveShadow = true;
  }
  scene.add(m);
  return m;
}

// Procedural sculpted desert & valley relief (blender-environment-kits terrain relief)
const groundSegs = isSoftwareGL ? 28 : 76;
const groundGeo = new T.PlaneGeometry(76, 90, groundSegs, groundSegs);
groundGeo.rotateX(-Math.PI / 2);
const gPos = groundGeo.attributes.position;
// The estate (x -13..10) stays level so that herds and people stand on it; dunes and shore rise beyond.
function groundY(x, z) {
  const gz = z + 9;
  const wild =
    x < 0
      ? T.MathUtils.smoothstep(-x, 13, 21)
      : T.MathUtils.smoothstep(x, 12, 20);
  const shoreDrop = T.MathUtils.smoothstep(x, 8.5, 19.0) * -0.95;
  const ridge =
    wild *
    (0.75 * Math.sin(x * 0.19 + gz * 0.11) +
      0.45 * Math.cos(gz * 0.23 - x * 0.14) +
      (x < 0 ? Math.min(4.8, (-x - 13) * 0.42) : 0));
  return ridge + shoreDrop;
}
for (let i = 0; i < gPos.count; i++)
  gPos.setY(i, groundY(gPos.getX(i), gPos.getZ(i) - 9));
groundGeo.computeVertexNormals();
const groundMat = new T.MeshStandardMaterial({
  color: 0xc28859,
  roughness: 0.9,
  flatShading: true,
});
const ground = new T.Mesh(groundGeo, groundMat);
ground.position.set(0, 0, -9);
ground.receiveShadow = true;
scene.add(ground);

const rock = new T.DodecahedronGeometry(1);
let seed = 543;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const desertRocks = [];
for (let i = 0; i < (isSoftwareGL ? 64 : 155); i++) {
  const side = i % 2 ? 1 : -1,
    far = i < 68;
  const size = far ? 3.2 + random() * 9.5 : 0.16 + random() * 1.65;
  const x =
    side * (far ? 28 + random() * 32 : (side < 0 ? 14 : 10.6) + random() * 4);
  if (!far && x > 0 && i % 5 !== 1) continue;
  const r = mesh(
    rock,
    far ? 0x674047 : 0x90543c,
    x,
    far ? 0.6 : groundY(x, 0) - 0.2,
    random() * 68 - 44,
    size,
    size * (0.55 + random() * 0.85),
    size,
  );
  r.rotation.y = i;
  desertRocks.push(r);
}

const waterSegs = isSoftwareGL ? 32 : 72;
const water = mesh(
  new T.PlaneGeometry(120, 120, waterSegs, waterSegs),
  0x207986,
  24,
  -0.46,
  -8,
  1,
  1,
  1,
);
water.rotation.x = -Math.PI / 2;
water.material.roughness = 0.2;
water.material.metalness = 0.08;
const foam = water.geometry.attributes.position;

// ============================================================================
// LOAD ALL RIGGED CHARACTERS, BIBLICAL FAUNA & ARCHITECTURAL KITS
// ============================================================================
const loader = new GLTFLoader();

// The eyelids move with Blink. Keep the eye, iris and catchlight rigid in
// head bind space, without empty morph textures or skin drift across clones.
const fittedEyes = new WeakSet();
function fitEyes(model) {
  if (!model.getObjectByName("head")) return;
  const parts = [];
  let human = false;
  let mainSkeleton = null;
  model.traverse((o) => {
    if (o.morphTargetDictionary?.Blink !== undefined) {
      human = true;
      if (o.isSkinnedMesh && !mainSkeleton) mainSkeleton = o.skeleton;
    }
    if (o.isSkinnedMesh && /^(Ojo|Brasa|Brillo)(\.|$)/.test(o.material.name)) parts.push(o);
  });
  if (!human) return;
  for (const part of parts) {
    if (mainSkeleton && part.skeleton !== mainSkeleton) {
      part.bind(mainSkeleton, part.bindMatrix);
    }
    const g = part.geometry;
    if (!fittedEyes.has(g)) {
      const head = part.skeleton.bones.findIndex((b) => b.name === "head");
      if (head >= 0) {
        const { position, skinWeight, skinIndex } = g.attributes;
        for (let i = 0; i < position.count; i++) {
          position.setZ(i, position.getZ(i) - 0.0006);
          skinIndex.setXYZW(i, head, 0, 0, 0);
          skinWeight.setXYZW(i, 1, 0, 0, 0);
        }
        for (const a of [position, skinWeight, skinIndex]) a.needsUpdate = true;
      }
      g.morphAttributes = {};
      fittedEyes.add(g);
    }
    part.morphTargetInfluences = undefined;
    part.morphTargetDictionary = undefined;
  }
}

function prepareModel(rootObj, castShadow = true) {
  fitEyes(rootObj);
  rootObj.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.castShadow = castShadow && !isSoftwareGL;
      o.receiveShadow = !isSoftwareGL;
      if (o.material) o.material.flatShading = false;
      // only the face changes expression: leather and metal skip the morph work, and cloth keeps just its tear
      if (/^(Tela|Cuero|Metal|Gema|Cuerno|Acero)/.test(o.material?.name) && o.morphTargetInfluences) {
        const rip = /^Tela/.test(o.material.name) ? o.morphTargetDictionary?.Rip : undefined;
        if (!o.geometry.userData.trimmed) {
          o.geometry.userData.trimmed = true;
          const kept = Object.entries(o.geometry.morphAttributes).map(([k, list]) => [k, [list[rip]]]);
          o.geometry.morphAttributes = rip === undefined ? {} : Object.fromEntries(kept);
        }
        o.morphTargetInfluences = rip === undefined ? undefined : [0];
        o.morphTargetDictionary = rip === undefined ? undefined : { Rip: 0 };
      }
    }
  });
  return rootObj;
}

function createActorRig(target, animations) {
  const mixer = new T.AnimationMixer(target);
  const actions = {};
  for (const clip of animations) {
    const act = mixer.clipAction(clip);
    act.enabled = true;
    act.setEffectiveWeight(0);
    act.play();
    actions[clip.name] = act;
  }
  // People cross the set at 1.3 m/s walking and 3.2 m/s running; the captured strides are shorter
  if (actions.Run) {
    actions.Walk.timeScale = 1.37;
    actions.Run.timeScale = 1.6;
  }
  return { mixer, actions };
}

const glbs = new Map();
function glb(name) {
  if (!glbs.has(name)) glbs.set(name, loader.loadAsync(name + ".glb"));
  return glbs.get(name);
}

const [godGltf, goatGltf, propsGltf] = await Promise.all(
  ["Gloria", "Ibice", "Escenarios"].map(glb),
);

// Job changes with the story: robe (1:1), torn sackcloth and shaven head (1:20), sores (2:7), robe again (42:10)
const job = new T.Group();
scene.add(job);
const jobRigs = {};
const jobLoading = {};
function ensureJob(look) {
  jobLoading[look] ??= Promise.all([glb(look), glb("Gestos")]).then(([gltf, library]) => {
    const visual = prepareModel(gltf.scene);
    visual.visible = false;
    job.add(visual);
    // 13:26-27 are played by Job himself with two gestures of the shared library
    const more = look === "JobLlagas" ? library.animations.filter((a) => /^(Stocks|Maimed)$/.test(a.name)) : [];
    jobRigs[look] = { ...createActorRig(visual, [...gltf.animations, ...more]), visual };
  });
  return jobLoading[look];
}

const god = prepareModel(godGltf.scene, false);
const goat = prepareModel(goatGltf.scene);
const calf = prepareModel(SkeletonUtils.clone(goat));
scene.add(god, goat, calf);
// the young have no horns or mane yet
const strip = (model, material) =>
  model.traverse((o) => o.isMesh && o.material.name === material && (o.visible = false));
strip(calf, "Cuerno");
strip(calf, "Crin");

god.scale.setScalar(3);
goat.position.set(-2.2, 0, -17);
goat.rotation.y = 1.75;
calf.scale.setScalar(0.52);
calf.position.set(-1.1, 0, -16.6);
calf.rotation.y = 0.65;

const godAnim = createActorRig(god, godGltf.animations);
const goatAnim = createActorRig(goat, goatGltf.animations);
const calfAnim = createActorRig(calf, goatGltf.animations);

// Figures and animals outside the picture are neither animated nor drawn
const viewFrustum = new T.Frustum(),
  viewSphere = new T.Sphere();
function inView(root, radius) {
  root.getWorldPosition(viewSphere.center).y += 1;
  viewSphere.radius = radius;
  return viewFrustum.intersectsSphere(viewSphere);
}

// Far away, eyes and brooches are smaller than a pixel, and shadows are not missed
const DETAIL = /^(Ojo|Brillo|Gema|Metal|Pezu|Marfil)/;
function setDetail(owner) {
  const d = owner.model.getWorldPosition(viewSphere.center).distanceTo(camera.position);
  const level = offline || d < 8 ? 0 : d < 15 ? 1 : 2;
  if (owner.detail === level) return;
  owner.detail = level;
  owner.model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = level < (owner.crowd ? 1 : 2) && !isSoftwareGL && !DETAIL.test(o.material.name);
    if (DETAIL.test(o.material.name)) o.visible = level === 0;
  });
}

// Kiss, Tear and Strike happen once: their time is set by the scene, never looped.
const ONE_SHOT = new Set(["Offer", "Receive", "Supplication", "Collapse", "Kiss", "Tear", "Strike", "Shear", "Fall", "Mourn", "Scrape", "Rise", "Bow", "Struck", "Attack", "Scoop", "Shaken", "Snared", "Drink", "Stocks"]);
function play(rig, clip, dt, clock = 0, phase = 0) {
  if (!rig.actions[clip]) clip = rig.actions.Idle ? "Idle" : "Presence";
  const fresh = !rig.clip;
  const rate = offline || fresh ? 1 : 1 - Math.exp(-7 * dt);
  rig.clip = clip;
  for (const [name, act] of Object.entries(rig.actions)) {
    // a clip that has faded out is switched off, or it would be evaluated for ever
    const goal = name === clip ? 1 : 0;
    const weight = T.MathUtils.lerp(act.getEffectiveWeight(), goal, rate);
    act.setEffectiveWeight(Math.abs(weight - goal) < 0.012 ? goal : weight);
    const length = act.getClip().duration;
    if (ONE_SHOT.has(name)) {
      act.setEffectiveTimeScale(0);
      if (name === clip) act.time = T.MathUtils.clamp(clock, 0, length - 0.001);
    } else if (offline) act.time = (time + phase) % length;
    else if (fresh) act.time = phase % length;
  }
  rig.mixer.update(offline ? 0 : dt);
}

// Extract modular Uz architecture & narrative props from Escenarios.glb
const propLibrary = {};
for (const child of [...propsGltf.scene.children]) {
  prepareModel(child);
  propLibrary[child.name] = child;
}
function spawnProp(name, x, y, z, rotY = 0, scale = 1) {
  const src = propLibrary[name];
  if (!src) return new T.Group();
  const inst = src.clone(true);
  inst.position.set(x, y, z);
  inst.rotation.y = rotY;
  inst.scale.setScalar(scale);
  inst.visible = false;
  scene.add(inst);
  return inst;
}

const props = {
  corral: spawnProp("Corral", -8.4, 0, -7.2, Math.PI + 0.12, 1.22),
  corral2: spawnProp("Corral", -8.0, 0, -17.2, Math.PI - 0.2, 1.05),
  tienda: spawnProp("Tienda", -5.8, 0, 0.8, Math.PI / 2, 1.0),
  tienda2: spawnProp("Tienda", 6.6, 0, 1.8, -Math.PI / 2, 0.92),
  mesa: spawnProp("Mesa", 4.1, 0, -12.6, -0.52, 1.0),
  cesto: spawnProp("Cesto", 0, 0, 0, 0, 1.0),
  altar: spawnProp("Altar", 2.8, 0, -2.6, -0.4, 0.95),
  arado: spawnProp("Arado", 5.8, 0, -11.0, -0.65, 1.0),
  casaBanquete: spawnProp("CasaBanquete", 7.2, 0, -15.5, -0.52, 1.05),
  casaRuina: spawnProp("CasaRuina", 7.2, 0, -15.5, -0.52, 1.08),
  cenizas: spawnProp("Cenizas", 0.35, 0, -4.2, 0.2, 1.05),
  puertaCiudad: spawnProp("PuertaCiudad", 0, 0, -15.8, 0, 1.08),
  mina: spawnProp("Mina", -3.2, 0, -11.5, 0.58, 1.15),
  sauces1: spawnProp("SaucesCana", 8.6, -0.15, -7.5, -0.4, 1.1),
  sauces2: spawnProp("SaucesCana", 9.4, -0.2, -14.8, 0.8, 1.25),
  telarAlfar: spawnProp("TelarAlfar", -2.3, 0, -7.8, 0.48, 1.0),
};

// Lazy on-demand fauna loader: loads instantly on hardware GPUs and avoids blocking
// startup shader compilation on software renderers; preloads Chapter 1 herds immediately.
// Ground speed that keeps each planted hoof still during the Walk clip (m/s), and muzzle reach (m)
const GAIT = { Oveja: 0.38, Camello: 0.76, Buey: 0.61, Asna: 0.56, Leon: 0.56, Caballo: 0.76, Behemot: 0.46 };
const MUZZLE = { Oveja: 0.63, Camello: 1.42, Buey: 1.16, Asna: 0.91 };
const FAUNA_SPECIES = [
  "Oveja",
  "Camello",
  "Buey",
  "Asna",
  "Leon", "Leona", "Cachorro",
  "Caballo",
  "Avestruz",
  "Aguila",
  "Cuervo",
  "Behemot",
];
const faunaCache = new Map();
function ensureSpeciesLoaded(species) {
  if (faunaCache.has(species)) return faunaCache.get(species);
  const p = glb(species).then((gltf) => {
    for (const entry of allFauna) {
      if (entry.species !== species || entry.loaded) continue;
      const model = prepareModel(SkeletonUtils.clone(gltf.scene));
      entry.obj.add(model);
      const rig = createActorRig(model, gltf.animations);
      entry.model = model;
      entry.rig = rig;
      entry.loaded = true;
    }
    return gltf;
  });
  faunaCache.set(species, p);
  return p;
}

const allFauna = [];
function spawnAnimal(species, x, y, z, rotY = 0, scale = 1, clip = "Graze", phase = 0) {
  const obj = new T.Group();
  obj.position.set(x, y, z);
  obj.rotation.y = rotY;
  obj.scale.setScalar(scale);
  obj.visible = false;
  scene.add(obj);
  const entry = {
    species,
    obj,
    rig: null,
    loaded: false,
    order: null,
    travel: 0,
    basePos: V(x, y, z),
    baseRot: rotY,
    scale,
    defaultClip: clip,
    phase,
  };
  allFauna.push(entry);
  return entry;
}

// Pastoral flocks & herds of Job's estate in Uz (Job 1:3, 1:14-17, 42:8, 42:12)
const sheepFlock = [
  spawnAnimal("Oveja", -7.2, 0, -5.9, 0.9, 1.0, "Graze", 0.0),
  spawnAnimal("Oveja", -8.9, 0, -8.3, 2.0, 0.94, "Graze", 0.8),
  spawnAnimal("Oveja", -6.4, 0, -8.2, 0.4, 0.96, "Idle", 1.5),
  spawnAnimal("Oveja", -8.3, 0, -6.6, 2.4, 0.62, "Walk", 0.3), // lamb
  spawnAnimal("Oveja", -7.2, 0, -16.4, 1.1, 1.0, "Graze", 2.1),
  spawnAnimal("Oveja", -8.4, 0, -18.0, -1.2, 0.92, "Idle", 0.5),
];
const camelCaravan = [
  spawnAnimal("Camello", -5.2, 0, -12.6, 0.75, 1.0, "Idle", 0.2),
  spawnAnimal("Camello", -11.0, 0, -13.2, 0.42, 0.95, "Walk", 1.1),
  spawnAnimal("Camello", -7.4, 0, -13.6, 0.5, 0.92, "Graze", 1.9),
];
// more of the three thousand, seen only when the Chaldeans drive them off (1:17)
const camelsTaken = [
  ...camelCaravan,
  spawnAnimal("Camello", -3.6, 0, -14.6, 0.9, 0.96, "Idle", 0.7),
  spawnAnimal("Camello", -8.9, 0, -11.0, 0.2, 1.02, "Idle", 1.4),
];
// The merchants' camels carry their loads (6:18-19)
const packs = camelCaravan.map((f, i) => {
  const load = new T.Group();
  const hue = [0x9c3f2c, 0x35607a, 0xb98534][i];
  const cloth = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.95 });
  for (const side of [-1, 1]) {
    const sack = new T.Mesh(new T.CapsuleGeometry(0.2, 0.48, 5, 12).rotateX(Math.PI / 2), cloth(hue));
    sack.position.set(side * 0.42, 1.42, 0);
    const band = new T.Mesh(new T.CylinderGeometry(0.208, 0.208, 0.09, 14).rotateX(Math.PI / 2), cloth(0xe2c48e));
    band.position.copy(sack.position);
    const roll = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.7, 10).rotateX(Math.PI / 2), cloth(0xd9b98a));
    roll.position.set(side * 0.31, 1.68, 0);
    load.add(sack, band, roll);
  }
  for (const z of [-0.2, 0.2]) {
    const rope = new T.Mesh(new T.TorusGeometry(0.37, 0.022, 6, 28), cloth(0x5a4026));
    rope.scale.set(1, 1.08, 1);
    rope.position.set(0, 1.42, z);
    load.add(rope);
  }
  load.traverse((o) => (o.castShadow = o.isMesh));
  f.obj.add(load);
  return load;
});
const oxenYoke = [
  spawnAnimal("Buey", 5.0, 0, -8.6, -0.65, 1.0, "Idle", 0.0),
  spawnAnimal("Buey", 6.1, 0, -9.3, -0.65, 0.98, "Graze", 0.45),
];
const assesHerd = [
  spawnAnimal("Asna", 4.2, 0, -5.6, -1.0, 1.0, "Graze", 0.4),
  spawnAnimal("Asna", 6.3, 0, -5.0, -0.5, 0.86, "Idle", 1.6),
];
// Wild creatures of Job 4:10, 9:26, 12:7-8, 28:7-8, 38:39-41, 39:1-30 & 40:15-24
const lionsPride = [
  spawnAnimal("Leon", -2.5, 0, -15.8, 1.5, 1.05, "Idle", 0.2),
  spawnAnimal("Cachorro", -1.1, 0, -16.5, 0.25, 0.62, "Walk", 0.9), // lion cub (leoncillo)
  spawnAnimal("Cachorro", -2.86,0,-16.67,.27,.49,"Idle",1.2),
  spawnAnimal("Leona", -1.39,0,-17.18,-.2,.79,"Idle",.4),
];
const warHorse = spawnAnimal("Caballo", -1.8, 0, -15.2, 1.7, 1.05, "Idle", 0.0);
const wildOstrich = spawnAnimal("Avestruz", 1.5, 0, -15.6, -1.5, 1.0, "Graze", 0.3);
const wildFoal = spawnAnimal("Asna", -.45,0,-8,.83,.68,"Graze");
const soaringEagle = spawnAnimal("Aguila", 0, 5.2, -18, 0, 1.15, "Flight", 0.0);
const ravensPair = [
  spawnAnimal("Cuervo", -1.4, 2.8, -14.5, 0.4, 1.0, "Flight", 0.0),
  spawnAnimal("Cuervo", 1.8, 3.3, -16.0, -0.8, 0.92, "Flight", 0.45),
];
// A walking animal circles its pasture at the speed of its own stride
function moveAnimal(f, dt) {
  const order = f.order;
  let clip = order?.clip || f.defaultClip;
  if (order?.flee === 0) clip = "Idle";
  if (order?.flee !== undefined) {
    // driven off by raiders: along its heading
    const d = GAIT[f.species] * 3 * order.flee;
    f.obj.rotation.y = order.face;
    f.obj.position.set(
      f.basePos.x + Math.sin(order.face) * d,
      0,
      f.basePos.z + Math.cos(order.face) * d,
    );
  } else if (order) {
    f.obj.rotation.y += shortAngleDist(f.obj.rotation.y, order.face) * (1 - Math.exp(-5 * dt));
  } else if (clip === "Walk") {
    f.travel = offline ? time : f.travel + dt;
    const r = 0.9 + f.scale;
    const a = f.baseRot + (GAIT[f.species] * f.scale * f.travel) / r;
    f.obj.position.set(
      f.basePos.x + Math.sin(a) * r,
      0,
      f.basePos.z + Math.cos(a) * r,
    );
    f.obj.rotation.y = a + Math.PI / 2;
  } else {
    f.obj.position.copy(f.basePos);
    f.obj.rotation.y = dt
      ? f.obj.rotation.y + shortAngleDist(f.obj.rotation.y, f.baseRot) * (1 - Math.exp(-3 * dt))
      : f.baseRot;
  }
  f.obj.position.y = groundY(f.obj.position.x, f.obj.position.z) + f.basePos.y;
  f.model.visible = inView(f.obj, 3.2 * f.scale);
  if (f.model.visible) setDetail(f);
  if (f.model.visible)
    play(f.rig, clip, order?.flee !== undefined ? dt * 3 : dt, 0, f.phase);
}
const riverBehemoth = spawnAnimal("Behemot", 6.2, 0, -12.8, -1.9, 1.28, "Idle", 0.0);

// Ostrich eggs in the sand (Job 39:14 / RV09 39:17: "desampara en la tierra sus huevos, y sobre el polvo los calienta")
const ostrichNest = new T.Group();
for (const [ex, ez] of [
  [0, 0],
  [0.16, 0.08],
  [-0.14, 0.12],
  [0.05, -0.15],
]) {
  const egg = new T.Mesh(
    new T.SphereGeometry(0.085, 12, 10),
    new T.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.55 }),
  );
  egg.scale.y = 1.28;
  egg.position.set(ex, 0.09, ez);
  egg.castShadow = true;
  ostrichNest.add(egg);
}
ostrichNest.position.set(1.15, 0, -14.8);
ostrichNest.visible = false;
scene.add(ostrichNest);

// Soft contact shadows + footstep dust
const glow = document.createElement("canvas");
glow.width = glow.height = 128;
const ctx = glow.getContext("2d"),
  grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
grad.addColorStop(0, "#ffffff");
grad.addColorStop(0.22, "#fffbd366");
grad.addColorStop(1, "#ffcb6600");
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 128, 128);
const glowTex = new T.CanvasTexture(glow);

const shadowMat = new T.MeshBasicMaterial({
  map: glowTex,
  transparent: true,
  color: 0x100500,
  opacity: 0.58,
  depthWrite: false,
});
const shadowGeo = new T.PlaneGeometry(1.55, 1.65).rotateX(-Math.PI / 2);
function addShadow(target, size = 1) {
  const shadow = new T.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.014;
  shadow.scale.setScalar(size);
  target.add(shadow);
  return shadow;
}
const jobShadow = addShadow(job);
addShadow(goat);
addShadow(calf);
const SHADOW_SIZE = { Oveja: 0.8, Leon: 1, Leona: 1, Cachorro: 1, Behemot: 2.4, Avestruz: 0.8 };
for (const f of allFauna)
  if (f.species !== "Aguila" && f.species !== "Cuervo")
    f.shadow = addShadow(f.obj, SHADOW_SIZE[f.species] || 1.5);

const halo = new T.Sprite(
  new T.SpriteMaterial({
    map: glowTex,
    blending: T.AdditiveBlending,
    depthWrite: false,
  }),
);
halo.material.opacity = 0.38;
halo.position.set(0, 1.7, 0.21);
halo.scale.setScalar(1.15);
god.updateMatrixWorld(true);
god.add(halo);
god.getObjectByName("head")?.attach(halo);

const dust = Array.from({ length: 140 }, () =>
  mesh(rock, 0xffdb9b, 0, 0, 0, 0.04, 0.025, 0.06, false),
);

// Altar rising incense/holocaust smoke & embers (Job 1:5, 42:8)
const altarSparks = Array.from({ length: 24 }, () => {
  const m = mesh(rock, 0xff8a33, 0, -5, 0, 0.035, 0.035, 0.035, false);
  m.material.transparent = true;
  m.material.opacity = 0.7;
  return m;
});

const stepPuffs = Array.from({ length: 14 }, () => {
  const m = mesh(rock, 0xd8a87c, 0, -5, 0, 0.06, 0.04, 0.06, false);
  m.material.transparent = true;
  m.material.opacity = 0;
  return { mesh: m, life: 0, vx: 0, vz: 0 };
});
let puffCursor = 0,
  stepTimer = 0;
function spawnFootstep(pos, runFactor) {
  const p = stepPuffs[puffCursor];
  puffCursor = (puffCursor + 1) % stepPuffs.length;
  const side = (puffCursor % 2 ? 1 : -1) * 0.14;
  p.mesh.position.set(
    pos.x + Math.cos(job.rotation.y) * side,
    0.04,
    pos.z - Math.sin(job.rotation.y) * side,
  );
  p.life = 1;
  const s = 0.05 + 0.04 * runFactor;
  p.mesh.scale.set(s, s * 0.65, s);
  p.vx = (Math.random() - 0.5) * 0.35;
  p.vz = (Math.random() - 0.5) * 0.35;
}

const marker = mesh(
  new T.OctahedronGeometry(),
  0xffe4a2,
  0,
  1,
  0,
  0.16,
  0.36,
  0.16,
  false,
);
// "¿Quién puso su piedra angular?" (38:4-6): courses of stone that settle one after another
const foundation = new T.Group();
foundation.scale.setScalar(.63);
foundation.position.set(0,-3.18,0);
for (let i = 0; i < 18; i++) {
  const row = i < 8 ? 0 : i < 14 ? 1 : 2,
    k = row === 0 ? i : row === 1 ? i - 8 : i - 14,
    wide = [4, 3, 2][row];
  const stone = mesh(new T.BoxGeometry(1, 1, 1), [0x8f7259, 0x7b6350, 0xa58a6d][i % 3], 0, 0, 0, 1.12, 0.58, 1.02);
  stone.userData = { x: ((k % wide) - (wide - 1) / 2) * 1.18, y: 0.29 + row * 0.6, z: (Math.floor(k / wide) - 0.5) * 1.08, turn: i };
  foundation.add(stone);
}

const audio = document.createElement("audio"),
  keys = new Set(),
  modal = $("dialog"),
  sub = $("#subtitles"),
  next = $("#next"),
  touchUi = $("#touch");
document.body.append(audio);

const saveKey = "uz.bll.job";
// A finished book (42) is kept: before, it was discarded and the story was told again from chapter 1.
const saved = Number(
  localStorage.getItem(saveKey) ?? localStorage.getItem("uz.rv1909.job"),
);
let index =
    Number.isInteger(saved) && saved >= 0 && saved <= story.length ? saved : 0,
  mode = "title",
  first = false,
  yaw = 0,
  pitch = -0.15,
  facing = Math.PI,
  turnRate = 0,
  moveMag = 0,
  vy = 0,
  time = 0,
  elapsed = 0,
  runBlend = 0;

$("progress").value = index;
const station = () => index >= 1 && index < 37 ? 1 : index % 5;
const chapter = () => Math.min(index + 1, story.length);
const resumingOpening = () => index === 0 && Number(localStorage.getItem(saveKey + ".verse")) > 0;
const intact = () => index === 0 || index === story.length;
if (index === 0) job.position.set(0, 0, 4);
else if (index === story.length) job.position.set(0, 0, -2);
else job.position.z = -4 * station();

const mourning = () =>
  [2, 3, 6, 7, 10, 16, 17, 19, 30].includes(chapter()) ||
  (chapter() === 1 && verse() >= 14 && verse() <= 20);
const whirlwind = () => [38, 39, 40, 41].includes(chapter());

let cueNumber = 0,
  lastSaved = 0;
const cue = () => tracks[index]?.cues[cueNumber] || [0, 0, "Narradora", "", 1];
const actor = () => (mode === "film" ? cue()[2] : "Narradora");
const verse = () => cue()[4];
const clockNow = () => (mode === "film" ? elapsed : 0);
const cueTime = () => clockNow() - cue()[0];
function verseSpan() {
  const own = tracks[index]?.cues.filter((c) => c[4] === verse());
  if (!own?.length) return [0, 1];
  return [own[0][0], own.at(-1)[1]];
}
const verseTime = () => clockNow() - verseSpan()[0];
const verseLength = () => verseSpan()[1] - verseSpan()[0];
// Second of the verse at which its k-th phrase begins; past the last one, the second at which the voice ends.
// The staging hangs from these, so that nothing is shown before it is said.
const beatCache = new Map();
function beat(k) {
  const key = index * 1000 + verse();
  if (!beatCache.has(key)) {
    const own = tracks[index].cues.filter((c) => c[4] === verse());
    beatCache.set(key, [...own.map((c) => c[0] - own[0][0]), own.at(-1)[1] - own[0][0]]);
  }
  const beats = beatCache.get(key);
  return beats[Math.min(k, beats.length - 1)];
}
const phrase = () => {
  let k = 0;
  while (verseTime() >= beat(k + 1) && beat(k + 1) > beat(k)) k++;
  return k;
};
// 1:15-17: the blade starts just after "Mataron a los criados" and lands on "a filo de espada"
const STRIKE = 0.35, LANDS = 0.865;
const strikeAt = () => beat(verse() === 15 ? 2 : 4) + STRIKE;
const boltAt = () => beat(1) + 0.45; // "Cayó del cielo un rayo"

// The narrator's note for the current verse: what is happening and what it means
function contextNote() {
  const d = direction[index];
  if (mode !== "film" || !d) return "";
  let note = d.context;
  for (const [v, text] of d.beats) if (v <= verse()) note = text;
  return note;
}

// ============================================================================
// ART DIRECTION: VERSE-ACCURATE VISUAL FOCUS & BIOME CHOREOGRAPHY
// ============================================================================
function sceneFocus() {
  if (mode !== "film") return "walk";
  const n = chapter(),
    v = verse(),
    sp = actor();

  const image=insert(n,v);
  if(image)return image;
  if (n === 1) {
    if (v === 1) return "estate_wide";
    if (v === 2) return "family";
    if (v === 3) return verseProgress() > .46 ? "service" : "estate_flocks";
    if (v === 4) return "banquet_house";
    if (v === 13) return "eldest";
    if (v === 5) return "altar";
    if (v <= 12) return "heaven";
    // Each messenger runs in and is seen before the disaster that he tells
    if ([14, 16, 17, 18].includes(v) && verseTime() < beat(1) - 0.12) return "messenger";
    if (v === 14 || v === 15) return "oxen_asses";
    if (v === 16) return "fire_sheep";
    if (v === 17) return "camels_raid";
    if (v === 18) return "eldest";
    if (v === 19) return "house_ruin";
    return "dialogue";
  }
  if (n === 2) return v <= 6 ? "heaven" : "dialogue";
  if (n === 4 && v >= 10 && v <= 11) return "lion";
  if (n === 6 && v >= 15 && v <= 20 && (v > 15 || verseTime() > beat(1) - 0.12)) return "wadi"; // dry brook & passing caravans
  if (n === 7 && v === 9) return "cloud";
  if (n === 7 && v === 10) return "abandoned";
  if (n === 7 && v === 12) return "leviathan";
  if (n === 7 && (v === 13 || v === 14)) return "dream";
  if (n === 7 && v === 6) return "loom"; // weaver's shuttle
  if (n === 8 && v >= 11 && v <= 13) return "river_reeds"; // papyrus without water
  if (n === 8 && (v === 14 || v === 15)) return "cobweb_house"; // spiderweb & fragile house
  if (n === 9 && v >= 8 && v <= 9) return "constellations";
  if (n === 9 && v === 25) return "eagle";
  if (n === 9 && v === 26) return "eagle_prey";
  if (n === 10 && v >= 8 && v <= 11) return "potter"; // hands shaping & destroying clay
  if (n === 12 && v >= 7 && v <= 10) return "beasts_birds";
  if (n === 13 && v >= 25 && v <= 28) return "moth_garment"; // driven leaf & moth-eaten cloth
  if (n === 14 && v >= 7 && v <= 9) return "sprout"; // the felled tree at the scent of water
  if (n === 15 && v === 33) return "eliphaz_blight";
  if (n === 16 && (v === 12 || v === 13)) return "shaken_arrows";
  if (n === 18 && v >= 7 && v <= 18) return "bildad_snare";
  if (n === 20 && v === 17) return "river_reeds";
  if (n === 20 && v >= 5 && v <= 26) return "zophar_venom";
  if (n === 21 && v >= 8 && v <= 12) return v === 10 ? "oxen_asses" : "children";
  if (n === 21 && v >= 24 && v <= 26) return "vessels_milk";
  if ((n === 5 && v === 10) || (n === 36 && v === 28)) return "snow_rain";
  if (n === 8 && v >= 16 && v <= 19) return "garden";
  if (n === 24 && v >= 6 && v <= 11) return "injustice_fields";
  if (n === 24 && v === 19) return "snow_drought";
  if ((n === 26 && v === 7) || (n === 38 && ((v >= 4 && v <= 7) || v===18))) return "earth";
  if (n === 26 && v === 10) return "horizon";
  if (n === 26 && v >= 7 && v <= 13) return v <= 9 ? "constellations" : "sea_doors";
  if (n === 28) {
    if(v===8 && verseProgress()<.69) return "lion";
    if (v <= 11) return "mine";
    if (v >= 15 && v <= 19) return "wisdom_gems";
    if (v === 14) return "sea_doors";
    if (v >= 25 && v <= 26) return "wind_measure";
  }
  if (n === 29 && v >= 3 && v <= 6) return "lamp_blessing";
  if (n === 29 && ((v >= 7 && v <= 17) || (v >= 23 && v <= 25))) return "city_gate";
  if (n === 30 && (v === 14 || v === 15)) return "breach_ruin";
  if (n === 37 && v === 8) return "beast_dens";
  if ((n === 36 && v >= 27) || n === 37)
    return cueNumber % 3 === 2 ? "dialogue" : "storm_clouds";

  if (n === 38) {
    if (v >= 8 && v <= 11) return "tide";
    if (v === 14) return "clay_seal";
    if (v >= 12 && v <= 15) return "dawn";
    if (v === 16 || v === 17) return "depths";
    if (v >= 25 && v <= 27) return "desert_channel";
    if (v >= 28 && v <= 30) return "ice_waters";
    if (v >= 22 && v <= 24) return "snow_rain";
    if (v >= 31 && v <= 33) return "constellations";
    if (v >= 34 && v <= 38) return "storm_clouds";
    if (v >= 39 && v <= 40) return "lion";
    if (v === 41) return "raven";
    return "whirlwind_god";
  }
  if (n === 39) {
    if (v <= 4) return "ibex";
    if (v <= 8) return "wild_ass";
    if (v <= 12) return "wild_ox";
    if (v <= 18) return "ostrich";
    if (v <= 25) return "war_horse";
    return "eagle";
  }
  if (n === 40) return v >= 15 ? "behemoth" : "whirlwind_god";
  if (n === 41) return GOD_ANSWERS.includes(v) ? "whirlwind_god" : "leviathan";
  if (n === 42) {
    if (v <= 7) return "whirlwind_god";
    if (v <= 9) return "altar";
    if (v === 10) return "dialogue";
    if (v === 11) return "banquet_house";
    if (v === 12) return "restored_flocks";
    if (v <= 15) return "family";
    if (v === 16) return "generations";
    return "estate_wide";
  }
  return "dialogue";
}

const seek = $("#seek");
sub.checked = localStorage.subtitles !== "off";
const voiceLang=$("#voiceLang"), textLang=$("#textLang");
for(const select of [voiceLang,textLang]){
  select.value=!offline && localStorage[select.id]==="en"?"en":"es";
}
const names={Narradora:"Narrator",Esposa:"Wife",Mensajero:"Messenger",Dios:"God","Satanás":"Satan",Elifaz:"Eliphaz",Bildad:"Bildad",Zofar:"Zophar","Eliú":"Elihu"};
const spoken=()=>voiceLang.value==="en"?english:tracks;
const audioFile=()=> (spoken()===english?"English":"Line")+index+".mp3";
// Keep the original blocking clock even when the translation has fewer phrases.
const spans=new WeakMap();
function ranges(track){
  if(!spans.has(track)){
    const rows=[];
    for(const c of track.cues){
      const v=c[4];
      if(!rows[v]) rows[v]={start:c[0],cues:[]};
      rows[v].cues.push(c);
      rows[v].end=c[1];
    }
    spans.set(track,rows);
  }
  return spans.get(track);
}
function translateTime(t,from,to){
  if(from===to)return t;
  const v=from.cues.findLast(c=>c[0]<=t)?.[4]||1;
  const a=ranges(from)[v], b=ranges(to)[v];
  return b.start+Math.min(1,(t-a.start)/Math.max(.001,a.end-a.start))*(b.end-b.start);
}
const visualClock=()=>offline?elapsed:translateTime(audio.currentTime,spoken()[index],tracks[index]);
function loadVerse(v,play){
  const dest=ranges(spoken()[index])[v].start;
  audio.pause();
  audio.onloadedmetadata=null;
  audio.src=audioFile();
  audio.currentTime=dest+.005;
  cueNumber=tracks[index].cues.findIndex(c=>c[4]===v);
  elapsed=visualClock();
  lastSaved=0;
  localStorage.setItem(saveKey,String(index));
  $("progress").value=index;
  caption();
  if(play) audio.play().catch(()=>{});
}
voiceLang.onchange=()=>{
  localStorage.voiceLang=voiceLang.value;
  if(mode==="film")loadVerse(verse(),false);
};
textLang.onchange=()=>{localStorage.textLang=textLang.value;caption();};
function caption() {
  $("#transport").hidden = mode !== "film";
  $("p").hidden = mode !== "film" || !sub.checked;
  if (mode !== "film") return;
  const cues = tracks[index].cues;
  const t = visualClock();
  while (cueNumber > 0 && cues[cueNumber][0] > t) cueNumber--;
  while (cueNumber + 1 < cues.length && cues[cueNumber + 1][0] <= t)
    cueNumber++;
  const en=textLang.value==="en";
  const clock=en?translateTime(t,tracks[index],english[index]):t;
  const [start,end,speaker,line]=en?english[index].cues.findLast(c=>c[0]<=clock)||english[index].cues[0]:cue();
  const words = line.split(" ");
  const pages = [""];
  for (const word of words) {
    if ((pages.at(-1) + word).length > 111) pages.push("");
    pages[pages.length - 1] += word + " ";
  }
  const page = Math.max(
    0,
    Math.min(
      pages.length - 1,
      Math.floor(((clock - start) / Math.max(end - start, 0.01)) * pages.length),
    ),
  );
  const text = (en?names[speaker]||speaker:speaker) + " · " + pages[page].trim();
  if ($("p").textContent !== text) $("p").textContent = text;
  $("#pause").textContent = audio.paused ? "Reanudar" : "Pausa";
  if (Number.isFinite(audio.duration)) {
    seek.max = audio.duration;
    seek.value = audio.currentTime;
  }
  // Update goal & header synchronously when verse changes during pause/seek
  $("#goal").textContent =
    "Job " + chapter() + ":" + verse() + "  ·  " + actor();
  if (!offline && lastSaved !== verse()) {
    lastSaved = verse();
    localStorage.setItem(saveKey + ".verse", verse());
  }
}

function moveVerse(delta) {
  const cues = tracks[index].cues;
  const target=verse()+delta;
  if(target<1 || target>cues.at(-1)[4]){
    if(index+delta<0 || index+delta>=tracks.length)return;
    const play=!audio.paused;
    index+=delta;
    loadVerse(delta>0?1:tracks[index].cues.at(-1)[4],play);
    return;
  }
  audio.currentTime=ranges(spoken()[index])[target].start+.005;
  caption();
}
function toggleVoice() {
  if (audio.paused) audio.play().catch(() => {});
  else audio.pause();
}
$("#pause").onclick = toggleVoice;
$("#previous").onclick = () => moveVerse(-1);
$("#forward").onclick = () => moveVerse(1);
seek.oninput = () => {
  audio.currentTime = Number(seek.value);
  caption();
};
audio.ontimeupdate = caption;
audio.onended = () => {
  if (mode === "film" && audio.ended) finishChapter();
};
let resumeOnClose = false;
sub.onchange = () => {
  localStorage.subtitles = sub.checked ? "on" : "off";
  caption();
};
function panel() {
  resumeOnClose = !audio.paused;
  keys.clear();
  audio.pause();
  if (wind) wind.gain.gain.setTargetAtTime(0, wind.ctx.currentTime, 0.1);
  modal.showModal();
  modal.scrollTop = 0;
}
modal.onclose = () => {
  if (resumeOnClose && mode === "film" && !audio.ended)
    audio.play().catch(() => {});
};
$("#settings").onclick = panel;

// Every chapter of the book, to go straight to it
const chapters = $("#chapters");
const paused = () => modal.open || chapters.open;
$("#index").onclick = () => {
  resumeOnClose = !audio.paused;
  keys.clear();
  audio.pause();
  if (wind) wind.gain.gain.setTargetAtTime(0, wind.ctx.currentTime, 0.1);
  $("#chapterList").replaceChildren(...story.map((part, i) => {
    const item = document.createElement("li"), button = document.createElement("button");
    button.textContent = `${i + 1}. ${part[3]}`;
    button.setAttribute("aria-current", String(i === index));
    button.onclick = () => {
      resumeOnClose = false;
      chapters.close();
      openChapter(i);
    };
    item.append(button);
    return item;
  }));
  chapters.showModal();
  chapters.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center" });
};
chapters.onclose = modal.onclose;
function openChapter(i) {
  audio.onloadedmetadata = null;
  localStorage.removeItem(saveKey + ".verse");
  localStorage.setItem(saveKey, String(i));
  $("progress").value = index = i;
  lastSaved = 0;
  first = false;
  yaw = 0;
  pitch = -0.15;
  mode = "walk"; // from here, advance() enters the scene
  advance();
}


function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}
$("#fullscreen").onclick = toggleFullscreen;

const distance = () =>
  Math.hypot(job.position.x, job.position.z + 4 * station());
const roaming = () => mode === "walk" || mode === "end";
function restart() {
  for (const key of [saveKey, saveKey + ".verse", saveKey + ".seen", "uz.rv1909.job"])
    localStorage.removeItem(key);
  location.reload();
}
function finishChapter() {
  if (mode !== "film") return; // "ended" and a key press may both arrive: a chapter closes once
  audio.pause();
  audio.onloadedmetadata = null;
  lastSaved = 0;
  localStorage.removeItem(saveKey + ".verse");
  cueNumber = 0;
  $("progress").value = ++index;
  localStorage.setItem(saveKey, String(index));
  mode = index === story.length ? "end" : "walk";
  keys.clear();
  if (index < story.length) return advance();
  job.position.set(0, 0, -2);
  yaw = 0;
  pitch = -0.15;
  facing = Math.PI;
  caption();
}
function advance() {
  if (paused()) return;
  if (mode === "film") {
    finishChapter();
    return;
  }
  if (mode === "title" && intact() && !resumingOpening()) {
    // Before the trial and after it, Job walks through his estate first
    mode = index ? "end" : "walk";
    keys.clear();
    caption();
    return;
  }
  if (mode === "end") return;
  {
    cueNumber = 0;
    unlockWind();
    deed = null;
    const resume = Number(localStorage.getItem(saveKey + ".verse"));
    mode = "film";
    elapsed = 0;
    vy = 0;
    moveMag = 0;
    job.position.set(0, 0, -station() * 4);
    audio.src = audioFile();
    if (index === 0)
      for (const who of Object.keys(FILES)) if (/^(M|Banda|Pastor|Ayudante)/.test(who)) figure(who);
    if (resume > 1)
      audio.onloadedmetadata = () => {
        audio.currentTime =
          spoken()[index].cues.find((c) => c[4] === resume)?.[0] || 0;
        audio.onloadedmetadata = null;
      };
    audio.play().catch(() => {});
  }
  caption();
}
// One key for everything: help Job do what is at hand, or enter the next scene
function act() {
  if (paused()) return;
  if (!roaming()) return advance();
  if (deed) return;
  const spot = nearSpot();
  if (spot) return doDeed(spot);
  if (mode === "walk" && index && distance() <= 1.5) advance();
}
next.onclick = () => {
  next.blur();
  act();
};
$("#begin").onclick = () => {
  $("#begin").blur();
  if (mode === "end") restart();
  else if (mode === "walk" && !index) advance();
};
next.disabled = false;

function triggerJump() {
  if (roaming() && !deed && vy === 0) vy = 5;
}

onkeydown = (e) => {
  if (paused() || e.repeat) return;
  if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  if (mode === "film" && e.code === "Space") {
    toggleVoice();
    return;
  }
  if (mode === "film" && ["ArrowLeft", "ArrowRight"].includes(e.code)) {
    moveVerse(e.code === "ArrowLeft" ? -1 : 1);
    return;
  }
  keys.add(e.code);
  if (e.code === "KeyE") act();
  if (e.code === "KeyF") toggleFullscreen();
  if (roaming() && e.code === "KeyV") first = !first;
  if (e.code === "Space") triggerJump();
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();

for (const btn of document.querySelectorAll("#touch [data-key]")) {
  const code = btn.dataset.key;
  const press = (e) => {
    e.preventDefault();
    keys.add(code);
  };
  const release = (e) => {
    e.preventDefault();
    keys.delete(code);
  };
  btn.addEventListener("pointerdown", press);
  btn.addEventListener("pointerup", release);
  btn.addEventListener("pointercancel", release);
  btn.addEventListener("pointerleave", release);
}
for (const btn of document.querySelectorAll("#touch [data-tap]")) {
  btn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (btn.dataset.tap === "Space") triggerJump();
    if (btn.dataset.tap === "KeyE") act();
    if (btn.dataset.tap === "KeyV" && roaming()) first = !first;
  });
}

let dragPointer = null,
  lastPX = 0,
  lastPY = 0;
let orbit = 0, elevation = 0, shotKey = "";
renderer.domElement.addEventListener("contextmenu", e => e.preventDefault());
renderer.domElement.addEventListener("pointerdown", (e) => {
  if (e.button === 2) {
    e.preventDefault();
    renderer.domElement.setPointerCapture(e.pointerId);
  }
  if (dragPointer === null) {
    dragPointer = e.pointerId;
    lastPX = e.clientX;
    lastPY = e.clientY;
  }
});
window.addEventListener("pointerup", (e) => {
  if (e.pointerId === dragPointer) dragPointer = null;
});
window.addEventListener("pointercancel", (e) => {
  if (e.pointerId === dragPointer) dragPointer = null;
});
renderer.domElement.addEventListener("pointermove", (e) => {
  if (paused()) return;
  if (mode === "film" && (e.buttons & 2)) {
    orbit -= e.movementX * .005;
    elevation = T.MathUtils.clamp(elevation + e.movementY * .004, -.5, .65);
  }
  if (!roaming()) return;
  if (e.buttons || e.pointerId === dragPointer) {
    const dx = e.movementX ?? e.clientX - lastPX;
    const dy = e.movementY ?? e.clientY - lastPY;
    lastPX = e.clientX;
    lastPY = e.clientY;
    yaw -= dx * 0.005;
    pitch = T.MathUtils.clamp(pitch - dy * 0.005, -0.8, 0.75);
  }
});

function shortAngleDist(a, b) {
  const da = (b - a) % (Math.PI * 2);
  return ((2 * da) % (Math.PI * 2)) - da;
}

// ============================================================================
// CAST: who is present, where, facing whom and doing what, for every verse
// ============================================================================
const FILES = {
  Servicio: ["Siervo",1], Pastor: ["Siervo",.96,0xffbd86], Ayudante: ["Siervo",1.04,0x99ccff],
  // the Sabeans (1:15) are the first band; the Chaldeans (1:17) come in three
  ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => ["Banda" + (i + 1),
    ["Saqueador", [1.04, 0.99, 1.02][i % 3], [0xd88a72, 0x8fa6c4, 0xd9b566][Math.floor(i / 3)]]])),
  Nieta: ["Hija",.84,0xe1c892], Nieto: ["Hijo",.87,0x86beda],
  Bisnieta: ["Infante",.72,0xeb9ed5], Bisnieto: ["Infante",.75,0x80ccbb],
  Pequeño: ["Infante",.61], Menor: ["Infante",.52,0x97efcb],
  Elifaz: ["Elifaz", 0.98],
  Bildad: ["Bildad", 1.045],
  Zofar: ["Zofar", 0.95],
  Eliú: ["Eliu", 1],
  Esposa: ["Esposa", 0.94],
  Satanás: ["Satanas", 1.06],
  M1: ["Mensajero", 1],
  M2: ["Mensajero", 0.96, 0xb8c8e8],
  M3: ["Mensajero", 1.03, 0xe8b090],
  M4: ["Mensajero", 0.98, 0xb0c890],
  Hijo1: ["Hijo", 1],
  Hijo2: ["Hijo", 0.94, 0x8fc9a8],
  Hijo3: ["Hijo", 0.97, 0xe0a0b0],
  Hija1: ["Hija", 0.95],
  Hija2: ["Hija", 0.9, 0xf0a878],
  Hija3: ["Hija", 0.92, 0xb8d890],
};
const voiceOf = (who) => (/^M\d/.test(who) ? "Mensajero" : who);
const figures = {};
const gestures = (await Promise.all(["Gestos", "Mensajero", "Satanas", "Siervo"].map(glb))).flatMap(({ animations }, i) =>
  animations.filter((a) => [/./, /^Scoop$/, /^Tempt$/, /^Drink$/][i].test(a.name)));
const gesture = (name) => gestures.find((a) => a.name === name);
gestures.push(...[["Lap", "Drained"], ["Haul", "Bearing"]].map(([from, name]) => Object.assign(gesture(from).clone(), { name })));
function figure(who) {
  if (figures[who]) return figures[who];
  const [file, scale, dye] = FILES[who];
  const root = new T.Group();
  root.scale.setScalar(scale);
  root.visible = false;
  scene.add(root);
  addShadow(root);
  const fig = (figures[who] = { who, root, rig: null, phase: 0, crowd: /^Banda/.test(who) });
  fig.phase = Object.keys(figures).length * 1.37;
  fig.loading = glb(file).then((gltf) => {
    const model = prepareModel(SkeletonUtils.clone(gltf.scene));
    if (dye)
      model.traverse((o) => {
        if (o.material?.name.startsWith("Tela")) {
          o.material = o.material.clone();
          o.material.color.multiply(new T.Color(dye));
        }
      });
    if (file === "Infante") model.getObjectByName("head")?.scale.setScalar(1.22);
    root.add(model);
    fig.model = model;
    // the whole cast shares one skeleton, so the servants also know the gestures of the library and of the others
    fig.rig = createActorRig(model, /^(Siervo|Mensajero|Hija)$/.test(file) ? [...gltf.animations, ...gestures] : gltf.animations);
  });
  return fig;
}

const HEAVEN = 34; // the council is staged on its own floor of cloud, far above the valley
const towards = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const atTable = (lx, lz) => {
  const { x, z } = props.mesa.position,
    r = props.mesa.rotation.y;
  return [
    x + lx * Math.cos(r) + lz * Math.sin(r),
    z - lx * Math.sin(r) + lz * Math.cos(r),
  ];
};
const SEATS = { Elifaz: [1.55, -0.55], Bildad: [-1.6, -0.5], Zofar: [-2.35, -1.75] };

const verseProgress = () => verseTime() / Math.max(.01, verseLength());
function lookOfJob() {
  if (roaming() || mode === "title")
    return intact() ? "Job" : index === 1 ? "JobDuelo" : "JobLlagas";
  const n = chapter(),
    v = verse();
  if (n === 42 && v >= 16) return "JobAnciano";
  if (n === 1 && v === 20) return verseTime() < beat(2) - 0.5 ? "Job" : verseTime() < beat(3) - 0.2 ? "Corte" : "JobDuelo";
  if (n === 1) return v > 20 ? "JobDuelo" : "Job";
  if (n === 2) return v < 7 || (v === 7 && verseTime() < 1.5) ? "JobDuelo" : "JobLlagas";
  if (n === 29 && ["city_gate", "lamp_blessing"].includes(sceneFocus())) return "Job";
  return n === 42 && v >= 10 ? "Job" : "JobLlagas";
}

// 2:12. The friends' mourning is one long gesture; its clock waits for each phrase of the narrator
const MOURN = 271 / 30;
function mourned() {
  const vt = verseTime();
  const marks = [[0, 0], [beat(1) - 0.2, 0.17], [beat(2) - 0.35, 0.45], [beat(2) + 0.25, 0.5], [beat(2) + 1.0, 0.57], [beat(3) - 0.5, 0.68], [beat(3) + 0.7, 0.77], [beat(3) + 1.4, 0.85], [beat(4) + 1.3, 1]];
  for (let i = 1; i < marks.length; i++)
    if (vt < marks[i][0]) return T.MathUtils.mapLinear(Math.max(0, vt), marks[i - 1][0], marks[i][0], marks[i - 1][1], marks[i][1]);
  return 1;
}
const SHAVE = 106 / 30, TEAR = 112 / 30;
const tearing = () => verseTime() - (beat(1) - 1.0); // the cloth gives way on "se rasgó la ropa"
const shaving = () => (mode === "film" && chapter() === 1 && verse() === 20 && lookOfJob() === "Corte" ? verseTime() - (beat(2) - 0.5) : -1);
// Shapes of the body that belong to an action: torn cloth, closed fists and shorn hair
function bodyShapes(who) {
  const step = T.MathUtils.smoothstep;
  if (who === "Job" && mode === "film" && chapter() === 1 && verse() === 20) {
    const u = tearing() / TEAR;
    if (lookOfJob() === "Job") return { Rip: step(u, 0.4, 0.54), Grip: step(u, 0.12, 0.2) * (1 - step(u, 0.68, 0.78)) };
    return { Shorn: step(shaving() / SHAVE, 0.12, 0.85) };
  }
  if(who==="Servicio" && mode==="film"){
    if(figures.Servicio?.rig?.clip==="Sleep")return {lids:1};
    if(figures.Servicio?.rig?.clip==="Lie")return {lids:T.MathUtils.smoothstep(verseTime(),2.9,3.7)*.999+.001};
    if(figures.Servicio?.rig?.clip==="Receive" && chapter()===15)return {alarm:T.MathUtils.smoothstep(verseProgress(),.46,.58)};
    if(figures.Servicio?.rig?.clip==="Ache" && chapter()===15)return {alarm:.63};
  }
  if(who==="Servicio" && chapter()===28 && ["Quarry","Torch"].includes(figures.Servicio?.rig?.clip))return {Grip:1};
  if (SEATS[who]) {
    if (mode === "film" && chapter() === 2 && verse() === 12) {
      const u = mourned();
      return { Rip: step(u, 0.5, 0.56), Grip: Math.max(step(u, 0.44, 0.48) * (1 - step(u, 0.57, 0.61)), step(u, 0.73, 0.76) * (1 - step(u, 0.83, 0.85))),
        lids: Math.max(step(u,.135,.19)*(1-step(u,.4,.46)),step(u,.59,.66)*(1-step(u,.97,1))) };
    }
    // they sit with Job in the robes they tore, until he is restored
    const before = mode === "film" ? chapter() === 2 && verse() < 12 : false;
    return { Rip: before || chapter() === 42 || index === 42 ? 0 : 0.7 };
  }
  return {};
}
// Who stands where when the raiders strike: attacker and servant face each other within reach of the blade
const REACH = 1.12;

function blocking() {
  const cast = [];
  let hero = null;
  const put = (who, x, z, face, clip = "Idle", clock = 0, y = 0) =>
    cast.push({ who, x, y, z, face, clip, clock });
  const lead = (x, z, face, clip = "Idle", clock = 0) =>
    (hero = { x, z, face, clip, clock });
  const table = (who, lx, lz, clip) => {
    const [x, z] = atTable(lx, lz),
      [tx, tz] = atTable(lx * 0.3, 0);
    if (who === "Job") lead(x, z, towards(x, z, tx, tz), clip);
    else put(who, x, z, towards(x, z, tx, tz), clip);
  };
  const friends = (z, speaker, clip = "Sit") => {
    for (const [who, [x, dz]] of Object.entries(SEATS))
      put(who, x, z + dz, towards(x, dz, 0, who === "Zofar" ? -1.1 : -1.9), who === speaker ? "SitSpeak" : clip);
  };
  const Z = -4 * station();
  const service = mode === "film" ? sceneFocus() : "walk";
  if ((roaming() && intact()) || service === "service" || (service === "banquet_house" && chapter() === 1)) {
    // Two staggered trips through the doorway to the near end of the table.
    for (const [i,who] of ["Servicio","Ayudante"].entries()) {
      const step = ((service === "service" ? verseTime()-4 : time) + 12 + 6*i) % 12;
      const k = Math.min(1,step/4,(12-step)/4);
      // Round the bench instead of crossing the tabletop.
      const route = [[7.2,-15.5],[6.9,-13.1],[5.95,-10.55],atTable(.75-i*1.35,1.04)];
      const leg = Math.min(2,Math.floor(3*k));
      const [a,b] = route[leg], [c,d] = route[leg+1];
      const x = T.MathUtils.lerp(a,c,k*3-leg), z = T.MathUtils.lerp(b,d,k*3-leg);
      const angle = step < 4 ? towards(a,b,c,d) : step <= 8 ? towards(x,z,4.1,-12.6) : towards(c,d,a,b);
      put(who,x,z,angle,step >= 4 && step <= 8 ? "Serve" : "Walk");
    }
    const k = Math.min(1,(1-Math.cos(time*.55))*.75);
    put("Pastor",-4.3-2.15*k,-5.6, k===1 || Math.sin(time*.55)>0 ? -1.7 : 1.44,k===1 ? "Serve" : "Walk");
  }

  if (mode !== "film") {
    if (intact()) {
      const busy = deed?.spot.id;
      put("Esposa", -2.5, 0.9, Math.PI / 2);
      if (index === 0) {
        table("Hijo1", -0.7, -0.95, busy === "hijos" ? "SitSpeak" : "Sit");
        table("Hija1", 0.05, -0.95, "SitSpeak");
        table("Hijo2", 0.8, -0.95, "Sit");
        table("Hija2", -1.75, 0, "Sit");
      } else {
        table("Hijo1", -0.7, -0.95, busy === "hijos" ? "SitSpeak" : "Sit");
        table("Hijo2", 0.8, -0.95, "Sit");
        put("Hija1", 3.0, 0.7, -Math.PI / 2, busy === "hijas" ? "Speak" : "Idle");
        put("Hija2", 3.2, 1.5, -Math.PI / 2 - 0.3);
        put("Hija3", 3.4, 2.3, -Math.PI / 2 - 0.5);
      }
      put("M1", 2.9, -10.2, towards(2.9, -10.2, 5, -8.6), busy === "siervo" ? "Speak" : "Idle");
    } else if (index === 1) put("Esposa", -2.5, 0.9, Math.PI / 2, "Lament");
    else {
      friends(Z);
      if (index >= 31 && index < 37) put("Eliú", 2.2, Z - 1.7, towards(2.2, -1.7, 0, 0), "Contemplate");
    }
    return { cast, hero };
  }

  const n = chapter(),
    v = verse(),
    sp = actor(),
    vt = verseTime(),
    focus = sceneFocus(),
    talk = (who, on, off) => (sp === who ? on : off);

  if (focus.startsWith("image_")){
    staging(n,v,T.MathUtils.clamp(verseProgress(),0,1),vt,put,lead);
    return {cast,hero};
  }
  if(n===18&&v===15)put("M1",1.78-1.25*verseProgress(),-8.17,-1.5,"Walk");
  if(n===18&&v===18)put("Servicio",0,-7.4-2.28*verseProgress(),Math.PI,"Walk");
  if (focus === "children") {
    put("Hijo1",-1,-2,.65,"Speak");
    put("Hija1",.82,-2,-.55,"Idle");
    for (const [i,who] of ["Pequeño","Menor"].entries()) {
      const a = elapsed * (v >= 11 ? 1.9 : .84) + Math.PI*i;
      put(who,1.35*Math.sin(a),-.6+.65*Math.cos(a),Math.atan2(1.35*Math.cos(a),-.65*Math.sin(a)),
        v >= 11 ? "Run" : "Walk", 0, v>=11 ? .015+.19*Math.max(0,Math.sin(2*a)) : 0);
    }
  }
  if (n === 1 && (focus === "oxen_asses" || focus === "camels_raid")) {
    const sabeans = focus === "oxen_asses", hit = strikeAt(), RUN = 3.2;
    // from: the direction they come from; they run until `arrive` and end at (x, z) looking along `face`
    const charge = (who, x, z, from, arrive, face, then = "Guard", clock = 0) => {
      const left = Math.max(0, arrive - vt), h = Math.hypot(...from);
      const course = towards(from[0], from[1], 0, 0);
      put(who, x + (from[0] / h) * RUN * left, z + (from[1] / h) * RUN * left,
        course + shortAngleDist(course, face) * T.MathUtils.smoothstep(vt, arrive - 0.35, arrive + 0.05), left ? "Run" : then, clock);
    };
    // the servant sees them come, raises an arm and falls when the blade arrives
    const servant = (who, x, z, side, late) => {
      const c = vt - hit - late;
      const alarm = v === 14 ? Infinity : sabeans ? 1.0 : beat(2);
      put(who, x, z, vt < alarm ? 0.4 : side * Math.PI / 2, c > -LANDS ? (c > 0 ? "Struck" : "Idle") : vt < alarm ? "Idle" : "Contemplate", c + 0.66 - LANDS);
    };
    if (sabeans) {
      servant("Pastor", 1.5, -7.5, -1, 0);
      servant("Ayudante", 3.7, -8.7, -1, 0.5);
      if (v === 15) {
        charge("Banda1", 1.5 - REACH, -7.5, [-0.3, -1], hit, Math.PI / 2, "Attack", vt - hit);
        charge("Banda2", 3.7 - REACH, -8.7, [-0.12, -1], hit + 0.5, Math.PI / 2, "Attack", vt - hit - 0.5);
        // the third goes after the herd
        const gone = Math.max(0, vt - beat(1) - 0.1), way = 1.15;
        if (!gone) charge("Banda3", 3.0, -10.6, [-0.1, -1], beat(1) + 0.1, way);
        else put("Banda3", 3.0 + 2.1 * gone * Math.sin(way), -10.6 + 2.1 * gone * Math.cos(way), way, "Run");
      }
      const flight = v === 15 ? Math.max(0, vt - beat(3) + 0.35) : 0;
      put("M1", -1.7 + 0.2 * flight, -5.6 + RUN * flight, flight ? 0.06 : 2.2, flight ? "Run" : v === 14 ? "Idle" : "Contemplate");
    } else {
      // three bands of three, from three sides (1:17)
      const ring = beat(2) - 0.9, away = -2.5;
      const gone = Math.max(0, vt - beat(3) - 0.15);
      [[[-1, 0.12], [-11.6, -12.4]], [[0.1, -1], [-6.4, -17.6]]].forEach(([from, [x, z]], b) => {
        for (let i = 0; i < 3; i++) {
          const who = "Banda" + (b * 3 + i + 1), side = (i - 1) * 1.5, h = Math.hypot(...from);
          const gx = x - (from[1] / h) * side + (from[0] / h) * 0.7 * (i % 2), gz = z + (from[0] / h) * side + (from[1] / h) * 0.7 * (i % 2);
          const lag = 0.25 * i;
          // once the herd moves they run along with it, on both flanks
          if (gone > lag) put(who, gx + 2.2 * (gone - lag) * Math.sin(away), gz + 2.2 * (gone - lag) * Math.cos(away), away, "Run");
          else charge(who, gx, gz, from, ring + lag, towards(gx, gz, -7, -13));
        }
      });
      servant("Pastor", -3.6, -10.2, 1, 0);
      servant("Ayudante", -1.6, -11.5, 1, 0.5);
      [[-3.6 + REACH, -10.2, 0, "Attack"], [-1.6 + REACH, -11.5, 0.5, "Attack"], [0.9, -9.7, 0.3, "Guard"]].forEach(([x, z, late, then], i) => {
        const who = "Banda" + (7 + i), start = [x + 2.6, z - 0.9 - 0.3 * i];
        if (vt < hit + late - 0.85) charge(who, ...start, [1, 0.3], ring + 0.2 * i, -Math.PI / 2);
        else charge(who, x, z, [2.6, -0.9 - 0.3 * i], hit + late, -Math.PI / 2, then, vt - hit - late);
      });
      const flight = Math.max(0, vt - beat(5) + 0.35);
      put("M3", -0.9 + 0.25 * flight, -7.6 + RUN * flight, flight ? 0.08 : -2.7, flight ? "Run" : "Contemplate");
    }
  }
  if (focus === "heaven") {
    // Two councils, two stagings: the accuser enters from the right, then from the left and closer
    const side = n === 1 ? 1 : -1;
    const from = [side * 4.6, 5.2],
      to = n === 1 ? [1.5, -0.4] : [-1.2, -1.7];
    const span = verseLength();
    let k = 1,
      clip = "Idle",
      face = towards(...to, 0, -7);
    if (v === (n === 1 ? 6 : 1)) {
      k = T.MathUtils.clamp(vt / Math.min(5, span), 0, 1);
      if (k < 1) {
        clip = "Walk";
        face = towards(...from, ...to);
      }
    } else if (n === 1 && v === 12 && sp === "Narradora" && cueNumber === tracks[index].cues.length - 1 - tracks[index].cues.toReversed().findIndex((c) => c[4] === 12)) {
      k = 1 - T.MathUtils.clamp(cueTime() / 5, 0, 1);
      clip = "Walk";
      face = towards(...to, ...from);
    }
    if (clip !== "Walk") clip = "Shield";
    put(
      "Satanás",
      T.MathUtils.lerp(from[0], to[0], k),
      T.MathUtils.lerp(from[1], to[1], k),
      face,
      clip,
      0,
      HEAVEN,
    );
    return { cast, hero };
  }

  if (focus === "whirlwind_god") {
    const x = 0,
      z = 1.2;
    if (n === 42)
      lead(x, z, Math.PI, v === 1 ? "Contemplate" : v === 6 ? "Worship" : "Pray");
    else if (n === 40 && v >= 3 && v <= 5) lead(x, z, Math.PI, "Contemplate");
    else lead(x, z, Math.PI, n === 38 && v <= 3 ? "Worship" : "Pray");
    if (n === 42 && v === 7) {
      hero = null;
      put("Elifaz", 0.1, 0.8, Math.PI, "Pray");
      put("Bildad", -1.4, 1.5, Math.PI, "Worship");
      put("Zofar", 1.6, 1.5, Math.PI, "Worship");
    }
    return { cast, hero };
  }
  if (focus === "estate_wide") {
    if (n === 1) lead(0, -2.6, Math.PI, "Idle");
    else {
      lead(0, -2.2, 0, v === 17 ? "Contemplate" : "Idle");
      if (v === 16) {
        put("Esposa", -0.85, -2.3, 0.1);
        put("Hijo1", 0.95, -2.5, -0.15);
        put("Hija1", 1.7, -2.3, -0.3);
        put("Hijo2", -1.7, -2.6, 0.25);
        put("Hija2", -2.4, -2.2, 0.35);
      }
    }
  }
  if (focus === "family") {
    const E = Math.PI / 2;
    lead(-1.9, -0.05, E, "Idle");
    put("Esposa", -1.9, 0.65, E);
    put("Hija1", -1.6, -0.8, E - 0.1);
    put("Hija2", -1.65, 1.35, E + 0.15);
    put("Hijo1", -2.1, -1.5, E - 0.2);
    put("Hijo2", -2.2, 2.05, E + 0.25);
    put("Hijo3", -2.75, 0.3, E);
    put("Hija3", -2.7, 1.05, E);
  }
  if (focus==="mine" && v<=11) {
    const lift = liftPose(vt);
    if (v===4) put("Servicio",lift.x,-9.93,.42,"Idle",0,lift.y);
    else if (v===3) {
      const k = verseProgress();
      put("Servicio",-3.15 + 1.35 * k,-10.9 + 1.2 * k,0.68,"Torch");
    }
    else if (![6,7,8].includes(v)) put("Servicio",-2.36,-9.93,-1.44,v===11?"Serve":"Quarry");
    if (v===1 || v===2) put("Ayudante",-4.76,-9.78,1.42,"Serve");
  }
  if (focus === "shaken_arrows") {
    lead(0, Z, Math.PI, v === 12 ? "Shaken" : "Lament", v === 12 ? verseProgress() * 6.0 : 0);
    friends(Z);
    return { cast, hero };
  }
  if (focus === "bildad_snare") {
    if (v < 11) {
      const caught = v >= 9;
      const walkU = v < 9 ? (v - 7 + verseProgress()) / 2 : 1;
      put(
        "Servicio",
        0,
        -9.8 + 1.85 * walkU,
        0,
        caught ? "Snared" : "Walk",
        v === 9 ? verseProgress() * 3.0 : 3.0,
      );
    } else if (v >= 11 && v <= 14) {
      const flee = verseProgress();
      put("Servicio", 0.3 * Math.sin(vt * 3), -9.2 + 1.6 * flee, 0.15, v === 12 || v === 13 ? "Fall" : "Run", vt);
    }
  }
  if (focus === "injustice_fields") {
    if (v === 6) {
      put("Servicio", -0.8 + 1.4 * verseProgress(), -8.55, 1.4, "Walk");
      put("Pastor", 0.9, -8.8, -1.2, "Serve");
    } else if (v === 7 || v === 8) {
      put("Servicio", -0.95, -9.25, -0.6, "Lament");
      put("Pastor", -1.45, -8.95, 0.4, "Pray");
    } else if (v === 9) {
      put("Esposa", -0.85, -8.8, 0.75, "Lament");
      put("Pequeño", -0.3 + 0.75 * Math.min(1, verseProgress() * 1.5), -8.6, 1.4 - 2.6 * T.MathUtils.smoothstep(verseProgress(), .62, .75), verseProgress() < .66 ? "Walk" : "Lament");
      put("Banda1", 1.15, -8.55, -1.45, "Guard");
    } else if (v === 10) {
      put("Servicio", -1.5 + 1.75 * verseProgress(), -8.35, 1.5, "Bearing");
      put("Banda1", 1.4, -8.75, -1.3, "Guard");
    }
  }
  if (focus === "lamp_blessing") {
    const k = verseProgress();
    const walkZ = v === 3 || v === 6 ? -0.6 - 2.1 * k : -1.6;
    lead(0, walkZ, Math.PI, v === 3 || v === 6 ? "Walk" : "Speak");
    if (v === 4 || v === 5) {
      put("Esposa", -0.95, -1.8, 1.1, "Idle");
      ["Hijo1", "Hija1", "Hijo2", "Hija2", "Hijo3", "Hija3"].forEach((who, i) => {
        const a = -1.15 + (i / 5) * 2.3;
        const rx = 1.65 * Math.sin(a),
          rz = -1.6 - 1.35 * Math.cos(a);
        put(who, rx, rz, towards(rx, rz, 0, -1.6), i % 2 ? "Speak" : "Idle");
      });
    }
  }
  if (focus === "breach_ruin") {
    lead(0, -6.2, Math.PI, "Lament");
    if (v === 14) {
      for (let i = 0; i < 3; i++) {
        const rush = Math.min(1, vt / 3.2);
        const bx = (i - 1) * 0.95,
          bz = -9.6 + 2.5 * rush;
        put("Banda" + (i + 1), bx, bz, towards(bx, bz, 0, -6.2), rush < 1 ? "Run" : "Attack", Math.max(0, vt - 2.6));
      }
    }
  }
  if (focus==="generations"){
    lead(0,0,0,"Share");
    put("Esposa",1.05,-.1,-.53,"SitSpeak");
    for(const [i,who] of ["Hijo1","Hija1","Hijo2","Hija2","Nieta","Nieto","Bisnieta","Bisnieto"].entries()){
      const side=i%2?1:-1, row=Math.floor(i/2);
      const x=side*[.72,1.56,2.23,1.72][row], z=[-1.55,-1.16,-.21,.95][row];
      put(who,x,z,towards(x,z,0,.65),i%3===0?"Speak":"Idle");
    }
    for(const [i,who] of ["Pequeño","Menor"].entries()){
      const side=i?1:-1, k=T.MathUtils.smoothstep(vt,.1+i*.46,3.9+i*.46);
      put(who,side*(3.6-3.25*k),2.6-1.76*k,towards(side*3.6,2.6,0,.56),k<1?"Run":"Idle");
    }
  }
  if (focus === "banquet_house" || focus === "service") {
    if (n === 1) {
      table("Hijo1", -0.7, -0.95, "SitSpeak");
      table("Hija1", 0.05, -0.95, "Sit");
      table("Hijo2", 0.8, -0.95, "Sit");
      table("Hija2", -1.75, 0, "SitSpeak");
      table("Hijo3", 1.75, 0, "Sit");
    } else {
      table("Job", 0.05, -0.95, vt<4.8?"SitSpeak":"Share");
      table("Esposa", 0.8, -0.95, "Share");
      table("M1", -0.75, -0.95, "Share");
      for (const [i,who] of ["Hija1","Hija2","M4"].entries()){
        const [x,z]=atTable((i-1)*1.23,1.02);
        const [tx,tz]=atTable(0,0);
        const approach=Math.max(0,3.1+i*.47-vt);
        put(who,x-approach*.56,z+approach*.88,towards(x,z,tx,tz),approach?"Walk":i===2?"Share":"SitSpeak");
      }
      table("M2", -1.75, 0, "Share");
      table("M3", 1.75, 0, "Sit");
    }
  }
  if (focus === "altar") {
    lead(1.15, -1.95, towards(1.15, -1.95, 2.8, -2.6), n === 1 && v === 5 && vt < 5 ? "Idle" : "Pray");
    if (n === 42)
      [["Elifaz", 0.1, -1.0], ["Bildad", 1.3, -0.5], ["Zofar", 2.6, -0.6]].forEach(([w, x, z]) =>
        put(w, x, z, towards(x, z, 2.8, -2.6), "Worship"),
      );
  }
  if (focus === "city_gate") {
    // The two stone benches end at z=-14.19. Enter through the clear central aisle.
    const approach = v===7 ? Math.min(1,vt/2.65) : 1;
    const x=-.72*approach, z=-16.45+3.38*approach;
    lead(x,z, approach<1?-.21:1.08, approach<1?"Walk":(v>=12 && v<=17) || v>=24?"Speak":"Idle");
    const retreat=v===7?0:v===8?Math.min(1,vt/1.25):1;
    put("Hijo1",-1.55-retreat*1.55,-12.24,retreat>0&&retreat<1?-1.57:2.1,retreat>0&&retreat<1?"Walk":"Idle");
    put("M1",1.39,-12.18,towards(1.39,-12.18,x,z),v===23?"Pray":v===25?"Lament":"Contemplate");
    put("M2",2.38,-13.3,towards(2.38,-13.3,x,z),v===23?"Pray":"Idle");
    if(v>=12) put("Nieta",.37,-12.47,towards(.37,-12.47,x,z),v===16?"Pray":"Idle");
    if(v===16) {
      // 29:16: Father to the needy & defending the stranger's cause
      put("Pequeño",.08,-12.75,towards(.08,-12.75,x,z),"Idle");
      put("M3",1.85,-11.75,towards(1.85,-11.75,x,z),"Report");
    }
    if(v>=23 && v<=25) {
      put("M3",-.95,-11.85,towards(-.95,-11.85,x,z),v===23?"Pray":v===25?"Idle":"Speak");
      put("Pastor",1.95,-11.65,towards(1.95,-11.65,x,z),v===25?"Lament":"Contemplate");
    }
  }
  if (focus === "messenger") {
    const order = { 14: 0, 16: 1, 17: 2, 18: 3 }[v];
    lead(0, 0, Math.PI, order ? "Contemplate" : "Idle");
    for (let i = 0; i <= order; i++) {
      const side = i % 2 ? -1 : 1;
      if (i < order) {
        // those who arrived before stay, bent by what they saw
        put("M" + (i + 1), side * (1.35 + 0.35 * i), -0.5 + 0.35 * i, towards(side, -0.5, 0, -0.6), "Lament");
        continue;
      }
      const left = Math.max(0, 6 - 3.2 * vt);
      put("M" + (i + 1), side * (0.3 + left * 0.12), -1.35 - left, towards(side * 0.4, -1.35, 0, 0), left ? "Run" : "Report");
    }
  }
  if (focus === "fire_sheep") put("Satanás", -11.6, -12.2, 0.75, "Idle");
  if (focus === "fire_sheep") {
    const burnt = vt - boltAt() - 0.15, flight = Math.max(0, vt - beat(2) + 0.35);
    put("Pastor",-6.6,-6.4,1.14,burnt<0?"Idle":"Fall",burnt);
    put("Ayudante",-8.7,-8.1,.51,burnt<.3?"Idle":"Fall",burnt-.3);
    put("M2", -3.4 + 1.5 * flight, -5.4 + 2.8 * flight, flight ? 0.49 : -2.0, flight ? "Run" : burnt < 0 ? "Idle" : "Contemplate");
  }
  if (focus === "eldest" || (focus === "house_ruin" && vt < beat(1) + 0.75)) {
    const alarm=focus==="house_ruin" && vt>1.9;
    ["Hijo1","Hija1","Hijo2","Hija2","Hijo3","Hija3"].forEach((who,i)=>{
      const x=(i%3-1)*.93, z=i<3?-28:-26;
      put(who,x,z,towards(x,z,0,-27),alarm?"Contemplate":i%2?"SitSpeak":"Sit");
    });
  }
  if (focus === "house_ruin" && vt > beat(2) - 0.4) {
    const flight = vt - beat(2) + 0.4;
    put("M4", 0.7 + 0.1 * flight, -23.6 + 2.9 * flight, 0.03, "Run");
  }
  if (focus === "wadi" && v >= 18) {
    const at = (who, x, z, face, clip = "Idle", clock = 0) => put(who, x + WADI.x, z + WADI.z, face, clip, clock);
    const W = -Math.PI / 2;
    if (v === 18 && vt < beat(1) - 0.12) {
      // the caravan leaves the road and comes down towards the channel
      at("M1", 6.6 - 1.3 * vt, -0.3, W, "Walk");
      at("M2", 9.6 - 1.3 * vt, 0.7, W, "Walk");
      at("Pastor", 11.4 - 1.3 * vt, -2.6, W, "Walk");
    } else if (v === 18) {
      const c = vt - beat(1), fall = c - 1.15;
      at("Pastor", 13.4 - 0.9 * Math.min(c, 1.15), -6.4, W + 0.35, fall < 0 ? "Walk" : "Fall", fall);
      at("M2", 15.6 - 0.55 * c, -8.6, W, "Walk");
      at("M1", 11.0, -8.2, 0.9, c < 1.7 ? "Search" : "Lament");
    } else if (v === 19 && vt < beat(1) - 0.12) {
      at("M1", 3.5, 0.9, -1.75, "Search");
      at("M2", 4.8, -0.5, -1.9, "Search");
    } else if (v === 19) {
      at("M3", 2.9, -7.1, -1.5, "Point");
      at("M4", 3.9, -8.1, -1.2, "Search");
    } else {
      // they reach the bank, and one goes down to the bed for water that is not there
      const down = Math.min(1, vt / 1.7), scoop = vt - 1.9;
      at("M1", T.MathUtils.lerp(2.7, 0.75, down), -0.5, down < 1 ? W : W + 0.7 * T.MathUtils.smoothstep(scoop, -0.2, 0.3), down < 1 ? "Walk" : "Scoop", scoop);
      at("M2", 3.0, -1.8, W + 0.3, vt > beat(2) ? "Lament" : "Contemplate");
      at("M3", 3.1, 0.7, W - 0.2, vt > beat(2) + 0.4 ? "Lament" : "Idle");
    }
  }
  if(n===7 && v===5) {
    lead(0,Z,Math.PI,"Scrape",verseProgress()*3.38);
    friends(Z);
    return {cast,hero};
  }
  if (focus==="dream") lead(0,Z,Math.PI,v===13 || vt<.52?"Worship":"Lament");
  if (focus !== "dialogue") return { cast, hero };

  // --- The road and the ash heap ---
  if (n === 1) {
    if (v !== 20) lead(0,Z,Math.PI,v === 21 ? "Pray" : "Worship");
    else if (tearing() < 0.25) lead(0,Z,Math.PI,"Rise",vt+.1);
    else if (vt < beat(2) - 0.5) lead(0,Z,Math.PI,"Tear",tearing());
    else if (vt < beat(3) - 0.2) lead(0,Z,Math.PI,"Shear",shaving());
    else lead(0,Z,Math.PI,vt < beat(3) + 2.6 ? "Bow" : "Worship",vt-beat(3)+.2);
  } else if (n === 2) {
    if (v === 7) {
      lead(0, Z, Math.PI, vt < 1.5 ? "Contemplate" : "Lament");
      put("Satanás", 0.55, Z + 1.25, towards(0.55, 1.25, 0, 0), "Strike", vt);
    } else {
      if (v===8) lead(0,Z,Math.PI,"Scrape",verseProgress()*3.4);
      else lead(0, Z, Math.PI - (v === 9 || v === 10 ? 0.45 : 0), talk("Job", "SitSpeak", v === 13 ? "Lament" : "Sit"));
      if (v === 9 || v === 10)
        put("Esposa", 1.35, Z - 0.75, towards(1.35, -0.75, 0, -0.2), talk("Esposa", "Speak", "Contemplate"));
      if (v === 11 || v === 12) {
        const far = v===11 ? 3.4*(1-verseProgress()) : 0;
        ["Elifaz","Bildad","Zofar"].forEach((who,i)=>{
          put(who,(i-1)*1.46,Z-5.15-far+.35*Math.abs(i-1),.23*(1-i),
            v===11 ? (far>.1?"Walk":"Contemplate") : "Mourn",MOURN*mourned());
        });
      }
      if (v === 13) friends(Z);
    }
  } else if (n === 42) lead(0, Z, Math.PI, "Pray");
  else {
    const face = SEATS[partnerName()] ? Math.sign(SEATS[partnerName()][0]) * -0.3 : 0;
    lead(0, Z, Math.PI + face, talk("Job", "SitSpeak", mourning() ? "Lament" : "Sit"));
    friends(Z, sp);
    if (n >= 32) put("Eliú", 2.2, Z - 1.7, towards(2.2, -1.7, 0, 0), talk("Eliú", "Speak", "Idle"));
  }
  return { cast, hero };
}

function partnerName() {
  if (FILES[actor()]) return actor();
  if (chapter() >= 32 && chapter() <= 37) return "Eliú";
  if (chapter() < 4 || chapter() > 31) return null;
  for (let j = index; j > 0; j--)
    if (SEATS[story[j][1]]) return story[j][1];
  return null;
}

// Job's active body and its head bone, for portraits
const hero = { root: job, head: null, look: "" };
// The floor of the present scene: the wadi has a land of its own
const floorY = (x, z) => (mode === "film" && sceneFocus() === "wadi" ? wadiY(x - WADI.x, z - WADI.z) : groundY(x, z));
function updateCast(dt) {
  const { cast, hero: part } = blocking();
  const look = lookOfJob();
  if (index===41 && !jobRigs.JobAnciano) ensureJob("JobAnciano");
  if (!jobRigs[look]) ensureJob(look);
  const rig = jobRigs[look] || Object.values(jobRigs)[0];
  for (const other of Object.values(jobRigs)) other.visual.visible = other === rig;
  if (hero.look !== look && jobRigs[look]) {
    hero.look = look;
    hero.head = rig.visual.getObjectByName("head");
    rig.clip = null; // a new body starts in its pose, without blending from rest
  }
  if (mode === "film") {
    job.visible = !!part;
    if (part) {
      job.position.set(part.x, 0, part.z);
      job.rotation.set(0, part.face, 0);
      play(rig, part.clip, dt, part.clock);
    }
  } else {
    job.visible = !(first && !deed);
    if (mode === "title") job.rotation.y = 0.25;
    const airborne = vy !== 0;
    play(
      rig,
      deed ? deed.clip : airborne ? "Jump" : moveMag < 0.12 ? "Idle" : runBlend > 0.5 ? "Run" : "Walk",
      dt,
      deed ? deed.t : 0,
    );
    if (deed && FILES[deed.mate]) {
      const mate = cast.find((c) => c.who === deed.mate);
      if (mate) Object.assign(mate, deed.pose, { clock: deed.t });
    }
  }
  if (job.visible)
    expression(rig.visual, "Job", 0, mode !== "film" ? (intact() ? "glad" : "grief") : gloom() ? "grief" : "", bodyShapes("Job"));
  jobShadow.position.y = 0.014 - (job.position.y - groundY(job.position.x, job.position.z));

  const present = new Set(cast.map((c) => c.who));
  for (const fig of Object.values(figures))
    if (!present.has(fig.who)) {
      fig.root.visible = false;
      if (fig.rig) fig.rig.clip = null;
    }
  for (const c of cast) {
    const fig = figure(c.who);
    fig.root.visible = !!fig.rig;
    if (!fig.rig) continue;
    fig.root.position.set(c.x, c.y || floorY(c.x, c.z), c.z);
    fig.root.rotation.set(0,c.face,0);
    if(c.clip==="Sleep"){
      fig.root.rotation.z=-Math.PI/2;
      fig.root.position.y=.31;
    }
    fig.model.visible = inView(fig.root, 2.6);
    if (!fig.model.visible) continue;
    setDetail(fig);
    play(fig.rig, c.clip, dt, c.clock, fig.phase);
    expression(fig.root, voiceOf(c.who), fig.phase, mode !== "film" && intact() ? "glad" : sceneFocus() === "image_lastbreath" ? "grief" : c.who[0] === "H" ? "glad" : "", bodyShapes(c.who), fig);
  }

  const council = mode === "film" && ["heaven", "whirlwind_god"].includes(sceneFocus());
  god.visible = council;
  if (council) {
    god.position.set(0, (sceneFocus() === "heaven" ? HEAVEN : 0) + 1 + 0.15 * Math.sin(time), -7);
    play(godAnim, whirlwind() || actor() === "Dios" ? "Summon" : "Presence", dt);
  }
}

// ============================================================================
// THE ESTATE: Job walks through what he has, cares for it and, later, mourns it
// ============================================================================
let deed = null;
const seen = new Set(JSON.parse(localStorage.getItem(saveKey + ".seen") || "[]"));
const ESTATE_DEEDS = 8;
const notice = { text: "", until: 0 };
function say(text, seconds = 7) {
  notice.text = text;
  notice.until = time + seconds;
}
const nearest = (herd, max = herd.length) => {
  let best = null;
  for (const f of herd.slice(0, max)) {
    if (!f.loaded || !f.obj.visible) continue;
    const d = f.obj.position.distanceTo(job.position);
    if (!best || d < best.d) best = { f, d };
  }
  return best;
};

function herdSpot(id, herd, label, note, max) {
  const hit = nearest(herd, max);
  if (!hit) return null;
  const { f } = hit;
  const reach = MUZZLE[f.species] * f.scale;
  return {
    id,
    label,
    note,
    distance: hit.d - reach,
    range: 1.5,
    begin() {
      // the animal turns to him; he stops where its muzzle meets his open hand
      const away = towards(f.obj.position.x, f.obj.position.z, job.position.x, job.position.z);
      f.order = { clip: "Nuzzle", face: away };
      const gap = reach + 0.62;
      return {
        clip: "Feed",
        x: f.obj.position.x + Math.sin(away) * gap,
        z: f.obj.position.z + Math.cos(away) * gap,
        face: away + Math.PI,
        seconds: 5.5,
        basket: true,
        done: () => (f.order = null),
      };
    },
  };
}
function placeSpot(id, x, z, range, label, note, begin) {
  return { id, label, note, range, distance: Math.hypot(job.position.x - x, job.position.z - z), begin };
}
function personSpot(id, who, x, z, face, label, note, clip, mateClip, gap = 0.95, seconds = 4.5) {
  return placeSpot(id, x, z, 1.7, label, note, () => ({
    clip,
    x: x + Math.sin(face) * gap,
    z: z + Math.cos(face) * gap,
    face: face + Math.PI,
    seconds,
    mate: who,
    pose: { clip: mateClip, face },
  }));
}

function spots() {
  const E = Math.PI / 2;
  const [tx, tz] = atTable(0, 1.0);
  const [cx, cz] = atTable(0, 0);
  const list = [];
  if (intact()) {
    const again = index > 0;
    list.push(
      herdSpot("ovejas", sheepFlock, "Dar de comer a las ovejas",
        again ? "Catorce mil ovejas, el doble que antes. (42:12)" : "Siete mil ovejas. De ellas salen la lana, la leche y los sacrificios. (1:3)", again ? 6 : 4),
      herdSpot("camellos", camelCaravan, "Dar de comer a los camellos",
        again ? "Seis mil camellos vuelven a llenar los caminos. (42:12)" : "Tres mil camellos llevan sus caravanas por el desierto. (1:3)"),
      herdSpot("bueyes", oxenYoke, "Dar de comer a los bueyes",
        again ? "Mil yuntas de bueyes para arar la tierra. (42:12)" : "Quinientas yuntas de bueyes. Sin ellas no hay siembra. (1:3)"),
      herdSpot("burras", assesHerd, "Dar de comer a las burras",
        again ? "Mil burras pastan en Uz. (42:12)" : "Quinientas burras para la carga y el viaje. (1:3)"),
      personSpot("esposa", "Esposa", -2.5, 0.9, E, "Compartir un momento en familia",
        again ? "Los dos lloraron a los mismos hijos. Los dos siguen aquí." : "Diez hijos y toda una vida juntos.", "Kiss", "Kiss", 0.44, 4),
      personSpot("siervo", "M1", 2.9, -10.2, towards(2.9, -10.2, 5, -8.6), "Hablar con el criado",
        "Job tiene muchos criados y los trata con justicia. Más adelante lo jurará ante Dios. (31:13)", "Speak", "Speak", 1.2),
      placeSpot("hijos", cx, cz, 2.6, again ? "Saludar a sus hijos" : "Saludar a sus hijos e hijas",
        again ? "Siete hijos más. No reemplazan a los que murieron. (42:13)" : "Siete hijos y tres hijas que se reúnen a comer unos en casa de otros. (1:4)", () => ({
          clip: "Speak", x: tx, z: tz, face: towards(tx, tz, cx, cz), seconds: 4.5 })),
      placeSpot("altar", 2.8, -2.6, 2.3, "Orar ante el altar",
        again ? "Aquí oró por los amigos que lo habían acusado. (42:8)" : "Se levanta de madrugada y ofrece un sacrificio por cada uno de sus hijos. (1:5)", () => ({
          clip: "Pray", x: 1.45, z: -2.05, face: towards(1.45, -2.05, 2.8, -2.6), seconds: 5.5 })),
    );
    if (again)
      list.push(personSpot("hijas", "Hija1", 3.0, 0.7, -E, "Hablar con sus hijas",
        "Jemima, Cesia y Queren-hapuc. Su padre les dio herencia igual que a sus hermanos. (42:14-15)", "Speak", "Speak", 1.1));
  } else {
    list.push(
      placeSpot("corral-vacio", -4.6, -7.2, 1.9, "Mirar el corral vacío",
        "No queda ningún animal.", () => ({ clip: "Contemplate", x: -4.0, z: -7.2, face: -E, seconds: 5 })),
      placeSpot("ruina", 5.0, -13.0, 2.4, "Acercarse a la casa caída",
        "Aquí comían sus hijos.", () => ({ clip: "Pray", x: 4.4, z: -12.3, face: towards(4.4, -12.3, 7.2, -15.5), seconds: 5.5 })),
    );
    if (index === 1)
      list.push(personSpot("duelo", "Esposa", -2.5, 0.9, E, "Sentarse junto a su esposa",
        "Ella también lo ha perdido todo.", "Lament", "Lament", 1.0, 6));
  }
  return list.filter(Boolean);
}
function nearSpot() {
  if (!roaming()) return null;
  if (mode === "walk" && index && distance() <= 1.5) return null; // the next scene comes first
  return (
    spots()
      .filter((s) => s.distance < s.range)
      .sort((a, b) => a.distance - b.distance)[0] || null
  );
}
function doDeed(spot) {
  deed = { spot, t: 0, clip: "Idle", ...spot.begin() };
  deed.from = job.position.clone();
  moveMag = 0;
  say(spot.note, deed.seconds + 4);
  if (intact()) {
    seen.add(index + spot.id);
    localStorage.setItem(saveKey + ".seen", JSON.stringify([...seen]));
  }
}
const deedsDone = () => [...seen].filter((s) => s.startsWith(index ? "42" : "0")).length;

// Solid things: [x, z, radius]
const pushOut = (pos, x, z, r) => {
  const dx = pos.x - x,
    dz = pos.z - z,
    d = Math.hypot(dx, dz);
  if (d < r) {
    const k = r / Math.max(d, 0.001);
    pos.x = x + dx * k;
    pos.z = z + dz * k;
  }
};
function collide(pos) {
  if (props.altar.visible) pushOut(pos, 2.8, -2.6, 1.3);
  if (props.tienda.visible) {
    pushOut(pos, -6.0, -0.4, 1.9);
    pushOut(pos, -6.0, 2.0, 1.9);
    pushOut(pos, 6.8, 0.8, 1.8);
    pushOut(pos, 6.8, 2.8, 1.8);
  }
  if (props.casaBanquete.visible || props.casaRuina.visible) pushOut(pos, 7.2, -15.5, 3.0);
  if (props.mesa.visible)
    for (const lx of [-0.8, 0, 0.8]) pushOut(pos, ...atTable(lx, 0), 0.8);
  if (props.mina.visible) pushOut(pos, -3.2, -11.5, 1.9);
  for (const f of allFauna)
    if (f.obj.visible && MUZZLE[f.species])
      pushOut(pos, f.obj.position.x, f.obj.position.z, MUZZLE[f.species] * f.scale * 0.8 + 0.2);
  for (const fig of Object.values(figures))
    if (fig.root.visible) pushOut(pos, fig.root.position.x, fig.root.position.z, 0.5);
  for (const c of [props.corral, props.corral2]) {
    if (!c.visible) continue;
    const s = c.scale.x,
      r = c.rotation.y;
    const dx = pos.x - c.position.x,
      dz = pos.z - c.position.z;
    const lx = (dx * Math.cos(r) - dz * Math.sin(r)) / (3.6 * s),
      lz = (dx * Math.sin(r) + dz * Math.cos(r)) / (3.1 * s);
    const e = Math.hypot(lx, lz);
    if (Math.abs(Math.atan2(lz, lx)) > 0.8 * Math.PI || Math.abs(e - 1) > 0.15) continue; // the gate is open
    const k = (e < 1 ? 0.85 : 1.15) / e;
    pos.x = c.position.x + dx * k;
    pos.z = c.position.z + dz * k;
  }
}

function walk(dt) {
  const pos = job.position;
  if (deed) {
    deed.t += dt;
    const k = 1 - Math.exp(-6 * dt);
    pos.x += (deed.x - pos.x) * k;
    pos.z += (deed.z - pos.z) * k;
    pos.y = groundY(pos.x, pos.z);
    vy = 0;
    facing += shortAngleDist(facing, deed.face) * k;
    // the camera comes round to the side, so that both he and what he cares for are seen
    deed.side ??= Math.abs(shortAngleDist(yaw, deed.face + 1.35)) < Math.abs(shortAngleDist(yaw, deed.face - 1.35)) ? 1.35 : -1.35;
    const swing = offline ? 1 : 1 - Math.exp(-3 * dt);
    yaw += shortAngleDist(yaw, deed.face + deed.side) * swing;
    pitch += (-0.16 - pitch) * swing;
    job.rotation.y = facing;
    if (deed.t >= deed.seconds) {
      deed.done?.();
      deed = null;
    }
  } else {
    const running = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const speed = running ? 3.2 : 1.35;
    const right =
      (keys.has("KeyD") || keys.has("ArrowRight")) -
      (keys.has("KeyA") || keys.has("ArrowLeft"));
    const back =
      (keys.has("KeyS") || keys.has("ArrowDown")) -
      (keys.has("KeyW") || keys.has("ArrowUp"));
    const v = V(right, 0, back);
    const inputLen = Math.min(1, v.length());
    if (inputLen > 0) v.normalize().applyAxisAngle(V(0, 1, 0), yaw);
    runBlend = T.MathUtils.damp(runBlend, running ? 1 : 0, 7, dt);
    moveMag = T.MathUtils.damp(moveMag, inputLen, 11, dt);
    pos.addScaledVector(v, dt * speed);
    pos.x = T.MathUtils.clamp(pos.x, -13, 9.8);
    pos.z = T.MathUtils.clamp(pos.z, -22, 5);
    collide(pos);
    const floor = groundY(pos.x, pos.z);
    if (vy !== 0) {
      vy -= 12 * dt;
      pos.y += vy * dt;
      if (pos.y <= floor) {
        pos.y = floor;
        vy = 0;
      }
    } else pos.y = floor;

    const desired = !first && inputLen > 0.05 ? Math.atan2(v.x, v.z) : first ? yaw + Math.PI : facing;
    facing += shortAngleDist(facing, desired) * (1 - Math.exp(-12 * dt));
    job.rotation.y = facing;
    if (inputLen > 0.1 && vy === 0) {
      stepTimer += dt * (running ? 3.8 : 2.2);
      if (stepTimer >= 1) {
        stepTimer = 0;
        spawnFootstep(pos, runBlend);
      }
    }
  }
  const close = first && !deed;
  camera.rotation.set(pitch, yaw, 0, "YXZ");
  camera.position.copy(pos).y += close ? 1.68 : 1.54;
  if (deed) {
    const lead = 0.45 * Math.min(1, deed.t * 1.5);
    camera.position.x += Math.sin(deed.face) * lead;
    camera.position.z += Math.cos(deed.face) * lead;
  }
  if (!close) camera.translateZ(deed ? 3.5 - 0.5 * Math.min(1, deed.t) : 3.5);
  camera.position.y = Math.max(camera.position.y, groundY(camera.position.x, camera.position.z) + 0.3);
}

const preload = (list) => Promise.all(list);
await ensureJob(lookOfJob());
if (offline)
  await preload([
    ...["Job", "JobDuelo", "JobLlagas", "Corte", "JobAnciano"].map(ensureJob),
    ...FAUNA_SPECIES.map(ensureSpeciesLoaded),
    ...Object.keys(FILES).map((who) => figure(who).loading),
  ]);
else if (!isSoftwareGL)
  requestAnimationFrame(() => {
    for (const sp of ["Oveja", "Camello", "Buey", "Asna"]) ensureSpeciesLoaded(sp);
    for (const who of ["Esposa", "M1", "Satanás", "Hijo1", "Hija1"]) figure(who);
    for (const look of ["JobDuelo", "JobLlagas", "Corte"]) ensureJob(look);
  });

// ============================================================================
// CINEMATIC CAMERA FRAMING (blender-camera-framing rule-of-thirds & safe areas)
// ============================================================================
const headSpot = V();
function headOf(figure) {
  figure.head ??= figure.root.getObjectByName("head");
  if (!figure.head) return headSpot.copy(figure.root.position).setY(1.6);
  figure.head.getWorldPosition(headSpot);
  headSpot.y += 0.07;
  return headSpot;
}
const lookTarget = V();
function aim(eye, target) {
  camera.position.set(...eye);
  lookTarget.set(...target);
  camera.lookAt(lookTarget);
}
// Portrait relative to where the figure faces: distance, sideways offset, height above the eyes
function portrait(figure, away, side, up) {
  const h = headOf(figure),
    r = figure.root.rotation.y;
  const drift = 0.05 * Math.sin(0.5 * elapsed);
  const x = h.x,
    y = h.y,
    z = h.z;
  aim(
    [
      x + Math.sin(r) * away + Math.cos(r) * (side + drift),
      y + up,
      z + Math.cos(r) * away - Math.sin(r) * (side + drift),
    ],
    [x + Math.cos(r) * side * 0.16, y - 0.07 - away * 0.075, z - Math.sin(r) * side * 0.16],
  );
}

function film() {
  if (mode === "title") {
    // the title waits over the land as it stands at this point of the story
    const { x, z } = job.position,
      sway = 0.35 * Math.sin(time * 0.12);
    aim([x + 1.7 + sway, 1.75, z + 4.3], [x - 0.9, 1.15, z - 2]);
    return;
  }
  const p = (1 - Math.cos((Math.PI * elapsed) / 11)) / 2;
  const focus = sceneFocus();
  const n = chapter(),
    v = verse(),
    z = -station() * 4;
  const vt = verseTime(),
    ease = T.MathUtils.smoothstep(vt, 0, Math.max(6, verseLength()));
  const drift = 0.14 * Math.sin(0.55 * elapsed);

  const namedShots = {
    garden:v===17?[[.5,.33,-5.27],[0,.19,-6.98]]:[[1.38-ease,1.18,-3.55],[0,.89,-7]],
    generations:[[1.2-ease,1.52,6.75-ease*1.33],[0,.92,.12]],
    tide:[[1.5-1.5*ease,2.6+ease,9.7],[0,1.35,-2.4]],
    children: [[2.1-1.5*ease,1.12,3.6],[0,.85,-1]],
    service: [[2.1+ease,1.55,-7.4],[4.65,1,-12.2]],
    earth: v===18 ? [[1.8*ease,.46*ease,3.73+4.25*T.MathUtils.smoothstep(verseProgress(),0,1)],[0,0,0]] :
      n===38 && v>=6 ? [[v===7?1.4-.74*ease:1.4*verseProgress(),-.42,7.62],[0,-.52,0]] :
      [[0,0,n===38&&v===5?5.6+ease:6.6-ease],[0,0,0]],
    depths: v===16 ?
      [[.8-.78*ease,6.97-5.32*T.MathUtils.smoothstep(vt,0,3.4),4.6-3.9*ease],[-.55,4.9-3.65*T.MathUtils.smoothstep(vt,0,2.88),-2.3]] :
      [[.41-.4*ease,1.58+.65*ease,-3.54-5.31*ease],[0,3.19,-13]],
    whirlwind_god: [
      [1.7 - ease, 2.5, 6.4 - ease],
      [0, 3.0, -7],
    ],
    estate_wide:
      n === 1
        ? [
            [1.8 - 1.4 * ease, 3.4 - 1.2 * ease, 7.5 - 3.5 * ease],
            [-0.8, 0.9, -7],
          ]
        : [
            [0.9, 1.6 + 1.8 * ease, 2.2 + 3.4 * ease],
            [0, 1.0, -5],
          ],
    family: [
      [3.0 - 0.7 * ease, 1.65, 0.9 + 0.5 * ease],
      [-1.6, 0.98, 0.7],
    ],
    messenger: [
      [2.9, 1.5, -1.9 + 0.3 * ease],
      [0.1, 1.05, -0.35],
    ],
    sea_doors: [
      [10.5, 1.6 + p, -6 - 3 * p],
      [23, -0.3, -15],
    ],
    dawn: [
      [1, 1.3, -10],
      [12, 3.2, -37],
    ],
    constellations: [
      [0.6 * Math.sin(elapsed * 0.25), 1.4, -10],
      [0.8, 17, -46],
    ],
    snow_rain: [
      [-1.5 + p, 2.2, -6],
      [0, 2.8, -16],
    ],
    storm_clouds: [
      [-1.2 + drift, 1.8, -7.5],
      [0, 4.6, -20],
    ],
    estate_flocks: [
      [
        [-1.8 - ease, 4.7, -3.4],
        [-7.6, 0.6, -7.2],
      ],
      [
        [-1.4, 6.6, -9.6 - ease],
        [-8.0, 1.1, -19.5],
      ],
      [
        [1.5, 1.5, -6.2],
        [5.6, 0.8, -8.9],
      ],
      [
        [1.6, 1.3, -3.4],
        [5.3, 0.8, -5.4],
      ],
    ][Math.min(3, Math.floor((4 * vt) / verseLength()))],
    restored_flocks: [
      [-0.4 - 1.6 * p, 2.3, -2.6 - 1.6 * p],
      [-7.5, 0.7, -9.5],
    ],
    fire_sheep: n === 1 && vt > beat(2) - 0.35
      ? [[0.5, 1.45, 0.6], [-3.6, 1.0, -6.2]]
      : [[-2.1 + 0.6 * ease, 3.85, -3.5], [-7.7, 0.9, -7.6]],
    oxen_asses: [
      [-0.6 + 0.7 * ease, 1.7, -4.6],
      [5.2, 0.7, -7.2],
    ],
    banquet_house: [
      [0.9 + 0.8 * ease, 1.75, -8.9],
      [4.7, 0.95, -13.2],
    ],
    eldest: [[1.45-ease,1.55,-22],[0,1,-27]],
    house_ruin: [
      vt > beat(2) - 0.4 ? [1.9, 1.5, -15.4] : [2.2 + 0.06 * Math.sin(time * 28) * (vt < beat(1) + 1.8), 1.75, -20.2],
      [0, 1.0, -27],
    ],
    altar: [
      [(n === 1 ? 0.2 : -0.5) + 0.5 * ease, 1.45, (n === 1 ? -4.9 : -5.4) + 0.4 * ease],
      [n === 1 ? 2.5 : 1.9, 0.8, -2.0],
    ],
    loom: [
      [.48-.45*ease,1.06,-5.65-.65*ease],
      [0,.97,-8],
    ],
    potter: [
      v===10?[.46,1.86,-6.57]:[.61-.94*ease,1.42,-5.84],
      [0, .95, -8],
    ],
    river_reeds: [
      [5.2 + 0.6 * p, 1.35, -4.8],
      [8.8, 0.85, -8.5],
    ],
    cloud: [[0,3,-5],[1,4,-10]],
    abandoned: [[-1,1.35,-8],[4,.45,-12.6]],
    dream: [[1.5-ease,1.3,-6.1],[0,.36,-4]],
    sprout: [
      [5.6 + 0.5 * p, 1.15, -5.4],
      [7.8, 0.65, -7.8],
    ],
    beasts_birds: [
      [-1.2 - p, 2.0, -9.5],
      [-5.5, 1.2, -15.5],
    ],
    mine: [
      [-0.8 - 0.5 * p, 1.45, -8.2],
      [-3.2, 0.95, -11.5],
    ],
    city_gate: v===7 ? [[.74-ease,1.44,-8.35],[0,1.53,-15+ease*2]] :
      v>=12 ? [[1.13,1.22,-10.13],[-.39,1,-13]] : [[-.48,1.66,-7.68],[0,1.21,-13]],
    horizon:[[0,1.32+.35*ease,4],[0,1.18+.35*ease,-6]],
    ibex: [
      [1.1 - p, 0.82, -13.4],
      [-1.5, 0.62, -16.8],
    ],
    lion: [
      [0.8 - 0.7 * p, 1.05, -12.6],
      [-2.0, 0.75, -16.0],
    ],
    raven: [
      [-0.6 + 0.6 * p, 1.85, -11.5],
      [0.2, 3.0, -15.5],
    ],
    wild_ass: [
      [0.4 + 0.6 * p, 1.25, -2.6],
      [4.9, 0.8, -5.6],
    ],
    wild_ox: [
      [1.8 + 0.6 * p, 1.35, -6.0],
      [5.2, 0.85, -8.8],
    ],
    ostrich: [
      [-0.6 + 0.5 * p, 1.2, -12.2],
      [1.4, 0.85, -15.3],
    ],
    war_horse: [
      [1.2 - 0.7 * p, 1.3, -12.0],
      [-1.8, 1.05, -15.2],
    ],
    eagle: [
      [-1.2 + 0.8 * p, 2.2, -12.2],
      [0, 5.2, -18.0],
    ],
    eagle_prey: [
      [-2.1 + 1.1 * ease, 2.4 - 1.1 * ease, -11.4],
      [-0.8, 0.95 - 0.55 * ease, -16.2],
    ],
    cobweb_house: [
      [0.85 - 0.9 * ease, 1.38, -4.4],
      [0, 1.08, -7.2],
    ],
    moth_garment:
      v === 27
        ? [[0.75 - 0.6 * ease, 0.88, -5.2], [0, 0.28, -7.0]]
        : [[0.85 - 0.95 * ease, 1.35, -4.7], [0, 1.25, -7.3]],
    eliphaz_blight: [
      [1.15 - 1.2 * ease, 1.38, -4.6],
      [0, 1.12, -7.6],
    ],
    shaken_arrows: [
      [1.55 - 0.85 * ease, 1.28, z - 2.95],
      [0, 0.82, z],
    ],
    bildad_snare: [
      [1.35 - 1.1 * ease, 1.45, -5.1],
      [0, 0.95, -8.2],
    ],
    zophar_venom: [
      [1.3 - 1.2 * ease, 1.48, -4.8],
      [0, 1.05, -8.2],
    ],
    vessels_milk: [
      [0.92 - 0.85 * ease, 1.08, -5.15],
      [0, 0.42, -7.05],
    ],
    injustice_fields: [
      [-1.45 + 1.6 * ease, 1.58, -5.2],
      [0.15, 0.85, -9.0],
    ],
    snow_drought: [
      [0.95 - 0.8 * ease, 1.15, -6.2],
      [0, 0.25, -8.9],
    ],
    wisdom_gems: [
      [-1.85 - 0.7 * ease, 1.68, -7.6],
      [-3.2, 1.28, -10.2],
    ],
    wind_measure: [
      [1.4 - 1.2 * ease, 1.85, -5.8],
      [0, 1.45, -10.5],
    ],
    lamp_blessing: [
      [1.65 - 1.1 * ease, 1.62, 1.8 - 1.2 * ease],
      [0, 1.18, -1.6],
    ],
    breach_ruin: [
      [1.55 - 1.1 * ease, 1.45, -3.6],
      [0, 1.05, -7.8],
    ],
    beast_dens: [
      [1.15 - 0.9 * ease, 1.25, -11.4],
      [-2.0, 0.85, -16.2],
    ],
    clay_seal: [
      [0.35 - 0.7 * ease, 1.45, -5.7],
      [0, 0.35, -8.0],
    ],
    desert_channel: [
      [1.7 - 1.4 * ease, 1.95, -4.6],
      [0, 0.55, -9.5],
    ],
    ice_waters: [
      [1.4 - 1.2 * ease, 1.65, -4.8],
      [0, 0.35, -9.2],
    ],
    behemoth: [
      [2.2 + 0.8 * p, 1.35, -9.2],
      [6.2, 0.95, -12.8],
    ],
  };

  const speaking =
    actor() === "Job"
      ? hero
      : Object.values(figures).find((f) => f.root.visible && voiceOf(f.who) === actor());
  const accuser = figures["Satanás"];
  if(focus.startsWith("image_"))aim(...cameraFor(focus,T.MathUtils.clamp(verseProgress(),0,1),vt));
  else if(focus==="eagle_prey"){
    const k=verseProgress(),d=T.MathUtils.smoothstep(k,.31,.68);
    if(k<.31)aim([.7,1.32,-4.1],[0,.66,-8]);
    else if(k<.67)aim([1.47,1.91,-4.47],[-1.24*(1-d),.49+1.45*(1-d),-8.1]);
    else aim([1.29,.39,-7.36],[0,.21,-7.83]);
  }
  else if (n===7 && v===5){
    if(vt<4.35) aim([.29,.29,-5.01],[.15,.218,-4.49]);
    else portrait(hero,.86,-.18,.04);
  } else if(n===28 && focus==="lion"){
    aim([-1.5+vt*.36,.88,-11.2],[-3.94+vt*.82,.81,-15.8]);
  } else if(focus==="war_horse" && v===19){
    aim([.08-.38*verseProgress(),.93,-13.32],[-1.5,1.33,-15.2]);
  } else if(n===4 && focus==="lion"){
    if(v===11) {
      const spread = T.MathUtils.smoothstep(vt,1.9,4.8);
      aim([-.95,.76+.28*spread,-12.71+1.43*spread],[-2.1,.52,-15.59]);
    }
    else if(vt<1.48) aim([-1.1,1.15,-13.87],[-2,.98,-15.13]);
    else if(vt<2.93) aim([-.49,.68,-14.05],[-.98,.58,-14.99]);
    else aim([-1.68,1.07,-14.45],[-2.08,1.025,-15.12]);
  } else if(focus==="mine" && v<=11){
    if((v===1 && vt>2.68) || v===2) aim([-3.16,1.5,-8.3],[-4.05,.76,-9.86]);
    else if(v===3) aim([-1.35 - 0.6*ease, 1.48, -7.8],[-2.55, 1.18, -10.3]);
    else if(v===4) aim([-1.85,3.65-1.4*ease,-6.31],[-2.36, liftPose(vt).y+.92,-9.93]);
    else if(v===6 || v===11) aim([-2.88,1.32,-8.49],[-3.39,.62,-9.96]);
    else if(v===7 || v===8) aim([-3.21,1.01,-6.43-2*ease],[-3.17,1.14,-13]);
    else if(v===9 && vt>2.1) aim([-2.1,1.77+ease,-5.6],[-3.18,1.58,-11]);
    else aim([-1.67-ease,1.34,-7.29],[-3.04,1.05,-10.03]);
  } else if(n===42 && v===11){
    const [x,z]=atTable(.02,-.41);
    if(vt<4.8) aim([1.93+ease,2.05,-8.48],[4.13,.81,-12.61]);
    else if(vt<9) aim([3.83,1.31,-11.8],[x,.85,z-.29]);
    else aim([4.02,1.14,-11.93],[4.15,.63,-12.62]);
  } else if (focus === "whirlwind_god" && n === 38 && v === 2)
    aim([1.25-ease,5.7+ease,-3.9-ease],[0,5.61,-7]);
  else if (focus === "whirlwind_god" && n === 38 && v === 1)
    aim([3.7-3*verseTime()/verseLength(),1.25+vt*.65,5.6-vt*1.3],[0,2.6+vt*.49,-7]);
  else if (n === 1 && focus === "oxen_asses") {
    if (v === 14) aim([-1.2 + 0.7 * ease, 2.1, -2.7], [4.2, 0.6, -7.8]);
    else if (vt < beat(2) - 0.1) aim([-0.5 + 0.4 * ease, 2.1, -2.7], [3.4, 0.7, -9]);
    else if (vt < beat(3) - 0.35) aim([0.7 + 0.12 * (vt - beat(2)), 1.3, -4.1], [1.15, 0.95, -7.5]);
    else aim([-0.7, 1.35, 2.3], [-0.5, 0.95, -7.2]);
  } else if (focus === "camels_raid") {
    if (vt < beat(2) - 0.15) aim([-3.2 - 0.2 * vt, 8.8, -1.0], [-5.0, 0, -12.8]); // from above: one band from each side
    else if (vt < beat(3) - 0.05) aim([-5.4, 1.9, -6.6], [-7.0, 1.1, -13.6]);
    else if (vt < beat(4) - 0.1) aim([-4.4, 2.9, -7.4], [-9.6, 0.9, -16.4]);
    else if (vt < beat(5) - 0.35) aim([-2.6 - 0.12 * (vt - beat(4)), 1.3, -6.8], [-3.0, 0.95, -10.2]);
    else aim([1.0, 1.35, -0.4], [-1.9, 0.95, -9.4]);
  } else if (focus === "leviathan") aim(...leviathanShot(n, v, T.MathUtils.clamp(verseProgress(), 0, 1), time));
  else if (focus === "wadi") {
    // local to the channel: [x, height, z]; a height with "over" rests on the land
    const at = ([x, y, d]) => [x + WADI.x, y, d + WADI.z], over = ([x, h, d]) => at([x, h + wadiY(x, d), d]);
    if (v === 15) aim(at([-3.3 + 1.2 * ease, 1.7 - 0.25 * ease, 4.6]), at([0.1, -0.7, -3.2]));
    else if (v === 16) aim(at([-0.9 + 0.7 * ease, 0.95 + 0.2 * ease, 5.6]), at([0.1, -0.1, -4.5]));
    else if (v === 17) aim(at([-1.7 + 1.5 * ease, 1.75 - 1.0 * ease, 5.0 - 0.9 * ease]), at([0.1, -0.75, -1.8]));
    else if (v === 18 && vt < beat(1) - 0.12) aim(over([-3.6 + 0.15 * vt, 1.7, 4.2]), at([4.0, 0.75, -1.0]));
    else if (v === 18) aim(over([10.4 + 0.12 * vt, 0.95, -2.9]), over([12.4, 0.65, -6.7]));
    else if (v === 19 && vt < beat(1) - 0.12) aim(over([1.4, 2.3, 3.4 - 0.12 * vt]), over([4.2, 1.15, -0.4]));
    else if (v === 19) aim(over([0.5, 2.25, -4.5]), over([3.9, 1.05, -8.0]));
    else if (vt < beat(1) - 0.1) aim(over([-2.9, 1.25, 2.6]), at([2.2, 0.35, -0.8]));
    else aim(over([-0.85 + 0.05 * vt, 1.25, 1.05]), over([0.75, 0.72, -0.5]));
  } else if (focus === "heaven" && accuser) {
    const H = HEAVEN,
      side = n === 1 ? 1 : -1;
    if (actor() === "Satanás") {
      // his face, alternating with what he sees: the throne above him
      if(n===1 && v===7) portrait(accuser,.97-.09*ease,-.17,-.024);
      else if (Math.floor(cueTime() / 5) % 2 === 1)
        aim([side * 2.6, H + 1.5, 2.6], [side * 0.3, H + 3.0, -7]);
      else if(cueTime()<1.65) aim([side*5.6,H+2.05,1.2],[.4*side,H+2.83,-3.52]);
      else portrait(accuser,1.78,side*1.2,-.08);
    } else if (actor() === "Dios")
      aim(
        n === 1
          ? [2.6 - 0.4 * ease, H + 1.7, 3.0]
          : [-2.4 + 0.3 * ease, H + 1.0, 0.9],
        [0, H + 4.0, -7],
      );
    else
      aim(
        n === 1
          ? [-4.4 + 1.2 * ease, H + 2.5, 8.0 - 1.4 * ease]
          : [4.8 - 0.9 * ease, H + 1.1, 4.6 - 0.6 * ease],
        n === 1 ? [0.5, H + 2.5, -5] : [-0.8, H + 2.6, -6],
      );
  } else if (focus === "whirlwind_god" && actor() === "Job") {
    if (v === 6) aim([1.7, 0.95, -0.7], [0, 0.4, 0.9]);
    else portrait(hero, 1.6, cueNumber % 2 ? 0.55 : -0.5, 0);
  } else if (namedShots[focus]) aim(...namedShots[focus]);
  else if (n === 1 && v === 20 && vt < beat(1) - 0.85) aim([1.1 - 0.1 * vt, 1.2, z - 2.7], [0, 0.88, z]);
  else if (n === 1 && v === 20 && vt < beat(2) - 0.5) aim([0.75, 1.42, z - 2.15 + 0.06 * vt], [0, 1.16, z]);
  else if (n === 1 && v === 20 && vt < beat(3) - 0.2) aim([0.95 - 0.06 * (vt - beat(2)), 1.6, z - 1.55], [0.02, 1.42, z]);
  else if (n === 1 && v === 20) aim([1.25, 1.0, z - 2.25], [0, 0.66, z - 0.2]);
  else if (n === 1 && v === 22) aim([1.5 - 0.5 * ease, 1.5 + 0.9 * ease, z + 2.2 + 1.4 * ease], [-1.0, 0.35, -9.5]); // what is left
  else if (n === 1 && v !== 21) aim([2.2 - 0.6 * ease, 1.0, z - 2.3], [0, 0.4, z - 0.45]);
  else if (n === 2 && v === 7) {
    if (vt < 3) aim([1.0, 1.3, z - 3.5], [0.2, 1.15, z]);
    else portrait(hero, 1.9, 0.6, 0.05);
  } else if (n === 2 && v === 8) {
    if (verseProgress()<.73) aim([.63+.45*ease,.49+.39*ease,z-1.32-.73*ease],[0,.48,z-.25]);
    else aim([2.85,1.89,-3.28],[-1.55,.62,-4.63]);
  }
  else if (n===2 && (v===11 || v===12)) {
    if(v===11 || vt<beat(1)-.2) aim([-.64,1.19,z+1.3],[0,.85,z-5]);
    else if(vt<beat(2)-.4) aim([.7-.1*vt,1.4,z-2.0],[0,1.3,z-5.15]);
    else if(vt<beat(3)-.35) aim([.62,1.34,z-3.05],[-.12,1.2,z-5.15]);
    else aim([-.3,1.15,z-1.1],[0,1.3,z-5.15]);
  }
  else if (n === 6 && v === 15) aim([0.75 - 0.15 * vt, 1.1, z - 3.0], [-1.75, 0.74, z - 0.95]); // "hermanos míos": to their faces
  else if(n===7 && [7,8,11,15,16,17,18,19,20,21].includes(v))
    portrait(hero,1.14+.55*ease,(v%2?.48:-.48),v===21?.39:-.04);
  else {
    // Coverage follows the cues: establishing, speaker, listener, speaker from the other side
    const cut = (cueNumber * 2 + Math.floor(cueTime() / 7)) % 7;
    const listener = speaking === hero ? figures[partnerName()] : hero;
    if (cut === 0 || cut === 5 || !hero.head)
      aim(
        cut === 5 ? [-1.7 + drift, 1.25, z - 4.4] : [0.95 + drift, 1.7, z - 4.7],
        [cut === 5 ? 0.2 : 0, 0.75, z - 0.4],
      );
    else if (cut === 3 && listener?.root.visible) portrait(listener, 1.45, 0.42, 0.02);
    else {
      const who = speaking || hero;
      if (cut === 1) portrait(who, 1.4, 0.45, 0.02);
      else if (cut === 2) portrait(who, 1.95, -0.8, -0.1);
      else if (cut === 4) portrait(who, 1.15, -0.25, 0.04);
      else portrait(who, 1.7, 0.9, 0.12);
    }
  }

  if (focus==="earth" && n===38 && (v===6 || v===7)) foundation.children.forEach((stone, i) => {
    const { x, y, z: depth, turn } = stone.userData;
    const start=i===17?.51:i*.021;
    const k = v===7 ? 1 : T.MathUtils.smoothstep(verseProgress(), start, start+.39);
    if(i===17) stone.material.emissive.setHex(0xffab38).multiplyScalar(.45+.5*k);
    stone.position.set(x, y - (1 - k) * 4, depth);
    stone.rotation.y = (1 - k) * (turn % 2 ? 0.7 : -0.7);
    stone.visible = k > 0.01;
  });
  sky.material.uniforms.dawn.value = focus === "dawn" ? p : n===7 && v===18 ? 1-ease : 0;
}

function collectFaces(root) {
  const faces = [];
  root.traverse((o) => o.morphTargetDictionary && faces.push(o));
  return faces;
}
function expression(root, name, offset, mood = "", shapes = {}, fig = null) {
  const t = offline ? elapsed : audio.currentTime;
  const talking =
    mode === "film" &&
    actor() === name &&
    elapsed < cue()[1] &&
    (offline || !audio.paused);
  const idx = Math.floor(t * 25);
  const level = talking ? spoken()[index].mouth[idx] || 0 : 0;
  const nextLevel = talking ? spoken()[index].mouth[idx + 1] || level : 0;
  const openAmt = Math.min(1, level / (name==="Satanás"?88:125));
  // Alternate jaw-wide Speak and rounded VisemeO from envelope derivative for natural syllable articulation
  const roundness = talking
    ? Math.max(0, Math.min(1, 0.5 + 0.5 * Math.sin(t * 11.5) - Math.abs(nextLevel - level) / 160))
    : 0;
  const glad =
    mood === "glad" ||
    (mode === "film" &&
      ((chapter() === 42 && verse() >= 10) ||
        (chapter() === 1 && verse() <= 5) ||
        (chapter() === 29 && (verse() <= 6 || verse() === 24))));
  const grief =
    !glad &&
    name !== "Satanás" &&
    (mood === "grief" || mourning() || name === "Esposa" || name === "Mensajero");
  const values = {
    Speak: chapter()===2 && verse()===12 && SEATS[name]
      ? .85*Math.sin(Math.PI*T.MathUtils.smoothstep(mourned(),.18,.47))
      : openAmt * (1 - 0.42 * roundness),
    VisemeO: openAmt * 0.78 * roundness,
    Blink: Math.max(shapes.lids || 0, 1 - T.MathUtils.smoothstep(Math.abs(((time + offset) % 3.89) - 0.16), .012, .115)),
    Rip: shapes.Rip || 0,
    Grip: shapes.Grip || 0,
    Shorn: shapes.Shorn || 0,
    Smile: glad ? 0.55 : name === "Satanás" ? 0.28 : 0.0,
    Concern: grief ? 0.9 : glad ? 0 : 0.1,
    Resolve: name === "Satanás" ? 0.6 : talking && !grief ? 0.7 : 0.1,
  };
  if(shapes.alarm){
    values.Concern=shapes.alarm;
    values.Speak=.48*shapes.alarm;
    values.Resolve=0;
  }
  // Hide the corneal highlight and eyeball behind closed lids for every character during a full blink.
  if (!root.userData.eyes) {
    const parts = [];
    root.traverse((o) => {
      if (o.isSkinnedMesh && /^(Ojo|Brasa|Brillo)(\.|$)/.test(o.material.name)) parts.push(o);
    });
    root.userData.eyes = parts;
  }
  const nearEnough = !fig || fig.detail === undefined || fig.detail === 0;
  for (const eye of root.userData.eyes) {
    eye.visible = values.Blink < 0.82 && nearEnough;
  }
  (root.userData.faces ??= collectFaces(root)).forEach((o) => {
    if (!o.morphTargetDictionary) return;
    for (const [k, v] of Object.entries(values)) {
      const slot = o.morphTargetDictionary[k];
      if (slot !== undefined) o.morphTargetInfluences[slot] = v;
    }
  });
}

const stars = new T.BufferGeometry();
stars.setAttribute(
  "position",
  new T.Float32BufferAttribute(
    Array.from({ length: 720 }, () => [
      random() * 120 - 60,
      random() * 48 + 3,
      random() * 120 - 60,
    ]).flat(),
    3,
  ),
);
const nightSky = new T.Points(
  stars,
  new T.PointsMaterial({ color: 0xffecce, size: 0.08, fog: false }),
);
scene.add(nightSky);

// The constellations that Job and God name: the Bear, Orion and the Pleiades (9:9, 38:31-32)
const constellations = new T.Group();
{
  const figuresOfStars = [
    { at: [-12, 17], stars: [[0, 0], [2.2, 0.5], [4.2, 0.2], [6, -0.9], [6.3, -3], [9.2, -3.3], [9.4, -0.8]], lines: [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 3] },
    { at: [3, 13], stars: [[0, 6], [3.6, 5.6], [1.2, 3], [1.9, 3.15], [2.6, 3.3], [0.4, 0], [4, 0.4], [1.8, 7.4]], lines: [0, 2, 1, 4, 2, 3, 3, 4, 2, 5, 4, 6, 0, 7, 7, 1] },
    { at: [11, 21], stars: [[0, 0], [0.8, 0.5], [1.5, 0.1], [0.9, -0.5], [1.9, 0.9], [2.3, -0.2], [0.3, 1]], lines: [] },
  ];
  const dots = [],
    lines = [];
  for (const { at, stars: own, lines: pairs } of figuresOfStars) {
    const place = ([x, y]) => [at[0] + x, at[1] + y, -46];
    dots.push(...own.flatMap(place));
    for (const k of pairs) lines.push(...place(own[k]));
  }
  const dotGeo = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(dots, 3));
  const lineGeo = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(lines, 3));
  constellations.add(
    new T.Points(dotGeo, new T.PointsMaterial({ map: glowTex, color: 0xfff3d2, size: 1.5, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })),
    new T.LineSegments(lineGeo, new T.LineBasicMaterial({ color: 0x9fc0ff, transparent: true, opacity: 0.35, fog: false })),
  );
}
constellations.visible = false;
scene.add(constellations);

// Rain / snow / hail precipitation system (Job 36:27-28, 37, 38:22-30)
const precipGeo = new T.BufferGeometry();
const precipPts = new Float32Array(3 * 360);
precipGeo.setAttribute("position", new T.BufferAttribute(precipPts, 3));
const precipMat = new T.PointsMaterial({
  color: 0xd6ecff,
  size: 0.055,
  transparent: true,
  opacity: 0.68,
  depthWrite: false,
});
const precip = new T.Points(precipGeo, precipMat);
precip.frustumCulled = false;
precip.visible = false;
scene.add(precip);

// ============================================================================
// BIOME PALETTES, SCENIC PROPS & FAUNA CHOREOGRAPHY ACROSS ALL 42 CHAPTERS
// ============================================================================
const BIOMES = {
  pastoral: { ground: 0xc28a56, fog: 0xebb989, zenith: 0x11385e, horizon: 0xf7b074, sun: 2.3 },
  ashes: { ground: 0x8f7460, fog: 0xb9967e, zenith: 0x1b283b, horizon: 0xc78d6b, sun: 1.55 },
  night: { ground: 0x5c4b47, fog: 0x1d253e, zenith: 0x050b18, horizon: 0x1a2847, sun: 0.48 },
  mine: { ground: 0x443d46, fog: 0x22202b, zenith: 0x090910, horizon: 0x2a2433, sun: 0.65 },
  storm: { ground: 0x786558, fog: 0x535c6e, zenith: 0x121926, horizon: 0x626b7a, sun: 0.95 },
  river: { ground: 0xa48556, fog: 0xd8c298, zenith: 0x113e5c, horizon: 0xe8b882, sun: 2.1 },
};

BIOMES.thaw = { ground: 0x8f8478, fog: 0xb4c3cd, zenith: 0x24415e, horizon: 0xc6d2d8, sun: 1.5 };
BIOMES.drought = { ground: 0xc09a62, fog: 0xe6c79a, zenith: 0x2f6a94, horizon: 0xf2d3a2, sun: 2.3 };
BIOMES.council = { ground: 0xf4e6c8, fog: 0xf0dcb4, zenith: 0x5b86bd, horizon: 0xffe6b4, sun: 2.0 };
BIOMES.council2 = { ground: 0x7a6f9a, fog: 0x7f74a4, zenith: 0x1d173f, horizon: 0xb9808a, sun: 1.1 };
const tmpColor = new T.Color();

// The heavenly council: a floor of cloud and pillars of light for "los ángeles" (1:6, 2:1)
const council = new T.Group();
council.position.y = HEAVEN;
const cloudMat = new T.MeshBasicMaterial({ color: 0xf4e6c8 });
const cloudFloor = new T.Mesh(new T.CircleGeometry(90, 40).rotateX(-Math.PI / 2), cloudMat);
council.add(cloudFloor);
const puffMat = new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.55, depthWrite: false });
for (let i = 0; i < (isSoftwareGL ? 20 : 64); i++) {
  const puff = new T.Sprite(puffMat);
  const a = i * 2.4,
    r = 5 + (i % 16) * 1.6;
  puff.position.set(Math.cos(a) * r, -0.15, -7 + Math.sin(a) * r);
  puff.scale.set(6 + (i % 5), 1.6 + (i % 3) * 0.5, 1);
  council.add(puff);
}
const angelMat = new T.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
const angels = Array.from({ length: 12 }, (_, i) => {
  const light = new T.Sprite(angelMat);
  const a = Math.PI * (0.08 + (0.84 * (i < 6 ? i / 5 : (i - 6) / 5))) ;
  const r = i < 6 ? 7.5 : 9.4;
  light.position.set(Math.cos(a) * r, 1.7, -7 - 1.5 + Math.sin(a) * (i < 6 ? -1.8 : -3.4));
  light.scale.set(1.25, 4.6, 1);
  council.add(light);
  return light;
});
scene.add(council);

// Fire from the sky (1:16) and the spirit of Elifaz's night vision (4:15)
const flames = Array.from({ length: 16 }, (_, i) => {
  const flame = new T.Sprite(
    new T.SpriteMaterial({ map: glowTex, color: i % 3 ? 0xff7a24 : 0xffc45a, transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
  );
  flame.visible = false;
  scene.add(flame);
  return flame;
});
const spirit = new T.Sprite(
  new T.SpriteMaterial({ map: glowTex, color: 0xbcd4ff, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false }),
);
spirit.visible = false;
scene.add(spirit);

BIOMES.gloom = { ground: 0x3a3436, fog: 0x07080d, zenith: 0x020308, horizon: 0x080a12, sun: 0.4 };
// How deep the dark of Job's complaint is: 13:26 leaves him alone in it, 13:27 lets the ground be seen
const gloom = () => (mode !== "film" ? 0 : { image_sentence: 1, image_stocks: 0.55 }[sceneFocus()] || 0);

function dressScene(dt, playing) {
  const n = chapter(),
    v = verse(),
    focus = sceneFocus();

  const sevenDays = mode === "film" && n === 2 && v === 13; // days and nights pass over them
  const isNight =
    (n===38 && v===7) || [3, 4, 9, 17, 25, 26, 33].includes(n) || (n===7 && v<18) ||
    ["image_embers","image_lamp","image_mystery","image_depthsOfHeaven","image_shelter","image_exile","image_bribe","image_ashes","image_dread","image_ambush","image_lastbreath"].includes(focus) ||
    focus === "constellations" ||
    (sevenDays && Math.sin(verseTime() * 1.6) > 0);
  const isStorm =
    [37, 38, 39, 40, 41].includes(n) && !["lion", "ibex", "wild_ass", "wild_ox", "ostrich", "war_horse", "eagle", "raven", "behemoth", "dawn", "clay_seal"].includes(focus) ||
    (mode === "film" && n === 42 && v <= 7) ||
    (n === 24 && v === 8) ||
    (n === 29 && v === 23) ||
    focus === "wind_measure" ||
    focus === "storm_clouds" ||
    focus === "fire_sheep" ||
    focus === "house_ruin";
  const isMine = n === 28 && (["mine", "wisdom_gems", "walk"].includes(focus));
  const isPastoral =
    (mode !== "film" ? intact() : (n === 1 && v <= 15) || (n === 29 && (v < 18 || v >= 21)) || (n === 42 && v >= 8)) ||
    focus === "banquet_house" ||
    n === 39;
  const isRiver =
    focus === "behemoth" || focus === "river_reeds" || focus === "sprout";

  const heavenly = focus === "heaven";
  const pal = heavenly
    ? n === 1
      ? BIOMES.council
      : BIOMES.council2
    : gloom()
    ? BIOMES.gloom
    : focus === "wadi"
    ? v === 16 ? BIOMES.thaw : BIOMES.drought
    : isMine
    ? BIOMES.mine
    : isNight
      ? BIOMES.night
      : isStorm
        ? BIOMES.storm
        : isRiver
          ? BIOMES.river
          : isPastoral
            ? BIOMES.pastoral
            : BIOMES.ashes;

  const shade = gloom();
  const place = shade || ["heaven", "wadi", "leviathan"].includes(focus) ? focus : "land";
  // A change of place is a cut; a change of hour is a fade
  const lerpRate = dt && place === dressScene.place ? Math.min(1, dt * 3.5) : 1;
  dressScene.place = place;
  ground.visible = place !== "wadi" && place !== "leviathan";
  for (const r of desertRocks) r.visible = ground.visible && shade < 1;
  scene.fog.density = 0.021 + 0.17 * shade ** 2;
  // the shadows are drawn around the place where the scene happens
  sun.target.position.set(...(place === "leviathan" ? SEA.toArray() : place === "wadi" ? [WADI.x + 4, 0, WADI.z - 2] : [0, 0, 0]));
  sun.position.set(-14, 18, 10).add(sun.target.position);
  council.visible = heavenly;
  foundation.visible = focus==="earth" && n===38 && (v===6 || v===7);
  cloudMat.color.setHex(pal.ground);
  puffMat.color.setHex(n === 1 ? 0xffffff : 0x9d92c4);
  angels.forEach((a, i) => (a.scale.y = 4.6 + 0.35 * Math.sin(time * 1.3 + i * 1.7)));
  groundMat.color.lerp(tmpColor.setHex(pal.ground), lerpRate);
  scene.fog.color.lerp(tmpColor.setHex(pal.fog), lerpRate);
  sky.material.uniforms.zenith.value.lerp(tmpColor.setHex(pal.zenith), lerpRate);
  sky.material.uniforms.horizon.value.lerp(tmpColor.setHex(pal.horizon), lerpRate);
  sky.material.uniforms.night.value = T.MathUtils.lerp(
    sky.material.uniforms.night.value,
    (isNight || shade) && !heavenly ? 1 : 0,
    lerpRate,
  );
  sky.material.uniforms.storm.value = T.MathUtils.lerp(
    sky.material.uniforms.storm.value,
    isStorm && !heavenly ? 1 : 0,
    lerpRate,
  );

  // Lightning flash during storm chapters & Job 1:16 ("Fuego de Dios cayó del cielo")
  const lightningPulse =
    (focus === "fire_sheep" ||
      focus === "storm_clouds" ||
      (n === 38 && (v === 25 || v === 35)) ||
      n === 37) &&
    Math.sin(time * 7.3) > 0.92
      ? 0.65
      : 0;
  sky.material.uniforms.flash.value = lightningPulse;
  sun.intensity = pal.sun + lightningPulse * 2.5;
  // Keep a single sun in Zophar's image. Fade the room as Bildad's wick dies.
  if(focus==="image_sunrise"){
    const k=verseProgress();
    const dusk=T.MathUtils.smoothstep(k,.18,.56)-T.MathUtils.smoothstep(k,.62,.94);
    sky.material.uniforms.dawn.value=3.16*(1-dusk)-.64;
    sky.material.uniforms.night.value=.87*dusk;
    sun.intensity*=1-.85*dusk;
  }
  if(focus==="image_bread"){
    // "el día de la oscuridad está por alcanzarlo": the daylight leaves the street while he searches
    const dusk=T.MathUtils.smoothstep(verseTime(),2.6,6);
    sky.material.uniforms.night.value=.94*dusk;
    sun.intensity*=1-.82*dusk;
  }
  const darkness=focus==="image_bread"?.6*T.MathUtils.smoothstep(verseTime(),2.6,6):focus==="image_lamp"?T.MathUtils.smoothstep(verseProgress(),.13,.82):.86*shade;
  hemiLight.intensity=1.55-1.44*darkness;
  sun.intensity*=1-.97*darkness;
  if(rimLight)rimLight.intensity=.72*(1-darkness);
  nightSky.visible = isNight && !heavenly;
  if (shade) sky.material.uniforms.night.value = 1;
  sky.visible = shade < 1; // in 13:26 there is no sky either

  // --- Scenic Props & Architecture Visibility ---
  const onStage = mode !== "title";
  const free = mode !== "film";
  // What stands: everything before the messengers and after 42:10; memory of it in 21 and 29
  const estateIntact =
    free ? intact() : (n === 1 && v <= 18) || (n === 42 && v >= 10);

  // The land lies along the same road, but ash heap, gate, mine and storm are elsewhere
  water.visible = ground.visible && shade < 1;
  const homestead = estateIntact;
  // Herds follow the losses told by each messenger, one by one, and only once he has told them
  const lost = mode === "film" && n === 1 ? (focus === "messenger" ? v - 1 : v) : estateIntact ? 0 : 99;
  dressScene.lost = lost;
  props.corral.visible = (homestead && focus !== "camels_raid" && (n!==1 || lost<=16)) || focus === "beasts_birds";
  // 1:13 happens inside the house of the eldest: the flock of the far pen would stand among the guests
  props.corral2.visible = estateIntact && (n!==1 || lost<17) && focus !== "eldest";
  props.tienda.visible = props.tienda2.visible = homestead;
  props.mesa.visible = estateIntact || focus === "banquet_house";
  props.altar.visible =
    estateIntact || (mode === "film" && n === 42 && (v === 8 || v === 9)) || (homestead && n <= 3);
  const burning =
    props.altar.visible && (estateIntact || focus === "altar") && focus !== "heaven";
  props.cesto.visible = !!deed?.basket;
  if (deed?.basket)
    props.cesto.position.set(
      deed.x + Math.cos(deed.face) * 0.5,
      0,
      deed.z - Math.sin(deed.face) * 0.5,
    );
  if (altarFireLight) {
    altarFireLight.intensity = burning
      ? 2.2 + 0.55 * Math.sin(time * 9.5)
      : 0;
    altarFireLight.position.set(2.8, 1.35, -2.6);
  }

  altarSparks.forEach((sp, idx) => {
    sp.visible = burning;
    if (!sp.visible) return;
    const h = (idx * 0.14 + time * 0.55) % 2.2;
    const swirl = idx * 2.1 + time * 2.4;
    sp.position.set(
      2.8 + Math.cos(swirl) * (0.12 + h * 0.14),
      0.98 + h,
      -2.6 + Math.sin(swirl) * (0.12 + h * 0.14),
    );
    sp.material.opacity = Math.max(0, 0.78 - h * 0.34);
  });

  props.arado.visible = (estateIntact && focus!=="banquet_house") || focus === "wild_ox";
  // What the desert wind left of the eldest son's house stays there until all is restored
  props.casaRuina.visible = focus === "abandoned" || (!estateIntact && onStage && ["dialogue", "walk"].includes(focus) && (free ? !intact() : n < 38));
  props.casaBanquete.visible = estateIntact || focus==="banquet_house";

  props.cenizas.visible =
    onStage &&
    (free ? index >= 2 && index < 42 : (n === 2 && (v === 8 || v >= 9)) || (n >= 3 && n <= 37)) &&
    ["walk", "dialogue"].includes(focus);
  props.cenizas.position.set(0.1, 0.001, -4 * station() - 0.25);
  props.cenizas.scale.set(1.35, 0.018, 1.25); // a low heap to sit on, not a hill to hide behind

  props.puertaCiudad.visible = onStage && n === 29 && (free || v < 18 || (v >= 21 && v <= 25));
  props.mina.visible = onStage && isMine && free;
  props.sauces1.visible =
    onStage && (isRiver || homestead || n === 8 || n === 14 || n === 40);
  props.sauces2.visible = onStage && (isRiver || n === 40 || n === 42);
  props.telarAlfar.visible = false;

  // --- Biblical Fauna Visibility & Living Motion ---
  const wide = estateIntact && ["walk", "estate_wide", "estate_flocks", "restored_flocks", "family", "altar", "messenger"].includes(focus);
  const show = (herd, visible, count = herd.length) =>
    herd.forEach((f, i) => (f.obj.visible = visible && i < count));
  const doubled = n === 42 || index === 42;
  show(sheepFlock, (wide && lost < 16) || focus === "beasts_birds", doubled ? 6 : 4);
  show(camelCaravan, (wide && lost < 17) || (focus==="wadi" && v>=18) || focus==="beasts_birds");
  show(camelsTaken.slice(3), false);
  if (focus === "camels_raid") show(camelsTaken, true);
  packs.forEach((load) => (load.visible = focus === "wadi"));
  show(oxenYoke, (wide && lost < 15) || ["oxen_asses", "wild_ox"].includes(focus) , focus === "wild_ox" ? 1 : 2);
  show(assesHerd, (wide && lost < 15) || ["oxen_asses", "wild_ass"].includes(focus));
  const raid = (herd, on, face, since) =>
    herd.forEach((f, i) => {
      if (on) f.order = { clip: "Walk", face: face + (i % 3) * 0.12, flee: Math.max(0, verseTime() - since - i * 0.18) };
      else if (f.order?.flee !== undefined) f.order = null;
    });
  raid([...oxenYoke, ...assesHerd], focus === "oxen_asses" && n === 1 && v === 15, 1.05, verse() === 15 && mode === "film" ? beat(1) : 0);
  raid(camelsTaken, focus === "camels_raid", -2.6, focus === "camels_raid" ? beat(3) : 0);
  assesHerd[0].defaultClip = focus === "wild_ass" ? "Walk" : "Graze";
  flames.forEach((flame, i) => {
    flame.visible = focus === "fire_sheep" && verseTime() > boltAt() + 0.2;
    const k = (time * 1.4 + i * 0.37) % 1;
    flame.position.set(-7.6 + 2.6 * Math.sin(i * 2.4), 0.2 + k * 1.5, -7.2 + 2.2 * Math.cos(i * 3.7));
    flame.scale.set(1.45 * (1 - k * 0.6), 3.4 * (1 - k * 0.4), 1);
    flame.material.opacity = 1 - k;
  });
  constellations.visible = focus === "constellations";
  if (constellations.visible)
    constellations.children[1].material.opacity = 0.4 * Math.min(1, verseTime() / 3);
  spirit.visible = mode === "film" && n === 4 && v >= 15 && v <= 16;
  if (spirit.visible) {
    spirit.position.set(2.6 - ((verseTime() * 0.35) % 5), 1.5, -4 * station() - 1.5);
    spirit.scale.set(1.1, 2.6, 1);
  }

  show(lionsPride, focus === "lion" || focus === "beast_dens", n===4?4:2);
  show([ goat ].filter(()=>false), false);

  warHorse.obj.visible = focus === "war_horse";
  wildOstrich.obj.visible = focus === "ostrich";
  ostrichNest.visible = focus === "ostrich";

  wildFoal.obj.visible=focus==="image_colt";
  soaringEagle.obj.visible = focus==="eagle" || focus==="beasts_birds" || (focus==="eagle_prey" && verseProgress()>=.31);
  if(soaringEagle.obj.visible){
    if(focus==="eagle_prey"){
      const d=T.MathUtils.smoothstep(verseProgress(),.31,.68);
      soaringEagle.obj.position.set(-1.91*(1-d),2.29*(1-d),-8-1.04*(1-d));
      soaringEagle.obj.rotation.y=.92*(1-d);
    } else {
      const ang = time * 0.55;
      soaringEagle.obj.position.set(
        Math.cos(ang) * 4.5,
        4.8 + 0.45 * Math.sin(time * 1.1),
        -17.5 + Math.sin(ang) * 3.6,
      );
      soaringEagle.obj.rotation.y = -ang;
    }
  }

  ravensPair.forEach((rv, idx) => {
    rv.obj.visible =
      focus === "raven" || focus === "beasts_birds";
    if (rv.obj.visible) {
      const ang = time * (0.95 + idx * 0.2) + idx * 2.4;
      rv.obj.position.set(
        Math.cos(ang) * (2.4 + idx * 0.8),
        2.5 + idx * 0.5 + 0.25 * Math.sin(time * 2 + idx),
        -15.2 + Math.sin(ang) * 2.2,
      );
      rv.obj.rotation.y = -ang;
    }
  });

  riverBehemoth.obj.visible = focus === "behemoth";

  // Advance all visible fauna skeletal mixers (and trigger on-demand load when needed)
  for (const f of allFauna) {
    if (!f.obj.visible) continue;
    if (!f.loaded) {
      ensureSpeciesLoaded(f.species);
      continue;
    }
    if (f.species === "Aguila" || f.species === "Cuervo") {
      if (f.species === "Aguila" && focus === "eagle_prey") {
        const k=verseProgress(),clip=k<.68?"Stoop":"Feed";
        play(f.rig,clip,dt,0,0);
        const action=f.rig.actions[clip];
        if(action){
          action.time=clip==="Stoop"?Math.max(0,(k-.31)/.37)*.94:((k-.68)*2%1)*.799;
          f.rig.mixer.update(0);
        }
      } else play(f.rig, f.defaultClip, dt, 0, f.phase);
    }
    else if(f===wildFoal)play(f.rig,"Graze",dt);
    else if(lionsPride.includes(f)){
      const i=lionsPride.indexOf(f), cub=i===1||i===2;
      // The root follows the ground. Only the body rolls around its paws.
      f.model.rotation.z = 0;
      f.model.position.y = f.shadow.position.x = 0;
      if (focus === "beast_dens") {
        const k = verseProgress();
        const runIn = T.MathUtils.smoothstep(k, 0.0 + i * 0.12, 0.72 + i * 0.12);
        f.obj.position.set(
          -0.2 - i * 0.85 - runIn * 1.85,
          0,
          -12.8 - i * 0.5 - runIn * 3.9,
        );
        f.obj.rotation.set(0, -2.7, 0, "YXZ");
        f.model.visible = runIn < 0.97;
        play(f.rig, runIn < 0.95 ? "Walk" : "Idle", dt * 2.4, 0, f.phase);
        continue;
      }
      const run=n===4 && v===11 && cub?Math.max(0,verseTime()-2.25):0;
      const fall=n===4 && v===11 && !i?T.MathUtils.smoothstep(verseTime(),.21,2.2):0;
      f.obj.position.copy(f.basePos);
      f.obj.rotation.set(0,f.baseRot,0,"YXZ");
      if(n===4){
        f.obj.rotation.y=[.47,.25,-.46,.14][i];
        if(i===1) f.obj.position.z=-15.42;
        if(run){
          f.obj.rotation.y=i===1?1.32:-1.22;
          f.obj.position.x+=(i===1?1:-1)*run*1.12;
          f.obj.position.z+=run*.31;
        }
        f.model.rotation.z = fall * 1.52;
        f.shadow.position.x = -(.79 - .29 * T.MathUtils.smoothstep(verseTime()/2,.02,.56)) * Math.sin(f.model.rotation.z);
        f.obj.position.x+=.42*fall;
        f.model.position.y = (.19 + .055 * fall ** 6) * Math.sin(f.model.rotation.z);
      }
      if(n===28){
        f.obj.position.x=-3.8+verseTime()*.91-i*1.24;
        f.obj.position.z=-15.8+i*.63;
        f.obj.rotation.y=1.51;
      }
      f.model.visible=true;
      const roar=n===4 && v===10 && i<2;
      if(n===4 && v===11 && i===0) play(f.rig,"Collapse",dt,verseTime());
      else play(f.rig,run||n===28?"Walk":roar?"Roar":"Idle",run?dt*2.5:dt,0,f.phase);
      if(roar){
        f.rig.actions.Roar.time=Math.max(0,verseTime()-(i?.94:0))%2;
        f.rig.mixer.update(0);
      }
    }
    else if(focus==="wadi" && f.species==="Camello"){
      const i = camelCaravan.indexOf(f), vt = verseTime(), first = vt < beat(1) - 0.12;
      const [x, z, face, clip] = v === 18
        ? first
          ? [[8.0, -1.5], [11.0, -0.4], [13.4, 0.9]][i].map((q, j) => (j ? q : q - 1.3 * vt)).concat(-1.57, "Walk")
          : [[16.4, -10.6], [40, 0], [40, 6]][i].concat(-1.3, "Graze")
        : v === 19
          ? first ? [[6.6, -1.5], [8.0, -3.6], [40, 0]][i].concat(-1.9, "Idle") : [[40, 0], [40, 6], [5.9, -9.0]][i].concat(-1.6, "Idle")
          : [[5.4, -1.0], [6.6, -3.2], [6.4, 2.2]][i].concat(-1.65 + 0.2 * i, i ? "Idle" : "Graze");
      f.obj.position.set(x + WADI.x, wadiY(x, z), z + WADI.z);
      f.obj.rotation.y = face;
      f.model.visible = true;
      play(f.rig, clip, clip === "Walk" ? dt * 1.7 : dt, 0, f.phase);
    } else moveAnimal(f, dt);
  }

  // --- Precipitation (Rain / Snow / Hail) ---
  const showSnow =
    (n === 38 && focus === "snow_rain" && v <= 24) ||
    (n === 38 && focus === "ice_waters" && v === 29);
  const showRain =
    (focus === "snow_rain" && !showSnow) ||
    (focus === "desert_channel" && (v === 25 || v === 26)) ||
    (focus === "wind_measure" && v === 26) ||
    (n === 24 && v === 8) ||
    (n === 29 && v === 23) ||
    focus === "beast_dens" ||
    focus === "storm_clouds" || focus === "whirlwind_god" ||
    (n === 36 && v >= 27) ||
    n === 37;
  precip.visible = showSnow || showRain;
  if (precip.visible) {
    precipMat.color.setHex(showSnow ? 0xffffff : 0xbad9ff);
    precipMat.size = showSnow ? 0.12 : 0.05;
    const fallSpeed = showSnow ? 1.4 : 7.5;
    for (let i = 0; i < precipPts.length; i += 3) {
      precipPts[i] =
        camera.position.x + (((i * 0.61 + time * (showSnow ? 0.7 : 1.5)) % 16) - 8);
      precipPts[i + 1] =
        6.5 - (((i * 0.37 + time * fallSpeed) % 7.2));
      precipPts[i + 2] = camera.position.z - 2 - ((i * 0.43) % 14);
    }
    precipGeo.attributes.position.needsUpdate = true;
  }

}

// Wind-blown sand & audio synthesis
const grains = new T.BufferGeometry();
const points = new Float32Array(3 * 420);
grains.setAttribute("position", new T.BufferAttribute(points, 3));
const gust = new T.Points(
  grains,
  new T.PointsMaterial({
    color: 0xffdc9d,
    size: 0.034,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  }),
);
gust.frustumCulled = false;
scene.add(gust);
let wind;
function unlockWind() {
  if (wind || !window.AudioContext) return;
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  noise.buffer = buffer;
  noise.loop = true;
  filter.type = "lowpass";
  gain.gain.value = 0;
  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start();
  wind = { ctx, filter, gain };
}
function gusts() {
  const storm =
    mode === "film" &&
    ((chapter() === 1 && verse() >= 14 && verse() <= 19) ||
      [37, 38, 40, 41].includes(chapter()) ||
      sceneFocus() === "whirlwind_god");
  gust.visible = storm && sceneFocus() !== "leviathan";
  if (wind) {
    const t = wind.ctx.currentTime;
    wind.gain.gain.setTargetAtTime(storm && !audio.paused ? 0.13 : 0, t, 0.25);
    wind.filter.frequency.setTargetAtTime(
      350 + 135 * Math.sin(time * 1.3) + 80 * Math.sin(time * 2.8),
      t,
      0.1,
    );
  }
  if (!storm) return;
  for (let i = 0; i < points.length; i += 3) {
    points[i] = ((i * 0.729 + time * 4) % 14) - 7;
    points[i + 1] = 0.45 + 1.32 * (1 + Math.sin(i * 2.67 + time * 0.65));
    points[i + 2] = camera.position.z - 3 + Math.cos(i * 1.1) * 4;
    points[i] += camera.position.x;
  }
  grains.attributes.position.needsUpdate = true;
}

const { createEffects } = await import("./effects.js");
const { createUz } = await import("./uz.js");
const [effects, leviathan, herdGltf] = await Promise.all([
  createEffects(scene, glb, glowTex), createLeviathan(scene, glb, glowTex), glb("Rebano"),
]);
const herdModels = Object.fromEntries(herdGltf.scene.children.map((o) => [o.name, o]));
const { createParables, liftPose } = await import("./parables.js");
effects.space.add(foundation);
const inserts=createInserts(scene, glowTex);
const parables=createParables(scene, effects.space, glowTex);
const directUz = createUz(scene, props, glowTex, herdModels, groundY, { geometry: shadowGeo, material: shadowMat });
const wadi = createWadi(scene, glowTex);
leviathan.setSpans(Object.fromEntries(Array.from({ length: 34 }, (_, i) => {
  const own = tracks[40].cues.filter((c) => c[4] === i + 1);
  return [i + 1, own.at(-1)[1] - own[0][0]];
})));
const clock = new T.Clock();
if (offline)
{
  // Deterministic stills: a verse of the drama, or a moment of the estate
  const still = () => {
    frame();
    frame();
    window.shotStats = {
      herds: scene.children.filter(o=>o.visible && o.name==="Flock").map(o=>o.count),
      tents: props.tienda.visible, pens: props.corral.visible,
      body: hero.look, guests: Object.values(figures).filter(f=>f.root.visible).length,
      worms: (jobRigs.JobLlagas?.visual ? (() => { let c = 0; if (job.visible) jobRigs.JobLlagas.visual.traverseVisible(o => { if (o.userData.worm) c++; }); return c; })() : 0),
      lionShadow: lionsPride[0].shadow.localToWorld(V(0,0,0)).y,
      shadowUp: V(0,1,0).transformDirection(lionsPride[0].shadow.matrixWorld).y,
      lionClip: lionsPride[0].rig?.clip,
      lionRoll: lionsPride[0].model?.rotation.z,
      lions:lionsPride.filter(f=>f.obj.visible).length,
      foundation:foundation.visible,
      jobXYZ:job.position.toArray(), minerXYZ:figures.Servicio?.root.position.toArray(),
      platform:scene.getObjectByName("MiningLift")?.getWorldPosition(V()).toArray(),
      eagle:soaringEagle.obj.visible?soaringEagle.rig?.clip:null,
      giver:figures.Pastor?.root.visible ? figures.Pastor.rig.clip : null,
      light:scene.getObjectByName("NarrativeLight").intensity,
      miner:figures.Servicio?.rig?.clip,
      mouth: Math.max(0,...(figures["Satanás"]?.root.userData.faces || []).map(o=>o.morphTargetInfluences[o.morphTargetDictionary.Speak] || 0)),
      hero: jobRigs[hero.look]?.clip, friends: figures.Elifaz?.rig?.clip,
      raiders: Object.values(figures).filter((f) => f.root.visible && /^Banda/.test(f.who)).length,
      hearth: Math.min(9, ...Object.values(figures).filter((f) => f.root.visible).flatMap((f) => ["footL","footR","handL","handR","hips","shinL","shinR"].map((b) => f.root.getObjectByName(b)?.getWorldPosition(V())).filter(Boolean)
        .map((p) => Math.hypot(p.x - HEARTH.x, p.z + 8 - HEARTH.z)))),
      ankles: ["footL","footR"].map((b) => jobRigs.JobLlagas?.visual.getObjectByName(b).getWorldPosition(V()).toArray()),
      calls:renderer.info.render.calls
    };
    return renderer.domElement.toDataURL("image/jpeg", 0.92);
  };
  // view: { who, away, side, up } inspects one figure's face, or { eye, target } any point
  window.renderShot = (i, t, view = null) => {
    inspection = view;
    index = i;
    cueNumber = 0;
    mode = "film";
    deed = null;
    time = elapsed = t;
    caption();
    return still();
  };
  window.renderWalk = (i, x, z, turn = 0, spotId = "", t = 2) => {
    index = i;
    mode = i === 42 ? "end" : "walk";
    cueNumber = 0;
    deed = null;
    for (const f of allFauna) f.order = null;
    yaw = turn;
    facing = turn + Math.PI;
    time = 5;
    job.position.set(x, 0, z);
    frame();
    const spot = spots().find((s) => s.id === spotId);
    if (spot) {
      doDeed(spot);
      job.position.set(deed.x, 0, deed.z);
      facing = deed.face;
      deed.t = t;
      const animal = allFauna.find((f) => f.order);
      if (animal) animal.obj.rotation.y = animal.order.face;
    }
    return still();
  };
}

let inspection = null;
let frameCount = 0,
  pace = 1 / 60;
const viewMatrix = new T.Matrix4();
function frame() {
  if (!offline) requestAnimationFrame(frame);
  if (paused()) {
    clock.getDelta();
    return;
  }
  const dt = offline ? 0 : Math.min(0.08, clock.getDelta());
  time += dt;
  elapsed += dt;
  if (mode === "film") {
    if (!offline) elapsed = visualClock();
    caption();
  }
  const playing = roaming();
  touchUi.dataset.active = String(playing);

  if (playing) walk(dt);
  updateCast(dt);
  if (!playing) film();
  if (inspection?.eye) aim(inspection.eye, inspection.target);
  else if (inspection) portrait(inspection.who === "Job" ? hero : figures[inspection.who], inspection.away, inspection.side, inspection.up);
  dressScene(dt, playing);
  gusts();

  const focus = sceneFocus();
  goat.visible = calf.visible = focus === "ibex" || focus === "beast_dens";
  if (goat.visible) {
    if (focus === "beast_dens") {
      const u = T.MathUtils.smoothstep(verseProgress(), 0.08, 0.85);
      goat.position.set(0.8 - u * 2.7, 0, -13.1 - u * 3.6);
      goat.rotation.y = -2.55;
      calf.position.set(1.3 - u * 3.1, 0, -12.7 - u * 3.9);
      calf.rotation.y = -2.55;
      play(goatAnim, u < 0.96 ? "Walk" : "Idle", dt * 2.2);
      play(calfAnim, u < 0.96 ? "Walk" : "Idle", dt * 2.4);
    } else {
      goat.position.set(-2.2, 0, -17);
      goat.rotation.y = 1.75;
      calf.position.z = -16.6;
      play(goatAnim, "Graze", dt);
      play(calfAnim, elapsed % 14 < 6 ? "Walk" : "Idle", dt);
      const step = Math.min(6, elapsed % 14) * 0.25;
      calf.position.x = -2.3 + step;
      calf.rotation.y = Math.PI / 2;
    }
  }
  halo.material.opacity = 0.34 + 0.06 * Math.sin(4 * time);

  marker.visible = mode === "walk" && index > 0;
  marker.position.set(0, 1 + 0.1 * Math.sin(3 * time), -4 * station());
  marker.rotation.y = time;

  dust.forEach((o, i) => {
    const h = (i * 0.13 + time * 0.24) % 8,
      angle = i * 17 + time * 1.9;
    o.position.set(
      Math.cos(angle) * (1 + h * 0.43),
      h,
      -7 + Math.sin(angle) * (1 + h * 0.43),
    );
    o.visible = focus === "whirlwind_god";
  });

  for (const p of stepPuffs) {
    if (p.life > 0) {
      p.life = Math.max(0, p.life - dt * 1.8);
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.position.y += dt * 0.22;
      p.mesh.material.opacity = p.life * 0.55;
      p.mesh.visible = true;
    } else {
      p.mesh.visible = false;
    }
  }

  frameCount++;
  camera.updateMatrixWorld();
  viewFrustum.setFromProjectionMatrix(
    viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  // Shadows and swell change slowly: they need not be computed on every frame
  renderer.shadowMap.needsUpdate = offline || frameCount % 2 === 0;
  const swellNow = offline || frameCount % 4 === 1;
  for (let i = 0; swellNow && i < foam.count; i++) {
    const x = foam.getX(i),
      y = foam.getY(i);
    const swell = focus === "sea_doors" ? 1.8 : 1.0;
    foam.setZ(
      i,
      swell *
        (0.14 * Math.sin(x * 1.4 + time * 2) +
          0.09 * Math.sin(y * 2 + x - time)),
    );
  }
  if (swellNow) {
    foam.needsUpdate = true;
    water.geometry.computeVertexNormals();
  }

  const spot = playing && !deed ? nearSpot() : null;
  next.hidden = playing && (!!deed || (!spot && !(mode === "walk" && index && distance() <= 1.5)));
  next.textContent = spot
    ? "E · " + spot.label
    : {
        film: "Omitir capítulo →",
        title:
          index === story.length
            ? "Volver a la hacienda"
            : index || resumingOpening()
              ? "Retomar · Job " + chapter()
              : "Comenzar",
        walk: "E · Entrar en la escena",
        end: "",
      }[mode];
  const begin = $("#begin");
  begin.hidden = !(mode === "end" || (mode === "walk" && !index));
  begin.textContent = mode === "end" ? "Volver a empezar" : "Comenzar el relato →";
  $("header b").textContent = "BLL   /   JOB   ·   " + chapter() + " de 42";
  $("h1").textContent =
    mode === "end" ? "La hacienda restaurada" : mode === "walk" && !index ? "La hacienda de Job" : story[index]?.[3] || "La intercesión";
  $("#goal").textContent =
    mode === "end"
      ? "42 / 42 · Fin del libro de Job"
      : mode === "film"
        ? "Job " + chapter() + ":" + verse() + "  ·  " + actor()
        : playing && !index
          ? "Hacienda · " + deedsDone() + " de " + ESTATE_DEEDS
          : playing
            ? "Acércate a la luz · " + Math.ceil(distance()) + " m"
            : story[index]?.[0] || "Job 42";
  const note =
    mode === "film"
      ? contextNote()
      : time < notice.until
        ? notice.text
        : !playing
          ? ""
          : mode === "end"
            ? "Todo ha vuelto, y hay más que antes. Recorre la hacienda con Job."
            : index
              ? direction[index].context
              : "Explora la hacienda de Job, conoce a su familia y cuida de sus animales.";
  const box = $("#context");
  if (box.textContent !== note) {
    box.textContent = note;
    box.classList.remove("fresh");
    void box.offsetWidth;
    box.classList.add("fresh");
  }
  box.hidden = !note;
  document.body.dataset.state = [mode, index, first, job.position.y > 0].join(
    "-",
  );
  document.body.dataset.shot = focus;
  const key = [mode,index,verse(),focus].join("/");
  if (shotKey !== key) {
    orbit = elevation = 0;
    shotKey = key;
  }
  if (mode === "film" && (orbit || elevation)) {
    const arc = new T.Spherical().setFromVector3(camera.position.sub(lookTarget));
    arc.theta += orbit;
    arc.phi = T.MathUtils.clamp(arc.phi - elevation, .2, 1.65);
    camera.position.setFromSpherical(arc).add(lookTarget);
    camera.lookAt(lookTarget);
  }
  document.body.dataset.orbit = String(orbit);
  sky.position.copy(camera.position);
  const directionFrame = {focus,time,elapsed,chapter:chapter(),verse:verse(),vt:verseTime(),
    progress:verseProgress(),stock:props.corral2.visible || focus==="fire_sheep",
    figures,job,god,halo,sun,sky,shaving:shaving(),roaming:roaming(),lost:dressScene.lost,
    strike:focus==="fire_sheep" ? verseTime()-boltAt() : 0, collapse:focus==="house_ruin" ? beat(1) : 0,
    mourned:mode==="film" && chapter()===2 && verse()===12 ? mourned() : 0,
    fog:scene.fog.color, horizon:sky.material.uniforms.horizon.value};
  if(focus==="earth" && chapter()===38) directionFrame.planetTime=elapsed-tracks[index].cues.find(c=>c[4]===4)[0];
  effects.update(directionFrame);
  directUz(directionFrame);
  leviathan.update({ ...directionFrame, on: focus === "leviathan" });
  const scooper = focus === "wadi" && verse() === 20 && figures.M1?.model;
  wadi.update({ ...directionFrame, on: focus === "wadi", beat,
    hands: scooper && { from: 1.9 + 0.55 * 5.7, to: 1.9 + 0.7 * 5.7,
      at: scooper.getObjectByName("handL").getWorldPosition(V()).lerp(scooper.getObjectByName("handR").getWorldPosition(V()), 0.5) } });
  inserts(directionFrame);
  parables.update(directionFrame,lionsPride,jobRigs.JobLlagas?.visual);
  const stage = focus==="depths" ? parables.abyss :
    focus==="horizon" ? parables.horizon :
    focus==="tide" ? parables.sea :
    focus==="earth" ? effects.space : scene;
  renderer.render(stage, camera);
  // A slow machine keeps the motion fluid by giving up some sharpness, in steps
  if (!offline && dt) {
    pace = pace * 0.97 + dt * 0.03;
    if (frameCount % 90 === 0 && pace > 1 / 34 && renderer.getPixelRatio() > 0.7)
      renderer.setPixelRatio(Math.max(0.7, renderer.getPixelRatio() - 0.15));
  }
}
frame();
