// XxAlexsmashxX's three Mewtwo sheets (kept in docs/smash, not in git), which mewtwo-smash.js cuts its poses out of and
// mewtwo-smash-fx.js its effects: their pictures and the colours of their background and its panels.
const { smashSheet } = require('./smash-poses');

const SHEETS = {
  normal: { img: smashSheet('mewtwo_sprite_sheet_credits_desc_by_xxalexsmashxx_dll671a.png'), background: ['112,154,209', '79,118,176'] },
  addons: { img: smashSheet('mewtwo_sprite_sheet_addons_credits_desc_by_xxalexsmashxx_dll67xl.png'), background: ['112,154,209'] },
  shadow: { img: smashSheet('shadow_mewtwo_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcguz.png'), background: ['86,65,142'] },
};

module.exports = { SHEETS };
