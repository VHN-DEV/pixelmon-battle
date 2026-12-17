// web/adventure/hookrun.js: the area hooks on the page (docs/adventure/HOOKS.md). ow.js hands in what it can do (A); this plays
// the little scenes and asks the server (server/hooks.mjs), which decides and gives. Data: web/adventure/hooks.js.
import * as H from './hooks.js';

export function makeHookRun(A) {
  // A: { persist, sayP, yesNo, choose, emote, shake, flash, cue, areaJingle, sendMsg, waitSave, note, save, items, P, battle, burst, tz,
  //      canField, buoyRace (F6: runs the race, resolves { frames } or null), gameResult (F6: the result card), tone (a sound effect at a pitch) }
  const itemName = (id) => A.items()?.[id]?.name || id;
  const ask = async (id, act, more = {}) => {
    A.persist();
    A.sendMsg({ ...more, t: 'advHook', id, act, tz: A.tz() });
    await A.waitSave();
    const n = A.note();
    return n && n.kind === 'hook' && n.id === id ? n : null;
  };
  const got = async (n) => {
    if (n?.item) {
      A.areaJingle('item');
      await A.sayP([`{player} received ${itemName(n.item)}${n.n > 1 ? ` ×${n.n}` : ''}!`]);
    }
  };
  const fight = (id) => A.battle(id); // (the flash, then { act: 'battle' })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ring = (i) => {
    const c = H.BELLS.chimes[i];
    A.tone?.('e18_chime', 0.45, c.pitch);
    H.ctx.notes.push({ x: c.x, y: c.y, col: c.col, t0: performance.now() });
  }; // (Mistral's chimes: a note, and a ♪ floating up)
  const bell = (vol = 0.7) => {
    const B = H.BELLS.bell;
    A.tone?.('hh39a_bell', vol, 0.6);
    H.ctx.notes.push({ x: B.x + 2, y: B.y - 3, col: '#ffd84a', t0: performance.now(), big: true });
  };

  const RUN = {
    async wishWell(sp) {
      // Thornwick B
      const s = A.save();
      if (s.flags['hook:well'] === H.today())
        return A.sayP(['The water ripples where your coin went in.', 'Come back tomorrow for another wish.']);
      await A.sayP(['The old oasis well. Coins glint at the bottom.', `Folk say a wish made here comes true. (₽${H.WELL.price} a coin.)`]);
      if (!(await A.yesNo('Throw in a coin and make a wish?'))) return;
      const n = await ask(sp.id, 'throw');
      if (!n) return;
      if (n.jump) {
        A.shake(14);
        await A.sayP(['Plip... SPLASH!', 'Something leaps out of the well!']);
        return fight(sp.id);
      }
      await A.sayP(['Plip... You hear the coin land. Something glints in the dark.']);
      await got(n);
    },
    async batCave(sp) {
      // Route 2 A
      const s = A.save(),
        night = H.isNight(H.phaseOf(A.hour()));
      if (!night) return A.sayP(['The way into Echo Hollow. A cool draught breathes out of it.']);
      if (s.flags['hook:bats'] === H.today()) return A.sayP(['The hollow is quiet now. The bats are out hunting.']);
      await A.sayP(['The hollow is pitch black. Something rustles high inside.']);
      if (!(await A.yesNo('Shout into the hollow?'))) return;
      await A.sayP(['{player}: HELLOOOO!', '...hellooo... helloo...']);
      const n = await ask(sp.id, 'shout');
      if (!n?.jump) return;
      A.cue?.('tension');
      A.burst?.('bats');
      A.shake(20);
      await A.sayP(['A storm of wings bursts out of the dark!', 'One of them swoops straight at you!']);
      return fight(sp.id);
    },
    async bogBrew(sp, who) {
      // Sourmire A (the witch)
      const s = A.save(),
        need = H.BREW.needs,
        [mk, mn] = H.brewOf();
      if (s.flags['hook:brew'] === H.today()) return A.sayP(['The cauldron needs a day to settle. Come back tomorrow.'], who);
      const list = Object.entries(need)
        .map(([k, n]) => `${n > 1 ? n + ' ' : ''}${itemName(k)}`)
        .join(', ');
      await A.sayP(
        [
          'Heh. A visitor. The bog sends me so few.',
          `Bring me a ${list.replace(/, ([^,]*)$/, ' and $1')}, and I'll brew you something special.`,
          `Today the bubbles say... ${itemName(mk)}${mn > 1 ? ` ×${mn}` : ''}.`,
        ],
        who,
      );
      if (!Object.entries(need).every(([k, n]) => (s.bag?.[k] || 0) >= n))
        return A.sayP(['Bog Caps grow in the mud, Odd Roots hide by the water. Look for a glint.'], who);
      if (!(await A.yesNo('Hand them over for the brew?'))) return;
      const n = await ask(sp.id, 'brew');
      if (!n) return;
      A.flash(8);
      await A.sayP(['Bubble... bubble... BLORP!', 'Heh heh. Done.'], who);
      await got(n);
    },

    // ---- the three region threads (hooks.js), all at once
    async pylon(sp) {
      // T1: a Harness relay pylon with a Pokémon wired into it
      const route = sp.id.replace(/^pylon_/, ''),
        f = A.save().flags;
      if (H.pylonOff(f, route))
        return A.sayP([
          'The relay pylon is dark and cold now.',
          `Harness relays switched off: ${H.pylonsOff(f)} of ${H.PYLON_ROUTES.length}.`,
        ]);
      await A.sayP([
        'A Team Harness relay pylon. It hums and crackles.',
        'Inside the panel, a Pokémon is wired into the machine! It looks miserable.',
      ]);
      if (!(await A.yesNo('Pull the wires out?'))) return;
      const n = await ask(sp.id, 'unplug');
      if (!n?.jump) return A.sayP(['Your Pokémon are too tired to help. Heal them first!']);
      A.shake(16);
      await A.sayP(['ZZZAP! The Pokémon breaks free, sparking and furious!']);
      return fight(sp.id);
    },
    async harnessVault(sp) {
      // T1 end: Highcrest Spire's sealed vault
      const f = A.save().flags,
        off = H.pylonsOff(f),
        all = H.PYLON_ROUTES.length;
      if (off < all)
        return A.sayP([
          'A heavy Harness vault door, sealed tight.',
          'Cables run out of it into the wall... and on toward every route in Asterra.',
          `The lock\'s lights: ${off} of ${all} dark.`,
        ]);
      if (f['thread:vault'] && f['hookev:vault_stormcrest'])
        return A.sayP(["The vault stands open and empty. Team Harness's secret is out."]);
      if (!f['thread:vault'])
        await A.sayP(["Every relay in Asterra is dark. The vault's last light flickers out...", 'CLUNK. The door swings open!']);
      const n = await ask(sp.id, 'open');
      if (!n) return;
      if (n.item) {
        await A.sayP(['Inside: crates of stolen parts, and a sealed case.']);
        await got(n);
      }
      if (n.jump) {
        A.cue?.('tension');
        A.shake(20);
        await A.sayP(["The vault's guardian machine whirs awake. It was a Pokémon all along!"]);
        return fight(sp.id);
      }
    },
    async partnerStone(sp) {
      // T2: a partner stone
      const route = sp.id.replace(/^stone_/, ''),
        S = H.STONES[route],
        f = A.save().flags,
        T = S.type[0].toUpperCase() + S.type.slice(1);
      if (f['thread:stone:' + route])
        return A.sayP(['The partner stone glows softly.', `Partner stones lit: ${H.stonesLit(f)} of ${Object.keys(H.STONES).length}.`]);
      await A.sayP([
        'An old carved stone: a person and a Pokémon, side by side.',
        `The Pokémon in the carving looks like a ${T} type. Its grooves are dark.`,
      ]);
      const n = await ask(sp.id, 'touch');
      if (!n) return A.sayP([`Nothing happens. Maybe with a healthy ${T}-type partner along...`]);
      A.flash(10);
      A.areaJingle?.('item');
      await A.sayP([
        'Your Pokémon touches the stone with you...',
        'The grooves fill with light!',
        `Partner stones lit: ${n.lit} of ${Object.keys(H.STONES).length}.`,
      ]);
      await got(n);
      if (n.lit === Object.keys(H.STONES).length) await A.sayP(['Far away, at the top of Crown Spire, something answers.']);
    },
    async mythicStone(sp) {
      // T2 end: Crown Spire's great stone
      const f = A.save().flags,
        lit = H.stonesLit(f),
        all = Object.keys(H.STONES).length;
      if (lit < all)
        return A.sayP([
          'A great partner stone, older than the League itself.',
          `Small stones answer it across Asterra: ${lit} of ${all} are lit.`,
        ]);
      if (f['hookev:mythic_crownspire']) return A.sayP(['The great stone glows. You feel watched over.']);
      await A.sayP(['Every partner stone in Asterra is shining. The great stone hums.']);
      const n = await ask(sp.id, 'touch');
      if (!n?.jump) return A.sayP(['A voice, like wind through a bell: "First, become Champion. Then come back."']);
      A.flash(14);
      A.cue?.('tension');
      await A.sayP(['Light pours out of the carving... and takes shape!']);
      return fight(sp.id);
    },
    async caravanFire(sp) {
      // T3: the rare Pokémon dozing by the caravan's fire
      const f = A.save().flags;
      if (f['hook:carfire'] === H.today()) return A.sayP(['The fire crackles. The Pokémon that dozed here has gone.']);
      await A.sayP(['A Pokémon is curled up by the fire, fast asleep.']);
      if (!(await A.yesNo('Wake it up?'))) return;
      const n = await ask(sp.id, 'wake');
      if (!n?.jump) return A.sayP(['Your Pokémon are too tired to battle. Heal them first!']);
      A.shake(8);
      await A.sayP(['It wakes with a start and leaps at you!']);
      return fight(sp.id);
    },
    async caravanStall(sp, who) {
      // T3: the stall
      const [item, num, price] = H.caravanStall(),
        f = A.save().flags;
      if (f['hook:stall'] === H.today()) return A.sayP(["Sold out for today! We'll have something new wherever we camp next."], who);
      await A.sayP(
        [
          'Wares from every road in Asterra! Only one of each, mind.',
          `Today: ${itemName(item)}${num > 1 ? ` ×${num}` : ''}, for ₽${price}.`,
        ],
        who,
      );
      if (!(await A.yesNo('Buy it?'))) return;
      const n = await ask(sp.id, 'buy');
      if (!n) return A.sayP(["You don't have enough money."], who);
      await A.sayP(['A fine choice!'], who);
      await got(n);
    },
    async caravanTale(sp, who) {
      // T3: the storyteller
      const n = await ask(sp.id, 'listen');
      if (!n) return;
      await A.sayP(H.tale(n.n), who);
      if (n.n < H.CARAVAN.visitsForSecret) await A.sayP(['Find us again tomorrow, wherever the road takes us. The story goes on.'], who);
    },
    async caravanSecret(sp, who) {
      // T3 end: the secret camp's leader
      if (A.save().flags['thread:caravan:gift']) return A.sayP(['Family of the road, always welcome by our fire.'], who);
      await A.sayP(
        [
          'The fire sent you? Then welcome home, friend of the road.',
          "Our founder's Pokémon had little ones. One of them wants to travel with you.",
        ],
        who,
      );
      const n = await ask(sp.id, 'gift');
      if (!n) return A.sayP(['Your team is full, and your box too! Make room and come back.'], who);
      A.areaJingle('item');
      await A.sayP(
        [
          `{player} received a shining ${n.mon[0].toUpperCase() + n.mon.slice(1)}!`,
          "Take care of each other. That's the only rule of the road.",
        ],
        who,
      );
    },
    // ---- per-area hooks (hooks.js SCARECROW, LANTERNS, MOON, TANKS)
    async scarecrow(sp) {
      // Route 3 B
      const f = A.save().flags,
        night = H.isNight(H.phaseOf(A.hour()));
      if (!night) return A.sayP(['A raggedy scarecrow keeps watch over the crops.', 'Odd... there are little footprints all round it.']);
      if (f['hook:scarecrow'] === H.today()) return A.sayP(['The scarecrow stands very, very still.']);
      await A.sayP(["The scarecrow's head is turned the other way tonight..."]);
      if (!(await A.yesNo('Give it a poke?'))) return;
      const n = await ask(sp.id, 'poke');
      if (!n?.jump) return A.sayP(['Your Pokémon are too tired to help. Heal them first!']);
      A.shake(10);
      await A.sayP(['The scarecrow jumps down and runs at you! It was a Pokémon all along!']);
      return fight(sp.id);
    },
    async lantern(sp) {
      // Fenmoor A
      const i = +sp.id.replace(/^lantern_fenmoor_/, ''),
        f = A.save().flags,
        night = H.isNight(H.phaseOf(A.hour())),
        all = H.LANTERNS.at.length;
      if (!night) return A.sayP(['A paper lantern on a post. On lantern night, Fenmoor lights them all round the pond.']);
      if (H.lanternLit(f, i))
        return A.sayP([
          'The lantern glows warmly.',
          `Lanterns lit tonight: ${[...Array(all).keys()].filter((k) => H.lanternLit(f, k)).length} of ${all}.`,
        ]);
      const fire = A.hasType?.('fire');
      if (!fire) return A.sayP(['The lantern is dark. You have nothing to light it with.', 'A Fire-type Pokémon could do it!']);
      if (!(await A.yesNo('Light the lantern?'))) return;
      const n = await ask(sp.id, 'light');
      if (!n) return;
      A.flash(4);
      await A.sayP(['Your Pokémon breathes a tiny flame. The lantern glows!', `Lanterns lit tonight: ${n.n} of ${all}.`]);
      if (n.jump) {
        A.cue?.('tension');
        A.shake(12);
        await A.sayP(['All four flames flicker... and drift together over the pond!', 'Something made of fire floats toward you!']);
        return fight(sp.id);
      }
    },
    async moonStatue(sp) {
      // Duskhollow B
      const s = A.save(),
        f = s.flags,
        night = H.isNight(H.phaseOf(A.hour()));
      if (!f['hook:moon']) {
        await A.sayP(['A stone statue holding up a crescent moon. Its other hand is open, as if waiting for something.']);
        if (!night) return A.sayP(["The moon isn't out. Maybe tonight..."]);
        if (!(s.bag?.[H.MOON.needs] > 0))
          return A.sayP(['Moonlight falls into its empty hand. Something round would fit there... like a Moon Stone.']);
        if (!(await A.yesNo('Place a Moon Stone in its hand?'))) return;
        const n = await ask(sp.id, 'place');
        if (!n) return;
        A.flash(14);
        A.areaJingle?.('item');
        await A.sayP(['The Moon Stone shines... and the whole statue lights up!']);
        if (n.jump) {
          A.cue?.('tension');
          await A.sayP(['Little shapes come dancing out of the dark, round and round the statue!', 'One of them bounces right up to you!']);
          return fight(sp.id);
        }
        return;
      }
      if (!night || f['hookev:moon_duskhollow']) return A.sayP(['The moon statue glows softly, all the way down to its feet.']);
      await A.sayP(['The moon statue glows. Something is dancing in its light again.']);
      const n = await ask(sp.id, 'dance');
      if (!n?.jump) return A.sayP(['Your Pokémon are too tired to battle. Heal them first!']);
      return fight(sp.id);
    },
    async cloudTanks(sp) {
      // Route 4 A
      const f = A.save().flags;
      if (f['hook:rainstop']) return A.sayP(["Team Harness's cloud tanks, switched off for good.", 'The sky over Route 4 is clear.']);
      await A.sayP([
        'Big humming tanks with a Team Harness badge, pumping mist up into the clouds.',
        "So that's why it never stops raining on Route 4!",
      ]);
      if (!(await A.yesNo('Open the release valve?'))) return;
      const n = await ask(sp.id, 'valve');
      if (!n?.jump) return A.sayP(['Your Pokémon are too tired to help. Heal them first!']);
      A.shake(16);
      await A.sayP(['HISSSS! The tanks burst open, and something bursts out with the mist!']);
      return fight(sp.id);
    },
    async tidePool(sp) {
      // Brackwater B
      if (!H.lowTide(A.hour())) return A.sayP(['Waves wash over the rocks by the beach.', 'Folk say the tide goes out in the morning.']);
      if (A.save().flags['hook:tide'] === H.today())
        return A.sayP(["Little crabs scuttle between the pools. You've already had a good look today."]);
      await A.sayP(['The tide is out! The rocks are full of little pools.']);
      if (!(await A.yesNo('Search the tide pools?'))) return;
      const n = await ask(sp.id, 'search');
      if (!n) return;
      if (n.jump) {
        A.shake(8);
        await A.sayP(['SPLASH! Something was hiding in the deepest pool!']);
        return fight(sp.id);
      }
      await A.sayP(['You poke around between the rocks... Something glints!']);
      await got(n);
    },
    async wrenDen(sp) {
      // Echo Hollow B: Wren's old den
      if (A.save().flags['hook:wrenden'])
        return A.sayP([
          "Wren's old toy box. A wooden Pidgey, a ball with no bounce, a cape made from a towel.",
          'It still smells a bit like the beach.',
        ]);
      await A.sayP(['Behind the crystal that says WREN WAS HERE: a little den, and a battered box of toys.']);
      await A.sayP([
        '...You remember this place.',
        'Wren, age six: "This is our secret base. Rule one: no grown-ups. Rule two: when we get our Pokémon, we battle here first!"',
        'Wren: "And rule three: whoever loses still has to be friends."',
      ]);
      const n = await ask(sp.id, 'look');
      if (!n) return;
      await A.sayP(["Under the toys there's a crayon drawing: two kids and their Pokémon, side by side."]);
      await got(n);
    },
    async windSock(sp) {
      // Corriden A: the wind of the day
      const w = H.windOf();
      await A.sayP([`The wind sock streams out. Today the wind blows from the ${w}.`]);
    },
    async kiteMaker(sp, who) {
      // Corriden A: the kite maker
      const w = H.windOf(),
        t = H.KITE.types[w],
        T = t[0].toUpperCase() + t.slice(1),
        f = A.save().flags;
      if (f['hook:kite'] === H.today())
        return A.sayP(['My kites have never flown so well! Come back tomorrow, the wind will have turned.'], who);
      await A.sayP(
        [
          `A ${w} wind today! Perfect for testing kites.`,
          `Do you have a Flying Pokémon that's part ${T} type? Its wings know this wind. I'll pay ₽${H.KITE.pay} for a test flight!`,
        ],
        who,
      );
      if (!A.hasType?.('flying') || !A.hasType?.(t))
        return A.sayP([`No ${T}-and-Flying Pokémon with you? Come back when you have one, or when the wind turns.`], who);
      if (!(await A.yesNo('Let your Pokémon fly with the kites?'))) return;
      const n = await ask(sp.id, 'show');
      if (!n) return A.sayP(['Hmm, it needs to be one Pokémon that is both Flying and ' + T + ' type, and healthy.'], who);
      A.areaJingle?.('item');
      await A.sayP(['Your Pokémon swoops up among the kites. Wonderful!', `{player} got ₽${n.n} for the test flight!`], who);
    },
    async carvedTree(sp) {
      // Mossgrove A: the carved trees
      const i = +sp.id.replace(/^carve_mossgrove_/, ''),
        dir = ['east', 'north', 'west'][i];
      await A.sayP(['An old tree with an arrow cut deep into its bark.', `It points ${dir}.`]);
      const n = await ask(sp.id, 'read');
      if (!n) return;
      if (n.next)
        await A.sayP(
          n.n === H.CARVED.trees.length
            ? ['Under the arrow, tiny letters: "THE LAST ONE. THE CLEARING IS WHERE THE ARROW ENDS."']
            : [`Under the arrow, tiny letters: "${n.n} of ${H.CARVED.trees.length}. FOLLOW ME."`],
        );
      else if (n.n < i) await A.sayP(['The letters under it are hard to make out. Maybe another carved tree comes first...']);
    },
    async clearing(sp) {
      // ...the hidden clearing
      const f = A.save().flags;
      if ((+f['hook:carve'] || 0) < H.CARVED.trees.length) return A.sayP(['A thick wall of ferns. Nothing to see here... or is there?']);
      if (f['hookev:clearing_mossgrove'])
        return A.sayP(["The hidden clearing. Sunlight falls through a gap in the trees. It's very peaceful."]);
      await A.sayP(['The arrows led here. You push through the ferns into a sunny little clearing...']);
      const n = await ask(sp.id, 'enter');
      if (!n?.jump) return A.sayP(['Your Pokémon are too tired to battle. Heal them first!']);
      A.shake(6);
      await A.sayP(['Something in the clearing looks up at you!']);
      return fight(sp.id);
    },
    async generator(sp) {
      // Sparkfield A: restart the grid
      const f = A.save().flags;
      if (f['hook:gridon']) return A.sayP(['The generator hums happily. Every lamp in Sparkfield is lit.']);
      if (!+f['hook:grid'])
        await A.sayP([
          'A dead generator. Someone has taped a note to it:',
          '"RESTART: the cool one first, then the jar\'s, the giant\'s last.  -Eli"',
        ]);
      if (!(await A.yesNo('Pull the starter lever?'))) return;
      const n = await ask(sp.id, 'switch');
      if (!n) return;
      if (n.tripped) {
        A.shake(10);
        A.flash(6);
        return A.sayP(['BZZT! KA-CHUNK! The breaker trips and everything goes dark again.', 'Wrong order...']);
      }
      A.flash(4);
      await A.sayP([`Vrrrm... The generator roars to life! (${n.n} of ${H.GRID.gens.length})`]);
      if (n.n === H.GRID.gens.length) {
        await A.sayP(['One by one, the lamps across Sparkfield flicker on!']);
        if (n.jump) {
          A.cue?.('tension');
          A.shake(14);
          await A.sayP(['A coil jar crackles with power... and something jumps out of it!']);
          return fight(sp.id);
        }
      }
    },
    async oldForge(sp) {
      // Ironvale A: the old forge
      const s = A.save(),
        f = s.flags;
      if (!f['hook:forge']) {
        await A.sayP([
          "The old foundry's forge. It should be stone cold...",
          'But the ashes are warm, and little scorched footprints lead into it. Someone has been sleeping here!',
        ]);
        if (!A.hasType?.('fire')) return A.sayP(['A Fire-type Pokémon could light it again.']);
        if (!(await A.yesNo('Have your Fire-type Pokémon light the forge?'))) return;
        const n = await ask(sp.id, 'light');
        if (!n) return;
        A.flash(10);
        await A.sayP(['WHOOSH! The forge roars back to life!']);
        if (n.jump) {
          A.shake(12);
          await A.sayP(['Its sleepy guest tumbles out, furious at being woken!']);
          return fight(sp.id);
        }
        return A.sayP(['The forge is hot again. Bring Iron Ore and it can make things.']);
      }
      const ore = s.bag?.ironore || 0,
        R = H.FORGE.recipes;
      await A.sayP(['The old forge burns hot.', `You have ${ore} Iron Ore.`]);
      const i = await A.choose(
        [
          ...R.map((r) => ({
            label: `${itemName(r.make[0])}${r.make[1] > 1 ? ` ×${r.make[1]}` : ''}`,
            sub: `${r.ore} Iron Ore`,
            off: ore < r.ore,
          })),
          { label: 'Never mind' },
        ],
        'Make something?',
      );
      if (i == null || i >= R.length) return;
      if (ore < R[i].ore) return A.sayP(['Not enough Iron Ore. Look for glints in Rustvein Mine, Sparkfield and the foundry yard.']);
      const n = await ask(sp.id, 'smith', { recipe: i });
      if (!n) return;
      A.shake(6);
      await A.sayP(['CLANG! CLANG! CLANG!']);
      await got(n);
    },
    async mushroomRing(sp, how) {
      // Glimmer Glade B: the mushroom ring (how: 'step' when walked into, else A on it)
      const f = A.save().flags,
        night = H.isNight(H.phaseOf(A.hour())),
        map = A.map?.();
      if (H.mirrorOn(f, map))
        return how === 'step' ? null : A.sayP(["The glade's mirror side. Everything is the wrong way round, and it won't last long."]);
      if (how !== 'step')
        return A.sayP(
          night
            ? [
                'A ring of pale toadstools, glowing faintly in the dark.',
                'Folk say if you stand in the middle at night, the glade shows you its other side.',
              ]
            : ['A ring of pale toadstools.', 'Folk say if you stand in the middle at night, the glade shows you its other side.'],
        );
      if (!night || f['hook:ring'] === H.today()) return null;
      await A.sayP(['The toadstools glow brighter and brighter all around you...']);
      const n = await ask(sp.id, 'step');
      if (!n) return A.sayP(['...then fade again.']);
      A.cue?.('chime');
      A.flash(18);
      A.shake(8);
      A.burst?.('motes');
      await A.sayP([
        'The glade flips over like a reflection in a pond!',
        "This is its mirror side. Strange Fairy Pokémon rustle in the grass... but it won't last long!",
      ]);
    },
    async mirrorWild() {
      // a step in the grass while the glade is on its mirror side: one of its rare Fairies (the server checks)
      const n = await ask('ring_glimmerglade', 'fairy');
      if (!n?.jump) return false;
      fight('ring_glimmerglade');
      return true;
    },
    async frogBoss() {
      // Sourmire B: the frog chorus. The old frog croaks today's tune; its friends on the pads join in, one by one
      const f = A.save().flags,
        song = H.frogSong(),
        F = H.FROGS.pads;
      if (f['hook:frogpath'])
        return A.sayP(['The old frog blinks at you, very pleased.', "Its friends' lily pads still float in a row out to the giant pad."]);
      await A.sayP([
        'A big old frog sits by the pool, its throat bulging.',
        'It croaks a tune, and the frogs on the lily pads round the pool join in...',
      ]);
      for (const i of song) {
        H.ctx.sing = { i, until: performance.now() + 650 };
        await new Promise((r) => setTimeout(r, 800));
      }
      await A.sayP([
        `♪ ${song.map((i) => F[i].call).join('... ')}! ♪`,
        'The old frog looks at you and waits. Maybe it wants you to sing it back, pad by pad?',
      ]);
    },
    async lilyPad(sp) {
      // ...a singing frog on its lily pad: tap the pads in the tune's order
      const i = +sp.id.replace(/^lily_sourmire_/, ''),
        p = H.FROGS.pads[i],
        f = A.save().flags;
      H.ctx.sing = { i, until: performance.now() + 650 };
      if (f['hook:frogpath']) return A.sayP([`The ${p.col} frog croaks: "${p.call}!"`, 'The whole pool hums along.']);
      const n = await ask(sp.id, 'sing');
      if (!n) return;
      if (n.wrong) {
        A.shake(4);
        return A.sayP([
          `The ${p.col} frog croaks: "${p.call}!"`,
          "The other frogs stop and stare. That wasn't the tune... The pool goes quiet.",
        ]);
      }
      if (!n.up)
        return A.sayP([
          `The ${p.col} frog croaks: "${p.call}!"`,
          `Somewhere across the pool, the old frog croaks back. (${n.n} of ${H.FROGS.len})`,
        ]);
      await A.sayP([`The ${p.col} frog croaks: "${p.call}!"`, 'The old frog throws back its head, and the whole pool bursts into song!']);
      H.ctx.raise = performance.now();
      A.shake(10);
      A.flash(4);
      await A.sayP(['Lily pads rise from the water, one after another, in a path to the giant pad in the middle of the pool!']);
    },
    async frogKing(sp) {
      // ...the giant pad in the pool: the frogs' big one waits there (once)
      const f = A.save().flags;
      if (f['hookev:king_sourmire']) return A.sayP(["A giant lily pad, empty now. The frogs' song drifts across the water."]);
      if (!f['hook:frogpath'])
        return A.sayP([
          'Out in the pool, a huge golden frog sits on a giant lily pad, eyes shut, as still as a stone.',
          "Maybe the frogs' song would wake it...",
        ]);
      await A.sayP(['A huge golden frog sits on the giant lily pad, humming along with the chorus.', 'It opens one eye...']);
      const n = await ask(sp.id, 'meet');
      if (!n?.jump) return A.sayP(['Your Pokémon are too tired to battle. Heal them first!']);
      A.shake(12);
      await A.sayP(['...and leaps at you with a mighty BRRRUM!']);
      return fight(sp.id);
    },
    async bottle(sp) {
      // Route 5 A: a message in a bottle (one washes up each day)
      await A.sayP(["A glass bottle has washed up on the sand. There's a rolled-up note inside!"]);
      if (!(await A.yesNo('Pull out the note and read it?'))) return;
      const n = await ask(sp.id, 'read');
      if (!n) return;
      const d = H.BOTTLE.digs[n.n];
      if (!d) return;
      await A.sayP(['The note says:', ...d.note]);
      await A.sayP(['Something is buried out there... Better go and dig it up today, before the tide covers it again!']);
    },
    async digSpot(sp) {
      // ...and the spot the note points to: dig (once a day)
      await A.sayP(['The sand here has been patted down, as if something was buried underneath.']);
      if (!(await A.yesNo('Dig here?'))) return;
      const n = await ask(sp.id, 'dig');
      if (!n) return;
      A.shake(6);
      await A.sayP(['Scoop, scoop, scoop... Your hands hit something hard!']);
      await got(n);
    },
    async catFollow() {
      // Corriden B: the Meowth in the old town's lane. It leads, ow.js stepCat; at the door, catArrive
      await A.sayP([
        'A Meowth is curled up in the lane, its tail twitching.',
        'It opens one eye... stretches... and trots off up the lane, tail high.',
        'It stops, and looks back at you. It wants you to follow!',
      ]);
      A.catGo();
    },
    async catArrive() {
      // ...the ivy door on the windmill hill: the cat slips under it and the door opens, for good
      await A.sayP(['The Meowth squeezes through a little gap under an old, ivy-covered door...']);
      const n = await ask('hook_cat', 'follow');
      if (!n?.open) return;
      A.shake(3);
      await A.sayP(['...and on the other side, a latch clicks.', 'The door creaks open! A garden is hidden behind the wall!']);
    },
    async gardenBench() {
      // ...the hidden garden: a bench in the sun rests your team
      await A.sayP(['A bench in the sun, among the roses. Bees hum in the flowers.']);
      if (!(await A.yesNo('Sit and rest a while?'))) return;
      await A.heal();
      A.areaJingle('heal');
      await A.sayP(['{player} sits back and closes their eyes for a while...', 'Your Pokémon are fully rested!']);
    },
    async bellTower() {
      // Mistral B: the bell tune. Pull the rope: the great bell, then the day's tune on four of the town's chimes
      const tune = H.bellTune(),
        C = H.BELLS.chimes,
        B = H.BELLS.bell;
      await A.sayP(["A rope hangs down the bell tower's side. {player} gives it a pull..."]);
      bell();
      await sleep(1100);
      if (A.save().flags['hook:bellgift'] === H.today())
        return A.sayP([
          'BONG... The great bell hums over the town. The chimes stay still.',
          "You played today's tune already. The wind brings a new one tomorrow.",
        ]);
      await A.sayP(['BONG... Across the town, wind chimes answer the bell, one after another...']);
      for (const i of tune) {
        ring(i);
        await sleep(800);
      }
      await sleep(400);
      await A.sayP([
        `♪ ${tune.map((i) => C[i].name).join('... ')} ♪`,
        'Five notes on four chimes. Could you ring the tune back, chime by chime?',
      ]);
    },
    async windChime(sp) {
      // ...a wind chime: ring the tune back in order. The whole tune: the great bell rings on its own, the Wind Keeper's gift
      const i = +sp.id.replace(/^chime_mistral_/, ''),
        c = H.BELLS.chimes[i],
        rang = `The ${c.name} chime rings: "${c.call}!"`;
      ring(i);
      if (A.save().flags['hook:bellgift'] === H.today()) return A.sayP([rang]);
      const n = await ask(sp.id, 'ring');
      if (!n) return;
      if (n.wrong) return A.sayP([rang, "Hm... that wasn't the tune. Up on the crag, the great bell falls silent."]);
      if (!n.done) return A.sayP([rang, `Up on the crag, the great bell hums softly. (${n.step} of ${H.BELLS.len})`]);
      await A.sayP([rang, 'The last note of the tune! Up on the crag...']);
      bell();
      A.flash(4);
      await sleep(500);
      for (let k = 0; k < 4; k++) {
        ring(k);
        await sleep(220);
      }
      bell(0.6);
      await A.sayP(['BONG! BONG! The great bell rings out on its own, and every chime in Mistral rings along!']);
      await A.sayP(
        n.first
          ? [
              'Up in the tower, a window creaks open. The Wind Keeper leans out.',
              '"Fifty years since anyone played the bell\'s tunes on the chimes! The wind will remember you."',
              '"Here. I kept these for whoever played it first."',
            ]
          : ['The Wind Keeper waves from the tower window. "Today\'s tune, played true! A little something, from the wind."'],
        n.first ? null : 'Wind Keeper',
      );
      await got(n);
    },
    async bazaar(sp, who) {
      // Thornwick A: Kesi's curio stall, one treasure a day (hooks.js BAZAAR)
      const o = H.bazaarOffer(),
        s = A.save(),
        who2 = who || 'Kesi',
        id = sp.id || 'hook_bazaar';
      await A.sayP(["Welcome, welcome! Kesi's curios: one treasure a day, and never the same two days running!"], who2);
      if (s.flags['hook:bazaar'] === H.today())
        return A.sayP(["Today's treasure has already found its owner: you!", "Come back tomorrow. I'll have something new."], who2);
      const what = o.jar
          ? "a sealed jar from the deep desert. What's inside? Even I don't know!"
          : `${itemName(o.item)}${o.n > 1 ? ` ×${o.n}` : ''}!`,
        cost = o.trade ? `${itemName(o.trade[0])} ×${o.trade[1]}` : `₽${o.price}`;
      await A.sayP(
        [`Today I have... ${what}`, o.trade ? `I don't want money for it. I'll trade it for ${cost}.` : `Yours for ${cost}.`],
        who2,
      );
      if (o.trade ? !(s.bag?.[o.trade[0]] >= o.trade[1]) : s.money < o.price)
        return A.sayP(
          [o.trade ? `Hm, you don't have ${cost}. Find some and come back!` : 'Hm, your purse is a little light. Come back later!'],
          who2,
        );
      if (!(await A.yesNo(o.trade ? `Trade ${cost} for it?` : `Buy it for ${cost}?`)))
        return A.sayP(["Ah, maybe tomorrow's treasure will tempt you!"], who2);
      const n = await ask(id, 'buy');
      if (!n) return;
      if (o.jar) {
        A.shake(4);
        await A.sayP(['You pry the lid off the old jar...']);
      }
      await got(n);
      await A.sayP(['A fine choice! The desert always gives back.'], who2);
    },
    async buoyMarshal(sp, who) {
      // Route 6 B: the buoy race (the marshal on the middle island). The page drives it (ow.js buoyRace)
      const f = A.save().flags,
        B = H.BUOYS,
        best = +f['hook:buoybest'] || 0,
        done = H.buoyToday(f),
        T = B.tiers;
      await A.sayP(
        [
          "Ahoy! I'm Marisol, and I run the Route 6 buoy race.",
          `Surf round my ${B.buoys.length} buoys in order, then back in through the gate here, between the two buoys.`,
          `Under ${T[0].frames / 60} seconds wins Gold, under ${T[1].frames / 60} Silver, under ${T[2].frames / 60} Bronze. A prize for each, once a day!`,
        ],
        who,
      );
      if (best)
        await A.sayP([`Your best time so far: ${H.raceTime(best)}.${done === 0 ? " And you've won Gold today already!" : ''}`], who);
      if (!A.canField('surf')) return A.sayP(["But you'll need to be able to Surf first. Come back when you can!"], who);
      if (!(await A.yesNo('Race the buoys now?'))) return A.sayP(["Any time! The buoys aren't going anywhere."], who);
      const n = await ask(sp.id, 'start');
      if (!n?.go) return;
      const r = await A.buoyRace();
      if (!r) return;
      const e = await ask(sp.id, 'finish', { frames: r.frames });
      if (!e) return A.sayP(['Marisol: "Hm, my stopwatch slipped. Sorry, that one doesn\'t count! Try again?"']);
      A.gameResult({ frames: e.frames, tier: e.tier, best: e.best });
      await A.sayP([
        `Marisol: "${H.raceTime(e.frames)}! ${e.tier >= 0 ? `That's ${T[e.tier].name}!` : 'You made it round, but no medal this time.'}${e.best ? ' A new best!' : ''}"`,
        ...(e.tier >= 0 && !e.item ? ['"You\'ve had that prize today already. Beat it for a better one!"'] : []),
      ]);
      await got(e);
      if (e.item2) {
        await A.sayP(['Marisol: "Your first Gold! Here, a little something extra."']);
        await got({ item: e.item2, n: e.n2 });
      }
    },
    async secretFire() {
      return A.sayP(["The secret camp's fire. It smells of pine and spice.", 'You and your Pokémon sit for a while. It feels like home.']);
    },
  };
  return {
    spotAt: (map, tx, ty) =>
      (map.hookSpots || []).find(
        (sp) =>
          ty === sp.y &&
          tx >= sp.x &&
          tx < sp.x + (sp.w || 1) &&
          (!sp.caravan || H.caravanRoute() === map.id) &&
          (sp.id !== 'fire_secret' || A.save().flags['thread:caravan:secret']) &&
          (!sp.when || sp.when(A.save().flags)),
      ),
    spot: (sp) => RUN[sp.run]?.(sp),
    run: (name, ...a) => RUN[name]?.(...a), // (a hook the map starts itself: the cat reaching the garden door)
    stepAt: (map, tx, ty) => (map.hookSpots || []).find((sp) => sp.step && sp.x === tx && sp.y === ty), // (a spot stepping onto runs: the mushroom ring)
    step: (sp) => RUN[sp.run]?.(sp, 'step'),
    mirrorWild: () => RUN.mirrorWild(),
    npc: (n, who) => RUN[n.D.hook]?.({ id: n.id }, who),
  };
}
