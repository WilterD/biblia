import * as T from "three";

const { sin, cos, PI } = Math;
const fade = T.MathUtils.smoothstep;
const solid = (geometry, color) => new T.Mesh(geometry, new T.MeshStandardMaterial({color}));
const ball = new T.SphereGeometry(1, 16, 10);
function cosmos(map) {
  const space = new T.Scene();
  space.background = new T.Color(0x030719);
  map.colorSpace = T.SRGBColorSpace;
  const globe = new T.Mesh(new T.SphereGeometry(2,96,64),
    new T.MeshStandardMaterial({ map, roughness:.74 }));
  const rim = new T.Mesh(new T.SphereGeometry(2.04,96,64),new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`varying float edge;
      void main() {
        vec4 pos = modelViewMatrix * vec4(position,1.);
        edge = pow(1.-max(0.,dot(normalMatrix*normal, normalize(-pos.xyz))),3.);
        gl_Position = projectionMatrix*pos;
      }`,
    fragmentShader:`varying float edge;
      void main(){ gl_FragColor = vec4(.27,.7,1.,edge); }`,
  }));
  const stars = [];
  for(let i=0;i<1700;i++) stars.push(38*sin(i*31),25*cos(i*7.1),-10-15*(1+cos(i)));
  const field = new T.BufferGeometry();
  field.setAttribute("position",new T.Float32BufferAttribute(stars,3));
  const light = new T.DirectionalLight(0xffecd6,3.8);
  space.add(globe,rim,new T.Points(field,new T.PointsMaterial({size:.04})),light,new T.AmbientLight(0x91baff,.32));
  return {space, globe, light};
}

export async function createEffects(scene, glb, glow) {
  const map = await new T.TextureLoader().loadAsync("Tierra.png");
  const {space,globe,light} = cosmos(map);
  const trays = ["Servicio","Ayudante","Pastor"].map(who=>{
    const tray = solid(new T.CylinderGeometry(.27,.19,.072,24),0xae5f24);
    for(let i=0;i<6;i++){
      const bread = solid(ball,who==="Pastor" ? 0x95a341 : 0xf1af58);
      bread.position.set(.13*cos(i*1.05),.053,.13*sin(i*1.05));
      bread.scale.set(.069,.046,.076);
      tray.add(bread);
    }
    scene.add(tray);
    return {who,tray};
  });
  const vortex = new T.Group();
  scene.add(vortex);
  // Layered, tapered ribbons wind around the figure, leaving the face clear.
  for(let i=0;i<12;i++){
    const path=[];
    for(let j=0;j<=48;j++){
      const u=j/48, a=i*2.4+u*3.9, y=.1+i*.66+1.6*u;
      path.push(new T.Vector3(cos(a)*(1+y*.51),y,sin(a)*(1+y*.51)));
    }
    const ribbon=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),48,.028+i*.008,5),
      new T.MeshBasicMaterial({color:0xc5dcff,transparent:true,opacity:.13,depthWrite:false}));
    vortex.add(ribbon);
  }
  vortex.position.z=-7;
  const radiance = new T.PointLight(0xffe6aa,0,19);
  const face = new T.Group();
  // Rays of glory. They leave the face in directions of their own and never follow anyone in the council:
  // the accuser walks in and out of a light that was already there.
  const beams = new T.Group(), shadows = new T.Group();
  scene.add(beams, shadows);
  for(let i=0;i<22;i++){
    const across=(i-10.5)/10.5, drop=-.16-.62*((i*.618)%1), reach=9.5+3*((i*.37)%1);
    const direction=new T.Vector3(sin(across*1.45)*1.15,drop,cos(across*1.45)*.95+.12).normalize();
    // narrow at the face, wide and faint at the far end
    const shaft=new T.Mesh(new T.CylinderGeometry(.03,.20+.10*(i%4),reach,10,1,true).translate(0,-reach/2,0),
      new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
        uniforms:{strength:{value:.1},reach:{value:reach}},
        vertexShader:`varying float far;varying float edge;uniform float reach;void main(){far=-position.y/reach;vec4 p=modelViewMatrix*vec4(position,1.);
          edge=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}`,
        fragmentShader:`varying float far;varying float edge;uniform float strength;void main(){
          gl_FragColor=vec4(1.,.88,.60,strength*pow(edge,1.6)*pow(1.-far,1.25)*smoothstep(.0,.05,far));}`}));
    shaft.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),direction);
    beams.add(shaft);
  }
  for(let i=0;i<14;i++){
    const smoke=new T.Sprite(new T.SpriteMaterial({map:glow,color:0x130a20,
      transparent:true,opacity:.87,depthWrite:false}));
    shadows.add(smoke);
  }
  const fire = Array.from({length:26},(_,i)=>{
    const spark = new T.Sprite(new T.SpriteMaterial({map:glow,color:i%3 ? 0xff5b00:0xffe04a,
      depthWrite:false,transparent:true,toneMapped:false}));
    spark.renderOrder=9;
    face.add(spark);
    return spark;
  });
  const locks = Array.from({length:10},()=>{
    const lock=solid(ball,0x2d1a12);
    lock.scale.set(.018,.058,.023);
    scene.add(lock);
    return lock;
  });
  scene.add(face,radiance);
  const handPos = (model,side) => model.getObjectByName("hand"+side).getWorldPosition(new T.Vector3());
  function update({focus,time:t,chapter:n,verse:v,vt,figures,job,god,halo,sun,sky,shaving,planetTime=vt}) {
    if(focus==="earth"){
      globe.rotation.set(.16, -1.9+.09*planetTime,.31);
      light.position.set(-5,3,-1+Math.min(planetTime,6));
    }
    vortex.visible=focus==="whirlwind_god";
    vortex.rotation.y=-1.58*t;
    const accuser=figures["Satanás"];
    shadows.visible=!!accuser?.root.visible;
    beams.visible=god.visible && focus==="heaven";
    if(shadows.visible){
      shadows.position.copy(accuser.root.position);
      shadows.children.forEach((p,i)=>{
        const a=t*.94+i*2.4,k=(t*.44+i*.19)%1;
        p.position.set(.44*cos(a),k*1.65,.41*sin(a));
        p.scale.set(.85-.36*k,1.05+.68*k,1);
        p.material.opacity=.86*(1-k);
      });
    }
    face.visible=god.visible;
    radiance.visible=god.visible;
    if(god.visible){
      const arrival=n===38 && v===1;
      const reveal=arrival ? fade(vt,0,2.15) : 1;
      god.position.y+=6*(1-reveal);
      god.localToWorld(face.position.set(0,1.616,.161));
      beams.position.copy(face.position);
      beams.children.forEach((ray,i)=>{ray.material.uniforms.strength.value=(n===1 ? .19 : .28)+.08*sin(t*(.5+.07*(i%5))+i*2.4);});
      radiance.position.copy(face.position);
      radiance.position.z+=1.2;
      radiance.intensity=36+18*sin(2*t)+120*(1-reveal);
      halo.material.opacity=.94;
      halo.scale.setScalar(1.4+.07*sin(t*3));
      if(arrival){
        const pulse=Math.exp(-18*(vt-1.25)**2);
        sky.material.uniforms.flash.value=pulse;
        sun.intensity+=pulse*4;
      }
      fire.forEach((s,i)=>{
        const k=i<2?0:(t*2.1+i*.177)%1;
        s.position.set((i%2?1:-1)*.102+.035*k*sin(i+t*12),.24*k-.028,.035);
        s.scale.set(.178*(1-k),(.27+.16*k)*(1-k),1);
        s.material.rotation=.27*k*sin(t*11+i);
        s.material.color.setHex(i<2?0xffe986:k<.5?0xff6500:0xe21c02);
        s.material.opacity=1-k;
      });
    }
    locks.forEach((lock,i)=>{
      const d=shaving-.55-i*.24;
      lock.visible=shaving>=0 && d>=0 && d<1;
      if(lock.visible){
        lock.position.set(job.position.x+.17+.25*d,1.74-2.5*d*d,job.position.z-.02+.12*sin(i*2));
        lock.rotation.z=i+6*d;
      }
    });
    for(const {who,tray} of trays){
      const fig=figures[who];
      tray.visible=focus!=="mine" && !!fig?.root.visible && fig.rig.clip==="Serve";
      if(tray.visible){
        tray.position.copy(handPos(fig.model,"L")).lerp(handPos(fig.model,"R"),.5);
        tray.position.y+=.055;
        if(who==="Pastor") tray.rotation.x=.46+.22*sin(2*t);
      }
    }
  }
  return {space,update};
}
