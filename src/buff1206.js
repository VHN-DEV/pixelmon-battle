// The balance patch of 12/06. The client reads only STAT_BUFF (app.js shows the boost next to the base stat, hilo.js in its
// cards); no module of the client imports the other tables.

const WALK_FLOOR = 0.85,
  GAP_CLOSERS = {
    hariyama: {
      add: 'infernape:Mach Punch',
      replace: 'Force Palm',
    },
    machamp: {
      add: 'infernape:Mach Punch',
      replace: 'Fire Blast',
    },
    ampharos: {
      add: 'pidgeot:Quick Attack',
      replace: 'Power Gem',
    },
    wailord: {
      add: 'samurott:Aqua Jet',
      replace: 'Amnesia',
    },
    donphan: {
      add: 'pidgeot:Quick Attack',
      replace: 'Ice Shard',
    },
    tropius: {
      add: 'pidgeot:Quick Attack',
      replace: 'Dragon Pulse',
    },
    sudowoodo: {
      add: 'lycanrocD:Accelerock',
      replace: 'Low Kick',
    },
    dewgong: {
      add: 'samurott:Aqua Jet',
      replace: 'Ice Shard',
    },
  },
  // stat points added to the base stats of these Pokémon
  STAT_BUFF = {
    delcatty: {
      atk: 40,
      def: 40,
    },
    raticate: {
      atk: 40,
      def: 40,
    },
    plusle: {
      spa: 40,
      spd: 40,
    },
    minun: {
      spa: 40,
      spd: 40,
    },
    delibird: {
      spa: 40,
      spd: 40,
    },
    butterfree: {
      spa: 40,
      spd: 40,
    },
    mightyenaH: {
      atk: 40,
      def: 40,
    },
    persian: {
      atk: 40,
      def: 40,
    },
    ninjaskAP: {
      def: 30,
      spd: 30,
    },
    sceptile: {
      spa: 20,
      spd: 20,
    },
    feraligatrD: {
      atk: 20,
      def: 20,
    },
    machamp: {
      atk: 20,
      spd: 20,
    },
    goodra: {
      spa: 20,
      spd: 20,
    },
    hawlucha: {
      atk: 20,
      def: 20,
    },
    pidgeot: {
      atk: 20,
      def: 20,
    },
    tauros: {
      atk: 20,
      def: 20,
    },
    exploudNM: {
      spa: 20,
      spd: 20,
    },
    swellow: {
      atk: 20,
      def: 20,
    },
    unfezant: {
      atk: 20,
      def: 20,
    },
    castform: {
      spa: 20,
      spd: 20,
    },
    typhlosion: {
      spa: 20,
      spd: 20,
    },
    falinks: {
      atk: 20,
      def: 20,
    },
    ninetales: {
      spa: 20,
      spd: 20,
    },
    shiftryNM: {
      atk: 20,
      def: 20,
    },
    comfey: {
      spa: 20,
      spd: 20,
    },
    ironJugulis: {
      spa: 20,
      spd: 20,
    },
  },
  // the base stats with the STAT_BUFF boost added
  buffedBase = (species, stats) => {
    const buff = STAT_BUFF[species];
    return buff && stats
      ? {
          ...stats,
          ...Object.fromEntries(Object.entries(buff).map(([stat, boost]) => [stat, (stats[stat] || 0) + boost])),
        }
      : stats;
  },
  TRUANT_EVERY = 2,
  LOAF_TICKS = 100,
  DEFEATIST_AT = 0.25,
  ADDED_MOVES = {
    scovillain: ['hydreigonM8:Nasty Plot'],
    hariyama: ['regiceAT:Superpower', 'golurk:Dynamic Punch', 'machoke:Cross Chop', 'ursaluna:Headlong Rush'],
    machamp: ['regiceAT:Superpower', 'breloomNM:Focus Punch', 'charizardM8:Focus Blast'],
    ampharos: ['charizardM8:Focus Blast', 'rkMoves1127:Meteor Beam', 'eelektross:Wild Charge', 'raichu:Zap Cannon'],
    wailord: ['sharpedoH:Liquidation', 'gardevoirD:Hyper Voice', 'aggronM8I:Body Press'],
    donphan: ['regiceAT:Superpower', 'rillaboomL:High Horsepower', 'tyrantrum:Head Smash', 'mukH:Gunk Shot'],
    tropius: ['ceruledge:Solar Blade', 'pidgeot:Hurricane', 'salamenceM8:Fly', 'grotleAP:Energy Ball'],
    sudowoodo: ['rkMoves1127:Meteor Beam', 'breloomNM:Focus Punch', 'rillaboomL:High Horsepower', 'umbreonD:Foul Play'],
    dewgong: ['goodra:Muddy Water', 'sharpedoH:Liquidation', 'luxrayM:Play Rough'],
    delcatty: ['pikachu:Iron Tail', 'gardevoirD:Hyper Voice'],
    raticate: ['pikachu:Iron Tail', 'eelektross:Wild Charge'],
    persian: ['pikachu:Iron Tail', 'staraptor:Double-Edge', 'umbreonD:Foul Play', 'gardevoirD:Hyper Voice'],
    mightyenaH: [
      'pikachu:Iron Tail',
      'staraptor:Double-Edge',
      'umbreonD:Foul Play',
      'gardevoirD:Hyper Voice',
      'spiritomb:Dark Pulse',
      'lycanrocM:Psychic Fangs',
    ],
    plusle: ['pikachu:Iron Tail', 'staraptor:Double-Edge', 'eelektross:Wild Charge', 'luxrayM:Play Rough'],
    minun: ['pikachu:Iron Tail', 'staraptor:Double-Edge', 'eelektross:Wild Charge', 'luxrayM:Play Rough'],
    butterfree: ['archeops:Acrobatics', 'pidgeot:Hurricane'],
    masquerain: ['archeops:Acrobatics', 'pidgeot:Hurricane'],
    ninjaskAP: ['archeops:Acrobatics'],
    ribombee: ['archeops:Acrobatics'],
    swellow: ['pidgeot:Hurricane', 'togekiss:Sky Attack', 'salamenceM8:Fly', 'crobatG:Heat Wave'],
    pidgeot: ['togekiss:Sky Attack', 'salamenceM8:Fly', 'crobatG:Heat Wave'],
    unfezant: ['pidgeot:Hurricane', 'salamenceM8:Fly', 'crobatG:Heat Wave'],
    shedinjaNM: ['gourgeistM8:Poltergeist'],
    slakingNM: ['charizardM8:Focus Blast', 'mukH:Gunk Shot', 'rillaboomL:High Horsepower'],
    feraligatrD: ['charizardM8:Focus Blast', 'pikachu:Iron Tail', 'swampertNM:Hydro Cannon'],
    goodra: ['charizardM8:Focus Blast', 'regiceAT:Superpower', 'pikachu:Iron Tail'],
    typhlosion: ['infernape:Flare Blitz', 'blazikenNM:Blast Burn', 'crobatG:Heat Wave'],
    ninetales: ['infernape:Flare Blitz', 'crobatG:Heat Wave'],
    exploudNM: ['torkoal:Overheat', 'charizardM8:Focus Blast'],
    archeops: ['tyrantrum:Head Smash', 'togekiss:Sky Attack', 'rkMoves1127:Meteor Beam'],
    hawlucha: ['regiceAT:Superpower', 'charizardM8:Focus Blast', 'aggronM8I:Body Press'],
    falinks: ['regiceAT:Superpower', 'charizardM8:Focus Blast', 'aggronM8I:Body Press'],
    sceptile: ['ceruledge:Solar Blade', 'gourgeist:Seed Bomb', 'golurk:Dynamic Punch'],
    tauros: ['heracross:Megahorn', 'rillaboomL:High Horsepower', 'eelektross:Wild Charge'],
  };
export { ADDED_MOVES, DEFEATIST_AT, GAP_CLOSERS, LOAF_TICKS, STAT_BUFF, TRUANT_EVERY, WALK_FLOOR, buffedBase };
