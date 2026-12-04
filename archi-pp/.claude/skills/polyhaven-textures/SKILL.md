---
name: polyhaven-textures
description: Find, preview and download CC0 PBR textures from Poly Haven and wire them into three.js materials. Use when the user wants textures/materials (wood, brick, concrete, ground, metal, fabric...) for the 3D scene.
---

# Poly Haven textures for three.js

All Poly Haven assets are CC0. Download them into the project (self-hosted), never hotlink the API at runtime.

The helper script is `.claude/skills/polyhaven-textures/scripts/polyhaven.mjs` (Node 18+, no deps). Below, `PH` stands for `node .claude/skills/polyhaven-textures/scripts/polyhaven.mjs`.

## Workflow

1. **Understand the need**: which object, what look, how big on screen, how many textures already exist (check `public/textures/`).
2. **Search**: `PH search <words> [--category=...] [--limit=15]`. `PH categories` lists categories (brick, wood, floor, rock, terrain, plaster-concrete, metal, fabric...). Results are sorted by relevance then popularity.
3. **Look before choosing**: `PH thumbs <id1> <id2> <id3>` downloads thumbnails to `.polyhaven/thumbs/`. Open them with the Read tool to compare visually, then pick 1 (or show the user 2–3 options with their `https://polyhaven.com/a/<id>` links if the choice is a matter of taste).
4. **Download**: `PH download <id> --res=1k` → `public/textures/<id>/` + `manifest.json`.
   - Default maps: `diffuse,nor_gl,arm,disp`. Use `PH maps <id>` to see what exists.
   - Resolution: `1k` by default (web-friendly), `2k` for hero objects seen up close. Avoid 4k+ unless asked: weight and GPU memory.
   - Skip `disp` if the geometry isn't subdivided (displacement needs vertices).
5. **Wire it** into the material (below), then check it in the browser if possible.
6. Add `.polyhaven/` to `.gitignore` (thumbnails are only a scratch cache).

## three.js material

```js
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const base = '/textures/<id>/';
const load = (file, srgb = false) => {
  const t = loader.load(base + file);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);                 // tune to object size
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; // ONLY for color/diffuse
  return t;
};

const arm = load('<id>_arm_1k.jpg');  // R=AO, G=Roughness, B=Metalness: same channels three.js reads
const material = new THREE.MeshStandardMaterial({
  map: load('<id>_diffuse_1k.jpg', true),
  normalMap: load('<id>_nor_gl_1k.jpg'), // nor_gl (OpenGL), not nor_dx
  aoMap: arm,
  roughnessMap: arm,
  metalnessMap: arm,
  // displacementMap: load('<id>_disp_1k.jpg'), displacementScale: 0.05,
});
```

Pitfalls:
- Only the diffuse map is sRGB; normal/ARM/displacement stay linear.
- Use `nor_gl`; `nor_dx` makes lighting look inverted.
- If reusing the same textures on several objects with different `repeat`, clone the textures.
- Keep the file names from `manifest.json` rather than guessing them.

## API notes

- Base: `https://api.polyhaven.com` — `/assets?t=textures&c=<cat>`, `/info/<id>`, `/files/<id>`, `/categories/textures`.
- The script sends a User-Agent naming the project (Poly Haven's API terms ask for one); override with `POLYHAVEN_UA`.
- Don't bulk-download the library: fetch only what the scene needs.
