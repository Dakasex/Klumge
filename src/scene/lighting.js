import * as THREE from 'three';

export function setupLighting(scene) {
  const hemiLight=new THREE.HemisphereLight(0xdceaf3,0x35424a,1.05);
  hemiLight.position.set(0,400,0);scene.add(hemiLight);
  const ambientLight=new THREE.AmbientLight(0xb9cbd8,.34);scene.add(ambientLight);
  const sun=new THREE.DirectionalLight(0xd8e8f3,.72);
  sun.position.set(-140,210,-90);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.near=5;sun.shadow.camera.far=650;
  const d=240;sun.shadow.camera.left=-d;sun.shadow.camera.right=d;sun.shadow.camera.top=d;sun.shadow.camera.bottom=-d;
  sun.shadow.bias=-.00035;sun.shadow.normalBias=.025;scene.add(sun);
  return {dirLight:sun,hemiLight,ambientLight};
}
