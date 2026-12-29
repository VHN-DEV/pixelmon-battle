// Engine patch 90-weather-trio-poses: the basic attacks of Primal Groudon and Primal Kyogre, in the poses of Jhony Ryu's sheets and in the
// blows of their own (when they strike and dash in: patch 24-basic-attacks, which says what each field means).

const PB_WT_GROUDON_BASIC = {
  strikes: [
    { anim: 'ClawCrash', type: 'normal', power: 40, hits: [[2, 1, 2.4]], sfx: 'claw' },
    { anim: 'QuakeSlam', type: 'ground', power: 40, hits: [[3, 1, 3]], push: true, fx: 'rock' },
    { anim: 'Swing', type: 'dragon', power: 40, hits: [[5, 1, 2.6]], push: true },
  ],
  quick: { 'dash-in': 'Walk', chase: 'Walk' },
};
const PB_WT_KYOGRE_BASIC = {
  strikes: [
    { anim: 'FinCrash', type: 'water', power: 40, hits: [[3, 1, 2.6]], push: true, fx: 'water' },
    { anim: 'Attack', type: 'normal', power: 40, hits: [[4, 1, 2.2]] },
    { anim: 'Swing', type: 'normal', power: 40, hits: [[5, 1, 2.6]], push: true },
  ],
  quick: { 'dash-in': 'FinSurge', chase: 'FinSurge' },
};
Object.assign(PB_BASIC_ATTACKS, { '0383-0001': PB_WT_GROUDON_BASIC, '0383p': PB_WT_GROUDON_BASIC, '0382-0001': PB_WT_KYOGRE_BASIC, '0382p': PB_WT_KYOGRE_BASIC });
