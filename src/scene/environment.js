import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

export function setupEnvironment(scene) {
  const skyTop=new THREE.Color(0x263e52), horizon=new THREE.Color(0xaabdc8);
  scene.background=skyTop;
  new RGBELoader().load('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/snowy_forest_1k.hdr', (hdr) => { hdr.mapping = THREE.EquirectangularReflectionMapping; scene.environment = hdr; scene.environmentIntensity = 0.62; }, undefined, (error) => console.warn('Winter HDRI unavailable; using built-in lighting.', error));
  scene.fog=new THREE.FogExp2(0xb9cbd4,.00165);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      zenith: { value: new THREE.Color(0x263e52) },
      horizon: { value: new THREE.Color(0xc0cbd0) },
      dusk: { value: new THREE.Color(0xd19b79) },
      sunDirection: { value: new THREE.Vector3(-.48,.16,-.86).normalize() }
    },
    vertexShader: `varying vec3 vDirection;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vDirection = normalize(worldPosition.xyz - cameraPosition);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `uniform vec3 zenith;
      uniform vec3 horizon;
      uniform vec3 dusk;
      uniform vec3 sunDirection;
      varying vec3 vDirection;
      void main() {
        vec3 dir = normalize(vDirection);
        float h = smoothstep(-.12, .72, dir.y);
        vec3 color = mix(horizon, zenith, h);
        float sun = pow(max(dot(dir, normalize(sunDirection)), 0.0), 180.0);
        float glow = pow(max(dot(dir, normalize(sunDirection)), 0.0), 9.0);
        color = mix(color, dusk, glow * .32);
        color += vec3(1.0,.73,.52) * sun * .8;
        gl_FragColor = vec4(color, 1.0);
      }`
  });
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1600,48,24),skyMaterial);
  scene.add(sky);

  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#dfe8eb';ctx.fillRect(0,0,1024,1024);
  for(let i=0;i<260000;i++){
    const n=Math.random()*18-9;
    ctx.fillStyle='rgba('+Math.round(225+n)+','+Math.round(234+n)+','+Math.round(240+n)+','+(.12+Math.random()*.3)+')';
    ctx.fillRect(Math.random()*1024,Math.random()*1024,1+Math.random()*2,1+Math.random()*2);
  }
  const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(150,150);tex.colorSpace=THREE.SRGBColorSpace;
  const groundGeo=new THREE.PlaneGeometry(2200,2200,180,180);groundGeo.rotateX(-Math.PI/2);
  const pos=groundGeo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    const hills=(Math.sin(x*.009+Math.cos(z*.007))*Math.cos(z*.012)*.35+Math.sin((x+z)*.003)*.45);
    pos.setY(i,hills);
  }
  groundGeo.computeVertexNormals();
  const ground=new THREE.Mesh(groundGeo,new THREE.MeshStandardMaterial({map:tex,color:0xffffff,roughness:1,bumpMap:tex,bumpScale:.045}));
  ground.position.y=-.28;ground.receiveShadow=true;scene.add(ground);

  const trunkGeo=new THREE.CylinderGeometry(.16,.38,4.2,9);
  const trunkMat=new THREE.MeshStandardMaterial({color:0x443c36,roughness:1});
  const crownGeo=[new THREE.ConeGeometry(3.0,6.8,10),new THREE.ConeGeometry(2.65,6.1,10),new THREE.ConeGeometry(2.25,5.3,10),new THREE.ConeGeometry(1.8,4.5,10),new THREE.ConeGeometry(1.35,3.6,10)];
  const green=[0x142f30,0x1b403e,0x244c49].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1}));
  const snowMat=new THREE.MeshStandardMaterial({color:0xe8f0f3,roughness:1});
  const count=2100, trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,count);
  const crowns=crownGeo.map((g,i)=>new THREE.InstancedMesh(g,green[i],count));
  const caps=crownGeo.map((g,i)=>new THREE.InstancedMesh(new THREE.ConeGeometry([2.55,2.25,1.9,1.5,1.1][i],1.5,10),snowMat,count));
  const dummy=new THREE.Object3D();
  for(let i=0;i<count;i++){
    // Leave a broad clearing around the spawn and road corridor.
    let x,z,tries=0;
    do { x=(Math.random()-.5)*1250;z=(Math.random()-.5)*1450;tries++; }
    while(tries<30 && (Math.hypot(x,z)<48 || Math.abs(x)<18));
    const s=.68+Math.random()*1.45, h=4.0*s;
    dummy.position.set(x,h*.5-0.2,z);dummy.scale.setScalar(s);dummy.rotation.y=Math.random()*6.28;dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
    for(let k=0;k<5;k++){
      const y=(2.65+k*1.02)*s;
      dummy.position.set(x,y,z);dummy.scale.setScalar(s);dummy.updateMatrix();crowns[k].setMatrixAt(i,dummy.matrix);
      dummy.position.set(x,y+.78*s,z);dummy.scale.setScalar(s*.92);dummy.updateMatrix();caps[k].setMatrixAt(i,dummy.matrix);
    }
  }
  trunks.castShadow=true;scene.add(trunks);
  crowns.forEach(m=>{m.castShadow=true;scene.add(m);});
  caps.forEach(m=>scene.add(m));

  // Low mountain silhouettes fade into the winter haze.
  for(let i=0;i<54;i++){
    const a=i/54*Math.PI*2,r=620+Math.random()*180,h=70+Math.random()*130;
    const m=new THREE.Mesh(new THREE.ConeGeometry(42+Math.random()*40,h,7),new THREE.MeshStandardMaterial({color:0x849eac,roughness:1}));
    m.position.set(Math.cos(a)*r,h*.43-5,Math.sin(a)*r-260);m.rotation.y=Math.random()*6.28;scene.add(m);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(28,h*.48,7),snowMat);cap.position.set(m.position.x,m.position.y+h*.3,m.position.z);scene.add(cap);
  }

  // A frozen lake in the valley, off the road and available to drive onto.
  const lake=new THREE.Mesh(new THREE.CircleGeometry(78,64),new THREE.MeshStandardMaterial({color:0x9dbac8,roughness:.22,metalness:.18}));
  lake.rotation.x=-Math.PI/2;lake.position.set(145,-.12,-210);scene.add(lake);
  const shore=new THREE.Mesh(new THREE.RingGeometry(78,84,64),new THREE.MeshStandardMaterial({color:0xe8eff1,roughness:1,side:THREE.DoubleSide}));
  shore.rotation.x=-Math.PI/2;shore.position.set(145,-.1,-210);scene.add(shore);
}
