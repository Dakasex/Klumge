const canvas = document.getElementById("renderCanvas");
const statusEl = document.getElementById("status");
const speedEl = document.getElementById("speed");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");
const B = window.BABYLON;

function showError(error) {
  console.error("KLUMGE NEXT startup error:", error);
  errorEl.style.display = "block";
  const message = error?.message || String(error);
  const stack = error?.stack || "";
  errorEl.textContent = "KLUMGE NEXT — ОШИБКА: " + message + (stack ? "\\n\\n" + stack : "");
  statusEl.textContent = "Ошибка загрузки";
}
window.addEventListener("error", event => {
  if (event.error) showError(event.error);
  else {
    errorEl.style.display = "block";
    errorEl.textContent = "KLUMGE NEXT — ОШИБКА: " + (event.message || "Неизвестная ошибка");
    statusEl.textContent = "Ошибка загрузки";
  }
});
window.addEventListener("unhandledrejection", event => showError(event.reason || "Ошибка загрузки ресурса"));
if (!B) showError("Babylon.js не загрузился. Проверь подключение к CDN.");

async function boot() {
  const engine = new B.Engine(canvas, true, {
    preserveDrawingBuffer: false, stencil: true, antialias: true,
    powerPreference: "high-performance", adaptToDeviceRatio: true
  });
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0.66, 0.77, 0.84, 1);
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogColor = new B.Color3(0.68, 0.78, 0.84);
  scene.fogDensity = 0.0022;
  scene.environmentTexture = B.CubeTexture.CreateFromPrefilteredData(
    "https://assets.babylonjs.com/environments/environmentSpecular.env", scene
  );
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.05;
  scene.imageProcessingConfiguration.contrast = 1.12;

  const camera = new B.ArcRotateCamera("followCamera", Math.PI/2, 1.12, 12,
    new B.Vector3(0, 1.2, 0), scene);
  camera.lowerRadiusLimit = 6; camera.upperRadiusLimit = 22;
  camera.lowerBetaLimit = 0.55; camera.upperBetaLimit = 1.42;
  camera.wheelPrecision = 45; camera.panningSensibility = 0;
  camera.attachControl(canvas, true);
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");

  const hemi = new B.HemisphericLight("winterSky", new B.Vector3(0,1,0), scene);
  hemi.intensity = 0.78; hemi.groundColor = new B.Color3(.26,.32,.37);
  const sun = new B.DirectionalLight("winterSun", new B.Vector3(-.45,-1,.3), scene);
  sun.position = new B.Vector3(100,160,-80); sun.intensity = 1.7;
  const shadows = new B.ShadowGenerator(2048, sun);
  shadows.useBlurExponentialShadowMap = true; shadows.blurKernel = 24;
  shadows.setDarkness(.28);

  const groundMat = new B.PBRMaterial("snow", scene);
  groundMat.albedoColor = new B.Color3(.72,.79,.83);
  groundMat.roughness = .96; groundMat.metallic = 0;
  const ground = B.MeshBuilder.CreateGround("snowfield", {width:1800,height:1800,subdivisions:2}, scene);
  ground.material = groundMat; ground.receiveShadows = true;

  // A broad, gently winding road gives the first prototype a clear free-roam route.
  const roadMat = new B.PBRMaterial("packedSnowRoad", scene);
  roadMat.albedoColor = new B.Color3(.27,.34,.39); roadMat.roughness = .92;
  const roadLeft = [], roadRight = [];
  for (let i=0;i<=240;i++) {
    const z = 360 - i*3;
    const x = Math.sin(i*.027)*32 + Math.sin(i*.009)*18;
    const nextZ = 360 - Math.min(i+1,240)*3;
    const nextX = Math.sin(Math.min(i+1,240)*.027)*32 + Math.sin(Math.min(i+1,240)*.009)*18;
    const dx = nextX-x, dz = nextZ-z, length = Math.hypot(dx,dz)||1;
    const nx = -dz/length, nz = dx/length;
    roadLeft.push(new B.Vector3(x+nx*8,.025,z+nz*8));
    roadRight.push(new B.Vector3(x-nx*8,.025,z-nz*8));
  }
  const road = B.MeshBuilder.CreateRibbon("winterRoad", {pathArray:[roadLeft,roadRight],sideOrientation:B.Mesh.DOUBLESIDE}, scene);
  road.material = roadMat; road.receiveShadows = true;

  // Instanced low-cost spruce forest.
  const trunkMat = new B.StandardMaterial("spruceBark", scene);
  trunkMat.diffuseColor = new B.Color3(.19,.16,.13);
  const leafMat = new B.PBRMaterial("spruceNeedles", scene);
  leafMat.albedoColor = new B.Color3(.075,.16,.17); leafMat.roughness = .94;
  const snowMat = new B.PBRMaterial("spruceSnow", scene);
  snowMat.albedoColor = new B.Color3(.78,.86,.9); snowMat.roughness = 1;
  const trunk = B.MeshBuilder.CreateCylinder("trunkSource",{height:3.2,diameter:.48},scene); trunk.material=trunkMat; trunk.isVisible=false;
  const tiers = [];
  for(let k=0;k<3;k++){
    const m=B.MeshBuilder.CreateCylinder("spruceTier"+k,{height:5.4-k*.75,diameterTop:0,diameterBottom:4.7-k*.72,tessellation:7},scene);
    m.material=leafMat; m.isVisible=false; tiers.push(m);
  }
  const snowCaps=[];
  for(let k=0;k<2;k++){
    const m=B.MeshBuilder.CreateCylinder("snowTier"+k,{height:1.3,diameterTop:0,diameterBottom:3.3-k*.8,tessellation:7},scene);
    m.material=snowMat; m.isVisible=false; snowCaps.push(m);
  }
  const forest = [];
  let seed=81273;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<460;i++){
    const z=rand()*720-360;
    const side=rand()<.5?-1:1;
    const x=side*(15+rand()*105);
    const scale=.72+rand()*1.25;
    const root=new B.TransformNode("spruce"+i,scene);
    root.position.set(x,0,z); root.scaling.setAll(scale);
    const t=trunk.createInstance("trunk"+i); t.parent=root; t.isVisible=true;
    for(let k=0;k<3;k++){const a=tiers[k].createInstance("leaf"+i+"_"+k);a.parent=root;a.position.y=1.5+k*1.25;a.isVisible=true;}
    for(let k=0;k<2;k++){const a=snowCaps[k].createInstance("snowcap"+i+"_"+k);a.parent=root;a.position.y=3.0+k*1.45;a.scaling.set(.9, .34,.9);a.isVisible=true;}
    forest.push(root);
  }

  // Snow particle field.
  const snow = new B.ParticleSystem("fallingSnow", 6500, scene);
  snow.particleTexture = new B.Texture("https://playground.babylonjs.com/textures/flare.png",scene);
  snow.emitter = B.Vector3.Zero();
  snow.minEmitBox = new B.Vector3(-85,8,-85); snow.maxEmitBox = new B.Vector3(85,55,85);
  snow.color1 = new B.Color4(.92,.97,1,.8); snow.color2 = new B.Color4(.72,.84,.92,.6);
  snow.minSize=.035; snow.maxSize=.11; snow.minLifeTime=5; snow.maxLifeTime=11;
  snow.emitRate=780; snow.gravity=new B.Vector3(-.25,-2.8,0);
  snow.direction1=new B.Vector3(-.2,-1,-.1); snow.direction2=new B.Vector3(.2,-1,.1);
  snow.minEmitPower=.2; snow.maxEmitPower=.8; snow.start();

  // Load the existing credited VAZ-2107 GLTF asset without replacing its source files.
  statusEl.textContent = "Загрузка модели ВАЗ-2107…";
  const imported = await B.SceneLoader.ImportMeshAsync("", "./model/", "vaz2107.gltf", scene);
  const carRoot = new B.TransformNode("vaz2107Root",scene);
  imported.meshes.forEach(mesh => { if(mesh.parent===null){mesh.parent=carRoot;} });
  carRoot.rotation.y = Math.PI;
  const bounds = carRoot.getHierarchyBoundingVectors(true);
  const size = bounds.max.subtract(bounds.min);
  const scale = 4.25 / Math.max(size.x,size.z);
  carRoot.scaling.setAll(scale);
  const scaledBounds = carRoot.getHierarchyBoundingVectors(true);
  carRoot.position.y -= scaledBounds.min.y;
  carRoot.position.z = 0;
  carRoot.position.x = 0;
  imported.meshes.forEach(mesh=>{if(mesh.getTotalVertices()>0){shadows.addShadowCaster(mesh,true);mesh.receiveShadows=true;}});
  camera.lockedTarget = carRoot;

  // Second selectable vehicle: a detailed procedural M5-inspired sports sedan.
  const m5Root = new B.TransformNode("m5SportsSedan", scene);
  const paint = new B.PBRMaterial("m5DeepBluePaint", scene);
  paint.albedoColor = new B.Color3(.025,.105,.28); paint.metallic = .72; paint.roughness = .24;
  const glass = new B.PBRMaterial("m5Glass", scene);
  glass.albedoColor = new B.Color3(.018,.035,.052); glass.metallic = .25; glass.roughness = .12;
  const rubber = new B.PBRMaterial("m5Rubber", scene);
  rubber.albedoColor = new B.Color3(.012,.014,.017); rubber.roughness = .94;
  const chrome = new B.PBRMaterial("m5Chrome", scene);
  chrome.albedoColor = new B.Color3(.52,.59,.65); chrome.metallic = .9; chrome.roughness = .2;
  const lamp = new B.StandardMaterial("m5LED", scene);
  lamp.emissiveColor = new B.Color3(.72,.86,1);
  const rearLamp = new B.StandardMaterial("m5TailLED", scene);
  rearLamp.emissiveColor = new B.Color3(.8,.018,.012);
  const part=(name,w,h,d,x,y,z,mat, bevel=false)=>{
    const mesh=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
    mesh.parent=m5Root; mesh.position.set(x,y,z); mesh.material=mat;
    return mesh;
  };
  // Long low body, sculpted hood/trunk, cabin and dark panoramic glass.
  part("M5 lower body",2.02,.48,4.72,0,.72,0,paint);
  part("M5 hood",1.94,.18,1.38,0,1.015,-1.48,paint);
  part("M5 trunk",1.9,.2,.86,0,1.0,1.78,paint);
  part("M5 roof",1.62,.16,1.72,0,1.78,.05,paint);
  part("M5 windshield",1.58,.72,.12,0,1.38,-.88,glass);
  part("M5 rear glass",1.58,.62,.12,0,1.38,1.03,glass);
  part("M5 left side glass",.08,.56,1.62,-.82,1.39,.08,glass);
  part("M5 right side glass",.08,.56,1.62,.82,1.39,.08,glass);
  part("M5 front grille",.82,.38,.07,0,.78,-2.39,chrome);
  for(let x=-.27;x<=.28;x+=.11) part("M5 grille slat",.025,.3,.025,x,.78,-2.435,glass);
  part("M5 front splitter",1.96,.09,.28,0,.43,-2.28,chrome);
  part("M5 rear diffuser",1.9,.13,.25,0,.46,2.25,glass);
  for(const x of [-.69,.69]){
    part("M5 headlight",.48,.13,.13,x,.94,-2.34,lamp);
    part("M5 tail light",.5,.14,.12,x,.94,2.34,rearLamp);
    part("M5 mirror",.22,.13,.27,x*1.35,1.48,-.48,paint);
  }
  const m5RollingParts=[];
  for(const x of [-1,1]) for(const z of [-1.48,1.48]){
    const tire=B.MeshBuilder.CreateCylinder("M5 performance tire",{height:.28,diameter:1.02,tessellation:32},scene);
    tire.parent=m5Root; tire.rotation.z=Math.PI/2; tire.position.set(x,.52,z); tire.material=rubber;
    const rim=B.MeshBuilder.CreateCylinder("M5 alloy wheel",{height:.3,diameter:.61,tessellation:12},scene);
    rim.parent=m5Root; rim.rotation.z=Math.PI/2; rim.position.set(x*1.015,.52,z); rim.material=chrome;
    const hub=B.MeshBuilder.CreateCylinder("M5 wheel hub",{height:.31,diameter:.18,tessellation:16},scene);
    hub.parent=m5Root; hub.rotation.z=Math.PI/2; hub.position.set(x*1.02,.52,z); hub.material=glass;
    m5RollingParts.push(tire,rim,hub);
  }
  m5Root.position.set(0,0,0);
  m5Root.rotation.y = Math.PI;
  m5Root.setEnabled(false);
  let activeCar=carRoot;
  let vehicleIndex=0;
  const vehicleButton=document.querySelector('[data-control="vehicle"]');
  if(vehicleButton) vehicleButton.addEventListener("click",()=>{
    vehicleIndex=1-vehicleIndex;
    carRoot.setEnabled(vehicleIndex===0);
    m5Root.setEnabled(vehicleIndex===1);
    activeCar=vehicleIndex===0?carRoot:m5Root;
    activeCar.position.set(0,0,0);
    yaw=0; speed=0;
    camera.lockedTarget=activeCar;
    vehicleButton.innerHTML=vehicleIndex===0?"ВАЗ<br><small>АВТО</small>":"M5<br><small>АВТО</small>";
  });

  // Local traffic AI: vehicles follow the road, keep distance and react to the player.
  const trafficPaints=[new B.Color3(.16,.19,.22),new B.Color3(.42,.055,.035),new B.Color3(.58,.61,.63),new B.Color3(.12,.22,.19)];
  const trafficCars=[];
  const trafficRubber=new B.StandardMaterial("trafficRubber",scene);trafficRubber.diffuseColor=new B.Color3(.018,.02,.023);
  const trafficGlass=new B.StandardMaterial("trafficGlass",scene);trafficGlass.diffuseColor=new B.Color3(.025,.045,.06);
  const trafficHead=new B.StandardMaterial("trafficHeadlamps",scene);trafficHead.emissiveColor=new B.Color3(.85,.9,1);
  const trafficTail=new B.StandardMaterial("trafficTailLamps",scene);trafficTail.emissiveColor=new B.Color3(.8,.025,.012);
  const roadCenterX=z=>{const i=(360-z)/3;return Math.sin(i*.027)*32+Math.sin(i*.009)*18;};
  function makeTrafficCar(index){
    const root=new B.TransformNode("AI traffic car "+index,scene);
    const paintMat=new B.StandardMaterial("traffic paint "+index,scene);paintMat.diffuseColor=trafficPaints[index%trafficPaints.length];
    const box=(name,w,h,d,x,y,z,mat)=>{const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);m.parent=root;m.position.set(x,y,z);m.material=mat;return m;};
    box("traffic body",1.82,.52,4.15,0,.68,0,paintMat);
    box("traffic hood",1.76,.16,1.15,0,1,-1.38,paintMat);
    box("traffic roof",1.48,.15,1.72,0,1.48,.02,paintMat);
    box("traffic windshield",1.43,.48,.1,0,1.24,-.82,trafficGlass);
    box("traffic rear glass",1.43,.43,.1,0,1.23,.91,trafficGlass);
    for(const side of [-1,1]){
      box("traffic side window",.07,.42,1.5,side*.75,1.24,.04,trafficGlass);
      box("traffic headlight",.36,.12,.08,side*.58,.91,-2.09,trafficHead);
      box("traffic tail light",.34,.12,.08,side*.59,.9,2.09,trafficTail);
      for(const z of [-1.35,1.35]){const wheel=B.MeshBuilder.CreateCylinder("traffic wheel",{height:.2,diameter:.78,tessellation:16},scene);wheel.parent=root;wheel.rotation.z=Math.PI/2;wheel.position.set(side*.91,.43,z);wheel.material=trafficRubber;}
    }
    const startZ=270-index*82,lane=index%2===0?-3.2:3.2;
    root.position.set(roadCenterX(startZ)+lane,0,startZ);
    return {root,z:startZ,lane,speed:10.5+(index%4)*1.6,targetSpeed:10.5+(index%4)*1.6,index,collisionCooldown:0};
  }
  for(let i=0;i<6;i++)trafficCars.push(makeTrafficCar(i));
  function updateTrafficAI(dt){
    for(const npc of trafficCars){
      const playerAhead=activeCar.position.z<npc.z&&npc.z-activeCar.position.z<30&&Math.abs(activeCar.position.x-roadCenterX(npc.z))<8;
      let blocked=false;
      for(const other of trafficCars){if(other===npc)continue;if(other.z<npc.z&&npc.z-other.z<22&&Math.abs(other.root.position.x-npc.root.position.x)<5){blocked=true;break;}}
      const target=playerAhead||blocked?Math.max(3.5,npc.targetSpeed*.38):npc.targetSpeed;
      npc.speed+=(target-npc.speed)*(1-Math.exp(-(target<npc.speed?2.8:.65)*dt));
      npc.z-=npc.speed*dt;if(npc.z< -355)npc.z=355;
      const playerNear=Math.abs(npc.z-activeCar.position.z)<13&&Math.abs(npc.root.position.x-activeCar.position.x)<7;
      const lane=npc.lane+(playerNear?(npc.lane<0?-1.35:1.35):0);
      npc.root.position.x+=(roadCenterX(npc.z)+lane-npc.root.position.x)*(1-Math.exp(-1.7*dt));
      npc.root.rotation.y=Math.atan2(roadCenterX(npc.z-1)-roadCenterX(npc.z+1),-2);
      npc.root.position.z=npc.z;
    }
  }

  // Prototype driving controls. This is intentionally a first migration milestone,
  // not the final suspension/tyre simulation; full vehicle physics is the next stage.
  const keys = new Set();
  const controlCodes = {left:"ArrowLeft",right:"ArrowRight",gas:"ArrowUp",brake:"ArrowDown"};
  const clearControls = () => {
    for (const code of Object.values(controlCodes)) keys.delete(code);
    document.querySelectorAll("[data-control].active").forEach(button=>button.classList.remove("active"));
  };
  window.addEventListener("keydown", e=>{keys.add(e.code); if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();});
  window.addEventListener("keyup", e=>keys.delete(e.code));
  window.addEventListener("blur",()=>{keys.clear();clearControls();});
  document.querySelectorAll("[data-control]").forEach(button=>{
    const action=button.dataset.control;
    if(controlCodes[action]){
      const press=e=>{
        e.preventDefault();
        button.classList.add("active");
        keys.add(controlCodes[action]);
        try{button.setPointerCapture(e.pointerId);}catch{}
      };
      const release=e=>{
        e.preventDefault();
        button.classList.remove("active");
        keys.delete(controlCodes[action]);
      };
      button.addEventListener("pointerdown",press);
      button.addEventListener("pointerup",release);
      button.addEventListener("pointercancel",release);
      button.addEventListener("lostpointercapture",release);
      button.addEventListener("contextmenu",e=>e.preventDefault());
    } else if(action==="reset"){
      const press=e=>{e.preventDefault();keys.add("KeyR");button.classList.add("active");try{button.setPointerCapture(e.pointerId);}catch{}};
      const release=e=>{e.preventDefault();keys.delete("KeyR");button.classList.remove("active");};
      button.addEventListener("pointerdown",press);
      button.addEventListener("pointerup",release);
      button.addEventListener("pointercancel",release);
      button.addEventListener("lostpointercapture",release);
    } else if(action==="camera"){
      button.addEventListener("click",()=>{
        camera.radius = camera.radius < 10 ? 16 : 8;
        button.classList.add("active");
        setTimeout(()=>button.classList.remove("active"),160);
      });
    }
  });
  // Lightweight vehicle dynamics: longitudinal/lateral tyre response, yaw inertia,
  // steering geometry and spring-damper body movement. Not a deformable soft-body solver.
  let speed=0, yaw=0, steer=0, lateralSpeed=0, yawRate=0, bodyHeave=0, bodyHeaveVelocity=0;
  let bodyPitch=0, bodyRoll=0;
  const clock = new B.Clock();
  let elapsed=0;
  const rayGround=[ground,road];
  const wheelOffsets=[[-.82,-1.42],[.82,-1.42],[-.82,1.42],[.82,1.42]];
  const suspensionRay=new B.Ray(B.Vector3.Zero(),new B.Vector3(0,-1,0),2.2);
  function sampleSuspension(){
    let total=0,hits=0;
    for(const [x,z] of wheelOffsets){
      const p=activeCar.position.clone().add(new B.Vector3(x,1.45,z));
      suspensionRay.origin.copyFrom(p);
      const hit=scene.pickWithRay(suspensionRay,m=>rayGround.includes(m),false);
      if(hit?.hit&&hit.pickedPoint){total+=Math.max(0,1.45-hit.distance-.48);hits++;}
    }
    return hits?total/hits:0;
  }
  engine.runRenderLoop(()=>{
    const dt=Math.min(clock.getDelta(),.04); elapsed+=dt;
    updateTrafficAI(dt);
    const throttle=keys.has("KeyW")||keys.has("ArrowUp");
    const brake=keys.has("KeyS")||keys.has("ArrowDown");
    const left=keys.has("KeyA")||keys.has("ArrowLeft");
    const right=keys.has("KeyD")||keys.has("ArrowRight");
    if(keys.has("KeyR")){
      speed=0;yaw=0;steer=0;lateralSpeed=0;yawRate=0;
      activeCar.position.set(0,0,0);activeCar.rotation.set(0,Math.PI,0);
    }
    const input=(left?1:0)-(right?1:0);
    steer+=(input-steer)*(1-Math.exp(-5.5*dt));
    const forward=new B.Vector3(Math.sin(yaw),0,-Math.cos(yaw));
    const side=new B.Vector3(Math.cos(yaw),0,Math.sin(yaw));
    // Engine, brake and rolling resistance.
    speed+=(throttle?9.2:0)*dt;
    if(brake)speed-=Math.sign(speed||1)*Math.min(Math.abs(speed),19*dt);
    speed*=Math.exp(-((throttle||brake) ? .22 : .62)*dt);
    speed=B.Scalar.Clamp(speed,-9,43);
    // Lateral tyre grip fades with speed, allowing controllable winter slides.
    lateralSpeed+=(-lateralSpeed*(brake ? .75 : 2.4))*dt;
    const slipGrip=B.Scalar.Clamp(1-Math.abs(speed)/62,.28,1);
    lateralSpeed*=Math.exp(-slipGrip*1.35*dt);
    const wheelbase=2.72, maxAngle=.48;
    const desiredYawRate=Math.tan(steer*maxAngle)*speed/wheelbase;
    yawRate+=(desiredYawRate-yawRate)*(1-Math.exp(-3.8*dt));
    yaw+=yawRate*dt;
    const velocity=forward.scale(speed).add(side.scale(lateralSpeed));
    activeCar.position.addInPlace(velocity.scale(dt));
    // Low-speed contact response against traffic: absorb speed and deflect the player car.
    for(const npc of trafficCars){
      npc.collisionCooldown=Math.max(0,npc.collisionCooldown-dt);
      const dx=activeCar.position.x-npc.root.position.x;
      const dz=activeCar.position.z-npc.z;
      if(npc.collisionCooldown===0&&Math.abs(dx)<2.05&&Math.abs(dz)<3.15){
        const impact=B.Scalar.Clamp(Math.abs(speed-npc.speed*.25),2,22);
        speed*=.48;
        lateralSpeed+=Math.sign(dx||((npc.index%2)?1:-1))*impact*.22;
        yawRate+=Math.sign(dx||1)*impact*.012;
        activeCar.position.x+=Math.sign(dx||1)*.38;
        npc.speed=Math.max(2,npc.speed-impact*.12);
        npc.collisionCooldown=.8;
      }
    }
    // Four suspension ray samples drive spring/damper heave and visual pitch/roll.
    const compression=sampleSuspension();
    const targetHeave=B.Scalar.Clamp(compression,-.12,.18);
    const springAccel=(targetHeave-bodyHeave)*42-bodyHeaveVelocity*9.5;
    bodyHeaveVelocity+=springAccel*dt;bodyHeave+=bodyHeaveVelocity*dt;
    const accelPitch=throttle?-.045:brake?.095:0;
    bodyPitch+=(accelPitch-bodyPitch)*(1-Math.exp(-3.8*dt));
    const targetRoll=B.Scalar.Clamp(-steer*speed*.006,-.12,.12);
    bodyRoll+=(targetRoll-bodyRoll)*(1-Math.exp(-4.5*dt));
    activeCar.position.y=bodyHeave;
    activeCar.rotation.set(bodyPitch,Math.PI+yaw,bodyRoll);
    camera.lockedTarget=activeCar;
    camera.alpha=B.Scalar.Lerp(camera.alpha,Math.PI/2+yaw,1-Math.exp(-3.2*dt));
    snow.emitter.copyFrom(activeCar.position);
    for(const tree of forest){if(Math.abs(tree.position.z-activeCar.position.z)>430){tree.position.z=activeCar.position.z+(tree.position.z>activeCar.position.z?-720:720);}}
    const wheelSpin=speed*dt/.51;
    for(const part of m5RollingParts)part.rotation.x+=wheelSpin;
    rearLamp.emissiveColor.set(.8,brake ? .12 : .018,brake ? .008 : .012);
    trafficTail.emissiveColor.set(.8,brake ? .11 : .025,brake ? .006 : .012);
    speedEl.innerHTML=Math.round(Math.abs(speed)*3.6)+" <small>КМ/Ч</small>";
    if(elapsed>1)statusEl.textContent="KLUMGE NEXT · динамика шин и подвески · ИИ-трафик";
    scene.render();
  });
  window.addEventListener("resize",()=>engine.resize());
  loadingEl.style.display="none";
}
boot().catch(showError);
