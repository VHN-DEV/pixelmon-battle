// Content drops ("fights"), by id. FIGHT_RELEASED: the ones out so far, in release order. FIGHT_TRAINERS[id]: the trainers it
// added (key → name). FIGHT_ARENAS[id]: its arena, and FIGHT_ARENAS[id + 'x'] a second one; roster.js adds the arenas of the
// released fights to the arena list.
const FIGHT_RELEASED = [
    'lb41',
    'ab42',
    'pb43',
    'vr44',
    'lc45',
    'lv46',
    'nh47',
    'gg48',
    'yl49',
    'mm50',
    'rg51',
    'rs52',
    'eg53',
    'mg54',
    'hh39',
    'gf55',
    'nl56',
  ],
  FIGHT_TRAINERS = {
    pb43: {
      brandon: 'Brandon',
    },
    ab42: {
      brandon: 'Brandon',
      ashag: 'Ash (Hoenn)',
    },
    nh47: {
      hilbert: 'Hilbert',
    },
    mm50: {
      crystal: 'Crystal',
      maskedman: 'Masked Man',
    },
    yl49: {
      yellow: 'Yellow',
    },
    lv46: {
      victor: 'Victor',
    },
    eg53: {
      emerald: 'Emerald',
      guile: 'Guile Hideout',
    },
    vr44: {
      volo: 'Volo',
      rei: 'Rei',
    },
    lc45: {
      lysandre: 'Lysandre',
      calem: 'Calem',
    },
    rs52: {
      ruby52: 'Ruby',
      sapphire52: 'Sapphire',
    },
    gf55: {
      erika: 'Erika',
      bruno: 'Bruno',
    },
  },
  FIGHT_ARENAS = {
    pb43: {
      key: 'snowpyramid',
      name: 'Snowpoint Pyramid',
    },
    ab42: {
      key: 'pyramidhall',
      name: 'Battle Pyramid',
    },
    nh47: {
      key: 'nsroom',
      name: "N's Room",
    },
    gg48: {
      key: 'viridiangym',
      name: 'Viridian Gym',
    },
    rg51: {
      key: 'viridiangym',
      name: 'Viridian Gym',
    },
    mm50: {
      key: 'ilexshrine',
      name: 'Ilex Shrine',
    },
    yl49: {
      key: 'ceriseisland',
      name: 'Cerise Island',
    },
    eg53: {
      key: 'towerroof53',
      name: 'Battle Tower Rooftop',
    },
    vr44: {
      key: 'templesinnoh',
      name: 'Temple of Sinnoh',
    },
    lc45: {
      key: 'flarelabs',
      name: 'Lysandre Labs',
    },
    lb41: {
      key: 'shamouti',
      name: 'Shamouti Island',
    },
    rs52: {
      key: 'sootorim',
      name: 'Sootopolis City',
    },
    gf55: {
      key: 'celadon55',
      name: 'Celadon Gym',
    },
    nl56: {
      key: 'ilexshrine',
      name: 'Ilex Shrine',
    },
  };
((FIGHT_ARENAS.rg51x = {
  key: 'silph51',
  name: 'Silph Co.',
}),
  FIGHT_RELEASED.push('w1lusamineguzma', 'w1sabrinaagatha', 'w1surgeelesa', 'w1guzmakukui', 'w1loreleiglacia', 'w1nemonageeta'),
  Object.assign(FIGHT_TRAINERS, {
    w1lusamineguzma: {
      lusamine: 'Lusamine',
      guzma: 'Guzma',
    },
    w1sabrinaagatha: {
      sabrina: 'Sabrina',
      agatha: 'Agatha',
    },
    w1surgeelesa: {
      surge: 'Lt. Surge',
      elesa: 'Elesa',
    },
    w1guzmakukui: {
      kukui: 'Kukui',
    },
    w1loreleiglacia: {
      lorelei: 'Lorelei',
      glacia: 'Glacia',
    },
    w1nemonageeta: {
      nemona: 'Nemona',
      geeta: 'Geeta',
    },
  }),
  Object.assign(FIGHT_ARENAS, {
    w1sabrinaagatha: {
      key: 'saffrongym',
      name: 'Saffron Gym',
    },
    w1surgeelesa: {
      key: 'nimbasagym',
      name: 'Nimbasa Gym',
    },
    w1guzmakukui: {
      key: 'potown',
      name: 'Po Town',
    },
    w1loreleiglacia: {
      key: 'icefall',
      name: 'Icefall Cave',
    },
    w1nemonageeta: {
      key: 'paldealeague',
      name: 'Paldea League',
    },
  }),
  FIGHT_RELEASED.push('pf_kukuihala', 'pf_elesaclemont', 'pf_marsjupiter', 'pf_aldergeeta', 'pf_clairdrayden'),
  Object.assign(FIGHT_TRAINERS, {
    pf_kukuihala: {
      hala: 'Hala',
    },
    pf_elesaclemont: {
      clemont: 'Clemont',
    },
    pf_marsjupiter: {
      mars: 'Mars',
      jupiter: 'Jupiter',
    },
    pf_aldergeeta: {
      alder: 'Alder',
    },
    pf_clairdrayden: {
      clair: 'Clair',
      drayden: 'Drayden',
    },
  }),
  Object.assign(FIGHT_ARENAS, {
    pf_kukuihala: {
      key: 'ikitown',
      name: 'Iki Town',
    },
    pf_marsjupiter: {
      key: 'galactichq',
      name: 'Galactic HQ',
    },
    pf_clairdrayden: {
      key: 'dragonsden',
      name: "Dragon's Den",
    },
  }));
export { FIGHT_ARENAS, FIGHT_RELEASED, FIGHT_TRAINERS };
