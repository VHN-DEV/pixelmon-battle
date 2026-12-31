// Engine patch 31-flight: the way each Pokémon that flies or floats moves through the air, seventeen of them. Not every one flies like a
// bird: a dragonfly stops dead and darts off sideways, a balloon goes where the wind takes it, a magnet runs along straight lines.
// What each way looks like, and what it rests on (Pokédex, animals, anime): docs/battle/ke-hoach-bay.md, 3 to 5.
// Every Pokémon that takes to the air must be here (tests/patches/flight-styles.test.js names the one that is missing).

/** Style by National Pokédex number, or by sprite id for a form that moves another way than the others of its species. */
var PB_FLIGHT_STYLES = new Map(
  Object.entries({
    // Birds of prey and winged dragons: Charizard, Pidgeotto, Pidgeot, Fearow, Aerodactyl, Dragonite, Skarmory, Swellow, Flygon, Salamence,
    // Staravia, Staraptor, Honchkrow, Tranquill, Unfezant, Archeops, Braviary, Mandibuzz, Hydreigon, Talonflame, Noivern, Corviknight,
    // Kilowattrel, Bombirdier, Iron Jugulis, Therian Tornadus
    hunter: [
      6,
      17,
      18,
      22,
      142,
      149,
      227,
      277,
      330,
      373,
      397,
      398,
      430,
      520,
      521,
      567,
      628,
      630,
      635,
      663,
      715,
      823,
      941,
      962,
      993,
      '0641-0001',
    ],
    // Noctowl, Togetic, Xatu, Gligar, Wingull, Pelipper, Altaria, Tropius, Togekiss, Gliscor, Swanna, Emolga, Rowlet, Dartrix, Cramorant,
    // Flamigo, Fezandipiti
    glider: [164, 176, 178, 207, 278, 279, 334, 357, 468, 472, 581, 587, 722, 723, 845, 973, 1016],
    // Pidgey, Spearow, Hoothoot, Murkrow, Taillow, Swablu, Starly, Chatot, Pidove, Ducklett, Rufflet, Fletchling, Fletchinder, Pikipek,
    // Trumbeak, Toucannon, Oricorio, Rookidee, Corvisquire, Squawkabilly, Wattrel
    smallBird: [16, 21, 163, 198, 276, 333, 396, 441, 519, 580, 627, 661, 662, 731, 732, 733, 741, 821, 822, 931, 940],
    // Articuno, Zapdos, Moltres, Lugia, Ho-Oh, Reshiram, Zekrom, Yveltal, Lunala, Dawn Wings Necrozma
    greatBird: [144, 145, 146, 249, 250, 643, 644, 717, 792, '0800-0002'],
    // Latias, Latios, Celesteela, Drakloak, Dragapult, Roaring Moon, Mega Salamence
    jet: [380, 381, 797, 886, 887, 1005, '0373-0001'],
    // Zubat, Golbat, Crobat, Woobat, Swoobat, Noibat
    bat: [41, 42, 169, 527, 528, 714],
    // Butterfree, Venomoth, Beautifly, Dustox, Masquerain, Mothim, Volcarona, Vivillon, Tapu Lele, Frosmoth
    butterfly: [12, 49, 267, 269, 284, 414, 637, 666, 786, 873],
    // Rayquaza, Tynamo, Eelektrik, Eelektross, Giratina's Origin Forme, Therian Thundurus
    serpent: [384, 602, 603, 604, '0487o', '0487-0001', '0487-0003', '0642-0001'],
    // Bees and dragonflies: Beedrill, Scyther, Ledyba, Ledian, Yanma, Ninjask, Volbeat, Illumise, Vibrava, Combee, Vespiquen, Yanmega,
    // Vikavolt, Cutiefly, Ribombee, Naganadel, Escavalier, Flapple, Mega Pinsir
    darter: [15, 123, 165, 166, 193, 291, 313, 314, 329, 415, 416, 469, 589, 738, 742, 743, 804, 841, '0127-0001'],
    // Machines, magnets and stones: Magnemite, Magneton, Porygon, Unown, Porygon2, Lunatone, Solrock, Baltoy, Claydol, Glalie, Beldum,
    // Metang, Bronzor, Bronzong, Magnezone, Porygon-Z, Klink, Klang, Klinklang, Cryogonal, Minior, Cosmoem, Kartana, Sandy Shocks, Iron
    // Moth, Rotom in a machine, Carbink, Glimmet, Glimmora
    machine: [
      81,
      82,
      137,
      201,
      233,
      337,
      338,
      343,
      344,
      362,
      374,
      375,
      436,
      437,
      462,
      474,
      599,
      600,
      601,
      615,
      703,
      774,
      790,
      798,
      969,
      970,
      989,
      994,
      '0479-0001',
      '0479-0002',
      '0479-0003',
      '0479-0004',
      '0479-0005',
    ],
    // Psychic power, solemn: Mewtwo, Deoxys, Cresselia, Sigilyph, Solosis, Duosion, Reuniclus, Diancie, Hoopa, Tapu Bulu, Tapu Fini,
    // Necrozma, Calyrex, Rabsca, Mega Meowstic, Mega Malamar
    solemn: [150, 386, 488, 561, 577, 578, 579, 719, 720, 787, 788, 800, 898, 954, '0678-0001', '0687-0001'],
    // Psychic power, playful: Mew, Celebi, Jirachi, Rotom, Uxie, Mesprit, Azelf, Shaymin's Sky Forme, Victini, Meloetta, Klefki, Tapu Koko,
    // Cosmog, Poipole, Flittle, Scream Tail
    playful: [151, 251, 385, 479, 480, 481, 482, 492, 494, 648, 707, 785, 789, 803, 955, 985],
    // On the wind: Gastly, Koffing, Weezing, Hoppip, Skiploom, Jumpluff, Castform, Chimecho, Drifloon, Drifblim, Chingling, Carnivine,
    // Eternal Floette, Comfey, Munna, Cottonee, Whimsicott, Flabébé, Floette, Florges
    drifter: [92, 109, 110, 187, 188, 189, 351, 358, 425, 426, 433, 455, 517, 546, 547, 669, 670, 671, 764],
    // Swimming through the air: Mantine, Kyogre, Mantyke, Frillish, Jellicent, Nihilego, Chi-Yu, Tadbulb
    swimmer: [226, 382, 458, 592, 593, 793, 938, 1004],
    // Haunter, Misdreavus, Shedinja, Shuppet, Duskull, Mismagius, Dusknoir, Froslass, Darkrai, Yamask, Lampent, Chandelure, Honedge,
    // Doublade, Aegislash, Phantump, Sinistea, Polteageist, Dreepy, Flutter Mane, Poltchageist, Sinistcha, Pecharunt
    ghost: [93, 200, 292, 353, 355, 429, 477, 478, 491, 562, 608, 609, 679, 680, 681, 708, 854, 855, 885, 987, 1012, 1013, 1025],
    // Giants without wings: Dialga, Palkia, Giratina, Arceus, Black and White Kyurem, Solgaleo, Eternatus, Regidrago, Dusk Mane Necrozma,
    // Therian Landorus and Enamorus, Stellar Terapagos
    giant: [483, 484, 487, 493, 646, 791, 890, 895, '0800-0001', '0645-0001', '0905-0001', '1024-0002'],
    // Tornadus, Thundurus, Landorus, Enamorus
    cloudRider: [641, 642, 645, 905],
  }).flatMap(([style, who]) => who.map((id) => [id, style])),
);

/** @param {string} dex a sprite id @returns {string | undefined} its way of moving through the air; none for one that never leaves the ground */
const pbFlightStyleOf = (dex) => pbByDex(PB_FLIGHT_STYLES, dex);
