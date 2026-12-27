// What is left of a beam that is over stays at its user's mouth (engine/patches/85-beam-tails).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/85-beam-tails/prelude.js'), 'utf8');
const { follow, FADES } = new Function(`${source}\nreturn { follow: pbBeamTailsFollow, FADES: PB_BEAM_FADES };`)();

/** A battle with one beam that has fired for a tick; next: a tick in which its user goes by so much, as the engine has it. */
function firing() {
  const owner = { x: 100, y: 50, z: 10 },
    beam = { owner, x0: 108, y0: 36, alive: true },
    b = { beams: [beam] };
  const next = (dx, dy, dz = 0) => {
    Object.assign(owner, { x: owner.x + dx, y: owner.y + dy, z: owner.z + dz });
    follow(b);
    b.beams = b.beams.filter(({ alive }) => alive);
    return [beam.x0, beam.y0];
  };
  next(0, 0);
  return { b, beam, next };
}

test('it goes along with its user once it is over, not before', () => {
  const { beam, next } = firing();
  assert.deepEqual(next(5, 0), [108, 36], 'while it fires its move sets where it starts');
  beam.alive = false;
  assert.deepEqual(next(-4, 2), [104, 38]);
  assert.deepEqual(next(0, 0, 3), [104, 35], 'up in the air');
});

test('a move that goes on setting the start itself is left alone', () => {
  const { beam, next } = firing();
  beam.alive = false;
  beam.x0 = 112;
  assert.deepEqual(next(4, 0), [112, 36]);
  assert.deepEqual(next(4, 0), [116, 36], 'until it does no more');
});

test('it is not followed for ever, nor across the arena', () => {
  const blinks = firing();
  blinks.beam.alive = false;
  assert.deepEqual(blinks.next(FADES.jump + 1, 0), [108, 36]);
  assert.deepEqual(blinks.next(1, 0), [108, 36], 'nor from where it blinked to');
  const fades = firing();
  fades.beam.alive = false;
  for (let i = 0; i <= FADES.ticks; i++) fades.next(1, 0);
  assert.deepEqual([fades.beam.x0, fades.b.pbBeamTails.size], [108 + FADES.ticks, 0]);
});
