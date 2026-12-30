// Engine patch 95-zeraora-moves: its electricity crackles round Zeraora all the time, as in the anime, the way the power of the legendary
// Pokémon shows (patch 92-legends-aura says how such a look is read): short bolts of light blue leap over its body; in a move there are more of
// them, a light round it, and bolts that strike into the ground behind it.

const PB_ZE_VOLTS = pbAuraVolts([70, 190, 255], [236, 250, 255]);
/** It is a small one: fewer and shorter bolts than on Zekrom, or its body is not to be seen. */
const PB_ZE_ZAP = { ...PB_ZE_VOLTS.zap, many: 2, often: [0.3, 0.8], spans: [6, 13], bows: 0.5, leg: 3, strays: 2, edge: 'rgba(70,190,255,0.5)' };

const PB_ZERAORA_POWER = {
  behind(ctx, f, now, shown, glow) {
    pbAuraLight(ctx, f, shown.power, glow, PB_ZE_BLUE.light, 0.3);
    pbDrawAuraStrikes(ctx, f, now, shown, PB_ZE_ZAP, false);
  },
  before: (ctx, f, now, shown, glow) => pbDrawAuraBolts(ctx, f, now, shown, glow, PB_ZE_ZAP),
  sheds: (f, now, shown) => pbAuraSparks(f, now, shown, 16, PB_ZE_VOLTS.sparks),
};
Object.assign(PB_AURA_LOOKS, { '0807': PB_ZERAORA_POWER, '0807-0001': PB_ZERAORA_POWER });
