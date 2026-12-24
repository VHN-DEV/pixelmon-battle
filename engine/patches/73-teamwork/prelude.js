// Engine patch 73-teamwork: in battles of two against two (Doubles, Tag team) the computer's Pokémon fight as a team.
//
// The engine already keeps partners apart and out of each other's line of fire. Here, by what the battle offers at the moment:
// - Whom they strike: both go for the foe that is nearly beaten or cannot defend itself, the one that is after a partner in danger, or the one
//   the player has chosen (pbTeamAim), and they look again as soon as one of these comes up (pbTeamNews).
// - Where they stand: on two sides of a foe they both strike, so that it cannot face both (pbSurrounds).
// - When they strike: as one begins, the other joins in (pbStrikesNow). A foe can leap from one, not from both.
// - What they strike with: one lays water, powder or the weather out for the other's Electric, Fire or Water moves (pbTeamTempts), and that
//   one uses it as soon as it is there (pbUsesChance).
// How much of this a Pokémon sees goes by the level of its seat, as with the answers to an attack (PB_WITS). Nothing here adds damage of its
// own. Whom the player steers or gives orders to keeps doing what the player says; only its steps between moves surround, too.

const PB_TEAM = {
  /** What it adds to the engine's worth of a foe (about 1 to 5): the partner strikes it, the player's Pokémon does, and so on. */
  aims: { mate: 0.5, lead: 1, hurt: 0.7, stuck: 0.9, saves: 1.2, falls: -3 },
  /** Part of the HP below which a foe is as good as beaten, and a partner in danger. */
  hurt: 0.4,
  danger: 0.35,
  /** With so little left the attack its partner has begun will fell it: the other one is worth more then. */
  falls: 0.12,
  /** They seek to stand this far apart round a foe, radians, and go round it this strongly beside their other steps. */
  apart: 2.4,
  rounds: 1.5,
  /** It joins its partner's attack if it would strike within so many ticks anyway. */
  joins: 60,
  /** How many times as much it likes a move that serves its partner: a weather, water on the floor, a cloud of powder. */
  serves: { sky: 1.8, water: 1.35, dust: 1.8 },
  /** A chance its partner has made it uses within so many ticks. */
  quick: 8,
  /** "TOGETHER!" shows at most once in so many ticks a side. */
  says: 420,
};

/** Whether the player leads this Pokémon: such a one chooses for itself neither its foe nor its moment. */
const pbIsLed = (b, f) => !!b.rk && !xGa(b, f)?.bot;

/** Its partner, if both are there. */
const pbMateOf = (b, f) => (b.doubles && TD0(f)) || null;

/** Whether it sees what the team could do now: a throw by the level of its seat. */
function pbSeesTeam(b, f) {
  return b.rng.chance(PB_WITS.reads[xGa(b, f)?.level ?? 3]);
}

const pbHpLeft = (f) => f.hp / f.maxHp;

/** Whether its partner is about to fell this foe without it. */
const pbFallsAnyway = (mate, foe) =>
  !!mate.action && mate.actionIsMove && mate.lastMove.power > 0 && pbTargetOf(mate) === foe && pbHpLeft(foe) < PB_TEAM.falls;

/** Asleep, frozen or out of breath: it can do nothing for a while. */
const pbIsStuck = (b, f) => f.status === 'slp' || f.frozen > 0 || f.rechargeUntil > b.tick;

/** What the team adds to the worth of a foe for a Pokémon that chooses whom to strike (the engine's prs). */
function pbTeamAim(b, f, foe) {
  const mate = pbMateOf(b, f);
  if (!mate || pbIsLed(b, f)) return 0;
  const { aims, hurt, danger } = PB_TEAM,
    isAfterMate = foe.foe === mate && pbHpLeft(mate) < danger && pbHpLeft(f) > danger;
  return (
    (mate.foe === foe ? (pbIsLed(b, mate) ? aims.lead : aims.mate) : 0) +
    (pbHpLeft(foe) < hurt ? aims.hurt : 0) +
    (pbIsStuck(b, foe) ? aims.stuck : 0) +
    (isAfterMate ? aims.saves : 0) +
    (pbFallsAnyway(mate, foe) ? aims.falls : 0)
  );
}

/** Whether something has come up for which it looks again whom to strike, before the engine's time for that. */
function pbTeamNews(b, f, foes) {
  const mate = pbMateOf(b, f);
  if (!mate || pbIsLed(b, f)) return false;
  const now = [
      pbHpLeft(mate) < PB_TEAM.danger,
      pbIsLed(b, mate) && mate.foe?.dblFi,
      ...foes.map((foe) => [foe.dblFi, pbHpLeft(foe) < PB_TEAM.hurt, pbIsStuck(b, foe), pbFallsAnyway(mate, foe)]),
    ].join(),
    was = f.dbl.pbNews;
  f.dbl.pbNews = now;
  return was !== undefined && was !== now;
}

/** Which way it goes round a foe its partner strikes too, away from the partner's side, and how strongly: from -1 to 1, 0 if far enough. */
function pbTurnRound(b, f, foe) {
  const mate = pbMateOf(b, f);
  if (!mate || !foe || foe.side === f.side || mate.opp !== foe) return 0;
  const at = Math.atan2(f.y - foe.y, f.x - foe.x),
    off = at - Math.atan2(mate.y - foe.y, mate.x - foe.x),
    turn = Math.atan2(Math.sin(off), Math.cos(off)),
    lacks = 1 - Math.abs(turn) / PB_TEAM.apart;
  return lacks > 0 ? (Math.sign(turn) || (f.dblFi < mate.dblFi ? 1 : -1)) * (0.4 + 0.6 * lacks) : 0;
}

/** Its steps round that foe: { x, y } beside its other steps. On its way to a blow that is due it goes round only half as far. */
function pbSurrounds(b, f, foe) {
  const { plan, nextAttack } = f.ai,
    turn = foe ? pbTurnRound(b, f, foe) * PB_TEAM.rounds : 0,
    isDue = plan && b.tick >= nextAttack && pbGap(f, foe) > plan.range[1],
    push = isDue ? turn / 2 : turn,
    at = push && Math.atan2(f.y - foe.y, f.x - foe.x);
  return { x: -Math.sin(at) * push, y: Math.cos(at) * push };
}

/** Whether a Pokémon that has chosen its move strikes now: when it is time, or a little before that together with its partner. */
function pbStrikesNow(b, f, foe) {
  const { ai } = f,
    mate = pbMateOf(b, f);
  if (b.tick >= ai.nextAttack) return true;
  if (!mate?.action || !mate.actionIsMove || !(mate.lastMove.power > 0) || pbTargetOf(mate) !== foe) return false;
  if (pbIsLed(b, f) || ai.pbJoins === mate.action) return false;
  ai.pbJoins = mate.action; // (it decides once for each attack of its partner's)
  const [least, most] = ai.plan.range,
    gap = pbGap(f, foe);
  if (ai.nextAttack - b.tick > PB_TEAM.joins || !(ai.plan.power > 0) || gap < least || gap > most || !pbSeesTeam(b, f)) return false;
  pbSaysTogether(b, f);
  return true;
}

function pbSaysTogether(b, f) {
  const said = (b.pbTogether ||= [-Infinity, -Infinity]);
  if (b.tick - said[f.side] < PB_TEAM.says) return;
  said[f.side] = b.tick;
  const { x, y } = O(f);
  b.text(x, y - 30, 'TOGETHER!', { kind: 'status', color: '#ffe08a', life: 55 });
}

/** Its foe has come to stand in water or in powder: it strikes at once with the Electric or Fire move that makes most of it. */
function pbUsesChance(b, f, foe) {
  if (!pbMateOf(b, f) || pbIsLed(b, f)) return;
  const { ai } = f,
    type = b.pbDust?.covers(foe) ? 'fire' : pbFeetInWater(b, foe) ? 'electric' : null,
    isNew = type && type !== ai.pbChance;
  ai.pbChance = type;
  if (!isNew || ai.plan?.type === type) return;
  const [move] = f.moves
    .filter((one) => one.type === type && one.power > 0 && LE0(b, f, one) && !TI1(one, foe, f))
    .filter((one) => pbWetTempts(f, foe, one) * pbDustTempts(f, foe, one) > 1)
    .sort((one, other) => other.power - one.power);
  if (!move || !pbSeesTeam(b, f)) return;
  ai.plan = move;
  ai.nextAttack = Math.min(ai.nextAttack, b.tick + PB_TEAM.quick);
}

/** How many times as much it likes a move for what that does for its partner (the engine's zI1). */
function pbTeamTempts(user, target, { name, type, power }) {
  const mate = pbMateOf(user.b, user);
  if (!mate) return 1;
  const { sky, water, dust } = PB_TEAM.serves,
    has = (kind) => mate.moves.some((one) => one.type === kind && one.power > 0 && mu0(mate, one)),
    serves = (kind, other) => (has(kind) ? sky : has(other) ? 1 / sky : 1);
  if (name === 'Rain Dance') return serves('water', 'fire');
  if (name === 'Sunny Day') return serves('fire', 'water');
  if (mate.opp !== target) return 1;
  if (type === 'water' && power > 0) return has('electric') && Io('electric', target.types) >= 1 ? water : 1;
  if (PB_DUSTS[name] && !power) return has('fire') && Io('fire', target.types) > 0 ? dust : 1;
  return 1;
}
