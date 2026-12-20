# design-portfolio

Vaidant Tyagi's design portfolio: work for ACM-VIT (ACM Connect, Code2Create, z0d1ak CTF, OCS 2027-28, DSP 2026, LOGS).

The current version is the film portfolio at the root. Open `index.html` through a local server (for example `python3 -m http.server`), since it loads ES modules.

## Layout

- `index.html`, `film.js`, `shaders.js`, `i/`, `vendor/`: the film portfolio. Scrolling moves one camera through every project.
- `tools/build.py` and `tools/template.html`: build `index.html` from the project copy in `tools/data/`. Run `python3 tools/build.py`.
- `versions/`: earlier directions, each a complete page.
  - `1-first`: the first portfolio, rebuilt with all the Figma files
  - `2-canvas`: every project on one large canvas
  - `3-gallery`: projects hung like prints with wall text
  - `4-3d`: one 3D scene per project

The commit history follows the order the versions were made. Earlier film stages were rebuilt from saved copies of their source files.

three.js is vendored under its MIT license (`vendor/three-LICENSE.txt`).
