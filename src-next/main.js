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
  scene.clearColor = new B.Color4(.58, .70, .82, 1);
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogColor = new B.Color3(.68, .77, .86);
  scene.fogDensity = 0.0025;
  scene.environmentTexture = B.CubeTexture.CreateFromPrefilteredData(
    "https://assets.babylonjs.com/environments/environmentSpecular.env", scene
  );
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.28;
  scene.imageProcessingConfiguration.contrast = 1.24;

  const camera = new B.ArcRotateCamera("followCamera", Math.PI/2, 1.12, 12,
    new B.Vector3(0, 1.2, 0), scene);
  camera.lowerRadiusLimit = .12; camera.upperRadiusLimit = 22;
  camera.lowerBetaLimit = 0.55; camera.upperBetaLimit = 1.42;
  camera.wheelPrecision = 45; camera.panningSensibility = 0;
  camera.attachControl(canvas, true);
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");

  const hemi = new B.HemisphericLight("cityAmbient", new B.Vector3(0,1,0), scene);
  hemi.intensity = .82; hemi.diffuse = new B.Color3(.78,.86,.98); hemi.groundColor = new B.Color3(.32,.39,.48);
  const moon = new B.DirectionalLight("moonLight", new B.Vector3(-.35,-1,.22), scene);
  moon.position = new B.Vector3(-80,160,-60); moon.intensity = .82; moon.diffuse = new B.Color3(.78,.86,1);
  const shadows = new B.ShadowGenerator(2048, moon);
  shadows.useBlurExponentialShadowMap = true; shadows.blurKernel = 18;
  shadows.setDarkness(.48);

  // Neon coastal downtown: wet boulevard, art-deco blocks, palms and glowing windows.
  const mat=(name,color,rough=.8,metal=0,emissive=null)=>{
    const m=new B.PBRMaterial(name,scene);m.albedoColor=color;m.roughness=rough;m.metallic=metal;
    if(emissive){m.emissiveColor=emissive;}
    return m;
  };
  const asphalt=mat("winter packed snow road",new B.Color3(.19,.24,.29),.72,.08);
  const asphaltTex=new B.DynamicTexture("wet asphalt microtexture",{width:1024,height:1024},scene,false);
  const asphaltCtx=asphaltTex.getContext();
  asphaltCtx.fillStyle="#151d29";asphaltCtx.fillRect(0,0,1024,1024);
  for(let n=0;n<18000;n++){
    const x=(n*197)%1024,y=(n*431)%1024;
    const v=18+(n*13)%32;
    asphaltCtx.fillStyle="rgba("+v+","+Math.floor(v*1.12)+","+Math.floor(v*1.35)+","+(.08+(n%5)*.025)+")";
    asphaltCtx.fillRect(x,y,1+(n%3),1+(n%2));
  }
  for(let n=0;n<42;n++){
    const x=(n*251)%1024,y=(n*317)%1024;
    asphaltCtx.strokeStyle="rgba(90,125,155,.12)";asphaltCtx.lineWidth=1+(n%3);
    asphaltCtx.beginPath();asphaltCtx.moveTo(x,y);asphaltCtx.lineTo(x+12+(n%11)*4,y+2+(n%9)*3);asphaltCtx.stroke();
  }
  asphaltTex.uScale=2;asphaltTex.vScale=28;asphaltTex.update(false);
  const asphaltNormal=new B.DynamicTexture("asphalt tangent normal detail",{width:512,height:512},scene,false);
  const normalCtx=asphaltNormal.getContext();
  normalCtx.fillStyle="rgb(128,128,255)";normalCtx.fillRect(0,0,512,512);
  for(let n=0;n<3600;n++){
    const x=(n*127)%512,y=(n*293)%512;
    const nx=112+(n*17)%32,ny=112+(n*29)%32;
    normalCtx.fillStyle="rgb("+nx+","+ny+",250)";
    normalCtx.fillRect(x,y,1+(n%2),1+(n%2));
  }
  asphaltNormal.uScale=2;asphaltNormal.vScale=28;asphaltNormal.update(false);
  asphalt.albedoTexture=asphaltTex;asphalt.bumpTexture=asphaltNormal;
  asphalt.bumpTexture.level=.22;
  asphalt.metallic=.58;asphalt.roughness=.17;
  const concrete=mat("deep snow field",new B.Color3(.78,.84,.9),.94,.0);
  const sidewalkMat=mat("snow shoulder",new B.Color3(.86,.9,.95),.95,.0);
  const buildingMats=[
    mat("hotel ivory",new B.Color3(.24,.25,.29),.72,.12),
    mat("hotel midnight blue",new B.Color3(.035,.065,.12),.5,.25),
    mat("hotel warm stone",new B.Color3(.25,.18,.16),.78,.08),
    mat("hotel teal",new B.Color3(.035,.16,.17),.48,.2)
  ];
  const glassDark=mat("dark reflective glass",new B.Color3(.008,.025,.052),.12,.62);
  const neonPink=mat("neon magenta",new B.Color3(.22,.015,.11),.25,.25,new B.Color3(1,.018,.28));
  const neonCyan=mat("neon cyan",new B.Color3(.01,.12,.2),.22,.25,new B.Color3(.015,.55,1));
  const neonGold=mat("neon amber",new B.Color3(.2,.08,.012),.25,.2,new B.Color3(1,.24,.025));
  const windowWarm=mat("warm lit windows",new B.Color3(.12,.075,.025),.32,.08,new B.Color3(1,.34,.075));
  const windowCool=mat("cool lit windows",new B.Color3(.015,.08,.13),.28,.15,new B.Color3(.025,.35,.8));
  const palmMat=mat("palm trunk",new B.Color3(.22,.13,.075),.95);
  const leafMat=mat("palm fronds",new B.Color3(.018,.12,.075),.88);
  const ground=B.MeshBuilder.CreateGround("city ground",{width:620,height:1250},scene);
  ground.position.z=-120;ground.material=concrete;ground.receiveShadows=true;
  const road=B.MeshBuilder.CreateGround("neon boulevard",{width:30,height:1120},scene);
  road.position.set(0,.035,-120);road.material=asphalt;road.receiveShadows=true;
  const makeBox=(name,w,h,d,x,y,z,material)=>{
    const m=B.MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
    m.position.set(x,y,z);m.material=material;return m;
  };
  // Broad cross streets and sidewalks.
  for(let z=-620;z<=420;z+=105){
    const cross=B.MeshBuilder.CreateGround("cross street",{width:470,height:17},scene);
    cross.position.set(0,.04,z);cross.material=asphalt;
    for(let side of [-1,1]){
      const walk=B.MeshBuilder.CreateGround("boulevard sidewalk",{width:8,height:104},scene);
      walk.position.set(side*19,.09,z-48);walk.material=sidewalkMat;
    }
  }
  for(let x of [-10.5,10.5]){
    const line=makeBox("lane divider",.13,.025,1060,x,.07,-120,neonGold);
    line.material=mat("lane paint "+x,new B.Color3(.55,.38,.12),.45,.05,new B.Color3(.35,.16,.025));
  }
  // Detailed downtown blocks: shared PBR facade atlases keep draw calls manageable on mobile.
  const facadeAtlases=[];
  for(let variant=0;variant<4;variant++){
    const tex=new B.DynamicTexture("facade atlas "+variant,{width:1024,height:1024},scene,false);
    const ctx=tex.getContext();
    const glow=new B.DynamicTexture("window emissive atlas "+variant,{width:1024,height:1024},scene,false);
    const gx=glow.getContext();
    const palettes=[
      ["#202a3b","#f8b96c","#76c9ff"],["#17283b","#ffb65c","#7edcff"],
      ["#342a2b","#ffd09a","#7ac9ee"],["#173238","#ffbd77","#5ce4df"]
    ];
    const [wall,litA,litB]=palettes[variant];
    ctx.fillStyle=wall;ctx.fillRect(0,0,1024,1024);
    gx.fillStyle="#000";gx.fillRect(0,0,1024,1024);
    // Concrete floor bands, pilasters, rain streaks and a restrained lit-window pattern.
    for(let y=0;y<1024;y+=128){
      ctx.fillStyle="rgba(210,225,245,.12)";ctx.fillRect(0,y,1024,7);
      ctx.fillStyle="rgba(0,0,0,.2)";ctx.fillRect(0,y+8,1024,5);
    }
    for(let x=0;x<1024;x+=128){
      ctx.fillStyle="rgba(2,8,18,.48)";ctx.fillRect(x,0,10,1024);
      ctx.fillStyle="rgba(175,205,225,.09)";ctx.fillRect(x+10,0,3,1024);
    }
    for(let row=0;row<8;row++)for(let col=0;col<7;col++){
      const x=28+col*140,y=22+row*126,w=86,h=82;
      ctx.fillStyle="#071522";ctx.fillRect(x-5,y-5,w+10,h+10);
      ctx.fillStyle="#0a1a2a";ctx.fillRect(x,y,w,h);
      const on=((row*13+col*7+variant*5)%9)<5;
      if(on){
        const color=((row+col+variant)%2)?litA:litB;
        ctx.fillStyle=color;ctx.globalAlpha=.78;ctx.fillRect(x+7,y+7,w-14,h-14);ctx.globalAlpha=1;
        gx.fillStyle=color;gx.globalAlpha=.9;gx.fillRect(x+7,y+7,w-14,h-14);gx.globalAlpha=1;
        ctx.fillStyle="rgba(5,15,27,.42)";ctx.fillRect(x+w*.48,y+7,3,h-14);
      }
      ctx.fillStyle="rgba(180,205,225,.16)";ctx.fillRect(x-7,y+h+4,w+14,4);
    }
    // Vertical grime and water marks.
    for(let i=0;i<95;i++){
      const x=(i*173+variant*41)%1024,y=(i*97)%900;
      ctx.fillStyle="rgba(0,0,0,.10)";ctx.fillRect(x,y,2,70+(i%5)*18);
    }
    tex.update(false);glow.update(false);
    const fm=new B.PBRMaterial("textured facade "+variant,scene);
    fm.albedoTexture=tex;fm.emissiveTexture=glow;fm.emissiveColor=new B.Color3(.38,.38,.42);
    fm.roughness=.76;fm.metallic=.12;
    facadeAtlases.push(fm);
  }
  const signMats=[];
  const signWords=["PALM HOTEL","OCEAN DRIVE","NIGHT CLUB","MOTEL LUX","24 HOURS","MIAMI BAR","CITY TAXI","BLUE NOTE"];
  for(let i=0;i<4;i++){
    const signTex=new B.DynamicTexture("neon sign lettering "+i,{width:512,height:128},scene,false);
    const c=signTex.getContext();
    c.fillStyle="#07111f";c.fillRect(0,0,512,128);
    c.strokeStyle=i%2?"#18cfff":"#ff2587";c.lineWidth=7;c.strokeRect(7,7,498,114);
    c.shadowBlur=22;c.shadowColor=i%2?"#18cfff":"#ff2587";
    c.fillStyle=i%2?"#b9f4ff":"#ffd4e7";c.font="bold 44px Arial";c.textAlign="center";c.textBaseline="middle";
    c.fillText(signWords[i*2],256,65);signTex.update(false);
    const sm=new B.PBRMaterial("neon sign face "+i,scene);
    sm.albedoTexture=signTex;sm.emissiveTexture=signTex;sm.emissiveColor=new B.Color3(.75,.75,.85);
    sm.roughness=.28;signMats.push(sm);
  }
  const shopGlass=mat("shopfront smoked glass",new B.Color3(.018,.055,.075),.14,.55);
  const metalTrim=mat("architectural brushed metal",new B.Color3(.22,.28,.34),.34,.82);
  const awningMats=[neonPink,neonCyan,neonGold];
  let buildingIndex=0;
  const facadePlane=(name,w,h,x,y,z,material,rot=0)=>{
    const p=B.MeshBuilder.CreatePlane(name,{width:w,height:h},scene);
    p.position.set(x,y,z);p.rotation.y=rot;p.material=material;return p;
  };
  for(let side of [-1,1]){
    for(let row=0;row<10;row++){
      const z=-565+row*105+(side>0?24:0);
      const x=side*(39+(row%3)*8);
      const width=25+(row%3)*5,depth=64+(row%2)*13,height=36+(row%4)*13;
      const base=makeBox("downtown tower "+buildingIndex,width,height,depth,x,height/2,z,buildingMats[buildingIndex%buildingMats.length]);
      base.receiveShadows=true;shadows.addShadowCaster(base);
      facadePlane("rain streak facade "+buildingIndex,width*.96,height*.94,x,height*.51,z-depth/2-.09,facadeAtlases[buildingIndex%4],Math.PI);
      facadePlane("side return facade "+buildingIndex,depth*.96,height*.94,x-side*width/2-.1,height*.51,z,facadeAtlases[(buildingIndex+1)%4],side>0?Math.PI/2:-Math.PI/2);
      // Cornice, parapet and vertical metal fins.
      makeBox("roof cornice",width+1,.65,depth+1,x,height+.15,z,metalTrim);
      makeBox("roof parapet",width,.9,.42,x,height+.72,z-depth/2,buildingMats[(buildingIndex+1)%4]);
      for(let fin=0;fin<4;fin++){
        const fx=x-width*.43+fin*(width*.286);
        makeBox("facade vertical fin",.16,height*.92,.28,fx,height*.5,z-depth/2-.24,metalTrim);
      }
      // Ground-floor retail podium, glazed storefronts, illuminated canopy and entrance.
      const shopY=2.3,frontZ=z-depth/2-.38;
      makeBox("retail dark plinth",width,4.6,.6,x,2.3,frontZ+.18,glassDark);
      for(let bay=0;bay<4;bay++){
        const bx=x-width*.36+bay*(width*.24);
        makeBox("storefront glazing",width*.19,2.55,.12,bx,2.25,frontZ-.2,shopGlass);
        makeBox("storefront mullion",.09,2.7,.16,bx,2.25,frontZ-.29,metalTrim);
      }
      const signMat=buildingIndex%2?neonCyan:neonPink;
      makeBox("retail neon marquee",width*.76,.62,.22,x,4.2,frontZ-.34,signMat);
      makeBox("retail canopy",width*.84,.18,1.25,x,5.05,frontZ-.68,buildingMats[(buildingIndex+2)%4]);
      for(let aw=0;aw<7;aw++){
        makeBox("awning rib",.06,.08,1.18,x-width*.4+aw*(width*.8/6),4.98,frontZ-.68,metalTrim);
      }
      // Rooftop plant: HVAC boxes, ducts, vents, antennae and water tanks.
      for(let unit=0;unit<3;unit++){
        const ux=x-width*.3+unit*width*.3;
        makeBox("rooftop HVAC",3.2,1.35,3.8,ux,height+1.05,z,glassDark);
        makeBox("HVAC top grille",2.5,.08,2.8,ux,height+1.77,z,metalTrim);
        for(let vent=0;vent<4;vent++)makeBox("HVAC grille slat",2.25,.035,.07,ux,height+1.84,z-1.05+vent*.7,metalTrim);
      }
      const antenna=B.MeshBuilder.CreateCylinder("roof antenna",{height:5,diameter:.08},scene);
      antenna.position.set(x+width*.34,height+2.7,z+depth*.22);antenna.material=metalTrim;
      if(row%3===0){
        makeBox("vertical neon sign",1.15,9,.35,x+width*.48,height*.48,z-depth/2-.55,signMat);
        makeBox("neon sign backing",1.5,10,.22,x+width*.48,height*.48,z-depth/2-.42,glassDark);
        facadePlane("lettered vertical sign",width*.56,3.2,x,height*.38,z-depth/2-.61,signMats[buildingIndex%4],Math.PI);
      }
      buildingIndex++;
    }
  }
  // Rain-dark sidewalks, curbs, tactile paving, drains and manhole covers.
  const curbMat=mat("granite curb",new B.Color3(.19,.22,.27),.72,.18);
  const drainMat=mat("storm drain steel",new B.Color3(.08,.1,.13),.42,.78);
  for(let side of [-1,1]){
    const curb=makeBox("continuous granite curb",.34,.22,1080,side*15.25,.17,-120,curbMat);
    for(let z=-610;z<420;z+=26){
      makeBox("storm drain",.72,.035,1.8,side*14.75,.13,z,drainMat);
    }
    for(let z=-600;z<420;z+=105){
      for(let i=0;i<6;i++)makeBox("tactile sidewalk tile",1.15,.035,1.15,side*(16.5+i*1.1),.16,z,curbMat);
    }
  }
  const manholeMat=mat("wet manhole steel",new B.Color3(.12,.15,.19),.16,.85);
  for(let z=-520;z<420;z+=88){
    const cover=B.MeshBuilder.CreateCylinder("manhole cover",{diameter:1.35,height:.045,tessellation:32},scene);
    cover.position.set((z%2? -5:5),.09,z);cover.material=manholeMat;
    for(let k=0;k<12;k++){
      const mark=makeBox("manhole grip",.06,.018,.44,0,0,0,metalTrim);
      mark.position.set(cover.position.x,.12,z);mark.rotation.y=k*Math.PI/6;mark.parent=cover;
    }
  }
  // Street furniture: benches, bollards, bins, bus shelters and traffic signals.
  const blackMetal=mat("street furniture black metal",new B.Color3(.025,.04,.055),.4,.72);
  const wood=mat("bench teak",new B.Color3(.24,.12,.055),.68,.04);
  const redSignal=new B.StandardMaterial("signal red",scene);redSignal.emissiveColor=new B.Color3(.9,.012,.008);
  const greenSignal=new B.StandardMaterial("signal green",scene);greenSignal.emissiveColor=new B.Color3(.01,.65,.16);
  for(let side of [-1,1])for(let i=0;i<9;i++){
    const z=-520+i*112,x=side*20.8;
    // Bench with slatted seat and back.
    for(let slat=0;slat<5;slat++)makeBox("bench seat slat",2.4,.12,.18,x,0.72+slat*.0,z+slat*.22,wood);
    for(let slat=0;slat<4;slat++)makeBox("bench back slat",2.4,.13,.16,x,1.02+slat*.23,z-.28,wood);
    for(let leg of [-1,1])makeBox("bench leg",.13,.7,.14,x+leg*.92,.38,z,blackMetal);
    // Litter bin and stainless bollards.
    const bin=B.MeshBuilder.CreateCylinder("street bin",{height:1.05,diameter:.62,tessellation:12},scene);
    bin.position.set(x+side*2,.62,z+5);bin.material=blackMetal;
    for(let b=0;b<3;b++){
      const post=B.MeshBuilder.CreateCylinder("bollard",{height:.82,diameter:.18,tessellation:10},scene);
      post.position.set(x+side*(3.3+b*.42),.52,z+9);post.material=metalTrim;
    }
    // Glass bus shelter.
    for(let pane of [-1,1]){
      const glassPane=B.MeshBuilder.CreateBox("bus shelter glass",{width:.12,height:2.5,depth:4.2},scene);
      glassPane.position.set(x+side*4.4,1.4,z+14+pane*2.1);glassPane.material=shopGlass;
    }
    makeBox("bus shelter roof",4.5,.18,4.7,x+side*4.4,2.75,z+14,blackMetal);
    makeBox("bus shelter bench",3.3,.16,.48,x+side*4.4,.72,z+14,wood);
    // Signal mast with three lit aspects at major junctions.
    if(i%2===0){
      const mast=B.MeshBuilder.CreateCylinder("traffic signal mast",{height:6.5,diameter:.16},scene);
      mast.position.set(side*13.8,3.25,z-9);mast.material=blackMetal;
      makeBox("traffic signal housing",.48,1.35,.42,side*13.8,5.5,z-9,blackMetal);
      for(let lampIndex=0;lampIndex<3;lampIndex++){
        const lm=lampIndex===0?redSignal:lampIndex===2?greenSignal:neonGold;
        const bulb=B.MeshBuilder.CreateSphere("signal aspect",{diameter:.24,segments:8},scene);
        bulb.position.set(side*13.8,5.95-lampIndex*.42,z-9-.23);bulb.material=lm;
      }
    }
  }
  // Palm trees: curved trunks, layered fronds and warm ground uplights.
  for(let side of [-1,1])for(let i=0;i<18;i++){
    const z=-590+i*57;
    const root=new B.TransformNode("palm tree",scene);root.position.set(side*(24+(i%2)*2),0,z);
    const trunk=B.MeshBuilder.CreateCylinder("palm trunk",{height:8.5,diameterTop:.2,diameterBottom:.48,tessellation:8},scene);
    trunk.parent=root;trunk.position.y=4.25;trunk.material=palmMat;trunk.rotation.z=side*.035;shadows.addShadowCaster(trunk);
    for(let k=0;k<9;k++){
      const frond=B.MeshBuilder.CreateBox("palm frond",{width:.24,height:.13,depth:5.8},scene);
      frond.parent=root;frond.position.set(0,8.35,0);frond.material=leafMat;
      frond.rotation.y=k*Math.PI*2/9;frond.rotation.x=-.3;
    }
    if(i%3===0){
      const uplight=new B.PointLight("palm accent",new B.Vector3(side*24,2.2,z),scene);
      uplight.diffuse=side>0?new B.Color3(.05,.22,.8):new B.Color3(.65,.025,.22);
      uplight.intensity=.55;uplight.range=13;
    }
  }
  // Street lamps with emissive heads; a small number of real lights preserves mobile performance.
  for(let side of [-1,1])for(let i=0;i<12;i++){
    const z=-590+i*88,x=side*17.2;
    const pole=B.MeshBuilder.CreateCylinder("streetlight pole",{height:7,diameter:.12},scene);
    pole.position.set(x,3.5,z);pole.material=blackMetal;
    makeBox("streetlight arm",2.2,.12,.12,x-side*1,6.8,z,blackMetal);
    makeBox("streetlight LED head",.48,.18,.55,x-side*2,6.65,z,neonGold);
    if(i%4===0){
      const light=new B.PointLight("street pool",new B.Vector3(x-side*2,6.2,z),scene);
      light.diffuse=new B.Color3(1,.27,.1);light.intensity=.75;light.range=19;
    }
  }
  // Wet asphalt markings, zebra crossings, reflective puddles and painted lane arrows.
  const lanePaint=mat("road marking thermoplastic",new B.Color3(.42,.48,.56),.28,.08,new B.Color3(.08,.1,.13));
  for(let z=-620;z<420;z+=18){
    makeBox("broken lane marking",.13,.025,7,0,.075,z,lanePaint);
  }
  for(let z=-570;z<420;z+=105){
    for(let i=-5;i<=5;i++)makeBox("zebra crossing stripe",1.25,.025,7,i*1.65,.085,z-10,lanePaint);
    // Stop line and turn arrows.
    makeBox("junction stop line",27,.025,.22,0,.083,z-1,lanePaint);
  }
  const puddleMat=new B.PBRMaterial("oil slick puddle",scene);
  puddleMat.albedoColor=new B.Color3(.018,.045,.075);puddleMat.metallic=.72;puddleMat.roughness=.08;
  puddleMat.alpha=.72;puddleMat.transparencyMode=B.Material.MATERIAL_ALPHABLEND;
  for(let i=0;i<38;i++){
    const puddle=B.MeshBuilder.CreateDisc("asphalt puddle",{radius:1.4+(i%4)*.7,tessellation:20},scene);
    puddle.rotation.x=-Math.PI/2;puddle.scaling.x=1.5+(i%3);puddle.scaling.y=.42+(i%4)*.12;
    puddle.position.set(((i*17)%25)-12,.079,-590+i*27);puddle.material=puddleMat;
  }
  // Neon signage, luminous trim and restrained bloom.
  const glowLayer=new B.GlowLayer("city neon glow",scene,{blurKernelSize:32});
  glowLayer.intensity=.48;
  const pipeline=new B.DefaultRenderingPipeline("cinematic pipeline",true,scene,[camera]);
  pipeline.fxaaEnabled=true;pipeline.bloomEnabled=true;pipeline.bloomThreshold=.72;
  pipeline.bloomWeight=.28;pipeline.bloomKernel=48;
  pipeline.imageProcessingEnabled=true;
  const roadCenterX=()=>0;
  // Replace the neon city dressing with an original alpine winter environment.
  // The BeamNG mod is used as visual reference only; its map files are not redistributed.
  for(const mesh of scene.meshes){
    if(mesh!==ground&&mesh!==road){mesh.setEnabled(false);mesh.isPickable=false;}
  }
  for(const light of scene.lights){
    if(light!==hemi&&light!==moon){light.setEnabled(false);}
  }
  ground.material=concrete; ground.position.y=-.12;
  road.material=asphalt; road.position.y=.018;
  scene.imageProcessingConfiguration.exposure=1.02;
  scene.imageProcessingConfiguration.contrast=1.08;
  const snowMat=mat("fresh powder snow",new B.Color3(.88,.93,.98),.98,0);
  const pineMat=mat("dark alpine pine",new B.Color3(.035,.095,.075),.94,0);
  const pineShadow=mat("pine shadow",new B.Color3(.018,.045,.042),.96,0);
  const rockMat=mat("blue grey mountain rock",new B.Color3(.25,.32,.4),.96,0);
  const ridgeMat=mat("snow capped peaks",new B.Color3(.78,.85,.92),.98,0);
  // Snow banks alongside the long driving route.
  for(const side of [-1,1]){
    const bank=B.MeshBuilder.CreateGround("snow bank",{width:9,height:1120},scene);
    bank.position.set(side*19,.02,-120);bank.material=snowMat;bank.isPickable=false;
    for(let i=0;i<34;i++){
      const z=-650+i*32;
      const mound=B.MeshBuilder.CreateSphere("snow drift",{diameter:1},scene);
      mound.scaling.set(2.4,.42,4.2);mound.position.set(side*(16.8+(i%3)*.65),.34,z);
      mound.material=snowMat;mound.isPickable=false;
    }
  }
  // Dense conifer forest; shared materials and simple silhouettes keep the fallback scene mobile-friendly.
  for(let side of [-1,1])for(let i=0;i<74;i++){
    const z=-660+i*15+(i%3)*3;
    const x=side*(29+(i%5)*5);
    const trunk=B.MeshBuilder.CreateCylinder("pine trunk",{height:3.4,diameter:.42,tessellation:7},scene);
    trunk.position.set(x,1.7,z);trunk.material=rockMat;trunk.isPickable=false;
    for(let tier=0;tier<3;tier++){
      const crown=B.MeshBuilder.CreateCylinder("pine crown",{diameterTop:0,diameterBottom:4.7-tier*.75,height:4.8,tessellation:7},scene);
      crown.position.set(x,3.2+tier*2.15,z);crown.material=tier===0?pineShadow:pineMat;crown.isPickable=false;
    }
    const dust=B.MeshBuilder.CreateSphere("pine snow dust",{diameter:1},scene);
    dust.scaling.set(2.4,.18,2.4);dust.position.set(x,7.7,z);dust.material=snowMat;dust.isPickable=false;
  }
  // Load the converted Winter Playground GLB bundles when the user has added them to /assets/winterplayground/.
  let winterMapLoaded=false;
  let winterMapGroundMeshes=[];
  const fallbackWinterMeshes=new Set(scene.meshes);
  try{
    const winterRoot="./assets/winterplayground/";
    for(const file of ["winterplayground_ground.glb","winterplayground_roads_1.glb","winterplayground_roads_2.glb","winterplayground_roads_3.glb","winterplayground_roads_4.glb","winterplayground_roadside.glb","winterplayground_forest_1.glb","winterplayground_forest_2.glb","winterplayground_props_1.glb","winterplayground_props_2.glb"]){
      await B.SceneLoader.AppendAsync(winterRoot,file,scene);
    }
    winterMapGroundMeshes=scene.meshes.filter(mesh=>!fallbackWinterMeshes.has(mesh)&&mesh.getTotalVertices()>0);
    if(!winterMapGroundMeshes.length)throw new Error("GLB bundles loaded without mesh geometry");
    winterMapLoaded=true;
    for(const mesh of fallbackWinterMeshes)mesh.setEnabled(false);
    for(const mesh of winterMapGroundMeshes){mesh.isPickable=true;mesh.receiveShadows=true;}
    statusEl.textContent="WINTER PLAYGROUND · КАРТА ЗАГРУЖЕНА";
  }catch(error){
    for(const mesh of [...scene.meshes])if(!fallbackWinterMeshes.has(mesh))mesh.dispose(false,true);
    console.warn("Winter Playground GLB bundles are not installed yet; keeping the fallback winter scene.",error);
  }
  scene.skipPointerMovePicking=true;
  const winterMapGroundSet=new Set(winterMapGroundMeshes);
  for(const mesh of scene.meshes){
    mesh.isPickable=winterMapLoaded&&winterMapGroundSet.has(mesh);
    if(mesh!==ground&&mesh!==road)mesh.freezeWorldMatrix();
  }

  // Player vehicle: a detailed procedural M5-inspired sports sedan.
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
  // Coachwork details: glass seals, door shut-lines, air intakes, brake hardware and cabin.
  for(const side of [-1,1]){
    part("M5 side skirt",.16,.22,3.55,side*1.0,.48,0,chrome);
    part("M5 front side intake",.08,.32,.54,side*1.015,.82,-1.62,glass);
    part("M5 rear side vent",.08,.26,.38,side*1.02,.8,1.05,glass);
    part("M5 door handle",.035,.09,.38,side*1.025,1.04,.12,chrome);
    part("M5 mirror indicator",.04,.045,.18,side*1.35,1.51,-.49,lamp);
    part("M5 window belt trim",.035,.055,1.7,side*.84,1.13,.12,chrome);
    part("M5 front bumper intake",.48,.24,.08,side*.69,.62,-2.36,glass);
    part("M5 rear reflector",.32,.07,.07,side*.72,.65,2.34,rearLamp);
    part("M5 exhaust surround",.34,.16,.12,side*.67,.48,2.38,chrome);
    // Seats and headrests are visible through the dark glazing.
    const seat=part("M5 sport seat",.48,.72,.48,side*.43,1.15,.42,rubber);
    seat.rotation.x=-.08;
    part("M5 seat headrest",.4,.28,.22,side*.43,1.58,.48,glass);
    part("M5 seat cushion",.48,.16,.52,side*.43,.91,.2,paint);
  }
  part("M5 dashboard",1.38,.2,.34,0,1.34,-.53,rubber);
  part("M5 center console",.42,.16,.9,0,1.02,.02,glass);
  part("M5 steering column",.08,.08,.42,-.42,1.36,-.43,chrome);
  const steeringWheel=B.MeshBuilder.CreateTorus("M5 steering wheel",{diameter:.48,thickness:.045,tessellation:24},scene);
  steeringWheel.parent=m5Root;steeringWheel.position.set(-.42,1.43,-.65);steeringWheel.rotation.x=Math.PI/2;steeringWheel.material=chrome;
  part("M5 infotainment screen",.52,.3,.045,0,1.48,-.56,neonCyan);
  part("M5 rear diffuser center",1.1,.18,.32,0,.46,2.34,glass);
  for(let fin=0;fin<5;fin++)part("M5 diffuser fin",.055,.16,.42,-.46+fin*.23,.43,2.32,chrome);
  for(const side of [-1,1]){
    const arch=B.MeshBuilder.CreateTorus("M5 wheel arch trim",{diameter:1.13,thickness:.055,tessellation:32},scene);
    arch.parent=m5Root;arch.position.set(side*1.005,.55,-1.48);arch.rotation.y=Math.PI/2;arch.material=chrome;
    const archRear=B.MeshBuilder.CreateTorus("M5 rear wheel arch trim",{diameter:1.13,thickness:.055,tessellation:32},scene);
    archRear.parent=m5Root;archRear.position.set(side*1.005,.55,1.48);archRear.rotation.y=Math.PI/2;archRear.material=chrome;
  }
  const m5RollingParts=[];
  for(const x of [-1,1]) for(const z of [-1.48,1.48]){
    const tire=B.MeshBuilder.CreateCylinder("M5 performance tire",{height:.28,diameter:1.02,tessellation:32},scene);
    tire.parent=m5Root; tire.rotation.z=Math.PI/2; tire.position.set(x,.52,z); tire.material=rubber;
    const rim=B.MeshBuilder.CreateCylinder("M5 alloy wheel",{height:.3,diameter:.61,tessellation:12},scene);
    rim.parent=m5Root; rim.rotation.z=Math.PI/2; rim.position.set(x*1.015,.52,z); rim.material=chrome;
    const hub=B.MeshBuilder.CreateCylinder("M5 wheel hub",{height:.31,diameter:.18,tessellation:16},scene);
    hub.parent=m5Root; hub.rotation.z=Math.PI/2; hub.position.set(x*1.02,.52,z); hub.material=glass;
    const disc=B.MeshBuilder.CreateCylinder("M5 ventilated brake disc",{height:.08,diameter:.72,tessellation:32},scene);
    disc.parent=m5Root;disc.rotation.z=Math.PI/2;disc.position.set(x*.98,.52,z);disc.material=chrome;
    const caliper=part("M5 brake caliper",.12,.34,.2,x*1.04,.57,z-.22,neonGold);
    for(let spoke=0;spoke<10;spoke++){
      const bar=part("M5 forged alloy spoke",.055,.045,.25,x*1.025,.52,z,chrome);
      bar.rotation.x=spoke*Math.PI/5;
      m5RollingParts.push(bar);
    }
    m5RollingParts.push(tire,rim,hub,disc);
  }
  m5Root.position.set(0,winterMapLoaded?-1:0,0);
  m5Root.rotation.y = 0;
  m5Root.setEnabled(true);
  const activeCar=m5Root;
  camera.lockedTarget=activeCar;
  let firstPersonView=false;
  for(const carMesh of activeCar.getChildMeshes())shadows.addShadowCaster(carMesh);
  // Fine rain streaks around the player; emitter follows the car without moving the world.
  const rainTexture=new B.DynamicTexture("falling snow sprite",{width:32,height:32},scene,true);
  const rainCtx=rainTexture.getContext();
  rainCtx.clearRect(0,0,32,32);
  const rainGradient=rainCtx.createLinearGradient(0,0,0,64);
  rainGradient.addColorStop(0,"rgba(150,195,255,0)");
  rainGradient.addColorStop(.35,"rgba(170,210,255,.55)");
  rainGradient.addColorStop(1,"rgba(205,225,255,0)");
  rainCtx.fillStyle=rainGradient;rainCtx.fillRect(6,0,4,64);rainTexture.update(true);
  const rain=new B.ParticleSystem("alpine snowfall",560,scene);
  rain.particleTexture=rainTexture;rain.emitter=new B.Vector3(0,18,0);
  rain.minEmitBox=new B.Vector3(-48,0,-60);rain.maxEmitBox=new B.Vector3(48,0,50);
  rain.direction1=new B.Vector3(-1.5,-2.8,-.6);rain.direction2=new B.Vector3(1.5,-4.8,.6);
  rain.minEmitPower=.15;rain.maxEmitPower=.5;rain.minLifeTime=5;rain.maxLifeTime=9;
  rain.minSize=.045;rain.maxSize=.12;rain.emitRate=180;
  rain.gravity=new B.Vector3(0,-1.2,0);rain.color1=new B.Color4(.42,.56,.78,.28);
  rain.color2=new B.Color4(.62,.72,.92,.16);rain.colorDead=new B.Color4(.4,.5,.7,0);
  rain.blendMode=B.ParticleSystem.BLENDMODE_STANDARD;rain.start();
  // Real forward-facing headlight cones follow the sedan body.
  for(const side of [-1,1]){
    const beam=new B.SpotLight("M5 LED headlight beam",new B.Vector3(side*.62,.92,-2.28),
      new B.Vector3(side*.035,-.045,-1),.42,3.2,scene);
    beam.parent=m5Root;beam.diffuse=new B.Color3(.58,.76,1);beam.specular=new B.Color3(.7,.82,1);
    beam.intensity=2.1;beam.range=58;
  }

  // Local traffic AI: vehicles cruise the boulevard, keep distance and react to the player.
  const trafficPaints=[new B.Color3(.16,.19,.22),new B.Color3(.42,.055,.035),new B.Color3(.58,.61,.63),new B.Color3(.12,.22,.19)];
  const trafficCars=[];
  const trafficRubber=new B.StandardMaterial("trafficRubber",scene);trafficRubber.diffuseColor=new B.Color3(.018,.02,.023);
  const trafficGlass=new B.StandardMaterial("trafficGlass",scene);trafficGlass.diffuseColor=new B.Color3(.025,.045,.06);
  const trafficHead=new B.StandardMaterial("trafficHeadlamps",scene);trafficHead.emissiveColor=new B.Color3(.85,.9,1);
  const trafficTail=new B.StandardMaterial("trafficTailLamps",scene);trafficTail.emissiveColor=new B.Color3(.8,.025,.012);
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
    const startZ=270-index*82,lane=index%2===0?-4.2:4.2;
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
      npc.root.rotation.y=0;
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
        firstPersonView=!firstPersonView;
        camera.lockedTarget=firstPersonView?null:activeCar;
        camera.radius=firstPersonView?.18:9;
        camera.beta=firstPersonView?Math.PI/2:1.12;
        button.innerHTML=firstPersonView?"1P<br><small>САЛОН</small>":"◉<br><small>КАМЕРА</small>";
        button.classList.add("active");
        setTimeout(()=>button.classList.remove("active"),160);
      });
    }
  });
  // Lightweight vehicle dynamics: longitudinal/lateral tyre response, yaw inertia,
  // steering geometry and spring-damper body movement. Not a deformable soft-body solver.
  let speed=0, yaw=0, steer=0, lateralSpeed=0, yawRate=0, bodyHeave=0, bodyHeaveVelocity=0;
  let bodyPitch=0, bodyRoll=0;
  let elapsed=0;
  const rayGround=winterMapLoaded?winterMapGroundMeshes:[ground,road];
  const wheelOffsets=[[-.82,-1.42],[.82,-1.42],[-.82,1.42],[.82,1.42]];
  const suspensionRay=new B.Ray(B.Vector3.Zero(),new B.Vector3(0,-1,0),3.5);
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
    const dt=Math.min(engine.getDeltaTime()/1000,.04); elapsed+=dt;
    updateTrafficAI(dt);
    rain.emitter.copyFrom(activeCar.position);rain.emitter.y+=17;
    const throttle=keys.has("KeyW")||keys.has("ArrowUp");
    const brake=keys.has("KeyS")||keys.has("ArrowDown");
    const left=keys.has("KeyA")||keys.has("ArrowLeft");
    const right=keys.has("KeyD")||keys.has("ArrowRight");
    if(keys.has("KeyR")){
      speed=0;yaw=0;steer=0;lateralSpeed=0;yawRate=0;
      activeCar.position.set(0,winterMapLoaded?-1:0,0);activeCar.rotation.set(0,0,0);camera.alpha=Math.PI/2;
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
    activeCar.position.y=(winterMapLoaded?-1:0)+bodyHeave;
    activeCar.rotation.set(bodyPitch,yaw,bodyRoll);
    if(firstPersonView){
      const cockpitTarget=B.Vector3.TransformCoordinates(new B.Vector3(-.12,1.48,-.62),activeCar.getWorldMatrix());
      camera.setTarget(cockpitTarget);
      camera.radius=.16;camera.beta=Math.PI/2;camera.alpha=Math.PI/2+yaw;
    }else{
      camera.lockedTarget=activeCar;
      camera.alpha=B.Scalar.Lerp(camera.alpha,Math.PI/2+yaw,1-Math.exp(-3.2*dt));
    }
    const wheelSpin=speed*dt/.51;
    for(const part of m5RollingParts)part.rotation.x+=wheelSpin;
    rearLamp.emissiveColor.set(.8,brake ? .12 : .018,brake ? .008 : .012);
    trafficTail.emissiveColor.set(.8,brake ? .11 : .025,brake ? .006 : .012);
    speedEl.innerHTML=Math.round(Math.abs(speed)*3.6)+" <small>КМ/Ч</small>";
    if(elapsed>1)statusEl.textContent=winterMapLoaded?"WINTER PLAYGROUND · ЗИМНИЕ ДОРОГИ · KLUMGE NEXT":"KLUMGE NEXT · ЗИМНИЙ РЕЖИМ · ИИ-ТРАФИК";
    scene.render();
  });
  window.addEventListener("resize",()=>engine.resize());
  loadingEl.style.display="none";
}
boot().catch(showError);
