module.exports = {
  'dolledit.js': [
    [
      "import * as dollModule from '/doll.js';",
      `// The trainer doll editor and doll pictures for the page. openDollEditor() runs the editor in the page's #dollEd dialog: a tab
// per part (face, eyes, mouth, hair, outfit, pose, hat, extras) with picture buttons for its options and rows of colour
// swatches, a big preview, a walking preview, a random button, and Save, Remove and Cancel. dollUrl() and dollFaceOn() turn a
// doll into an image for the rest of the page. app.js imports this module; the dolls themselves are painted by doll.js.
// Some doll.js exports (POSES, paintDollStrip, HEAD_BOX, supOf) are read through the namespace and may be missing.

`,
    ],
    [
      'const byId = (id) =>',
      `// Short DOM helpers: an element by id, and a new element with an optional class and text.
`,
    ],
    [
      'function dollCanvas(doll, background',
      `/** The doll painted on a DOLL_SIZE square canvas (a new one unless given), on a background colour if given. */
`,
    ],
    [
      'function headCanvas(doll, background) {',
      `/** Only the doll's head: the square HEAD_BOX ([x, y, size]) cut from the doll picture. */
`,
    ],
    [
      'const urlCache = new Map();',
      `// Data URLs of dolls already drawn, by the cleaned doll's JSON; cleared when it grows past 200.
`,
    ],
    [
      'function dollUrl(doll) {',
      `/** An image URL for the doll: a supporter's menu picture for supporter dolls, else a cached data URL of its picture. */
`,
    ],
    [
      'function dollFaceOn(image, doll) {',
      `/** Shows the doll in an img element (when there is a doll); failures are ignored. */
`,
    ],
    [
      'const TABS = [',
      `// The editor's tabs: id, name (its label), key (the doll field its options set), list (the options), head (option pictures
// show the head only) and colors: [field, label, swatches (PALETTE if not given), whether "none" is allowed]. The pose tab is
// there only when doll.js has POSES; extras are handled apart (several at once, each with its colour).
`,
    ],
    [
      'let closeCurrent = null;',
      `// Closes the open editor; null when none is open.
`,
    ],
    [
      'function openDollEditor({',
      `/**
 * Opens the doll editor on a copy of doll (cleaned; the default doll when there is none), switched on. Save calls
 * onSave(cleaned doll), Remove (shown only when a doll was given) calls onSave(null); Cancel and Escape just close.
 * toast(text) shows a message (alert by default).
 */
`,
    ],
    [
      '  const animateWalk = (time) => {',
      `  // The walking preview: the strip's front, side, back and mirrored side views (frames 6, 0, 9 and 3) in turn every 1.6 s, each
  // stepping stand, walk, stand, walk every 200 ms.
`,
    ],
    [
      '  function render() {',
      `  /** Redraws the editor: the big preview, the walking strip, the tabs, the options of the active tab and its colour rows. */
`,
    ],
    [
      '      const colored = draft.extras.find',
      `      // Extras: an option adds or picks an extra (up to MAX_EXTRAS); the picked one (colorExtra) gets a colour row.
`,
    ],
    [
      '  function optionButton(',
      `  /** A picture button for one option: preview is the doll with that option, shown whole or head only. */
`,
    ],
    [
      '  function colorRow(',
      `  /** A row of colour swatches under label: an optional "none", each swatch, then any colour from a colour input. */
`,
    ],
    [
      "  byId('dollRandom').onclick = () => {",
      `  // A random doll: any pose, face, eyes, mouth and top, any hair but the last option, no hat half the time, up to 2 extras,
  // and a second hair colour (15%) or eye colour (8%) now and then.
`,
    ],
    [
      'const closeDollEditor = () =>',
      `/** Closes the doll editor if it is open. */
`,
    ],
  ],
};
