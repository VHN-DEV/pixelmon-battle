// web/adventure/hookrun.js: the area hooks on the page (docs/adventure/HOOKS.md). ow.js hands in what it can do (A); this plays
// the little scenes and asks the server (server/hooks.mjs), which decides and gives. Data: web/adventure/hooks.js.
import * as H from './hooks.js';

/**
 * The page's hook player. ow.js asks spotAt(map, tx, ty) for the spot the player faces and runs it with spot(spot); stepAt and
 * step do the same for spots run by stepping on them; npc(npc, who) runs a hook NPC's scene, run(name, ...args) any scene by name,
 * mirrorWild() a step in the grass of the glade's mirror side (true when a battle starts).
 */
export function makeHookRun(A) {
  // A: { persist, sayP, yesNo, choose, emote, shake, flash, cue, areaJingle, sendMsg, waitSave, note, save, items, P, battle, burst, tz,
  //      canField, buoyRace (F6: runs the race, resolves { frames } or null), gameResult (F6: the result card), tone (a sound effect at a pitch) }
  const itemName = (id) => A.items()?.[id]?.name || id;
  // asks the server to do an act of a hook (an advHook message) and waits for the save after it: the server's note for this
  // spot (its outcome), or null if it sent none
  const ask = async (id, act, more = {}) => {
    A.persist();
    A.sendMsg({ ...more, t: 'advHook', id, act, tz: A.tz() });
    await A.waitSave();
    const note = A.note();
    return note && note.kind === 'hook' && note.id === id ? note : null;
  };
  const announceItem = async (reply) => {
    if (reply?.item) {
      A.areaJingle('item');
      await A.sayP([`{player} received ${itemName(reply.item)}${reply.n > 1 ? ` ×${reply.n}` : ''}!`]);
    }
  };
  const fight = (id) => A.battle(id); // (the flash, then { act: 'battle' })
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const ringChime = (i) => {
    const chime = H.BELLS.chimes[i];
    A.tone?.('e18_chime', 0.45, chime.pitch);
    H.ctx.notes.push({ x: chime.x, y: chime.y, col: chime.col, t0: performance.now() });
  }; // (Mistral's chimes: a note, and a ♪ floating up)
  const ringBell = (volume = 0.7) => {
    const bell = H.BELLS.bell;
    A.tone?.('hh39a_bell', volume, 0.6);
    H.ctx.notes.push({ x: bell.x + 2, y: bell.y - 3, col: '#ffd84a', t0: performance.now(), big: true });
  };

  // the scenes, by the spot's run name (hooks.js SPOTS) or the NPC's hook; who: the NPC who is talking
  const RUN = {
    async wishWell(spot) {
      // Thornwick B
      const save = A.save();
      if (save.flags['hook:well'] === H.today())
        return A.sayP(['The water ripples where your coin went in.', 'Come back tomorrow for another wish.']);
      await A.sayP(['The old oasis well. Coins glint at the bottom.', `Folk say a wish made here comes true. (₽${H.WELL.price} a coin.)`]);
      if (!(await A.yesNo('Throw in a coin and make a wish?'))) return;
      const reply = await ask(spot.id, 'throw');
      if (!reply) return;
      if (reply.jump) {
        A.shake(14);
        await A.sayP(['Plip... SPLASH!', 'Something leaps out of the well!']);
        return fight(spot.id);
      }
      await A.sayP(['Plip... You hear the coin land. Something glints in the dark.']);
      await announceItem(reply);
    },
    async batCave(spot) {
      // Route 2 A
      const save = A.save(),
        night = H.isNight(H.phaseOf(A.hour()));
      if (!night) return A.sayP(['The way into Echo Hollow. A cool draught breathes out of it.']);
      if (save.flags['hook:bats'] === H.today()) return A.sayP(['The hollow is quiet now. The bats are out hunting.']);
      await A.sayP(['The hollow is pitch black. Something rustles high inside.']);
      if (!(await A.yesNo('Shout into the hollow?'))) return;
      await A.sayP(['{player}: HELLOOOO!', '...hellooo... helloo...']);
      const reply = await ask(spot.id, 'shout');
      if (!reply?.jump) return;
      A.cue?.('tension');
      A.burst?.('bats');
      A.shake(20);
      await A.sayP(['A storm of wings bursts out of the dark!', 'One of them swoops straight at you!']);
      return fight(spot.id);
    },
    async bogBrew(spot, who) {
      // Sourmire A (the witch)
      const save = A.save(),
        need = H.BREW.needs,
        [brewItem, brewCount] = H.brewOf();
      if (save.flags['hook:brew'] === H.today()) return A.sayP(['The cauldron needs a day to settle. Come back tomorrow.'], who);
      const each = Object.entries(need).map(([item, count]) => {
          const nm = itemName(item);
          return count > 1
            ? `${count} ${/y$/.test(nm) ? nm.slice(0, -1) + 'ies' : nm + 's'}`
            : `${/^[AEIOU]/i.test(nm) ? 'an' : 'a'} ${nm}`;
        }),
        needList = each.length > 1 ? each.slice(0, -1).join(', ') + ' and ' + each.at(-1) : each[0] || ''; // ("a Bog Cap, an Odd Root and a Pecha Berry")
      await A.sayP(
        [
          'Heh. A visitor. The bog sends me so few.',
          `Bring me ${needList}, and I'll brew you something special.`,
          `Today the bubbles say... ${itemName(brewItem)}${brewCount > 1 ? ` ×${brewCount}` : ''}.`,
        ],
        who,
      );
      if (!Object.entries(need).every(([item, count]) => (save.bag?.[item] || 0) >= count))
        return A.sayP(
          ["Bog Caps grow in the mud, Odd Roots hide by the water. Look for a glint. The rest you'll find on your travels."],
          who,
        );
      if (!(await A.yesNo('Hand them over for the brew?'))) return;
      const reply = await ask(spot.id, 'brew');
      if (!reply) return;
      A.flash(8);
      await A.sayP(['Bubble... bubble... BLORP!', 'Heh heh. Done.'], who);
      await announceItem(reply);
    },

    // ---- the three region threads (hooks.js), all at once
    async pylon(spot) {
      // T1: a Harness relay pylon with a Pokémon wired into it
      const route = spot.id.replace(/^pylon_/, ''),
        flags = A.save().flags;
      if (H.pylonOff(flags, route))
        return A.sayP([
          'The relay pylon is dark and cold now.',
          `Harness relays switched off: ${H.pylonsOff(flags)} of ${H.PYLON_ROUTES.length}.`,
        ]);
      await A.sayP([
        'A Team Harness relay pylon. It hums and crackles.',
        'Inside the panel, a Pokémon is wired into the machine! It looks miserable.',
      ]);
      if (!(await A.yesNo('Pull the wires out?'))) return;
      const reply = await ask(spot.id, 'unplug');
      if (!reply?.jump) return A.sayP(['Your Pokémon are too tired to help. Heal them first!']);
      A.shake(16);
      await A.sayP(['ZZZAP! The Pokémon breaks free, sparking and furious!']);
      return fight(spot.id);
    },
    async harnessVault(spot) {
      // T1 end: Highcrest Spire's sealed vault
      const flags = A.save().flags,
        offCount = H.pylonsOff(flags),
        total = H.PYLON_ROUTES.length;
      if (offCount < total)
        return A.sayP([
          'A heavy Harness vault door, sealed tight.',
          'Cables run out of it into the wall... and on toward every route in Asterra.',
          `The lock\'s lights: ${offCount} of ${total} dark.`,
        ]);
      if (flags['thread:vault'] && flags['hookev:vault_stormcrest'])
        return A.sayP(["The vault stands open and empty. Team Harness's secret is out."]);
      if (!flags['thread:vault'])
        await A.sayP(["Every relay in Asterra is dark. The vault's last light flickers out...", 'CLUNK. The door swings open!']);
      const reply = await ask(spot.id, 'open');
      if (!reply) return;
      if (reply.item) {
        await A.sayP(['Inside: crates of stolen parts, and a sealed case.']);
        await announceItem(reply);
      }
      if (reply.jump) {
        A.cue?.('tension');
        A.shake(20);
        await A.sayP(["The vault's guardian machine whirs awake. It was a Pokémon all along!"]);
        return fight(spot.id);
      }
    },
    async partnerStone(spot) {
      // T2: a partner stone
      const route = spot.id.replace(/^stone_/, ''),
        stone = H.STONES[route],
        flags = A.save().flags,
        typeName = stone.type[0].toUpperCase() + stone.type.slice(1);
      if (flags['thread:stone:' + route])
        return A.sayP(['The partner stone glows softly.', `Partner stones lit: ${H.stonesLit(flags)} of ${Object.keys(H.STONES).length}.`]);
      await A.sayP([
        'An old carved stone: a person and a Pokémon, side by side.',
        `The Pokémon in the carving looks like ${/^[AEIOU]/i.test(typeName) ? 'an' : 'a'} ${typeName}-type. Its grooves are dark.`,
      ]);
      const reply = await ask(spot.id, 'touch');
      if (!reply) return A.sayP([`Nothing happens. Maybe with a healthy ${typeName}-type partner along...`]);
      A.flash(10);
      A.areaJingle?.('item');
      await A.sayP([
        'Your Pokémon touches the stone with you...',
        'The grooves fill with light!',
        `Partner stones lit: ${reply.lit} of ${Object.keys(H.STONES).length}.`,
      ]);
      await announceItem(reply);
      if (reply.lit === Object.keys(H.STONES).length) await A.sayP(['Far away, at the top of Crown Spire, something answers.']);
    },
    async mythicStone(spot) {
      // T2 end: Crown Spire's great stone
      const flags = A.save().flags,
        lit = H.stonesLit(flags),
        total = Object.keys(H.STONES).length;
      if (lit < total)
        return A.sayP([
          'A great partner stone, older than the League itself.',
          `Small stones answer it across Asterra: ${lit} of ${total} are lit.`,
        ]);
      if (flags['hookev:mythic_crownspire']) return A.sayP(['The great stone glows. You feel watched over.']);
      await A.sayP(['Every partner stone in Asterra is shining. The great stone hums.']);
      const reply = await ask(spot.id, 'touch');
      if (!reply?.jump) return A.sayP(['A voice, like wind through a bell: "First, become Champion. Then come back."']);
      A.flash(14);
      A.cue?.('tension');
      await A.sayP(['Light pours out of the carving... and takes shape!']);
      return fight(spot.id);
    },
    async caravanFire(spot) {
      // T3: the rare Pokémon dozing by the caravan's fire
      const flags = A.save().flags;
      if (flags['hook:carfire'] === H.today()) return A.sayP(['The fire crackles. The Pokémon that dozed here has gone.']);
      await A.sayP(['A Pokémon is curled up by the fire, fast asleep.']);
      if (!(await A.yesNo('Wake it up?'))) return;
      const reply = await ask(spot.id, 'wake');
      if (!reply?.jump) return A.sayP(['Your Pokémon are too tired to battle. Heal them first!']);
      A.shake(8);
      await A.sayP(['It wakes with a start and leaps at you!']);
      return fight(spot.id);
    },
    async caravanStall(spot, who) {
      // T3: the stall
      const [item, count, price] = H.caravanStall(),
        flags = A.save().flags;
      if (flags['hook:stall'] === H.today()) return A.sayP(["Sold out for today! We'll have something new wherever we camp next."], who);
      await A.sayP(
        [
          'Wares from every road in Asterra! Only one of each, mind.',
          `Today: ${itemName(item)}${count > 1 ? ` ×${count}` : ''}, for ₽${price}.`,
        ],
        who,
      );
      if (!(await A.yesNo('Buy it?'))) return;
      const reply = await ask(spot.id, 'buy');
      if (!reply) return A.sayP(["You don't have enough money."], who);
      await A.sayP(['A fine choice!'], who);
      await announceItem(reply);
    },
    async caravanTale(spot, who) {
      // T3: the storyteller
      const reply = await ask(spot.id, 'listen');
      if (!reply) return;
      await A.sayP(H.tale(reply.n), who);
      if (reply.n < H.CARAVAN.visitsForSecret)
        await A.sayP(['Find us again tomorrow, wherever the road takes us. The story goes on.'], who);
    },
    async caravanSecret(spot, who) {
      // T3 end: the secret camp's leader
      if (A.save().flags['thread:caravan:gift']) return A.sayP(['Family of the road, always welcome by our fire.'], who);
      await A.sayP(
        [
          'The fire sent you? Then welcome home, friend of the road.',
          "Our founder's Pokémon had little ones. One of them wants to travel with you.",
        ],
        who,
      );
      const reply = await ask(spot.id, 'gift');
      if (!reply) return A.sayP(['Your team is full, and your box too! Make room and come back.'], who);
      A.areaJingle('item');
      await A.sayP(
        [
          `{player} received a shining ${reply.mon[0].toUpperCase() + reply.mon.slice(1)}!`,
          "Take care of each other. That's the only rule of the road.",
        ],
        who,
      );
    },
    // ---- per-area hooks (hooks.js SCARECROW, LANTERNS, MOON, TANKS)
    async scarecrow(spot) {
      // Route 3 B
      const flags = A.save().flags,
        night = H.isNight(H.phaseOf(A.hour()));
      if (!night) return A.sayP(['A raggedy scarecrow keeps watch over the crops.', 'Odd... there are little footprints all round it.']);
      if (flags['hook:scarecrow'] === H.today()) return A.sayP(['The scarecrow stands very, very still.']);
      await A.sayP(["The scarecrow's head is turned the other way tonight..."]);
      if (!(await A.yesNo('Give it a poke?'))) return;
      const reply = await ask(spot.id, 'poke');
      if (!reply?.jump) return A.sayP(['Your Pokémon are too tired to help. Heal them first!']);
      A.shake(10);
      await A.sayP(['The scarecrow jumps down and runs at you! It was a Pokémon all along!']);
      return fight(spot.id);
    },
    async lantern(spot) {
      // Fenmoor A
      const lanternIndex = +spot.id.replace(/^lantern_fenmoor_/, ''),
        flags = A.save().flags,
        night = H.isNight(H.phaseOf(A.hour())),
        total = H.LANTERNS.at.length;
      if (!night) return A.sayP(['A paper lantern on a post. On lantern night, Fenmoor lights them all round the pond.']);
      if (H.lanternLit(flags, lanternIndex))
        return A.sayP([
          'The lantern glows warmly.',
          `Lanterns lit tonight: ${[...Array(total).keys()].filter((k) => H.lanternLit(flags, k)).length} of ${total}.`,
        ]);
      const hasFire = A.hasType?.('fire');
      if (!hasFire) return A.sayP(['The lantern is dark. You have nothing to light it with.', 'A Fire-type Pokémon could do it!']);
      if (!(await A.yesNo('Light the lantern?'))) return;
      const reply = await ask(spot.id, 'light');
      if (!reply) return;
      A.flash(4);
      await A.sayP(['Your Pokémon breathes a tiny flame. The lantern glows!', `Lanterns lit tonight: ${reply.n} of ${total}.`]);
      if (reply.jump) {
        A.cue?.('tension');
        A.shake(12);
        await A.sayP(['All four flames flicker... and drift together over the pond!', 'Something made of fire floats toward you!']);
        return fight(spot.id);
      }
    },
    async moonStatue(spot) {
      // Duskhollow B
      const save = A.save(),
        flags = save.flags,
        night = H.isNight(H.phaseOf(A.hour()));
      if (!flags['hook:moon']) {
        await A.sayP(['A stone statue holding up a crescent moon. Its other hand is open, as if waiting for something.']);
        if (!night) return A.sayP(["The moon isn't out. Maybe tonight..."]);
        if (!(save.bag?.[H.MOON.needs] > 0))
          return A.sayP(['Moonlight falls into its empty hand. Something round would fit there... like a Moon Stone.']);
        if (!(await A.yesNo('Place a Moon Stone in its hand?'))) return;
        const reply = await ask(spot.id, 'place');
        if (!reply) return;
        A.flash(14);
        A.areaJingle?.('item');
        await A.sayP(['The Moon Stone shines... and the whole statue lights up!']);
        if (reply.jump) {
          A.cue?.('tension');
          await A.sayP(['Little shapes come dancing out of the dark, round and round the statue!', 'One of them bounces right up to you!']);
          return fight(spot.id);
        }
        return;
      }
      if (!night || flags['hookev:moon_duskhollow']) return A.sayP(['The moon statue glows softly, all the way down to its feet.']);
      await A.sayP(['The moon statue glows. Something is dancing in its light again.']);
      const reply = await ask(spot.id, 'dance');
      if (!reply?.jump) return A.sayP(['Your Pokémon are too tired to battle. Heal them first!']);
      return fight(spot.id);
    },
    async cloudTanks(spot) {
      // Route 4 A
      const flags = A.save().flags;
      if (flags['hook:rainstop']) return A.sayP(["Team Harness's cloud tanks, switched off for good.", 'The sky over Route 4 is clear.']);
      await A.sayP([
        'Big humming tanks with a Team Harness badge, sucking the rain out of the clouds and storing it.',
        "So that's why Route 4 is drying up!",
      ]);
      if (!(await A.yesNo('Open the release valve?'))) return;
      const reply = await ask(spot.id, 'valve');
      if (!reply?.jump) return A.sayP(['Your Pokémon are too tired to help. Heal them first!']);
      A.shake(16);
      await A.sayP(['HISSSS! The tanks burst open, and something bursts out with the mist!']);
      return fight(spot.id);
    },
    async tidePool(spot) {
      // Brackwater B
      if (!H.lowTide(A.hour())) return A.sayP(['Waves wash over the rocks by the beach.', 'Folk say the tide goes out in the morning.']);
      if (A.save().flags['hook:tide'] === H.today())
        return A.sayP(["Little crabs scuttle between the pools. You've already had a good look today."]);
      await A.sayP(['The tide is out! The rocks are full of little pools.']);
      if (!(await A.yesNo('Search the tide pools?'))) return;
      const reply = await ask(spot.id, 'search');
      if (!reply) return;
      if (reply.jump) {
        A.shake(8);
        await A.sayP(['SPLASH! Something was hiding in the deepest pool!']);
        return fight(spot.id);
      }
      await A.sayP(['You poke around between the rocks... Something glints!']);
      await announceItem(reply);
    },
    async wrenDen(spot) {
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
      const reply = await ask(spot.id, 'look');
      if (!reply) return;
      await A.sayP(["Under the toys there's a crayon drawing: two kids and their Pokémon, side by side."]);
      await announceItem(reply);
    },
    async windSock(spot) {
      // Corriden A: the wind of the day
      const wind = H.windOf();
      await A.sayP([`The wind sock streams out. Today the wind blows from the ${wind}.`]);
    },
    async kiteMaker(spot, who) {
      // Corriden A: the kite maker
      const wind = H.windOf(),
        type = H.KITE.types[wind],
        typeName = type[0].toUpperCase() + type.slice(1),
        flags = A.save().flags;
      if (flags['hook:kite'] === H.today())
        return A.sayP(['My kites have never flown so well! Come back tomorrow, the wind will have turned.'], who);
      await A.sayP(
        [
          `The wind's from the ${wind} today! Perfect for testing kites.`,
          `Do you have a Flying-type Pokémon that's part ${typeName}-type? Its wings know this wind. I'll pay ₽${H.KITE.pay} for a test flight!`,
        ],
        who,
      );
      if (!A.hasType?.('flying') || !A.hasType?.(type))
        return A.sayP([`No ${typeName}-and-Flying Pokémon with you? Come back when you have one, or when the wind turns.`], who);
      if (!(await A.yesNo('Let your Pokémon fly with the kites?'))) return;
      const reply = await ask(spot.id, 'show');
      if (!reply) return A.sayP(['Hmm, it needs to be one Pokémon that is both Flying and ' + typeName + ' type, and healthy.'], who);
      A.areaJingle?.('item');
      await A.sayP(['Your Pokémon swoops up among the kites. Wonderful!', `{player} got ₽${reply.n} for the test flight!`], who);
    },
    async carvedTree(spot) {
      // Mossgrove A: the carved trees
      const treeIndex = +spot.id.replace(/^carve_mossgrove_/, ''),
        direction = ['east', 'north', 'west'][treeIndex];
      await A.sayP(['An old tree with an arrow cut deep into its bark.', `It points ${direction}.`]);
      const reply = await ask(spot.id, 'read');
      if (!reply) return;
      if (reply.next)
        await A.sayP(
          reply.n === H.CARVED.trees.length
            ? ['Under the arrow, tiny letters: "THE LAST ONE. THE CLEARING IS WHERE THE ARROW ENDS."']
            : [`Under the arrow, tiny letters: "${reply.n} of ${H.CARVED.trees.length}. FOLLOW ME."`],
        );
      else if (reply.n < treeIndex) await A.sayP(['The letters under it are hard to make out. Maybe another carved tree comes first...']);
    },
    async clearing(spot) {
      // ...the hidden clearing
      const flags = A.save().flags;
      if ((+flags['hook:carve'] || 0) < H.CARVED.trees.length)
        return A.sayP(['A thick wall of ferns. Nothing to see here... or is there?']);
      if (flags['hookev:clearing_mossgrove'])
        return A.sayP(["The hidden clearing. Sunlight falls through a gap in the trees. It's very peaceful."]);
      await A.sayP(['The arrows led here. You push through the ferns into a sunny little clearing...']);
      const reply = await ask(spot.id, 'enter');
      if (!reply?.jump) return A.sayP(['Your Pokémon are too tired to battle. Heal them first!']);
      A.shake(6);
      await A.sayP(['Something in the clearing looks up at you!']);
      return fight(spot.id);
    },
    async generator(spot) {
      // Sparkfield A: restart the grid
      const flags = A.save().flags;
      if (flags['hook:gridon']) return A.sayP(['The generator hums happily. Every lamp in Sparkfield is lit.']);
      if (!+flags['hook:grid'])
        await A.sayP([
          'A dead generator. Someone has taped a note to it:',
          '"RESTART: the cool one first, then the jar\'s, the giant\'s last.  -Eli"',
        ]);
      if (!(await A.yesNo('Pull the starter lever?'))) return;
      const reply = await ask(spot.id, 'switch');
      if (!reply) return;
      if (reply.tripped) {
        A.shake(10);
        A.flash(6);
        return A.sayP(['BZZT! KA-CHUNK! The breaker trips and everything goes dark again.', 'Wrong order...']);
      }
      A.flash(4);
      await A.sayP([`Vrrrm... The generator roars to life! (${reply.n} of ${H.GRID.gens.length})`]);
      if (reply.n === H.GRID.gens.length) {
        await A.sayP(['One by one, the lamps across Sparkfield flicker on!']);
        if (reply.jump) {
          A.cue?.('tension');
          A.shake(14);
          await A.sayP(['A coil jar crackles with power... and something jumps out of it!']);
          return fight(spot.id);
        }
      }
    },
    async oldForge(spot) {
      // Ironvale A: the old forge
      const save = A.save(),
        flags = save.flags;
      if (!flags['hook:forge']) {
        await A.sayP([
          "The old foundry's forge. It should be stone cold...",
          'But the ashes are warm, and little scorched footprints lead into it. Someone has been sleeping here!',
        ]);
        if (!A.hasType?.('fire')) return A.sayP(['A Fire-type Pokémon could light it again.']);
        if (!(await A.yesNo('Have your Fire-type Pokémon light the forge?'))) return;
        const reply = await ask(spot.id, 'light');
        if (!reply) return;
        A.flash(10);
        await A.sayP(['WHOOSH! The forge roars back to life!']);
        if (reply.jump) {
          A.shake(12);
          await A.sayP(['Its sleepy guest tumbles out, furious at being woken!']);
          return fight(spot.id);
        }
        return A.sayP(['The forge is hot again. Bring Iron Ore and it can make things.']);
      }
      const ore = save.bag?.ironore || 0,
        recipes = H.FORGE.recipes;
      await A.sayP(['The old forge burns hot.', `You have ${ore} Iron Ore.`]);
      const choice = await A.choose(
        [
          ...recipes.map((recipe) => ({
            label: `${itemName(recipe.make[0])}${recipe.make[1] > 1 ? ` ×${recipe.make[1]}` : ''}`,
            sub: `${recipe.ore} Iron Ore`,
            off: ore < recipe.ore,
          })),
          { label: 'Never mind' },
        ],
        'Make something?',
      );
      if (choice == null || choice >= recipes.length) return;
      if (ore < recipes[choice].ore)
        return A.sayP(['Not enough Iron Ore. Look for glints in Rustvein Mine, Sparkfield and the foundry yard.']);
      const reply = await ask(spot.id, 'smith', { recipe: choice });
      if (!reply) return;
      A.shake(6);
      await A.sayP(['CLANG! CLANG! CLANG!']);
      await announceItem(reply);
    },
    async mushroomRing(spot, how) {
      // Glimmer Glade B: the mushroom ring (how: 'step' when walked into, else A on it)
      const flags = A.save().flags,
        night = H.isNight(H.phaseOf(A.hour())),
        mapId = A.map?.();
      if (H.mirrorOn(flags, mapId))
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
      if (!night || flags['hook:ring'] === H.today()) return null;
      await A.sayP(['The toadstools glow brighter and brighter all around you...']);
      const reply = await ask(spot.id, 'step');
      if (!reply) return A.sayP(['...then fade again.']);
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
      const reply = await ask('ring_glimmerglade', 'fairy');
      if (!reply?.jump) return false;
      fight('ring_glimmerglade');
      return true;
    },
    async frogBoss() {
      // Sourmire B: the frog chorus. The old frog croaks today's tune; its friends on the pads join in, one by one
      const flags = A.save().flags,
        song = H.frogSong(),
        pads = H.FROGS.pads;
      if (flags['hook:frogpath'])
        return A.sayP(['The old frog blinks at you, very pleased.', "Its friends' lily pads still float in a row out to the giant pad."]);
      await A.sayP([
        'A big old frog sits by the pool, its throat bulging.',
        'It croaks a tune, and the frogs on the lily pads round the pool join in...',
      ]);
      for (const padIndex of song) {
        H.ctx.sing = { i: padIndex, until: performance.now() + 650 };
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
      await A.sayP([
        `♪ ${song.map((padIndex) => pads[padIndex].call).join('... ')}! ♪`,
        'The old frog looks at you and waits. Maybe it wants you to sing it back, pad by pad?',
      ]);
    },
    async lilyPad(spot) {
      // ...a singing frog on its lily pad: tap the pads in the tune's order
      const padIndex = +spot.id.replace(/^lily_sourmire_/, ''),
        pad = H.FROGS.pads[padIndex],
        flags = A.save().flags;
      H.ctx.sing = { i: padIndex, until: performance.now() + 650 };
      if (flags['hook:frogpath']) return A.sayP([`The ${pad.col} frog croaks: "${pad.call}!"`, 'The whole pool hums along.']);
      const reply = await ask(spot.id, 'sing');
      if (!reply) return;
      if (reply.wrong) {
        A.shake(4);
        return A.sayP([
          `The ${pad.col} frog croaks: "${pad.call}!"`,
          "The other frogs stop and stare. That wasn't the tune... The pool goes quiet.",
        ]);
      }
      if (!reply.up)
        return A.sayP([
          `The ${pad.col} frog croaks: "${pad.call}!"`,
          `Somewhere across the pool, the old frog croaks back. (${reply.n} of ${H.FROGS.len})`,
        ]);
      await A.sayP([
        `The ${pad.col} frog croaks: "${pad.call}!"`,
        'The old frog throws back its head, and the whole pool bursts into song!',
      ]);
      H.ctx.raise = performance.now();
      A.shake(10);
      A.flash(4);
      await A.sayP(['Lily pads rise from the water, one after another, in a path to the giant pad in the middle of the pool!']);
    },
    async frogKing(spot) {
      // ...the giant pad in the pool: the frogs' big one waits there (once)
      const flags = A.save().flags;
      if (flags['hookev:king_sourmire']) return A.sayP(["A giant lily pad, empty now. The frogs' song drifts across the water."]);
      if (!flags['hook:frogpath'])
        return A.sayP([
          'Out in the pool, a huge golden frog sits on a giant lily pad, eyes shut, as still as a stone.',
          "Maybe the frogs' song would wake it...",
        ]);
      await A.sayP(['A huge golden frog sits on the giant lily pad, humming along with the chorus.', 'It opens one eye...']);
      const reply = await ask(spot.id, 'meet');
      if (!reply?.jump) return A.sayP(['Your Pokémon are too tired to battle. Heal them first!']);
      A.shake(12);
      await A.sayP(['...and leaps at you with a mighty BRRRUM!']);
      return fight(spot.id);
    },
    async bottle(spot) {
      // Route 5 A: a message in a bottle (one washes up each day)
      await A.sayP(["A glass bottle has washed up on the sand. There's a rolled-up note inside!"]);
      if (!(await A.yesNo('Pull out the note and read it?'))) return;
      const reply = await ask(spot.id, 'read');
      if (!reply) return;
      const dig = H.BOTTLE.digs[reply.n];
      if (!dig) return;
      await A.sayP(['The note says:', ...dig.note]);
      await A.sayP(['Something is buried out there... Better go and dig it up today, before the tide covers it again!']);
    },
    async digSpot(spot) {
      // ...and the spot the note points to: dig (once a day)
      await A.sayP(['The sand here has been patted down, as if something was buried underneath.']);
      if (!(await A.yesNo('Dig here?'))) return;
      const reply = await ask(spot.id, 'dig');
      if (!reply) return;
      A.shake(6);
      await A.sayP(['Scoop, scoop, scoop... Your hands hit something hard!']);
      await announceItem(reply);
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
      const reply = await ask('hook_cat', 'follow');
      if (!reply?.open) return;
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
        chimes = H.BELLS.chimes,
        // (bell is not used below)
        bell = H.BELLS.bell;
      await A.sayP(["A rope hangs down the bell tower's side. {player} gives it a pull..."]);
      ringBell();
      await sleep(1100);
      if (A.save().flags['hook:bellgift'] === H.today())
        return A.sayP([
          'BONG... The great bell hums over the town. The chimes stay still.',
          "You played today's tune already. The wind brings a new one tomorrow.",
        ]);
      await A.sayP(['BONG... Across the town, wind chimes answer the bell, one after another...']);
      for (const chimeIndex of tune) {
        ringChime(chimeIndex);
        await sleep(800);
      }
      await sleep(400);
      await A.sayP([
        `♪ ${tune.map((chimeIndex) => chimes[chimeIndex].name).join('... ')} ♪`,
        'Five notes on four chimes. Could you ring the tune back, chime by chime?',
      ]);
    },
    async windChime(spot) {
      // ...a wind chime: ring the tune back in order. The whole tune: the great bell rings on its own, the Wind Keeper's gift
      const chimeIndex = +spot.id.replace(/^chime_mistral_/, ''),
        chime = H.BELLS.chimes[chimeIndex],
        rungLine = `The ${chime.name} chime rings: "${chime.call}!"`;
      ringChime(chimeIndex);
      if (A.save().flags['hook:bellgift'] === H.today()) return A.sayP([rungLine]);
      const reply = await ask(spot.id, 'ring');
      if (!reply) return;
      if (reply.wrong) return A.sayP([rungLine, "Hm... that wasn't the tune. Up on the crag, the great bell falls silent."]);
      if (!reply.done) return A.sayP([rungLine, `Up on the crag, the great bell hums softly. (${reply.step} of ${H.BELLS.len})`]);
      await A.sayP([rungLine, 'The last note of the tune! Up on the crag...']);
      ringBell();
      A.flash(4);
      await sleep(500);
      for (let k = 0; k < 4; k++) {
        ringChime(k);
        await sleep(220);
      }
      ringBell(0.6);
      await A.sayP(['BONG! BONG! The great bell rings out on its own, and every chime in Mistral rings along!']);
      await A.sayP(
        reply.first
          ? [
              'Up in the tower, a window creaks open. The Wind Keeper leans out.',
              '"Fifty years since anyone played the bell\'s tunes on the chimes! The wind will remember you."',
              '"Here. I kept these for whoever played it first."',
            ]
          : ['The Wind Keeper waves from the tower window. "Today\'s tune, played true! A little something, from the wind."'],
        reply.first ? null : 'Wind Keeper',
      );
      await announceItem(reply);
    },
    async bazaar(spot, who) {
      // Thornwick A: Kesi's curio stall, one treasure a day (hooks.js BAZAAR)
      const offer = H.bazaarOffer(),
        save = A.save(),
        speaker = who || 'Kesi',
        id = spot.id || 'hook_bazaar';
      await A.sayP(["Welcome, welcome! Kesi's curios: one treasure a day, and never the same two days running!"], speaker);
      if (save.flags['hook:bazaar'] === H.today())
        return A.sayP(["Today's treasure has already found its owner: you!", "Come back tomorrow. I'll have something new."], speaker);
      const what = offer.jar
          ? "a sealed jar from the deep desert. What's inside? Even I don't know!"
          : `${itemName(offer.item)}${offer.n > 1 ? ` ×${offer.n}` : ''}!`,
        cost = offer.trade ? `${itemName(offer.trade[0])} ×${offer.trade[1]}` : `₽${offer.price}`;
      await A.sayP(
        [`Today I have... ${what}`, offer.trade ? `I don't want money for it. I'll trade it for ${cost}.` : `Yours for ${cost}.`],
        speaker,
      );
      if (offer.trade ? !(save.bag?.[offer.trade[0]] >= offer.trade[1]) : save.money < offer.price)
        return A.sayP(
          [offer.trade ? `Hm, you don't have ${cost}. Find some and come back!` : 'Hm, your purse is a little light. Come back later!'],
          speaker,
        );
      if (!(await A.yesNo(offer.trade ? `Trade ${cost} for it?` : `Buy it for ${cost}?`)))
        return A.sayP(["Ah, maybe tomorrow's treasure will tempt you!"], speaker);
      const reply = await ask(id, 'buy');
      if (!reply) return;
      if (offer.jar) {
        A.shake(4);
        await A.sayP(['You pry the lid off the old jar...']);
      }
      await announceItem(reply);
      await A.sayP(['A fine choice! The desert always gives back.'], speaker);
    },
    async buoyMarshal(spot, who) {
      // Route 6 B: the buoy race (the marshal on the middle island). The page drives it (ow.js buoyRace)
      const flags = A.save().flags,
        course = H.BUOYS,
        best = +flags['hook:buoybest'] || 0,
        tierToday = H.buoyToday(flags),
        tiers = course.tiers;
      await A.sayP(
        [
          "Ahoy! I'm Marisol, and I run the Route 6 buoy race.",
          `Surf round my ${course.buoys.length} buoys in order, then back in through the gate here, between the two buoys.`,
          `Under ${tiers[0].frames / 60} seconds wins Gold, under ${tiers[1].frames / 60} Silver, under ${tiers[2].frames / 60} Bronze. A prize for each, once a day!`,
        ],
        who,
      );
      if (best)
        await A.sayP([`Your best time so far: ${H.raceTime(best)}.${tierToday === 0 ? " And you've won Gold today already!" : ''}`], who);
      if (!A.canField('surf')) return A.sayP(["But you'll need to be able to Surf first. Come back when you can!"], who);
      if (!(await A.yesNo('Race the buoys now?'))) return A.sayP(["Any time! The buoys aren't going anywhere."], who);
      const reply = await ask(spot.id, 'start');
      if (!reply?.go) return;
      const race = await A.buoyRace();
      if (!race) return;
      const result = await ask(spot.id, 'finish', { frames: race.frames });
      if (!result) return A.sayP(['Marisol: "Hm, my stopwatch slipped. Sorry, that one doesn\'t count! Try again?"']);
      A.gameResult({ frames: result.frames, tier: result.tier, best: result.best });
      await A.sayP([
        `Marisol: "${H.raceTime(result.frames)}! ${result.tier >= 0 ? `That's ${tiers[result.tier].name}!` : 'You made it round, but no medal this time.'}${result.best ? ' A new best!' : ''}"`,
        ...(result.tier >= 0 && !result.item ? ['Marisol: "You\'ve had that prize today already. Beat your time for a better one!"'] : []),
      ]);
      await announceItem(result);
      if (result.item2) {
        await A.sayP(['Marisol: "Your first Gold! Here, a little something extra."']);
        await announceItem({ item: result.item2, n: result.n2 });
      }
    },
    async secretFire() {
      return A.sayP(["The secret camp's fire. It smells of pine and spice.", 'You and your Pokémon sit for a while. It feels like home.']);
    },
  };
  return {
    spotAt: (map, tx, ty) =>
      (map.hookSpots || []).find(
        (spot) =>
          ty === spot.y &&
          tx >= spot.x &&
          tx < spot.x + (spot.w || 1) &&
          (!spot.caravan || H.caravanRoute() === map.id) &&
          (spot.id !== 'fire_secret' || A.save().flags['thread:caravan:secret']) &&
          (!spot.when || spot.when(A.save().flags)),
      ),
    spot: (spot) => RUN[spot.run]?.(spot),
    run: (name, ...args) => RUN[name]?.(...args), // (a hook the map starts itself: the cat reaching the garden door)
    stepAt: (map, tx, ty) => (map.hookSpots || []).find((spot) => spot.step && spot.x === tx && spot.y === ty), // (a spot stepping onto runs: the mushroom ring)
    step: (spot) => RUN[spot.run]?.(spot, 'step'),
    mirrorWild: () => RUN.mirrorWild(),
    npc: (npc, who) => RUN[npc.D.hook]?.({ id: npc.id }, who),
  };
}
