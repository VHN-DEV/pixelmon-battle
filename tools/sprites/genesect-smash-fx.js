// Cuts the effects of the Smash-style sheet "Genesect" of XxAlexsmashxX (deviantart.com/xxalexsmashxx; kept in docs/smash) into an atlas
// for Genesect's own looks of moves (engine patch 126-genesect-moves). Its poses: genesect-smash.js.
//   plain, douse, shock, burn, chill   the beam of its cannon, green on the sheet, in the colours Techno Blast has in the film "Genesect
//            and the Legend Awakened": without a Drive magenta round a dark core, and with each Drive; muzzle: where it leaves the cannon;
//            body: a length of it, four frames that run on; head: its end
//   shot     the ball of its cannon (Energy Ball): small and big, as it gathers, and with wisps trailing behind, as it flies (the sheet has these
//            again, turned to go up); splash: what it leaves where it bites, on a flat side
//   magnet   Magnet Bomb: bomb; ring: its field closes on it in rays; pulse: and leaves it again in rings. Blue, as Magnezone's in the anime
//   drive    the four Drives, by the same names as the beams, for the scene of the change (src/offline/js/scenes-short.js)
// Not cut: the meters with the Drives' names, the portraits, and the Final Smash, which is the same beam.
//
//   public/assets/fx/genesect-smash.png and public/assets/fx/genesect-smash.json
//
// Run from the repository root: node tools/sprites/genesect-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const sheet = smashSheet('genesect_sprite_sheet_credits_desc_by_xxalexsmashxx_dllco57.png');
const colourAt = (x, y) => sheet.data.subarray((y * sheet.width + x) * 4, (y * sheet.width + x) * 4 + 3).join();
const BACKGROUND = colourAt(0, 0);

/** The colours of its beam on the sheet, from the edge to the core. */
const GREENS = ['0,82,45', '13,156,32', '71,220,60', '137,255,112', '231,255,199', '255,255,255'];
/** The beam in other colours, from the edge to the core; the muzzle's, where they are not the same. */
const BEAMS = {
  plain: { body: ['84,22,140', '190,40,214', '236,84,246', '255,196,255', '98,20,78', '226,96,220'], muzzle: ['84,22,140', '190,40,214', '236,84,246', '250,150,255', '255,222,255', '255,255,255'] },
  douse: { body: ['18,96,160', '24,160,214', '62,208,238', '140,236,250', '212,251,255', '255,255,255'] },
  shock: { body: ['184,122,0', '236,184,10', '250,220,40', '255,242,104', '255,253,200', '255,255,255'] },
  burn: { body: ['176,36,4', '236,84,12', '250,134,24', '255,190,52', '255,236,140', '255,255,240'] },
  chill: { body: ['118,108,196', '168,160,230', '198,196,246', '224,226,255', '243,246,255', '255,255,255'] },
}; // prettier-ignore
/** The field of its magnets: grey on the sheet. */
const FIELD = { '149,157,169': [72, 150, 246], '195,198,199': [190, 230, 255] };

/** The Chill Drive is white: the sheet has none like it, so it is the violet one's drawing. */
const ICY = { '22,0,82': [58, 62, 108], '52,13,156': [106, 116, 178], '120,60,220': [170, 182, 228], '216,160,242': [224, 232, 255], '251,204,247': [255, 255, 255] }; // prettier-ignore

/** The colour of a pixel of the sheet, as `colours` has it: only what they name. */
const inkOf = (colours) => (x, y) => colours[colourAt(x, y)];
/** Everything drawn there, in the sheet's own colours but for those `colours` names. */
const all = (colours = {}) => (x, y) => { const c = colourAt(x, y); return c === BACKGROUND ? null : colours[c] || c.split(',').map(Number); }; // prettier-ignore
const greens = Object.fromEntries(GREENS.map((c) => [c, c.split(',').map(Number)]));

/** The beam's pieces, held on its axis: the muzzle where the cannon's mouth is, a length of it (it repeats every 20 px; the pieces overlap
 *  by one: pbFxBeam) at four moments, its end at its tip. */
const AXIS = 1685;
const beamCuts = Object.entries(BEAMS).flatMap(([name, { body, muzzle = body }]) => {
  const inks = (colours) => inkOf(Object.fromEntries(GREENS.map((c, i) => [c, colours[i].split(',').map(Number)]))); // prettier-ignore
  return [
    [`${name}.muzzle`, inks(muzzle), [[[400, 1651, 40, 68], [404, AXIS]]]],
    [`${name}.body`, inks(body), [0, 5, 10, 15].map((run) => [[480 - run, 1651, 21, 68], [480 - run, AXIS]])],
    [`${name}.head`, inks(body), [[[746, 1651, 14, 68], [758, AXIS]]]],
  ]; // prettier-ignore
});

/** A ball of 28 px that goes to the right, held at its middle: what trails behind it comes in the box before it. */
const flying = (box) => [box, ([x, y, w, h]) => [x + w - 14, y + h / 2]];
/** A field of the magnet's, held on the ball in its middle: at `x`, `half` wide to each side. */
const fieldAt = (x, half) => [[Math.ceil(x - half), 2218, Math.floor(half * 2), 108], [x, 2271]]; // prettier-ignore

const CUTS = [
  ...beamCuts,
  ['shot.small', inkOf(greens), [[979, 1580, 22, 20], [1019, 1580, 22, 20], [1061, 1580, 20, 20], [1100, 1580, 21, 20], [1139, 1580, 22, 20]].map((box) => [box, middle])],
  ['shot.big', inkOf(greens), [[1187, 1570, 36, 36], [1245, 1570, 39, 36], [1303, 1570, 41, 36], [1360, 1570, 44, 36], [1420, 1570, 44, 36], [1488, 1570, 36, 36]].map((box) => [box, ([x, y, w, h]) => [x + w - 17, y + h / 2]])],
  ['shot.flies', inkOf(greens), [[460, 812, 37, 34], [499, 812, 38, 34], [539, 812, 38, 34], [579, 812, 38, 34], [619, 812, 38, 34], [660, 812, 37, 34]].map(flying)],
  ['shot.splash', inkOf(greens), [[697, 1028, 26, 28], [733, 1028, 54, 28], [795, 1028, 78, 28], [880, 1028, 50, 28], [939, 1028, 26, 28]].map((box) => [box, onGround])],
  ['magnet.bomb', all(FIELD), [[[762, 2263, 15, 15], middle]]],
  ['magnet.ring', all(FIELD), [fieldAt(104, 52), fieldAt(208.5, 52.5), fieldAt(313.5, 52.5), fieldAt(418.5, 52.5), fieldAt(523.5, 52.5), fieldAt(628.5, 52), fieldAt(708.5, 14), fieldAt(742.5, 11)]],
  ['magnet.pulse', all(FIELD), [856.5, 961.5, 1066.5, 1171.5, 1276.5, 1381.5].map((x) => fieldAt(x, 52.5))],
  ...Object.entries({ douse: 559, shock: 751, burn: 655, chill: 847 }).map(([name, x]) => [`drive.${name}`, all(name === 'chill' && ICY), [[[x, 2432, 41, 46], middle]]]),
]; // prettier-ignore

writeAtlas(
  'genesect-smash',
  CUTS.flatMap(([name, ink, pieces]) => {
    const [effect, part] = name.split('.');
    return pieces.map((piece) => ({ effect, part, ...cutPiece(piece, ink) }));
  }),
);
