// Engine patch 99-lasting-damage: what moves do to an arena's floor stays there until the battle ends.
// In the engine the floor mended by itself:
// - the marks all arenas share (battle.decals: scorch marks, cracks, craters, scrapes) lost a fortieth of their strength every half second,
//   so a crater was half gone after 14 seconds. Now only what dries, melts or shines goes: water, frost, poison, light;
// - many arenas also stamp marks of their own, and wiped them off again: all but the last twenty, or after nine seconds in the crystal cave,
//   or under new snow. They no longer do: edits.js.
// And where the ground breaks only for show (the spikes of Precipice Blades, a heavy blow in an arena that stamps no marks), a mark is left.
// Every new mark, and every half second of fading for a minute after one that goes, had the picture of all marks painted anew, 5 MB in a
// large arena. Now only the box goes that the change lies in: decals.dirty is that box, or true for all of the floor.

/** Soot, soil and stone, by a mark's colour: warm, and darker than light is. */
const pbMarkLasts = ([r, g, b]) => r >= g && r >= b && r < 180;

/** So many times the marks that do not last are faded (every half second) until nothing is left of them. */
const PB_MARK_FADES = 120;

function pbBlendMark(data, at, colour, alpha) {
  const had = data[at + 3] / 255,
    has = alpha + had * (1 - alpha);
  for (let n = 0; n < 3; n++) data[at + n] = (colour[n] * alpha + data[at + n] * had * (1 - alpha)) / has;
  data[at + 3] = has * 255;
}

/** A box of the floor, {left, top, right, bottom} in px, grown by another: a new one if there was none, true (all of the floor) stays. */
function pbGrowBox(box, left, top, right, bottom) {
  if (box === true) return true;
  if (!box) return { left, top, right, bottom };
  if (left < box.left) box.left = left;
  if (top < box.top) box.top = top;
  if (right > box.right) box.right = right;
  if (bottom > box.bottom) box.bottom = bottom;
  return box;
}

/** Paints the marks that have changed (decals.flush). */
function pbPaintMarks({ g, img, dirty }) {
  if (dirty === true) g.putImageData(img, 0, 0);
  else g.putImageData(img, 0, 0, dirty.left, dirty.top, dirty.right - dirty.left, dirty.bottom - dirty.top);
}

/** A pixel of a mark: in what is seen (decals.img), and, if it lasts, in what the rest fades back to (decals.pbKept); decals.pbFading is
 *  the box of those that go. */
function pbLayMark(decals, at, colour, alpha, lasts) {
  const x = (at / 4) % decals.W,
    y = (at / 4 - x) / decals.W,
    { data } = decals.img,
    kept = (decals.pbKept ||= decals.g.createImageData(decals.W, decals.H)).data;
  if (!data[at + 3]) kept[at + 3] = 0; // (wiped off since: the floor there is another one now)
  pbBlendMark(data, at, colour, alpha);
  decals.dirty = pbGrowBox(decals.dirty, x, y, x + 1, y + 1);
  if (lasts) return pbBlendMark(kept, at, colour, alpha);
  decals.pbFades = PB_MARK_FADES;
  decals.pbFading = pbGrowBox(decals.pbFading, x, y, x + 1, y + 1);
}

/** Fades what does not last: `keeps` is what is left of it. */
function pbFadeMarks(decals, keeps) {
  if (!(decals.pbFades > 0)) return;
  decals.pbFades--;
  const { left, top, right, bottom } = decals.pbFading,
    { data } = decals.img,
    kept = decals.pbKept.data,
    seen = new Uint32Array(data.buffer),
    stays = new Uint32Array(kept.buffer);
  for (let y = top; y < bottom; y++)
    for (let i = y * decals.W + left; i < y * decals.W + right; i++) {
      if (seen[i] === stays[i]) continue;
      const at = 4 * i;
      if (!data[at + 3]) continue;
      // (cut off, not rounded: it always gets a little nearer)
      if (kept[at + 3]) for (let n = at; n < at + 4; n++) data[n] = kept[n] + Math.trunc((data[n] - kept[n]) * keeps);
      else data[at + 3] = Math.trunc(data[at + 3] * keeps);
    }
  decals.dirty = pbGrowBox(decals.dirty, left, top, right, bottom);
  if (!decals.pbFades) decals.pbFading = null;
}

/** The crystal cave keeps a picture of each of its marks and draws them all in every frame: the older ones go onto one together. */
function pbLayTogether(marks) {
  if (marks.length < 24) return marks;
  const old = marks.slice(0, 16),
    [x, y] = [Math.min(...old.map((mark) => mark.x)), Math.min(...old.map((mark) => mark.y))],
    cv = Object.assign(document.createElement('canvas'), {
      width: Math.max(...old.map((mark) => mark.x + mark.cv.width)) - x,
      height: Math.max(...old.map((mark) => mark.y + mark.cv.height)) - y,
    }),
    ctx = cv.getContext('2d');
  for (const mark of old) ctx.drawImage(mark.cv, mark.x - x, mark.y - y);
  return [{ cv, x, y, f: old[0].f }, ...marks.slice(16)];
}

/** What has come to rest on the floor becomes part of it: a picture's pixels (packed), turned by `turn` about its middle (x, y). */
function pbLeaveOnFloor(b, inks, wide, high, x, y, turn) {
  const far = Math.ceil(Math.hypot(wide, high) / 2),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (let dy = -far; dy <= far; dy++)
    for (let dx = -far; dx <= far; dx++) {
      const u = Math.floor(dx * cos + dy * sin + wide / 2),
        v = Math.floor(dy * cos - dx * sin + high / 2),
        ink = u >= 0 && v >= 0 && u < wide && v < high ? inks[v * wide + u] : 0;
      if (ink) b.decals.px(x + dx, y + dy, [ink & 255, (ink >> 8) & 255, (ink >> 16) & 255], 1, true);
    }
}

/** Broken ground, no more than a drawing: its cracks come of chances of its own (the battle's would play it out otherwise), and no fire of
 *  it reaches the floor (patch 57 watches decals.scorch). */
function pbBreakGround(b, x, y, radius, kind = 'crater') {
  const { decals } = b,
    { rng } = decals;
  decals.rng = ke((x * 31 + y * 977) >>> 0);
  NE0.prototype[kind].call(decals, Math.round(x), Math.round(y), radius);
  decals.rng = rng;
}

/** What moves of these types leave where they strike; the others leave no more than their own marks. */
const PB_BLOW_MARKS = { fire: 'scorch', electric: 'scorch' };
for (const type of ['normal', 'fighting', 'ground', 'rock', 'steel', 'dragon']) PB_BLOW_MARKS[type] = 'crater';
/** px of the floor a pixel of a mark counts for (one in nine is looked at), and so many of them are a mark. */
const PB_MARKED = { every: 3, reach: 9, least: 8 };

/** Every tick: a heavy blow has struck (battle.impact). Arenas with marks of their own stamp one there; in the others it is left here,
 *  if the floor is whole there yet. */
function pbMarkImpact(b) {
  const { impact, decals, actor } = b;
  if (!impact || impact === b.pbImpactMarked || b.island) return;
  b.pbImpactMarked = impact;
  b.pbStampsItself ??= Object.values(b).some((part) => typeof part?.scar === 'function') || !!b.cerulean;
  const move = actor?.lastMove,
    kind = PB_BLOW_MARKS[move?.type],
    near = (f) => Math.hypot(f.x - impact.x, (f.y - impact.y) * 0.6),
    [struck] = b.fighters.filter((f) => f && !f.hidden && near(f) < 50).sort((f, g) => near(f) - near(g));
  if (b.pbStampsItself || !kind || !struck || struck.z > 12 || !pbFloorAt(b, struck.x, struck.y)) return;
  const { every, reach, least } = PB_MARKED,
    [x, y] = [Math.round(struck.x), Math.round(struck.y + 2)];
  let marked = 0;
  for (let dy = -reach; dy <= reach; dy += every)
    for (let dx = -reach; dx <= reach; dx += every) if (decals.pbKept?.data[((y + dy) * decals.W + x + dx) * 4 + 3] > 60) marked++;
  if (marked < least) pbBreakGround(b, x, y, Math.min(11, 6 + (move.power || 40) / 25), kind);
}
