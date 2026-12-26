# KLUMGE NEXT — Babylon.js migration

## Goal
Move KLUMGE toward a higher-quality 3D open-world driving game while keeping it playable directly in a modern browser.

## Current migration milestone
- Separate browser entry point: `next.html`.
- Babylon.js engine loaded from the official CDN.
- Existing credited VAZ-2107 GLTF asset reused from `model/`.
- Winter ground, wide winding road, instanced spruce forest, snowfall, PBR materials, shadows and follow camera.
- Keyboard free-roam prototype: WASD / arrows; R resets the car.
- Original Three.js build remains at `index.html`.

## Important limitations
This is a rendering and migration prototype, not a finished vehicle simulator. The current controller moves the imported model kinematically. It does not yet simulate suspension travel, wheel-ground raycasts, tyre slip forces, drivetrain, differential, brake balance or collision response. Those systems must be implemented and tested before calling the vehicle physics realistic.

## Next engineering stages
1. Add automated browser smoke tests for model loading, WebGL context, input and runtime errors.
2. Implement a four-wheel vehicle model with suspension raycasts, spring/damper forces, tyre friction curves and chassis rigid-body dynamics.
3. Add road/terrain collision geometry and robust recovery.
4. Add wheel steering/rotation visuals and interior camera alignment.
5. Profile on desktop and mobile browsers; use WebGPU where supported and retain WebGL fallback.
6. Expand world streaming and asset loading only after stable vehicle physics.

## Run
Serve the repository root over HTTP and open `next.html`. The GLTF file references local binary and texture files, so do not open it using a `file://` URL.
