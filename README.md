# design-portfolio

Vaidant Tyagi's design portfolio: work for ACM-VIT (ACM Connect, Code2Create, z0d1ak CTF, OCS 2027-28, DSP 2026, LOGS).

The current version is in `site/`: the redo built with twenty web tools (Three.js, GSAP, Spline, Rive, Motion, React Three Fiber, Lenis, Lottie, WebGL, shaders, OGL, Theatre.js, React Bits, Aceternity UI, Magic UI, shadcn/ui, PixiJS, p5.js, Babylon.js and Anime.js) and gradients after getgradients.com. The film portfolio is at the root. Open `index.html` through a local server (for example `python3 -m http.server`), since it loads ES modules.

## How to run

It's a static site, so there's nothing to install or build.

1. Get the code: clone the repo with `git clone https://github.com/vaidant0410/design-portfolio`, or on GitHub click **Code**, then **Download ZIP**, and unzip it.
2. Open a terminal in the folder and start a local server. The page loads its scripts as ES modules, which browsers don't allow from a `file://` address, so double-clicking `index.html` won't work. Any of these works:
   - `python3 -m http.server 8000`
   - `npx serve`
   - the Live Server extension in VS Code
3. Open http://localhost:8000/site/ for the current version, http://localhost:8000 for the film version, or http://localhost:8000/home-screen/ for the home-screen version.
4. The older versions are at:
   - http://localhost:8000/versions/1-first/
   - http://localhost:8000/versions/2-canvas/
   - http://localhost:8000/versions/3-gallery/
   - http://localhost:8000/versions/4-3d/

To put it online for free, use GitHub Pages: in the repo go to **Settings**, then **Pages**, set the source to the `main` branch and the `/ (root)` folder, and save. After a minute it's live at https://vaidant0410.github.io/design-portfolio/.

## Layout

- `site/`: the current version. A home screen of moving particles and gradients leads into Work (all eight projects), the film (`site/film/`), About (the 3D ID card), Contact and Notes (the gradients, colour, type, the ten rules and a blueprint view of the page). To add a Spline scene or a Rive mark, put the file at `site/spline/scene.splinecode` or `site/rive/mark.riv` and list its path in `site/assets.json`. `site/tools/vendor/` says how the libraries were bundled.
- `index.html`, `film.js`, `shaders.js`, `i/`, `vendor/`: the film portfolio. Scrolling moves one camera through every project.
- `tools/build.py` and `tools/template.html`: build `index.html` from the project copy in `tools/data/`. Run `python3 tools/build.py`.
- `home-screen/`: the home-screen version. An interactive 3D field of every project leads into Work, About (the ID card), Contact, Notes (how the page is made) and References.
- `versions/`: earlier directions, each a complete page.
  - `1-first`: the first portfolio, rebuilt with all the Figma files
  - `2-canvas`: every project on one large canvas
  - `3-gallery`: projects hung like prints with wall text
  - `4-3d`: one 3D scene per project

The commit history follows the order the versions were made. Earlier film stages were rebuilt from saved copies of their source files.

three.js is vendored under its MIT license (`vendor/three-LICENSE.txt`).
