import * as THREE from 'three';

// Open-world winter road: one long winding road through an explorable snowy valley.
// No closed circuit, start line, barriers, checkpoints or race boundaries.
export function createTrack(scene) {
  const points = [
    new THREE.Vector3(0,0,35), new THREE.Vector3(0,0,-45),
    new THREE.Vector3(16,0,-105), new THREE.Vector3(48,0,-175),
    new THREE.Vector3(58,0,-250), new THREE.Vector3(28,0,-330),
    new THREE.Vector3(-35,0,-405), new THREE.Vector3(-82,0,-485),
    new THREE.Vector3(-65,0,-565), new THREE.Vector3(0,0,-650),
    new THREE.Vector3(78,0,-730), new THREE.Vector3(110,0,-820),
    new THREE.Vector3(65,0,-910), new THREE.Vector3(-5,0,-1000)
  ];
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', .35);
  const samples = 1000, halfWidth = 6.5;
  const positions = [], uvs = [], indices = [];
  for (let i=0;i<=samples;i++) {
    const t=i/samples, p=curve.getPointAt(t), tangent=curve.getTangentAt(t);
    const side=new THREE.Vector3().crossVectors(tangent,new THREE.Vector3(0,1,0)).normalize();
    const l=p.clone().addScaledVector(side,halfWidth);
    const r=p.clone().addScaledVector(side,-halfWidth);
    positions.push(l.x,.015,l.z,r.x,.015,r.z);
    uvs.push(0,t*100,1,t*100);
    if(i<samples){const n=i*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const roadCanvas=document.createElement('canvas');
  roadCanvas.width=1024; roadCanvas.height=1024;
  const roadCtx=roadCanvas.getContext('2d');
  roadCtx.fillStyle='#414b52'; roadCtx.fillRect(0,0,1024,1024);
  // Fine granular asphalt and windblown snow grains.
  for(let i=0;i<180000;i++){
    const v=45+Math.random()*95;
    roadCtx.fillStyle='rgba('+v+','+(v+8)+','+(v+13)+','+(0.08+Math.random()*.22)+')';
    roadCtx.fillRect(Math.random()*1024,Math.random()*1024,1+Math.random()*3,1+Math.random()*3);
  }
  // Two compressed tire lanes, with softer snowy shoulders.
  for(const x of [335,690]){
    const grad=roadCtx.createLinearGradient(x-72,0,x+72,0);
    grad.addColorStop(0,'rgba(20,29,34,0)');
    grad.addColorStop(.5,'rgba(16,25,30,.38)');
    grad.addColorStop(1,'rgba(20,29,34,0)');
    roadCtx.fillStyle=grad; roadCtx.fillRect(x-72,0,144,1024);
  }
  const roadTex=new THREE.CanvasTexture(roadCanvas);
  roadTex.wrapS=roadTex.wrapT=THREE.RepeatWrapping;
  roadTex.repeat.set(1,1); roadTex.colorSpace=THREE.SRGBColorSpace; roadTex.anisotropy=8;
  const roadMat=new THREE.MeshStandardMaterial({map:roadTex,bumpMap:roadTex,bumpScale:.075,color:0xb8c3c8,roughness:.91,metalness:.025});
  const road=new THREE.Mesh(geo,roadMat);road.receiveShadow=true;scene.add(road);

  // Soft raised snow shoulders give the asphalt a natural transition into the valley.
  const shoulderPositions=[], shoulderUvs=[], shoulderIndices=[];
  for(let i=0;i<=samples;i++){
    const t=i/samples, p=curve.getPointAt(t), tangent=curve.getTangentAt(t);
    const side=new THREE.Vector3().crossVectors(tangent,new THREE.Vector3(0,1,0)).normalize();
    for(const sign of [-1,1]){
      const inner=p.clone().addScaledVector(side,sign*(halfWidth-.15));
      const outer=p.clone().addScaledVector(side,sign*(halfWidth+2.7));
      shoulderPositions.push(inner.x,.035,inner.z,outer.x,.025,outer.z);
      shoulderUvs.push(0,t*65,1,t*65);
      if(i<samples){
        const n=i*4+(sign===1?2:0);
        if(sign<0) shoulderIndices.push(n,n+4,n+1,n+1,n+4,n+5);
        else shoulderIndices.push(n,n+1,n+4,n+1,n+5,n+4);
      }
    }
  }
  const shoulderGeo=new THREE.BufferGeometry();
  shoulderGeo.setAttribute('position',new THREE.Float32BufferAttribute(shoulderPositions,3));
  shoulderGeo.setAttribute('uv',new THREE.Float32BufferAttribute(shoulderUvs,2));
  shoulderGeo.setIndex(shoulderIndices);shoulderGeo.computeVertexNormals();
  const shoulderMat=new THREE.MeshStandardMaterial({color:0xd9e4e8,roughness:1,bumpMap:roadTex,bumpScale:.025,side:THREE.DoubleSide});
  const shoulders=new THREE.Mesh(shoulderGeo,shoulderMat);shoulders.receiveShadow=true;scene.add(shoulders);
  // Soft snow shoulders, not walls: the player can leave the road and explore.
  // Soft snow blends directly into the road edges; there are no barriers.
  return { trackCurve: curve };
}
