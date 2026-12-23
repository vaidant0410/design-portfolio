# Rebuilding vendor/

The site's own code is plain ES modules with no build step. Only the libraries in `site/vendor/` are bundled, once, from npm.

1. `cd site/tools/vendor && npm install --before=2026-12-01`
2. Bundle each entry: `npx esbuild entries/<name>.js --bundle --format=esm --minify --define:process.env.NODE_ENV='"production"' --outfile=../../vendor/<name>.js` for react, gsap, lenis, anime, lottie and rive.
3. Copy `node_modules/@tailwindcss/browser/dist/index.global.js` as `tailwind.js`, `node_modules/three/build/three.module.min.js` as it is, and `node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js`.

The 3D scenes use plain three.js (r170) through `site/lib/stage.js`; `site/index.html` maps the name `three` to the vendored file.

The current `vendor/react.js` was bundled when the site still used React Three Fiber. Its three.js imports and Fiber exports were cut out by hand, so some unused Fiber code is still in the file. Rebuilding it with the steps above removes that code.
