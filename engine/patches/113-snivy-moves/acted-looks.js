// Engine patch 113-snivy-moves: Snivy's other moves are the engine's own playing, acted out in the poses of the Smash sheet (pbPkActing,
// patch 56, says how the table is read), some with an effect of the sheet's added.

/** @type {Object<number, PbPkPart>} */
const PB_SV_CROUCHES = { 0: ['Ducks', 0, 1, 5] }, PB_SV_FOLDS = { 0: ['CrossesArms', 0, 4, 4] }; // prettier-ignore

const PB_SV_ACTS = {
  'Aerial Ace': [PB_SV_CROUCHES, { 0: ['LeafCut', 0, 2, 3], 8: ['LeafCut', 3, 5, 5] }],
  'Iron Tail': [PB_SV_CROUCHES, { 0: ['Sprints', 0, 7, 2, true], 12: ['SteelTail', 0, 1, 7], 26: ['SteelTail', 2, 3, 5], 36: ['SteelTail', 4, 6, 6] }],
  Slam: [{ 0: ['Springs', 0, 2, 7] }, { 0: ['TailAxe', 0, 2, 7], 22: ['TailAxe', 3, 3], 32: ['TailAxe', 4, 5, 8], 48: ['Smirks', 0, 3, 5] }],
  Tackle: { Charge: PB_SV_CROUCHES, Attack: { 0: ['HeadButts', 0, 2, 3], 9: ['HeadButts', 3, 3] }, Hurt: { 0: ['HeadButts', 4, 5, 8] } },
  // what it calls up
  'Giga Drain': [{ 0: ['CrossesArms', 0, 4, 4], 21: ['HoldsOut', 0, 0], 26: ['HoldsOut', 1, 5, 9], 78: ['CrossesArms', 1, 4, 6, true] }],
  'Grass Knot': [{ 0: ['PlantsHands', 0, 0] }, { 0: ['PlantsHands', 0, 0] }, { 0: ['PlantsHands', 1, 2, 4], 8: ['PlantsHands', 2, 2], 56: ['PlantsHands', 3, 3] }],
  'Solar Beam': [{ 0: ['CallsUp', 0, 3, 7], 28: ['CallsUp', 4, 7, 6, true] }, { 0: ['CrossesArms', 7, 7], 62: ['CrossesArms', 8, 9, 8] }],
  Synthesis: [{ 0: ['CallsUp', 0, 3, 5] }, { 0: ['CallsUp', 4, 7, 7, true] }, { 0: ['CallsUp', 7, 9, 9] }],
  // no blow
  'Calm Mind': [{ 0: ['CrossesArms', 0, 4, 5], 25: ['CrossesArms', 1, 4, 10, true] }],
  Coil: [{ 0: ['Pirouettes', 0, 3, 3, true] }, { 0: ['TwirlsUp', 0, 4, 3], 15: ['Pirouettes', 0, 3, 3, true], 63: ['GuardCoil', 0, 1, 9] }],
  Glare: [{ 0: ['Smirks', 0, 5, 4], 24: ['CrossesArms', 6, 7, 5], 78: ['CrossesArms', 8, 9, 10] }],
  'Swords Dance': [{ 0: ['CrossesArms', 0, 4, 3] }, { 0: ['Pirouettes', 0, 3, 3, true] }, { 0: ['CrossesArms', 1, 4, 5, true], 36: ['Smirks', 0, 5, 5] }],
}; // prettier-ignore

/** The sheet's thorny roots break out of the ground before the target's feet, one after the other. */
function pbSvRoots(b, user, target) {
  const EACH = 4, LATER = 3, SPOTS = [[-0.7, 3], [0.75, 4], [0.05, 7]]; // prettier-ignore
  pbSvVisual(b, {
    layer: 'depth',
    y: () => target.y + 8,
    life: 7 * EACH + SPOTS.length * LATER,
    draw: (ctx, t, age, { root: { sprouts } }) => {
      if (!pbLmCanHit(target)) return;
      const k = pbSvCovers(user, target, 60, 0.9);
      SPOTS.forEach(([aside, down], n) => {
        const u = (age - n * LATER) / (7 * EACH);
        if (u >= 0 && u < 1) pbFxPieceAt(ctx, pbFxOnce(sprouts, u), { x: target.x + aside * target.radius * 1.2, y: target.y + down }, k, { flip: aside > 0 });
      });
    },
  });
}

/** The effects added to a move, by the tick of its playing they come at: (b, user, target) => void. */
const PB_SV_ADDS = { 'Grass Knot': { 26: pbSvRoots } };

for (const name in PB_SV_ACTS) PB_SV_LOOKS[name] = pbZrActing(PB_SV_ACTS[name], PB_SV_ADDS[name], '');
