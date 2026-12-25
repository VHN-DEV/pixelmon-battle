// How a fight under the water (field-below.js) looks from above it, as in the anime: two dark shapes, and the light of their moves clashing
// down there, dimmed by the water; now and then one of them breaks out through the surface, whole and bright (FieldBelow.struck).
// The engine draws the moves itself. While they are under the water it gets them right after the floor, before anyone who stands on it,
// and once their fires are drawn too (34-living-flames), when it comes to the first shadow, the water is laid over them once more, thinly:
// so they show through it, and the islands, platforms and trainers hide them.

/** How much of the water covers what is under it; fire goes out in it: no more than a glow of its heat shows. */
const VEIL = 0.42;
const FIRE_VEIL = 0.8;
const LAYERS = ['ground', 'depth', 'top'];
const STILL = [1, 0, 0, 1, 0, 0];
const isUnder = ({ pbUnder }) => !!pbUnder && !pbUnder.isOut;

export class BelowView {
  /**
   * @param {object} b the engine's battle
   * @param {HTMLCanvasElement} mask opaque where the floor is water (field-marks.js)
   * @param {import('/offline/js/field-below.js').FieldBelow} fight
   */
  constructor(b, mask, fight) {
    Object.assign(this, { b, mask, fight });
    this.water = null;   // the picture before the moves were drawn
    const { visual, fx, drawWorld } = b, add = fx?.add;
    b.visual = effect => {
      if (!effect.sky && (b.actor || effect.owner !== 'arena')) effect.pbUnder = fight.useAt();   // (what a move leaves behind is the arena's as well)
      return visual.call(b, effect);
    };
    if (add) fx.add = particle => {
      const use = fight.useAt(particle);
      return add.call(fx, use ? { ...particle, pbUnder: use } : particle);
    };
    if (drawWorld) b.drawWorld = context => this.drawWorld(context, () => drawWorld.call(b, context));
  }

  drawWorld(context, draw) {
    if (!this.fight.isOn) return draw();
    const { b } = this, { visuals, fx } = b, { list } = fx, under = visuals.filter(isUnder), grains = list.filter(isUnder);
    if (!under.length && !grains.length) return draw();
    const places = under.map(({ layer, pbOver }) => ({ layer, pbOver }));
    const [onBottom, among, over] = LAYERS.map(name => under.filter(({ layer }) => layer === name)), step = paint => ({ layer: 'ground', draw: paint }), { sink } = this.fight;
    b.visuals = [
      ...visuals.filter(effect => !isUnder(effect)), step(inner => this.keepWater(inner)), ...onBottom,
      step(inner => { inner.translate(0, sink); this.drawGrains(inner, grains); }), ...among, ...over,
    ];
    const [first] = [...b.fighters].sort((one, other) => one.y - other.y), { drawShadow } = first;
    first.drawShadow = inner => {
      inner.translate(0, -sink);
      this.cover(inner, under.some(({ pbUnder }) => pbUnder.isFire) ? FIRE_VEIL : VEIL);
      drawShadow.call(first, inner);
    };
    fx.list = list.filter(particle => !isUnder(particle));
    for (const effect of under) Object.assign(effect, { layer: 'ground', pbOver: false });
    try { draw(); } finally {
      under.forEach((effect, i) => Object.assign(effect, places[i]));
      b.visuals = visuals;
      fx.list = list;
      first.drawShadow = drawShadow;
    }
  }

  /** The picture as it is now: the floor and its water, nothing on them yet. */
  keepWater({ canvas }) {
    const { width, height } = canvas;
    this.water ??= document.createElement('canvas');
    if (this.water.width !== width || this.water.height !== height) Object.assign(this.water, { width, height });
    const kept = this.water.getContext('2d');
    kept.globalCompositeOperation = 'copy';
    kept.drawImage(canvas, 0, 0);
    kept.globalCompositeOperation = 'source-over';
  }

  drawGrains(context, grains) {
    const { fx } = this.b, { list } = fx;
    fx.list = grains;
    for (const layer of LAYERS) fx.draw(context, layer);
    fx.list = list;
  }

  /** What was kept comes over it all: whole where there is no water. veil: how much of the water. */
  cover(context, veil) {
    const { water, mask } = this, kept = water.getContext('2d');
    kept.save();
    kept.setTransform(context.getTransform());
    kept.globalCompositeOperation = 'destination-out';
    kept.globalAlpha = 1 - veil;
    kept.imageSmoothingEnabled = false;
    kept.drawImage(mask, 0, 0);
    kept.restore();
    context.save();
    context.setTransform(new DOMMatrix(STILL));
    Object.assign(context, { globalAlpha: 1, globalCompositeOperation: 'source-over' });
    context.drawImage(water, 0, 0);
    context.restore();
  }
}
