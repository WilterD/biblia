// Judges: everything that is drawn. Light, land, people, objects in hand, animals, crowds, fire and rain.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { Kit, LUGARES, noise, cerro, registrar } from "./jueces-decorados.js";
import { REPARTO, persona } from "./jueces-guion.js";
import { clamp, suave } from "./jueces-escena.js";
import { ancho, LARGA } from "./jueces-lana.js";
const { PI, sin, cos, max, min, hypot, abs, floor } = Math;
const V = (...a) => new T.Vector3(...a);
const mezcla = T.MathUtils.lerp;

export const LUCES = {
  //        sun colour, strength, from,          sky,      ground,   strength, zenith,  horizon,  fog, night, storm
  alba: [0xffc795, 2.3, [-14, 7, -9], 0xbfd4ff, 0x9b7460, 1.35, 0x3c5f8f, 0xffb48a, 0.018, 0, 0],
  dia: [0xfff0d2, 2.7, [-9, 19, 8], 0xcfe7ff, 0xa97d5a, 1.5, 0x2d6ba3, 0xdfe0cf, 0.012, 0, 0],
  tarde: [0xffd9a3, 2.6, [-15, 11, 9], 0xc4dcff, 0xad7a55, 1.4, 0x2a5586, 0xf3c795, 0.015, 0, 0],
  ocaso: [0xff9f63, 2.5, [-16, 5, 5], 0x9fb0e0, 0x8d5a4a, 1.15, 0x2b3565, 0xff8c50, 0.02, 0, 0],
  noche: [0x9db8ff, 1.15, [9, 12, 9], 0x6682bc, 0x43363a, 1.05, 0x070d22, 0x1b2746, 0.02, 1, 0],
  luna: [0xb4ccff, 1.7, [8, 13, 10], 0x7896cf, 0x463b40, 1.2, 0x0a1430, 0x263a62, 0.016, 1, 0],
  tormenta: [0xbccadb, 1.35, [-8, 16, 8], 0x9fb0c4, 0x6b5a50, 1.3, 0x2f3a48, 0x808a93, 0.026, 0, 1],
  interior: [0xffdfbb, 1.55, [-4, 4.4, 14], 0xc9bba8, 0x75604f, 1.15, 0x1c1a22, 0x4a3a36, 0.006, 0.4, 0],
};

export async function crearMundo({ offline }) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(42, 1, 0.08, 240);
  const renderer = new T.WebGLRenderer({ antialias: !offline, powerPreference: "high-performance" });
  const gl = renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
  const lento = /SwiftShader|llvmpipe|Software/i.test((info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || "");
  renderer.setPixelRatio(lento ? 1 : min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.AgXToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = !lento;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  document.body.prepend(renderer.domElement);
  const medir = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", medir);
  medir();

  const sun = new T.DirectionalLight(), hemi = new T.HemisphereLight(), contra = new T.DirectionalLight(0x9ecbff, 0.6);
  sun.castShadow = !lento;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 60 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  contra.position.set(9, 8, -16);
  const lumbres = [0, 1, 2].map(() => new T.PointLight(0xff8a3d, 0, 15, 1.7));
  scene.add(sun, sun.target, hemi, contra, ...lumbres);
  scene.fog = new T.FogExp2(0xffffff, 0.02);
  const sky = new T.Mesh(new T.SphereGeometry(150, 32, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { zenit: { value: new T.Color() }, horizonte: { value: new T.Color() }, noche: { value: 0 }, tormenta: { value: 0 }, rayo: { value: 0 }, t: { value: 0 }, sol: { value: V() } },
    vertexShader: "varying vec3 r;void main(){r=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 r;uniform vec3 zenit,horizonte,sol;uniform float noche,tormenta,rayo,t;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 v=normalize(r);float y=max(v.y,0.);vec3 c=mix(horizonte,zenit,smoothstep(0.,.55,y));
        vec2 p=v.xz/(y+.22)*1.6+vec2(t*.012,0.);float q=n(p*1.5)*.5+n(p*3.1)*.3+n(p*7.)*.2;
        c=mix(c,mix(horizonte*1.12,vec3(.32,.35,.4),tormenta),smoothstep(.52-.2*tormenta,.86,q)*smoothstep(.02,.2,y)*(.42+.45*tormenta)*(1.-.75*noche));
        float d=max(0.,dot(v,normalize(sol)));c+=(1.-noche)*(1.-tormenta)*(horizonte*.35*pow(d,14.)+vec3(1.,.85,.6)*smoothstep(.9994,.9998,d));
        c+=noche*vec3(.9,.95,1.)*smoothstep(.9985,.9989,d);
        vec2 g=vec2(atan(v.x,v.z)*62.,v.y*78.);float s=h(floor(g));c+=noche*step(.988,s)*smoothstep(.42,.08,length(fract(g)-.5))*(.5+.5*sin(t*2.+s*900.))*smoothstep(.02,.25,y);
        c+=rayo*vec3(.6,.7,.9);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -9;
  scene.add(sky);

  // ---- models and clips -------------------------------------------------------------------------
  const loader = new GLTFLoader(), archivos = new Map();
  const glb = (n) => archivos.get(n) || (archivos.set(n, loader.loadAsync(n + ".glb")), archivos.get(n));
  const clips = {}, brazos = {}, piernas = {};
  const PIERNA = /^(root|hips|thigh|shin|foot|toe)/;
  for (const n of ["Satanas", "Mensajero", "Soldado", "Siervo", "Gestos"])
    for (const c of (await glb(n)).animations) {
      clips[c.name] = new T.AnimationClip(c.name, c.duration, c.tracks.filter((k) => !/morph/i.test(k.name)));
      brazos[c.name] = new T.AnimationClip(c.name + ".a", c.duration, clips[c.name].tracks.filter((k) => !PIERNA.test(k.name)));
      piernas[c.name] = new T.AnimationClip(c.name + ".p", c.duration, clips[c.name].tracks.filter((k) => PIERNA.test(k.name)));
    }
  for (const o of (await glb("Dioses")).scene.children) o.updateMatrixWorld(true), registrar("dios_" + o.name, o.geometry.clone().applyMatrix4(o.matrixWorld));
  const brillo = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.4, "#fff8");
    g.addColorStop(1, "#fff0");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })();
  const halo = (color, s, o) => {
    const h = new T.Sprite(new T.SpriteMaterial({ map: brillo, color, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending }));
    h.scale.setScalar(s);
    return h;
  };

  // Head of each model: where the eyes and the crown of the head are, in model space
  const cabezas = new Map();
  function cabeza(file, raiz) {
    if (cabezas.has(file)) return cabezas.get(file);
    const caja = new T.Box3(), ojos = new T.Box3(), p = V();
    raiz.updateMatrixWorld(true);
    raiz.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const h = o.skeleton.bones.findIndex((b) => b.name === "head"), { position: a, skinIndex: s, skinWeight: w } = o.geometry.attributes, ojo = /^Ojo/.test(o.material.name);
      for (let i = 0; i < a.count; i++) {
        let peso = 0;
        for (let j = 0; j < 4; j++) if (s.getComponent(i, j) === h) peso += w.getComponent(i, j);
        if (peso < 0.9) continue;
        p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
        (ojo ? ojos : /^(Piel|Pelo)/.test(o.material.name) ? caja : null)?.expandByPoint(p);
      }
    });
    const c = { alto: caja.max.y, ojos: ojos.isEmpty() ? caja.max.y - 0.13 : (ojos.min.y + ojos.max.y) / 2, z: 0, frente: ojos.isEmpty() ? 0.09 : ojos.max.z, ancho: 0.082 };
    c.z = c.frente - 0.1;
    cabezas.set(file, c);
    return c;
  }
  const pieza = (f) => {
    const k = new Kit();
    f(k);
    return k.mesh();
  };
  function tocado(op, c) {
    const g = new T.Group(), y = c.alto, z = c.z;
    if (op.corona) g.add(pieza((k) => {
      for (let i = 0; i < 14; i++) k.put("box", 0xe5b54a, 0.108 * sin(i * 0.4488), y - 0.045, z + 0.118 * cos(i * 0.4488), 0.05, 0.045, 0.012, [0, i * 0.4488, 0]);
      for (let i = 0; i < 7; i++) k.put("cone", 0xf0c860, 0.108 * sin(i * 0.8976), y, z + 0.118 * cos(i * 0.8976), 0.018, 0.065, 0.012);
    }));
    if (op.casco) g.add(pieza((k) => {
      k.put("ball", op.casco, 0, y - 0.045, z, 0.118, 0.1, 0.132).put("cone", op.casco, 0, y + 0.075, z, 0.028, 0.09, 0.028).put("ring", 0x6d5a3a, 0, y - 0.06, z, 0.12, 0.134, 0.22, [PI / 2, 0, 0]);
    }));
    if (op.penacho) g.add(pieza((k) => {
      k.put("ring", 0xa9793b, 0, y - 0.055, z, 0.113, 0.127, 0.3, [PI / 2, 0, 0]);
      for (let i = 0; i < 22; i++) k.put("box", i % 2 ? 0xb8463a : 0xd9b26a, 0.108 * sin(i * 0.2856), y + 0.02, z + 0.122 * cos(i * 0.2856), 0.02, 0.15, 0.01, [0, i * 0.2856, 0]);
    }));
    if (op.mitra) g.add(pieza((k) => k.put("drum", 0xf2ead6, 0, y + 0.03, z - 0.01, 0.112, 0.13, 0.126).put("ball", 0xf2ead6, 0, y + 0.09, z - 0.01, 0.11, 0.05, 0.122).put("box", 0xe5b54a, 0, y - 0.01, z + 0.12, 0.13, 0.03, 0.012)));
    if (op.venda) g.add(pieza((k) => {
      for (let i = 0; i < 16; i++) k.put("box", 0xd9cbb0, (c.ancho + 0.014) * sin(i * 0.3927), c.ojos, z + 0.02 + 0.098 * cos(i * 0.3927), 0.044, 0.042, 0.01, [0, i * 0.3927, 0]);
    }));
    if (op.trenzas) g.add(pieza((k) => {
      for (let i = 0; i < 7; i++) {
        const a = PI + (i - 3) * 0.42;
        for (let j = 0; j < 9; j++) k.put("ball", j === 8 ? 0xb0563a : 0x2c1a12, (0.1 + 0.008 * j) * sin(a), c.ojos + 0.03 - j * 0.042, z + (0.108 + 0.007 * j) * cos(a), 0.02 - j * 0.0008, 0.028, 0.02);
      }
    }));
    if (op.luz) {
      const h = halo(0xffe2a0, 1.05, 0.5);
      h.position.set(0, c.ojos, z - 0.2);
      g.add(h);
    }
    return g;
  }

  const ojosFijos = new WeakSet();
  // One person: model, own cloth, headgear, mixer
  async function figura(nombre) {
    const [file, escala = 1, tinte = 0xffffff, op = {}] = persona(nombre), g = await glb(file), raiz = SkeletonUtils.clone(g.scene);
    const obj = new T.Group(), caras = [], ojos = [], acero = [], tela = new T.Color(tinte).lerp(new T.Color(1, 1, 1), 0.2).multiplyScalar(file === "Bildad" ? 2.1 : 1.08), copia = new Map();
    const c = cabeza(file, raiz);
    raiz.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = o.receiveShadow = !lento;
      const n = o.material.name;
      if (/^Acero/.test(n)) acero.push(o); // some models carry their own sword
      if (/^(Ojo|Brasa|Brillo)/.test(n) && o.isSkinnedMesh) {
        // the eye stays rigid in the head, a little forward so that the white shows in close shots; only the lids move
        if (!ojosFijos.has(o.geometry)) {
          const h = o.skeleton.bones.findIndex((b) => b.name === "head"), { position: p, skinIndex: s, skinWeight: w } = o.geometry.attributes;
          for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.0048), s.setXYZW(i, h, 0, 0, 0), w.setXYZW(i, 1, 0, 0, 0);
          o.geometry.morphAttributes = {};
          ojosFijos.add(o.geometry);
        }
        o.morphTargetInfluences = o.morphTargetDictionary = undefined;
        ojos.push(o);
      } else if (/^(Tela|Cuero|Metal|Gema|Acero)/.test(n) && o.morphTargetInfluences) {
        o.geometry.morphAttributes = {};
        o.morphTargetInfluences = o.morphTargetDictionary = undefined;
      }
      if (o.morphTargetDictionary) caras.push(o);
      // Yahweh in wrath: the figure of Job without its white glare, lit by the fire around him, and never lost in the mist
      if (op.ira && !/^Brillo/.test(n)) {
        const [color, brasa, k] = { Piel: [0xe0a468, 0xffb84a, 0.42], Pelo: [0xf2ece0, 0xffa050, 0.12], Tela: [0xcdb48c, 0xff4a14, 0.1], Cuero: [0x8a5a1e, 0xffa030, 0.3], Ojo: [0xff7a18, 0xff5a08, 3], Brasa: [0xff5a10, 0xff5208, 3.4] }[n.replace(/[^A-Za-z].*$/, "")] || [0xffffff, 0, 0];
        o.material = o.material.clone();
        o.material.color.set(color);
        o.material.emissive.set(brasa);
        o.material.emissiveIntensity = k;
        o.material.fog = false;
      }
      if (/^Tela/.test(n) && (tinte !== 0xffffff || op.luz || file === "Bildad")) {
        if (!copia.has(o.material)) {
          const m = o.material.clone();
          m.color.multiply(tela);
          if (op.luz) (m.emissive = new T.Color(0xffd890)), (m.emissiveIntensity = 0.42);
          copia.set(o.material, m);
        }
        o.material = copia.get(o.material);
      }
    });
    obj.add(raiz);
    Array.isArray(escala) ? raiz.scale.set(...escala) : raiz.scale.setScalar(escala);
    const h = {};
    raiz.traverse((o) => o.isBone && (h[o.name.replace(".", "")] = o));
    // headgear is measured on the model at rest and handed to the head bone
    const cuerpo = raiz.getObjectByProperty("isSkinnedMesh", true).skeleton, reposo = cuerpo.boneInverses[cuerpo.bones.findIndex((b) => b.name === "head")];
    const poner = (que) => {
      const g = tocado(que, c);
      g.applyMatrix4(reposo);
      h.head.add(g);
      return g;
    };
    const { venda: conVenda, ...fijo } = op;
    if (Object.keys(fijo).length) poner(fijo);
    let venda = null, mata = null, ciego = null, llanto = null, cinto = null, vapor = null, viste = 0, lino = null, ropa = null;
    if (op.ira) {
      const g = resplandor(raiz);
      g.applyMatrix4(reposo);
      h.head.add(g);
    }
    let corona = null, heridas = null, herido = 0, sangra = null;
    // Blood on the head (9:53): it is laid on the face and the headdress with rays, in the pose of rest, and moves with the head
    const abrirCabeza = () => {
      const mallas = [], rayo = new T.Raycaster(), caja = new T.Box3();
      let hueso = null;
      raiz.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const m = new T.Mesh(o.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }));
        mallas.push(m);
        hueso ??= o.skeleton.boneInverses[o.skeleton.bones.findIndex((b) => b.name === "head")];
      });
      const toca = (x, y, z, dx, dy, dz) => (rayo.set(V(x, y, z), V(dx, dy, dz).normalize()), rayo.intersectObjects(mallas)[0]);
      const g = pieza((k) => {
        const gota = (q, w, l) => {
          if (!q) return;
          const n = q.face.normal.clone();
          if (n.dot(rayo.ray.direction) > 0) n.negate();
          caja.expandByPoint(q.point);
          k.put("ball", noise(q.point.y * 90) > 0.6 ? 0x6e0b08 : 0x640907, q.point.x + n.x * 0.001, q.point.y + n.y * 0.001, q.point.z + n.z * 0.001, w, l, 0.0016, new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n));
        };
        // the wound, on the crown towards the forehead
        for (let i = 0; i < 70; i++) { const a = i * 2.4, r = 0.062 * Math.sqrt(noise(i)); gota(toca(0.03 + r * cos(a), c.alto + 0.4, c.z + 0.055 + r * sin(a), 0, -1, 0), 0.013 + 0.008 * noise(i + 3), 0.013 + 0.008 * noise(i + 7)); }
        // the streams, down the brow, beside the nose, the temple and the cheek into the beard
        for (const [x0, x1, largo, w] of [[0.02, 0.026, 0.24, 0.0085], [0.045, 0.052, 0.2, 0.007], [0.066, 0.074, 0.25, 0.008], [-0.012, -0.03, 0.15, 0.006], [0.034, 0.036, 0.11, 0.0055]])
          for (let i = 0; i < 120; i++) {
            const u = i / 119, x = x0 + (x1 - x0) * u + 0.004 * sin(u * 11 + x0 * 90);
            gota(toca(x, c.alto - 0.01 - largo * u, c.z + 0.6, 0, 0, -1), w * (0.8 + 0.25 * sin(u * 9 + x0 * 200)) * (i > 115 ? 1.35 : 1), 0.0105);
          }
      });
      g.applyMatrix4(hueso);
      h.head.add(g);
      return g;
    };
    // Thumbs and great toes are separate pieces of the skin: each one can fold into its root (1:6)
    const abrirHeridas = () => {
      const piel = [];
      raiz.traverse((o) => o.isSkinnedMesh && /^Piel/.test(o.material.name) && piel.push(o));
      const o = piel[0], geo = (o.geometry = o.geometry.clone()), pos = (geo.attributes.position = geo.attributes.position.clone()), { skinIndex: s, skinWeight: w } = geo.attributes, idx = geo.index.array;
      const claves = new Map(), id = [], padre = [], raizDe = (a) => { while (padre[a] !== a) a = padre[a] = padre[padre[a]]; return a; };
      for (let i = 0; i < pos.count; i++) {
        const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((x) => Math.round(x * 5e3)).join();
        if (!claves.has(k)) claves.set(k, padre.push(padre.length) - 1);
        id[i] = claves.get(k);
      }
      for (let i = 0; i < idx.length; i += 3) (padre[raizDe(id[idx[i]])] = raizDe(id[idx[i + 1]])), (padre[raizDe(id[idx[i + 1]])] = raizDe(id[idx[i + 2]]));
      const partes = {}, p = V();
      for (let i = 0; i < pos.count; i++) {
        let j = 0;
        for (let q = 1; q < 4; q++) if (w.getComponent(i, q) > w.getComponent(i, j)) j = q;
        const hueso = o.skeleton.bones[s.getComponent(i, j)].name.replace(".", "");
        if (!/^(hand|toe)[LR]$/.test(hueso)) continue;
        const a = (partes[hueso] ??= new Map()), n = raizDe(id[i]);
        if (!a.has(n)) a.set(n, { v: [], caja: new T.Box3() });
        a.get(n).v.push(i), a.get(n).caja.expandByPoint(p.fromBufferAttribute(pos, i));
      }
      const lista = [];
      for (const [hueso, a] of Object.entries(partes)) {
        const mano = hueso.startsWith("hand"), piezas = [...a.values()].filter((q) => q.v.length < 100), c = V(), m = o.skeleton.boneInverses[o.skeleton.bones.findIndex((b) => b.name.replace(".", "") === hueso)];
        // the thumb looks forward at rest; the great toe is the one nearest the other foot
        const d = piezas.sort((x, y) => (mano ? y.caja.max.z - x.caja.max.z : abs(x.caja.getCenter(c).x) - abs(y.caja.getCenter(c).x)))[0];
        const base = d.caja.getCenter(V());
        mano ? (base.z = d.caja.min.z + 0.012) : (base.z = d.caja.min.z + 0.006);
        const muñon = new T.Mesh(new T.SphereGeometry(mano ? 0.0125 : 0.0115, 12, 8), new T.MeshStandardMaterial({ color: 0x6e0f0c, roughness: 0.45 }));
        muñon.position.copy(base).applyMatrix4(m);
        h[hueso].add(muñon);
        // a strip of linen around the palm or the front of the foot
        const venda = pieza((k) => {
          for (let i = 0; i < 4; i++) mano ? k.put("ball", i % 2 ? 0xd8cbb2 : 0xc9b99b, 0.341 * Math.sign(base.x), 0.905 - 0.017 * i, 0.016, 0.031, 0.0125, 0.055) : k.put("ball", i % 2 ? 0xd8cbb2 : 0xc9b99b, 0.112 * Math.sign(base.x), 0.036, 0.1 + 0.019 * i, 0.055, 0.032, 0.013);
          mano ? k.put("ball", 0x7a1a14, base.x, base.y - 0.012, base.z + 0.008, 0.022, 0.026, 0.02) : k.put("ball", 0x7a1a14, base.x, 0.034, base.z - 0.002, 0.024, 0.02, 0.022);
        });
        venda.applyMatrix4(m);
        h[hueso].add(venda);
        lista.push({ mano, hueso, base, v: d.v, eran: d.v.map((i) => V().fromBufferAttribute(pos, i)), muñon, venda });
      }
      return { pos, lista };
    };
    const mixer = new T.AnimationMixer(raiz), acciones = new Map();
    let activas = [];
    const accion = (lib, n) => {
      const clip = lib[n] || lib.Idle;
      if (!acciones.has(clip)) acciones.set(clip, mixer.clipAction(clip));
      return acciones.get(clip);
    };
    const f = {
      nombre, obj, raiz, h, escala: Array.isArray(escala) ? escala[1] : escala, op, mixer, caras, ojos, acero, semilla: noise(nombre.length * 7 + nombre.charCodeAt(0)) * 5, manos: null,
      coronar(si) {
        if (si && !corona) corona = poner({ corona: 1 });
        if (corona) corona.visible = !!si;
      },
      // 1: linen, turban, sash and ephod; 2: a priest without the ephod (17:5, 17:12, 18:3)
      vestir(n = 0) {
        if (n === viste) return;
        viste = n;
        if (n && !lino) {
          lino = [];
          raiz.traverse((o) => {
            if (!o.isMesh || !/^Tela/.test(o.material.name)) return;
            const m = o.material.clone();
            m.color.set(0xffffff);
            // bleached linen: the dye goes, the shade of the folds stays
            m.onBeforeCompile = (s) => (s.vertexShader = s.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\nvColor.rgb = vec3(0.72, 0.68, 0.58) * (0.72 + 0.5 * smoothstep(0.0, 0.5, dot(vColor.rgb, vec3(0.3, 0.6, 0.1))));\n#endif"));
            m.customProgramCacheKey = () => "lino";
            lino.push([o, o.material, m]);
          });
          const hueso = (g, b) => (g.applyMatrix4(cuerpo.boneInverses[cuerpo.bones.findIndex((x) => x.name === b)]), h[b].add(g), g);
          ropa = {
            mitra: poner({ mitra: 1 }),
            faja: hueso(pieza((k) => {
              for (let i = 0; i < 26; i++) { const a = i * 0.2417; k.put("box", [0x2f4f9f, 0x6f2f7f, 0xa82f36, 0xe0b13c][i % 4], 0.185 * sin(a), 1.035, 0.012 + 0.148 * cos(a), 0.05, 0.07, 0.014, [0, a, 0]); }
              for (const s of [0, 1]) for (let i = 0; i < 6; i++) k.put("box", [0x2f4f9f, 0xa82f36, 0x6f2f7f][i % 3], 0.05 + 0.05 * s, 0.97 - i * 0.055, 0.178 + 0.004 * i, 0.034, 0.056, 0.01);
            }), "hips"),
            efod: hueso((() => { const g = pieza((k) => efodTela(k)); g.scale.set(1.16, 1, 1.62); g.position.set(0, 0.14, 0.012); g.updateMatrix(); return new T.Group().add(g); })(), "chest"),
          };
        }
        for (const [o, antes, m] of lino || []) o.material = n ? m : antes;
        if (ropa) (ropa.mitra.visible = ropa.faja.visible = !!n), (ropa.efod.visible = n === 1);
      },
      // The bandage over the eyes, from 16:21 on
      vendar(si) {
        if (si && !venda) venda = poner({ venda: 1 });
        if (venda) venda.visible = !!si;
      },
      // Blood under both eyes, without opening the wound to the view
      cegar(si) {
        if (si && !ciego) {
          ciego = pieza((k) => {
            for (const s of [-1, 1]) {
              k.put("ball", 0x5c0b08, s * 0.034, c.ojos, c.frente - 0.012, 0.021, 0.011, 0.012);
              for (let i = 0; i < 15; i++) k.put("ball", i % 3 ? 0x6e0b08 : 0x5c0b08, s * (0.036 + 0.0009 * i + 0.003 * sin(i)), c.ojos - 0.008 - i * 0.0068, c.frente - 0.008 - 0.0009 * i, 0.0062 - 0.0002 * i, 0.0075, 0.006);
            }
          });
          ciego.applyMatrix4(reposo);
          h.head.add(ciego);
        }
        if (ciego) ciego.visible = !!si;
      },
      // 3:16: the sheath at the right hip. 0 nothing, 1 the sheath and the hilt, 2 the empty sheath, 3 under the robe: only the hilt shows
      ceñir(n) {
        if (n && !cinto) {
          const cuelga = (g) => (g.position.set(-0.205, 0.965, 0.06), g.rotation.set(-0.16, 0, -0.15), g.updateMatrix(), g.applyMatrix4(cuerpo.boneInverses[cuerpo.bones.findIndex((x) => x.name === "hips")]), h.hips.add(g), g);
          cinto = {
            vaina: cuelga(pieza((k) => { k.box(0x5a3a24, 0, -0.36, 0, 0.022, 0.38, 0.052).box(0xb08a4a, 0, -0.02, 0, 0.028, 0.03, 0.06).box(0xb08a4a, 0, -0.37, 0, 0.028, 0.03, 0.05).rod(0x3d2a1e, [0, 0, -0.02], [0.05, 0.09, -0.02], 0.007); })),
            mango: cuelga(pieza((k) => { k.box(0x9b7a3c, 0, 0.018, 0, 0.03, 0.022, 0.09).drum(0x4a3324, 0, 0.04, 0, 0.015, 0.11).ball(0x9b7a3c, 0, 0.16, 0, 0.02, 0.016, 0.02); })),
          };
        }
        if (cinto) (cinto.vaina.visible = n === 1 || n === 2), (cinto.mango.visible = n === 1 || n === 3);
      },
      // 6:21: he turns into light. k from 0 to 1: the whole body shines, then it thins, rises and lets the sky through
      esfumar(k) {
        if (!k && !vapor) return;
        if (!vapor) {
          vapor = [];
          raiz.traverse((o) => {
            if (!o.isMesh) return;
            const propio = (m) => { const n = m.clone(); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; return n; };
            const antes = o.material, luz = Array.isArray(antes) ? antes.map(propio) : propio(antes);
            vapor.push({ o, antes, luz, base: [luz].flat().map((m) => [m.emissive?.clone(), m.emissiveIntensity, m.opacity, m.transparent]) });
          });
        }
        const brilla = min(1, k / 0.45), claro = k < 0.4 ? 1 : max(0, 1 - (k - 0.4) / 0.58) ** 1.3;
        for (const { o, antes, luz, base } of vapor) {
          o.material = k ? luz : antes;
          if (!k) { o.castShadow = !lento; continue; }
          o.castShadow = !lento && k < 0.5;
          [luz].flat().forEach((m, i) => {
            const [e, f, a, tr] = base[i];
            if (e) m.emissive.copy(e.clone().multiplyScalar(f)).lerp(new T.Color(1.5, 1.32, 0.95), brilla * brilla), (m.emissiveIntensity = 1);
            const trans = tr || claro < 1;
            if (m.transparent !== trans) (m.transparent = trans), (m.needsUpdate = true);
            m.opacity = a * claro;
          });
        }
        raiz.position.y = 0.85 * max(0, k - 0.3) ** 1.6;
      },
      // where the lips are now, in the world
      labios(v) {
        return h.head.localToWorld(v.set(0, c.ojos - 0.072, c.frente + 0.004).applyMatrix4(reposo));
      },
      // 2:4: tears that run down both cheeks, one after another
      llorar(si, t = 0) {
        if (si && !llanto) {
          llanto = [];
          const agua = new T.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.08, transparent: true, opacity: 0.85 });
          for (let i = 0; i < 6; i++) {
            const m = new T.Mesh(new T.SphereGeometry(0.0062, 8, 6), agua), g = new T.Group();
            g.matrixAutoUpdate = false;
            g.matrix.copy(reposo);
            g.add(m);
            h.head.add(g);
            llanto.push([g, m]);
          }
        }
        (llanto || []).forEach(([g, m], i) => {
          g.visible = !!si;
          const s = i % 2 ? 1 : -1, u = (t * 0.55 + i * 0.37) % 1;
          m.position.set(s * (0.038 + 0.008 * u), c.ojos - 0.014 - 0.085 * u * u, c.frente - 0.006 - 0.010 * u);
          m.scale.set(0.8, 1.5, 0.7);
        });
      },
      // 16:22: the hair begins to grow. k goes from a shadow on the scalp to a finger of curls
      crecer(k = 0) {
        if (!k) return void (mata && (mata.visible = false));
        if (!mata) {
          const mallas = [], rayo = new T.Raycaster(), M = new T.Matrix4();
          raiz.traverse((o) => o.isSkinnedMesh && /^Piel/.test(o.material.name) && mallas.push(new T.Mesh(o.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }))));
          const sitios = [];
          for (let i = 0; i < 900; i++) {
            // even points of a dome over the skull; the face stays free
            const y = 1 - (i / 900) * 1.18, r = Math.sqrt(max(0, 1 - y * y)), a = i * 2.39996, dx = r * sin(a), dz = r * cos(a);
            if (dz > 0.15 && y < 0.42 + 0.32 * dz) continue;
            if (abs(dx) > 0.7 && y < 0.12) continue;
            rayo.set(V(dx * 0.5, c.alto - 0.1 + y * 0.5, c.z + dz * 0.5), V(-dx, -y, -dz).normalize());
            const q = rayo.intersectObjects(mallas)[0];
            if (q) sitios.push([q.point.clone(), V(dx, y, dz).normalize(), i]);
          }
          mata = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshStandardMaterial({ color: 0x2c1a12, roughness: 0.95 }), sitios.length);
          mata.sitios = sitios;
          mata.frustumCulled = false;
          mata.applyMatrix4(reposo);
          h.head.add(mata);
        }
        mata.visible = true;
        if (mata.k === k) return;
        mata.k = k;
        const M = new T.Matrix4(), Q = new T.Quaternion(), arriba = V(0, 1, 0), D = V(), P = V(), S = V();
        mata.sitios.forEach(([p, n, i], j) => {
          const largo = (0.003 + 0.025 * k) * (0.8 + 0.4 * noise(i)), ancho = 0.0075 + 0.0045 * k;
          D.copy(n).add(P.set(0.5 * sin(i * 1.7), -0.35 * k, 0.5 * cos(i * 2.3)).multiplyScalar(k)).normalize();
          mata.setMatrixAt(j, M.compose(P.copy(p).addScaledVector(D, largo * 0.45), Q.setFromUnitVectors(arriba, D), S.set(ancho, largo, ancho)));
        });
        mata.instanceMatrix.needsUpdate = true;
      },
      // Both fists closed on what they hold
      empuñar(k = 0) {
        for (const o of caras) if ("Grip" in o.morphTargetDictionary) o.morphTargetInfluences[o.morphTargetDictionary.Grip] = k;
      },
      sangrar(si) {
        if (si && !sangra) sangra = abrirCabeza();
        if (sangra) sangra.visible = !!si;
      },
      // 0 whole, 1 without thumbs, 2 without thumbs and great toes, 3 the same, bandaged
      herir(n = 0) {
        if (n === herido) return;
        heridas ??= abrirHeridas();
        herido = n;
        for (const q of heridas.lista) {
          const falta = n >= (q.mano ? 1 : 2);
          q.v.forEach((i, j) => (falta ? heridas.pos.setXYZ(i, q.base.x, q.base.y, q.base.z) : heridas.pos.setXYZ(i, q.eran[j].x, q.eran[j].y, q.eran[j].z)));
          q.muñon.visible = falta && n < 3;
          q.venda.visible = n === 3;
        }
        heridas.pos.needsUpdate = true;
      },
      // where the wounds are, in the world: [{ mano, p }]
      get cortes() {
        return (heridas?.lista || []).map((q) => ({ mano: q.mano, p: q.muñon.getWorldPosition(V()) }));
      },
      // mix: [[library, clip, weight, seconds]]
      pose(mix) {
        const ahora = new Set(mix.map((m) => accion(m[0], m[1])));
        for (const a of activas) if (!ahora.has(a)) a.stop();
        for (const [lib, n, w, t] of mix) {
          const a = accion(lib, n), d = a.getClip().duration;
          if (!a.isRunning()) a.play();
          a.enabled = true;
          a.paused = false;
          a.setEffectiveWeight(w);
          a.time = UNA_VEZ.has(n) ? clamp(t, 0, d - 0.01) : ((t % d) + d) % d;
        }
        activas = [...ahora];
        mixer.update(0);
      },
      cara(boca, t, animo) {
        const k = (t + f.semilla) % 3.89, val = { Speak: boca * 0.8, VisemeO: boca * 0.4 * (0.5 + 0.5 * sin(t * 11)), Blink: animo === "susto" ? 0 : max(animo === "sueño" || animo === "muerto" ? 1 : animo === "dolor" ? 0.88 : 0, 1 - suave(abs(k - 0.16), 0.012, 0.115)), Smile: animo === "alegre" ? 0.55 : 0, Concern: animo === "dolor" || animo === "susto" ? 1.25 : animo === "pena" ? 0.9 : 0.1, Resolve: animo === "ira" ? 1.35 : animo === "firme" ? 0.6 : 0.1, Shorn: op.rapado ? 1 : 0, Grip: f.asido ? 0.8 : 0 };
        for (const o of caras) for (const n in val) if (n in o.morphTargetDictionary) o.morphTargetInfluences[o.morphTargetDictionary[n]] = val[n];
        for (const o of ojos) o.visible = val.Blink < 0.82;
      },
    };
    return f;
  }
  const UNA_VEZ = new Set(["Gird", "Draw", "Thrust", "Grapple", "Strain", "Shove", "Brace", "Struck", "Fall", "Collapse"]);

  // The ephod of 8:27 and 17:5: two panels, straps, belt and breastpiece
  const efodTela = (k) => {
      const hilos = [0xe0b13c, 0x2f4f9f, 0x6f2f7f, 0xe0b13c, 0xa82f36, 0xefe6d2, 0xe0b13c];
    for (const z of [0.1, -0.1]) {
      // front and back are two panels: the sides stay open
      for (let i = 0; i < 21; i++) k.put("box", hilos[i % 7], -0.23 + i * 0.023, 0.93 - (abs(i - 10) > 8 ? 0.03 : 0), z, 0.0236, abs(i - 10) > 8 ? 0.62 : 0.72, 0.022);
      k.put("box", 0xe0b13c, 0, 0.585, z, 0.49, 0.03, 0.032).put("box", 0xe0b13c, 0, 1.285, z, 0.4, 0.025, 0.032);
    }
    k.put("box", 0x6f2f7f, 0, 0.86, 0, 0.53, 0.075, 0.25).put("box", 0xe0b13c, 0, 0.9, 0, 0.535, 0.012, 0.256).put("box", 0xe0b13c, 0, 0.82, 0, 0.535, 0.012, 0.256).rod(0x6f2f7f, [0.08, 0.84, 0.13], [0.13, 0.5, 0.14], 0.018).rod(0x6f2f7f, [0.05, 0.84, 0.13], [0.05, 0.54, 0.14], 0.018);
    for (const s of [-1, 1]) k.put("box", 0xe0b13c, s * 0.155, 1.32, 0.055, 0.075, 0.022, 0.15, [0.42, 0, 0]).put("box", 0xe0b13c, s * 0.155, 1.32, -0.055, 0.075, 0.022, 0.15, [-0.42, 0, 0]).put("ball", 0xe0b13c, s * 0.155, 1.36, 0, 0.044, 0.018, 0.036).put("ball", 0x20242c, s * 0.155, 1.371, 0, 0.03, 0.018, 0.027);
    k.put("box", 0xe0b13c, 0, 1.1, 0.118, 0.27, 0.27, 0.02).put("box", 0x8a2f3a, 0, 1.1, 0.126, 0.24, 0.24, 0.014);
    const gemas = [0xc0392b, 0xe6b43c, 0x2f9f6a, 0x8f1f2f, 0x2f5fc0, 0xe6f0f4, 0xd07a2a, 0x8a8f98, 0x7a3fa0, 0x5fb0b0, 0x3a2f2a, 0x4f8f5a];
    gemas.forEach((c, i) => k.put("ball", c, -0.075 + 0.075 * (i % 3), 1.19 - 0.06 * floor(i / 3), 0.136, 0.022, 0.018, 0.014));
  };

  // ---- objects in hand --------------------------------------------------------------------------
  const TELA_ROJA = 0x9a3a2e;
  const OBJETOS = {
    espada: (k) => k.box(0xc3c8ce, 0, 0.1, 0, 0.045, 0.62, 0.012).put("cone", 0xc3c8ce, 0, 0.77, 0, 0.0225, 0.1, 0.006).box(0x9b7a3c, 0, 0.07, 0, 0.15, 0.03, 0.035).drum(0x4a3324, 0, -0.07, 0, 0.016, 0.14).ball(0x9b7a3c, 0, -0.085, 0, 0.026, 0.026, 0.026),
    lanza: (k) => k.drum(0x6b4a30, 0, -0.95, 0, 0.016, 2.0).put("cone", 0xb9bec4, 0, 1.16, 0, 0.034, 0.24, 0.012),
    hacha: (k) => k.drum(0x5f4129, 0, -0.16, 0, 0.017, 0.66).put("box", 0xb4bac1, 0, 0.42, 0.075, 0.018, 0.13, 0.11).put("box", 0xd5dade, 0, 0.42, 0.14, 0.007, 0.17, 0.03).put("box", 0x7f868d, 0, 0.42, -0.02, 0.034, 0.08, 0.06),
    aguijada: (k) => k.drum(0x6b4a30, 0, -0.75, 0, 0.02, 1.9).put("cone", 0xb9bec4, 0, 1.2, 0, 0.022, 0.14, 0.022),
    vara: (k) => k.drum(0x6b4a30, 0, -0.95, 0, 0.018, 1.45),
    mayal: (k) => k.drum(0x7a5636, 0, -0.16, 0, 0.02, 1.62).ball(0x6b4a30, 0, 1.44, 0, 0.032, 0.09, 0.032),
    antorcha: (k) => k.drum(0x5a3c27, 0, -0.18, 0, 0.022, 0.62).ball(0x2c2220, 0, 0.47, 0, 0.05, 0.08, 0.05),
    mazo: (k) => k.drum(0x6b4a30, 0, -0.12, 0, 0.018, 0.5).put("drum", 0x8a6238, 0, 0.36, 0, 0.06, 0.2, 0.06, [0, 0, PI / 2]),
    puñal: (k) => k.box(0xd2d7dc, 0, 0.1, 0, 0.036, 0.3, 0.01).put("cone", 0xd2d7dc, 0, 0.45, 0, 0.018, 0.1, 0.005).box(0x9b7a3c, 0, 0.075, 0, 0.09, 0.025, 0.03).drum(0x4a3324, 0, -0.05, 0, 0.015, 0.12),
    lunetas: (k) => {
      for (let i = 0; i <= 14; i++) { const a = PI + (PI * i) / 14; k.ball(0x8a5a2c, 0.25 * cos(a), 0.2 + 0.3 * sin(a), 0.04 + 0.06 * sin(a) * -1, 0.016, 0.016, 0.016); }
      for (let i = 0; i < 7; i++) {
        const a = PI + (PI * (i + 1)) / 8, x = 0.25 * cos(a), y = 0.13 + 0.3 * sin(a), z = 0.05 - 0.06 * sin(a);
        for (let j = 0; j < 7; j++) { const b = PI + (PI * j) / 6, g = 0.006 + 0.011 * sin((PI * j) / 6); k.ball(0xf0bf45, x + 0.04 * cos(b), y + 0.04 * sin(b), z, g, g, 0.007); }
      }
    },
    // a newborn in its swaddling bands
    bebé: (k) => {
      k.ball(0xeadfc8, 0, 0.09, 0, 0.21, 0.085, 0.095).ball(0xc98f68, 0.2, 0.125, 0, 0.066, 0.068, 0.064).ball(0x3a2618, 0.235, 0.14, 0, 0.05, 0.062, 0.062).ball(0xeadfc8, 0.19, 0.1, 0, 0.075, 0.075, 0.088);
      for (let i = 0; i < 4; i++) k.put("ring", 0xb99f78, -0.13 + i * 0.075, 0.09, 0, 0.088, 0.088, 0.1, [0, PI / 2, 0]);
    },
    ropas: (k) => { [0xeae2d0, 0x7a93b8, 0xe6d6b4, 0xa85a48, 0xf0eadc].forEach((c, i) => k.box(c, 0.01 * (i % 2), 0.05 * i, 0, 0.42 - 0.02 * i, 0.048, 0.28, [0, 0.08 * (i % 3) - 0.08, 0])); },
    // 9:53, a piece of an upper millstone: the eye in the middle and one side broken off
    muela: (k) => {
      for (let i = 0; i < 11; i++) { const a = -0.4 + i * 0.42; k.put("box", i % 2 ? 0x8d8378 : 0x7d7469, 0.2 * cos(a), 0.09, 0.2 * sin(a), 0.2, 0.15, 0.15, [0, -a, 0]); }
      for (let i = 0; i < 5; i++) k.put("rock", 0x6f675d, 0.17 * cos(4.75 + i * 0.22), 0.08, 0.17 * sin(4.75 + i * 0.22), 0.07, 0.06, 0.07, [i, i, 0]);
      for (let i = 0; i < 9; i++) { const a = -0.3 + i * 0.5; k.put("box", 0x5c554d, 0.2 * cos(a), 0.167, 0.2 * sin(a), 0.17, 0.006, 0.014, [0, -a, 0]); }
    },
    panes: (k) => {
      for (let i = 0; i < 5; i++) k.drum(i % 2 ? 0xe2bd7c : 0xd2a563, 0.17 * cos(i * 1.257), 0.004 + 0.02 * (i % 2), 0.12 * sin(i * 1.257), 0.105, 0.022);
      k.drum(0xe8c78a, 0, 0.045, 0, 0.11, 0.022);
      for (let i = 0; i < 9; i++) k.ball(0x7d5226, 0.17 * cos(i * 2.4) * noise(i), 0.066, 0.12 * sin(i * 2.4) * noise(i + 4), 0.013, 0.004, 0.013);
    },
    canasta: (k) => {
      k.drum(0xa9743c, 0, 0, 0, 0.19, 0.13);
      for (let i = 0; i < 3; i++) k.put("ring", i % 2 ? 0x8a5a2c : 0xc48f50, 0, 0.03 + 0.05 * i, 0, 0.19, 0.19, 0.2, [PI / 2, 0, 0]);
      for (let i = 0; i < 9; i++) k.ball(i % 2 ? 0x8d3f2a : 0xa8553a, 0.13 * cos(i * 2.4) * (0.4 + 0.6 * noise(i)), 0.15 + 0.025 * noise(i + 3), 0.13 * sin(i * 2.4) * (0.4 + 0.6 * noise(i)), 0.06, 0.04, 0.05);
      k.rod(0xead9bd, [-0.1, 0.17, 0.02], [0.14, 0.22, 0.06], 0.012);
    },
    olla2: (k) => k.jar(0, 0, 0.6),
    // a jar with the lit torch hidden inside (7:16), and what is left of it
    tea: (k) => ((k.level = -0.33), k.jar(0, 0.03, 0.55), (k.level = 0), k).put("drum", 0xffa040, 0, 0.0, 0, 0.055, 0.02, 0.055).drum(0x5a3c27, 0, -0.02, 0, 0.018, 0.14),
    cascos: (k) => {
      for (let i = 0; i < 13; i++) k.put("box", i % 2 ? 0xa55d34 : 0x8a4a28, 0.36 * cos(i * 2.4) * noise(i), 0.02, 0.36 * sin(i * 2.4) * noise(i + 6), 0.09, 0.014, 0.07, [0.3 * noise(i), i, 0.4 * noise(i + 3)]);
    },
    cuerno: (k) => {
      // a ram's horn in one piece: thin at the lips, it widens and curls up to the pale mouth
      const en = (u) => [0.012 * sin(u * 5), 0.37 * u, 0.20 * u ** 2.3], n = 26;
      for (let i = 0; i < n; i++) {
        const u = i / n, r = 0.0095 + 0.036 * u ** 1.35;
        k.rod(u > 0.86 ? 0xd9c19a : u < 0.06 ? 0xcdb48a : i % 4 === 0 ? 0x5b3c26 : 0x74503a, en(u), en((i + 1.5) / n), r);
      }
      k.rod(0x2a1a12, en(1.052), en(1.062), 0.036);
    },
    quijada: (k) => {
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) k.ball(0xe6dac0, s * (0.012 + i * 0.005), i * 0.045, 0.002 * i * i, 0.014, 0.034, 0.024);
      k.ball(0xe6dac0, 0, -0.03, 0, 0.026, 0.05, 0.03);
    },
    copa: (k) => k.put("cone", 0xd6a24a, 0, 0.07, 0, 0.045, 0.1, 0.045, [PI, 0, 0]).drum(0xd6a24a, 0, -0.02, 0, 0.032, 0.012),
    honda: (k) => k.rod(0x7a5a3a, [0, 0, 0], [0.02, 0.62, 0], 0.006).rod(0x7a5a3a, [0.02, 0, 0], [0.05, 0.62, 0], 0.006).ball(0x8d8378, 0.035, 0.63, 0, 0.034, 0.028, 0.034),
    pandero: (k) => {
      k.put("drum", 0xe4cfa6, 0, 0.17, 0, 0.15, 0.03, 0.15, [PI / 2, 0, 0]).put("ring", 0x9a4a35, 0, 0.17, 0, 0.152, 0.152, 0.5);
      for (let i = 0; i < 6; i++) k.ball(0xe0b84f, 0.152 * cos(i * 1.047), 0.17 + 0.152 * sin(i * 1.047), 0, 0.02, 0.02, 0.012);
    },
    cántaro: (k) => k.jar(0, 0, 0.72),
    cesto: (k) => {
      k.drum(0xa87f49, 0, 0, 0, 0.19, 0.16).put("ring", 0x7d5a30, 0, 0.16, 0, 0.19, 0.19, 0.35, [PI / 2, 0, 0]);
      for (let i = 0; i < 6; i++) k.ball(i % 2 ? 0xd9a75c : 0xc58d44, 0.1 * cos(i), 0.17, 0.1 * sin(i), 0.07, 0.05, 0.07);
    },
    cofre: (k) => k.box(0x7a5033, 0, 0, 0, 0.38, 0.2, 0.26).box(0x5e3d28, 0, 0.2, 0, 0.4, 0.06, 0.28).box(0xd9a441, 0, 0.12, 0.135, 0.07, 0.09, 0.02),
    hierro: (k) => k.drum(0x4a3324, 0, -0.09, 0, 0.018, 0.15).drum(0x55585e, 0, 0.05, 0, 0.0085, 0.36).put("cone", 0xff6a1e, 0, 0.45, 0, 0.0105, 0.1, 0.0105),
    crisol: (k) => {
      k.drum(0x5a4238, 0, 0.0, 0.02, 0.085, 0.12, 0.085).put("cone", 0x5a4238, 0, 0.0, 0.02, 0.085, 0.08, 0.085, [PI, 0, 0]).drum(0xffa63c, 0, 0.105, 0.02, 0.07, 0.02);
      for (const s of [-1, 1]) k.rod(0x3a3d42, [s * 0.1, 0.05, 0.02], [s * 0.16, 0.05, -0.24], 0.011);
    },
    aceite: (k) => k.ball(0xb5673f, 0, 0.05, 0, 0.055, 0.07, 0.055).drum(0xb5673f, 0, 0.1, 0, 0.02, 0.06).put("ring", 0x8a4a2c, 0, 0.16, 0, 0.024, 0.024, 0.14, [PI / 2, 0, 0]),
    efodDoblado: (k) => k.box(0xefe6d2, 0, 0, 0, 0.42, 0.05, 0.3).box(0x2f4f9f, 0, 0.05, 0, 0.4, 0.025, 0.28).box(0xa82f36, 0, 0.075, 0, 0.38, 0.02, 0.26).box(0xe0b13c, 0, 0.095, 0, 0.2, 0.014, 0.2).box(0x6f2f7f, 0, 0.1, 0.09, 0.4, 0.014, 0.05),
    // seven green withies (16:8), and the new ropes in a coil (16:12)
    mimbres: (k) => {
      for (let i = 0; i < 7; i++) {
        const y = 0.03 + 0.022 * (i % 3), z = 0.03 * (i - 3);
        for (let j = 0; j < 6; j++) k.rod(i % 2 ? 0x7d9a45 : 0x5f7f35, [-0.6 + j * 0.2, y - 0.012 * (j - 2.5) ** 2, z * (0.5 + 0.13 * abs(j - 2.5))], [-0.4 + j * 0.2, y - 0.012 * (j - 1.5) ** 2, z * (0.5 + 0.13 * abs(j - 1.5))], 0.011 - 0.0011 * j);
        if (i % 2) k.ball(0x8fae50, 0.5 - 0.1 * i, y + 0.01, z, 0.04, 0.008, 0.016);
      }
      k.put("ring", 0xc9ad78, 0, 0.05, 0, 0.055, 0.06, 0.3, [0, PI / 2, 0]);
    },
    cuerdas: (k) => {
      for (let i = 0; i < 6; i++) k.put("ring", i % 2 ? 0xd8c08c : 0xc4a870, 0.01 * cos(i * 2), 0.02 + i * 0.022, 0.01 * sin(i * 2), 0.15, 0.15, 0.24, [PI / 2, 0, 0]);
    },
    bolsa: (k) => k.ball(0x9c7648, 0, 0.09, 0, 0.1, 0.1, 0.09).drum(0x9c7648, 0, 0.17, 0, 0.04, 0.05).put("ring", 0xe0bb72, 0, 0.18, 0, 0.045, 0.045, 0.2, [PI / 2, 0, 0]),
    ídolo: (k) => k.dios("astarot", 0, 0, 0.44),
    // 6:29, the strip of Gideon's tunic: his blue and his gold hem, with torn edges
    jirón: (k) => {
      for (let i = 0; i < 12; i++) {
        const dobla = 0.018 * sin(i * 0.8), a = 0.13 - 0.02 * abs(sin(i * 2.3));
        k.box(i > 9 ? 0xd9bd77 : i % 5 === 2 ? 0x4a6e66 : 0x547a71, 0.008 * sin(i * 1.7), -0.02 - i * 0.02, dobla, a, 0.024, 0.008, [0.25 * cos(i * 0.8), 0.12 * sin(i), 0]);
      }
      for (let i = 0; i < 5; i++) k.box(0x547a71, -0.05 + i * 0.024, 0.006, 0, 0.008, 0.02 + 0.016 * noise(i), 0.006, [0, 0, 0.4 * (noise(i + 4) - 0.5)]);
    },
    cuenco: (k) => k.put("cone", 0xa55d34, 0, 0.04, 0, 0.13, 0.1, 0.13, [PI, 0, 0]).drum(0xf6f1e4, 0, 0.075, 0, 0.115, 0.012),
    panal: (k) => {
      k.ball(0xd79a2b, 0, 0.05, 0, 0.13, 0.05, 0.09);
      for (let i = 0; i < 12; i++) k.drum(i % 3 ? 0xf0b83a : 0xa86d1c, 0.1 * cos(i * 2.4) * (i / 12), 0.085, 0.07 * sin(i * 2.4) * (i / 12), 0.014, 0.018);
    },
    piedra: (k) => k.put("rock", 0x93806d, 0, 0.12, 0, 0.17, 0.13, 0.15),
    leña: (k) => {
      for (let i = 0; i < 6; i++) k.rod(i % 2 ? 0x6b4a30 : 0x553823, [-0.32, 0.04 + 0.05 * (i % 3), -0.05 + 0.05 * (i % 2)], [0.32, 0.05 + 0.05 * ((i + 1) % 3), -0.04 + 0.05 * (i % 2)], 0.028);
    },
    gavilla: (k) => {
      for (let i = 0; i < 9; i++) k.rod(i % 2 ? 0xd9ae4c : 0xc79a3c, [-0.36, 0.06 + 0.03 * cos(i), 0.03 * sin(i)], [0.4, 0.06 + 0.1 * cos(i), 0.1 * sin(i)], 0.018);
    },
    rama: (k) => {
      k.rod(0x5b4027, [-0.75, 0, 0], [0.7, 0.1, 0], 0.035);
      for (let i = 0; i < 12; i++) k.ball(i % 2 ? 0x5d7a35 : 0x6f8c40, 0.15 + 0.07 * (i % 9), 0.06 + 0.1 * sin(i * 2), 0.14 * cos(i * 2.4), 0.12, 0.05, 0.09);
    },
    puertas: (k) => {
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.put("box", i % 2 ? 0x6b4630 : 0x7a5338, s * 0.09, -0.62 + i * 0.32, 0, 0.1, 0.31, 2.5);
      for (const z of [-0.85, 0, 0.85]) k.put("box", 0x44383a, 0, -0.14, z, 0.34, 1.26, 0.09);
      k.put("box", 0x44383a, 0, 0.3, 0, 0.42, 0.12, 2.8);
    },
  };
  const DOS = new Set(["mimbres", "cuerdas", "crisol", "efodDoblado", "muela", "olla2", "panes", "canasta", "cántaro", "cesto", "cofre", "bolsa", "ídolo", "cuenco", "panal", "piedra", "leña", "gavilla"]);
  const hechos = new Map();
  const objeto = (n) => {
    if (!hechos.has(n)) hechos.set(n, pieza(OBJETOS[n]));
    const src = hechos.get(n);
    const m = new T.Mesh(src.geometry, src.material);
    m.castShadow = true;
    return m;
  };
  const a = V(), b = V(), c3 = V(), ejeX = V(), ejeY = V(), ejeZ = V(), base = new T.Matrix4();
  // Put the object in the hands as they are in this frame. Returns the tip, for flames.
  function asir(f, nombre, ry, vierte = 0) {
    if (f.lleva !== nombre) {
      if (f.cosa) scene.remove(f.cosa);
      f.cosa = nombre ? objeto(nombre) : null;
      f.lleva = nombre;
      if (f.cosa) scene.add(f.cosa);
    }
    f.asido = !!nombre;
    if (!f.cosa) return null;
    f.cosa.visible = true;
    const frente = c3.set(sin(ry), 0, cos(ry));
    f.h.handL.getWorldPosition(a);
    f.h.handR.getWorldPosition(b);
    if (DOS.has(nombre)) {
      f.cosa.position.copy(a).lerp(b, 0.5).addScaledVector(frente, 0.07);
      f.cosa.position.y -= nombre === "cántaro" ? 0.12 : 0.03;
      f.cosa.rotation.set(vierte ? 1.35 : 0, ry, 0, "YXZ");
      if (vierte) f.cosa.position.y += 0.1;
      return f.cosa.position;
    }
    if (nombre === "puertas" || nombre === "rama") {
      // across the shoulders
      f.h.neck.getWorldPosition(f.cosa.position);
      f.cosa.position.addScaledVector(frente, -0.3).y += nombre === "puertas" ? 0.18 : 0.1;
      f.cosa.rotation.set(0, ry + (nombre === "puertas" ? PI / 2 : 0), 0);
      return null;
    }
    if (nombre === "jirón") {
      // it hangs from the fingers
      f.cosa.position.copy(b).addScaledVector(frente, 0.05).add(V(0, 0.01, 0));
      f.cosa.rotation.set(0, ry, 0);
      return null;
    }
    // Ehud is left-handed (3:15, 3:21)
    if (nombre === "puñal") b.copy(a);
    if (nombre === "cuerno" && f.sopla) {
      // the mouthpiece on the lips, the horn goes forward and its curve rises
      f.labios(f.cosa.position);
      ejeY.copy(frente).setY(0.04).normalize();
      ejeX.crossVectors(ejeY, V(0, 1, 0)).normalize();
      ejeZ.crossVectors(ejeX, ejeY);
      f.cosa.quaternion.setFromRotationMatrix(base.makeBasis(ejeX, ejeY, ejeZ));
      return null;
    }
    if (nombre === "mayal") {
      // both fists close on the stick: it goes from the right hand to the left one and on
      ejeY.copy(a).sub(b).normalize();
      f.cosa.position.copy(b).addScaledVector(ejeY, 0.02).addScaledVector(frente, 0.05);
      ejeX.crossVectors(ejeY, frente).normalize();
      ejeZ.crossVectors(ejeX, ejeY);
      f.cosa.quaternion.setFromRotationMatrix(base.makeBasis(ejeX, ejeY, ejeZ));
      return null;
    }
    const codo = f.h[nombre === "puñal" ? "forearmL" : "forearmR"].getWorldPosition(V());
    ejeY.copy(b).sub(codo).normalize();
    f.cosa.position.copy(b).addScaledVector(ejeY, 0.07);
    if (nombre === "lanza" || (nombre === "vara" && !f.apunta) || nombre === "honda") ejeY.set(0, 1, 0).addScaledVector(frente, nombre === "honda" ? 0.2 : 0.06);
    else if (nombre === "cuerno") {
      ejeY.copy(frente).setY(0.32);
      // with the other hand busy, only the right one holds it
      f.cosa.position.copy(b).lerp(a, f.otra ? 0 : 0.5).addScaledVector(frente, -0.12);
    } else if (nombre === "vara" && f.apunta) {
      // the angel reaches out with the staff until its tip touches (6:21)
      ejeY.copy(b).sub(f.apunta).normalize();
      f.cosa.position.copy(f.apunta).addScaledVector(ejeY, 0.95);
    } else if (nombre === "copa" || nombre === "pandero") ejeY.set(0, 1, 0);
    else if (b.y > codo.y + 0.1) ejeY.setY(ejeY.y + 0.8);
    else if (nombre === "antorcha") ejeY.set(0, 1, 0).addScaledVector(frente, 0.35);
    else if (f.apunta) {
      // the hammer looks for the head of the peg, and points up while the arm is raised
      ejeY.copy(f.apunta).sub(b);
      ejeY.y += 2.6 * max(0, b.y - f.apunta.y - 0.05);
    } else if (nombre === "puñal") ejeY.copy(frente).setY(0.05).lerp(c3.set(0, -1, 0), f.baja || 0);
    else ejeY.multiplyScalar(0.55).addScaledVector(frente, 0.85);
    ejeY.normalize();
    ejeX.crossVectors(ejeY, frente);
    if (ejeX.lengthSq() < 0.01) ejeX.set(cos(ry), 0, -sin(ry));
    ejeX.normalize();
    ejeZ.crossVectors(ejeX, ejeY);
    f.cosa.quaternion.setFromRotationMatrix(base.makeBasis(ejeX, ejeY, ejeZ));
    return nombre === "antorcha" ? b.copy(f.cosa.position).addScaledVector(ejeY, 0.5) : null;
  }

  // 4:18-21: the blanket. A cloth laid over the body as it is in this frame: over the lap of who sits, up to the shoulders of who lies.
  // Every point hangs from the highest bone below it and falls to the ground at the sides
  const MANTA = [30, 20], HUESOS = [["hips", 0.215], ["spine", 0.205], ["chest", 0.205], ["thighL", 0.185], ["thighR", 0.185], ["shinL", 0.155], ["shinR", 0.155], ["footL", 0.12], ["footR", 0.12], ["toeL", 0.085], ["toeR", 0.085]];
  const TRAMOS = [["hips", "spine"], ["spine", "chest"], ["thighL", "shinL"], ["thighR", "shinR"], ["shinL", "footL"], ["shinR", "footR"], ["footL", "toeL"], ["footR", "toeR"], ["hips", "thighL"], ["hips", "thighR"], ["thighL", "thighR"], ["shinL", "shinR"], ["footL", "footR"], ["thighL", "shinR"], ["shinL", "footR"]];
  // 6:27-32: the piece that Gideon's tunic left on the Asherah: a tear at the hip through which the linen shows
  function rasgar(f, si, ry) {
    if (!si) return void (f.roto?.parent && scene.remove(f.roto));
    f.roto ??= pieza((k) => {
      for (let i = 0; i < 9; i++) k.box(0xe9dcc0, 0.006 * sin(i * 2.1), -0.03 - i * 0.02, -0.004, 0.115 - 0.03 * abs(sin(i * 1.9 + 0.6)), 0.024, 0.012);
      for (let i = 0; i < 9; i++) for (const l of [-1, 1]) k.box(0x1d454c, l * (0.062 - 0.015 * abs(sin(i * 1.9 + 0.6))) + 0.006 * sin(i * 2.1), -0.032 - i * 0.02, 0.002, 0.012, 0.022, 0.014, [0, 0, l * 0.5 * sin(i * 2.3)]);
    });
    if (!f.roto.parent) scene.add(f.roto);
    f.h.hips.getWorldPosition(f.roto.position).add(V(sin(ry) * 0.186 + cos(ry) * 0.09, 0.0, cos(ry) * 0.186 - sin(ry) * 0.09));
    f.roto.rotation.y = ry + 0.35;
    f.roto.visible = f.obj.visible;
  }
  function arropar(f, si) {
    if (!si) return void (f.manta?.parent && scene.remove(f.manta));
    const [nu, nv] = MANTA;
    if (!f.manta) {
      const g = new T.PlaneGeometry(1, 1, nu, nv), tinte = new Float32Array((nu + 1) * (nv + 1) * 3), col = new T.Color();
      for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) col.set(i < 2 || i > nu - 2 || j < 1 || j > nv - 1 ? 0xd8c09a : i % 7 === 3 ? 0xb58a5a : 0x7b4a56).toArray(tinte, k * 3);
      g.setAttribute("color", new T.BufferAttribute(tinte, 3));
      f.manta = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.DoubleSide, flatShading: true, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -900 }));
      f.manta.frustumCulled = false;
      f.manta.castShadow = f.manta.receiveShadow = !lento;
    }
    if (!f.manta.parent) scene.add(f.manta);
    f.obj.updateMatrixWorld(true);
    const p = {}, r = Object.fromEntries(HUESOS), e = f.escala, piso = f.obj.position.y;
    for (const [n] of HUESOS) p[n] = f.h[n].getWorldPosition(V());
    const pies = p.footL.clone().add(p.footR).multiplyScalar(0.5), eje = pies.sub(p.hips).setY(0).normalize(), lado = V(-eje.z, 0, eje.x), echado = p.chest.y - piso < 0.45;
    const u = (q) => (q.x - p.hips.x) * eje.x + (q.z - p.hips.z) * eje.z, u0 = echado ? u(p.chest) - 0.06 : -0.02, u1 = max(u(p.toeL), u(p.toeR), u(p.footL), u(p.footR)) + 0.2;
    const bolas = TRAMOS.flatMap(([a, b]) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => { const q = p[a].clone().lerp(p[b], k); return [u(q), (q.x - p.hips.x) * lado.x + (q.z - p.hips.z) * lado.z, q.y - piso, (r[a] + (r[b] - r[a]) * k) * e]; })), pos = f.manta.geometry.attributes.position;
    for (let j = 0, k = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++, k++) {
        const a = u0 + ((u1 - u0) * i) / nu, b = -0.62 + (1.24 * j) / nv;
        let y = 0.02 + 0.012 * abs(sin(i * 1.3 + j * 0.7));
        for (const [x, z, h, q] of bolas) {
          const d = hypot(a - x, b - z);
          y = max(y, d < q ? h + Math.sqrt(q * q - d * d) + 0.08 : h + 0.08 - 2.1 * (d - q));
        }
        y += 0.010 * sin(i * 0.9 + 2.2 * sin(j * 0.8)) * (y > 0.06 ? 1 : 0);
        pos.setXYZ(k, p.hips.x + eje.x * a + lado.x * b, piso + y, p.hips.z + eje.z * a + lado.z * b);
      }
    pos.needsUpdate = true;
    f.manta.geometry.computeVertexNormals();
  }

  // Wrists tied together: turns of new rope, green withies or bronze fetters. They follow the hands in every frame, the threads part
  // as the strain grows, and when the hands fly apart each wrist keeps its turns and a loose end (15:14, 16:9, 16:12)
  const ATADURA = { soga: [0xcdb27c, 0xa98a55, 0.013], mimbre: [0x7d9a45, 0x55752f, 0.009], bronce: [0xb98a3e, 0x8a5f26, 0.014] };
  function atar(f, tipo, gasto = 0) {
    if (f.atado?.tipo !== tipo) {
      if (f.atado) scene.remove(f.atado.g);
      f.atado = null;
      if (tipo) {
        const [c1, c2, r] = ATADURA[tipo], g = new T.Group(), n = tipo === "bronce" ? 1 : 4;
        const vueltas = () => pieza((k) => {
          for (let i = 0; i < n; i++) n === 1 ? k.put("drum", c1, 0, 0, 0, 0.05, 0.05, 0.05).put("ring", c2, 0, 0.026, 0, 0.05, 0.05, 0.12, [PI / 2, 0, 0]).put("ring", c2, 0, -0.026, 0, 0.05, 0.05, 0.12, [PI / 2, 0, 0]) : k.put("ring", i % 2 ? c1 : c2, 0, (i - 1.5) * r * 1.9, 0, 0.044, 0.044, r * 7, [PI / 2 + 0.16 * (i % 2 ? 1 : -1), 0, 0]);
        });
        const eslabon = pieza((k) => (tipo === "bronce" ? k.put("ring", c1, 0, 0, 0, 0.019, 0.03, 0.055) : k.put("drum", c1, 0, 0, 0, r, 1, r)));
        const lazo = new T.InstancedMesh(eslabon.geometry, eslabon.material, 16);
        lazo.frustumCulled = false;
        const munecas = [vueltas(), vueltas()];
        for (const m of munecas) m.castShadow = true;
        g.add(...munecas, lazo);
        scene.add(g);
        f.atado = { tipo, g, munecas, lazo };
      }
    }
    if (!f.atado) return false;
    if (!f.atado.g.parent) scene.add(f.atado.g);
    const { munecas, lazo } = f.atado, M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), P = V(), D = V(), arriba = V(0, 1, 0);
    const p = ["L", "R"].map((s, i) => {
      const mano = f.h["hand" + s].getWorldPosition(V()), eje = mano.clone().sub(f.h["forearm" + s].getWorldPosition(V())).normalize();
      munecas[i].position.copy(mano).addScaledVector(eje, -0.035);
      munecas[i].quaternion.setFromUnitVectors(arriba, eje);
      munecas[i].scale.setScalar(f.escala);
      return munecas[i].position;
    });
    const d = p[0].distanceTo(p[1]), rota = tipo !== "bronce" ? d > 0.42 : d > 0.8;
    const barra = (i, a, b, g = 1) => (D.copy(b).sub(a), P.copy(a).addScaledVector(D, 0.5), lazo.setMatrixAt(i, M.compose(P, Q.setFromUnitVectors(arriba, D.clone().normalize()), S.set(g, D.length(), g))));
    for (let i = 0; i < 16; i++) lazo.setMatrixAt(i, M.makeScale(0, 0, 0));
    if (tipo === "bronce" && !rota) {
      const n = 13, cae = 0.5 * Math.sqrt(max(0, 0.66 ** 2 - d * d)), en = (u) => p[0].clone().lerp(p[1], u).add(V(0, -4 * cae * u * (1 - u), 0));
      for (let i = 0; i < n; i++) {
        const a = en(i / n), b = en((i + 1) / n);
        Q.setFromUnitVectors(arriba, D.copy(b).sub(a).normalize()).multiply(new T.Quaternion().setFromAxisAngle(arriba, i % 2 ? PI / 2 : 0));
        lazo.setMatrixAt(i, M.compose(a.lerp(b, 0.5), Q, S.setScalar(1)));
      }
    } else if (!rota) for (let i = 0; i < 6; i++) {
      // six threads that give way one after the other
      const s = (i - 2.5) * 0.013, e = V(0, s, 0.012 * (i % 2 ? 1 : -1));
      if (gasto < (i + 1.4) / 7.2) barra(i, p[0].clone().add(e), p[1].clone().sub(e), 1);
      else for (const k of [0, 1]) barra(6 + ((i * 2 + k) % 10), p[k].clone().add(e), p[k].clone().lerp(p[1 - k], 0.3).add(V(0.03 * sin(i * 3), 0.03 * (i % 3) - 0.05, 0.03 * cos(i * 5))), 0.8);
    } else for (const k of [0, 1]) for (let j = 0; j < 3; j++) barra(k * 3 + j, p[k], p[k].clone().add(V(0.05 * sin(j * 2.2 + k), -0.13 - 0.03 * j, 0.05 * cos(j * 2.2))), 0.9);
    lazo.instanceMatrix.needsUpdate = true;
    return rota;
  }
  // An image that breaks: the same stone in some thirty pieces, that fall, jump a little and stay. u: seconds since the blow
  const nada = new T.BufferGeometry();
  function quebrar(o, u) {
    let q = o.userData.quiebra;
    if (u < 0) {
      if (q) (o.geometry = q.entera), (q.g.visible = false);
      return;
    }
    if (!q) {
      const src = o.geometry, { position: p, normal: n, color: c } = src.attributes, N = 30, tri = p.count / 3, g = new T.Group(), mat = o.material.clone(), semillas = [], listas = Array.from({ length: N }, () => []);
      mat.side = T.DoubleSide;
      const centro = (t) => [0, 1, 2].map((j) => (p.array[t * 9 + j] + p.array[t * 9 + 3 + j] + p.array[t * 9 + 6 + j]) / 3);
      for (let i = 0; i < N; i++) semillas.push(centro(floor(noise(i * 7 + 2) * tri)));
      for (let t = 0; t < tri; t++) {
        const m = centro(t);
        let k = 0, d = 1e9;
        semillas.forEach((s, i) => { const e = (s[0] - m[0]) ** 2 + (s[1] - m[1]) ** 2 + (s[2] - m[2]) ** 2; if (e < d) (d = e), (k = i); });
        listas[k].push(t);
      }
      const piezas = listas.filter((l) => l.length > 3).map((l, i) => {
        const geo = new T.BufferGeometry(), dato = (a) => { const x = new Float32Array(l.length * 9); l.forEach((t, j) => x.set(a.array.subarray(t * 9, t * 9 + 9), j * 9)); return new T.BufferAttribute(x, 3); };
        geo.setAttribute("position", dato(p)), geo.setAttribute("normal", dato(n)), geo.setAttribute("color", dato(c));
        geo.computeBoundingBox();
        const m = geo.boundingBox.getCenter(V()), s = geo.boundingBox.getSize(V());
        geo.translate(-m.x, -m.y, -m.z);
        const malla = new T.Mesh(geo, mat), a = Math.atan2(m.x, m.z) + 0.8 * (noise(i) - 0.5), v = 0.35 + 0.9 * noise(i + 5);
        malla.castShadow = true;
        g.add(malla);
        // heavy pieces hardly go away; the head and the arms jump
        const alto = m.y, vy = 0.2 + 1.1 * (alto / 1.6) * noise(i + 9), piso = max(0.02, 0.32 * min(s.x, s.y, s.z)), T1 = (vy + Math.sqrt(vy * vy + 19.6 * max(0, alto - piso))) / 9.8;
        return { malla, m, vx: v * sin(a), vz: v * cos(a), vy, piso, T1, giro: [3 * (noise(i + 1) - 0.5), 2 * (noise(i + 2) - 0.5), 3 * (noise(i + 3) - 0.5)] };
      });
      o.add(g);
      q = o.userData.quiebra = { entera: src, g, piezas };
    }
    o.geometry = nada;
    q.g.visible = true;
    for (const { malla, m, vx, vy, vz, piso, T1, giro } of q.piezas) {
      const w = min(u, T1), T2 = 0.22, r = clamp((u - T1) / T2, 0, 1), k = w + 0.12 * r;
      malla.position.set(m.x + vx * k, u < T1 ? m.y + vy * w - 4.9 * w * w : piso + 0.05 * sin(PI * r), m.z + vz * k);
      malla.rotation.set(giro[0] * k * 1.6, giro[1] * k, giro[2] * k * 1.6);
    }
  }

  // What goes in the left hand while the right one holds something else (7:20). Returns the tip, for flames
  function asirOtra(f, nombre, ry) {
    if (!f.otra && !nombre) return null;
    if (f.otra?.n !== nombre) {
      if (f.otra) scene.remove(f.otra.o);
      f.otra = nombre ? { n: nombre, o: objeto(nombre) } : null;
      if (f.otra) scene.add(f.otra.o);
    }
    if (!f.otra) return null;
    const o = f.otra.o, frente = c3.set(sin(ry), 0, cos(ry));
    f.h.handL.getWorldPosition(b);
    ejeY.set(0, 1, 0).addScaledVector(frente, 0.25).normalize();
    o.position.copy(b).addScaledVector(ejeY, 0.05);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), ejeY);
    return nombre === "antorcha" ? b.copy(o.position).addScaledVector(ejeY, 0.5) : nombre === "tea" ? b.copy(o.position).setY(o.position.y + 0.06) : null;
  }
  // A round shield on the left forearm, facing outwards
  const rodela = pieza((k) => {
    k.put("drum", 0x7a4f2f, 0, 0, 0, 0.29, 0.035, 0.29, [PI / 2, 0, 0]).put("ring", 0xa9834a, 0, 0, 0.012, 0.285, 0.285, 0.5, [0, 0, 0]).put("ball", 0xc39a55, 0, 0, 0.022, 0.075, 0.075, 0.045);
    for (let i = 0; i < 8; i++) k.put("ball", 0xc39a55, 0.21 * cos(i * 0.785), 0.21 * sin(i * 0.785), 0.024, 0.014, 0.014, 0.01);
  });
  function embrazar(f, si, ry = 0, tinte = 0xffffff) {
    if (!f.escudo && !si) return;
    if (!f.escudo) {
      const m = rodela.material.clone();
      m.color.set(tinte);
      f.escudo = new T.Mesh(rodela.geometry, m);
      f.escudo.castShadow = !lento;
    }
    if (!si) return void (scene.remove(f.escudo), (f.escudo = null));
    if (!f.escudo.parent) scene.add(f.escudo);
    const codo = f.h.forearmL.getWorldPosition(a), mano = f.h.handL.getWorldPosition(b);
    ejeY.copy(mano).sub(codo).normalize();
    ejeZ.set(sin(ry) + 0.75 * cos(ry), 0.05, cos(ry) - 0.75 * sin(ry));
    ejeZ.addScaledVector(ejeY, -ejeZ.dot(ejeY)).normalize();
    ejeX.crossVectors(ejeY, ejeZ);
    f.escudo.position.copy(codo).lerp(mano, 0.62).addScaledVector(ejeZ, 0.075);
    f.escudo.quaternion.setFromRotationMatrix(base.makeBasis(ejeX, ejeY, ejeZ));
  }

  // ---- fire, smoke, dust, rain ------------------------------------------------------------------
  const MAXF = 860;
  const fuegoG = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
  const orig = new T.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4), dato = new T.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4);
  orig.setUsage(T.DynamicDrawUsage);
  dato.setUsage(T.DynamicDrawUsage);
  fuegoG.setAttribute("orig", orig);
  fuegoG.setAttribute("dato", dato); // seed, kind, strength
  const llamas = new T.Mesh(fuegoG, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { t: { value: 0 } },
    vertexShader: `attribute vec4 orig;attribute vec4 dato;uniform float t;varying vec2 q;varying vec4 c;varying float k;varying float tipo;
      void main(){float s=dato.x,v,r=orig.w;tipo=dato.y;vec3 p=orig.xyz;float w=1.,h=1.;q=uv-.5;
        if(tipo<.5){v=fract(t*(1.25+.5*s)+s*7.);p+=vec3(sin(s*41.)*.2,v*.95,cos(s*57.)*.2)*r;p.x+=.09*r*v*sin(t*7.+s*30.);w=.42*(1.-.75*v)*r;h=.62*(1.-.55*v)*r;c=vec4(mix(vec3(1.,.72,.25),vec3(.95,.2,.03),v),(1.-v)*smoothstep(0.,.12,v));}
        else if(tipo<1.5){v=fract(t*.085+s);p+=vec3(sin(s*41.)*.45+v*1.1,v*3.1,cos(s*57.)*.45)*r;w=h=(.5+1.5*v)*r;c=vec4(vec3(.085,.075,.075),.42*(1.-v)*smoothstep(0.,.15,v));}
        else if(tipo<2.5){v=fract(t*.16+s);p+=vec3(sin(s*91.)+v*.5,.12+.32*v,cos(s*37.)*.8)*r;w=(.2+.3*v)*r;h=w*.42;c=vec4(vec3(.30,.215,.14),.17*(1.-v)*smoothstep(0.,.2,v));}
        else if(tipo<3.5){float a=t*(2.+3.*s)+s*50.;p+=vec3(sin(a)*.35,sin(a*1.7)*.22,cos(a*1.3)*.35)*r;w=h=.032;c=vec4(.22,.13,.02,1.);}
        else if(tipo>5.5){v=fract(t*.05+s);p+=vec3(sin(s*41.+v*5.)*(.3+.7*v)+v*v*2.4,v*8.5,cos(s*57.)*(.3+.6*v))*r;w=h=(.9+2.3*v)*r;c=vec4(mix(vec3(.004,.003,.003),vec3(.017,.014,.013),v),.62*(1.-v*v)*smoothstep(0.,.05,v)*smoothstep(0.,.12,dato.z*1.12-v));}
        else if(tipo>4.5){v=fract(t*(.9+.5*s)+s*3.);p+=vec3((sin(s*71.)*.8-v*.5)*r,.1+(1.7*v*(1.-v)*fract(s*17.)+.25)*r,cos(s*33.)*2.2);w=(.22+.4*v)*r;h=w*.7;c=vec4(vec3(.42,.42,.39),.42*(1.-v)*smoothstep(0.,.1,v));}
        else{v=fract(t*.2+s);p+=vec3(sin(s*71.)*.9,.1+2.3*fract(s*13.)+v*.5,cos(s*33.)*.7)*r;w=h=.022;c=vec4(vec3(1.,.86,.55),.7*sin(v*3.14159));}
        c.a*=dato.z;k=s;vec4 m=viewMatrix*vec4(p,1.);if(tipo>.5)c.a*=smoothstep(.8,2.6,-m.z);m.xy+=(uv-.5)*vec2(w,h);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 q;varying vec4 c;varying float k;varying float tipo;
      void main(){vec2 p=q;if(tipo<.5)p.x*=1.+1.6*max(0.,p.y+.2);float d=length(p)*2.;float a=smoothstep(1.,.15,d)*c.a;if(a<.004)discard;
        bool brilla=tipo<.5||(tipo>3.5&&tipo<4.5);gl_FragColor=vec4(c.rgb*a*(brilla?1.7:1.),brilla?a*.18:a);
        #include <colorspace_fragment>
      }`,
  }));
  llamas.frustumCulled = false;
  llamas.renderOrder = 5;
  scene.add(llamas);
  const gotas = (() => {
    const n = 1500, p = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = noise(i) * 26 - 13, y = noise(i + 9000) * 11, z = noise(i + 4000) * 24 - 16;
      p.set([x, y, z, x + 0.05, y - 0.42, z], i * 6);
    }
    const g = new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(p, 3));
    const m = new T.LineSegments(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } },
      vertexShader: "uniform float t;void main(){vec3 p=position;float w=step(.5,fract(float(gl_VertexID)*.5));float y=mod(position.y+w*.42-t*11.,11.);p.y=y-w*.42;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
      fragmentShader: "void main(){gl_FragColor=vec4(.72,.8,.9,.34);}" }));
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  })();

  // ---- land ---------------------------------------------------------------------------------------
  const grano = (() => {
    const c = document.createElement("canvas"), n = 256;
    c.width = c.height = n;
    const x = c.getContext("2d"), d = x.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const u = i % n, w = (i / n) | 0;
      const g = 205 + 30 * noise(i) + 10 * sin((u * 2 * PI) / 64 + 2 * sin((w * 2 * PI) / 128)) + (noise(i + 31) > 0.985 ? -55 : 0);
      d.data.set([g, g, g, 255], i * 4);
    }
    x.putImageData(d, 0, 0);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(60, 60);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const suelo = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, map: grano });
  const aguaM = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, cielo: { value: new T.Color() }, turbia: { value: 0 } }, transparent: true,
    vertexShader: "varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader: `varying vec3 w;uniform float t,turbia;uniform vec3 cielo;void main(){vec2 p=w.xz;p.x-=t*(.55+turbia);
      vec3 n=normalize(vec3(.16*sin(p.x*3.1+sin(p.y*2.3))+.09*sin(p.x*7.7-p.y*5.),1.,.16*sin(p.y*4.7+p.x*1.3)));
      vec3 e=normalize(cameraPosition-w);float f=.14+.86*pow(1.-max(0.,dot(n,e)),3.);
      vec3 c=mix(mix(vec3(.05,.16,.17),vec3(.23,.17,.11),turbia),cielo,f);c+=smoothstep(.94,1.,sin(p.x*5.+3.*sin(p.y*3.)))*.14;gl_FragColor=vec4(c,.93);
      #include <colorspace_fragment>
    }` });
  const trigoG = new T.PlaneGeometry(0.16, 1.05, 1, 3).translate(0, 0.52, 0);
  const hierba = new T.Color(0x7d8246);
  const DENTRO = /^(corredor|sala|casa|molino|templo)$/;
  const SUELOS = { vado: 0xa98a62, monte: 0xa58a68, trigal: 0xb99a5e, encina: 0x9e8a5c, palmera: 0xb39468, vinas: 0xa07c55, campo: 0xa88f5e, fortaleza: 0xb59a76 };

  // Build a place: mesh, moving parts, fires, land
  function lugar(en, op = {}) {
    const k = new Kit(), g = new T.Group();
    LUGARES[en](k, op);
    g.add(k.mesh());
    const partes = {}, r = k.river;
    for (const [n, sub] of Object.entries(k.groups)) {
      partes[n] = sub.mesh();
      partes[n].userData.turn = sub.turn || 0;
      g.add(partes[n]);
    }
    if (!DENTRO.test(en) && !k.llano) {
      const campo = new Kit();
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4, d = 13.5 + 15 * noise(i + 60), x = d * sin(a), z = d * cos(a) - 1;
        if ((r && abs(z - r.z) < r.w * 1.6) || (k.road && abs(x) < 3) || (k.summit && d < 15) || k.solids.some((o) => hypot(o.x - x, o.z - z) < 3)) continue;
        campo.level = -0.05 + (op.cerros ? cerro(x, z) : 0) + suave(d, 17, 60) * 2 - (k.summit ? suave(d, 9.5, 26) * 9 : 0);
        const q = noise(i + 9);
        if (q > 0.72) campo.tree(x, z, 2.2 + 1.3 * noise(i), q > 0.9 ? "cipres" : "olivo");
        else if (q > 0.36) for (let j = 0; j < 5; j++) campo.ball(j % 2 ? 0x77803f : 0x8a8a4c, x + 0.5 * noise(i + j), 0.12, z + 0.5 * noise(i * j + 2), 0.24, 0.17, 0.22);
        else campo.rock(x, z, 0.3 + 0.6 * noise(i + 4));
      }
      g.add(campo.mesh());
    }
    const plano = new T.PlaneGeometry(150, 150, 104, 104).rotateX(-PI / 2), p = plano.attributes.position, col = new Float32Array(p.count * 3), base = new T.Color(SUELOS[en] || 0xb08d66), c = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 75, w = p.getZ(i) / 75, x = u * (14 + 61 * abs(u) ** 1.7), z = w * (14 + 61 * abs(w) ** 1.7) - 2, d = hypot(x, z + 2);
      let y = suave(d, 17, 60) * (2.6 + 2.2 * sin(x * 0.11 + 1) + 2 * cos(z * 0.09 + x * 0.04)) - 0.012;
      let tono = 0.86 + 0.16 * sin(x * 0.7 + 2 * sin(z * 0.4)) * sin(z * 0.6) + 0.1 * noise(i);
      if (k.summit) y -= suave(d, 9.5, 26) * 9;
      if (op.cerros) y = max(y * (z > 8 ? 0.15 : 1), cerro(x, z)) - 0.012;
      if (k.llano) {
        // the level is flat as far as its walls; the hills begin outside
        const f = max(abs(x) - 23, z - 30, -49 - z, 0);
        y = suave(f, 0, 26) * (3 + 2 * sin(x * 0.11 + 1) + 2 * cos(z * 0.09)) - 0.012;
        if (abs(x) < 20 && z > -17.5 && z < 27) tono *= 0.86 + 0.16 * noise(floor(x / 1.4) * 31 + floor(z / 1.1));
      }
      if (r) {
        const q = abs(z - r.z) / r.w;
        y -= 0.62 * (1 - suave(q, 0.72, 1.12));
        if (q < 1.25) tono *= 0.72;
      }
      if (k.road) tono *= abs(x + 0.4 * sin(z * 0.3)) < 1.6 ? 1.16 : 0.9;
      p.setXYZ(i, x, y, z);
      c.copy(base).multiplyScalar(tono);
      if (!DENTRO.test(en) && noise(i * 3 + 5) > 0.8 && !k.road && !(k.llano && z > -18)) c.lerp(hierba, 0.35);
      col.set([c.r, c.g, c.b], i * 3);
    }
    plano.setAttribute("color", new T.BufferAttribute(col, 3));
    plano.computeVertexNormals();
    const tierra = new T.Mesh(plano, suelo);
    tierra.receiveShadow = !lento;
    g.add(tierra);
    if (r) {
      const agua = new T.Mesh(new T.PlaneGeometry(70, r.w * 2.1).rotateX(-PI / 2), aguaM);
      agua.position.set(0, -0.17, r.z);
      partes.agua = agua;
      g.add(agua);
    }
    if (k.wheat) {
      const { x, z, w, d, burnt } = k.wheat, n = 3200, m = new T.InstancedMesh(trigoG, new T.MeshStandardMaterial({ color: 0xffffff, side: T.DoubleSide, roughness: 0.9 }), n), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
      for (let i = 0; i < n; i++) {
        const s = burnt ? 0.35 + 0.5 * noise(i + 7) : 0.8 + 0.4 * noise(i + 7);
        M.compose(V(x + (noise(i) - 0.5) * w, 0, z + (noise(i + 5000) - 0.5) * d), q.setFromEuler(e.set(0.16 * (noise(i + 2) - 0.5), noise(i + 9) * PI, 0.16 * (noise(i + 4) - 0.5))), V(0.35 + 0.4 * noise(i + 1), s, 1));
        m.setMatrixAt(i, M);
        m.setColorAt(i, new T.Color(burnt && noise(i + 3) > 0.3 ? 0x3a2a20 : 0xd2a748).multiplyScalar(0.75 + 0.4 * noise(i + 6)));
      }
      m.castShadow = m.receiveShadow = !lento;
      partes.trigo = m;
      g.add(m);
    }
    return { g, partes, solids: k.solids, fires: k.fires, dentro: DENTRO.test(en) || (en === "tienda" && op.dentro), lampara: k.lampAt, clave: en + JSON.stringify(op) };
  }

  // Objects that belong to a scene and appear at a verse
  const UTILERIA = {
    tumba: (k) => {
      for (let i = 0; i < 30; i++) k.put("rock", i % 2 ? 0x8d7a68 : 0x9b8875, 0.85 * (noise(i) - 0.5) * 1.1, 0.1 + 0.26 * noise(i + 40), 1.7 * (noise(i + 80) - 0.5) - 0.1, 0.2, 0.15, 0.2, [i, i, 0]);
      k.put("box", 0x9b8875, 0, 0.5, -0.95, 0.5, 1.0, 0.16);
    },
    puñal: (k) => ((k.level = 0.45), k.put("box", 0xc3c8ce, 0, 0, 0, 0.42, 0.008, 0.045, [0, 0.4, 0]).put("box", 0x8a5d3b, 0.24, 0.005, -0.1, 0.1, 0.02, 0.05, [0, 0.4, 0])),
    manta: (k) => k.ball(0x7b4a56, 0, 0.13, 0, 0.78, 0.15, 0.36).box(0x8f5a64, 0.1, 0.02, 0, 1.2, 0.05, 0.86),
    peña: (k) => k.put("rock", 0x86705c, 0, 0.9, 0, 1.5, 1.7, 0.9, [0.1, 0.4, 0]).put("rock", 0x7a6552, -1.2, 0.5, 0.2, 0.8, 0.9, 0.7, [0, 1, 0.2]),
    // the offering of 6:19-21, on the rock
    caldo: (k) => k.put("drum", 0x5f3c20, 0.05, 0.004, 0.04, 0.36, 0.006, 0.2).put("drum", 0x6d4726, 0.3, 0.003, 0.14, 0.16, 0.006, 0.1),
    ceniza: (k) => {
      k.put("drum", 0x2a2522, 0, 0.003, 0, 0.44, 0.006, 0.26);
      for (let i = 0; i < 16; i++) k.put("rock", i % 3 ? 0x3a3432 : 0x8a837d, 0.36 * cos(i * 2.4) * noise(i), 0.015, 0.2 * sin(i * 2.4) * noise(i + 6), 0.03, 0.014, 0.03);
    },
    // dew: over the fleece, or over the whole threshing floor
    // 6:40, the whole floor wet with dew, and under the fleece the dry shape that it leaves when it is lifted
    rociada: (k) => {
      k.drum(0x8f6d45, 0, 0, -1.25, 3.26, 0.026);
      for (let i = 0; i < 44; i++) k.box(0xd3b17c, 0, 0.018, ((i + 0.5) / 44 - 0.5) * LARGA, 2 * ancho((i + 0.5) / 44), 0.016, LARGA / 43);
      for (let i = 0; i < 1100; i++) {
        const a = i * 2.39996, d = 4.2 * Math.sqrt((i + 6) / 1100), x = d * cos(a) + 0.1 * (noise(i) - 0.5), z = d * sin(a) - 0.5, r = 0.006 + 0.009 * noise(i + 7);
        if (abs(x) > ancho(min(1, max(0, z / LARGA + 0.5))) + 0.03 || abs(z) > LARGA / 2 + 0.03) k.ball(0xdff4ff, x, hypot(x, z + 1.25) < 3.26 ? 0.03 : 0.006, z, r, r * 0.75, r);
      }
    },
    manto: (k) => {
      k.box(0x7d2f3c, 0, 0.004, 0, 1.2, 0.02, 0.95);
      for (let i = 0; i < 46; i++) k.put("ring", 0xe8b93e, 0.75 * (noise(i) - 0.5), 0.045 + 0.05 * noise(i + 5), 0.5 * (noise(i + 9) - 0.5), 0.035, 0.035, 0.09, [noise(i) * 3, 0, noise(i + 1) * 3]);
    },
// 8:27: a priest's vestment without sleeves, of gold, blue, purple, scarlet and linen, on its stand
    efod: (k) => {
      k.drum(0x6b4630, 0, 0, 0, 0.2, 0.05).drum(0x6b4630, 0, 0, 0, 0.032, 1.5).rod(0x6b4630, [-0.24, 1.4, 0], [0.24, 1.4, 0], 0.024);
      efodTela(k);
    },
    // the crescents that hung from the necks of the camels (8:21)
    tela: (k) => k.box(0x7d2f3c, 0, 0.004, 0, 1.2, 0.02, 0.95).box(0xa84a50, 0, 0.005, 0.44, 1.2, 0.022, 0.05).box(0xa84a50, 0, 0.005, -0.44, 1.2, 0.022, 0.05),
    purpura: (k) => k.box(0x5a2470, 0, 0, 0, 0.62, 0.09, 0.44).box(0x6f2f8a, 0.03, 0.09, 0.01, 0.56, 0.08, 0.4, [0, 0.12, 0]).box(0xe0b13c, 0.03, 0.125, 0.21, 0.56, 0.02, 0.012, [0, 0.12, 0]).ball(0xe0b13c, -0.4, 0.05, 0.1, 0.07, 0.05, 0.07).put("ring", 0xe8b93e, 0.42, 0.03, 0.12, 0.1, 0.1, 0.3, [PI / 2, 0, 0]),
losa: (k) => k.put("rock", 0x85786b, 0, 0.16, 0, 1.05, 0.34, 0.62, [0, 0.3, 0]).put("rock", 0x7a6d60, 0.55, 0.12, 0.12, 0.6, 0.28, 0.5, [0.1, 1.1, 0]).put("rock", 0x8f8272, -0.6, 0.1, -0.1, 0.5, 0.25, 0.45, [0, 2, 0.1]),
    olivo: (k) => k.tree(0, 0, 3, "olivo"),
    // looks along +z; the pole goes between the two horses and the yoke rests on their necks
    carro: (k) => {
      for (const s of [-1, 1]) k.box(0x7d3327, s * 0.45, 0.58, 0, 0.05, 0.6, 0.8).box(0x8d8f98, s * 0.45, 1.18, 0, 0.07, 0.05, 0.84);
      k.box(0x6b4630, 0, 0.5, 0, 0.92, 0.08, 0.86).box(0x7d3327, 0, 0.56, 0.42, 0.92, 0.74, 0.05).box(0x8d8f98, 0, 1.28, 0.42, 0.98, 0.06, 0.08).box(0xb08d57, 0, 0.8, 0.455, 0.3, 0.3, 0.02);
      k.rod(0x4a3324, [-0.7, 0.48, 0], [0.7, 0.48, 0], 0.035).rod(0x6b4630, [0, 0.5, 0.4], [0, 1.08, 2.25], 0.04).rod(0x6b4630, [-0.72, 1.3, 2.25], [0.72, 1.3, 2.25], 0.035).rod(0x6b4630, [0, 1.06, 2.2], [0, 1.3, 2.25], 0.03);
      for (const s of [-1, 1]) k.rod(0x3a2720, [s * 0.42, 1.34, 2.2], [s * 0.2, 1.32, 0.45], 0.012);
    },
    rueda: (k) => {
      k.put("ring", 0x3c3a40, 0, 0, 0, 0.46, 0.46, 0.55, [0, PI / 2, 0]).put("drum", 0x4a3324, 0, 0, 0, 0.07, 0.12, 0.07, [0, 0, PI / 2]);
      for (let i = 0; i < 3; i++) k.rod(0x54433a, [0, 0.44 * cos(i * 1.05), 0.44 * sin(i * 1.05)], [0, -0.44 * cos(i * 1.05), -0.44 * sin(i * 1.05)], 0.022);
    },
    celosía: (k) => {
      k.box(0x5e3d28, 0, 0.95, -0.62, 0.12, 1.5, 0.1).box(0x5e3d28, 0, 0.95, 0.62, 0.12, 1.5, 0.1).box(0x5e3d28, 0, 0.88, 0, 0.16, 0.1, 1.34).box(0x5e3d28, 0, 2.4, 0, 0.14, 0.1, 1.34).box(0xffe2b0, -0.05, 0.95, 0, 0.02, 1.5, 1.2);
      for (let i = -7; i < 8; i++) for (const s of [-1, 1]) {
        // crossed laths inside the frame
        const a = [], y0 = 0.98, y1 = 2.4;
        for (let u = 0; u <= 20; u++) { const y = y0 + ((y1 - y0) * u) / 20, z = i * 0.18 + s * (y - 1.7); if (abs(z) < 0.58) a.push([0.01 * s, y, z]); }
        if (a.length > 1) k.rod(0x7a5338, a[0], a.at(-1), 0.013);
      }
    },
    banco: (k) => k.box(0x978a7d, 0, 0, 0, 1.05, 0.3, 0.5, [0, 0.9, 0]).box(0xa89a8a, 0, 0.3, 0, 1.15, 0.1, 0.58, [0, 0.9, 0]),
    podio: (k) => k.box(0x9d8565, 0, 0, 0, 0.95, 0.1, 0.95).box(0xb39a78, 0, 0.1, 0, 0.72, 0.12, 0.72).drum(0xc9b08a, 0, 0.22, 0, 0.23, 0.58).box(0x9d5a35, 0, 0.8, 0, 0.54, 0.06, 0.54).box(0xd8c09a, 0, 0.86, 0, 0.62, 0.12, 0.62),
    cuernoPodio: (k) => {
      for (const s of [-1, 1]) k.box(0x6b4630, s * 0.14, 0.98, 0, 0.04, 0.1, 0.12);
      for (let i = 0; i < 11; i++) k.ball(i > 8 ? 0xf0dcb4 : 0x7a5434, -0.26 + i * 0.052, 1.1 + 0.0016 * (i - 4) ** 2, 0, 0.032, 0.017 + i * 0.005, 0.017 + i * 0.005);
    },
    estaca: (k) => k.put("cone", 0x8a6238, 0, 0.16, 0, 0.018, 0.32, 0.018, [PI, 0, 0]).drum(0xa07a50, 0, 0.31, 0, 0.022, 0.03),
    higuera: (k) => k.tree(0, 0, 2.7, "higuera"),
    parra: (k) => k.vine(0, 0, 2.2, 0.3),
    zarza: (k) => {
      for (let i = 0; i < 34; i++) k.rod(i % 2 ? 0x6b5038 : 0x7d5e42, [0.1 * sin(i), 0.02, 0.1 * cos(i)], [0.62 * sin(i * 2.4), 0.25 + 0.6 * noise(i), 0.62 * cos(i * 2.4)], 0.012);
      for (let i = 0; i < 20; i++) k.ball(0x7c7a45, 0.5 * sin(i * 2.4) * noise(i + 3), 0.3 + 0.45 * noise(i), 0.5 * cos(i * 2.4) * noise(i + 3), 0.06, 0.03, 0.05);
    },
    // 20:48: a walled town seen from the hill
    ciudadLejos: (k) => {
      for (let i = 0; i < 14; i++) k.box(i % 2 ? 0x6d5142 : 0x7a5c48, 3.4 * sin(i * 0.449), 0, 2.6 * cos(i * 0.449), 1.7, 1.3, 0.4, [0, i * 0.449, 0]);
      for (let i = 0; i < 11; i++) k.box(i % 3 ? 0x6d5142 : 0x57402f, 4.4 * (noise(i) - 0.5), 0, 3.4 * (noise(i + 20) - 0.5), 1.1, 1.0 + 1.1 * noise(i + 40), 1.0, [0, noise(i + 7), 0]);
    },
    // the founder of 17:4
    molde: (k) => {
      k.box(0xa8643c, 0, 0, 0, 0.36, 0.42, 0.3).box(0x8a4f30, 0, 0.1, 0, 0.38, 0.03, 0.32).box(0x8a4f30, 0, 0.3, 0, 0.38, 0.03, 0.32).put("cone", 0x6e3d26, 0, 0.45, 0, 0.07, 0.07, 0.07, [PI, 0, 0]);
      for (let i = 0; i < 18; i++) k.ball(0x965a38, 0.17 * sin(i * 2.4), 0.05 + 0.02 * i, 0.14 * cos(i * 2.4), 0.05, 0.04, 0.05);
    },
    // 17:4: the two halves of the mould, open on the block, with the hollow of the image
    moldeAbierto: (k) => {
      for (const q of [-1, 1]) {
        k.box(0xa8643c, q * 0.27, 0, 0.02, 0.2, 0.15, 0.4, [0, q * 0.25, 0]).box(0x6e3d26, q * 0.27, 0.146, 0.02, 0.1, 0.01, 0.3, [0, q * 0.25, 0]).ball(0x6e3d26, q * 0.3, 0.15, -0.12, 0.045, 0.012, 0.05);
        for (let i = 0; i < 6; i++) k.ball(0x965a38, q * (0.2 + 0.2 * noise(i)), 0.02, 0.26 * (noise(i + 5) - 0.5) + 0.05, 0.04, 0.025, 0.035);
      }
    },
    brasaMolde: (k) => k.ball(0xff8a28, 0, 0.455, 0, 0.05, 0.016, 0.05),
    chorroPlata: (k) => k.rod(0xffb347, [0, -0.02, 0], [0, 0.34, 0.03], 0.013).ball(0xffd88a, 0, 0.0, 0, 0.032, 0.02, 0.032),
    chorroAceite: (k) => k.rod(0xe0a92e, [0, 0, 0], [0, 0.3, 0], 0.007).ball(0xe9ba48, 0, 0.0, 0, 0.05, 0.014, 0.05),
    imagenPlata: (k) => k.put("dios_sidon_liso", 0xd5dae1, 0, 0, 0, 0.42),
    imagenMadera: (k) => k.box(0x6b4a30, 0, 0, 0, 0.5, 0.42, 0.42).put("dios_amon_liso", 0x9a6a3e, 0, 0.42, 0, 0.85),
    tronco: (k) => {
      k.box(0x6b4a30, 0, 0, 0, 0.5, 0.42, 0.42).drum(0x7a5232, 0, 0.42, 0, 0.13, 0.4).drum(0x9a6a3e, 0, 0.8, 0, 0.1, 0.1).ball(0x9a6a3e, 0, 1.0, 0, 0.09, 0.13, 0.09);
      for (let i = 0; i < 16; i++) k.put("box", i % 2 ? 0xa9794a : 0x8a5c38, 0.125 * sin(i * 2.4), 0.5 + 0.025 * i, 0.125 * cos(i * 2.4), 0.07, 0.09, 0.03, [0, i * 2.4, 0.3]);
    },
    virutas: (k) => {
      for (let i = 0; i < 40; i++) k.put("box", i % 2 ? 0xc99a62 : 0xa9794a, 0.5 * (noise(i) - 0.5) * 1.6, 0.012, 0.8 * (noise(i + 9) - 0.5), 0.05, 0.008, 0.022, [0.3 * noise(i), i, 0]);
    },
    muelaCae: OBJETOS.muela,
    muela: OBJETOS.muela,
    panal: OBJETOS.panal,
    mantoCaído: (k) => {
      // a cloak left on the threshold; nobody is shown under it
      for (let i = 0; i < 9; i++) k.put("ball", i % 2 ? 0x76809c : 0x66708c, 0.13 * (i - 4) + 0.05 * sin(i * 2), 0.03, 0.12 * sin(i * 1.7), 0.1, 0.045, 0.62 - 0.03 * abs(i - 4), [0, 0.12 * sin(i), 0]);
      k.box(0xd9c08a, 0, 0.01, 0.62, 1.05, 0.02, 0.05);
    },
    ídolo: (k) => k.dios("astarot", 0, 0, 0.9),
    ...Object.fromEntries(["baal", "astarot", "siria", "sidon", "moab", "amon", "filisteos"].map((n) => ["dios_" + n, (k) => k.dios(n, 0, 0, 1.6)])),
    // the torch between two tails: a stick, the head soaked in fat, and the turns of rope that hold it to them (15:4)
    teaZorra: (k) => {
      k.drum(0x6b4a30, 0, -0.1, 0, 0.017, 0.62).ball(0x2c2220, 0, 0.55, 0, 0.045, 0.075, 0.045);
      for (let i = 0; i < 6; i++) k.put("ring", i % 2 ? 0xc9ad78 : 0xb3935c, 0, -0.045 + i * 0.022, 0, 0.05, 0.05, 0.2, [PI / 2 + 0.12 * (i % 2 ? 1 : -1), 0, 0]);
      for (const s of [-1, 1]) k.rod(0xb3935c, [0, 0, 0], [s * 0.09, 0.0, 0.07], 0.018).rod(0xb3935c, [s * 0.03, -0.02, 0], [s * 0.07, -0.17, -0.04], 0.007);
    },
    sogas: (k) => {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) {
        const p = (u) => [0.34 * cos(i * 1.9) + 0.17 * cos(i + u * 0.5), 0.02, 0.3 * sin(i * 2.3) + 0.15 * sin(i * 1.3 + u * 0.55)];
        k.rod(i % 2 ? 0xc9ad78 : 0xb3935c, p(j), p(j + 1), 0.016);
      }
    },
    mimbresRotos: (k) => {
      for (let i = 0; i < 12; i++) k.rod(i % 2 ? 0x7d9a45 : 0x5f7f35, [0.36 * cos(i * 2.4) * noise(i), 0.02, 0.36 * sin(i * 2.4) * noise(i + 5)], [0.36 * cos(i * 2.4) * noise(i) + 0.22 * cos(i), 0.03, 0.36 * sin(i * 2.4) * noise(i + 5) + 0.22 * sin(i)], 0.009);
    },
    pandero: (k) => k.put("drum", 0xe4cfa6, 0, 0.03, 0, 0.16, 0.035, 0.16, [0.06, 0, 0.05]).put("ring", 0x9a4a35, 0, 0.03, 0, 0.165, 0.165, 0.5, [PI / 2, 0, 0]),
    tajo: (k) => {
      // the block of 1:6
      k.put("drum", 0x6b4a30, 0, 0.235, 0, 0.36, 0.47, 0.25).put("drum", 0xa07a50, 0, 0.468, 0, 0.335, 0.012, 0.23).put("ring", 0x7d5a38, 0, 0.476, 0, 0.2, 0.14, 0.1, [PI / 2, 0, 0]);
      for (let i = 0; i < 14; i++) k.rod(0x553823, [0.362 * cos(i * 0.449), 0.02, 0.252 * sin(i * 0.449)], [0.362 * cos(i * 0.449 + 0.03), 0.45, 0.252 * sin(i * 0.449 + 0.03)], 0.012);
    },
    // mission markers
    agua: (k) => {
      k.drum(0x3d6a78, 0, 0.0, 0, 0.42, 0.05);
      for (let i = 0; i < 12; i++) k.put("rock", 0x8f8378, 0.5 * cos(i * 0.5236), 0.06, 0.5 * sin(i * 0.5236), 0.14, 0.12, 0.14);
    },
    surco: (k) => {
      for (let i = 0; i < 5; i++) k.box(0x6d4a32, 0, 0, -0.6 + i * 0.3, 1.4, 0.07, 0.14);
      for (let i = 0; i < 14; i++) k.put("cone", 0x7e9a45, -0.6 + 0.09 * i, 0.14, -0.6 + 0.3 * (i % 5), 0.035, 0.15, 0.035);
    },
    lámpara: (k) => k.lamp(0, 0, 0),
    leña: OBJETOS.leña,
    quijada: OBJETOS.quijada,
    puertas: OBJETOS.puertas,
    piedra: OBJETOS.piedra,
    gavilla: (k) => k.sheaf(0, 0),
    cesto: OBJETOS.cesto,
    cuenco: OBJETOS.cuenco,
    jirón: OBJETOS.jirón,
    cántaro: (k) => k.jar(0, 0, 0.8),
    olla2: OBJETOS.olla2,
    panes: OBJETOS.panes,
    lunetas: OBJETOS.lunetas,
    ropas: OBJETOS.ropas,
    // 9:45, the salt over the ruins
    sal: (k) => { for (let i = 0; i < 620; i++) { const a = i * 2.4, r = 5.2 * Math.sqrt(noise(i)), s = 0.02 + 0.075 * noise(i + 50) ** 2; k.ball(i % 3 ? 0xf4f2ec : 0xe2ded4, r * cos(a) * 1.3, 0.008, r * sin(a) * 0.75, s, 0.012, s * (0.5 + 0.5 * noise(i + 9))); } },
    // somebody under a cloth: head, shoulders, legs and feet
    cubierto: (k) => {
      k.ball(0xcdbfa6, -0.7, 0.1, 0, 0.15, 0.13, 0.13).ball(0xc4b59b, -0.3, 0.1, 0, 0.42, 0.17, 0.25).ball(0xcdbfa6, 0.22, 0.08, 0, 0.5, 0.13, 0.2).ball(0xc4b59b, 0.72, 0.09, 0.05, 0.15, 0.14, 0.13).box(0xb9aa90, 0, 0.002, 0, 1.75, 0.02, 0.66);
      for (let i = 0; i < 5; i++) k.rod(0xb5a68b, [-0.5 + i * 0.24, 0.2 - 0.02 * i, -0.13], [-0.44 + i * 0.24, 0.05, 0.27], 0.012);
    },
    // 9:49, the branches against the door
    ramas: (k) => {
      for (let i = 0; i < 34; i++) {
        const x = -1.7 + 3.4 * noise(i), z = 0.75 * noise(i + 30), h = 0.5 + 0.75 * noise(i + 60), d = 0.7 * (noise(i + 90) - 0.5);
        k.rod(i % 2 ? 0x5a3f2a : 0x6d4e34, [x, 0.02, z + 0.5], [x + d, h, z - 0.25], 0.028);
        for (let j = 0; j < 3; j++) k.ball(j % 2 ? 0x5f7038 : 0x6f8244, x + d * (0.4 + 0.3 * j) + 0.1 * (noise(i * 3 + j) - 0.5), h * (0.4 + 0.3 * j), z + 0.3 - 0.25 * j, 0.15, 0.075, 0.12);
      }
    },
    // 20:27, the ark: gold, its rings and poles, the cover and the two cherubim with their wings over it (Exodus 25:10-22)
    arca: (k) => {
      const O = 0xe2b33f, o = 0xc6922c;
      k.box(0x8d7660, 0, 0, 0, 1.7, 0.34, 1.1).box(O, 0, 0.4, 0, 1.15, 0.6, 0.68).box(o, 0, 0.38, 0, 1.2, 0.05, 0.73).box(o, 0, 0.97, 0, 1.22, 0.07, 0.75);
      for (const s of [-1, 1]) {
        k.rod(o, [-1.15, 0.52, s * 0.4], [1.15, 0.52, s * 0.4], 0.032);
        for (const x of [-1, 1]) k.put("ring", O, x * 0.46, 0.52, s * 0.38, 0.055, 0.055, 0.3, [0, PI / 2, 0]);
        k.drum(O, s * 0.42, 1.04, 0, 0.085, 0.26, 0.1).ball(O, s * 0.4, 1.38, 0, 0.065, 0.08, 0.065);
        for (const z of [-1, 1]) for (let i = 0; i < 4; i++) k.put("box", i % 2 ? o : O, s * (0.34 - 0.085 * i), 1.38 + 0.07 * i, z * 0.12, 0.13, 0.025, 0.11, [z * 0.3, 0, -s * 0.6]);
      }
    },
    // 15:19, the hollow place that God opened in Lehi
    manantial: (k) => {
      for (let i = 0; i < 15; i++) { const a = (i / 15) * 2 * PI; k.put("rock", i % 2 ? 0x8d7a68 : 0x7a6757, 0.92 * cos(a), 0.06, 0.66 * sin(a), 0.16 + 0.1 * noise(i), 0.14 + 0.1 * noise(i + 5), 0.17, [i, i * 2, 0]); }
      k.put("rock", 0x86705c, -0.2, 0.3, -0.95, 0.75, 0.62, 0.42, [0.2, 0.5, 0]).put("rock", 0x75614f, 0.55, 0.22, -0.9, 0.5, 0.5, 0.4, [0, 1.4, 0]).drum(0x3f8796, 0, 0.012, 0, 0.88, 0.03, 0.62).drum(0x6fb3bf, 0.05, 0.02, -0.05, 0.6, 0.028, 0.4);
    },
    // the shepherd's pipe of 5:16
    zampoña: (k) => { for (let i = 0; i < 6; i++) k.rod(0xb99550, [i * 0.035, 0.03, 0], [i * 0.035, 0.03, 0.30 - i * 0.03], 0.013); k.box(0x6b4630, 0.087, 0.018, 0.05, 0.22, 0.03, 0.02); },
    trenzas: (k) => { for (let i = 0; i < 7; i++) { const a = i * 1.9, x = 0.2 * cos(a), z = 0.14 * sin(a); for (let j = 0; j < 9; j++) k.ball(j % 2 ? 0x3a2416 : 0x4a2f1d, x + 0.036 * j * cos(a + 0.12 * j), 0.022, z + 0.036 * j * sin(a + 0.12 * j), 0.024, 0.018, 0.02); } },
    // 9:27, the vat where the grapes are trodden
    cuba: (k) => {
      for (let i = 0; i < 26; i++) { const a = (i / 26) * 2 * PI; k.put("box", i % 2 ? 0x7a5338 : 0x6b4630, 0.98 * cos(a), 0.3, 0.98 * sin(a), 0.25, 0.6, 0.06, [0, -a + PI / 2, 0]); }
      for (const y of [0.12, 0.48]) k.put("ring", 0x4a3a30, 0, y, 0, 1.03, 1.03, 0.5, [PI / 2, 0, 0]);
      k.drum(0x4f1f49, 0, 0.02, 0, 0.95, 0.38);
      for (let i = 0; i < 70; i++) { const a = i * 2.4, r = 0.88 * Math.sqrt(noise(i)); k.ball(i % 3 ? 0x5c2456 : 0x7a3a6a, r * cos(a), 0.41, r * sin(a), 0.06, 0.05, 0.06); }
    },
    canasta: OBJETOS.canasta,
    tea: (k) => k.jar(0, 0, 0.62).put("drum", 0xffa040, 0, 0.36, 0, 0.055, 0.02, 0.055),
    cascos: OBJETOS.cascos,
    chorro: (k) => k.rod(0x7a4c26, [0, 0, 0], [0.05, 0.36, -0.05], 0.013),
    cuerno: (k) => k.box(0x7c5438, 0, 0, 0, 0.4, 0.4, 0.3).rod(0x6d4a30, [-0.12, 0.43, 0], [0.14, 0.45, 0.02], 0.03),
    antorcha: (k) => k.rod(0x5a3c27, [0, 0, 0], [0.05, 0.8, 0], 0.025).ball(0x2c2220, 0.05, 0.85, 0, 0.05, 0.08, 0.05),
    estandarte: (k) => k.drum(0x6b4a30, 0, 0, 0, 0.03, 2.4).box(TELA_ROJA, 0.36, 1.6, 0, 0.7, 0.7, 0.03).box(0xe0bb72, 0.36, 1.92, 0.02, 0.7, 0.08, 0.02),
  };
  const utiles = new Map();
  const util = (n) => {
    if (!utiles.has(n)) utiles.set(n, pieza(UTILERIA[n]));
    const s = utiles.get(n), m = new T.Mesh(s.geometry, s.material);
    m.castShadow = m.receiveShadow = !lento;
    return m;
  };

  // ---- animals and crowds -----------------------------------------------------------------------
  async function bestia({ de, s = 1 }) {
    const zorra = de === "Zorra", g = await glb(de), raiz = SkeletonUtils.clone(g.scene), obj = new T.Group();
    let lomo = 0;
    raiz.updateMatrixWorld(true);
    const p = V();
    raiz.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = !lento;
      const q = o.geometry.attributes.position;
      for (let i = 0; i < q.count; i++) {
        p.fromBufferAttribute(q, i).applyMatrix4(o.matrixWorld);
        if (abs(p.x) < 0.12 && abs(p.z) < 0.16) lomo = max(lomo, p.y);
      }
    });
    raiz.scale.setScalar(s * (zorra ? 0.52 : 1));
    obj.add(raiz);
    const mixer = new T.AnimationMixer(raiz), acts = Object.fromEntries(g.animations.map((c) => [c.name, mixer.clipAction(c)]));
    let act = null;
    return { obj, lomo: lomo * s, clips: acts, pose(n, t) {
      const a = acts[n] || acts.Idle, d = a.getClip().duration;
      if (act !== a) act?.stop(), (act = a.play());
      a.paused = false;
      a.enabled = true;
      a.time = UNA_VEZ.has(n) ? clamp(t, 0, d - 0.01) : ((t % d) + d) % d;
      mixer.update(0);
    } };
  }
  const grupo = await glb("Multitud"), masas = new Map();
  grupo.scene.updateMatrixWorld(true);
  const gM = new T.Matrix4(), gQ = new T.Quaternion(), gS = V(), gP = V(), gC = new T.Color();
  function tropas(lista) {
    for (const m of masas.values()) m.count = 0;
    for (const [de, pose, x, z, ry, s, fase, c, y = 0] of lista) {
      const n = de + "_" + pose;
      if (!masas.has(n)) {
        const src = grupo.scene.getObjectByName(n);
        if (!src) throw new Error("Multitud sin " + n);
        const mat = src.material.clone();
        mat.flatShading = true;
        mat.color.set(0xffffff);
        // the colour of each side dyes the cloth, never the skin, and faces keep some light under the helmet
        mat.onBeforeCompile = (s) => (s.vertexShader = s.vertexShader.replace("#include <color_vertex>", "#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n{ vec3 q = color.rgb; float piel = step(0.1, q.r) * step(q.g, q.r * 0.5) * step(q.b, q.r * 0.24); vColor.rgb = mix(vColor.rgb, q * 1.45, piel); }\n#endif"));
        const m = new T.InstancedMesh(src.geometry, mat, 90);
        m.userData = { en: src.matrixWorld, pesos: new Array(src.geometry.morphAttributes.position?.length || 0).fill(0) };
        if (m.userData.pesos.length) m.setMorphAt(0, { morphTargetInfluences: m.userData.pesos });
        m.frustumCulled = false;
        m.castShadow = m.receiveShadow = !lento;
        m.setColorAt(0, gC);
        m.count = 0;
        scene.add(m);
        masas.set(n, m);
      }
      const m = masas.get(n);
      if (m.count >= 90) continue;
      m.setMatrixAt(m.count, gM.compose(gP.set(x, y, z), gQ.setFromAxisAngle(V(0, 1, 0), ry), gS.setScalar(s)).multiply(m.userData.en));
      const { pesos } = m.userData;
      if (pesos.length) {
        // between two poses of the clip; the first one is the mesh itself
        const n = pesos.length + 1, q = (((fase % 1) + 1) % 1) * n, i = Math.floor(q) % n, w = q - Math.floor(q);
        pesos.fill(0);
        if (i) pesos[i - 1] = 1 - w;
        if ((i + 1) % n) pesos[((i + 1) % n) - 1] = w;
        m.setMorphAt(m.count, { morphTargetInfluences: pesos });
        m.morphTexture.needsUpdate = true;
      }
      m.setColorAt(m.count++, gC.set(c));
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }

  // ---- light and effects of the frame -----------------------------------------------------------
  const vel = new T.Color();
  const c1 = new T.Color(), c2 = new T.Color();
  // Halfway between two lights of the day: colours, strengths and the place of the sun
  const entre = (a, b, k) => a.map((x, i) => (Array.isArray(x) ? x.map((q, j) => q + (b[i][j] - q) * k) : [0, 3, 4, 6, 7].includes(i) ? c1.set(x).lerp(c2.set(b[i]), k).getHex() : x + (b[i] - x) * k));
  function iluminar(luz, t, { rayo = 0, apagada = 0, ciego = 0, dentro = false, centro = null, hacia = null } = {}) {
    const [cs, is, de, ch, cg, ih, ze, ho, fog, no, st] = hacia ? entre(LUCES[luz], LUCES[hacia[0]], hacia[1]) : LUCES[luz] || LUCES.dia, k = 1 - 0.75 * apagada;
    sun.color.set(cs);
    sun.intensity = is * k + rayo * 3;
    // indoors the light enters by the open side, under the beams
    sun.position.set(...(dentro ? [-4, 4.4, 14] : de));
    sun.target.position.set(0, 0, -2);
    if (centro) {
      // in a large place the shadows go with the player, in steps so that their edges do not swim
      const x = Math.round(centro.x / 3) * 3, z = Math.round(centro.z / 3) * 3;
      sun.position.x += x;
      sun.position.z += z + 2;
      sun.target.position.set(x, 0, z);
    }
    hemi.color.set(ch);
    hemi.groundColor.set(cg);
    hemi.intensity = ih * k * (dentro ? 1.25 : centro ? 1.4 : 1);
    contra.intensity = (dentro ? 0.95 : no ? 0.5 : 0.7) * k;
    contra.color.set(dentro ? 0xffd0a0 : 0x9ecbff);
    contra.position.set(...(dentro ? [8, 5, 11] : [9, 8, -16]));
    const u = sky.material.uniforms;
    u.zenit.value.set(ze);
    u.horizonte.value.set(ho);
    u.noche.value = no;
    u.tormenta.value = st;
    u.rayo.value = rayo;
    u.t.value = aguaM.uniforms.t.value = llamas.material.uniforms.t.value = gotas.material.uniforms.t.value = t;
    u.sol.value.set(...de);
    aguaM.uniforms.cielo.value.set(ho).lerp(vel.set(ze), 0.4);
    aguaM.uniforms.turbia.value = st;
    scene.fog.color.set(ho).lerp(vel.set(ze), 0.25);
    scene.fog.density = fog + ciego * 0.13;
    if (ciego) scene.fog.color.set(0x05060a), (sun.intensity *= 0.4), (hemi.intensity *= 0.5);
  }
  // sources: [kind, x, y, z, size, strength]
  const TIPOS = { fuego: [0, 11], humo: [1, 13], polvo: [2, 15], abejas: [3, 14], luz: [4, 20], espuma: [5, 46], columna: [6, 72] };
  function efectos(fuentes, t, centro) {
    let n = 0;
    const fuegos = [];
    for (const [tipo, x, y, z, s, f = 1] of fuentes) {
      if (f <= 0.01) continue;
      const [k, cuantas] = TIPOS[tipo], m = s < 0.25 && !k ? 4 : cuantas;
      for (let i = 0; i < m && n < MAXF; i++, n++) {
        orig.setXYZW(n, x, y, z, s);
        dato.setXYZW(n, noise(i + 13 * n), k, f, 0);
      }
      if (k === 0 || k === 4) fuegos.push([hypot(x - centro.x, z - centro.z) / (s + 0.3), x, y + (k ? 2.6 : s * 0.6), k ? z + 0.7 : z, k ? 5 * f : (s < 0.05 ? 13 : s < 0.25 ? 3 : 7 + 8 * s) * f, k]);
    }
    fuegoG.instanceCount = n;
    orig.needsUpdate = dato.needsUpdate = true;
    llamas.visible = n > 0;
    fuegos.sort((p, q) => p[0] - q[0]);
    lumbres.forEach((l, i) => {
      const f = fuegos[i];
      l.intensity = f ? f[4] * (1 + 0.14 * sin(t * 13 + i * 2) + 0.09 * sin(t * 29 + i)) : 0;
      if (f) l.position.set(f[1], f[2] + 0.25, f[3]), l.color.set(f[5] ? 0xffe6b0 : 0xffa45e);
    });
  }
  // 5:20, the stars fight from heaven: they fall behind the battle, each at its own time
  const astros = (() => {
    const g = new T.ConeGeometry(0.11, 5.5, 6, 1, true).translate(0, 2.75, 0), c = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < c.length / 3; i++) c.fill(g.attributes.position.getY(i) > 3 ? 0 : 1, i * 3, i * 3 + 3);
    g.rotateX(PI); // the tip of the cone is the tail
    g.rotateX(PI).setAttribute("color", new T.BufferAttribute(c, 3));
    const m = new T.InstancedMesh(g, new T.MeshBasicMaterial({ color: 0xdfeaff, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }), 14);
    m.frustumCulled = false;
    m.visible = false;
    scene.add(m);
    return m;
  })();
  const caida = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0.42, 0.86, -0.1).normalize());
  function estrellas(t, fuerza) {
    astros.visible = fuerza > 0.01;
    const chocan = [];
    if (!astros.visible) return chocan;
    for (let i = 0; i < 14; i++) {
      const ciclo = 2.6 + 1.2 * noise(i), q = t / ciclo + noise(i + 5), n = floor(q), s = (q - n) * ciclo, x = -15 + 30 * noise(i * 3 + n * 7), z = -10.5 - 12 * noise(i + n * 5), alto = 21 * (1 - s / 0.95);
      gS.setScalar(s < 0.95 ? fuerza : 0.0001);
      astros.setMatrixAt(i, gM.compose(gP.set(x + alto * 0.49, max(0, alto), z - alto * 0.12), caida, gS));
      if (s > 0.95 && s < 2 && i < 7) chocan.push(["fuego", x, 0.1, z, 0.9, fuerza * (1 - (s - 0.95) / 1.05)]);
    }
    astros.instanceMatrix.needsUpdate = true;
    return chocan;
  }
  // The spirit that God sends (9:23; 11:29; 13:25; 14:6, 19; 15:14): a breath that comes from heaven along a path and turns around whom it reaches.
  // "discordia" is a dark wind; "luz", a golden one. o: [seconds since it came, strength, kind, path]
  const alma = (() => {
    const N = 540, g = new T.BufferGeometry(), a = (n, d) => { const b = new T.BufferAttribute(new Float32Array(N * d), d); g.setAttribute(n, b); return b; }, p = a("position", 3), q = a("dato", 2);
    const m = (blending, frag) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { alto: { value: 600 } }, vertexShader: "attribute vec2 dato; uniform float alto; varying float f; void main() { f = dato.y; vec4 w = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * w; gl_PointSize = min(160., dato.x * alto / max(.3, -w.z)); }", fragmentShader: `varying float f; void main() { float d = max(0., 1. - 2. * length(gl_PointCoord - .5)); ${frag} }` });
    const mats = { luz: m(T.AdditiveBlending, "gl_FragColor = vec4(mix(vec3(1., .66, .26), vec3(1., .95, .76), d), d * d * f * .42);"), discordia: m(T.NormalBlending, "gl_FragColor = vec4(mix(vec3(.05, .02, .09), vec3(.34, .16, .46), d * d), d * d * f * .36);") };
    const o = new T.Points(g, mats.luz);
    o.frustumCulled = false;
    o.visible = false;
    o.renderOrder = 4;
    scene.add(o);
    return { N, p, q, o, mats };
  })();
  function espiritu(x, t) {
    const { N, p, q, o, mats } = alma;
    o.visible = !!x && x[0] > 0 && x[1] > 0.01;
    if (!o.visible) return;
    const [s, fuerza, tipo, camino] = x, via = new T.CatmullRomCurve3(camino.map((c) => V(...c))), fin = camino.at(-1), cabeza = s / 3.4;
    o.material = mats[tipo];
    o.material.uniforms.alto.value = renderer.domElement.height * 0.9;
    for (let i = 0; i < N; i++) {
      const u = i / N, k = i % 3, l = cabeza - u * 0.5, giro_ = k * 2.094 + u * 17 - t * 2.6, r = (0.1 + 0.5 * u) * (0.6 + 0.8 * noise(i));
      let f = min(1, s) * fuerza * (1 - u) ** 0.7;
      if (l < 0) f = 0, gP.set(0, -9, 0);
      else if (l < 1) via.getPoint(l, gP), gP.x += r * cos(giro_), gP.y += 0.7 * r * sin(giro_ * 1.3), gP.z += r * sin(giro_);
      else {
        // around the one it has reached, from the feet to over the head
        const e = (noise(i + 200) + t * 0.16) % 1, a = giro_ + e * 6;
        gP.set(fin[0] + (0.42 + 0.25 * noise(i + 9)) * cos(a), 0.1 + 2.1 * e, fin[2] + (0.42 + 0.25 * noise(i + 9)) * sin(a));
        f = fuerza * sin(PI * e) * 0.75;
      }
      p.setXYZ(i, gP.x, gP.y, gP.z);
      q.setXY(i, tipo === "luz" ? 0.1 + 0.2 * noise(i + 77) : 0.26 + 0.42 * noise(i + 77), f);
    }
    p.needsUpdate = q.needsUpdate = true;
  }
  // A shaft of light from the ground to the sky, with motes that climb inside it
  let haz = null;
  function columna(x) {
    if (!haz && !x) return;
    if (!haz) {
      const mat = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, f: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
        vertexShader: "varying vec2 u; varying float b; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); b = abs(dot(n, normalize(-p.xyz))); gl_Position = projectionMatrix * p; }",
        fragmentShader: "uniform float t, f; varying vec2 u; varying float b; void main(){ float r = 0.75 + 0.25 * sin(u.x * 50.0 + t * 1.6) * sin(u.x * 23.0 - t); float a = pow(b, 1.6) * pow(1.0 - u.y, 1.5) * smoothstep(0.0, 0.03, u.y) * r * f; gl_FragColor = vec4(vec3(1.0, 0.90, 0.66) * a, a); }" });
      haz = new T.Group();
      for (const r of [0.42, 0.8]) haz.add(new T.Mesh(new T.CylinderGeometry(r * 1.5, r, 11, 40, 1, true).translate(0, 5.5, 0), mat));
      const n = 90, g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
      haz.motas = new T.Points(g, new T.PointsMaterial({ color: 0xfff0c0, size: 0.05, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      haz.motas.frustumCulled = false;
      haz.add(haz.motas);
      haz.mat = mat;
      scene.add(haz);
    }
    haz.visible = !!x && x.f > 0.01;
    if (!haz.visible) return;
    haz.position.set(x.x, x.y, x.z);
    haz.mat.uniforms.t.value = x.t;
    haz.mat.uniforms.f.value = 0.85 * x.f;
    haz.motas.material.opacity = x.f;
    const p = haz.motas.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = (noise(i + 5) + x.t * (0.18 + 0.22 * noise(i + 50))) % 1, a = i * 2.4 + x.t * (0.8 + noise(i)), r = (0.15 + 0.5 * noise(i + 90)) * (1 - 0.4 * u);
      p.setXYZ(i, r * cos(a), 0.05 + 4.6 * u, r * sin(a));
    }
    p.needsUpdate = true;
  }
  // Revelation-like glory of Yahweh in his wrath: rays that turn behind the head, a face that shines and eyes that burn
  function resplandor(raiz) {
    const g = new T.Group(), ojos = [V(), V()], n = [0, 0], q = V();
    raiz.updateMatrixWorld(true);
    const inv = raiz.matrixWorld.clone().invert();
    raiz.traverse((o) => {
      if (!o.isMesh || !/^Ojo/.test(o.material.name) || !/^Ojo/.test(o.material.name.replace(/[^A-Za-z].*$/, ""))) return;
      const p = o.geometry.attributes.position, m = o.isSkinnedMesh ? o.bindMatrix : inv.clone().multiply(o.matrixWorld);
      for (let i = 0; i < p.count; i++) q.fromBufferAttribute(p, i).applyMatrix4(m), ojos[+(q.x > 0)].add(q), n[+(q.x > 0)]++;
    });
    ojos.forEach((o, i) => o.divideScalar(n[i] || 1));
    const medio = ojos[0].clone().lerp(ojos[1], 0.5), base = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }, reloj = { value: 0 };
    // each vertex carries its ray in the uv: across, and from the root to the tip
    const rayos = (cuantos, largo, ancho, giro) => {
      const pos = [], uv = [], cual = [];
      for (let i = 0; i < cuantos; i++) {
        const a = (i / cuantos) * 2 * PI, l = largo * (0.62 + 0.38 * noise(i * 5 + cuantos)), w = ancho * (0.7 + 0.6 * noise(i + 40));
        const en = (r, d) => [r * sin(a) + d * cos(a), r * cos(a) - d * sin(a), 0];
        for (const [r, d, u, v] of [[0.06, -w * 0.25, 0, 0], [0.06, w * 0.25, 1, 0], [l, w, 1, 1], [0.06, -w * 0.25, 0, 0], [l, w, 1, 1], [l, -w, 0, 1]]) pos.push(...en(r, d)), uv.push(u, v), cual.push(i);
      }
      const geo = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pos, 3)).setAttribute("uv", new T.Float32BufferAttribute(uv, 2)).setAttribute("cual", new T.Float32BufferAttribute(cual, 1));
      return new T.Mesh(geo, new T.ShaderMaterial({ ...base, uniforms: { t: reloj, giro: { value: giro } }, vertexShader: `attribute float cual; uniform float t, giro; varying vec2 q; varying float f;
        void main() { q = uv; f = .62 + .38 * sin(t * 1.9 + cual * 2.4); float a = t * giro; vec3 p = position; p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: `varying vec2 q; varying float f; void main() { float lado = 1. - abs(q.x * 2. - 1.), a = lado * lado * pow(1. - q.y, 1.5) * f; gl_FragColor = vec4(mix(vec3(1., .95, .76), vec3(1., .6, .2), q.y), a * .85); }` }));
    };
    const luz = new T.Mesh(new T.CircleGeometry(0.62, 40), new T.ShaderMaterial({ ...base, uniforms: { t: reloj }, vertexShader: "varying vec2 q; void main() { q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "uniform float t; varying vec2 q; void main() { float d = max(0., 1. - length(q)); gl_FragColor = vec4(1., .82, .46, d * d * (1.15 + .12 * sin(t * 2.6))); }" }));
    for (const [o, z] of [[rayos(18, 1.05, 0.07, 0.07), -0.16], [rayos(26, 0.72, 0.035, -0.11), -0.13], [luz, -0.18]]) o.position.set(medio.x, medio.y + 0.02, medio.z + z), (o.renderOrder = 3), g.add(o);
    // a tongue of fire that rises from each eye
    const llama = `uniform float t, s; varying vec2 q; void main() { float y = q.y, x = q.x * 2. - 1.; x += (sin(y * 6. - t * 11. + s) * .3 + sin(y * 13. - t * 17. + s * 2.) * .14) * y;
      float w = (1. - y) * (.35 + .65 * smoothstep(0., .22, y)) * .8, a = smoothstep(w, w * .25, abs(x)) * smoothstep(0., .05, y); gl_FragColor = vec4(mix(vec3(1., .93, .6), vec3(1., .27, .02), clamp(y * 1.25 + abs(x) * .7, 0., 1.)), a); }`;
    ojos.forEach((o, i) => {
      for (const [w, alto, dx] of [[0.052, 0.1, 0], [0.036, 0.066, i ? 0.014 : -0.014]]) {
        const m = new T.Mesh(new T.PlaneGeometry(w, alto).translate(0, alto * 0.42, 0), new T.ShaderMaterial({ ...base, uniforms: { t: reloj, s: { value: i * 2.1 + dx * 90 } }, vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: llama }));
        m.position.set(o.x + dx, o.y - 0.012, o.z + 0.018);
        m.rotation.z = i ? -0.16 : 0.16;
        m.renderOrder = 5;
        g.add(m);
      }
    });
    g.traverse((o) => o.isMesh && ((o.frustumCulled = false), (o.onBeforeRender = () => (reloj.value = performance.now() / 1000))));
    return g;
  }
  // The name over the head, with the plate and the square letters of Minecraft
  const placas = new Map();
  function placa(texto, tenue = false) {
    const k = texto + tenue;
    if (!placas.has(k)) {
      const c = document.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }), letra = "700 15px 'Courier New', 'Liberation Mono', monospace";
      x.font = letra;
      c.width = Math.ceil(x.measureText(texto).width) + 8;
      c.height = 21;
      x.font = letra;
      x.textBaseline = "middle";
      x.fillStyle = "#fff";
      x.fillText(texto, 4, 11);
      // letters without soft edges
      const d = x.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < d.data.length; i += 4) {
        const si = d.data[i + 3] > 105, v = tenue ? 205 : 255;
        d.data.set(si ? [v, v, v, 255] : [0, 0, 0, 96], i);
      }
      x.putImageData(d, 0, 0);
      const map = new T.CanvasTexture(c);
      map.magFilter = T.NearestFilter;
      map.colorSpace = T.SRGBColorSpace;
      placas.set(k, { ancho: c.width / c.height, mat: new T.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }) });
    }
    const p = placas.get(k), s = new T.Sprite(p.mat);
    s.userData.ancho = p.ancho;
    s.renderOrder = 9;
    return s;
  }
  // A chariot with its two horses in harness. Its origin is the axle; it looks along +z
  async function carro() {
    const g = new T.Group(), ruedas = [-1, 1].map((s) => {
      const r = util("rueda");
      r.position.set(s * 0.62, 0.48, 0);
      return r;
    }), caballos = await Promise.all([-1, 1].map(async (s) => {
      const c = await bestia({ de: "Caballo", s: 0.9 });
      c.obj.position.set(s * 0.4, 0, TIRO);
      return c;
    }));
    // the shadow of a horse is that of its body: mane, eyes and hooves add nothing but work
    for (const c of caballos) {
      const m = [];
      c.obj.traverse((o) => o.isMesh && m.push(o));
      const cuerpo = m.reduce((a, b) => (b.geometry.index.count > a.geometry.index.count ? b : a));
      for (const o of m) o.castShadow &&= o === cuerpo;
    }
    const caja = util("carro");
    g.add(caja, ...ruedas, ...caballos.map((c) => c.obj));
    // s: { x, z, ry, metros, anda, cae }
    return { g, pose(s, t) {
      const h = suave(s.cae || 0, 0.1, 1.5), corre = s.anda > 2.4;
      g.position.set(s.x, -0.5 * h + (s.hundido ? -0.16 : 0), s.z);
      g.rotation.set(0.1 * h * sin(t * 3), s.ry, 0.55 * h * sin(0.7 + t * 1.3), "YXZ");
      for (const r of ruedas) r.rotation.x = s.metros / 0.46 + (s.cae || 0) * 2;
      caja.rotation.z = s.anda ? 0.018 * sin(s.metros * 5.1) : 0;
      caballos.forEach((c, i) => {
        const d = c.clips.Walk.getClip().duration, f = (s.metros / (corre ? 2.7 : 1.35) + i * 0.13) * d;
        s.anda || s.cae ? c.pose("Walk", s.cae ? t * 2.2 : f) : c.pose("Idle", t + i * 1.7);
        // at a gallop the body rocks over the legs
        c.obj.rotation.x = corre ? 0.075 * sin((f / d) * 2 * PI) : s.cae ? -0.3 * h : 0;
        c.obj.position.y = corre ? 0.06 + 0.06 * sin((f / d) * 2 * PI + 1) : 0;
      });
    } };
  }
  const TIRO = 1.75;
  // Rings of light on the ground: where a mission asks to go
  const aros = Array.from({ length: 6 }, () => {
    const g = new T.Group(), m = (o) => new T.MeshBasicMaterial({ color: 0xffd888, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false });
    const anillo = new T.Mesh(new T.RingGeometry(0.46, 0.55, 40).rotateX(-PI / 2), m(0.95)), tubo = new T.CylinderGeometry(0.5, 0.5, 1.1, 32, 1, true).translate(0, 0.55, 0), n = tubo.attributes.position;
    tubo.setAttribute("color", new T.BufferAttribute(new Float32Array(n.count * 3).map((_, i) => (n.getY((i / 3) | 0) > 0.5 ? 0 : 1)), 3));
    const haz = new T.Mesh(tubo, m(0.3));
    haz.material.vertexColors = true;
    g.add(anillo, haz);
    g.visible = false;
    scene.add(g);
    return g;
  });
  function marcar(puntos, t, color = 0xffd888) {
    aros.forEach((a, i) => {
      for (const m of a.children) m.material.color.set(color);
      a.visible = !!puntos[i];
      if (!a.visible) return;
      a.position.set(puntos[i][0], 0.045 + (puntos[i][2] || 0), puntos[i][1]);
      a.scale.setScalar(1 + 0.06 * sin(t * 3));
    });
  }
  return { columna, rasgar, arropar, atar, quebrar, marcar, espiritu, estrellas, placa, carro, embrazar, aguaM, T, scene, camera, renderer, lento, clips, brazos, piernas, glb, figura, asir, asirOtra, objeto, util, lugar, bestia, tropas, iluminar, efectos, gotas, halo, V };
}
