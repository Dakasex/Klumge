import * as THREE from 'three';

export function createWinterVillage(scene) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x55463c, roughness: 0.94 });
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x302d2a, roughness: 1 });
  const plaster = new THREE.MeshStandardMaterial({ color: 0x9b9b91, roughness: 0.96 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x303a40, roughness: 0.88 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xe9f1f3, roughness: 1 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xffc879, emissive: 0xff9d42, emissiveIntensity: 1.8,
    roughness: 0.28, metalness: 0
  });
  const blackGlass = new THREE.MeshStandardMaterial({ color: 0x18232a, roughness: 0.18, metalness: 0.25 });
  const warmLamp = new THREE.PointLight(0xffb66b, 9, 17, 2);
  const dummy = new THREE.Object3D();

  function cabin(x, z, scale, variant) {
    const group = new THREE.Group();
    group.position.set(x, -0.22, z);
    group.scale.setScalar(scale);
    const wallMat = variant % 3 === 0 ? plaster : wood;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8, 3.8, 6.6), wallMat);
    body.position.y = 2.0; body.castShadow = true; body.receiveShadow = true; group.add(body);

    // Gabled roof, layered dark timber and thick fresh snow.
    const roofA = new THREE.Mesh(new THREE.BoxGeometry(5.2, .28, 7.25), roof);
    roofA.position.set(-1.28, 4.12, 0); roofA.rotation.z = -.48; roofA.castShadow = true; group.add(roofA);
    const roofB = new THREE.Mesh(new THREE.BoxGeometry(5.2, .28, 7.25), roof);
    roofB.position.set(1.28, 4.12, 0); roofB.rotation.z = .48; roofB.castShadow = true; group.add(roofB);
    const snowA = new THREE.Mesh(new THREE.BoxGeometry(5.25, .16, 7.3), snow);
    snowA.position.set(-1.28, 4.29, 0); snowA.rotation.z = -.48; snowA.receiveShadow = true; group.add(snowA);
    const snowB = new THREE.Mesh(new THREE.BoxGeometry(5.25, .16, 7.3), snow);
    snowB.position.set(1.28, 4.29, 0); snowB.rotation.z = .48; snowB.receiveShadow = true; group.add(snowB);

    // Front porch and door.
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.55, .12), darkWood);
    door.position.set(0, 1.35, -3.36); group.add(door);
    const porch = new THREE.Mesh(new THREE.BoxGeometry(3.2, .18, 1.55), wood);
    porch.position.set(0, .35, -4.05); group.add(porch);
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.7, .18, 1.9), roof);
    porchRoof.position.set(0, 3.25, -4.0); group.add(porchRoof);
    const porchSnow = new THREE.Mesh(new THREE.BoxGeometry(3.8, .12, 1.95), snow);
    porchSnow.position.set(0, 3.38, -4.0); group.add(porchSnow);

    for (const wx of [-2.45, 2.45]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.45, .16), darkWood);
      frame.position.set(wx, 2.25, -3.39); group.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.16, .08), glass);
      pane.position.set(wx, 2.25, -3.49); group.add(pane);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.18, .1), darkWood);
      mullion.position.set(wx, 2.25, -3.55); group.add(mullion);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.7, .13, .32), snow);
      sill.position.set(wx, 1.48, -3.47); group.add(sill);
    }
    const sideWindow = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.25, 1.6), blackGlass);
    sideWindow.position.set(4.06, 2.3, .1); group.add(sideWindow);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.6, .7), darkWood);
    chimney.position.set(2.15, 5.0, 1.4); chimney.castShadow = true; group.add(chimney);
    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(.95, .18, .95), snow);
    chimneyCap.position.set(2.15, 5.83, 1.4); group.add(chimneyCap);

    const lamp = new THREE.PointLight(0xffb66b, 8, 16, 2);
    lamp.position.set(0, 2.4, -4.4); group.add(lamp);
    scene.add(group);

    // Snow berm and stacked firewood make the cabins sit in the landscape.
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), snow);
    mound.position.set(x + 5.4 * scale, .05, z + 2.5 * scale);
    mound.scale.set(2.8 * scale, .45 * scale, 1.8 * scale);
    mound.receiveShadow = true; scene.add(mound);
    const logs = new THREE.Group();
    for (let i=0;i<5;i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,2.2,8), darkWood);
      log.rotation.z = Math.PI/2;
      log.position.set(0, .2 + (i%2)*.34, i*.25);
      logs.add(log);
    }
    logs.position.set(x - 5.0*scale, 0, z + 1.8*scale);
    scene.add(logs);
  }

  // Small scattered settlement, deliberately outside the drivable road corridor.
  const houses = [
    [-25,-18,1.05,0], [30,-58,.92,1], [-37,-108,1.12,2],
    [36,-155,.88,0], [-48,-220,1.0,1], [44,-285,1.08,2],
    [-35,-355,.92,0], [52,-430,1.0,1], [-56,-505,1.1,2],
    [42,-590,.94,0], [-45,-675,1.04,1], [62,-760,.9,2]
  ];
  for (const h of houses) cabin(...h);

  // Wooden roadside fences and amber lanterns around the hamlet.
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 1 });
  for (const side of [-1,1]) {
    for (let i=0;i<22;i++) {
      const z = -12 - i*34;
      const x = side*(19 + (i%3)*1.5);
      const post = new THREE.Mesh(new THREE.BoxGeometry(.22,1.25,.22), fenceMat);
      post.position.set(x,.35,z); post.castShadow = true; scene.add(post);
      if (i<21) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(.16,.16,3.2), fenceMat);
        rail.position.set(x,.68,z-1.7); scene.add(rail);
      }
    }
  }

  // Tall warm street lamps create pools of light in the blue dusk.
  const lampPosts = [];
  for (let i=0;i<9;i++) {
    for (const side of [-1,1]) {
      const x = side*(13.5 + (i%2)*1.2), z = -22-i*78;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.075,.11,5.8,8), darkWood);
      pole.position.set(x,2.7,z); pole.castShadow = true; scene.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(.12,.12,1.3), darkWood);
      arm.position.set(x-side*.52,5.45,z); scene.add(arm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.22,12,8), new THREE.MeshBasicMaterial({color:0xffd69a}));
      bulb.position.set(x-side*1.05,5.28,z); scene.add(bulb);
      const light = new THREE.PointLight(0xffc17b, 5.5, 19, 2);
      light.position.copy(bulb.position); scene.add(light);
      lampPosts.push(light);
    }
  }

  // Thin chimney smoke rises and dissolves into the cold air.
  const smokeCount = 90;
  const smokePositions = new Float32Array(smokeCount*3);
  const smokeLife = new Float32Array(smokeCount);
  const chimneys = houses.map(h => new THREE.Vector3(h[0]+2.15*h[2],5.7*h[2],h[1]+1.4*h[2]));
  for(let i=0;i<smokeCount;i++) {
    const c=chimneys[i%chimneys.length];
    smokePositions[i*3]=c.x+(Math.random()-.5)*.8;
    smokePositions[i*3+1]=c.y+Math.random()*5;
    smokePositions[i*3+2]=c.z+(Math.random()-.5)*.8;
    smokeLife[i]=Math.random()*5;
  }
  const smokeGeo=new THREE.BufferGeometry();
  smokeGeo.setAttribute('position',new THREE.BufferAttribute(smokePositions,3));
  const smokeMat=new THREE.PointsMaterial({color:0xcbd6dc,size:1.0,transparent:true,opacity:.22,depthWrite:false,sizeAttenuation:true});
  const smoke=new THREE.Points(smokeGeo,smokeMat);scene.add(smoke);

  return (dt) => {
    const p=smokeGeo.attributes.position;
    for(let i=0;i<smokeCount;i++) {
      smokeLife[i]+=dt;
      if(smokeLife[i]>6) {
        smokeLife[i]=0;
        const c=chimneys[i%chimneys.length];
        p.setXYZ(i,c.x+(Math.random()-.5)*.5,c.y,c.z+(Math.random()-.5)*.5);
      } else {
        p.setY(i,p.getY(i)+dt*(.45+smokeLife[i]*.06));
        p.setX(i,p.getX(i)+Math.sin(smokeLife[i]*1.3+i)*dt*.12);
      }
    }
    p.needsUpdate=true;
  };
}
