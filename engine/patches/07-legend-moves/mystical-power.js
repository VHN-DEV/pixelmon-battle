// Patch 07-legend-moves: Mystical Power, the move of the three spirits of Sinnoh's lakes, as in Legends: Arceus and Scarlet and Violet.
//
// The gem on its brow blazes up (its aura, patch 92) and its mystic power forms round its body, a veil of its own light that swirls. The veil
// draws together before it and flies at the target, rings running out behind it as over the lake it sleeps in, one in the light of each of the
// three, for they are one being. It closes round the target, tightens and bursts. Its Sp. Atk rises by 1.

/** Of Uxie, Mesprit and Azelf: the deep, the middle and the pale shade of its light. */
const PB_MYSTIC_LIGHTS = {
  '0480': [[222, 128, 0], [255, 206, 40], [255, 246, 176]],
  '0481': [[204, 40, 136], [255, 110, 196], [255, 214, 240]],
  '0482': [[30, 92, 222], [70, 176, 255], [204, 240, 255]],
}; // prettier-ignore
const pbMysticStops = (light) => [[0, [255, 255, 255], 1], [0.4, light[1], 1], [1, light[0], 0]]; // prettier-ignore

/**
 * A veil of mystic light round (x, y): bands that swirl into its middle, its rim bright; `clear` (0..1): how much of what it holds shows
 * through (a ball of it, closed, holds nothing).
 */
function pbDrawMysticVeil(ctx, x, y, r, t, [deep, mid, pale], clear, alpha) {
  const px = pbWaterPixels(),
    reach = Math.ceil(r + 1);
  for (let dy = -reach; dy <= reach; dy++)
    for (let dx = -reach; dx <= reach; dx++) {
      const far = Math.hypot(dx, dy) / r;
      if (far > 1) continue;
      const turn = (Math.atan2(dy, dx) / Math.PI) * 1.5 + far * 2.2 - t * 0.09, // (three arms)
        band = Math.abs((((turn % 1) + 1) % 1) - 0.5) * 2 + 0.5 * (pbFireNoise(dx / 5 + 40, dy / 5 + 40 + t * 0.06) - 0.5),
        shade = far > 1 - 1.6 / r ? 'rim' : far < 0.34 * (1 - clear) ? 'heart' : band > 0.72 ? 'pale' : band > 0.4 ? 'mid' : 'deep';
      px.add(shade, Math.round(x) + dx, Math.round(y) + dy);
    }
  const thin = (thick) => thick * (1 - 0.8 * clear);
  px.draw(ctx, { deep: [deep, thin(0.75)], mid: [mid, thin(0.95)], pale: [pale, pbLmLerp(1, 0.55, clear)], rim: [pale, 1], heart: [[255, 255, 255], 1] }, alpha); // prettier-ignore
}

/** A ring that runs out from where the ball has been, seen across its way: `u` of its life gone. */
function pbDrawMysticRing(ctx, { x, y, way, rgb }, r, u) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(way);
  ctx.scale(0.4, 1);
  for (const [colour, wide, alpha] of [[rgb, 3.2, 0.5], [[255, 255, 255], 1.3, 0.75]]) {
    Object.assign(ctx, { strokeStyle: `rgb(${colour})`, lineWidth: wide, globalAlpha: alpha * (1 - u) });
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.7 + 1.3 * pbLmEaseOut(u)), 0, Math.PI * 2);
    ctx.stroke();
  } // prettier-ignore
  ctx.restore();
}

/** The veil closes round the target, tightens and bursts. */
function pbMysticCloses(b, target, light, glow) {
  const r = Math.max(26, target.bodyH * 0.8, target.radius * 1.5),
    size = Math.max(1, r / 60),
    [OPENS, CLOSES, LIFE] = [6, 20, 38];
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      const { x, y } = pbLmBody(target);
      if (age < CLOSES) {
        const wide = age < OPENS ? pbLmEaseOut((age + 1) / OPENS) : 1 - 0.55 * ((age - OPENS) / (CLOSES - OPENS)) ** 2;
        glow(ctx, x, y, r * 1.6, light[1], 0.45);
        return pbDrawMysticVeil(ctx, x, y, r * wide, t * 2, light, Math.min(1, 1.6 * wide - 0.6), 1);
      }
      const px = pbWaterPixels(),
        u = (age - CLOSES) / (LIFE - CLOSES);
      pbAddStar(px, 0, 0, (r * 1.35) / size, 12, pbLmEaseOut(Math.min(1, u * 1.8 + 0.1)), 3);
      ctx.save();
      ctx.translate(Math.round(x), Math.round(y));
      ctx.scale(size, size);
      px.draw(ctx, { over: [light[0], 0.5], under: [light[0], 0.5], edge: [light[1], 1], core: [[255, 255, 255], 1] }, Math.min(1, 2.4 * (1 - u))); // prettier-ignore
      ctx.restore();
      glow(ctx, x, y, r * 1.8, light[1], 0.7 * (1 - u));
    },
    update(age) {
      if (age !== CLOSES) return;
      b.sfx('m8b_psy_burst', 0.9, target.x, 1.15);
      for (const rgb of PB_LAKE_LIGHTS) pbLmSparks(b, pbLmBody(target), pbMysticStops([rgb, rgb]), 7, [2, 6]);
      b.fx.add({ x: target.x, y: target.y, life: 24, size: 8, size1: r * 1.9, stops: pbMysticStops(light), shape: 'ring', layer: 'ground', width: 3, add: true, squash: 0.5 }); // prettier-ignore
    },
  });
}

function* pbMysticalPower(b, user, target, move, { glow }) {
  const light = PB_MYSTIC_LIGHTS[user.spec.dex] || PB_MYSTIC_LIGHTS['0481'],
    radius = Math.max(11, user.bodyH * 0.45),
    wide = Math.max(22, user.bodyH * 1.1),
    [GATHER, LEAVES] = [38, 20],
    veil = { k: 0, goes: 0 };
  const ahead = ({ facing }) => {
    const { x, y } = pbLmBody(user),
      far = user.radius + radius * 1.5;
    return { x: x + Math.cos(facing) * far, y: y + Math.sin(facing) * far * 0.8 };
  };
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: ahead,
    gather: GATHER,
    radius,
    speed: 6.5,
    stops: pbMysticStops(light),
    gatherSfx: [['m8b_psy_form', 0.9, 1.1], ['lc45l_geo_chime', 0.5, 1.4]], // prettier-ignore
    fireSfx: [['m8b_psy_burst', 0.7, 1.4]],
    hit: { frac: 1, kb: 3.5, hitstop: 10, shake: 0.7, punch: 0.18, fx: 'spark', burst: false },
    onGather(i) {
      veil.k = pbLmEaseOut(Math.min(1, (i + 1) / 14));
      veil.goes = Math.max(0, (i - LEAVES) / (GATHER - 1 - LEAVES)) ** 2;
      pbMtRim(user, light[2]);
    },
    drawOrb(ctx, p, r, t, state) {
      if (state.flying) {
        glow(ctx, p.x, p.y, r * 3, light[1], 0.6);
        return pbDrawMysticVeil(ctx, p.x, p.y, r, t * 2, light, 0, 1);
      }
      // (round its body, then drawing together before it)
      const body = pbLmBody(user),
        [x, y, far] = [pbLmLerp(body.x, p.x, veil.goes), pbLmLerp(body.y, p.y, veil.goes), pbLmLerp(wide * veil.k, radius, veil.goes)];
      glow(ctx, x, y, far * 2.2, light[1], 0.5 * veil.k);
      pbDrawMysticVeil(ctx, x, y, far, t, light, 1 - veil.goes, 1);
    },
    onFly(p) {
      if (b.tick % 4 === 0) {
        const ring = { x: p.x, y: p.y, way: pbLmAngle(p, pbLmBody(target)), rgb: PB_LAKE_LIGHTS[(b.tick / 4) % 3] };
        b.visual({ layer: 'top', life: 18, draw: (ctx, t, age) => pbDrawMysticRing(ctx, ring, radius, age / 18) });
      }
      b.dimT = 0.2;
    },
    onHit() {
      pbMysticCloses(b, target, light, glow);
      pbLmStage(b, user, 'spa', 1, 'SP. ATK');
    },
  });
}
