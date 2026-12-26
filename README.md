# WINTER DRIVE

A browser-based 3D winter night driving prototype built with Three.js.

## Run locally
Open `index.html` in a modern browser with an internet connection. Three.js is loaded from jsDelivr.

## Controls
- W / Up Arrow: accelerate
- S / Down Arrow: brake
- A / Left Arrow and D / Right Arrow: steer
- C: switch camera (chase, cockpit-style, side)
- R: reset car
- Mobile: use the on-screen controls

## Publish with GitHub Pages
1. Open the repository Settings.
2. Select Pages in the sidebar.
3. Under Build and deployment, choose Deploy from a branch.
4. Select branch `main` and folder `/ (root)`, then Save.
5. Wait for GitHub Pages to publish the site.

This is an original prototype with simplified driving physics, not a full simulator.


## KLUMGE NEXT (Babylon.js migration)

A parallel browser build is being developed at `next.html` so the existing Three.js version remains available during the transition. It loads the credited VAZ-2107 GLTF asset from `model/` and introduces a Babylon.js winter-scene prototype.

The NEXT build is an early migration milestone: scene rendering, forest, snowfall, camera and basic free-roam controls are in place. Its driving controller is still a prototype and does **not** yet provide the final suspension, tyre, drivetrain or collision simulation.

Open `next.html` on the published GitHub Pages site to try the migration build after it has been merged and deployed.
