# Rebuilding vendor/

The site's own code is plain ES modules with no build step. Only the libraries in `site/vendor/` are bundled, once, from npm.

1. `cd site/tools/vendor && npm install --before=2026-12-01`
2. Bundle each entry: `npx esbuild entries/<name>.js --bundle --format=esm --minify --define:process.env.NODE_ENV='"production"' --external:three --outfile=../../vendor/<name>.js` for react, gsap, lenis, ogl, anime, pixi, lottie, theatre, rive and spline.
3. Copy as they are: `node_modules/three/build/three.module.min.js`, `node_modules/p5/lib/p5.esm.min.js` (as `p5.js`), `node_modules/babylonjs/babylon.js` and `node_modules/@tailwindcss/browser/dist/index.global.js` (as `tailwind.js`).

4. In `vendor/pixi.js`, replace PixiJS's AVIF support test (`Pc("data:image/avif;base64,...")`) with `!1`. The site never loads AVIF, and an embedded AVIF stops claude.ai from sharing the page publicly.
