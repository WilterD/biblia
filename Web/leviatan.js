import * as T from "three";

// Job 41. The open sea, the beast on its spine and one piece of staging for every verse.
// Everything is a function of the verse and its clock, so that a still and the film show the same thing.
const { sin, cos, PI, max, min, floor } = Math;
const ease = T.MathUtils.smoothstep;
const mix = T.MathUtils.lerp;
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

export const SEA = vec(0, -0.46, -130); // far from the shore: nothing but water around it
export const GOD_ANSWERS = [4, 10, 11]; // here the text turns from the beast to the One who made it

const WAVES = [
  [0.32, 0.21, 1.1, 0, 0.42],
  [-0.23, 0.41, 1.35, 1, 0.28],
  [0.71, -0.53, 1.9, 2, 0.15],
  [1.3, 1.1, 2.7, 0, 0.07],
];
const swell = (x, z, t, amp) =>
  amp * WAVES.reduce((h, [a, b, w, p, k]) => h + k * sin(a * x + b * z + w * t + p), 0);

function sea(scene) {
  const material = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 }, amp: { value: 1 }, boil: { value: 0 }, wake: { value: 0 }, ember: { value: 0 },
      foam: { value: Array.from({ length: 6 }, () => new T.Vector3()) },
      head: { value: vec() }, deep: { value: new T.Color(0x062630) }, crest: { value: new T.Color(0x2b8c8c) },
      sky: { value: new T.Color() }, fog: { value: new T.Color() }, sun: { value: vec(-0.45, 0.5, -0.74).normalize() },
    },
    vertexShader: `uniform float time,amp; varying vec3 at,world; varying vec2 slope; varying float high;
      void wave(vec2 k,float w,float p,float a,inout float h,inout vec2 d){float q=dot(k,position.xz)+w*time+p;h+=a*sin(q);d+=k*a*cos(q);}
      void main(){ float h=0.;vec2 d=vec2(0.);
        ${WAVES.map(([a, b, w, p, k]) => `wave(vec2(${a.toFixed(2)},${b.toFixed(2)}),${w.toFixed(2)},${p.toFixed(1)},${k.toFixed(2)},h,d);`).join("\n")}
        high=h; slope=d*amp; vec3 q=position; q.y+=h*amp; at=q; world=(modelMatrix*vec4(q,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform float time,boil,wake,ember; uniform vec3 foam[6],head,deep,crest,sky,fog,sun; varying vec3 at,world; varying vec2 slope; varying float high;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec2 p=at.xz; float n1=noise(p*1.7+vec2(time*.7,-time*.4)),n2=noise(p*4.3-vec2(time*.9,time*.6));
        vec2 s=slope+.55*vec2(n1-.5,n2-.5)+.35*vec2(noise(p*9.+time)-.5,noise(p*8.-time*1.2)-.5);
        vec3 n=normalize(vec3(-s.x,1.,-s.y));
        vec3 view=normalize(cameraPosition-world);
        float f=pow(1.-max(dot(n,view),0.),4.);
        vec3 c=mix(deep,crest,clamp(.32+.55*high+.35*s.x,0.,1.)*.8);
        c=mix(c,sky,.10+.75*f);
        c+=vec3(1.,.82,.56)*pow(max(dot(reflect(-view,n),sun),0.),90.)*1.5;
        float white=smoothstep(.55,.95,high+.45*n2)*.55;
        for(int i=0;i<6;i++){float d=length(p-foam[i].xy);
          white+=foam[i].z*(smoothstep(2.6,.5,d+1.1*n1)*.9+.45*smoothstep(.35,.0,abs(d-1.9-1.4*fract(time*.35+float(i)*.37)+.7*n2)));}
        float back=head.z-p.y; // the shining path left behind (41:32)
        float side=abs(p.x-head.x-1.1*sin(p.y*.35));
        white+=wake*step(0.,-back)*(smoothstep(1.4+.10*-back,.2,side+.9*n1)+.8*smoothstep(.7,0.,abs(side-.9-.16*-back)+.6*n2))*exp(back*.022);
        float bubble=smoothstep(.46,.66,noise(p*2.1+vec2(0.,time*.5))*.62+noise(p*5.+vec2(time*1.7,-time))*.5);
        white+=boil*bubble*smoothstep(15.,3.,length(p-head.xy*vec2(1.,0.)));
        white*=.55+.65*noise(p*5.5+time*.4);
        c=mix(c,vec3(.93,.98,1.),clamp(white,0.,.95));
        c+=ember*vec3(1.,.36,.06)*exp(-.22*length(p-head.xz))*(.35+.65*f+.4*n2);
        float far=length(cameraPosition-world);
        c=mix(c,fog,1.-exp(-pow(far*.021,2.)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // finer near the beast, coarse towards the horizon
  const geometry = new T.PlaneGeometry(2, 2, 150, 150).rotateX(-PI / 2);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, ...[p.getX(i), p.getZ(i)].flatMap((q, j) => (j ? [0, q] : [q])).map((q, j) => (j === 1 ? 0 : q * (16 + 74 * Math.abs(q) ** 2))));
  const mesh = new T.Mesh(geometry, material);
  mesh.position.copy(SEA);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

// What the beast does in each verse. h: head over the sea; yaw 0 looks towards the audience.
const calm = (t) => ({ h: [0, 2.7 + 0.22 * sin(0.9 * t), 0], yaw: 0.10 * sin(0.5 * t), pitch: -0.05 + 0.04 * sin(0.7 * t), roll: 0, jaw: 0.10 + 0.05 * sin(1.1 * t), body: 0.6, tail: 0.8, sway: 1 });
const ACTS = {
  1: (t, k) => ({ h: [0, 1.15, 0], yaw: -0.45 + 0.35 * ease(k, 0.3, 0.6), pitch: 0.05, jaw: 0.12 + 0.75 * ease(k, 0.42, 0.60) * (1 - ease(k, 0.64, 0.70)) }),
  2: (t, k) => ({ h: [0.2, 1.5, 0], yaw: -0.9 + 0.5 * sin(5 * t) * (1 - ease(k, 0.35, 0.6)), roll: 0.25 * sin(4 * t) * (1 - ease(k, 0.35, 0.6)), jaw: 0.18 }),
  3: (t) => ({ h: [0, 2.1, 0], yaw: -0.95, pitch: 0.05, jaw: 0.05 }),
  5: (t, k) => ({ h: [0, 2.3, 0], yaw: 0.2 * sin(0.8 * t), roll: 0.38 * sin(PI * min(1, 1.3 * k)), jaw: 0.08 }),
  6: () => ({ h: [-3, 2.2, 0], yaw: -1.2, body: 1.25, tail: 1.7 }),
  7: (t) => ({ h: [0, 2.6, 0], yaw: -0.7 + 0.12 * sin(1.3 * t), jaw: 0.14 }),
  8: (t, k) => ({ h: [0, 2.6 - 0.9 * ease(k, 0.32, 0.5), 5.4 * ease(k, 0.34, 0.50) * (1 - 0.8 * ease(k, 0.62, 1))], pitch: -0.12, jaw: 0.1 + 0.85 * ease(k, 0.30, 0.44) * (1 - ease(k, 0.50, 0.55)) }),
  9: (t, k) => ({ h: [0, 2.0 + 3.6 * ease(k, 0, 0.7), -0.5], pitch: 0.30 * ease(k, 0.3, 0.8), jaw: 0.12 + 0.35 * ease(k, 0.6, 0.9) }),
  12: (t) => ({ h: [-3.2, 3.6, 0.4], yaw: -1.05, body: 2.0, tail: 1.8, legs: 1 }),
  13: (t, k) => ({ h: [0, 2.0, 0], pitch: -0.04, jaw: 0.08 + 0.60 * ease(k, 0.45, 0.8) }),
  14: (t, k) => ({ h: [0, 2.0, 0], pitch: -0.10, jaw: 0.68 + 0.22 * ease(k, 0.3, 0.8) + 0.03 * sin(9 * t) }),
  15: () => ({ h: [-3.4, 3.0, 0], yaw: -1.2, body: 1.7 }),
  16: () => ({ h: [-3.4, 3.0, 0], yaw: -1.2, body: 1.75 }),
  17: () => ({ h: [-3.4, 3.0, 0], yaw: -1.2, body: 1.8 }),
  18: (t, k, vt) => ({ h: [0, 2.3, 0.7 * ease(vt, 0.9, 1.1) * (1 - ease(vt, 1.2, 2))], yaw: -0.5, pitch: 0.28 * ease(vt, 0.2, 0.85) - 0.5 * ease(vt, 0.88, 1.05) + 0.24 * ease(vt, 1.3, 2.2), jaw: 0.08 + 0.45 * ease(vt, 0.85, 1.0) * (1 - ease(vt, 1.2, 1.7)) }),
  19: (t) => ({ h: [-1.2, 2.9, 0], yaw: 0.95 + 0.25 * sin(0.9 * t), pitch: 0.06, jaw: 0.72 + 0.04 * sin(11 * t) }),
  20: (t) => ({ h: [0, 1.9, 0], yaw: -0.38, jaw: 0.05 + 0.02 * sin(2 * t) }),
  21: (t, k) => ({ h: [0, 3.4, 0], yaw: 0.65 - 1.1 * k, pitch: 0.16, jaw: 0.80 + 0.04 * sin(12 * t) }),
  22: () => ({ h: [0, 5.2, 0], yaw: -0.7, pitch: 0.10, jaw: 0.10 }),
  23: () => ({ h: [0, 5.0, 0], yaw: -1.0, pitch: 0.05, jaw: 0.10 }),
  24: (t) => ({ h: [0, 4.4, 0], yaw: 0.35, body: 1.4, jaw: 0.12 }),
  25: (t, k) => ({ h: [0, 1.6 + 5.0 * ease(k, 0.05, 0.42) - 4.2 * ease(k, 0.44, 0.56), 0], room: 1 - 0.62 * ease(k, 0.44, 0.52), yaw: -0.25, pitch: 0.35 * ease(k, 0.2, 0.45), jaw: 0.15 + 0.6 * ease(k, 0.3, 0.45), body: 1.2, tail: 1 + 3.6 * ease(k, 0.52, 0.70) * (1 - ease(k, 0.76, 0.82)) }),
  26: (t) => ({ h: [0, 3.2, 0], yaw: -0.75, jaw: 0.12 }),
  27: (t) => ({ h: [0, 3.0, 0], yaw: -0.45 + 0.2 * sin(1.4 * t), jaw: 0.14 }),
  28: () => ({ h: [0, 3.0, 0], yaw: 0.55, jaw: 0.10 }),
  29: (t, k) => ({ h: [0, 3.4, 0], yaw: 0.2, pitch: 0.42 * ease(k, 0.45, 0.65), jaw: 0.12 + (0.32 + 0.16 * sin(15 * t)) * ease(k, 0.48, 0.60) }),
  30: (t, k) => ({ h: [0, 6.6, 0], yaw: -0.35, pitch: 0.75, jaw: 0.25, body: 1.3 }),
  31: (t, k) => ({ h: [0, -3.2 + 6.4 * ease(k, 0.30, 0.62), 0], pitch: 0.35 * (1 - ease(k, 0.5, 0.8)), jaw: 0.1 + 0.55 * ease(k, 0.45, 0.62), body: 1.0 }),
  32: (t, k, vt) => ({ h: [0.8 * sin(0.7 * vt), 0.55, 4 - 3.4 * vt], yaw: PI + 0.16 * sin(1.2 * vt), jaw: 0.06, body: 0.75, tail: 1.2, away: 1 }),
  33: (t) => ({ h: [0, 4.6, 0], yaw: -0.35, pitch: 0.02, jaw: 0.08, body: 1.4, tail: 2 }),
  34: (t, k) => ({ h: [0, 4.8 - 1.5 * ease(k, 0.2, 0.9), 0.6 * k], pitch: -0.26 * ease(k, 0.2, 0.9), yaw: 0, jaw: 0.07, body: 1.4, tail: 2 }),
};
function act(v, k, vt, t) {
  const rest = calm(t);
  const own = ACTS[v]?.(t, k, vt) || {};
  const pose = { ...rest, legs: 0, away: 0, ...own };
  pose.h = [pose.h[0], pose.h[1] + (own.h ? 0.16 * sin(0.9 * t) : 0), pose.h[2]];
  return pose;
}

// Camera, in metres from the centre of the scene
const SHOTS = {
  1: (k) => [[3.6 - 0.6 * k, 1.1, 6.2], [0.2, 1.1, 1]],
  2: (k) => [[1.0 - 2.6 * k, 1.5, 6.0], [-1.0, 1.35, 1.2]],
  3: (k) => [[-0.2 - 0.3 * k, 2.55, 3.15], [-0.62, 2.32, 0.55]],
  5: (k) => [[0.8 - 0.8 * k, 1.5, 7.2], [0, 2.2, 0]],
  6: (k) => [[3 - 3 * k, 4.2, 17], [3.5, 0.6, -2]],
  7: () => [[3.6, 1.4, 7.4], [-0.4, 2.0, 0.4]],
  8: (k) => [[0.9, 1.3, 11.2], [0, 1.9, 2]],
  9: (k) => [[1.7, 0.55, 8.4], [0, 2.4 + 2.0 * ease(k, 0, 0.7), 0]],
  12: (k) => [[6.0 - 7.0 * k, 2.2, 10.5], [1.6 - 3.0 * k, 1.3, -0.6]],
  13: (k) => [[1.5 - 0.9 * k, 1.5, 5.9], [0, 1.7, 1]],
  14: (k) => [[0.55 - 0.3 * k, 1.35, 5.0 - 0.7 * k], [0, 1.65, 0.8]],
  15: (k) => [[6.8 - 2.6 * k, 2.9, 3.4], [4.6 - 2.4 * k, 1.35, -0.8]],
  16: (k) => [[2.6 + 1.6 * k, 2.6, 2.7], [2.2 + 1.8 * k, 1.35, -0.9]],
  17: (k) => [[1.0 + 0.6 * k, 3.1, 3.3], [0.0 + 0.8 * k, 1.9, -0.7]],
  18: (k) => (k < 0.52 ? [[2.4, 1.8, 7.0], [-0.4, 2.2, 1]] : [[0.75 - 0.25 * k, 2.75, 3.2], [-0.12, 2.52, 0.75]]),
  19: (k) => [[-1.2 + 0.8 * k, 1.7, 8.8], [1.5, 2.6, 0.6]],
  20: (k) => [[0.4 - 0.5 * k, 2.5, 5.2 - 0.4 * k], [-0.75, 2.15, 1.7]],
  21: (k) => [[1.2 - 2.2 * k, 1.1, 9.6], [0.3, 3.0, 0.8]],
  22: (k) => [[3.4 - 0.8 * k, 0.9, 7.0], [0, 3.1 + 0.9 * k, -0.6]],
  23: (k) => [[2.5, 1.7 + 1.5 * k, 2.7], [0.6, 2.2 + 1.5 * k, -0.9]],
  24: (k) => [[-3.0 + k, 1.0, 8.4], [0.2, 2.4, -0.6]],
  25: (k) => (k < 0.5 ? [[2.6, 1.3, 11.5 + 1.5 * k], [0.2, 3.0, -2.5]] : [[4.6, 1.7, 8.2], [4.4, 1.9, -3]]),
  26: () => [[3.2, 1.6, 7.8], [-0.3, 2.6, 0]],
  27: (k) => [[-2.4 + k, 1.5, 7.2], [0, 2.6, 0.3]],
  28: () => [[-3.6, 2.1, 7.0], [0.2, 2.6, 0]],
  29: (k) => [[-1.6, 1.2, 7.8 - 0.8 * k], [0, 3.2, 0]],
  30: (k) => [[2.2 - k, 0.6, 8.0], [0, 3.3 + 1.3 * k, -0.5]],
  31: (k) => [[1.8, 2.6 - 0.9 * k, 10.4], [0, 0.6 + 1.6 * ease(k, 0.3, 0.7), 0]],
  32: (k) => [[0.8, 6.2 + 1.2 * k, 17.5 - 5 * k], [0, 0.2, -2 - 13 * k]],
  33: (k) => [[-3.4 + 1.2 * k, 0.6, 10.8 - k], [0.4, 3.0, -1]],
  34: (k) => [[0.9 - 0.9 * k, 1.0, 9.2 - 2.4 * k], [0, 3.6 - 0.7 * k, 0.6]],
};
export function leviathanShot(n, v, k, t) {
  const [eye, target] = n === 41 && SHOTS[v] ? SHOTS[v](k) : [[3.8 - k, 1.4, 9.4], [0, 2.0, 0]];
  const sea = (q) => [q[0] + SEA.x, q[1] + SEA.y, q[2] + SEA.z];
  return [sea([eye[0] + 0.05 * sin(1.1 * t), max(eye[1], 0.5 + swell(eye[0], eye[2], t, 0.55)) + 0.08 * sin(0.9 * t), eye[2]]), sea(target)];
}

export async function createLeviathan(scene, glb, glow) {
  const asset = await glb("Leviatan");
  const water = sea(scene);
  const beast = asset.scene;
  beast.position.copy(SEA);
  beast.visible = false;
  scene.add(beast);
  let ember = null;
  beast.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (o.material.name === "Brasa") ember = o.material;
  });
  const bone = (n) => beast.getObjectByName(n);
  const spine = Array.from({ length: 21 }, (_, i) => bone("S" + String(i).padStart(2, "0")));
  const head = bone("head"), jaw = bone("jaw"), legs = [bone("legL"), bone("legR")];
  beast.updateMatrixWorld(true);
  const rest = spine.map((b) => b.matrix.clone());
  const upright = [head, jaw, ...legs].map((b) => b.quaternion.clone());
  for (const b of spine) b.matrixAutoUpdate = false;

  const fireLight = new T.PointLight(0xff7a2a, 0, 26, 1.4);
  scene.add(fireLight);
  const puffs = Array.from({ length: 64 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    return s;
  });
  const wood = new T.MeshStandardMaterial({ color: 0x7a5330, roughness: 0.8 }),
    iron = new T.MeshStandardMaterial({ color: 0xa9b2b8, roughness: 0.35, metalness: 0.2 });
  const spears = Array.from({ length: 12 }, () => {
    const g = new T.Group();
    const shaft = new T.Mesh(new T.CylinderGeometry(0.022, 0.026, 1.7, 7).rotateX(PI / 2), wood);
    const tip = new T.Mesh(new T.ConeGeometry(0.06, 0.34, 6).rotateX(PI / 2), iron);
    tip.position.z = 1.0;
    const stone = new T.Mesh(new T.DodecahedronGeometry(0.13), new T.MeshStandardMaterial({ color: 0x77706a }));
    g.add(shaft, tip, stone);
    g.visible = false;
    scene.add(g);
    return g;
  });
  const tackle = new T.Group(); // the hook and the cord of 41:1-2
  const cord = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1, 7).translate(0, 0.5, 0), new T.MeshStandardMaterial({ color: 0xc7a874 }));
  const curve = new T.CatmullRomCurve3([vec(0, 0.36, 0), vec(0, 0.05, 0), vec(0.05, -0.16, 0), vec(0.21, -0.21, 0), vec(0.31, -0.06, 0), vec(0.27, 0.06, 0)]);
  const hook = new T.Mesh(new T.TubeGeometry(curve, 24, 0.032, 7), iron);
  tackle.add(cord, hook);
  scene.add(tackle);

  const up = vec(0, 1, 0), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  const mouth = vec(), aimed = vec(), side = vec();

  function pose(p, t) {
    const face = vec(sin(p.yaw) * cos(p.pitch), sin(p.pitch), cos(p.yaw) * cos(p.pitch));
    const flat = vec(sin(p.yaw), 0, cos(p.yaw));
    const h = vec(...p.h);
    // Neck: back from the skull, then an S down into the sea. Behind it the coils rise and sink.
    const trail = p.away ? flat.clone().negate() : vec(0.92, 0, -0.38 - 0.25 * cos(p.yaw)).normalize();
    const cross = vec(-trail.z, 0, trail.x);
    const lift = max(0, h.y);
    const pts = [h.clone()];
    if (p.away) pts.push(h.clone().addScaledVector(face, -2.4).add(vec(0, -0.25, 0)));
    else {
      pts.push(h.clone().addScaledVector(face, -1.5).add(vec(0, 0.10, 0)));
      pts.push(vec(h.x, h.y, h.z).addScaledVector(flat, -2.35).setY(h.y - 0.75 - 0.12 * lift));
      if (lift > 3) pts.push(vec(h.x, 0, h.z).addScaledVector(flat, -1.9).setY(mix(h.y, -0.9, 0.52)));
    }
    const foot = p.away ? h.clone().addScaledVector(trail, 3.6) : vec(h.x, 0, h.z).addScaledVector(flat, -1.9).addScaledVector(trail, 0.9);
    const room = p.room ?? (p.away ? 1 : min(1, max(0.5, (17.6 - 1.15 * lift) / 15.5))); // what the raised neck leaves for the rest
    const coils = [[p.away ? 0.4 : 0, -1.15], [2.6, p.body * 0.55], [5.4, -1.35], [8.0, p.body * 0.35], [10.6, -1.3], [13.0, p.tail]];
    for (const [i, [d, y]] of coils.entries())
      pts.push(foot.clone().addScaledVector(trail, d * room).addScaledVector(cross, 0.9 * sin(1.15 * i - 1.2 * t) * (i > 0) * (p.away ? 0.7 : 1))
        .setY(y + 0.16 * sin(1.1 * t - i) + (p.legs && i === 1 ? 0.5 : 0)));
    const path = new T.CatmullRomCurve3(pts, false, "centripetal");
    path.arcLengthDivisions = 90;
    path.updateArcLengths();
    const total = path.getLength();
    // Frames are carried along the body from the skull, so the crest never twists
    const normal = up.clone().addScaledVector(face, -up.dot(face)).normalize();
    spine.forEach((b, i) => {
      const s = min(1, (i + 0.001) / max(20, total));
      const at = path.getPointAt(s), along = path.getTangentAt(s).negate();
      normal.addScaledVector(along, -normal.dot(along)).normalize();
      // away from the skull the back slowly returns to the sky
      const skyward = up.clone().addScaledVector(along, -up.dot(along));
      if (i > 3 && skyward.length() > 0.4) normal.lerp(skyward.normalize(), 0.45).normalize();
      m.makeBasis(side.crossVectors(normal, along), normal, along).setPosition(at);
      b.matrix.copy(m).multiply(new T.Matrix4().makeTranslation(0, 0, i)).multiply(rest[i]);
    });
    const turn = (b, k, x, y, z) => b.quaternion.copy(upright[k]).multiply(q.setFromEuler(e.set(x, y, z)));
    head.quaternion.copy(upright[0]);
    head.rotateY(p.roll);
    turn(jaw, 1, 0.72 * p.jaw, 0, 0);
    legs.forEach((leg, i) => turn(leg, 2 + i, 0.35 * sin(1.3 * t + i * 2), 0, 0.2 * cos(1.3 * t + i * 2)));
    beast.updateMatrixWorld(true);
    return { h, face, foot, trail, room };
  }

  function update({ on, chapter: n, verse: v, vt, progress: k, time: t, fog, horizon }) {
    water.visible = beast.visible = on;
    tackle.visible = false;
    for (const s of spears) s.visible = false;
    for (const s of puffs) s.visible = false;
    fireLight.intensity = 0;
    if (!on) return;
    if (n !== 41) v = 0;
    const now = act(v, k, vt, t);
    const u = water.material.uniforms;
    const rage = v === 25 ? 1 + 0.9 * ease(k, 0.1, 0.45) : v === 31 ? 1.25 : 1;
    const amp = 0.55 * rage;
    u.time.value = t;
    u.amp.value = amp;
    u.fog.value.copy(fog);
    u.sky.value.copy(horizon).lerp(fog, 0.35);
    u.boil.value = v === 31 ? ease(k, 0, 0.3) : 0;
    u.wake.value = v === 32 ? 1 : 0;
    const { h, face, foot, trail, room } = pose(now, t);
    head.getWorldPosition(mouth);
    const snout = (forward, high, across = 0) =>
      head.localToWorld(vec(across, forward, high)).clone(); // the bone points along its own Y
    // foam wherever a coil cuts the surface
    const ring = u.foam.value;
    ring[0].set(foot.x, foot.z, h.y > 0 ? 0.9 : 0.4);
    for (let i = 1; i < 6; i++) {
      const b = spine[Math.round(4 + i * 2.8)].matrix.elements;
      ring[i].set(b[12] + 0, b[14], Math.abs(b[13]) < 1.4 ? 0.65 : 0.2);
    }
    u.head.value.set(h.x, h.y, h.z);
    if (v === 32) u.head.value.set(h.x, h.y, h.z + 1);

    // Hook and cord: he takes it like a crumb and the cord comes back cut
    if (v === 1 || (v === 2 && k < 0.6)) {
      tackle.visible = true;
      const bitten = v === 2 || k > 0.66;
      const tip = bitten ? snout(2.2, -0.16, 0.36) : vec(-0.4 + 0.1 * sin(2 * t), 0.75 + 0.12 * sin(2.6 * t), 3.0).add(SEA).lerp(snout(2.25, -0.2, 0.2), ease(k, 0.55, 0.66));
      tackle.position.copy(tip);
      const loose = v === 1 ? ease(k, 0.68, 0.95) : 1;
      cord.position.y = 0.34;
      cord.scale.y = mix(9, 0.8, loose);
      cord.rotation.set(0.9 * loose * sin(3 * t), 0, 0.05 * sin(3 * t) + loose * 1.3);
    }
    // Weapons: harpoons (7), spear, dart and arrow (26-27), sling stones (28), clubs and javelins (29)
    const volley = { 7: 6, 26: 9, 27: 5, 28: 10, 29: 6 }[v] || 0;
    const sparks = [];
    for (let i = 0; i < volley; i++) {
      const spear = spears[i], stone = v === 28, launch = 0.35 + (i * 0.78 * (verseTimeSpan(v) - 1.4)) / volley, fly = vt - launch;
      if (fly < 0 || fly > 2.4) continue;
      const from = vec(5 - i * 1.1, 1.4 + 0.4 * (i % 3), 9.5).add(SEA);
      const goal = spine[(i * 2) % 4].getWorldPosition(vec()).add(vec(0.35 * ((i % 3) - 1), 0.1 + 0.28 * (i % 2), 0.62));
      const hit = 0.55;
      spear.visible = true;
      spear.children[0].visible = spear.children[1].visible = !stone;
      spear.children[2].visible = stone;
      spear.scale.setScalar(v === 26 && i % 3 === 2 ? 0.62 : 1);
      if (fly < hit) {
        const a = fly / hit;
        spear.position.lerpVectors(from, goal, a);
        spear.position.y += 1.1 * sin(PI * a);
        spear.lookAt(aimed.copy(goal).setY(goal.y - 1.0 * (a - 0.3)));
      } else {
        const b = fly - hit;
        spear.position.copy(goal).add(vec(1.4 * ((i % 2) - 0.4) * b, 2.2 * b - 5 * b * b, 2.4 * b));
        spear.rotation.set(9 * b + i, 5 * b, 7 * b);
        if (b < 0.16) sparks.push([goal, b / 0.16]);
        spear.visible = spear.position.y > SEA.y - 0.3;
      }
    }

    // One pool of sprites serves fire, smoke, spray, bubbles and sparks
    let used = 0;
    const puff = (at, w, tall, colour, alpha, glowing, spin = 0) => {
      if (used >= puffs.length || alpha <= 0.01) return;
      const s = puffs[used++];
      s.visible = true;
      s.position.copy(at);
      s.scale.set(w, tall, 1);
      s.material.color.setHex(colour);
      s.material.opacity = alpha;
      s.material.rotation = spin;
      const blending = glowing ? T.AdditiveBlending : T.NormalBlending;
      if (s.material.blending !== blending) s.material.blending = blending;
      s.material.toneMapped = !glowing;
    };
    for (const [at, a] of sparks) puff(at, 0.9 * a + 0.2, 0.9 * a + 0.2, 0xffd890, 1 - a, true, a * 3);
    const dir = snout(3.4, now.jaw * -0.65).sub(snout(1.4, -0.18)).normalize();
    const breathing = v === 19 || v === 21;
    if (breathing) {
      // Tongues of fire that leave the throat, spread and turn to red (41:19, 41:21)
      const start = ease(vt, 0.15, 0.8);
      for (let i = 0; i < 44; i++) {
        const a = (t * 1.25 + i * 0.618) % 1;
        if (a > start) continue;
        const reach = 0.3 + 6.2 * a;
        const at = snout(1.5, -0.24).addScaledVector(dir, reach);
        at.x += 0.55 * a * sin(i * 7.3 + t * 5);
        at.y += 0.55 * a * cos(i * 4.1 + t * 6) + 1.1 * a * a;
        at.z += 0.55 * a * sin(i * 2.9);
        const w = 0.34 + 2.0 * a;
        puff(at, w, w * 1.15, a < 0.22 ? 0xfff0b0 : a < 0.55 ? 0xff8a1e : 0xd9330a, 0.85 * (1 - a) ** 0.7, true, i + t * 2);
      }
      for (let i = 0; i < 16; i++) { // "saltan chispas de fuego"
        const a = (t * 0.8 + i * 0.37) % 1;
        const at = snout(1.9, -0.2).addScaledVector(dir, 5 * a);
        at.add(vec(1.6 * a * sin(i * 5.1), 2.4 * a - 2.2 * a * a + a * sin(i * 3), 1.4 * a * cos(i * 9.7)));
        puff(at, 0.13, 0.13, 0xffc060, 1 - a, true);
      }
      fireLight.position.copy(snout(3.0, -0.2)).addScaledVector(dir, 1.2);
      fireLight.intensity = start * (75 + 18 * sin(t * 23) + 10 * sin(t * 41));
    }
    u.ember.value = breathing ? 0.8 * ease(vt, 0.15, 0.8) * (0.85 + 0.15 * sin(t * 23)) : 0;
    if (v === 20 || v === 21 || v === 24 || v === 34) {
      const strong = v === 20 ? 1 : 0.4;
      for (let i = 0; i < 18; i++) { // smoke from the nostrils, as from a boiling pot
        const a = (t * 0.42 + i / 18) % 1, across = i % 2 ? 0.205 : -0.205;
        const at = snout(2.46, 0.36, across);
        at.addScaledVector(face, 0.75 * a).add(vec(0.35 * across * a + 0.22 * a * sin(i * 3 + t * 1.4), 1.9 * a * a + 0.35 * a, 0));
        puff(at, 0.22 + 1.25 * a, 0.22 + 1.25 * a, a < 0.12 && v === 20 ? 0xff9a50 : 0xb9b4b4, strong * 0.62 * (1 - a) * min(1, a * 9), false, i + a);
      }
    }
    if (v === 18) {
      // the sneeze throws light through the spray
      const b = vt - 0.92;
      if (b > 0 && b < 1.3) {
        for (let i = 0; i < 40; i++) {
          const spread = 0.3 + 0.7 * ((i * 0.618) % 1), a = i * 2.4;
          const at = snout(2.6, 0.2).addScaledVector(face, 3.6 * spread * (1 - Math.exp(-3 * b)));
          at.add(vec(0.9 * b * cos(a) * spread, 0.9 * b * sin(a) * spread - 1.1 * b * b, 0.6 * b * sin(a * 3)));
          puff(at, 0.10 + 0.55 * b * (i % 3 ? 0.5 : 1), 0.10 + 0.55 * b * (i % 3 ? 0.5 : 1), i % 3 ? 0xfff2c0 : 0xbfe9ff, 0.9 * (1 - b / 1.3), true);
        }
        fireLight.color.setHex(0xfff0c8);
        fireLight.position.copy(snout(3.4, 0.3));
        fireLight.intensity = 90 * Math.exp(-4 * b);
      }
    } else fireLight.color.setHex(0xff7a2a);
    if (ember) ember.emissiveIntensity = v === 18 ? 2.6 + 5 * ease(k, 0.45, 0.8) : v === 34 ? 4 : 2.6;
    if (v === 31 || v === 25 || v === 8 || v === 30) {
      // steam of the boiling deep, or the water torn up by the leap and by the tail
      const slap = v === 25 && k > 0.76;
      const centre = slap ? foot.clone().addScaledVector(trail, 13 * room) : vec(foot.x, 0, foot.z);
      for (let i = 0; i < 40; i++) {
        const a = v === 31 ? (t * 0.7 + i * 0.618) % 1 : slap ? min(1, (k - 0.76) * 4.2 + 0.02 * (i % 5)) : (t * 0.8 + i * 0.618) % 1;
        const ang = i * 2.4, far = v === 31 ? 1 + 6 * ((i * 0.37) % 1) : 0.8 + 1.7 * a * (slap ? 1.8 : 1);
        const at = vec(centre.x + far * cos(ang), swell(centre.x, centre.z, t, amp), centre.z + far * sin(ang)).add(SEA);
        const force = slap ? 4.6 : v === 31 ? 1.6 : 1.5;
        at.y += force * (1.6 * a - 1.5 * a * a) + (v === 31 ? 0.7 * a : 0);
        const wide = v === 31 ? 1.3 + 2.4 * a : slap ? 1.0 + 2.6 * a : 0.4 + 1.1 * a;
        puff(at, wide, wide * (slap ? 1.6 : 1.2), 0xe9f6f8, (v === 31 ? 0.75 : slap ? 0.9 : 0.55) * Math.min(1, 6 * a + 0.2) * (1 - a), false, i);
      }
    }
  }
  // only what the volleys need: seconds the verse lasts
  let spans = {};
  const verseTimeSpan = (v) => spans[v] || 5;
  return { update, setSpans: (s) => (spans = s) };
}
