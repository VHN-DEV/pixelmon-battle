// Before a battle: the field roulette, as at the anime's Pokémon League (a roulette picks the field the battle is fought on), then
// your lead picked for that field, each card noting how the Pokémon suits it. Used by main.js's startBattle; styles: main.css
// (#fieldRoll, #fieldLead, .fieldnote).
import { FIELDS, PLAIN_FIELD, ROULETTE } from '/offline/js/field-data.js';
import { fieldFit } from '/offline/js/field-fit.js';

/** The roulette's light: the first steps this long apart, slowing to the last, ms. */
const FIRST_STEP_MS = 55;
const LAST_STEP_MS = 420;
/** Whole turns the light makes before it slows onto the field. */
const TURNS = 2;

const element = (tag, className = '', text = '') => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};
const fieldOf = kind => (kind ? FIELDS[kind] : PLAIN_FIELD);

/** A dialog over the page: a full-screen shade with a box. */
function dialog(id, label) {
  const shade = element('div'), box = element('div', 'box');
  shade.id = id;
  shade.setAttribute('role', 'dialog');
  shade.setAttribute('aria-label', label);
  shade.tabIndex = -1;
  shade.append(box);
  document.body.append(shade);
  return { shade, box };
}

/** The field's name and effects, as a banner over a dialog. */
export function fieldBanner(kind) {
  const field = fieldOf(kind), banner = element('div', 'fieldbanner');
  banner.style.setProperty('--fc', field.color);
  banner.append(element('b', '', `${field.icon} ${field.name}`), element('p', '', field.help));
  return banner;
}

/** How a Pokémon suits a field, as a line under its card (nothing on a plain field). */
export function fitNote(kind, mon) {
  const fit = fieldFit(kind, mon);
  if (!fit.note) return null;
  return element('small', 'fieldnote' + (fit.good ? ' good' : fit.bad ? ' bad' : ''), (fit.good ? '▲ ' : fit.bad ? '▼ ' : '') + fit.note);
}

/**
 * The roulette: a light runs round the fields, slows and stops on one; its effects show until the player goes on.
 * A click or a key while it runs stops it on its field at once.
 * @returns {Promise<'water'|'ice'|'lava'|'rock'|'grass'|null>} the field, or null for a plain battle
 */
export function rollField() {
  const result = ROULETTE[Math.floor(Math.random() * ROULETTE.length)];
  const { shade, box } = dialog('fieldRoll', 'Vòng quay sàn đấu');
  const grid = element('div', 'tiles'), info = element('div', 'info'), go = element('button', 'primary', 'Tiếp tục');
  const tiles = ROULETTE.map(kind => {
    const field = fieldOf(kind), tile = element('div', 'tile');
    tile.style.setProperty('--fc', field.color);
    tile.append(element('i', '', field.icon), element('span', '', field.name));
    grid.append(tile);
    return tile;
  });
  info.setAttribute('aria-live', 'polite');
  go.type = 'button';
  go.hidden = true;
  box.append(element('b', 'title', 'VÒNG QUAY SÀN ĐẤU'), grid, info, go);
  shade.focus();
  const steps = TURNS * tiles.length + ROULETTE.indexOf(result);
  return new Promise(done => {
    let step = 0, timer = 0;
    const light = index => tiles.forEach((tile, i) => tile.classList.toggle('lit', i === index));
    const land = () => {
      clearTimeout(timer);
      light(ROULETTE.indexOf(result));
      tiles[ROULETTE.indexOf(result)].classList.add('won');
      shade.onclick = shade.onkeydown = null;
      info.replaceChildren(fieldBanner(result));
      go.hidden = false;
      go.focus();
      go.onclick = () => { shade.remove(); done(result); };
    };
    const next = () => {
      light(step % tiles.length);
      if (step >= steps) return land();
      const k = step / steps;
      timer = setTimeout(next, FIRST_STEP_MS + (LAST_STEP_MS - FIRST_STEP_MS) * k ** 3);
      step++;
    };
    shade.onclick = shade.onkeydown = land;
    next();
  });
}

/**
 * Your lead for the field: your team's cards with how each suits it; the one clicked goes out first.
 * @param {string[]} keys your team, in its order
 * @param {'water'|'ice'|'lava'|'rock'|'grass'} kind
 * @param {(key: string) => { name: string, art: Node, mon: { types: string[], dex?: string, flies?: boolean } }} cardOf
 * @returns {Promise<string[] | null>} the team with the lead first, the rest in their order; null: cancelled
 */
export function pickLead(keys, kind, cardOf) {
  const { shade, box } = dialog('fieldLead', 'Chọn Pokémon ra trận đầu');
  const row = element('div', 'row'), back = element('button', 'ghost', 'Huỷ');
  back.type = 'button';
  return new Promise(done => {
    const end = value => { shade.remove(); done(value); };
    for (const key of keys) {   // (a card, not a <button>: the site's look makes every button a slanted pill)
      const card = cardOf(key), button = element('div', 'leadcard'), pick = () => end([key, ...keys.filter(other => other !== key)]);
      button.setAttribute('role', 'button');
      button.tabIndex = 0;
      button.append(card.art, element('span', '', card.name));
      const note = fitNote(kind, card.mon);
      if (note) button.append(note);
      button.onclick = pick;
      button.onkeydown = event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(); } };
      row.append(button);
    }
    back.onclick = () => end(null);
    box.append(fieldBanner(kind), element('b', '', 'Chọn Pokémon ra trận đầu'), row, back);
    row.firstChild?.focus();
  });
}
