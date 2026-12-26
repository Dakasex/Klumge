import * as THREE from 'three';

export function setupEnvironment(scene){
  const skyTop=new THREE.Color(0x4b718d),horizon=new THREE.Color(0xc9dce6);
  scene.background=skyTop;
  scene.fog=new THREE.FogExp2(0xc8dbe5,.00145);
  const skyGeo=new THREE.SphereGeometry(1500,48,24);
  const skyMat=new THREE.ShaderMaterial({
    uniforms:{topColor:{value:skyTop},bottomColor:{value:horizon},offset:{value:24},exponent:{value:.62}},
    vertexShader:`varying vec3 vWorldPosition;void main(){vec4 w=modelMatrix*vec4(position,1.0);vWorldPosition=w.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform vec3 topColor;uniform vec3 bottomColor;uniform float offset;uniform float exponent;varying vec3 vWorldPosition;void main(){float h=normalize(vWorldPosition+offset).y;gl_FragColor=vec4(mix(bottomColor,topColor,max(pow(max(h,0.0),exponent),0.0)),1.0);}`,
    side:THREE.BackSide,depthWrite:false
  });
  scene.add(new THREE.Mesh(skyGeo,skyMat));

  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#dbe6eb';ctx.fillRect(0,0,512,512);
  for(let i=0;i<65000;i++){
    const n=Math.random()*26-13,blue=Math.random()*8;
    ctx.fillStyle=`rgba(${Math.round(222+n)},${Math.round(232+n)},${Math.round(240+n+blue)},.55)`;
    ctx.fillRect(Math.random()*512,Math.random()*512,1+Math.random()*2,1+Math.random()*2);
  }
  const snowTex=new THREE.CanvasTexture(canvas);snowTex.wrapS=snowTex.wrapT=THREE.RepeatWrapping;snowTex.repeat.set(90,90);
  snowTex.colorSpace=THREE.SRGBColorSpace;
  const terrainGeo=new THREE.PlaneGeometry(1800,1800,180,180);terrainGeo.rotateX(-Math.PI/2);
  const pos=terrainGeo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),d=Math.hypot(x,z);
    if(d>440){const h=(Math.sin(x*.012+Math.cos(z*.009))*Math.cos(z*.014)*8+Math.sin((x+z)*.004)*22)*Math.min(1,(d-440)/180);pos.setY(i,h);}
  }
  terrainGeo.computeVertexNormals();
  const snowMat=new THREE.MeshStandardMaterial({map:snowTex,color:0xffffff,roughness:.96});
  const terrain=new THREE.Mesh(terrainGeo,snowMat);terrain.position.y=-.22;terrain.receiveShadow=true;scene.add(terrain);

  // Instanced spruce forest: dense silhouettes without hundreds of individual draw calls.
  const trunkGeo=new THREE.CylinderGeometry(.28,.48,4.2,7);
  const trunkMat=new THREE.MeshStandardMaterial({color:0x493d35,roughness:1});
  const crownGeo=[new THREE.ConeGeometry(3.2,7.8,8),new THREE.ConeGeometry(2.55,6.6,8),new THREE.ConeGeometry(1.9,5.3,8)];
  const pineMat=[0x173b38,0x1d4b46,0x285b53].map(color=>new THREE.MeshStandardMaterial({color,roughness:.94}));
  const capGeo=[new THREE.ConeGeometry(2.75,2.1,8),new THREE.ConeGeometry(2.18,1.9,8),new THREE.ConeGeometry(1.62,1.65,8)];
  const capMat=new THREE.MeshStandardMaterial({color:0xeaf2f5,roughness:1});
  const count=240;
  const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,count);
  const crowns=crownGeo.map((g,i)=>new THREE.InstancedMesh(g,pineMat[i],count));
  const caps=capGeo.map(g=>new THREE.InstancedMesh(g,capMat,count));
  const dummy=new THREE.Object3D();
  for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2+(Math.random()-.5)*.045;
    const r=455+Math.random()*240;
    const x=Math.cos(a)*r,z=Math.sin(a)*r,sc=.7+Math.random()*.95;
    dummy.position.set(x,2.05*sc,z);dummy.scale.setScalar(sc);dummy.rotation.y=Math.random()*Math.PI;dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
    for(let k=0;k<3;k++){
      const y=(4.0+k*1.72)*sc;
      dummy.position.set(x,y,z);dummy.scale.setScalar(sc);dummy.rotation.y=a+k;dummy.updateMatrix();crowns[k].setMatrixAt(i,dummy.matrix);
      dummy.position.set(x,y+1.25*sc,z);dummy.scale.setScalar(sc);dummy.updateMatrix();caps[k].setMatrixAt(i,dummy.matrix);
    }
  }
  trunks.castShadow=true;scene.add(trunks);
  crowns.forEach(m=>{m.castShadow=true;scene.add(m);});
  caps.forEach(m=>scene.add(m));

  // Distant alpine ridge ring, softened by atmospheric fog.
  const ridgeMat=new THREE.MeshStandardMaterial({color:0x9eb3bf,roughness:1});
  for(let i=0;i<42;i++){
    const a=i/42*Math.PI*2,r=690+Math.random()*90,h=95+Math.random()*125;
    const mountain=new THREE.Mesh(new THREE.ConeGeometry(55+Math.random()*45,h,7),ridgeMat);
    mountain.position.set(Math.cos(a)*r,h*.43-5,Math.sin(a)*r);mountain.rotation.y=Math.random()*Math.PI;mountain.castShadow=true;scene.add(mountain);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(35+Math.random()*25,h*.52,7),new THREE.MeshStandardMaterial({color:0xe7eff2,roughness:1}));
    cap.position.set(mountain.position.x,mountain.position.y+h*.31,mountain.position.z);cap.rotation.y=mountain.rotation.y;scene.add(cap);
  }
}
