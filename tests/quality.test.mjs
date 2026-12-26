import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : [full];
});

test('all JavaScript modules parse as ES modules', () => {
  const files = [...walk(path.join(root, 'src')), ...walk(path.join(root, 'src-next'))]
    .filter((file) => file.endsWith('.js'));
  assert.ok(files.length > 0, 'src must contain JavaScript modules');
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const result = spawnSync(process.execPath, ['--input-type=module', '--check'], {
      input: source, encoding: 'utf8'
    });
    assert.equal(result.status, 0, path.relative(root, file) + ': ' + result.stderr);
  }
});

test('every relative JavaScript import resolves to a file', () => {
  const files = walk(path.join(root, 'src')).filter((file) => file.endsWith('.js'));
  const importPattern = /(?:from\s*|import\s*)['"]([^'"]+)['"]/g;
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(importPattern)) {
      const specifier = match[1];
      if (!specifier.startsWith('.')) continue;
      const resolved = path.resolve(path.dirname(file), specifier);
      assert.ok(fs.existsSync(resolved), path.relative(root, file) + ' imports missing ' + specifier);
    }
  }
});

test('the original VAZ glTF references existing local assets', () => {
  const gltfPath = path.join(root, 'model', 'vaz2107.gltf');
  assert.ok(fs.existsSync(gltfPath), 'model/vaz2107.gltf must exist');
  const gltf = JSON.parse(fs.readFileSync(gltfPath, 'utf8'));
  const uris = [
    ...(gltf.buffers || []).map((item) => item.uri),
    ...(gltf.images || []).map((item) => item.uri)
  ].filter(Boolean);
  assert.ok(uris.length > 0, 'GLTF must reference its binary and textures');
  for (const uri of uris) {
    assert.ok(!/^[a-z]+:/i.test(uri), 'model assets should be bundled locally: ' + uri);
    assert.ok(fs.existsSync(path.resolve(path.dirname(gltfPath), decodeURIComponent(uri))),
      'missing GLTF asset: ' + uri);
  }
});

test('the free-roam loop uses a bounded fixed 120 Hz simulation', () => {
  const main = fs.readFileSync(path.join(root, 'src/main.js'), 'utf8');
  assert.match(main, /const FIXED_STEP = 1 \/ 120/);
  assert.match(main, /MAX_STEPS_PER_FRAME/);
  assert.match(main, /physics\.update\(FIXED_STEP\)/);
  assert.match(main, /driver\.update\(FIXED_STEP\)/);
});

test('the browser entry point loads the game and declares its module imports', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.match(html, /type="importmap"/);
  assert.match(html, /"three"/);
  assert.match(html, /src="\.\/src\/main\.js"/);
  assert.match(html, /id="webgl-canvas"/);
  const nextHtml = fs.readFileSync(path.join(root, 'next.html'), 'utf8');
  assert.match(nextHtml, /babylonjs\.com\/babylon\.js/);
  assert.match(nextHtml, /src-next\/main\.js/);
});

test('high-end winter renderer profile is enabled without unbounded shadow settings', () => {
  const setup = fs.readFileSync(path.join(root, 'src/scene/setup.js'), 'utf8');
  const lighting = fs.readFileSync(path.join(root, 'src/scene/lighting.js'), 'utf8');
  assert.match(setup, /powerPreference:\s*'high-performance'/);
  assert.match(setup, /devicePixelRatio, 2\.5/);
  assert.match(setup, /devicePixelRatio, 2\.0/);
  assert.match(setup, /UnrealBloomPass/);
  assert.match(lighting, /mapSize\.set\(4096,\s*4096\)/);
});

test('winter environment and road shoulders are part of the world', () => {
  const environment = fs.readFileSync(path.join(root, 'src/scene/environment.js'), 'utf8');
  const track = fs.readFileSync(path.join(root, 'src/scene/track.js'), 'utf8');
  assert.match(environment, /const count=2100/);
  assert.match(environment, /for\(let k=0;k<5;k\+\+\)/);
  assert.match(environment, /snowy_forest_1k\.hdr/);
  assert.match(track, /Soft raised snow shoulders/);
  assert.match(track, /shoulderGeo\.computeVertexNormals\(\)/);
});

test('both snow shoulder strips use upward-facing triangle winding', () => {
  const track = fs.readFileSync(path.join(root, 'src/scene/track.js'), 'utf8');
  assert.match(track, /if\(sign<0\) shoulderIndices\.push/);
  assert.match(track, /else shoulderIndices\.push/);
  assert.match(track, /side:THREE\.DoubleSide/);
});

test('KLUMGE NEXT uses Babylon engine timing instead of a nonexistent Clock class', () => {
  const next = fs.readFileSync(path.join(root, 'src-next/main.js'), 'utf8');
  assert.doesNotMatch(next, /new B\.Clock\(/);
  assert.match(next, /engine\.getDeltaTime\(\)\s*\/\s*1000/);
});

test('KLUMGE NEXT starts with the M5 and does not load or offer the VAZ-2107', () => {
  const next = fs.readFileSync(path.join(root, 'src-next/main.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'next.html'), 'utf8');
  assert.doesNotMatch(next, /vaz2107|VAZ-2107|carRoot/);
  assert.match(next, /const activeCar=m5Root/);
  assert.match(next, /m5Root\.setEnabled\(true\)/);
  assert.doesNotMatch(html, /data-control="vehicle"/);
});

test('KLUMGE NEXT renders the neon night city instead of the winter field', () => {
  const next = fs.readFileSync(path.join(root, 'src-next/main.js'), 'utf8');
  const html = fs.readFileSync(path.join(root, 'next.html'), 'utf8');
  assert.match(next, /Neon coastal downtown/);
  assert.match(next, /rain soaked asphalt/);
  assert.match(next, /Palm trees: curved trunks/);
  assert.match(next, /neon boulevard/);
  assert.doesNotMatch(next, /Snow particle field|snowfield|fallingSnow/);
  assert.match(html, /НЕОНОВЫЙ ГОРОД/);
});

test('KLUMGE NEXT city uses detailed facade atlases, street props and wet-road rendering', () => {
  const next = fs.readFileSync(path.join(root, 'src-next/main.js'), 'utf8');
  assert.match(next, /facade atlases keep draw calls manageable/);
  assert.match(next, /new B\.DynamicTexture\("facade atlas/);
  assert.match(next, /window emissive atlas/);
  assert.match(next, /rooftop HVAC/);
  assert.match(next, /storefront glazing/);
  assert.match(next, /neon sign lettering/);
  assert.match(next, /side return facade/);
  assert.match(next, /traffic signal housing/);
  assert.match(next, /storm drain/);
  assert.match(next, /wet asphalt microtexture/);
  assert.match(next, /oil slick puddle/);
  assert.match(next, /DefaultRenderingPipeline/);
  assert.match(next, /freezeWorldMatrix\(\)/);
  assert.match(next, /skipPointerMovePicking=true/);
  assert.match(next, /GlowLayer/);
  assert.match(next, /new B\.ParticleSystem\("night rain"/);
  assert.match(next, /rain\.emitter\.copyFrom\(activeCar\.position\)/);
});

test('KLUMGE NEXT vehicle faces forward and chase camera stays behind it', () => {
  const next = fs.readFileSync(path.join(root, 'src-next/main.js'), 'utf8');
  assert.match(next, /new B\.ArcRotateCamera\("followCamera", Math\.PI\/2/);
  assert.match(next, /activeCar\.rotation\.set\(bodyPitch,yaw,bodyRoll\)/);
  assert.match(next, /camera\.alpha=B\.Scalar\.Lerp\(camera\.alpha,Math\.PI\/2\+yaw/);
  assert.match(next, /activeCar\.rotation\.set\(0,0,0\);camera\.alpha=Math\.PI\/2/);
});

test('KLUMGE NEXT M5 includes cabin and performance details', () => {
  const next = fs.readFileSync(path.join(root, 'src-next/main.js'), 'utf8');
  assert.match(next, /M5 sport seat/);
  assert.match(next, /M5 steering wheel/);
  assert.match(next, /M5 ventilated brake disc/);
  assert.match(next, /M5 forged alloy spoke/);
  assert.match(next, /M5 wheel arch trim/);
  assert.match(next, /M5 LED headlight beam/);
  assert.match(next, /new B\.ParticleSystem\("night rain"/);
  assert.match(next, /m5Root\.rotation\.y = 0/);
});

test('KLUMGE NEXT includes reactive local AI traffic', () => {
  const next = fs.readFileSync(path.join(root, 'src-next/main.js'), 'utf8');
  assert.match(next, /function updateTrafficAI\(dt\)/);
  assert.match(next, /trafficCars\.push\(makeTrafficCar\(i\)\)/);
  assert.match(next, /updateTrafficAI\(dt\)/);
  assert.match(next, /playerAhead/);
  assert.match(next, /npc\.speed/);
});


test('KLUMGE NEXT animates sports-sedan wheels and responds to traffic impacts', () => {
  const next = fs.readFileSync(path.join(root, 'src-next/main.js'), 'utf8');
  assert.match(next, /const m5RollingParts=\[\]/);
  assert.match(next, /for\(const part of m5RollingParts\)part\.rotation\.x\+=wheelSpin/);
  assert.match(next, /collisionCooldown/);
  assert.match(next, /activeCar\.position\.x\+=Math\.sign\(dx\|\|1\)\*\.38/);
  assert.match(next, /rearLamp\.emissiveColor\.set/);
  assert.match(next, /trafficTail\.emissiveColor\.set/);
});
