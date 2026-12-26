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
  const roadMat=new THREE.MeshStandardMaterial({color:0x78858b,roughness:.98,metalness:.01});
  const road=new THREE.Mesh(geo,roadMat);road.receiveShadow=true;scene.add(road);
  // Soft snow shoulders, not walls: the player can leave the road and explore.
  const shoulderMat=new THREE.MeshStandardMaterial({color:0xe5edf0,roughness:1});
  for(const sideSign of [-1,1]){
    const shoulder=new THREE.Mesh(new THREE.TubeGeometry(curve,500,.055,5,false),new THREE.MeshStandardMaterial({color:0xd9e5e9,roughness:1}));
    shoulder.position.y=.045;
    // Keep road edges understated; no rally kerbs or guardrails.
    scene.add(shoulder);
    break;
  }
  return { trackCurve: curve };
}
