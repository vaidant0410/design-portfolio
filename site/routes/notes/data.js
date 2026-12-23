// Content for Notes (#notes). Plain data, no DOM.
// A "use" target is a route hash without '#' ('home', 'work-zod', 'notes'...), or 'film/' for the film page.

// Labels for places a link can point to.
export const PLACE = {
  home: 'Home screen', work: 'Work', about: 'About', contact: 'Contact', notes: 'Notes', 'film/': 'The film',
  'work-screen': 'Work, Instagram', 'work-c2c': 'Work, Code2Create', 'work-zod': 'Work, z0d1ak', 'work-ocs': 'Work, OCS',
  'work-ocsd': 'Work, OCS Design', 'work-acm': 'Work, ACM Connect', 'work-dsp': 'Work, DSP', 'work-logs': 'Work, LOGS',
};

// Motion and UX principles, each with where it happens.
export const PRINCIPLES = [
  { n: 'Origin-aware', t: 'Every page grows out of the thing you tapped, so you can tell where it came from.', go: 'work' },
  { n: 'Under 300ms', t: 'Buttons, filters and icon swaps finish inside 300ms. Only whole pages take a little longer.', go: 'notes:rules' },
  { n: 'Interruptible', t: 'You can tap away while a page is still opening. Nothing waits for an animation to finish.', go: 'home' },
  { n: 'Slow in, slow out', t: 'Pages ease in and ease out instead of moving at one flat speed.', go: 'work' },
  { n: 'Anticipation and follow-through', t: 'The ID card swings on its lanyard and settles after you let go.', go: 'about' },
  { n: 'Squash on press', t: 'Buttons, dock items and the filters shrink to 96% under your finger.', go: 'work' },
  { n: 'Exaggeration on success', t: 'Copying my email draws a tick where the copy icon was.', go: 'contact' },
  { n: 'Doherty threshold', t: 'Every tap answers well inside 100ms, even when the answer is only a press state.', go: 'contact' },
  { n: 'Von Restorff', t: 'Contact is the one place in gold, so it\u2019s the one your eye finds.', go: 'contact' },
  { n: 'Hick\u2019s law', t: 'Every page is one tap away in the dock, with nothing tucked into a menu.', go: 'home' },
  { n: 'Fitts\u2019s law', t: 'Every button and link is at least 44px each way, including these.', go: 'contact' },
  { n: 'Solid drawing', t: 'The ID card is a modelled 3D object you can turn, not a flat picture.', go: 'about' },
  { n: 'Peak-end', t: 'Each page ends on its strongest moment. This one ends on my name drawn in particles.', go: 'notes:name' },
];

// His ten UI rules.
export const RULES = [
  { id: 'nest', n: 'Nested corners', t: 'An inner corner\u2019s radius is the outer radius minus the padding between them, so the two curves stay parallel.' },
  { id: 'alpha', n: 'Borders in alpha', t: 'A border made of see-through white picks up whatever sits behind it. A solid grey border looks right on one background and wrong on the next.' },
  { id: 'ramp', n: 'Palettes in OKLCH', t: 'In OKLCH, equal steps in lightness look equal. Drag the hue and compare it with HSL, which glares around yellow and sinks around blue.' },
  { id: 'grad', n: 'Gradients in oklch', t: 'Blending in sRGB drags the middle of a gradient toward grey. Blending in OKLCH keeps it bright all the way across.' },
  { id: 'stroke', n: 'Icon stroke follows the text', t: 'Heavier text gets a heavier icon. Drag the weight: the top icon keeps up, the bottom one is stuck at 1.5.' },
  { id: 'rail', n: 'Faded rail edges', t: 'Rails fade out at both ends, which tells you there\u2019s more to scroll without a single extra control.' },
  { id: 'swap', n: 'Blur out the old icon', t: 'When an icon changes, the outgoing one blurs by 4px while it fades, so the swap reads as one motion.' },
  { id: 'depth', n: 'Depth from lighter surfaces', t: 'On a dark page, shadows have nowhere to fall. Each raised layer is a step lighter instead.' },
  { id: 'dvh', n: '100dvh, not 100vh', t: 'On a phone, 100vh is the height with the address bar hidden, so a 100vh screen tucks its bottom edge under the bar. 100dvh follows the bar as it comes and goes.' },
  { id: 'mul', n: 'Multiply on white', t: 'Images with a white background are set to multiply, so the white drops out and only the ink sits on the surface.' },
];

export const TOKENS = ['--bg', '--s1', '--s2', '--s3', '--fg', '--fg2', '--fg3', '--line', '--line2', '--pink', '--blue', '--figma', '--ok', '--gold'];
export const TOKEN_NOTE = { '--bg': 'Page', '--s1': 'Surface 1', '--s2': 'Surface 2', '--s3': 'Surface 3', '--fg': 'Text', '--fg2': 'Text 2', '--fg3': 'Text 3',
  '--line': 'Border', '--line2': 'Border, strong', '--pink': 'Riso pink', '--blue': 'Riso blue', '--figma': 'Selection blue', '--ok': 'Done', '--gold': 'Contact gold' };

// Warm page, cool accent: the pages painted with the rule. Values match notes.css.
export const SCHEMES = [
  { id: 'notes', n: 'Notes', d: 'Sand with a cobalt accent', bg: 'oklch(0.815 0.054 64)', fg: 'oklch(0.24 0.035 58)', acc: 'oklch(0.421 0.167 260.7)' },
];
