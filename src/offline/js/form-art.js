// A form a Pokémon can turn into, where the player picks one, on the cards of a battle (main.js openForms) and in Battle Royale's small row
// of them (royale.js): its picture, and what it makes stronger.

const LESS_MOTION = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Its animated picture (public/assets/cards, tools/sprites/card-art.js), else its idle out of the sheets the battle has loaded, moving.
 * Nobody has drawn a Gigantamax moving in that style: its still picture, which battle.css (.giant) brings to life.
 * @param {{ species: Record<string, object>, shiny?: Record<string, object> }} assets  the battle's
 * @param {{ dex: string, rkGmax?: boolean }} spec  the form's
 * @param {boolean} [isShiny]
 * @returns {HTMLElement}
 */
export function formArt(assets, spec, isShiny) {
  const sheets = isShiny && assets.shiny?.[spec.dex] || assets.species[spec.dex], idle = () => idleArt(sheets.anims.Idle);
  if (LESS_MOTION.matches && !spec.rkGmax && sheets) return idle();
  const img = new Image(), art = spec.rkGmax ? document.createElement('span') : img;
  img.alt = ''; img.onerror = () => art.replaceWith(idle());
  img.src = `/assets/cards/${isShiny ? 'shiny/' : ''}${spec.dex}.${spec.rkGmax ? 'png' : 'gif'}`;
  if (art !== img) { art.className = 'giant'; art.append(img); }
  return LESS_MOTION.matches && !spec.rkGmax ? stillOf(img) : art;   // (a form whose sheets load once it is picked)
}

export const STATS = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
/**
 * What a form changes in the stats a Pokémon has now, the greatest gain first ("SpA +50"; of two alike the higher stat). A Gigantamax's are
 * the same, but for half as much HP again.
 * @param {{ base: Record<string, number>, rkGmax?: boolean }} spec  the form's
 * @param {{ base: Record<string, number> }} now  the Pokémon's
 * @param {number} [most]  how many to show
 * @returns {HTMLElement} empty if it changes none
 */
export function formStats(spec, now, most = 6) {
  const row = document.createElement('div'), gains = Object.entries(STATS).map(([stat, name]) => ({ name, by: spec.base[stat] - now.base[stat], to: spec.base[stat] })).filter(({ by }) => by).sort((a, b) => b.by - a.by || b.to - a.to);
  const texts = spec.rkGmax ? ['HP +50%'] : gains.map(({ name, by }) => `${name} ${by > 0 ? '+' : '−'}${Math.abs(by)}`);
  row.className = 'formstats';
  row.append(...texts.slice(0, most).map(text => Object.assign(document.createElement('i'), { textContent: text, className: text.includes('−') ? 'less' : '' })));
  return row;
}

/** The first picture of a moving one. */
function stillOf(img) {
  const still = document.createElement('canvas');
  img.onload = () => { still.width = img.naturalWidth; still.height = img.naturalHeight; still.getContext('2d').drawImage(img, 0, 0); };
  return still;
}

/** An idle sheet of the engine's, its first row (facing you), cropped to the Pokémon and playing for as long as it is on the page. */
function idleArt({ sheet, w, h, cols, durations, total }) {
  const row = document.createElement('canvas'), rowX = row.getContext('2d', { willReadFrequently: true });
  row.width = w * cols; row.height = h; rowX.drawImage(sheet, 0, 0);
  const { data } = rowX.getImageData(0, 0, row.width, h);
  let left = w, top = h, right = 0, bottom = 0;
  for (let i = 0; i < row.width * h; i++) if (data[i * 4 + 3]) {
    const x = i % row.width % w, y = Math.floor(i / row.width);
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = y;
  }
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = Math.max(1, right - left + 1); c.height = Math.max(1, bottom - top + 1);
  const draw = now => {
    let ticks = now * 60 / 1000 % total, i = 0;
    while (ticks >= durations[i]) ticks -= durations[i++];
    x.clearRect(0, 0, c.width, c.height); x.drawImage(row, i * w + left, top, c.width, c.height, 0, 0, c.width, c.height);
    if (!LESS_MOTION.matches) requestAnimationFrame(t => { if (c.isConnected) draw(t); });
  };
  draw(0);
  return c;
}
