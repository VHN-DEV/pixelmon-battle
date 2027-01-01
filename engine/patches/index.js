// Pixelmon Battle's changes to the PB Ranked engine, applied in this order by engine/build.js to engine/pb-ranked/engine.bundle.js.
//
// A patch is { name, summary, prelude?, edits }:
// - prelude: files of readable code put at the top of the engine, before its own code (the patch's helpers and data);
// - edits: [{ find, replace }] in the engine's minified code, each find occurring exactly once when it is applied. They name the
//   engine's minified functions (FDa, Gi2, ...). A new version of the PB Ranked engine first gets the names of the one in
//   engine/pb-ranked/ wherever its code is the same (tools/engine-update/align-names.js); then only the edits in code the site
//   changed need anchoring again (engine/build.js names any find it misses).
//
// To change the engine: add a patch (or edit one) here, never engine/pb-ranked/. The dev server rebuilds the engine on the next load.
const path = require('node:path');

const fileOf = (...parts) => path.join(__dirname, ...parts);

module.exports = [
  {
    name: '01-asterra-rename',
    summary: "The adventure's region is called Asterra, not Hollen: the region's arena flag and fields, and its texts.",
    edits: require('./01-asterra-rename/edits'),
  },
  {
    name: '02-mon-size',
    summary: 'Every Pokémon is drawn at its real height on one scale (1.7 m = 36 px), trainers to match, each as big as the anime draws it (equals alike); every arena has three sizes, and the tallest Pokémon of a ranked battle picks the one it is fought on.',
    prelude: [fileOf('02-mon-size', 'heights.js'), fileOf('02-mon-size', 'prelude.js')],
    edits: require('./02-mon-size/edits'),
  },
  {
    name: '03-held-gimmicks',
    summary: 'Each Pokémon has its own Mega Stone, Orb or Gigantamax, used once (only a stone or an Orb takes the place of its item), and one Gigantamax a trainer; Primal Kyogre / Groudon; any number of legends.',
    prelude: [fileOf('03-held-gimmicks', 'prelude.js')],
    edits: require('./03-held-gimmicks/edits'),
  },
  {
    // Beams: beam-looking moves in PB_BEAMY whose animation only draws (no x5 beam) fire pbBeam, a real beam in their type's colour,
    // when the foe is firing or charging a beam at them (pbFiringAt); a foe already mid such a move that has not hit yet is switched to
    // pbBeam too (pbConvert), and Ice Beam / Dragon Pulse take their "beam" variant then. Otherwise a move keeps its own animation.
    // Clashes (ranked battles, b.rk, only): while a fighter's beam is in a clash (resolveClashes marks its owner pbClashAt), its move runs
    // one tick in three, at most 150 held ticks a move, so a beam struggle lasts up to about 2.5 s longer, as anime struggles drag on.
    // A clash starts where the two beams really meet; its point is pulled to the middle over its first 30 ticks and sways back and
    // forth; both beams are drawn aimed at it; the side offset allowed is 34 (60 to keep a clash going); when it ends the winning beam
    // advances 14 a tick from the clash point. pbClashVis draws the contact point: a white-hot pulsing core in a two-tone bloom, a flare
    // sheet across the beams, crawling arcs, shockwave rings and dust; fire against water or ice sends steam rising (clashFx's own steam
    // rises too).
    name: '04-beam-clash',
    summary: 'Beam-looking moves fire real beams against a beam, and beams that meet clash in a longer back-and-forth struggle.',
    edits: require('./04-beam-clash/edits'),
  },
  {
    // Rayquaza's Dragon Ascent as in the anime: it climbs, an aura runs down its body, it turns and dives straight as a spear with a
    // comet streak, passes through and curves to a stop. Its rules and numbers are the engine's own. See prelude.js.
    name: '05-dragon-ascent',
    summary: "Rayquaza's Dragon Ascent: climb, aura, a spear-straight comet dive through the target, a curving stop.",
    prelude: [fileOf('05-dragon-ascent', 'prelude.js')],
    edits: require('./05-dragon-ascent/edits'),
  },
  {
    name: '06-shiny-forms',
    summary: "A shiny fighter's set of shiny dex ids is kept on it (rkShinyDex), so the forms the page runs show shiny too.",
    edits: require('./06-shiny-forms/edits'),
  },
  {
    // Legendaries' signature moves the engine lacks, in its own procedural style, held by a hidden species, pbLegendMoves, that move
    // pools name ("pbLegendMoves:Secret Sword"): Secret Sword (prelude.js); Glaciate, Diamond Storm, V-create, Oblivion Wing and
    // Thousand Arrows (signature-moves.js); the charged beams and orbs (charge-and-fire.js, beam-moves.js, orb-moves.js); Sunsteel
    // Strike, Behemoth Blade and Bash, Double Iron Bash (strike-moves.js); Seed Flare, Searing Shot, Land's Wrath (burst-moves.js);
    // Geomancy, Tail Glow, Heart Swap, Relic Song (support-moves.js); Hyperspace Hole and Fury (hoopa-moves.js). Also: the engine's
    // Luster Purge gathers its orb at Latios's mouth, and its Doom Desire joins the holder (edits.js).
    name: '07-legend-moves',
    summary: "Legendaries' missing signature moves (Secret Sword, Glaciate, Diamond Storm, V-create, Magma Storm, Lunar Blessing, the storms of the Forces of Nature, Nature's Madness, Ruination, Malignant Chain, Psyblade, Mighty Cleave, Tachyon Cutter, Mystical Power, Jungle Healing, Glacial Lance, Astral Barrage, ...), held by pbLegendMoves; Luster Purge's orb at the mouth.",
    prelude: [
      fileOf('07-legend-moves', 'prelude.js'),
      fileOf('07-legend-moves', 'signature-moves.js'),
      fileOf('07-legend-moves', 'charge-and-fire.js'),
      fileOf('07-legend-moves', 'beam-moves.js'),
      fileOf('07-legend-moves', 'orb-moves.js'),
      fileOf('07-legend-moves', 'strike-moves.js'),
      fileOf('07-legend-moves', 'burst-moves.js'),
      fileOf('07-legend-moves', 'support-moves.js'),
      fileOf('07-legend-moves', 'hoopa-rings.js'),
      fileOf('07-legend-moves', 'hoopa-moves.js'),
      fileOf('07-legend-moves', 'sinnoh-moves.js'),
      fileOf('07-legend-moves', 'storm-moves.js'),
      fileOf('07-legend-moves', 'guardian-moves.js'),
      fileOf('07-legend-moves', 'ruin-moves.js'),
      fileOf('07-legend-moves', 'malignant-chain.js'),
      fileOf('07-legend-moves', 'neon-blades.js'),
      fileOf('07-legend-moves', 'mystical-power.js'),
      fileOf('07-legend-moves', 'jungle-healing.js'),
      fileOf('07-legend-moves', 'calyrex-moves.js'),
    ],
    edits: require('./07-legend-moves/edits'),
  },
  {
    // The recall as in the anime: a beam that snakes out of the ball and snaps straight on the Pokémon, which turns to red light,
    // shrinks and runs back down the beam into the ball. The recall's length and rules are the engine's own. See prelude.js.
    name: '08-recall-beam',
    summary: 'Recall: the red beam snakes out, snaps straight on the Pokémon, and draws it back into the ball as red light.',
    prelude: [fileOf('08-recall-beam', 'prelude.js')],
    edits: require('./08-recall-beam/edits'),
  },
  {
    // Water moves redrawn after pixel-art water effects, their rules and timing kept: Whirlpool rises as a spinning water tornado
    // round the target, bursts at the end, and a low swirl stays round a trapped Pokémon; Surf's wave is the one Lapras
    // rides, right across the view, and its water runs off the arena's floor behind it: puddles stay, Ice freezes them, Fire dries
    // them (floor-water.js). See prelude.js.
    name: '09-water-moves',
    summary: 'Whirlpool: a water tornado rises round the target, bursts, and a low swirl holds a trapped Pokémon. Surf: every Pokémon rides a wave like the one of Lapras, right across the view, its water runs off the floor and leaves puddles that freeze or boil away, and a strong enough Ice move freezes it, so that it shatters.',
    prelude: [fileOf('09-water-moves', 'prelude.js'), fileOf('09-water-moves', 'floor-water.js'), fileOf('09-water-moves', 'frozen-wave.js')],
    edits: require('./09-water-moves/edits'),
  },
  {
    // Projectiles that meet another attack in the air struggle, as in the anime: two balls, or a ball and a beam, stop where they meet
    // and push against each other for about two seconds, swaying; of about equal strength both burst, else the weaker rallies, then
    // the stronger drives through and goes on. The engine's projectile moves report their ball's position (b.threat 'proj');
    // pbResolveOrbClashes, run from the battle's resolveClashes each tick, finds those that meet, holds both users still and plays the
    // struggle out. See prelude.js.
    name: '10-orb-clash',
    summary: 'A projectile meeting a projectile or beam of the other side struggles with it, then both burst or the stronger drives through.',
    prelude: [fileOf('10-orb-clash', 'prelude.js')],
    edits: require('./10-orb-clash/edits'),
  },
  {
    // Common moves the engine lacks, after the anime, held by a hidden species, pbCommonMoves, that move pools name
    // ("pbCommonMoves:Bind"): Growth, Sweet Kiss, Play Nice (prelude.js); Bind, Vise Grip, Rock Throw, Hidden Power and its typed
    // versions, Fairy Wind, Echoed Voice, Struggle Bug, Stored Power (attack-moves.js); Snap Trap (snap-trap.js). Uses patch 07's helpers (pbLm*).
    name: '11-common-moves',
    summary: 'Common moves the engine lacks (Bind, Growth, Hidden Power, Fairy Wind, Sweet Kiss, ...), held by pbCommonMoves.',
    prelude: [fileOf('11-common-moves', 'prelude.js'), fileOf('11-common-moves', 'attack-moves.js'), fileOf('11-common-moves', 'snap-trap.js')],
    edits: require('./11-common-moves/edits'),
  },
  {
    name: '12-ko-freeze-moves',
    summary: 'While a knocked-out Pokémon is being replaced, a move already under way plays on to its end instead of freezing.',
    edits: require('./12-ko-freeze-moves/edits'),
  },
  {
    name: '13-collab-portraits',
    summary: "Ranked species show the Determined / Pain portraits SpriteCollab has supplied since the engine's roster was made; Gigantamax forms, which have a Normal portrait only, show their base form's.",
    prelude: [fileOf('13-collab-portraits', 'prelude.js')],
    edits: require('./13-collab-portraits/edits'),
  },
  {
    name: '14-kyogre-hydro-pump',
    summary: "Ranked Kyogre's Hydro Pump is Kyogre's own (the sea rising round it), not Wailord's; it charges as a whirlpool drawing water in, in front of its mouth, and fires from there.",
    prelude: [fileOf('14-kyogre-hydro-pump', 'prelude.js')],
    edits: require('./14-kyogre-hydro-pump/edits'),
  },
  {
    name: '15-borrowed-aim',
    summary: "Lucario's Flash Cannon and Charizard's Focus Blast, borrowed by species without hands, gather and fire in front of the mouth, their orbs growing steadily; species with hands hold Focus Blast before their palms, not over their faces; Charizard's tail flame shows on Charizard only.",
    prelude: [fileOf('15-borrowed-aim', 'prelude.js')],
    edits: require('./15-borrowed-aim/edits'),
  },
  {
    name: '16-reshiram-flares',
    summary: "Reshiram's Blue Flare (a stream of light-blue fire from its mouth that engulfs the target) and Fusion Flare (an orb of orange fire grown at its mouth and hurled), after the anime: a ring of fire round it, its turbine and marks glowing red on its sprite and fire shooting out of the turbine (purple from a shiny's, as its Black and White sprite burns).",
    prelude: [fileOf('16-reshiram-flares', 'prelude.js')],
    edits: require('./16-reshiram-flares/edits'),
  },
  {
    name: '17-turbine-glow',
    summary: "Reshiram's, Zekrom's and the fused Kyurem's turbines light up on their sprites while they use a move or dash, as in the anime, and dimly all battle, brightest with their signature moves or their partner's; in the colours and places their sprite artists light them, frame by frame the way they face (as they spin, their Idle turned): Reshiram's turbine red, the end of its tail orange (seen from behind, its mouth burning) and its crest's tips; the end of Zekrom's tail light blue with lines of light at its rings (its artist's teal light blue even at rest), and its horn's tip; Black Kyurem's tail and arm blue; White Kyurem's turbine red to gold and the ends of its wings, hair and tail fan red as flame; with a halo round it, electricity crackling over it or embers rising, and specks of light streaming off Zekrom's and Reshiram's tails. Shiny, in their Black and White sprites' colours: Reshiram purple and pink, Zekrom and Black Kyurem green, White Kyurem's flame unchanged. Overdrive comes with the fight: just sent out they rest dark, as their HOME models do (the fused Kyurem's lit parts grey), then light up, the fused Kyurem's tubes growing in loops into its turbine as its sprite artist draws them in its Overdrive (SpriteCollab's Black_Skytemple and White_Skytemple, as its official art and its Black 2 and White 2 sprites have them): Black Kyurem's out of the middle of its back into the ring round its turbine, in his frames and carried over to the rest (its hunched Hurt and its Walk, step by step, drawn by hand in his style), in its Attack, Shoot and Scratch whole all through as its own sprite's artist draws them; White Kyurem's a pair out of the back of each shoulder into the sockets either side of its turbine, crouched in his Overdrive Idle and in his frames that have them, and on its standing frames drawn by hand in his style, arched over its back under its wings, and carried over to the rest (its hunched Hurt and curled-up Sleep drawn on their own), in its Attack, Shoot and Rear Up whole all through as its own sprite's artist draws them (its shiny's ice blue over them as its ice green is); once they faint the light goes out and the tubes draw back. Zekrom's electricity in Fusion Bolt and Bolt Strike (the lightning from its generator, the rings round it, the shell round its body, the streaks along its path and the bursts where it strikes) is drawn in its sprite's pixels too.",
    prelude: [fileOf('17-turbine-glow', 'prelude.js')],
    edits: require('./17-turbine-glow/edits'),
  },
  {
    name: '18-charge-growth',
    summary: "The engine's own moves' gathering orbs grow steadily from a dot to full size through the whole charge, as every gathering orb here does, where they popped in half grown or filled too early.",
    edits: require('./18-charge-growth/edits'),
  },
  {
    name: '19-orb-at-mouth',
    summary: "The engine's own gathering orbs, drawn for one species and borrowed by many, gather where the anime has them on whoever uses the move: a thrown ball between real hands or in front of the mouth, a beam's orb in front of the mouth; never over a head or on a body part the user does not have.",
    prelude: [fileOf('19-orb-at-mouth', 'prelude.js')],
    edits: require('./19-orb-at-mouth/edits'),
  },
  {
    name: '20-battle-cut-ins',
    summary: "Where the page asks for them: the trainers' VS opening (WHO WINS?) at the start of a ranked battle, held until just before FIGHT!, and a cut-in, the Pokémon's portrait in a band sliding in from its side, when it Mega Evolves, Gigantamaxes or uses its signature mechanic or move; in the 2D view and the 3D view's HUD.",
    prelude: [fileOf('20-battle-cut-ins', 'prelude.js')],
    edits: require('./20-battle-cut-ins/edits'),
  },
  {
    name: '21-lugia-moves',
    summary: "Moves Lugia learns in the games and the engine lacks (Tera Blast, Brine, Chilling Water, Ominous Wind, Psychic Noise, Gust, Whirlwind, Scale Shot, Dive, Punishment, Secret Power, Bulldoze, Sky Drop, Telekinesis, Psych Up, Safeguard), drawn with the effects and poses of its Smash sheet, held by pbLugiaMoves.",
    prelude: [
      fileOf('21-lugia-moves', 'prelude.js'),
      fileOf('21-lugia-moves', 'ranged-moves.js'),
      fileOf('21-lugia-moves', 'close-moves.js'),
      fileOf('21-lugia-moves', 'status-moves.js'),
    ],
    edits: require('./21-lugia-moves/edits'),
  },
  {
    name: '22-aegislash-blade',
    summary: "Aegislash is drawn in its Blade Forme while its Stance Change has it there: only its stats changed, its sheets were never loaded.",
    edits: require('./22-aegislash-blade/edits'),
  },
  {
    name: '23-field-water',
    summary: 'On a battle field with water or lava, rock chips sink where they land and a burrow coming up makes it boil, instead of rubble and soil on it.',
    edits: require('./23-field-water/edits'),
  },
  {
    name: '24-basic-attacks',
    summary: "Pokémon whose sheet draws close combat fight up close with it between their moves (Lugia, Shadow Lugia: wing combo, tail sweep, thrust and drop, somersault, headbutts, an icy slam, a breath of wind): beside the foe now and then, and dashing in during the pause after a move, the strike picked by types, height and the room the next move needs; they dash and dodge in poses of their own.",
    prelude: [fileOf('24-basic-attacks', 'prelude.js'), fileOf('24-basic-attacks', 'lugia.js')],
    edits: require('./24-basic-attacks/edits'),
  },
  {
    name: '25-sheet-art',
    summary: "For Pokémon given the art of another sprite sheet: poses cut from it join a Pokémon's own as a battle loads them, for its basic attacks and moves to play (Lugia, Shadow Lugia: the Smash sheet's), and one named Win once it has won; its effects, as an atlas moves draw from.",
    prelude: [fileOf('25-sheet-art', 'prelude.js'), fileOf('25-sheet-art', 'fx-atlas.js')],
    edits: require('./25-sheet-art/edits'),
  },
  {
    name: '26-smart-camera',
    summary: 'Where the page asks for it (2D battles): the camera follows the Pokémon, closing in while they fight close together and pulling back as they part, fly high or are big; a trainer is in the shot only while sending out, calling back or Mega Evolving.',
    prelude: [fileOf('26-smart-camera', 'prelude.js')],
    edits: require('./26-smart-camera/edits'),
  },
  {
    name: '27-hydro-pump-clash',
    summary: "Hydro Pump struggles against a beam it meets whoever uses it: Ludicolo's, Greninja's, Kyogre's and Wailord's jets, until now only drawn, are beams of the engine's too (Pelipper's, the one most Pokémon use, is one of the engine's own since its version of 2026-12-21).",
    prelude: [fileOf('27-hydro-pump-clash', 'prelude.js')],
    edits: require('./27-hydro-pump-clash/edits'),
  },
  {
    name: '28-turn-arena',
    summary: "battle.pbTurnArena(): the arena goes to its other layout (wide or upright) in the middle of a battle, with the Pokémon, the trainers, the marks and the hazards in the matching places: the phone was turned.",
    prelude: [fileOf('28-turn-arena', 'prelude.js')],
    edits: require('./28-turn-arena/edits'),
  },
  {
    name: '29-stand-in-poses',
    summary: 'A Pokémon asked by a borrowed move for a pose it does not have plays the nearest one it has (SpAttack: Shoot, Strike: Attack, RearUp: Charge, ...) instead of standing idle while it fires or strikes.',
    prelude: [fileOf('29-stand-in-poses', 'prelude.js')],
    edits: require('./29-stand-in-poses/edits'),
  },
  {
    name: '30-acted-moves',
    summary: 'In some 97 moves the engine left their user standing in Idle while the attack was still under way (the rocks of Rock Slide, the crack of Earth Power, Amnesia, ...): it gathers strength until the attack comes, and roars while it does.',
    prelude: [fileOf('30-acted-moves', 'prelude.js'), fileOf('30-acted-moves', 'moves.js')],
    edits: require('./30-acted-moves/edits'),
  },
  {
    name: '31-flight',
    summary: 'Pokémon that can fly, most legendaries included, spend a battle in the air and walk when they are knocked down, on Auto and on Manual; each moves through the air in the way of its kind, of which there are seventeen (movement.js; docs/battle/ke-hoach-bay.md).',
    prelude: [fileOf('31-flight', 'prelude.js'), fileOf('31-flight', 'styles.js'), fileOf('31-flight', 'movement.js'), fileOf('31-flight', 'situations.js'), fileOf('31-flight', 'touches.js')],
    edits: require('./31-flight/edits'),
  },
  {
    name: '32-ffa-winner',
    summary: 'A Free-for-all is won by the last trainer with a Pokémon standing, not by the most points (which could name no one).',
    edits: require('./32-ffa-winner/edits'),
  },
  {
    name: '33-fire-blast',
    summary: "The Fire Blast most Pokémon borrow (Moltres's), after the anime: a ball of fire grows in front of the mouth, unfolds into 大 as it flies and bursts open over the target, in soft streaming pixel fire; no ribbons from the paws, no spiked star.",
    prelude: [fileOf('33-fire-blast', 'prelude.js')],
    edits: require('./33-fire-blast/edits'),
  },
  {
    name: '34-living-flames',
    summary: "The Fire moves' flames live: what they draw in fire colours is the fuel of a fire that climbs, sways and burns out in the soft bands of Fire Blast's, instead of outlined tongues, spiked stars and ribbons; a list of moves that stay as drawn.",
    prelude: [fileOf('34-living-flames', 'moves.js'), fileOf('34-living-flames', 'prelude.js')],
    edits: require('./34-living-flames/edits'),
  },
  {
    name: '35-water-shapes',
    summary: 'Water moves drawn as water, each kind with its own shape (jets, streams, waves, splashes), where the engine drew ribbed tubes, thorns and flat strips.',
    prelude: [fileOf('35-water-shapes', 'moves.js'), fileOf('35-water-shapes', 'prelude.js')],
    edits: require('./35-water-shapes/edits'),
  },
  {
    name: '36-distortion-world',
    summary: "Giratina's world opens in place of the arena in the middle of a battle (the engine's own Distortion World, at the arena's size) and closes, the arena coming back as it was.",
    prelude: [fileOf('36-distortion-world', 'prelude.js')],
    edits: require('./36-distortion-world/edits'),
  },
  {
    name: '37-send-out-show',
    summary: "Every Pokémon comes out as in the anime: its ball opens in the air, a red beam runs out of it and the Pokémon takes shape in red light. The opening is staged: each side's in turn, in a close-up with its name below; then the camera pulls back and 3, 2, 1, FIGHT!",
    prelude: [
      fileOf('37-send-out-show', 'prelude.js'),
      fileOf('37-send-out-show', 'ball-kinds.js'),
      fileOf('37-send-out-show', 'poke-ball.js'),
    ],
    edits: require('./37-send-out-show/edits'),
  },
  {
    name: '38-size-logic',
    summary: "A Pokémon's steps, the reach of its moves, its dodges and how far a blow throws it follow its size: a giant takes long slow steps and reaches further, a small one takes short quick ones and has to come close.",
    prelude: [fileOf('38-size-logic', 'moves.js'), fileOf('38-size-logic', 'prelude.js')],
    edits: require('./38-size-logic/edits'),
  },
  {
    name: '39-effect-size',
    summary: "An attack is as big as its user (0.7 to 2.5 times): its drawing, its flight, its lunges and the area it strikes grow together, because the move runs in a space scaled to its user. Field-wide moves and those drawn for a legendary at its real size stay.",
    prelude: [fileOf('39-effect-size', 'moves.js'), fileOf('39-effect-size', 'prelude.js')],
    edits: require('./39-effect-size/edits'),
  },
  {
    name: '40-island-moves',
    summary: "On Royale's island every Pokémon uses its own moves, where the engine gave it another's for one move in eighteen: field-wide ones take the ground round their user, and what is drawn through a layer as large as the arena is seen there.",
    prelude: [fileOf('40-island-moves', 'prelude.js')],
    edits: require('./40-island-moves/edits'),
  },
  {
    name: '41-picture-arenas',
    summary: 'Six more arenas, each one picture by poke2darena.com (used with permission), wide and upright: a grass stadium, a forest clearing, a deck over the sea, a volcano, an ice rink and the ruins of the Unown.',
    prelude: [fileOf('41-picture-arenas', 'prelude.js')],
    edits: require('./41-picture-arenas/edits'),
  },
  {
    name: '42-new-forms',
    summary: "Alola's Totem Pokémon: their species' sheets under a sprite id of their own, so that they are drawn larger.",
    prelude: [fileOf('42-new-forms', 'prelude.js')],
    edits: require('./42-new-forms/edits'),
  },
  {
    name: '43-bold-strikes',
    summary: 'Eight moves most Pokémon borrow are drawn boldly, pixel by pixel: Power Gem as cut crystals, Iron Tail as a blade of steel, Bug Buzz as saw-toothed sound, Seed Bomb, Aqua Tail (Nidoking), Iron Head and Take Down with a prow of parted air, Poison Jab as three spikes of venom.',
    prelude: [fileOf('43-bold-strikes', 'prelude.js')],
    edits: require('./43-bold-strikes/edits'),
  },
  {
    name: '44-quick-sheets',
    summary: 'The sheets of a Pokémon that has no ready-made ones are prepared in workers, several at once, so a battle with such Pokémon is ready by the time its cards have turned, and the page moves on meanwhile.',
    prelude: [fileOf('44-quick-sheets', 'prelude.js')],
    edits: require('./44-quick-sheets/edits'),
  },
  {
    name: '45-lie-down',
    summary: 'A Pokémon that faints lies on the ground at its full size, where the engine pressed those with no Faint animation flat.',
    prelude: [fileOf('45-lie-down', 'prelude.js')],
    edits: require('./45-lie-down/edits'),
  },
  {
    name: '46-uneven-sides',
    summary: 'Up to four trainers split over the two sides any way, 1 against 3 or 3 against 1: empty seats filled, and a place, colours and aiming for the third trainer of a side.',
    prelude: [fileOf('46-uneven-sides', 'prelude.js')],
    edits: require('./46-uneven-sides/edits'),
  },
  {
    name: '47-quick-arenas',
    summary: "A battle's arena is painted sooner, the same to the last pixel: with the browser's own Math functions, and without the stadium floor that the newer arenas painted theirs over.",
    prelude: [fileOf('47-quick-arenas', 'prelude.js')],
    edits: require('./47-quick-arenas/edits'),
  },
  {
    name: '48-field-change',
    summary: "The water arena's field may change in the middle of a battle: meanwhile nobody is sent out, the battle stands still, and the page has the camera and draws over the arena.",
    edits: require('./48-field-change/edits'),
  },
  {
    name: '49-mega-evolution',
    summary: "Mega Evolution as in the anime: strands of light from the Key Stone and the Mega Stone curl out, join and are drawn into the Pokémon, which changes shape as a body of light, then breaks out of it under the Mega symbol; the page's own Mega forms play it too, Rayquaza evolves by itself in streams of its own light, and Kyogre and Groudon have their Primal Reversion as in the games.",
    prelude: ['prelude.js', 'rayquaza.js', 'primal.js'].map((file) => fileOf('49-mega-evolution', file)),
    edits: require('./49-mega-evolution/edits'),
  },
  {
    name: '50-quick-crowd',
    summary: "The stadium's crowd is drawn from pictures of the stands, a few of them painted again each frame, instead of person by person.",
    prelude: [fileOf('50-quick-crowd', 'prelude.js')],
    edits: require('./50-quick-crowd/edits'),
  },
  {
    name: '51-arena-sizes',
    summary: 'Every arena looks right in each of its three sizes: those that set their things at fixed places (the Lumiose Conference, Lumiose City, Lysandre Labs, Silph Co., Cerise Island, the Battle Pyramid, Cyllage Gym) spread them over the bigger floor.',
    prelude: [fileOf('51-arena-sizes', 'prelude.js')],
    edits: require('./51-arena-sizes/edits'),
  },
  {
    name: '52-no-items',
    summary: "In a battle without items (b.pbNoItems, set by the page) a Pikachu's own Light Ball does nothing.",
    edits: require('./52-no-items/edits'),
  },
  {
    name: '53-royale-auto',
    summary: "On Auto your Pokémon plays a Battle Royale as a bot's does (ring, pickups, last circles), and stands aside while you steer it; the tint outside the ring covers a canvas of any shape.",
    edits: require('./53-royale-auto/edits'),
  },
  {
    name: '54-mewtwo-moves',
    summary: "Mewtwo's moves in the art of a Smash-style sheet: its own looks of twenty-one moves it shares with others (Psystrike, Psychic, Shadow Ball, its punches, ...), and three it lacked: Psywave, Teleport and Disable; and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('54-mewtwo-moves', 'prelude.js'),
      fileOf('54-mewtwo-moves', 'ranged-looks.js'),
      fileOf('54-mewtwo-moves', 'close-looks.js'),
      fileOf('54-mewtwo-moves', 'status-looks.js'),
      fileOf('54-mewtwo-moves', 'new-moves.js'),
      fileOf('54-mewtwo-moves', 'basic-attacks.js'),
    ],
    edits: require('./54-mewtwo-moves/edits'),
  },
  {
    name: '55-talonflame-moves',
    summary: "Talonflame's own looks, in the art of a Smash-style sheet, of the moves it shares with others (Brave Bird, Flame Charge, Flare Blitz, ...), and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('55-talonflame-moves', 'prelude.js'),
      fileOf('55-talonflame-moves', 'rush-looks.js'),
      fileOf('55-talonflame-moves', 'fire-looks.js'),
      fileOf('55-talonflame-moves', 'wind-looks.js'),
      fileOf('55-talonflame-moves', 'status-looks.js'),
      fileOf('55-talonflame-moves', 'basic-attacks.js'),
    ],
    edits: [],
  },
  {
    name: '56-pikachu-moves',
    summary: "Pikachu's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Thunderbolt, Volt Tackle, Quick Attack, Iron Tail, ...), and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('56-pikachu-moves', 'prelude.js'),
      fileOf('56-pikachu-moves', 'bolt-looks.js'),
      fileOf('56-pikachu-moves', 'rush-looks.js'),
      fileOf('56-pikachu-moves', 'acted-looks.js'),
      fileOf('56-pikachu-moves', 'basic-attacks.js'),
    ],
    edits: [],
  },
  {
    // What the moves leave on the arena, and what stands there, is matter: the amount of fire, water or ice that reaches it decides what
    // becomes of it (docs/battle/tuong-tac-he.md). ground.js takes the engine's notes of where moves touch the floor and tells the rest.
    name: '57-elements',
    summary: 'Moves act on what is on the arena as real matter: a wave carries the wooden crates off and dashes them to pieces, Fire burns them down, and sets the grass and the dry leaves of an arena alight, water puts it all out, a wind blows a small fire out and fans a big one, bare earth that has drunk enough water is mud, electricity runs through the water that lies there, rain, harsh sunlight and hail have their say in all of it, a wave washes the traps off the floor, fire burns a sticky web, powder or poison gas in the air goes off when a flame touches it, and the pillars that Stone Edge and Avalanche leave stop fire, jets of water and the wave; the computer hides behind them.',
    prelude: [fileOf('57-elements', 'ground.js'), fileOf('57-elements', 'crates.js'), fileOf('57-elements', 'blaze.js'), fileOf('57-elements', 'wind.js'), fileOf('57-elements', 'mud.js'), fileOf('57-elements', 'shock.js'), fileOf('57-elements', 'weather.js'), fileOf('57-elements', 'traps.js'), fileOf('57-elements', 'dust.js'), fileOf('57-elements', 'walls.js'), fileOf('57-elements', 'cover.js')],
    edits: require('./57-elements/edits'),
  },
  {
    name: '58-decidueye-moves',
    summary: "Decidueye's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Spirit Shackle, Leaf Blade, Phantom Force, Frenzy Plant, ...), and one it lacked: Grass Pledge; and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('58-decidueye-moves', 'prelude.js'),
      fileOf('58-decidueye-moves', 'ghost-looks.js'),
      fileOf('58-decidueye-moves', 'grass-looks.js'),
      fileOf('58-decidueye-moves', 'acted-looks.js'),
      fileOf('58-decidueye-moves', 'new-moves.js'),
      fileOf('58-decidueye-moves', 'basic-attacks.js'),
    ],
    edits: require('./58-decidueye-moves/edits'),
  },
  {
    name: '59-blastoise-moves',
    summary: "Blastoise's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Hydro Pump, Hydro Cannon, Ice Beam, Skull Bash, Rapid Spin, ...), and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('59-blastoise-moves', 'prelude.js'),
      fileOf('59-blastoise-moves', 'cannon-looks.js'),
      fileOf('59-blastoise-moves', 'rush-looks.js'),
      fileOf('59-blastoise-moves', 'acted-looks.js'),
      fileOf('59-blastoise-moves', 'basic-attacks.js'),
    ],
    edits: [],
  },
  {
    name: '60-fennekin-moves',
    summary: "Fennekin's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Fire Blast, Flame Charge, Ember, Will-O-Wisp, ...), and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('60-fennekin-moves', 'prelude.js'),
      fileOf('60-fennekin-moves', 'fire-looks.js'),
      fileOf('60-fennekin-moves', 'other-looks.js'),
      fileOf('60-fennekin-moves', 'basic-attacks.js'),
    ],
    edits: require('./60-fennekin-moves/edits'),
  },
  {
    name: '61-braixen-moves',
    summary: "Braixen's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Fire Blast, Flame Charge, Fire Spin, Psyshock, Psybeam, ...), its fire out of the end of its stick, and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('61-braixen-moves', 'prelude.js'),
      fileOf('61-braixen-moves', 'fire-looks.js'),
      fileOf('61-braixen-moves', 'mind-looks.js'),
      fileOf('61-braixen-moves', 'basic-attacks.js'),
    ],
    edits: require('./61-braixen-moves/edits'),
  },
  {
    name: '62-blaziken-moves',
    summary: "Blaziken's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Blaze Kick, Sky Uppercut, Flare Blitz, Blast Burn, Fire Spin, ...), and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('62-blaziken-moves', 'prelude.js'),
      fileOf('62-blaziken-moves', 'rush-looks.js'),
      fileOf('62-blaziken-moves', 'fire-looks.js'),
      fileOf('62-blaziken-moves', 'acted-looks.js'),
      fileOf('62-blaziken-moves', 'basic-attacks.js'),
    ],
    edits: [],
  },
  {
    name: '63-chandelure-moves',
    summary: "Chandelure's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Shadow Ball, Fire Blast, Flare Blitz, Heat Wave, Poltergeist, ...), its fire a ghost's, and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('63-chandelure-moves', 'prelude.js'),
      fileOf('63-chandelure-moves', 'fire-looks.js'),
      fileOf('63-chandelure-moves', 'rush-looks.js'),
      fileOf('63-chandelure-moves', 'ghost-looks.js'),
      fileOf('63-chandelure-moves', 'acted-looks.js'),
      fileOf('63-chandelure-moves', 'basic-attacks.js'),
    ],
    edits: [],
  },
  {
    name: '64-delphox-moves',
    summary: "Delphox's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Mystical Fire, Overheat, Fire Spin, Expanding Force, ...), its fire out of the end of its stick, and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('64-delphox-moves', 'prelude.js'),
      fileOf('64-delphox-moves', 'fire-looks.js'),
      fileOf('64-delphox-moves', 'mind-looks.js'),
      fileOf('64-delphox-moves', 'acted-looks.js'),
      fileOf('64-delphox-moves', 'basic-attacks.js'),
    ],
    edits: require('./64-delphox-moves/edits'),
  },
  {
    name: '65-garchomp-moves',
    summary: "Garchomp's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Dragon Rush, Dragon Claw, Outrage, Dig, Stone Edge, Sand Tomb, Sandstorm, ...), and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('65-garchomp-moves', 'prelude.js'),
      fileOf('65-garchomp-moves', 'dragon-looks.js'),
      fileOf('65-garchomp-moves', 'ground-looks.js'),
      fileOf('65-garchomp-moves', 'acted-looks.js'),
      fileOf('65-garchomp-moves', 'basic-attacks.js'),
    ],
    edits: [],
  },
  {
    name: '66-gengar-moves',
    summary: "Gengar's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Shadow Punch, Shadow Claw, Lick, Phantom Force, Hypnosis, Confuse Ray, Will-O-Wisp, Hex, Scary Face, Taunt, ...), and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('66-gengar-moves', 'prelude.js'),
      fileOf('66-gengar-moves', 'shadow-looks.js'),
      fileOf('66-gengar-moves', 'spook-looks.js'),
      fileOf('66-gengar-moves', 'acted-looks.js'),
      fileOf('66-gengar-moves', 'basic-attacks.js'),
    ],
    edits: [],
  },
  {
    name: '67-even-power',
    summary: "Moves that did not deal the damage their power says: Freeze-Dry counted twice on Water types, Graveler's Rollout climbed to 480, and Overheat, Drill Run and Extrasensory of some Pokémon fell short. A move misses by dice as often whoever uses it (PB_SURE_THROWS: the ones that never do), and attacks that went past a foe standing still strike it.",
    prelude: [fileOf('67-even-power', 'prelude.js')],
    edits: require('./67-even-power/edits'),
  },
  {
    name: '68-lively-hp-bar',
    summary: 'The HP bars at the top: the HP runs out visibly, what a blow took lingers in a light colour, the bar flashes, trembles and springs, the HP lost leaps off it as a number; green to yellow to red, throbbing when low; sparkles when healed.',
    prelude: [fileOf('68-lively-hp-bar', 'prelude.js')],
    edits: require('./68-lively-hp-bar/edits'),
  },
  {
    name: '69-battle-wits',
    summary: "The computer reads the attack that comes at it and answers it in time with what fits: a move that takes it out of reach and strikes from behind, a beam against a beam, Protect, a leap at the last moment, or it wades through what it resists, as Arceus does, up to its foe.",
    prelude: [fileOf('69-battle-wits', 'lets-go.js'), fileOf('69-battle-wits', 'prelude.js')],
    edits: require('./69-battle-wits/edits'),
  },
  {
    name: '70-lugia-looks',
    summary: "Lugia's own looks, in the art and the poses of its Smash-style sheet, of six moves it shares with others: Dragon Rush, Brave Bird, Thunder Wave, Water Pulse, Hurricane and Reflect.",
    prelude: [
      fileOf('70-lugia-looks', 'rush-looks.js'),
      fileOf('70-lugia-looks', 'cast-looks.js'),
      fileOf('70-lugia-looks', 'prelude.js'),
    ],
    edits: [],
  },
  {
    name: '71-mawile-moves',
    summary: "Mawile's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Flash Cannon, Ice Beam, Fairy Wind, Play Rough, Taunt, ...), and its close combat as basic attacks (patch 24).",
    prelude: [
      fileOf('71-mawile-moves', 'prelude.js'),
      fileOf('71-mawile-moves', 'jaw-looks.js'),
      fileOf('71-mawile-moves', 'romp-looks.js'),
      fileOf('71-mawile-moves', 'acted-looks.js'),
      fileOf('71-mawile-moves', 'basic-attacks.js'),
    ],
    edits: [],
  },
  {
    name: '72-battle-header',
    summary: 'The header of a battle: face, name and types, a slanted HP bar with the HP in numbers, ENERGY (how far the moves have recharged), the move last used with its hits, the HP just lost, the teams as faces once seen, and a clock that counts down.',
    prelude: [fileOf('72-battle-header', 'prelude.js')],
    edits: require('./72-battle-header/edits'),
  },
  {
    name: '73-teamwork',
    summary: "Two against two the computer's Pokémon fight as a team: both go for the foe that is nearly beaten, stuck or after a partner in danger, surround it, strike together, and one lays water, powder or the weather out for the other's moves.",
    prelude: [fileOf('73-teamwork', 'prelude.js')],
    edits: require('./73-teamwork/edits'),
  },
  {
    name: '74-energy',
    summary: "ENERGY as a rule of its own (b.pbUsesEnergy, off by default): all of a Pokémon's moves are paid from one pool that fills up again by itself, faster on the bench; Guard and Dodge take a little and give more back when they stop an attack; in the last moment they are perfect: the attacker reels, or one's own next attack is let go in half the time; an attack with all of it hits harder; the computer minds its own and its foe's.",
    prelude: [fileOf('74-energy', 'prelude.js')],
    edits: require('./74-energy/edits'),
  },
  {
    name: '75-new-own-looks',
    summary: "The site's newest looks of old moves (its releases w2 to w4) keep the rules of the move: Dragon Tail drags the foe out, Pin Missile, Iron Tail and Rapid Spin count once, Sandslash's Rollout climbs as Golem's, Ninetales's Heat Wave ends with its last ring, and none misses by dice where the move does not.",
    prelude: [fileOf('75-new-own-looks', 'prelude.js')],
    edits: require('./75-new-own-looks/edits'),
  },
  {
    name: '76-small-views',
    summary: "What takes a piece of the screen and puts it back bent (the shimmer of heat, the rings of a shock, lenses) lands where it was taken from in a view drawn at less than full size too: the move previews, Battle Royale on a phone.",
    edits: require('./76-small-views/edits'),
  },
  {
    name: '77-ways-of-fighting',
    summary: "Each Pokémon of the computer's fights in its own way, by its reach, speed, power and defence against this foe and the HP left: it kites, closes in, darts in and out, presses, duels, or runs and hides while its moves are on their wait. One that dives swims round its foe under the water and bursts out behind it. One that fights from afar waits for its turn behind a rock or a tree. A side that is behind on points takes risks when the time is nearly up.",
    prelude: ['prelude.js', 'ambush.js', 'bold.js'].map((file) => fileOf('77-ways-of-fighting', file)),
    edits: require('./77-ways-of-fighting/edits'),
  },
  {
    name: '78-aimed-moves',
    summary:
      'The player aims a move by dragging from its button: it goes that way at once, strikes who is there or gets in the way, or the ground at the end of its reach; the way is shown on the floor meanwhile, and the computer does not flinch from a move that is aimed past it.',
    prelude: [fileOf('78-aimed-moves', 'prelude.js')],
    edits: require('./78-aimed-moves/edits'),
  },
  {
    name: '79-more-gmax',
    summary: 'The other 23 Pokémon that can Gigantamax do so in the middle of a battle, each with its own G-Max Move: from Meowth and Eevee to Pikachu, Rillaboom, Inteleon and both Urshifu.',
    prelude: ['prelude.js', 'falling.js', 'closing.js', 'striking.js', 'whirling.js', 'fists.js'].map((file) => fileOf('79-more-gmax', file)),
    edits: require('./79-more-gmax/edits'),
  },
  {
    name: '80-lively-pace',
    summary: "Pokémon run instead of strolling: all of them walk faster and get going sooner, one that keeps away runs for it and its foe runs after it, with dust at their heels.",
    prelude: [fileOf('80-lively-pace', 'prelude.js'), fileOf('80-lively-pace', 'air-chase.js')],
    edits: require('./80-lively-pace/edits'),
  },
  {
    name: '81-lugia-fins',
    summary: "The plates on Lugia's back light up while it uses a move, from its tail up to its neck, then pulsing, brightest with Aeroblast; Shadow Lugia's violet, shiny Lugia's red.",
    prelude: [fileOf('81-lugia-fins', 'prelude.js')],
    edits: require('./81-lugia-fins/edits'),
  },
  {
    name: '82-arena-things',
    summary: 'Rocks, blocks of ice, trees, pines, bushes and tall grass stand on the arenas out in the open and on the Grass, Ice and Lava fields, puddles lie there, and moves act on them: they crack and shatter, glow, melt, catch fire, freeze, bend in the wind, are felled, boil off.',
    prelude: ['pictures.js', 'states.js', 'debris.js', 'things.js', 'grass.js', 'puddles.js'].map((file) => fileOf('82-arena-things', file)),
    edits: require('./82-arena-things/edits'),
  },
  {
    name: '83-gather-power',
    summary:
      'With a quarter of its HP or less a Pokémon that the computer leads, or the player on Auto, runs from its foe until its strongest attack is back, by its cooldown or its energy, and turns round with it, once a battle; light in the colour of the attack streams into it meanwhile.',
    prelude: [fileOf('83-gather-power', 'prelude.js')],
    edits: require('./83-gather-power/edits'),
  },
  {
    name: '84-rayquaza-flight',
    summary: "Rayquaza flies stretched out, its long body waving behind its head as in the anime, and waits with its neck up and the body swaying below, where its sheets have it coiled up in a lump; up close it bites and whips its tail round. Its Twister is the one of the film: it circles in black clouds, its whiskers golden lightning, and a whirlwind comes down from them.",
    prelude: ['body.js', 'flight.js', 'mega.js', 'basic-attacks.js', 'storm.js', 'twister.js'].map((file) => fileOf('84-rayquaza-flight', file)),
    edits: require('./84-rayquaza-flight/edits'),
  },
  {
    name: '85-beam-tails',
    summary: 'What is left of a beam that is over fades at the mouth of the Pokémon that fired it, also when that one is thrown back or walks off, where it stood behind in the arena.',
    prelude: [fileOf('85-beam-tails', 'prelude.js')],
    edits: require('./85-beam-tails/edits'),
  },
  {
    name: '86-absol-moves',
    summary: "Absol's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Slash, Iron Tail, Aerial Ace, Air Slash, Stone Edge, Future Sight, ...), and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'body-looks.js', 'horn-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('86-absol-moves', file)),
    edits: [],
  },
  {
    name: '87-corviknight-moves',
    summary: "Corviknight's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Flash Cannon, Steel Beam, Air Slash, Take Down, Aerial Ace, Hurricane, ...), and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'cast-looks.js', 'rush-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('87-corviknight-moves', file)),
    edits: [],
  },
  {
    name: '88-primal-markings',
    summary: "The markings on Primal Groudon and Primal Kyogre light up while they use a move, brightest with Precipice Blades and Origin Pulse, with light round them.",
    prelude: [fileOf('88-primal-markings', 'prelude.js')],
    edits: require('./88-primal-markings/edits'),
  },
  {
    name: '89-gardevoir-moves',
    summary: "Gardevoir's own looks, in the art and the poses of four Smash-style sheets, of the moves it shares with others (Moonblast, Psyshock, Magical Leaf, Shadow Ball, Hypnosis, Future Sight, Disarming Voice, ...), and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'cast-looks.js', 'night-looks.js', 'light-looks.js', 'mind-looks.js', 'learned-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('89-gardevoir-moves', file)),
    edits: [],
  },
  {
    name: '90-weather-trio-poses',
    summary: "Primal Groudon and Primal Kyogre strike and breathe in the poses of Jhony Ryu's sheets, and fight up close with them.",
    prelude: ['acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('90-weather-trio-poses', file)),
    edits: [],
  },
  {
    name: '91-typhlosion-moves',
    summary: "Typhlosion's and Hisuian Typhlosion's own looks, in the art and the poses of two Smash-style sheets, of the moves they share with others (Eruption, Overheat, Lava Plume, Blast Burn, Flame Wheel, Flare Blitz, Focus Punch, Infernal Parade, Shadow Ball, ...), and two they lacked: Incinerate and Inferno; and their close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'fire-looks.js', 'rush-looks.js', 'ghost-looks.js', 'acted-looks.js', 'new-moves.js', 'basic-attacks.js'].map((file) => fileOf('91-typhlosion-moves', file)),
    edits: require('./91-typhlosion-moves/edits'),
  },
  {
    name: '92-legends-aura',
    summary: "The power of legendary Pokémon shows round their bodies all the time, as in the anime: flames, bolts, cold air and a dark aura on the birds and Galarian Moltres, lightning in Raikou's thundercloud, smoke and fire off Entei's back, an aurora off Suicune's mane, the wind round Lugia and violet darkness round Shadow Lugia, golden light and a rainbow behind Ho-Oh, the sea and rain round Kyogre, harsh sunlight on Groudon and lava that spills out ahead of it, cools behind it and burns who stands in it, the winds along Rayquaza's body, a clock behind Dialga, rents in space round Palkia, shadows off Giratina, rays and the Plates round Arceus, fire off Reshiram, lightning over Zekrom, frost round Kyurem, flowers round Xerneas, life flowing to Yveltal, cells of light round Zygarde, a sun behind Solgaleo, night round Lunala, broken light off Necrozma, mist and the light of sword and shield round Zacian and Zamazenta, a red storm over Eternatus, fields that bloom under Calyrex and lances of ice behind its Ice Rider, the sun and the pulse of Koraidon, the engine and the electric field of Miraidon, the fire of the mind round Mew and Mewtwo, flowers under Celebi, falling stars round Jirachi, an aurora behind Deoxys, split ground under Regigigas, a V of fire over Victini, blades of light on the Swords of Justice, the notes of Meloetta, the diamonds of Diancie, the rings of Hoopa, steam off Volcanion, the Soul-Heart of Magearna, the crystals of Terapagos, magma under Heatran, the crescent moon behind Cresselia, the shadow under Darkrai, the light that breaks in the down of Latias and Latios, the whirlwind under Tornadus, the lightning of Thundurus, the grain that grows under Landorus, the petals and hearts round Enamorus, the terrains of the four Tapu, the ruin round Wo-Chien, Chien-Pao, Ting-Lu and Chi-Yu, the powers of Ogerpon's masks, the toxic chain round Pecharunt, the sun of the past and the neon of the future on the legendary Paradox Pokémon, the stones, the cold, the steel, the lightning and the dragon energy of the five titans, the cold of Glastrier, the dark flames of Spectrier, the fury and the water of Urshifu, the jungle round Zarude, and the rings that run out under Uxie, Mesprit and Azelf; stronger in a move, when the gems of Dialga and Palkia blaze.",
    prelude: ['prelude.js', 'drawing.js', 'looks.js', 'lava.js', 'rainbow.js', 'creation.js', 'tao.js', 'kalos.js', 'alola.js', 'galar.js', 'paldea.js', 'mythical.js', 'unova.js', 'sinnoh.js', 'eon.js', 'forces.js', 'tapu.js', 'ruin.js', 'kitakami.js', 'paradox.js', 'titans.js', 'crown.js', 'lakes.js'].map((file) => fileOf('92-legends-aura', file)),
    edits: require('./92-legends-aura/edits'),
  },
  {
    name: '93-zoroark-moves',
    summary: "Zoroark's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others (Night Slash, Shadow Claw, Dark Pulse, Night Daze, ...), its illusions among them: it turns into Entei for Flamethrower, Raikou for Thunderbolt and Suicune for Rain Dance, and leaves a doll in its place in Counter and Substitute; Fury Swipes, which it lacked; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'night-looks.js', 'illusion-looks.js', 'acted-looks.js', 'new-moves.js', 'basic-attacks.js'].map((file) => fileOf('93-zoroark-moves', file)),
    edits: require('./93-zoroark-moves/edits'),
  },
  {
    name: '94-quick-readers',
    summary: "The engine reads the frame shown, to find a Pokémon's eyes, horns or flames in it, from a canvas made for reading: from one on the graphics card the game waited for it at every new frame, and stuttered.",
    prelude: [],
    edits: require('./94-quick-readers/edits'),
  },
  {
    name: '95-zeraora-moves',
    summary: "Zeraora's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Plasma Fists as in the 21st film, Thunder, Discharge, Volt Switch and the rest of its lightning, white with an edge of light blue; Fury Swipes, which it lacked; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'fist-looks.js', 'bolt-looks.js', 'acted-looks.js', 'recolour.js', 'blue-ink.js', 'aura.js', 'basic-attacks.js'].map((file) => fileOf('95-zeraora-moves', file)),
    edits: require('./95-zeraora-moves/edits'),
  },
  {
    name: '96-brawlers',
    summary: "Some Pokémon fight with their bodies between their moves, as in the anime: twelve more, Lucario, Machamp, Hawlucha and Incineroar among them, strike with fists, feet, horn or tail in their own sprites' poses (patch 24-basic-attacks), and two that fight so box when they meet: they block, fist meets fist, and the last blow gets through, or is caught and its owner thrown. They swat a ball that is not too strong for them out of the air, and those that grapple catch a foe that comes at them with a blow of its own.",
    prelude: ['prelude.js', 'bout.js', 'parries.js'].map((file) => fileOf('96-brawlers', file)),
    edits: require('./96-brawlers/edits'),
  },
  {
    name: '97-lucario-moves',
    summary: "Lucario acts out its moves in the poses of a Smash-style sheet: it gathers a ball between its paws, at its hip or, a large one such as its Aura Sphere, before it, and thrusts it out with both palms, fires its beams from its paws, beckons its foes in Follow Me and Counter; and it has the close combat of that sheet as basic attacks (patch 24).",
    prelude: ['prelude.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('97-lucario-moves', file)),
    edits: [],
  },
  {
    name: '98-iron-valiant-moves',
    summary: "Iron Valiant's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Night Slash with a dark wind along the ground, Aerial Ace that cuts on the way up and on the way down under a curtain of light, Thunderbolt out of the tip of its glaive, Moonblast struck off by it, a Protect of hexagons and more; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'blade-looks.js', 'mind-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('98-iron-valiant-moves', file)),
    edits: [],
  },
  {
    name: '99-lasting-damage',
    summary: "What moves do to an arena's floor stays until the battle ends: scorch marks, cracks and craters no longer fade, the arenas no longer wipe off their own marks, and broken stone and felled trees lie where they fell; only what dries, melts or shines goes.",
    prelude: [fileOf('99-lasting-damage', 'prelude.js')],
    edits: require('./99-lasting-damage/edits'),
  },
  {
    name: '100-tinkaton-moves',
    summary: "Tinkaton's own looks, in the art and the poses of a Smash-style sheet, of moves it has: Smack Down, a rock struck into the sky with its hammer, and wind and smoke round its Gigaton Hammer; Fairy Wind, which it lacked, a pink whirlwind; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'hammer-looks.js', 'fairy-wind.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('100-tinkaton-moves', file)),
    edits: [],
  },
  {
    name: '101-origin-pulse',
    summary: "Kyogre's Origin Pulse fires broad beams of white and cyan light that widen as they go, as in the anime, where the engine drew thin lines, and its last wave leaves a crater under whom it strikes.",
    prelude: [fileOf('101-origin-pulse', 'prelude.js')],
    edits: require('./101-origin-pulse/edits'),
  },
  {
    name: '102-scolipede-moves',
    summary: "Scolipede's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Toxic, a stream out of its mouth with rings of light round it, brown Sludge Bombs, Venoshock, Pin Missile and Rock Tomb out of its horns, Swords Dance, Iron Tail and Protect; Poison Tail, which it lacked; its other moves in the sheet's poses, Rollout as a wheel; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'venom-looks.js', 'horn-looks.js', 'tail-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('102-scolipede-moves', file)),
    edits: require('./102-scolipede-moves/edits'),
  },
  {
    name: '103-lopunny-moves',
    summary: "Lopunny's own looks, in the art and the poses of two Smash-style sheets, of moves it has: Charm, a heart blown off its paw, earth and air where it leaps off for Bounce, its foot flashing as it kicks; Attract, which it lacked, hearts that circle the foe until it falls in love; its other moves in the sheets' poses; and its close combat, its ears and its feet, as basic attacks (patch 24).",
    prelude: ['prelude.js', 'heart-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('103-lopunny-moves', file)),
    edits: require('./103-lopunny-moves/edits'),
  },
  {
    name: '104-focus-punch',
    summary: "Focus Punch is thrown with the user's own fist, light-blue light gathering in it as in the anime, where 330 Pokémon grew Breloom's green arm and 12 swung Hypno's pendulum; those two keep theirs.",
    prelude: [fileOf('104-focus-punch', 'prelude.js')],
    edits: require('./104-focus-punch/edits'),
  },
  {
    name: '105-told-stats',
    summary: "A Pokémon fights with the base stats and the weight on its card: Lucario, its Mega form, Gourgeist and Mega Gyarados had others, and Kyogre, Groudon and Rayquaza no weight.",
    prelude: [],
    edits: require('./105-told-stats/edits'),
  },
  {
    name: '106-meowscarada-moves',
    summary: "Meowscarada's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Flower Trick with bombs of flowers round the foe, a river of glowing leaves for Magical Leaf, Petal Blizzard, Dark Pulse in rings like flowers, Foul Play and Thunder Punch with a flower of power in its paw, Night Slash and Quick Attack; Tera Blast, which it lacked; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'leaf-looks.js', 'paw-looks.js', 'light-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('106-meowscarada-moves', file)),
    edits: require('./106-meowscarada-moves/edits'),
  },
  {
    name: '107-more-abilities',
    summary: 'The 84 abilities that Pokémon have on their cards and that did nothing in battle: Sweet Veil, Shed Skin, Rivalry, Dark Aura, the Surge abilities, Aftermath and others, as in the games.',
    prelude: ['prelude.js', 'guards.js', 'strength.js', 'on-the-field.js', 'after-blows.js'].map((file) => fileOf('107-more-abilities', file)),
    edits: require('./107-more-abilities/edits'),
  },
  {
    name: '108-incineroar-moves',
    summary: "Incineroar's own looks, in the poses of a Smash-style sheet, of the moves it shares with others: Darkest Lariat as a red blur under a blazing disc, Take Down out of the ropes of a ring, a magenta Throat Chop, Bulk Up in white light, Taunt with a red target on the foe; its fire shoots out of its belt; its other moves in the sheet's poses, Cross Chop with a golden cross; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'ring-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('108-incineroar-moves', file)),
    edits: [],
  },
  {
    name: '109-luxray-moves',
    summary: "Luxray's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Spark in a ball of light-blue lightning, Wild Charge in a golden one, Shock Wave with a star at its head, Rising Voltage in pillars out of the ground, a net of lightning for Electroweb, Thunderbolt, Thunder, Discharge, Electro Ball and Thunder Wave; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'rush-looks.js', 'bolt-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('109-luxray-moves', file)),
    edits: [],
  },
  {
    name: '110-purrloin-moves',
    summary: "Purrloin's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Night Slash in magenta, Shadow Claw, Fury Swipes, Fake Out with two pink hands, Sucker Punch, Fake Tears in fountains, Taunt with its loot, Sand Attack, Dark Pulse in rings that open, Play Rough, Charm and Attract; Thief and Assist, which the engine lacked; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'claw-looks.js', 'trick-looks.js', 'new-moves.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('110-purrloin-moves', file)),
    edits: require('./110-purrloin-moves/edits'),
  },
  {
    name: '111-snorlax-moves',
    summary: "Snorlax's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Body Slam always as a belly flop out of a leap, Rollout as a whirl, Yawn in pink bubbles, Rest in a ring of light, Swallow with a berry; Pulverizing Pancake, its Z-Move, Mega Punch, Mega Kick (all others who can learn it have the same kick) and Snore, which it lacked; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'body-looks.js', 'pancake.js', 'punch-kick-snore.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('111-snorlax-moves', file)),
    edits: require('./111-snorlax-moves/edits'),
  },
  {
    name: '112-own-jaws-and-arms',
    summary: "Crunch, Hammer Arm and Water Gun without a body part of the Pokémon the engine drew them for: jaws of dark energy with magenta edges instead of Brute Bonnet's red cap, the user's own arm in white light instead of Darmanitan's orange one, no float of Buizel's round the neck.",
    prelude: [fileOf('112-own-jaws-and-arms', 'prelude.js')],
    edits: require('./112-own-jaws-and-arms/edits'),
  },
  {
    name: '113-snivy-moves',
    summary: "Snivy's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Vine Whip with two vines out of its shoulders, Leaf Blade and Leaf Storm with the leaf of its tail, Leech Seed, Energy Ball, Grass Pledge, Attract, Taunt and Protect (Servine and Serperior share Vine Whip and Leaf Storm, the lines of Bulbasaur, Chikorita, Bellsprout and Tangela Vine Whip); Leaf Tornado and Wrap, which the engine lacked; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'vine-looks.js', 'leaf-looks.js', 'new-moves.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('113-snivy-moves', file)),
    edits: require('./113-snivy-moves/edits'),
  },
  {
    name: '114-eevee-moves',
    summary: "Eevee's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Swift off its tail, Refresh, Take Down in a comet of light, Hyper Beam, Reflect, rocks round it in Dig; Extreme Evoboost, Last Resort, Baby-Doll Eyes, Helping Hand and Copycat, which the engine lacked; its other moves in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'tail-looks.js', 'body-looks.js', 'last-moves.js', 'helping-moves.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('114-eevee-moves', file)),
    edits: require('./114-eevee-moves/edits'),
  },
  {
    name: '115-meowth-moves',
    summary: "Meowth's own looks, Kanto's and Alola's, in the art and the poses of two Smash-style sheets, of the moves it shares with others: Pay Day with coins it throws, Fury Swipes, Taunt, Night Slash and Shadow Claw in lines of light; Screech and Fling (three bombs out of Team Rocket's balloon), which the engine lacked; its other moves in the sheets' poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'tricks.js', 'new-moves.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('115-meowth-moves', file)),
    edits: require('./115-meowth-moves/edits'),
  },
  {
    name: '116-machamp-moves',
    summary: "Machamp's own looks, in the art and the poses of two Smash-style sheets, of the moves it shares with others: Karate Chop, Cross Chop, Dynamic Punch, the fire, ice and thunder punches, Close Combat, Focus Energy, Superpower and Smack Down; Submission, Low Sweep and Vital Throw, which the engine lacked; its other moves in the sheets' poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'fist-looks.js', 'strength-looks.js', 'new-moves.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('116-machamp-moves', file)),
    edits: require('./116-machamp-moves/edits'),
  },
  {
    name: '117-reuniclus-moves',
    summary: "Reuniclus's own looks, in the art and the poses of a Smash-style sheet, of the moves it shares with others: Shadow Ball and Psybeam as in the anime, Psychic, a golden Focus Blast that it punches away, Thunder that strikes into it first, Future Sight closing round the foe, Strength slamming it on either side, Dizzy Punch, its loaded fist in Thunder, Ice and Fire Punch; its other moves acted out in the sheet's poses, and its close combat, with a slam for a foe it catches (patches 54 and 24)",
    prelude: ['prelude.js', 'mind-looks.js', 'fist-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('117-reuniclus-moves', file)),
    edits: [],
  },
  {
    name: '118-own-strength',
    summary: "Strength, Superpower, Focus Energy, Headbutt, High Horsepower, Fake Out and Sandstorm without what belongs to the Pokémon the engine drew them for (Poliwrath's swirl, Regice's ice, Inteleon's sight, Bayleef's leaves, Rillaboom's grass, Ludicolo's hands, Dugtrio's heads): everybody else stands in light, its edge shining, or in the whirling sand, as in the anime.",
    prelude: [fileOf('118-own-strength', 'prelude.js'), fileOf('118-own-strength', 'sandstorm.js')],
    edits: require('./118-own-strength/edits'),
  },
  {
    name: '119-shadow-lugia',
    summary: "Shadow Lugia's own moves (Pokemon XD): Shadow Blast, a cone of light with blades of darkness whirling round it, and Shadow Storm, a dark tornado that rolls over the arena; and both Lugias light up in Recover and act out moves they share in the poses of XxAlexsmashxX's sheet, seen from the front.",
    prelude: ['prelude.js', 'shadow-blast.js', 'shadow-storm.js', 'recover.js', 'acted-looks.js'].map((file) => fileOf('119-shadow-lugia', file)),
    edits: require('./119-shadow-lugia/edits'),
  },
  {
    name: '120-salazzle-moves',
    summary: "Salazzle's and Salandit's own looks of moves they share with others, in the art of a Smash-style sheet: Toxic and Venoshock as Scolipede's (patch 102), Cross Poison in crescents of venom; and Venom Drench, which the engine lacked: a cloud that rains venom.",
    prelude: [fileOf('120-salazzle-moves', 'prelude.js')],
    edits: require('./120-salazzle-moves/edits'),
  },
  {
    name: '121-gecqua-moves',
    summary: "Gecqua's own looks of the moves it has, in the effects and poses of XxAlexsmashxX's Smash-style sheet: Water Pulse as a springy ball off its tail, jets from its mouth, the wave of its Aqua Jet; and its basic attacks. No move of its own yet: its games come out in 2027.",
    prelude: ['prelude.js', 'water-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('121-gecqua-moves', file)),
    edits: [],
  },
  {
    name: '122-sceptile-moves',
    summary: "Sceptile's own looks, in the art and the poses of a sheet in the style of Super Smash Flash 2, of moves it shares with others: Leaf Blade (Mega Sceptile's with two blades), Trailblaze, Solar Blade, Leech Seed, and Dragon Pulse as a dragon of light; its other moves acted out in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'leaf-looks.js', 'sun-looks.js', 'dragon-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('122-sceptile-moves', file)),
    edits: [],
  },
  {
    name: '123-thunder-moves',
    summary: "Three moves of Electric Pokémon that the engine lacked, in the lightning of a Smash-style sheet: Thunder Cage, Regieleki's own, that shuts its target in a net of lightning; Wildbolt Storm, Thundurus's own, a dark whirlwind the lightning strikes into; Eerie Impulse, waves of electricity that lower the target's Sp. Atk by two stages.",
    prelude: [fileOf('123-thunder-moves', 'prelude.js')],
    edits: require('./123-thunder-moves/edits'),
  },
  {
    name: '124-waiting-stance',
    summary: "A Pokémon that waits to be struck, in Counter, Mirror Coat and Metal Burst, stands in a guard of its own, its edge shining silver: in its shell, rolled up, its fists or palms up, its arms crossed. Until now everybody waited in the pose it gathers power in. Metal Burst throws back lumps of steel in a blue glow, as in the anime, and no longer hides its user behind two swords.",
    prelude: ['prelude.js', 'metal-burst.js'].map((file) => fileOf('124-waiting-stance', file)),
    edits: require('./124-waiting-stance/edits'),
  },
  {
    name: '125-hypno-moves',
    summary: "Hypno's own looks of moves it shares with others, in the art and the poses of XxAlexsmashxX's Smash-style sheet: Hypnosis in rings out of its pendulum, Expanding Force as a lotus of light, Psycho Cut off the edge of its hand, its mind whirling round its head in Zen Headbutt; its other moves acted out in the sheet's poses; and its close combat as basic attacks (patch 24).",
    prelude: ['prelude.js', 'mind-looks.js', 'blow-looks.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('125-hypno-moves', file)),
    edits: [],
  },
  {
    name: '126-genesect-moves',
    summary: "Genesect's own looks of moves it shares with others, in the art and the poses of XxAlexsmashxX's Smash-style sheet: Techno Blast in the colours the film gives it with each Drive, Energy Ball and Flash Cannon out of its cannon; its other moves acted out in the sheet's poses, folded up as it flies; its close combat as basic attacks (patch 24); and Magnet Bomb, which the engine lacked, for all that learn it.",
    prelude: ['prelude.js', 'cannon-looks.js', 'magnet-bomb.js', 'acted-looks.js', 'basic-attacks.js'].map((file) => fileOf('126-genesect-moves', file)),
    edits: require('./126-genesect-moves/edits'),
  },
  {
    name: '127-floragato-moves',
    summary: "Floragato's flower on its vine, in the art of a sheet by Fizzno1998: the bomb of its Seed Bomb and its basic attacks; and leaves as in the anime: Leafage, a stream of them for Sprigatito's line and large ones from both sides for Rowlet's, and Magical Leaf, a ribbon of light for Sprigatito and Floragato.",
    prelude: ['prelude.js', 'leaf-looks.js', 'flower-looks.js'].map((file) => fileOf('127-floragato-moves', file)),
    edits: require('./127-floragato-moves/edits'),
  },
  {
    name: '128-ivy-cudgel',
    summary: "Ivy Cudgel in the colours of the mask Ogerpon wears, as its cudgel has in the games: blue with the Wellspring Mask, red and gold with the Hearthflame Mask, grey with the Cornerstone Mask, Terastallized or not. Until now it was green whatever the mask.",
    prelude: [fileOf('128-ivy-cudgel', 'prelude.js')],
    edits: require('./128-ivy-cudgel/edits'),
  },
  {
    name: '129-sharp-views',
    summary: "A battle's picture may have any number of pixels: the canvas is given the screen's own, so nothing is stretched and every pixel is sharp, on a phone with many as on a small window. What takes a piece of the screen and puts it back (Trick Room, Light of Ruin, the scenes of Dialga and Palkia) takes the right one at every size.",
    prelude: [fileOf('129-sharp-views', 'prelude.js')],
    edits: require('./129-sharp-views/edits'),
  },
  {
    name: '130-let-sheets-go',
    summary: 'The sheets of Pokémon that no battle needs any more are let go of when the page sets up the next one: they stayed for good, more with every battle.',
    prelude: [fileOf('130-let-sheets-go', 'prelude.js')],
    edits: require('./130-let-sheets-go/edits'),
  },
  {
    name: '131-quick-arenas',
    summary: 'The three arenas that took four to seven times as long to draw as the others, the Distortion World, the Temple of Sinnoh and Sootopolis City, take a fraction of it: what is out of the picture is left out, and their water and the rift are drawn in a cheaper way, looking as they did.',
    prelude: [fileOf('131-quick-arenas', 'prelude.js')],
    edits: require('./131-quick-arenas/edits'),
  },
  {
    name: '132-called-by-name',
    summary: "The trainers call their Pokémon by their names, Mr. Mime, Ho-Oh, Zapdos, where the engine made Mr. mime, Ho-oh and Zygarde (mega) of them, and the battle's texts say YOUR LAST POKÉMON of yours.",
    prelude: [fileOf('132-called-by-name', 'prelude.js')],
    edits: require('./132-called-by-name/edits'),
  },
  {
    name: '133-own-tally',
    summary: "What each Pokémon did in a battle is counted on the fighter itself, not by name: two of a species, or a regional form, have their own numbers on the board after it.",
    prelude: [fileOf('133-own-tally', 'prelude.js')],
    edits: require('./133-own-tally/edits'),
  },
  {
    name: '134-whole-pictures',
    summary: "A drawing that fails spoils one picture, not the rest of the battle: each starts on a clean canvas. And the drawings that did fail no longer do: Wailord's Surf by a small Pokémon, Smack Down by a giant.",
    prelude: [fileOf('134-whole-pictures', 'prelude.js')],
    edits: require('./134-whole-pictures/edits'),
  },
  {
    name: '135-regi-looks',
    summary: "Fifteen moves of Regirock, Regice, Registeel, Regieleki, Regidrago and Regigigas in the looks the site drew for them, with the numbers they had: Regirock's Stone Edge, Earthquake, Ancient Power, Hammer Arm and Focus Punch in its own orange rock, Regieleki's Thunderbolt and Agility, Regidrago's Draco Meteor, Dragon Claw and Dragon Dance, ...",
    prelude: [fileOf('135-regi-looks', 'prelude.js')],
    edits: require('./135-regi-looks/edits'),
  },
];
