# design-portfolio

Vaidant Tyagi's design portfolio: work for ACM-VIT (ACM Connect, Code2Create, z0d1ak CTF, OCS 2027-28, DSP 2026, LOGS).

The site is in `site/`. Its 3D scenes use three.js. The site picks a quality level for each computer and drops to still versions of the scenes when the graphics are too slow. The interface uses React, Motion, Lenis, Lottie, Rive, Radix/shadcn and Tailwind. The `index.html` at the root only sends visitors to `site/`.

## How to run

It's a static site, so there's nothing to install or build.

1. Get the code: clone the repo with `git clone https://github.com/vaidant0410/design-portfolio`, or on GitHub click **Code**, then **Download ZIP**, and unzip it.
2. Open a terminal in the folder and start a local server. The page loads its scripts as ES modules, which browsers don't allow from a `file://` address, so double-clicking `index.html` won't work. Any of these works:
   - `python3 -m http.server 8000`
   - `npx serve`
   - the Live Server extension in VS Code
3. Open http://localhost:8000/site/.

To put it online for free, use GitHub Pages: in the repo go to **Settings**, then **Pages**, set the source to the `main` branch and the `/ (root)` folder, and save. After a minute it's live at https://vaidant0410.github.io/design-portfolio/.

## Layout

- `site/`: the portfolio. A 3D pop-up book opens onto the home page, which leads to Work (all eight projects), About and Contact. The name on the home page is made of paper chips (`site/routes/home/chips.js`), and every page has small pieces drifting through it (`site/lib/motes.js`). `Ctrl+K` jumps to any page or project. Press `G` on any page but the home page to see it as a blueprint on a cutting mat. To add a Rive mark, put the file at `site/rive/mark.riv` and list its path in `site/assets.json`. `site/tools/vendor/` says how the libraries were bundled. Add `?q=0` to `?q=3` before the `#` in the address to force a quality level.
- `index.html`: sends visitors to `site/`.

Earlier versions of the portfolio are in the commit history, up to commit `75b7626`.

three.js is vendored under its MIT license (`site/vendor/three-LICENSE.txt`).
