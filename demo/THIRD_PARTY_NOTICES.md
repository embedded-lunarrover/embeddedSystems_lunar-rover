# Third-party notices

## folio-2025 by Bruno Simon (MIT)

Source: https://github.com/brunosimon/folio-2025 (revision 70764a9)

The engine structure and several modules are adapted from folio-2025. Each adapted file says so in its
header comment and describes what changed:

- unchanged apart from the header: `src/Events.js`, `src/Viewport.js`, `src/Inputs/Keyboard.js`
- adapted: `src/Game.js`, `src/Ticker.js`, `src/Rendering.js`, `src/ResourcesLoader.js`, `src/View.js`,
  `src/Lighting.js`, `src/SurfaceMaterial.js`, `src/Tracks.js`, `src/Terrain.js`, `src/Rover.js`,
  `src/utilities/maths.js`, `src/Inputs/Inputs.js`, `src/Inputs/Gamepad.js`, `src/Inputs/Pointer.js`,
  `src/Physics/Physics.js`, `src/Physics/PhysicsVehicle.js`, `src/Player.js`, `src/Respawns.js`,
  `src/Reveal.js`, `src/Intro.js`, `src/Grid.js`, `src/Overlay.js`, `src/Materials/MeshGridMaterial.js`

No assets (models, textures, sounds, fonts) or portfolio content of folio-2025 are included. The intro
label and the overlay pattern, which are textures in folio-2025, are drawn procedurally here.

```
MIT License

Copyright (c) 2025 Bruno Simon

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## "Moon - Petavius crater" by Sebastian Sosnowski (CC BY 4.0)

Source: https://sketchfab.com/3d-models/moon-petavius-crater-ce9c009b517b421eab8c8429b536382f
Licence: Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/

`static/terrain/petavius.glb` is derived from this model by `scripts/prepare-assets.js`. That script
removes the skirt mesh around the terrain and the occlusion and metal/roughness maps, and recompresses
the remaining textures to WebP. In the scene, procedural detail (small craters, undulation) and wheel
tracks are added on top of it.

## Blue Marble 2002, NASA Earth Observatory (public domain)

Source: https://commons.wikimedia.org/wiki/File:Blue_Marble_2002.png. NASA imagery is not subject to
copyright in the United States.

`static/earth/blue-marble.webp` is this image scaled to 2048 × 1024 by `scripts/prepare-assets.js`.

## "NASA Curiosity (Clean)" by Thomas Flynn (CC BY 4.0)

Source: https://sketchfab.com/3d-models/nasa-curiosity-clean-0696a383f3e841d2b5c7636ee8a58aba
Licence: Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/

`static/rover/curiosity.glb` is derived from this model by `scripts/prepare-assets.js`: the last frame of
the model's deployment animation (mast raised, wheels down) is baked into the node transforms and the
animation removed, unused data pruned, duplicates merged and textures recompressed to WebP. In the scene,
the suspension parts and wheels are turned at run time, and a small status lamp is added on the deck.

## "Lunar Ship LK LANDER" by leopro (CC BY 4.0)

Source: https://sketchfab.com/3d-models/lunar-ship-lk-lander-e8de5a44582d41e99fb1ebeed6664e4d
Licence: Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/

`static/lander/lk-lander.glb` is derived from this model by `scripts/prepare-assets.js`: unused data pruned,
duplicates merged, textures resized to at most 1024 px and recompressed to WebP. In the scene it is scaled
to 5.2 m.

## npm dependencies

Bundled into the page:

- three.js 0.187, MIT, https://threejs.org
- Rapier (`@dimforge/rapier3d-compat` 0.19.3, the version folio-2025 uses), Apache License 2.0,
  https://rapier.rs. The npm package declares the licence but ships no licence file; the text is at
  https://www.apache.org/licenses/LICENSE-2.0.
- GSAP 3.15.1, GreenSock "Standard 'No Charge' License", https://gsap.com/standard-license.

Build-time only: Vite (MIT), glTF Transform (MIT), sharp (Apache-2.0).
