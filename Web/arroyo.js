import * as T from "three";

// Job 6:15-20. A desert stream that fails those who trust it: full, swollen with thaw, dried by the heat,
// and the caravans that turn aside for its water. The picture follows the phrases, never runs ahead of them.
const { sin, cos, PI, hypot, max, min } = Math;
const ease = T.MathUtils.smoothstep;
const mix = T.MathUtils.lerp;
export const WADI = { x: -4, z: -11 };
const DRY = -1.25, FULL = -0.16;

export const bend = (z) => 1.3 * sin(z * 0.32) + 0.35 * sin(z * 0.83 + 1);
// Height of the land in the scene's own coordinates
export function wadiY(x, z) {
  const d = Math.abs(x - bend(z));
  const bed = -0.98 * (1 - ease(d, 0.75, 2.5)) + 0.13 * Math.exp(-(((d - 2.75) / 0.45) ** 2));
  const far = ease(hypot(x, z), 9, 30);
  const dunes = far * (1.5 + 1.5 * sin(0.17 * x + 0.05 * z + 0.8) + 1.1 * cos(0.13 * z - 0.09 * x));
  return bed + 0.05 * sin(1.7 * x + z) * sin(1.3 * z) + dunes * ease(d, 2.5, 9);
}

export function createWadi(scene, glow) {
  const group = new T.Group();
  group.position.set(WADI.x, 0, WADI.z);
  group.visible = false;
  scene.add(group);

  const u = { level: { value: FULL }, dry: { value: 0 }, snow: { value: 0 }, time: { value: 0 }, mud: { value: 0 } };
  const shape = new T.PlaneGeometry(2, 2, 120, 120).rotateX(-PI / 2);
  const p = shape.attributes.position;
  const spread = (q) => q * (13 + 62 * Math.abs(q) ** 2.4);
  for (let i = 0; i < p.count; i++) {
    const x = spread(p.getX(i)), z = spread(p.getZ(i));
    p.setXYZ(i, x, wadiY(x, z), z);
  }
  shape.computeVertexNormals();
  const NOISE = `float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    float cracks(vec2 p){vec2 g=floor(p),f=fract(p);float a=9.,b=9.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(float(i),float(j));
        vec2 r=o+vec2(hash(g+o),hash(g+o+19.7))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}
      return sqrt(b)-sqrt(a);}`;
  const earth = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  earth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { level: u.level, dry: u.dry, snow: u.snow });
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 land;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nland=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 land;uniform float level,dry,snow;\n" + NOISE)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float grain=noise(land.xz*2.1)*.6+noise(land.xz*9.)*.4;
        vec3 sand=mix(vec3(.50,.30,.165),vec3(.62,.41,.24),grain);
        float bed=smoothstep(-.30,-.72,land.y);
        vec3 mud=mix(vec3(.235,.135,.085),vec3(.42,.285,.18),dry)*(.8+.35*grain);
        vec3 c=mix(sand,mud,bed);
        c*=1.-.16*smoothstep(.2,.8,sin(land.y*34.+grain*3.))*smoothstep(-.95,-.6,land.y)*smoothstep(.02,-.3,land.y);
        float wet=smoothstep(level+.20,level+.02,land.y);
        c*=1.-.45*wet*(1.-dry);
        if(dry*bed>.01){float gap=cracks(land.xz*2.6+.35*noise(land.xz*2.));
          c*=1.-.82*dry*bed*smoothstep(.10,.015,gap);
          c+=.05*dry*bed*smoothstep(.10,.22,gap);}
        if(snow>0.){float flake=smoothstep(1.02-snow,1.12-snow,.62*noise(land.xz*.75)+.38*noise(land.xz*3.1)+.18*smoothstep(6.,2.,abs(land.x)));
        flake*=smoothstep(level+.02,level+.14,land.y); c=mix(c,vec3(.86,.92,.97),flake);}
        diffuseColor.rgb=c;`);
  };
  const land = new T.Mesh(shape, earth);
  land.receiveShadow = true;
  land.frustumCulled = false;
  group.add(land);

  // the water is a ribbon that rises and sinks inside the carved channel, so its edge recedes by itself
  const N = 120, strip = [], uv = [], faces = [];
  for (let i = 0; i <= N; i++) {
    const z = mix(-34, 16, i / N);
    for (let j = 0; j <= 8; j++) {
      strip.push(bend(z) + (j / 4 - 1) * 2.6, 0, z);
      uv.push(j / 4 - 1, z);
      if (i < N && j < 8) {
        const a = i * 9 + j;
        faces.push(a, a + 9, a + 1, a + 1, a + 9, a + 10);
      }
    }
  }
  const ribbon = new T.BufferGeometry();
  ribbon.setAttribute("position", new T.Float32BufferAttribute(strip, 3));
  ribbon.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  ribbon.setIndex(faces);
  const flow = { ...u, fog: { value: new T.Color() }, sky: { value: new T.Color() }, light: { value: 1 } };
  const stream = new T.Mesh(ribbon, new T.ShaderMaterial({
    uniforms: flow,
    vertexShader: `varying vec2 at;varying vec3 world;uniform float time;void main(){at=uv;vec3 q=position;
      q.y+=.022*sin(uv.y*3.1-time*4.)+.016*sin(uv.x*5.+uv.y*1.7-time*3.);vec4 w=modelMatrix*vec4(q,1.);world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec2 at;varying vec3 world;uniform float time,mud,level,light;uniform vec3 fog,sky;${NOISE}
      void main(){float s=time*(1.1+1.3*mud);vec2 f=vec2(at.x*2.6,at.y*.75-s);
        float a=noise(f*1.6),b=noise(f*vec2(4.6,2.4)+a*2.),c=noise(f*vec2(9.,3.)-a);
        vec3 deep=mix(vec3(.035,.20,.24),vec3(.20,.135,.085),mud),pale=mix(vec3(.16,.47,.50),vec3(.44,.335,.235),mud);
        vec3 col=mix(deep,pale,.25+.65*b);
        vec3 view=normalize(cameraPosition-world);vec3 n=normalize(vec3((b-.5)*.7,1.,(c-.5)*.8));
        float fres=pow(1.-max(dot(n,view),0.),3.);col=mix(col,sky,.12+.6*fres);
        col+=vec3(1.,.9,.7)*pow(max(dot(reflect(-view,n),normalize(vec3(-.4,.6,-.65))),0.),50.)*.9;
        float foam=smoothstep(.70,.86,c*.55+b*.5)*(.35+.75*mud);
        col=mix(col,vec3(.90,.93,.92),foam*.8);col*=light;
        float far=length(cameraPosition-world);col=mix(col,fog,1.-exp(-pow(far*.021,2.)));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  stream.frustumCulled = false;
  group.add(stream);

  const dummy = new T.Object3D();
  const place = (mesh, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  const boulders = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), 120);
  for (let i = 0; i < boulders.count; i++) {
    const z = -30 + 44 * ((i * 0.618) % 1), side = i % 2 ? 1 : -1, big = i % 9 === 0;
    const d = (i % 5 === 0 ? 0.9 + 1.2 * ((i * 0.37) % 1) : 1.9 + 1.7 * ((i * 0.77) % 1)) * side;
    const x = bend(z) + d, r = big ? 0.42 + 0.3 * ((i * 0.13) % 1) : 0.08 + 0.2 * ((i * 0.29) % 1);
    place(boulders, i, x, wadiY(x, z) + r * 0.18, z, r * 1.2, r * 0.8, r, i, i * 2.1, i * 0.7);
    boulders.setColorAt(i, new T.Color([0x8d6a4c, 0x75543d, 0xa58361, 0x634a3a][i % 4]));
  }
  boulders.castShadow = boulders.receiveShadow = true;
  group.add(boulders);

  const blade = new T.ConeGeometry(0.018, 0.5, 4).translate(0, 0.25, 0);
  const reeds = new T.InstancedMesh(blade, new T.MeshStandardMaterial({ roughness: 0.9 }), 720);
  const roots = Array.from({ length: reeds.count }, (_, i) => {
    const tuft = Math.floor(i / 9), z = -20 + 31 * ((tuft * 0.618) % 1), side = tuft % 2 ? 1 : -1;
    const x = bend(z) + side * (2.15 + 0.9 * ((tuft * 0.37) % 1)) + 0.13 * sin(i * 4.1), zz = z + 0.13 * cos(i * 2.7);
    return [x, wadiY(x, zz) - 0.03, zz, 0.55 + 0.75 * ((i * 0.41) % 1), i];
  });
  group.add(reeds);
  let withered = -1;
  function grow(dry, t) {
    const key = Math.round(dry * 40) + Math.floor(t * 8) * 100;
    if (key === withered) return;
    withered = key;
    reeds.material.color.setHex(0x55803a).lerp(new T.Color(0xa88448), dry);
    roots.forEach(([x, y, z, s, i]) => {
      const lean = 0.22 + 0.75 * dry * ((i * 0.53) % 1);
      place(reeds, i, x, y, z, 1, s * (1 - 0.35 * dry), 1, lean * sin(i * 2.3) + 0.05 * sin(2 * t + z), 0, lean * cos(i * 1.7) + 0.06 * sin(1.7 * t + x));
    });
    reeds.instanceMatrix.needsUpdate = true;
  }

  const ice = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ color: 0xe6f4fb, roughness: 0.28, flatShading: true }), 26);
  ice.frustumCulled = false;
  group.add(ice);
  const haze = Array.from({ length: 34 }, () => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false }));
    s.visible = false;
    group.add(s);
    return s;
  });

  /** b: seconds at which each phrase of the verse begins; vt: clock of the verse; k: its progress. */
  function update({ on, verse: v, vt, progress: k, time: t, beat, fog, horizon, sun, hands }) {
    group.visible = on;
    for (const s of haze) s.visible = false;
    if (!on) return;
    let fill = 0, dry = 1, snow = 0, mud = 0;
    if (v === 15) {
      // "como un arroyo": it runs clear; "que se quedan secos": and it sinks away
      const gone = ease(vt, beat(2) + 0.2, verseEnd(beat));
      fill = 0.80 * (1 - gone);
      dry = gone * 0.9;
    } else if (v === 16) {
      const melt = ease(k, 0.05, 0.95);
      fill = 0.34 + 0.66 * melt;
      snow = 0.62 - 0.30 * melt;
      dry = 0;
      mud = 0.35 + 0.65 * ease(k, 0, 0.4);
    } else if (v === 17) {
      const gone = ease(k, 0.12, 0.90);
      fill = 0.95 * (1 - gone);
      dry = ease(k, 0.45, 1);
      mud = 0.55 * (1 - k);
      snow = 0;
    }
    u.level.value = mix(DRY, FULL, fill);
    u.dry.value = dry;
    u.snow.value = snow;
    u.time.value = t;
    u.mud.value = mud;
    flow.fog.value.copy(fog);
    flow.sky.value.copy(horizon);
    flow.light.value = 0.75 + 0.12 * sun.intensity;
    stream.visible = fill > 0.03;
    stream.position.y = u.level.value;
    if (v === 17 || v >= 18) sun.intensity += 1.3 * (v === 17 ? k : 1);
    grow(v === 16 ? 0.35 : dry, t);
    ice.visible = v === 16;
    if (ice.visible) {
      for (let i = 0; i < ice.count; i++) {
        // floes ride the flood and shrink as they come
        const z = ((i * 1.93 + t * 2.1) % 30) - 20, near = (z + 20) / 30, r = (0.16 + 0.34 * ((i * 0.41) % 1)) * (1.15 - 0.75 * near);
        const x = bend(z) + 1.1 * sin(i * 2.7) * (0.6 + 0.4 * fill);
        place(ice, i, x, u.level.value + 0.03 + 0.03 * sin(3 * t + i), z, r * 1.3, r * 0.34, r, 0.10 * sin(2 * t + i), i + 0.4 * t, 0.12 * cos(2.3 * t + i));
      }
      ice.instanceMatrix.needsUpdate = true;
    }
    const veil = (s, x, y, z, w, h, colour, alpha) => {
      s.visible = alpha > 0.01;
      s.position.set(x, y, z);
      s.scale.set(w, h, 1);
      s.material.color.setHex(colour);
      s.material.opacity = alpha;
    };
    if (v === 17)
      haze.forEach((s, i) => { // the water leaves as vapour
        const a = (t * 0.33 + i * 0.618) % 1, z = -11 + 15 * ((i * 0.37) % 1);
        veil(s, bend(z) + 1.2 * sin(i * 3), u.level.value + 0.1 + 2.0 * a, z, 0.8 + 1.5 * a, 1.0 + 1.6 * a, 0xf3e8d8, 0.34 * sin(PI * a) * ease(k, 0.1, 0.35) * (1 - ease(k, 0.88, 1)));
      });
    if (v === 18 && vt > beat(1) - 0.3)
      haze.forEach((s, i) => { // the desert closes over those who lost the road
        const a = (t * 0.30 + i * 0.29) % 1, storm = ease(vt, beat(1), verseEnd(beat));
        veil(s, 22 - 17 * a, 0.7 + wadiY(13.5, -8.5) + 0.8 * ((i * 0.53) % 1), -11 + 7.5 * ((i * 0.37) % 1), 4.2, 1.7, 0xd9b487, (0.14 + 0.42 * storm) * sin(PI * a));
      });
    if (v === 20 && hands && vt > beat(1))
      haze.forEach((s, i) => { // dust, not water, runs between the fingers
        const a = (t * 1.5 + i / 34) % 1, run = ease(vt, hands.from, hands.from + 0.3) * (1 - ease(vt, hands.to, hands.to + 0.5));
        veil(s, hands.at.x - WADI.x + 0.05 * sin(i * 5), hands.at.y - 0.05 - 0.75 * a * a - 0.05 * a, hands.at.z - WADI.z + 0.05 * cos(i * 3), 0.05 + 0.10 * a, 0.09 + 0.13 * a, 0xb98d5e, 0.8 * run * (1 - a * 0.6));
      });
  }
  const verseEnd = (beat) => beat(99);
  return { update };
}
