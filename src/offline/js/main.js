// Runs on the game's own code: roster/items/audio/3D modules and engine.bundle.js (built from engine/).
import { SUMMON_KEYS, RING_REST_TICKS, BANISH_REST_TICKS, RING_USES, SUMMONING_RINGS, ringPlan, startRingUse } from '/offline/js/hyperspace-hole.js';
import { WEATHER_ABILITY_TEXT, grantWeatherAbility, installWeather, weatherOf } from '/offline/js/weather.js';
import { installDayNight, timeSetterOf } from '/offline/js/day-night.js';
import { COMMANDER_DESC, installCommander } from '/offline/js/commander.js';
import { OGERPON_TERA_DESC, TERA_DESC, installTera, ogerponTeraSpec } from '/offline/js/tera.js';
import { COLOR_CHANGE_DESC, installColorChange } from '/offline/js/color-change.js';
import { CORE_KEYS, SHIELDS_DOWN_DESC, installShieldsDown, meteorSpec } from '/offline/js/shields-down.js';
import { floats, installHover } from '/offline/js/hover.js';
import { addGmaxForms } from '/offline/js/gmax-forms.js';
import { ARENA_FLOORS } from '/offline/js/arena-floor.js';
import { installField } from '/offline/js/field.js';
import { FIELDS } from '/offline/js/field-data.js';
import { leadForField } from '/offline/js/field-fit.js';
import { allMaps } from '/offline/js/map-data.js';
import { introduceMap, spinForMap } from '/offline/js/map-select.js';
import { pickPicture, showPicture } from '/offline/js/picture-picker.js';
import { MAX_MONS, MAX_TEAMS, seatOfBot, withAllies, withFoes, withTeams } from '/offline/js/custom-battle.js';
import { installDefense } from '/offline/js/defense.js';
import { HUNGER_DESC, HUNGER_TICKS, installHungerSwitch } from '/offline/js/hunger-switch.js';
import { GULP_DESC, PREY_KEYS, installGulpMissile } from '/offline/js/gulp-missile.js';
import { installDancer } from '/offline/js/dancer.js';
import { DRIVE_DESC, driveType, installDrive } from '/offline/js/drive.js';
import { installCutIns, showCutIn } from '/offline/js/cut-ins.js';
import { FLOWER_GIFT_DESC, installFlowerGift } from '/offline/js/flower-gift.js';
import { FORM_MOVES_TEXT, changesMovesWithForm, formMoves, withFormTypedMoves, withNihilLight } from '/offline/js/form-moves.js';
import { DISTORTION_WORLD, DISTORTION_WORLD_ARENA, installDistortionWorld } from '/offline/js/distortion-world.js';
import { withOriginMoves } from '/offline/js/origin-moves.js';
import { battleClock, paintingWatch } from '/offline/js/pace.js';
import { ballFor } from '/offline/js/ball-choice.js';
import { dialgaScene, palkiaScene } from '/offline/js/form-scenes.js';
import { arceusScene } from '/offline/js/scene-arceus.js';
import { STATS, formArt, formStats } from '/offline/js/form-art.js';
import { statHexagon } from '/offline/js/stat-hexagon.js';
import { eternamaxSpec, eternatusScene } from '/offline/js/scene-eternatus.js';
import { hoopaScene } from '/offline/js/scene-hoopa.js';
import { kyuremScene } from '/offline/js/scene-kyurem.js';
import { necrozmaScene } from '/offline/js/scene-necrozma.js';
import { zygardeScene } from '/offline/js/scene-zygarde.js';
import { forceScene, keldeoScene, palafinScene, shayminScene, silvallyScene, terapagosScene, zacianScene, zamazentaScene } from '/offline/js/scenes-legends.js';
import { LIGHT, TC, addMenu, addStick, moveButton, moveFacts, onPress, onTapOrHold, paintMove, placeControls, shakeOnHits, showMoveCard } from '/offline/js/battle-controls.js';
import { castformScene, cherrimScene, darmanitanScene, deoxysScene, dittoScene, eiscueScene, genesectScene, meloettaScene, miniorScene, morpekoShows, oricorioScene, rotomScene, xerneasShows } from '/offline/js/scenes-short.js';
const $ = id => document.getElementById(id);
if (location.protocol === 'file:') document.body.innerHTML = '<main><h1>Cần chạy server</h1><p>Mở terminal: <code>npm run dev</code> rồi vào <a href="http://localhost:8765">http://localhost:8765</a></p></main>';

const [R, H, { itemIconURL }, { abilityText }, A, { isLegend }] = await Promise.all(['/shared/roster.js', '/shared/helditems.js', '/shared/itemicons.js', '/shared/abilities.js', '/shared/audio.js', '/shared/balance.js'].map(u => import(u)));
const { INFO, ROSTER, LEGENDS, TRAINERS, NEW, canMega, legalMoves, movesWanted, moveName } = R;
// Asterra Adventure's species (first and middle stages, a few legends): the engine fights with them too (adventure/species.json).
// The demo's copy of that file adds the pmd-sprites species the site lacks (pmd: true), in the same form
// POKEDEX: height, gender, egg groups, evolution line (tools/species/make-pokedex.js)
const [ADV, M3, SHJ, POKEDEX] = await Promise.all(['/adventure/species.json', '/models3d/manifest.json', '/shiny.json', '/pokedex.json'].map(u => fetch(u).then(r => r.json()).catch(() => null)));
// flat: no 3D model, so a battle with it has no 3D view. No models at all (the GitHub Pages build leaves them out): 2D and 2.5D only
const NO3D = !M3;
// (another colouring of a Mega form is a skin of it, as its Pokémon's is: Chimecho's Altcolor, Slowbro's)
for (const p of Object.values(ADV || {})) {
  const [, skin] = p.name.match(/\(Mega (Altcolor|Skytemple)\)/) || [];
  if (skin) Object.assign(p, { name: p.name.replace(` ${skin}`, ''), skinOf: p.key.replace(skin.toLowerCase(), ''), skin });
}
for (const p of Object.values(ADV || {})) if (!INFO[p.key]) { INFO[p.key] = { ...p, adv: true, flat: !M3?.models?.[p.dex] }; if (!p.skinOf) ROSTER.push(p.key); }
addGmaxForms(INFO);
/**
 * Forms a Pokémon only takes in a battle, by its mechanic (SIGS), and Xerneas's outside one: nobody brings one, they are in no list of
 * forms or skins to pick.
 */
const PASSING_FORMS = new Set(['eternatuseternamax', 'xerneasneutral', 'necrozmaultra', 'zygardecomplete', 'zygardecompleteskytemple', 'aegislashblade', 'palafinhero', 'zaciancrownedsword', 'zamazentacrownedshield', 'terapagosterastal', 'terapagosstellar',
  'ogerpontealtera', 'ogerponwellspringtera', 'ogerponhearthflametera', 'ogerponcornerstonetera',
  'meloettapirouette', 'darmanitanzen', 'darmanitangalarzen', 'eiscuenoice', 'castformsunny', 'castformrainy', 'castformsnowy', 'cherrimsunshine', 'morpekohangry']);
/** Skins that are in no list either: not known from the anime, and nobody has drawn them for a card (tools/sprites/skin-cards.js). */
const HIDDEN_SKINS = new Set(['sunkernbeta', 'probopassbeta', 'arceusbeta', 'applinnoapple', 'mausholdbaby']);
// skins (pmd-sprites forms drawn differently, the same Pokémon in battle): by base species, picked per team member
const SKINS = {}; for (const p of Object.values(ADV || {})) if (p.skinOf && INFO[p.skinOf] && !PASSING_FORMS.has(p.key) && !HIDDEN_SKINS.has(p.key)) (SKINS[p.skinOf] ||= []).push(p.key);
// the second Mega of a Pokémon the engine has one of (Garchomp, Lucario) is its other stone, as Mega Absol Z is Absol's (the engine's side: patch 42)
for (const p of Object.values(ADV || {})) if (p.altMegaOf) {
  const told = ['dex', 'types', 'stats', 'ability', 'abilityDesc', 'weight', 'faces', 'idleH', 'idleVis'].map(field => [`altMega${field[0].toUpperCase()}${field.slice(1)}`, p[field]]);
  Object.assign(INFO[p.altMegaOf], { altMega: p.key, altMegaLabel: p.name.match(/\((.+)\)/)[1], ...Object.fromEntries(told) });
}
// a skin turns into what its Pokémon turns into, in its own look where it has one (the engine's side: patch 03, pbSkinStones)
for (const [k, skins] of Object.entries(SKINS)) for (const s of skins) for (const [field, value] of Object.entries(INFO[k])) if (/^(mega|altMega|gmax|bond)/.test(field)) INFO[s][field] ??= value;
const own = ks => ks.map(k => (INFO[k]?.adv ? ['ownmoves'] : []));
// shiny: the dexes /shiny.json has sheets for (the site's, and the demo's copy adds the pmd-sprites ones)
const SHINY = new Set(Object.entries(SHJ?.dex || {}).filter(([, v]) => v.how !== 'none').map(([d]) => d)), hasShiny = k => SHINY.has(INFO[k]?.dex);   // (an adventure species fights with the moves picked, as in the adventure)
const enginePromise = import('/engine.bundle.js');
const usagePromise = fetch('/api/usage').then(r => r.json()).then(u => Object.fromEntries((u.formats?.['3v3']?.list || []).map(m => [m.key, m.tier]))).catch(() => ({}));

// ---------- small helpers, same as app.js ----------
const el = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const typeChip = t => { const s = el('span', 'type' + (LIGHT.has(t) ? ' light' : ''), t); s.style.setProperty('--tc', TC[t]); return s; };
const GEN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'], REGION = { 1: 'Kanto', 2: 'Johto', 3: 'Hoenn', 4: 'Sinnoh', 5: 'Unova', 6: 'Kalos', 7: 'Alola', 8: 'Galar', 9: 'Paldea', 10: 'Winds & Waves' };
/** What the Pokédex tells of a Pokémon; of a skin, its Pokémon's. */
const dexOf = k => POKEDEX?.[k] || POKEDEX?.[INFO[k].skinOf];
/** How well the bots fight: the highest of the engine's levels, 1 to 5. */
const BOT_LEVEL = 5;
// (Mega Garchomp Z, Mega Absol Z: the site's roster calls them just Mega)
const megaLabel = (p, alt) => ((alt ? p.altMegaDex : p.megaDex)?.endsWith('z') ? 'Mega Z' : (alt ? p.altMegaLabel : p.megaLabel) || (!alt && p.bond ? 'Ash-Greninja' : 'Mega'));
const pick = (list, n) => [...list].map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, x]) => x);   // (a random comparator would favour the front of the list)
let toastT;
const toast = msg => { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); };
const shake = e => { e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); };
// A search input with a magnifier at its end (the list's, the moves'): what it searches is filtered as it is typed, so the
// magnifier and the keyboard's search key only put a phone's keyboard away
const MAGNIFIER = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L20 20"/></svg>';
function searchBox(input) {
  const box = el('span', 'searchbox'), go = el('button', 'flat searchgo');
  go.type = 'button'; go.innerHTML = MAGNIFIER; go.setAttribute('aria-label', 'Tìm'); go.onclick = () => input.blur();
  input.enterKeyHint = 'search';
  input.addEventListener('keydown', e => e.key === 'Enter' && input.blur());
  box.append(input, go);
  return box;
}
function portrait(k) {
  const p = INFO[k];
  if (p.faces?.includes('Normal') || !p.icon) { const img = new Image(); img.src = `/assets/portraits/${p.dex}_Normal.png`; img.alt = ''; img.onerror = () => img.style.visibility = 'hidden'; return img; }
  const c = el('canvas'), s = Math.min(56 / p.icon.w, 56 / p.icon.h), img = new Image(); // no portrait: first frame of its idle sheet
  c.width = c.height = 56;
  img.onload = () => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0, p.icon.w, p.icon.h, (56 - p.icon.w * s) / 2, (56 - p.icon.h * s) / 2, p.icon.w * s, p.icon.h * s); };
  img.src = p.icon.file;
  return c;
}

// ---------- team state (same shape as the site's team) ----------
// the site's formats (roster.js FORMATS: team size), and the demo's own 1v1; Battle Royale is the site's own page, royale.html, with its bots
const SIZES = { '1v1': 1, ...R.FORMATS, royale: 3, custom: 3 };   // (custom: to start with, then each team has its own, sizeOf)
const formatName = f => (f === 'custom' ? 'Custom' : R.FORMAT_NAME[f] || f);
const FMT_NOTE = { '1v1': 'Bạn đấu 1 bot, mỗi bên 1 con.', '3v3': 'Bạn đấu 1 bot, mỗi bên 3 con.', '6v6': 'Bạn đấu 1 bot, mỗi bên 6 con.', dbl: 'Doubles: mỗi bên 2 con trên sân cùng lúc: bạn điều khiển con bên trái, đồng đội của nó tự đánh.',
  tag: 'Tag team: bạn và 1 bot đồng minh đấu 2 bot, mỗi người 3 con.', pick4: 'Pick 4: mang 6 con, xem đội đối thủ rồi chọn 4 con để đấu.',
  mono: 'Monotype: cả 6 con cùng một hệ, bot cũng vậy.', ffa: 'Free-for-all: 4 trainer, ai cũng là đối thủ, mỗi người 3 con, người trụ lại cuối cùng thắng.',
  royale: 'Battle Royale: 16 trainer trên sân lớn, người cuối cùng còn lại thắng (trang Royale của web, đấu với bot).',
  custom: 'Custom: tự chọn số đội, số đồng minh, số đối thủ và sàn đấu; trainer và số Pokémon chọn ngay ở từng đội. Đối thủ cùng một phe. Trận trên 2 đội chỉ có 2D.' };
let SIZE = 3;
const team = { mons: [], moves: {}, items: {}, shiny: {}, skin: {} };
// what a team member fights as: its skin, if it wears one
const worn = k => team.skin[k] || k;
// The skins with moves of their own (Shadow Lugia's Shadow Blast and Shadow Storm), and whose moves a member picks from: such a skin's, else its Pokémon's
const SKINS_WITH_MOVES = new Set(['lugiashadow']);
const learner = k => (SKINS_WITH_MOVES.has(worn(k)) ? worn(k) : k);
// The items that turn a Pokémon in battle, as in the anime: a Mega Stone (Mega Evolution), the Red / Blue Orb (Primal Reversion), the
// Dynamax Band (G-Max); Ash-Greninja's Battle Bond as one too. Whoever has one brings it by itself, all of them if it has several; in
// battle a button turns the one out, once each. Only an item in its hand leaves it no stone, as in the games; the band is on its
// trainer's wrist (WORN)
const orb = (c, l) => `<circle cx="12" cy="12" r="8.5" fill="${c}" stroke="#1d1d28"/><circle cx="12" cy="12" r="4.5" fill="${l}" opacity=".55"/><circle cx="9" cy="8.5" r="1.8" fill="#fff" opacity=".85"/>`;
const STONE_ART = {
  mega: '<defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd84a"/><stop offset=".5" stop-color="#ff5c8a"/><stop offset="1" stop-color="#6a4cff"/></linearGradient></defs><circle cx="12" cy="12" r="8.5" fill="url(#m)" stroke="#1d1d28"/><path d="M9 6.5c4.5 2 1.5 9 6 11" stroke="#fff" stroke-width="1.8" fill="none"/><path d="M10.6 9.5l2.4-.6M11 14.6l2.4-.6" stroke="#fff" stroke-width="1.2" opacity=".8"/><circle cx="8.6" cy="8.6" r="1.3" fill="#fff" opacity=".9"/>',
  red: orb('#e8483c', '#ffb08a'), blue: orb('#2f6bff', '#8fd0ff'),
  gmax: '<path d="M6.2 8.2C3.6 10 3.2 15.4 6 18.2c3.2 3.2 8.8 3.2 12 0 2.8-2.8 2.4-8.2-.2-10" fill="none" stroke="#1d1d28" stroke-width="5"/><path d="M6.2 8.2C3.6 10 3.2 15.4 6 18.2c3.2 3.2 8.8 3.2 12 0 2.8-2.8 2.4-8.2-.2-10" fill="none" stroke="#f4f4f8" stroke-width="2.8"/><path d="M12 2.6l5.4 3v5.2L12 13.8l-5.4-3V5.6z" fill="#c81e4a" stroke="#1d1d28"/><path d="M12 4.9l3.4 1.9v2.9L12 11.6 8.6 9.7V6.8z" fill="#ff4a7a"/><path d="M9.4 7.2L12 5.8" stroke="#ffd0dc" stroke-width="1.2"/>',
  bond: '<path d="M12 3c3 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-6.5 6-11z" fill="#4a8cf0" stroke="#1d1d28"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" stroke="#fff" stroke-width="1.4" fill="none"/>',
};
/** The forms their trainer's own gear turns a Pokémon into, not something in its hand. */
const WORN = new Set(['gmax']);
const stoneURL = art => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.3">${STONE_ART[art]}</svg>`)}`;
/** The picture of what turns a Pokémon into a form of stones(k): its own stone, else the sign of that kind. */
const stonePicture = (k, s) => {
  const item = WORN.has(s.form) ? 'Dynamax Band' : dexOf(k)?.stones?.[s.into];
  return item ? itemIconURL(item) : stoneURL(s.art);
};
// 'Mega X' → Mega Charizard X, as the games name them (Zygarde (10): Mega Zygarde)
const megaName = (p, label) => /^Mega\b/.test(label) ? `Mega ${p.name.replace(/ \(.*/, '')}${label.slice(4)}` : `${label} ${p.name}`;
// a Pokémon's stones: { form, art, act (the button's word in battle), label (the form's short name), into (what it turns into) }
function stones(k) {
  const p = INFO[k], out = [], primal = megaLabel(p) === 'Primal', red = p.types.includes('ground');
  if (p.mega) out.push(p.bond ? { form: '', art: 'bond', act: 'Battle Bond', label: 'Ash-Greninja', into: 'Ash-Greninja' }
    : primal ? { form: '', art: red ? 'red' : 'blue', act: 'Primal Reversion', label: 'Primal', into: `Primal ${p.name}` }
    : { form: '', art: 'mega', act: 'Mega Evolve', label: megaLabel(p), into: megaName(p, megaLabel(p)) });
  if (p.altMega) out.push({ form: 'alt', art: 'mega', act: 'Mega Evolve', label: megaLabel(p, true), into: megaName(p, megaLabel(p, true)) });
  if (p.gmax) out.push({ form: 'gmax', art: 'gmax', act: 'G-Max', label: 'G-Max', into: `G-Max ${p.name}` });
  if (!canDragonAscentMega(k)) for (const m of pmdMegasOf(k)) out.push({ form: `pmd:${m}`, art: 'mega', act: 'Mega Evolve', label: megaLabelOf(m), into: megaName(p, megaLabelOf(m)) });
  return out;
}
// A Mega form the engine does not know (pmd-sprites: Mega Mewtwo Y, Mega Darkrai…): a stone of its Pokémon all the same, its stone
// form 'pmd:<key>'. The engine is not told of it: this page runs it, as a once-a-battle mechanic of the member's (MEGA_SIG)
const isPmdStone = form => typeof form === 'string' && form.startsWith('pmd:');
const megaLabelOf = k => INFO[k].name.match(/\((Mega[^)]*)\)/)?.[1] || 'Mega';
const pmdMegasOf = k => (INFO[k] && !megaCard(k) && PMD_MEGAS[BASE[INFO[k].skinOf || k]]) || [];
const stoneOf = (k, form) => stones(k).find(s => s.form === form) || null;
// those a team member brings
const stonesOf = k => stones(k).filter(s => WORN.has(s.form) || !heldItem(k));
const stoneForms = k => stonesOf(k).map(s => s.into).join(' / ');
// a pmd Mega form in the look of the skin a member wears, if there is one (Shadow Mewtwo: Shadow Mega Mewtwo X and Y); most skins have none
const inSkin = (k, form) => {
  const mega = isPmdStone(form) && SKINS[form.slice(4)]?.find(m => INFO[m].skin === INFO[team.skin[k]]?.skin);
  return mega ? `pmd:${mega}` : form;
};
// the engine's list for the members going in (patched engine: { kind: 'mega', mon: index, form?, others? } each, any number; others: the
// further forms to pick from)
const asGimmick = ([form, ...others], mon) => (form == null ? [] : [{ kind: 'mega', mon, form, others }]);
const stoneList = mons => mons.flatMap((k, mon) => asGimmick(stonesOf(k).map(s => inSkin(k, s.form)), mon));
// a bot's: each member brings all it has, and turns into the one that does best on the foe before it then (engine patch 03 pbPickForm;
// MEGA_SIG botPick), sooner by level (H51 megaAfter)
const botStones = mons => mons.flatMap((k, mon) => asGimmick(stones(k).map(s => s.form), mon));
// Form changes in battle, as in the anime: a member of one of these families switches between its forms at will (its moves change with
// its form where form-moves.js says so, HP kept
// in proportion, a short wait between changes). FORM_BASE: the label of a form whose name has none in brackets
const FORMS = [['deoxys', 'deoxysattack', 'deoxysdefense', 'deoxysspeed'], ['rotom', 'rotomheat', 'rotomwash', 'rotomfrost', 'rotomfan', 'rotommow'],
  ['meloetta', 'meloettapirouette'], ['darmanitan', 'darmanitanzen'], ['darmanitangalar', 'darmanitangalarzen'], ['castform', 'castformsunny', 'castformrainy', 'castformsnowy'],
  ['oricorio', 'oricoriopompom', 'oricoriopau', 'oricoriosensu'], ['shaymin', 'shayminsky'], ['landorus', 'landorustherian'], ['enamorus', 'enamorustherian'], ['tornadus', 'tornadustherian'], ['thundurus', 'thundurustherian'],
  ['dialga', 'dialgaorigin'], ['palkia', 'palkiaorigin'], ['giratina', 'giratinaorigin'], ['hoopa', 'hoopaunbound'], ['palafin', 'palafinhero'], ['eiscue', 'eiscuenoice'], ['zygarde10', 'zygarde', 'zygardecomplete'],
  ['kyurem', 'kyuremblack', 'kyuremwhite'], ['necrozmaduskmane', 'necrozmaultra'], ['necrozmadawnwings', 'necrozmaultra'], ['necrozma', 'necrozmaultra'], ['terapagos', 'terapagosterastal', 'terapagosstellar'], ['ogerpon', 'ogerpontealtera'], ['ogerponwellspring', 'ogerponwellspringtera'], ['ogerponwellspringmask', 'ogerponwellspringtera'],
  ['ogerponhearthflame', 'ogerponhearthflametera'], ['ogerponhearthflamemask', 'ogerponhearthflametera'], ['ogerponcornerstone', 'ogerponcornerstonetera'], ['ogerponcornerstonemask', 'ogerponcornerstonetera'],
  ['morpeko', 'morpekohangry'], ['cherrim', 'cherrimsunshine'],
  ['genesect', 'genesectdouse', 'genesectshock', 'genesectburn', 'genesectchill'], ['keldeo', 'keldeoresolute'],
  ['zacian', 'zaciancrownedsword'], ['zamazenta', 'zamazentacrownedshield'], ['eternatus', 'eternatuseternamax'], ['xerneas', 'xerneasneutral']];   // (Aegislash: the engine's own Stance Change, SIGS)
const FORM_BASE = { meloetta: 'Aria', aegislash: 'Shield', darmanitan: 'Standard', oricorio: 'Baile', shaymin: 'Land', landorus: 'Incarnate', enamorus: 'Incarnate', tornadus: 'Incarnate', thundurus: 'Incarnate',
  dialga: 'Altered', palkia: 'Altered', giratina: 'Altered', hoopa: 'Confined', palafin: 'Zero', eiscue: 'Ice Face', zygarde10: '10%', zygarde: '50%', morpeko: 'Full Belly', morpekohangry: 'Hangry',
  cherrim: 'Overcast', cherrimsunshine: 'Sunshine', genesect: 'No Drive', genesectdouse: 'Douse', genesectshock: 'Shock', genesectburn: 'Burn', genesectchill: 'Chill',
  keldeo: 'Ordinary', eternatus: 'Eternatus', xerneas: 'Active', zacian: 'Hero', zaciancrownedsword: 'Crowned', zamazenta: 'Hero', zamazentacrownedshield: 'Crowned' };
// (Arceus, Silvally: their 18 types; Deoxys's other colours)
FORMS.push(...['arceus', 'silvally'].map(f => [f, ...Object.keys(INFO).filter(k => k.startsWith(f) && k !== f && !INFO[k].skinOf)]), ['deoxysaltcolor', 'deoxysattackaltcolor', 'deoxysdefensealtcolor', 'deoxysspeedaltcolor']);
const FORM_OF = {};
for (const f of FORMS) {
  const g = f.filter(k => INFO[k]);
  if (g.length < 2) continue;
  for (const k of g) FORM_OF[k] = g;
  for (const s of SKINS[g[0]] || []) FORM_OF[s] ||= [s, ...g.slice(1)];   // (a skin of the first form changes as that form does)
}
const formLabel = k => FORM_BASE[k] || INFO[k].name.match(/\((.+)\)/)?.[1] || 'Normal';
const FORM_CD = 120;   // (ticks between two changes: 2 s)
// Cơ chế đặc trưng (signature mechanics): a family's own form change, fixed, on the form button in battle and not one of the four moves,
// as in the movies. pick: the form it turns to (-1: none); cd: ticks between two uses; cols: the lights it gathers (Arceus: its Plates);
// botPick: a bot's, when not pick; once: one use a battle, no way back; auto: it happens by itself (the button only shows it); engine: the engine's own (Aegislash)
// engine: run outside the form system - by the engine, as the species' ability (ability), or by a module of ours (keys: its species);
// the card and the info panel only tell of it
// solo: no family of forms (its other "forms" are found in battle); copy: it takes another's spec but keeps its own HP and name, back to
// itself when it leaves the field; onEntry: the form it takes by itself as it comes out (Ditto's Imposter, Terapagos's Tera Shift), the
// button for later; final: the form whose use ends it (Terapagos's Stellar); act: what a use does in place of a form change (Sketch);
// scene: its change is a scene of its own (form-scenes.js, scene-*.js, scenes-*.js), in place of the lights and the flash (2D);
// quick: its change is made at once, with no gathering of lights (Morpeko's, every few seconds, would cut its moves short);
// shows: what such a change shows in place of the ring and the shards (2D);
// lasts: ticks a change holds before it goes back to the form it came out in (its cd counts from that return);
// rests: the form it is in in its ball, whichever it left the field in;
// after: the mechanic that takes this one's place from now on, or null (Zygarde: the Cube, then Power Construct, then its Mega Stone);
// forms: the forms (their places among its specs) the player picks one of, on cards; pick is then what the cards suggest, and what a bot does
const ILLUSION = { name: 'Illusion', engine: true, ability: 'Illusion',
  desc: 'Illusion: vừa ra sân Zoroark giả làm Pokémon cuối cùng còn đứng được trong đội (hình, tên và hệ hiện ra là của con đó), như trong phim Zoroark: Bậc thầy ảo ảnh. Trúng đòn đầu tiên thì ảo ảnh tan, lộ nguyên hình. Tự động.' };
// Zygarde's second mechanic: it takes the Zygarde Cube's place once its HP is below half (SIGS.zygarde: after)
const POWER_CONSTRUCT = { name: 'Power Construct', auto: true, once: true, when: 'máu < 50%', pick: powerConstruct, scene: zygardeScene, cols: ['#3ce07a', '#1a2a20', '#a8ffcc'],
  after: (f, fm) => (fm.labels[fm.at] === 'Complete' && fm.specs[ZYGARDE_MEGA] ? ZYGARDITE_SIG : null),
  desc: 'Power Construct: khi máu xuống dưới 50%, các Cell từ khắp nơi bay về, tụ lại thành Zygarde Complete (HP gốc 216) như trong anime XY&Z. Tự động, một lần mỗi trận.' };
const anyOther = fm => fm.specs.map((_, i) => i).filter(i => i !== fm.at);
const SIGS = {
  arceus: { name: 'Multitype', cd: 480, pick: multitype, forms: anyOther, scene: arceusScene, cols: Object.values(TC),
    desc: 'Multitype + Plate: 18 tấm Plate bung ra xoay quanh Arceus, một tấm phóng lớn nhập vào bụng nó như trong loạt phim The Arceus Chronicles; Arceus đổi hệ và hình dạng theo tấm bạn chọn, gợi ý là hệ chịu tốt nhất chiêu của đối thủ (chiêu đang nhắm vào nó, không thì chiêu vừa dùng, không thì chiêu mạnh nhất), như trong phim. Judgment đổi theo hệ của Plate, chiêu hệ cũ thành chiêu hệ mới (Arceus Lửa: Hyper Beam thành Overheat). Hồi 8 giây.' },
  silvally: { name: 'RKS System', cd: 480, pick: multitype, forms: anyOther, scene: silvallyScene, cols: Object.values(TC),
    desc: 'RKS System + Memory: Silvally lắp đĩa Memory bạn chọn để đổi hệ, gợi ý là hệ chịu tốt nhất chiêu của đối thủ (chiêu đang nhắm vào nó, không thì chiêu vừa dùng, không thì chiêu mạnh nhất), như Gladion ném Fire Memory cho Silvally giữa trận trong anime. Multi-Attack đổi theo hệ của Memory, chiêu hệ cũ thành chiêu hệ mới (Silvally Lửa: Crush Claw thành chiêu Lửa). Hồi 8 giây.' },
  // (Zacian and Zamazenta take up the Rusted Sword and Shield in the middle of a battle in the anime, JN045, and keep their Crowned forms)
  zacian: { name: 'Rusted Sword', once: true, pick: powerUp, scene: zacianScene, cols: ['#4ab8f0', '#ffd23a', '#e8f4ff'],
    desc: 'Rusted Sword: Zacian ngậm thanh kiếm gỉ, hoá Crowned Sword (Fairy/Steel, Atk 150, Spe 148) như trong anime khi cùng Zamazenta đánh Eternatus. Iron Head thành Behemoth Blade. Một lần mỗi trận, giữ đến hết trận.' },
  zamazenta: { name: 'Rusted Shield', once: true, pick: powerUp, scene: zamazentaScene, cols: ['#e8433a', '#ffd23a', '#fff0e0'],
    desc: 'Rusted Shield: Zamazenta mang chiếc khiên gỉ, hoá Crowned Shield (Fighting/Steel, Def/SpD 140) như trong anime khi cùng Zacian đánh Eternatus. Iron Head thành Behemoth Bash. Một lần mỗi trận, giữ đến hết trận.' },
  // (the anime's Sword and Shield arc, JN042 to JN045; no Pokémon holds that much energy for long, and its stats are far above any other's)
  eternatus: { name: 'Darkest Day', once: true, lasts: 900, rests: 0, pick: powerUp, scene: eternatusScene, cols: ['#ff2c5c', '#5c0454', '#ff96a0'],
    desc: 'Darkest Day (Ngày Đen Tối Nhất): Eternatus hút năng lượng Dynamax từ khắp nơi vào lõi trên ngực rồi hoá Eternamax khổng lồ như trong anime và Sword/Shield (HP gốc 255, Def/SpD 250). Nó chỉ giữ được chừng ấy năng lượng trong 15 giây rồi trở lại như cũ; rút về cũng trở lại. Một lần mỗi trận.' },
  // (Neutral outside a battle, Active in one, as in the games)
  xerneas: { name: 'Active Mode', auto: true, quick: true, when: 'vừa ra sân', rests: 1, pick: () => 0, shows: xerneasShows, cols: ['#4ab8f0', '#ffd23a', '#e85ab0', '#8a62e8'],
    desc: 'Active Mode: ngoài trận sừng Xerneas xanh nhạt (Neutral); vào trận là cặp sừng sáng lên đủ màu và nó sang Active. Chỉ số không đổi, như trong game. Tự động.' },
  deoxys: { name: 'Forme Change', cd: 300, pick: formeChange, forms: anyOther, scene: deoxysScene, cols: ['#ff8a3c', '#5ad8ff'],
    desc: 'Deoxys chuyển sang dạng bạn chọn trong 4 dạng, như trong phim. Gợi ý theo thế trận: Defense khi đòn đang lao tới hoặc còn ít máu, Speed khi đối thủ ở xa hoặc rất nhanh, Attack để tấn công. Chỉ số đổi theo dạng. Hồi 5 giây.' },
  // (Dialga's and Palkia's Origin Formes, their true forms, come from the games, Legends: Arceus: no film shows them change)
  dialga: { name: 'Adamant Crystal', cd: 420, pick: other, botPick: shift, scene: dialgaScene, cols: ['#d8ecff', '#3c6ee0', '#9adcf4'],
    desc: 'Adamant Crystal: Dialga đổi qua lại giữa dạng thường và Origin Forme, hình dạng đích thực của nó, như trong Legends: Arceus (anime chưa có cảnh này): thời gian ngừng, pha lê Adamant mọc trùm lên nó, vỡ tung là nó đã đổi dạng. Origin to lớn hơn, đổi Atk 120 lấy SpD 120; cùng hệ nên giữ nguyên chiêu, Roar of Time vẫn là chiêu đặc trưng nhưng Origin dùng theo cách riêng: đồng hồ lớn hiện sau lưng, thế giới mất màu khi thời gian ngừng, đối thủ bị phong trong pha lê adamant rồi vỡ tung. Hồi 7 giây.' },
  palkia: { name: 'Lustrous Globe', cd: 420, pick: other, botPick: shift, scene: palkiaScene, cols: ['#ffe0f4', '#d870b0', '#f6f2ff'],
    desc: 'Lustrous Globe: Palkia đổi qua lại giữa dạng thường và Origin Forme, hình dạng đích thực của nó, như trong Legends: Arceus (anime chưa có cảnh này): không gian gập nó lại thành viên ngọc Lustrous Globe, ba nhát chém xé viên ngọc là nó hiện ra ở dạng kia. Origin to lớn hơn, đổi Atk 120 lấy Speed 120: nhanh hơn, hợp với Palkia cơ động; cùng hệ nên giữ nguyên chiêu, Spacial Rend vẫn là chiêu đặc trưng nhưng Origin dùng theo cách riêng: không gian quanh đối thủ cong lại, ba nhát chém cắt rách không gian rồi nổ tung, cả đòn đều dễ chí mạng. Hồi 7 giây.' },
  giratina: { ...DISTORTION_WORLD, cd: 600, pick: worldPick, botPick: worldBotPick, act: shiftWorld, cols: ['#e8c050', '#d23030', '#40305e'] },
  shaymin: { name: 'Gracidea', cd: 420, pick: other, botPick: shift, scene: shayminScene, cols: ['#ff8fc8', '#ffffff', '#7ad04a'],
    desc: 'Phấn hoa Gracidea đổi Shaymin qua lại giữa Land Forme và Sky Forme (Grass/Flying: nhanh và mạnh hơn nhưng mỏng hơn) như trong phim. Hồi 7 giây.' },
  hoopa: { name: 'Prison Bottle', cd: 480, pick: other, botPick: shift, scene: hoopaScene, cols: ['#ffd23a', '#b04ad8', '#ff7ad8'],
    desc: 'Bình Prison Bottle đổi Hoopa qua lại giữa Confined (Psychic/Ghost) và Unbound khổng lồ (Psychic/Dark, Atk 160 / SpA 170) như trong phim: bóng tối trong bình trùm lấy nó rồi phình thành khổng lồ, lúc về nó hoá ánh sáng bị hút lại vào bình. Hồi 8 giây.' },
  meloetta: { name: 'Relic Song', auto: true, quick: true, when: 'sau khi hát Relic Song', pick: relicSongForm, scene: meloettaScene, cols: ['#5ad0a0', '#ffffff', '#ffd75a'],
    desc: 'Hát xong chiêu Relic Song, Meloetta đổi qua lại giữa Aria (Normal/Psychic, đánh đặc biệt) và Pirouette (Normal/Fighting, đánh vật lý, nhanh), như trong game và anime. Phải mang Relic Song trong 4 chiêu.' },
  zygarde: { name: 'Zygarde Cube', cd: 420, pick: other, botPick: cubePick, after: f => (f.hp / f.maxHp < .5 ? POWER_CONSTRUCT : null), cols: POWER_CONSTRUCT.cols,
    desc: `Zygarde Cube đổi Zygarde qua lại giữa 10% (nhanh hơn nhưng mỏng hơn) và 50% (trâu hơn), giữ tỉ lệ máu. Hồi 7 giây. ${POWER_CONSTRUCT.desc} Từ dạng Complete nó còn tiến hoá Mega được.` },
  keldeo: { name: 'Resolute Form', auto: true, once: true, when: 'máu < 50%', pick: resolute, scene: keldeoScene, cols: ['#e8433a', '#4ab8f0', '#ffe07a'],
    desc: 'Resolute Form: khi máu xuống dưới 50%, Keldeo tìm được quyết tâm và hoá dạng Resolute (sừng dài, bờm rực) như trong phim Kyurem vs. the Sword of Justice. Chỉ số giữ nguyên như trong game. Tự động, một lần mỗi trận. Hình dạng Resolute: PowerCristal.' },
  necrozma: { name: 'Ultra Burst', once: true, pick: powerUp, scene: necrozmaScene, cols: ['#fff6c0', '#ffd84a', '#ffffff'],
    desc: 'Ultra Burst: ánh sáng từ khắp nơi đổ về, thân Necrozma vỡ thành những mảnh vàng rồi ghép lại thành Ultra Necrozma như trong anime (Psychic/Dragon, Atk/SpA 167, Spe 129). Một lần mỗi trận, không trở lại.' },
  kyurem: { name: 'DNA Splicers', cd: 1200, lasts: 900, pick: dnaSplicers, forms: fusions, scene: kyuremScene, cols: ['#9ad8ff', '#3a3a58', '#ff9a5a'],
    desc: 'DNA Splicers: bấm để Kyurem hoá Black Kyurem (Atk 170) hoặc White Kyurem (SpA 170); bạn chọn dạng, gợi ý là dạng có lợi thế trước hệ của đối thủ. Chiêu đổi theo dạng như trong Black 2/White 2: Glaciate thành Freeze Shock / Ice Burn, Blizzard (hoặc Scary Face) thành Fusion Bolt (hệ Điện) / Fusion Flare (hệ Lửa); Black đổi chiêu đặc biệt sang chiêu vật lý cùng hệ (Dragon Pulse thành Dragon Claw), White đổi chiêu vật lý sang chiêu đặc biệt. Giữ 15 giây rồi trở về dạng ban đầu. Hồi 20 giây.' },
  rotom: { name: 'Rotom Catalog', cd: 360, pick: multitype, forms: anyOther, scene: rotomScene, cols: ['#ffe14a', '#ff7a3c', '#4aa8ff', '#aef0ff', '#d8e8f8', '#6ad04a'],
    desc: 'Rotom nhập vào đồ điện như trong anime (Heat: lò vi sóng, Wash: máy giặt, Frost: tủ lạnh, Fan: quạt, Mow: máy cắt cỏ), bạn chọn dạng, gợi ý là dạng có hệ chịu tốt nhất chiêu của đối thủ. Chiêu hệ Ghost đổi thành chiêu riêng của từng dạng: Overheat, Hydro Pump, Blizzard, Air Slash, Leaf Storm. Hồi 6 giây.' },
  castform: { name: 'Forecast', auto: true, cd: 60, when: 'theo thời tiết', pick: forecast, scene: castformScene, cols: ['#ffffff', '#ffb040', '#5aa8ff', '#c8f0ff'],
    desc: 'Forecast: Castform tự đổi dạng theo thời tiết như trong anime: nắng thành Sunny (Fire), mưa thành Rainy (Water), mưa đá thành Snowy (Ice), hết thời tiết lại Normal. Cần có người gọi thời tiết (Sunny Day, Rain Dance, Hail, Drought, Drizzle…).' },
  darmanitan: { name: 'Zen Mode', auto: true, cd: 60, when: 'máu < 50%', pick: zenMode, scene: darmanitanScene, cols: ['#ff5a2a', '#ffd04a', '#7ac8ff'],
    desc: 'Zen Mode: máu xuống dưới 50% thì Darmanitan ngồi thiền hoá Zen Mode (Fire/Psychic, Sp. Atk 140), máu lên lại trên 50% thì về Standard. Darmanitan Galar thì hoá người tuyết bốc lửa (Ice/Fire, Atk 160, Spe 135). Tự động.' },
  oricorio: { name: 'Nectar', cd: 360, pick: multitype, forms: anyOther, scene: oricorioScene, cols: ['#e8402a', '#ffe04a', '#ff8ac8', '#a070e0'],
    desc: "Oricorio hút mật hoa để đổi điệu nhảy và hệ như trong anime: Baile (Fire), Pom-Pom (Electric), Pa'u (Psychic), Sensu (Ghost). Bạn chọn điệu, gợi ý là điệu có hệ chịu tốt nhất chiêu của đối thủ. Hồi 6 giây. Dancer: ai trên sân dùng chiêu nhảy (Swords Dance, Dragon Dance, Quiver Dance, Fiery Dance, Petal Dance, Feather Dance) thì Oricorio nhảy theo ngay." },
  landorus: { name: 'Reveal Glass', cd: 420, pick: other, botPick: shift, scene: forceScene, cols: ['#e0a050', '#ff6a3a', '#8a5a3a'],
    desc: 'Gương Reveal Glass đổi Landorus qua lại giữa Incarnate và Therian (Atk 145, Intimidate) như trong anime. Hồi 7 giây.' },
  tornadus: { name: 'Reveal Glass', cd: 420, pick: other, botPick: shift, scene: forceScene, cols: ['#6ad04a', '#a070e0', '#ffffff'],
    desc: 'Gương Reveal Glass đổi Tornadus qua lại giữa Incarnate (Atk 115, Prankster) và Therian (chim khổng lồ, hệ Flying, Spe 121, Regenerator) như trong anime. Hình dạng Therian: PowerCristal. Hồi 7 giây.' },
  thundurus: { name: 'Reveal Glass', cd: 420, pick: other, botPick: shift, scene: forceScene, cols: ['#4a8cf0', '#ffd23a', '#ffffff'],
    desc: 'Gương Reveal Glass đổi Thundurus qua lại giữa Incarnate (Atk 115, Prankster) và Therian (SpA 145, Volt Absorb) như trong anime. Hình dạng Therian: PowerCristal. Hồi 7 giây.' },
  enamorus: { name: 'Reveal Glass', cd: 420, pick: other, botPick: shift, scene: forceScene, cols: ['#ff8ac8', '#ffd0e8', '#c04a8a'],
    desc: 'Gương Reveal Glass đổi Enamorus qua lại giữa Incarnate (nhanh) và Therian (chịu đòn tốt hơn: Def 110 / Sp. Def 100) như trong Legends: Arceus. Hồi 7 giây.' },
  palafin: { name: 'Zero to Hero', auto: true, once: true, when: 'rút về rồi ra lại', pick: zeroToHero, scene: palafinScene, cols: ['#5ac8ff', '#2a6ad8', '#ffffff'],
    desc: 'Zero to Hero: Palafin rút về rồi ra sân lại thì hoá Hero (Atk 160), như trong Scarlet/Violet. Tự động, một lần mỗi trận, không trở lại.' },
  eiscue: { name: 'Ice Face', auto: true, when: 'đỡ đòn vật lý đầu', pick: iceFace, scene: eiscueScene, cols: ['#c8f0ff', '#ffffff', '#5a9ae8'],
    desc: 'Ice Face: khối băng trên đầu Eiscue đỡ trọn đòn vật lý đầu tiên rồi vỡ, Eiscue thành Noice Face (nhanh hơn, chịu đòn kém hơn); mưa đá đông băng lại. Tự động.' },
  terapagos: { name: 'Terastallize', onEntry: teraShift, final: 2, pick: teraPick, scene: terapagosScene, cols: ['#ff7896', '#ffdc5a', '#6ed2ff', '#aa78ff', '#ffffff'], desc: TERA_DESC },
  ogerpon: { name: 'Terastallize', once: true, pick: powerUp, scene: terapagosScene, cols: ['#6adc78', '#50a0ff', '#ff6e3c', '#beb496', '#ffffff'], desc: OGERPON_TERA_DESC },
  smeargle: { name: 'Sketch', solo: true, act: sketch, cd: 360, pick: sketchPick, botPick: sketchBotPick, cols: ['#ff5a5a', '#ffd23a', '#5ac85a', '#4a8cf0', '#c070f0'],
    desc: 'Sketch: Smeargle vẽ lại chiêu đối thủ vừa dùng thành chiêu của mình đến hết trận (thay chiêu yếu nhất), như trong anime. Bấm khi đối thủ vừa tung chiêu Smeargle chưa có. Hồi 6 giây.' },
  ditto: { name: 'Transform', solo: true, copy: true, onEntry: transformInto, cd: 300, pick: transformInto, scene: dittoScene, cols: ['#c8a0f0', '#f0e0ff', '#8a62c8'],
    desc: 'Imposter + Transform: vừa ra sân Ditto tự biến thành Pokémon đối thủ, như trong phim: chép hình dạng, hệ, chỉ số (trừ HP), ability và cả 4 chiêu. Đối thủ đổi con khác thì bấm Transform để chép con mới. Rút về thì Ditto trở lại hình gốc. Hồi 5 giây.' },
  zoroark: ILLUSION, zorua: ILLUSION,
  mimikyu: { name: 'Disguise', engine: true, ability: 'Disguise',
    desc: 'Disguise: bộ đồ hoá trang Pikachu đỡ trọn đòn đầu tiên rồi gục xuống, Mimikyu lộ mặt thật như trong anime; từ đòn thứ hai mới mất máu. Tự động.' },
  tatsugiri: { name: 'Commander', engine: true, ability: 'Commander', desc: COMMANDER_DESC },
  kecleon: { name: 'Color Change', engine: true, keys: ['kecleon'], desc: COLOR_CHANGE_DESC },
  cramorant: { name: 'Gulp Missile', engine: true, keys: ['cramorant'], desc: GULP_DESC },
  cherrim: { name: 'Flower Gift', auto: true, cd: 30, when: 'trời nắng', pick: flowerGift, scene: cherrimScene, cols: ['#ff8ac8', '#ffd870', '#ffffff'], desc: FLOWER_GIFT_DESC },
  genesect: { name: 'Drive', cd: 300, pick: drivePick, forms: anyOther, scene: genesectScene, cols: ['#4a8cf0', '#ffd23a', '#ff6a3a', '#9ae8ff'], desc: DRIVE_DESC },
  golisopod: { name: 'Emergency Exit', engine: true, ability: 'Emergency Exit',
    desc: 'Emergency Exit: một đòn làm máu Golisopod tụt xuống dưới nửa thì được đổi Pokémon ngay, không phải chờ, như trong game. Tự động.' },
  wimpod: { name: 'Wimp Out', engine: true, keys: ['wimpod'],
    desc: 'Wimp Out: một đòn làm máu Wimpod tụt xuống dưới nửa thì được đổi Pokémon ngay, không phải chờ (Wimpod nhút nhát bỏ chạy), như trong game. Tự động.' },
  morpeko: { name: 'Hunger Switch', auto: true, quick: true, cd: HUNGER_TICKS, when: 'mỗi 3,6 giây', pick: hungerSwitch, shows: morpekoShows, cols: ['#ffd23a', '#7a4ad8'], desc: HUNGER_DESC },
  wishiwashi: { name: 'Schooling', engine: true, ability: 'Schooling',
    desc: 'Schooling: Wishiwashi đánh trong hình dạng cả đàn cá khổng lồ (chỉ số rất cao), như trong anime. Máu còn 25% trở xuống thì đàn cá tan, chỉ còn một con cá nhỏ. Tự động.' },
  minior: { name: 'Shields Down', solo: true, auto: true, cd: 30, when: 'máu ≤ 50%', pick: shieldsDown, scene: miniorScene, cols: ['#c8a070', '#ff5a5a', '#ffd23a', '#5ac85a', '#4a8cf0', '#a070f0'], desc: SHIELDS_DOWN_DESC },
  dondozo: { name: 'Commander', engine: true, keys: ['dondozo'], desc: COMMANDER_DESC },
  shedinja: { name: 'Wonder Guard', engine: true, ability: 'Wonder Guard',
    desc: 'Wonder Guard: chỉ đòn siêu hiệu quả mới làm Shedinja mất máu; độc, bỏng, thời tiết, bẫy và phản lực không làm gì được. Đổi lại Shedinja chỉ có 1 HP. Tự động.' },
  aegislash: { name: 'Stance Change', engine: true, ability: 'Stance Change',
    desc: "Stance Change: Aegislash tự sang Blade Forme khi tung chiêu tấn công và về Shield Forme khi dùng King's Shield (đổi Atk/SpA với Def/SpD)." },
};
// a pmd Mega form's evolution (isPmdStone): the member's own button, once a battle, as a Mega Evolution is
const MEGA_SIG = { name: 'Mega Evolution', once: true, mega: true, pick: megaPick, botPick: powerUp, forms: fm => (fm.done ? [] : fm.specs.map((_, i) => i).slice(1).sort((a, b) => (fm.labels[a] < fm.labels[b] ? -1 : 1))),
  desc: 'Mega Evolution: đá Mega phản ứng với Key Stone, Pokémon tiến hoá Mega đến hết trận. Một lần mỗi trận.' };
// Zygarde's: only from its Complete Forme (POWER_CONSTRUCT), as in Legends: Z-A. ZYGARDE_MEGA: where its Mega form is among its specs
const ZYGARDE_MEGA = FORM_OF.zygarde.length;
const ZYGARDITE_SIG = { ...MEGA_SIG, pick: (b, f, fm) => (fm.done ? -1 : ZYGARDE_MEGA), botPick: undefined, forms: undefined };
// Rayquaza's needs no stone: Dragon Ascent among its four moves, as in the games (Omega Ruby / Alpha Sapphire)
const DRAGON_ASCENT_SIG = { ...MEGA_SIG,
  desc: 'Mega Evolution nhờ Dragon Ascent: Rayquaza không cần đá Mega, chỉ cần mang Dragon Ascent trong 4 chiêu là tiến hoá Mega Rayquaza trong trận, như trong game. Một lần mỗi trận.' };
const canDragonAscentMega = k => /^rayquaza(?!mega)/.test(k) && !!INFO.rayquazamega;
const DRAGON_ASCENT_STONE = 'pmd:rayquazamega', knowsDragonAscentMega = (k, moves) => canDragonAscentMega(k) && !!moves?.some(id => moveName(id) === 'Dragon Ascent');
const SIG_KEY = new RegExp(`^(${Object.keys(SIGS).join('|')})`);
const sigOf = k => { const s = SIGS[k.match(SIG_KEY)?.[1]]; return s && (s.engine ? INFO[k]?.ability === s.ability || s.keys?.includes(k) : s.solo || FORM_OF[k]) ? s : null; };
// an engine-run mechanic's ability the engine's data leaves off a species (Zorua's Illusion: an Asterra / pmd species); given to its spec
const ENGINE_SIG_ABILITIES = new Set(['Illusion', 'Disguise', 'Wonder Guard', 'Emergency Exit']);
const ENGINE_ABILITY_AS = { 'Wimp Out': 'Emergency Exit' };   // (an ability the engine runs under another's name, the same in the games)
const grantSigAbility = (spec, ability) => {
  const runs = ENGINE_ABILITY_AS[ability] || ability;
  if (spec && (!spec.rkAbility || spec.rkAbility === ability) && ENGINE_SIG_ABILITIES.has(runs)) Object.assign(spec, { rkAbility: runs, abilityName: ability.toUpperCase() });
};
const formsText = k => (sigOf(k) ? `Cơ chế đặc trưng ${sigOf(k).name}: ${sigOf(k).auto || sigOf(k).engine ? 'tự động trong trận' : 'nút riêng trong trận, cố định, không chiếm chỗ 4 chiêu'}${sigOf(k).once ? ', một lần mỗi trận' : ''}.`
  : `Đổi dạng trong trận (nút Đổi dạng, cách nhau 2 giây): ${FORM_OF[k].map(formLabel).join(' / ')}${movesChange(k) ? '' : ', giữ nguyên chiêu'}.`) + (movesChange(k) ? ` ${FORM_MOVES_TEXT}` : '');
// whether a member's moves change with its form (form-moves.js)
const movesChange = k => !!FORM_OF[k]?.some(x => x !== k && changesMovesWithForm(INFO[k], INFO[x]));
// custom: a Custom battle's own settings: its line-up, your trainer, the map ('' the wheel picks), each team's size (yours, then the bots')
// items: whether the battle has the items that make a Pokémon stronger (HELD, a Pikachu's Light Ball); those that turn it (stones, Orbs, the Dynamax
// Band, Memories) always go in
// randomMoves: whether everyone comes with any moves it can learn, not those it is known for (drawMoves)
// view: one of VIEWS
const set = { view: '2d', format: '3v3', items: false, randomMoves: false, botPick: false, bots: [0, 1, 2].map(() => ({ trainer: '', mons: [] })),
  custom: { allies: 0, foes: 1, trainer: 'red', map: '', sizes: Array(MAX_TEAMS).fill(SIZES.custom) } };
/** The ways to look at a battle: the engine's own; the arena in depth with every Pokémon a flat card, as in the Adventure's; with 3D models,
 *  from behind yours or from the side. */
const VIEWS = NO3D ? { '2d': '2D', cards: '2.5D' } : { '2d': '2D', cards: '2.5D', chase: '3D', broadcast: '3D TV' };
/** Whether a view shows the Pokémon as 3D models. 2.5D does not: it is the 2D battle, its arena and camera, seen in depth. */
const showsModels = view => view === 'chase' || view === 'broadcast';
/** The trainers besides you: on your side, and against you (a Free-for-all has none on a side). @returns {import('./custom-battle.js').Lineup} */
const lineup = () => (set.format === 'custom' ? set.custom : set.format === 'tag' ? { allies: 1, foes: 2 } : { allies: 0, foes: 1 });
/** More than two trainers on two sides: a battle of places, in 2D only. */
const manyTrainers = () => lineup().allies + lineup().foes > 1;
/** How many Pokémon a team brings. @param {number} t -1 yours, else a bot's */
const sizeOf = t => (set.format === 'custom' ? set.custom.sizes[t + 1] : SIZES[set.format]);
const myTrainer = () => (set.format === 'custom' ? set.custom.trainer : 'red');
/** Whether the view can be picked: a battle of places is in 2D only, Battle Royale has a page of its own. */
const picksView = () => set.format !== 'dbl' && set.format !== 'royale' && !manyTrainers();
/** Whether the battle is to be seen in depth: 2.5D or 3D. */
const wantsDepth = () => set.view !== '2d' && picksView();
/** Every map the battle may be fought on. A battle field (field.js) is for 2D with two sides facing, not a Free-for-all. */
const mapsFor = E => allMaps(E.ARENAS).filter(m => !m.field || (!wantsDepth() && set.format !== 'ffa'));
let editing = null, peeking = null, usage = {};
/** Any moves a Pokémon can learn, as many as it brings, two of them attacks at least. @param {string} k @returns {string[]} move ids */
function randomMoves(k) {
  const { pool } = INFO[learner(k)], attacks = pick(pool.filter(m => moveCat(m) !== 'status'), 2);
  return pick([...attacks, ...pick(pool.filter(m => !attacks.includes(m)), movesWanted(k) - attacks.length)], movesWanted(k)).map(m => m.id);
}
/** The moves it is known for in the anime: its most telling one and, where more than four are known, three of the others at random. */
function knownMoves(k) {
  const { animeMoves, defaults } = INFO[learner(k)];
  return legalMoves(learner(k), animeMoves ? [animeMoves[0], ...pick(animeMoves.slice(1), 3)] : defaults);   // (topped up to four: Magikarp knows two)
}
/** The moves a Pokémon comes with, yours or a bot's, as the switch "Chiêu ngẫu nhiên" has it. */
const drawMoves = k => (set.randomMoves ? randomMoves : knownMoves)(k);
const movesOf = k => team.moves[k] ||= drawMoves(k);
/** What a member holds in battle: nothing while set.items is off, its pick kept for when it is on again. */
const heldItem = k => (set.items && team.items[k]) || null;
// The team the list on the right fills: -1 yours, else a custom bot team's number (Tự chọn: the pen on a team's heading picks it)
let target = -1;
const targetMons = () => target < 0 ? team.mons : set.bots[target].mons;
// the × on a team member's corner: out of the team in one press (the site's .rmx)
const removeX = (name, drop) => { const x = el('button', 'rmx', '×'); x.type = 'button'; x.title = `Bỏ ${name}`; x.setAttribute('aria-label', `Bỏ ${name} khỏi đội`); x.onclick = drop; return x; };

// ---------- builder ----------
function drawBuilder() {
  $('teamCount').textContent = `(${team.mons.length}/${SIZE})`;
  $('team').replaceChildren(...Array.from({ length: SIZE }, (_, i) => {
    const li = el('li'), k = team.mons[i], b = el('button');
    if (k) {
      const mv = movesOf(k), short = mv.length < movesWanted(k);
      li.className = 'filled' + (editing === k ? ' editing' : '') + (short ? ' incomplete' : '');
      b.setAttribute('aria-label', `${INFO[k].name}: chiêu, đồ cầm, dạng, skin`); b.dataset.f = `slot-${k}`;
      b.append(portrait(worn(k)), el('div', 'nm', INFO[k].name));
      if (i === 0) b.append(el('div', 'lead', 'Lead'));
      if (team.shiny[k] && hasShiny(worn(k))) { const t = el('span', 'shinytag', '✨'); t.title = 'Shiny'; b.append(t); }
      if (heldItem(k)) { const img = new Image(); img.src = itemIconURL(team.items[k]); img.className = 'helditem'; img.title = H.HELD[team.items[k]].name; b.append(img); }
      if (stonesOf(k).length) { const img = new Image(); img.src = stonePicture(k, stonesOf(k)[0]); img.className = 'helditem'; img.title = `Trong trận hoá ${stoneForms(k)}`; b.append(img); }
      if (short) { const ml = el('div', 'mlist'); ml.append(el('span', 'missing', `thiếu ${movesWanted(k) - mv.length} chiêu`)); b.append(ml); }   // (its moves: in its detail)
      b.onclick = () => openDetail(k);
      li.append(b, removeX(INFO[k].name, () => removeMon(k)));
    } else {
      b.append(el('span', 'add', '+'), el('span', 'empty', i === 0 ? 'Thêm con dẫn đầu' : 'Thêm Pokémon'));
      b.onclick = () => editTeam(-1, true);
      li.append(b);
    }
    return li;
  }));
  $('editMine').hidden = !botTeamsShown();
  $('editMine').setAttribute('aria-pressed', String(target < 0));
  $('editMine').parentElement.classList.toggle('on', botTeamsShown() && target < 0);
  $('myTools').replaceChildren(...set.format === 'custom' ? [trainerButton('đội của bạn', TRAINERS, myTrainer(), t => { set.custom.trainer = t; drawBuilder(); }), sizeSelect(-1, 'đội của bạn')] : []);
  drawBotTeams();
  drawEditor();
  drawRoster();
  drawStatus();
}

// A press on a card picks the Pokémon, a second press drops it: picking a team takes one press each, its details come after (the
// team's slots, a card's i)
function addMon(k, btn) {
  const who = heldBy(k, -1);
  if (who) { toast(`${INFO[k].name} đã ở ${who}.`); shake(btn); return; }
  if (team.mons.length >= SIZE) { toast(`Đội đã đủ (${SIZE}/${SIZE}). Bấm một con đang chọn để bỏ bớt.`); shake(btn); return; }
  team.mons.push(k); movesOf(k);
  if (peeking === k) [editing, peeking] = [k, null];   // (added from its detail: the detail stays open, as its editor)
  toast(`${INFO[k].name} đã vào đội (${team.mons.length}/${SIZE}).`);
  drawBuilder();
}
function removeMon(k) {
  const i = team.mons.indexOf(k);
  team.mons.splice(i, 1);
  delete team.items[k]; delete team.shiny[k]; delete team.skin[k];
  toast(`Đã bỏ ${INFO[k].name} khỏi đội.`);
  editing === k ? closeDetail() : drawBuilder();
}
// Random picks, the bots' and yours: from everyone the builder lists, Asterra / PMD species too, though not one of those that can still
// evolve (a ranked bot brings fully evolved ones). A 3D view picked: not one without a 3D model (flat), which would turn it 2D
const canDraw = k => !(INFO[k].adv && INFO[k].nfe) && !(wantsDepth() && showsModels(set.view) && INFO[k].flat);
/** A Monotype team's type: one its picks share, else one at random that enough Pokémon have. @param {string[]} mons @returns {string} */
const drawType = mons => R.sharedTypes(mons)[0]
  || pick(Object.keys(TC).filter(t => BASES.filter(k => FAM[k].some(m => canDraw(m) && INFO[m].types.includes(t))).length >= 9), 1)[0];
/**
 * A team's picks, filled up with random Pokémon (each in one of its forms, at random).
 * @param {number} size  how many the team brings
 * @param {string[]} have  its picks
 * @param {Set<string>} used  the Pokémon (BASE) already in a team; those drawn join it
 * @param {?string} type  Monotype: the type they all have
 * @returns {string[]}
 */
function drawMons(size, have, used, type) {
  const formsOf = k => FAM[k].filter(m => canDraw(m) && (!type || INFO[m].types.includes(type)));
  const drawn = pick(BASES.filter(k => !used.has(k) && formsOf(k).length), Math.max(0, size - have.length));
  for (const k of drawn) used.add(k);
  return [...have, ...drawn.map(k => pick(formsOf(k), 1)[0])];
}
/** The 🎲 button: fills your team's empty places at random; a full team, or picks of no one type in Monotype, are drawn anew. */
function randomTeam() {
  const mono = set.format === 'mono';
  if (team.mons.length >= SIZE || (mono && !R.sharedTypes(team.mons).length)) Object.assign(team, { mons: [], items: {}, shiny: {}, skin: {} });
  const others = botTeamsShown() ? botNames(set.format).flatMap((_, i) => set.bots[i].mons) : [];
  team.mons = drawMons(SIZE, team.mons, new Set([...team.mons, ...others].map(k => BASE[k])), mono ? drawType(team.mons) : null);
  drawBuilder();
}
$('randomBtn').onclick = randomTeam;
// a member takes another of its forms: the same place, held item and shiny; its moves where the form has them; its skin was the old form's
function swapMon(k, m) {
  team.mons[team.mons.indexOf(k)] = m;
  for (const o of [team.items, team.shiny]) if (k in o) { o[m] = o[k]; delete o[k]; }
  team.moves[m] = legalMoves(m, team.moves[k] || []);
  delete team.moves[k]; delete team.skin[k];
  if (editing === k) editing = m;
}

// ---------- a Pokémon's detail ----------
// One dialog over the builder: the Pokémon's card, as those of a battle, which turns over to its stats and facts, and its parts in tabs,
// so none of them takes a long scroll: info (abilities, mechanics), moves (search, category, order), held item, forms and skins (picture
// grids a page at a time). The whole screen on a phone, upright (tabs across the top) or sideways (tabs down the left), the card in the
// info tab; a large panel on a computer, the card beside whichever tab is open (CARD_BESIDE).
// A team member's can be changed (editing); a Pokémon not in the team is only looked at, with a button to add it (peeking).
// Opening it adds a history entry, so Back (a phone's; the app's too: MainActivity goes back in the page) closes it
const DETAIL_TABS = { info: 'Thông tin', moves: 'Chiêu', held: 'Đồ cầm', forms: 'Dạng', skins: 'Skin' };
const CARD_BESIDE = matchMedia('(min-width: 960px) and (min-height: 501px)');   // (main.css has the same)
CARD_BESIDE.onchange = () => drawEditor();
const MOVE_CATS = { '': 'Tất cả', phys: 'Vật lý', spec: 'Đặc biệt', status: 'Trạng thái' }, MOVE_ORDERS = { '': 'Thứ tự gốc', pow: 'Mạnh nhất trước' };
const moveCat = m => m.cat === 'phys' || m.cat === 'spec' ? m.cat : 'status';
// what the dialog shows: its tab, the move list's search / category / order, the picture grid's search and page (null: the page
// of the picked one); shown: the Pokémon and tab drawn last (a redraw of the same keeps the scroll); opener: the focus to go back to;
// turned: whether its card shows the back; card: the one drawn last, and of whom (a redraw of the same keeps it, its picture playing on)
const detail = { tab: CARD_BESIDE.matches ? 'moves' : 'info', q: '', cat: '', order: '', artQ: '', page: null, shown: '', opener: '', turned: false, card: null, cardOf: '' };
// controls carry data-f, a name that outlives a redraw: the focus goes back to the control of the same name
const refocus = (root, f) => f && root.querySelector(`[data-f="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
// the history entry the dialog adds, this page load's own (a reload keeps an entry's state: an older one is not the dialog's)
const DETAIL_ENTRY = `detail-${Math.random()}`;

/** Turns the detail to a Pokémon, without drawing it. */
const showDetailOf = k => { [editing, peeking] = team.mons.includes(k) ? [k, null] : [null, k]; };
/** Opens the detail of a Pokémon: its editor when it is in the team, else a look at it. @param {string} k species key */
function openDetail(k) {
  if (!editing && !peeking) { detail.opener = document.activeElement?.dataset?.f || ''; history.pushState({ detail: DETAIL_ENTRY }, ''); }
  if (k !== (editing || peeking)) Object.assign(detail, { q: '', artQ: '', page: null });
  showDetailOf(k);
  drawBuilder();
}
/** Closes the detail (✕, Esc, Back, a press outside it) and gives the focus back to what opened it. */
function closeDetail() {
  if (!editing && !peeking) return;
  editing = peeking = null;
  drawBuilder();
  refocus(document, detail.opener);
  if (history.state?.detail === DETAIL_ENTRY) history.back();   // (drops the entry Back would close it with: its popstate finds it closed)
}
addEventListener('popstate', closeDetail);
addEventListener('keydown', e => { if (e.key === 'Escape' && (editing || peeking)) closeDetail(); });
$('detail').onclick = e => e.target === $('detail') && closeDetail();
// the picture grids fit their pages to the dialog: drawn again when it turns or a window is resized (not when a phone's keyboard
// takes the height: the search box would lose it)
let detailWidth = innerWidth;
addEventListener('resize', () => { if (innerWidth === detailWidth) return; detailWidth = innerWidth; if ((editing || peeking) && /forms|skins/.test(detail.tab)) { detail.page = null; drawEditor(); } });

function drawEditor() {
  stopPreview();
  const k = editing || peeking, dlg = $('detail'), mine = !!editing;
  // a redraw keeps the tab where it was scrolled to and the focus where it was (a move just picked, the search box)
  const was = dlg.querySelector('.dbody'), focused = document.activeElement?.closest?.('#detail [data-f]');
  const keep = { top: was?.scrollTop || 0, f: focused?.dataset.f, caret: focused?.selectionStart };
  dlg.hidden = !k;
  document.documentElement.classList.toggle('detail-open', !!k);
  for (const part of [document.querySelector('header.bar'), document.querySelector('main')]) part.inert = !!k;
  if (!k) { dlg.replaceChildren(); detail.shown = ''; return; }
  const hasForms = FAM[BASE[k]]?.length > 1 && BASE[k] !== 'silvally';   // (Silvally: its Memory, in the held items)
  const canHold = mine && (set.items || BASE[k] === 'silvally');   // (items switched off: a Memory only)
  const tabs = INFO[k].megaOf ? ['info'] : ['info', 'moves', ...canHold ? ['held'] : [], ...hasForms ? ['forms'] : [], ...mine && SKINS[k] ? ['skins'] : []];
  if (!tabs.includes(detail.tab)) detail.tab = INFO[k].megaOf ? 'info' : 'moves';
  const box = el('div', 'dbox'), body = el('div', 'dbody');
  body.id = 'detailBody'; body.setAttribute('role', 'tabpanel');
  box.append(detailHead(k, mine), detailSide(k, mine, tabs), body);
  if (CARD_BESIDE.matches) box.append(detailCard(k, mine));
  else if (detail.tab === 'info') { body.classList.add('withcard'); body.append(detailCard(k, mine)); }
  dlg.replaceChildren(box);
  ({ moves: drawMovesTab, held: () => body.append(heldPick(k)), forms: drawFormsTab, skins: drawSkinsTab, info: drawInfoTab })[detail.tab](k, body, mine);
  if (detail.shown === `${k}|${detail.tab}`) body.scrollTop = keep.top;
  detail.shown = `${k}|${detail.tab}`;
  if (keep.f && dlg.querySelector(`[data-f="${CSS.escape(keep.f)}"]`)) { refocus(dlg, keep.f); if (keep.caret != null) document.activeElement.setSelectionRange?.(keep.caret, keep.caret); }
  else refocus(dlg, `tab-${detail.tab}`);   // (into the dialog, not its search box: on a phone the keyboard would pop up)
}

// The dialog's top: its portrait (its skin's), its place in the team with the way to the others, close
function detailHead(k, mine) {
  const p = INFO[k], head = el('div', 'dhead'), name = el('div', 'dname'), types = el('span', 'types'), title = el('b', '', p.name);
  const iconBtn = (text, label, f, onClick) => { const b = el('button', 'ghost icon', text); b.setAttribute('aria-label', label); b.dataset.f = f; b.onclick = onClick; return b; };
  p.types.forEach(t => types.append(typeChip(t)));
  title.id = 'detailTitle';
  name.append(title, types);
  head.append(portrait(mine ? worn(k) : k), name);
  if (mine && team.mons.length > 1) {
    const i = team.mons.indexOf(k), n = team.mons.length, nav = el('div', 'dnav');
    nav.append(iconBtn('‹', 'Con trước trong đội', 'prev', () => openDetail(team.mons[(i + n - 1) % n])), el('span', 'muted small', `${i + 1}/${n}`),
      iconBtn('›', 'Con sau trong đội', 'next', () => openDetail(team.mons[(i + 1) % n])));
    head.append(nav);
  }
  head.append(iconBtn('✕', 'Đóng', 'close', closeDetail));
  return head;
}

// Its card, kept from the last redraw when it is the same Pokémon in the same look
function detailCard(k, mine) {
  const look = mine ? worn(k) : k, shiny = mine && !!team.shiny[k] && hasShiny(look), cardOf = `${k}|${look}|${shiny}`;
  if (detail.cardOf !== cardOf) Object.assign(detail, { card: pokemonCard(k, look, shiny), cardOf });
  return detail.card;
}
const TURN_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14.3-4L3 10M4 13a8 8 0 0 0 14.3 4L21 14"/><path d="M3 4.5V10h5.5M21 19.5V14h-5.5"/></svg>';
/**
 * A Pokémon's card, in the look of those of a battle (openPick): a press turns it over to its base stats and what the Pokédex tells of it.
 * @param {string} k  species key
 * @param {string} look  the key it is drawn as: its skin, if it wears one
 * @param {boolean} shiny
 */
function pokemonCard(k, look, shiny) {
  const p = INFO[k], card = el('div', 'pokecard'), inner = el('div', 'pokein'), front = el('div', 'pokeface pokefront'), back = el('div', 'pokeface pokeback');
  const types = el('div', 'types'), art = el('div', 'pokeart'), hint = el('div', 'pokehint'), turn = el('button', 'flat poketurn');
  const title = () => [el('div', 'pokenum', `No.${String(p.num).padStart(4, '0')}`), el('b', 'pokename', p.name)];
  card.style.setProperty('--tc', TC[p.types[0]]); card.style.setProperty('--n', Math.max(9, p.name.length));
  p.types.forEach(t => types.append(typeChip(t)));
  art.append(cardArt(look, shiny)); if (shiny) art.append(el('i', 'pokeshiny', '✨'));
  hint.innerHTML = `${TURN_ICON}<span>Xem chỉ số</span>`; turn.innerHTML = TURN_ICON;
  front.append(...title(), types, art, hint);
  const head = el('div', 'pokehead'); head.append(...title());
  back.append(head, ...cardBack(k));
  inner.append(front, back); card.append(inner, turn);
  turn.type = 'button'; turn.dataset.f = 'turn'; turn.title = 'Xoay thẻ'; turn.setAttribute('aria-label', 'Xoay thẻ: chỉ số và thông tin');
  const show = () => { card.classList.toggle('turned', detail.turned); turn.setAttribute('aria-pressed', String(detail.turned)); front.inert = detail.turned; back.inert = !detail.turned; };
  card.onclick = () => { detail.turned = !detail.turned; show(); };
  show();
  return card;
}
// The back: the hexagon of its base stats, those it fights with (engine patch 105); beside or under it its facts, the line it evolves in
// and the types it is weak to
function cardBack(k) {
  const p = INFO[k], of = p.megaOf || k, dex = dexOf(of), num = n => n.toLocaleString('vi-VN');
  const chart = el('div', 'pokepanel pokechart'), side = el('div', 'pokeside'), facts = el('dl', 'pokefacts');
  const fact = (label, ...value) => { const row = el('div', 'pokepanel'), dd = el('dd'); dd.append(...value); row.append(el('dt', '', label), dd); facts.append(row); };
  const section = (label, cls, ...content) => { const part = el('div', `pokepanel ${cls}`), row = el('div', 'pokerow'); row.append(...content); part.append(el('div', 'pokelabel', label), row); side.append(part); return row; };
  chart.innerHTML = statHexagon(p.stats);
  const total = el('div', 'poketotal'); total.append(el('span', 'pokelabel', 'Tổng'), el('b', '', String(Object.values(p.stats).reduce((a, b) => a + b, 0)))); chart.append(total);
  if (dex) fact('Cao', `${num(p.height ?? dex.height)} m`);
  if (p.weight) fact('Nặng', `${num(p.weight)} kg`);
  fact('Vùng', regionOf(of) || REGION[p.gen]);
  if (dex) fact('Giới tính', ...genderOf(dex.male));
  fact('Ability', p.ability || 'Không có');
  if (dex) fact('Nhóm trứng', dex.eggs[0] === 'Undiscovered' ? 'Không có' : dex.eggs.join(', '));
  side.append(facts);
  const stages = lineOf(k);
  if (stages.length > 1) section('Tiến hoá', 'pokeline', ...stages);
  // (by the engine's own chart, once it has loaded)
  const weak = section('Yếu trước', 'pokeweak');
  enginePromise.then(E => weak.append(...weaknesses(E, p).map(([type, times]) => {
    const chip = el('span'), icon = new Image();
    icon.src = `/assets/types/${type}.svg`; icon.alt = chip.title = type; chip.append(icon, `×${times}`); chip.classList.toggle('worst', times > 2);
    return chip;
  })), () => {});
  return [chart, side];
}
/** How many males there are to a female, as the games have it: ♂ 7 : 1 ♀. @param {?number} male  its share of males; null: genderless */
function genderOf(male) {
  const sign = (cls, text) => el('span', cls, text);
  if (male == null) return ['Không có'];
  if (male === 1) return [sign('male', '♂'), ' Chỉ đực'];
  if (!male) return [sign('female', '♀'), ' Chỉ cái'];
  const least = Math.min(male, 1 - male);
  return [sign('male', '♂'), ` ${male / least} : ${(1 - male) / least} `, sign('female', '♀')];
}
/**
 * The line a Pokémon evolves in, a column a stage: each that a stage can become under the other, after what turns it into that. Its own Mega
 * Evolutions and Primal Reversion come right after it. A press on another of the line opens its detail.
 * @param {string} k  species key, or a Mega Evolution's (megaKey): the line of its Pokémon
 */
function lineOf(k) {
  const of = INFO[k].megaOf || k, { line = [[INFO[of].name]], needs = {}, stones: megaStones = {} } = dexOf(of) || {}, byName = name => ALL.find(x => INFO[x].name === name), isOwn = m => !!m && BASE[m] === BASE[of];
  // (Raichu and Raichu (Alola) side by side: the second just "Alola")
  const short = (name, stage) => { const [, plain, form] = name.match(/^(.+?)(?: \((.+)\))?$/); return form && stage.includes(plain) ? form : plain; };
  const stages = line.map(stage => stage.map(name => { const m = byName(name); return stepOf(name, short(name, stage), m && portrait(m), needs[name], isOwn(m) && of === k, isOwn(m) ? of : m); }));
  const next = Math.max(0, line.findIndex(stage => stage.some(name => isOwn(byName(name))))) + 1;
  for (const s of megasOf(of)) { const mega = megaKey(of, s); (stages[next] ||= []).push(stepOf(s.into, s.label, portrait(mega), megaStones[s.into], mega === k, mega)); }
  return stages.map(steps => { const stage = el('div', 'pokestage'); stage.append(...steps); return stage; });
}
/** What a Pokémon turns into by a stone, an orb or (Rayquaza) Dragon Ascent, as stones(k) tells of it. */
const megasOf = k => [...stones(k).filter(s => !WORN.has(s.form) && s.art !== 'bond'), ...canDragonAscentMega(k) ? [{ form: DRAGON_ASCENT_STONE, label: 'Mega', into: 'Mega Rayquaza' }] : []];
/**
 * The key of what one of megasOf(k) turns it into: an entry of INFO made here for its detail alone, so no list and no team has it.
 * megaOf: its Pokémon. Those the engine does not know (isPmdStone) are in INFO already.
 */
function megaKey(k, { form, into }) {
  const p = INFO[k], key = `${k}>${form}`, pmd = isPmdStone(form) && form.slice(4), told = field => p[(form ? 'altMega' : 'mega') + field];
  INFO[key] ||= {
    ...pmd ? INFO[pmd] : { dex: told('Dex'), types: told('Types'), stats: told('Stats'), weight: told('Weight'), ability: told('Ability'), abilityDesc: told('AbilityDesc'), faces: told('Faces') },
    key, name: into, num: p.num, gen: p.gen, megaOf: k, height: dexOf(k)?.megaHeights?.[into] ?? dexOf(pmd || k)?.height,
  };
  return key;
}
/**
 * One of the line: the item it takes to become it, if any, and the arrow to it; its portrait and name, or its name alone when the game does
 * not have it. key: its species key, or megaKey's: a press opens its detail.
 */
function stepOf(name, label, face, item, isOwn, key) {
  const opens = key && !isOwn, step = el('div', 'pokestep'), arrow = el('i'), stage = el(opens ? 'button' : 'span', opens ? 'flat linemon' : isOwn ? 'linemon own' : 'linemon');
  if (item) { const img = new Image(); img.src = itemIconURL(item); img.alt = arrow.title = item; arrow.append(img); step.onclick = e => { e.stopPropagation(); toast(`${name}: cần ${item}`); }; }
  if (opens) { stage.type = 'button'; stage.dataset.f = `line-${key}`; stage.setAttribute('aria-label', `Xem ${name}`); stage.onclick = e => { e.stopPropagation(); openDetail(key); }; }
  stage.title = name; if (face) stage.append(face); stage.append(el('small', '', label));
  step.append(arrow, stage);
  return step;
}
/** The types whose moves hurt a Pokémon more, the worst first. @returns {[type: string, times: number][]} */
const weaknesses = (E, { types, ability }) => Object.keys(TC).map(type => [type, E.effOn({ type, cat: 'phys', power: 1 }, { types, spec: { levitate: ability === 'Levitate' } })])
  .filter(([, times]) => times > 1).sort((a, b) => b[1] - a[1]);

// The tabs (down the left on a wide screen) and what can be done with the Pokémon: shiny, lead, out of the team; or into it
function detailSide(k, mine, tabs) {
  const side = el('div', 'dside'), bar = el('div', 'dtabs'), acts = el('div', 'dacts'), mv = mine ? movesOf(k) : [], want = mine ? movesWanted(k) : 0, { megaOf } = INFO[k];
  bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', INFO[k].name);
  for (const t of tabs) {
    const n = t === 'moves' && mine ? `${mv.length}/${want}` : t === 'forms' ? FAM[BASE[k]].length : t === 'skins' ? SKINS[k].length + 1 : '';
    const b = el('button', 'flat dtab' + (t === 'moves' && mine && mv.length < want ? ' short' : ''));
    b.append(el('span', '', DETAIL_TABS[t]));
    if (n) b.append(el('i', '', String(n)));
    const held = t === 'held' && heldItem(k) && itemIconURL(team.items[k]);
    if (held) { const img = new Image(); img.src = held; img.alt = ''; b.append(img); }
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(t === detail.tab)); b.setAttribute('aria-controls', 'detailBody'); b.dataset.f = `tab-${t}`;
    b.onclick = () => { detail.tab = t; detail.page = null; drawEditor(); };
    bar.append(b);
  }
  const act = (text, cls, onClick) => { const b = el('button', `ghost small ${cls}`, text); b.dataset.f = cls; b.onclick = onClick; acts.append(b); return b; };
  if (mine) {
    if (hasShiny(worn(k))) {
      const sh = act('✨ Shiny', 'shinybtn', () => { team.shiny[k] ? delete team.shiny[k] : team.shiny[k] = true; drawBuilder(); });
      sh.setAttribute('aria-pressed', String(!!team.shiny[k])); sh.title = team.shiny[k] ? 'Đang dùng bản shiny: bấm để bỏ' : 'Dùng bản shiny trong trận';
    }
    act('Cho dẫn đầu', 'leadbtn', () => { team.mons.splice(team.mons.indexOf(k), 1); team.mons.unshift(k); drawBuilder(); }).disabled = team.mons[0] === k;
    act('Bỏ khỏi đội', 'rmbtn', () => removeMon(k));
  } else if (megaOf) act(`Xem ${INFO[megaOf].name}`, 'ofbtn', () => openDetail(megaOf));
  else {
    const full = team.mons.length >= SIZE, add = act(full ? `Đội đã đủ (${SIZE}/${SIZE})` : 'Thêm vào đội', 'addbtn', () => addMon(k, add));
    if (!full) add.classList.replace('ghost', 'primary');
  }
  side.append(bar, acts);
  return side;
}

// Moves: the picked ones on top (a press takes one off), then the pool to search (name, type, what it does), by category and in
// order; a press on a move picks it or drops it. Searching, filtering and ordering draw the list again, not the dialog (the search
// box keeps the keyboard)
function drawMovesTab(k, body, mine) {
  const p = INFO[learner(k)], mv = movesOf(k), want = movesWanted(k);
  if (mine) {
    const slots = el('div', 'mslots');
    for (let i = 0; i < want; i++) {
      const id = mv[i], m = p.pool.find(x => x.id === id), b = el('button', 'flat mslot' + (id ? '' : ' empty'));
      if (id) {
        b.style.setProperty('--tc', TC[m?.type] || '#888'); b.dataset.f = `slot-${id}`; b.setAttribute('aria-label', `Bỏ chiêu ${moveName(id)}`);
        b.append(el('span', '', moveName(id)), el('i', '', '✕'));
        b.onclick = () => { mv.splice(mv.indexOf(id), 1); drawBuilder(); };
      } else { b.disabled = true; b.append(el('span', '', `Ô ${i + 1}: chọn chiêu bên dưới`)); }
      slots.append(b);
    }
    const redraw = el('button', 'ghost small redraw', set.randomMoves ? '🎲 Bốc chiêu ngẫu nhiên' : '🎲 Bốc chiêu đặc trưng');
    redraw.title = set.randomMoves ? `Bốc lại trong mọi chiêu ${p.name} học được` : `Bốc lại trong các chiêu ${p.name} hay dùng trong anime`; redraw.dataset.f = 'redraw';
    redraw.onclick = () => { team.moves[k] = drawMoves(k); drawBuilder(); };
    body.append(slots, redraw);
  }
  const tools = el('div', 'mtools'), q = el('input'), cats = el('div', 'seg movesort'), order = el('select'), count = el('p', 'muted small mcount'), list = el('div', 'pool');
  q.type = 'search'; q.value = detail.q; q.placeholder = 'Tìm chiêu: tên, hệ, tác dụng'; q.autocomplete = 'off'; q.dataset.f = 'q'; q.setAttribute('aria-label', 'Tìm chiêu');
  order.dataset.f = 'order'; order.setAttribute('aria-label', 'Sắp xếp chiêu');
  order.append(...Object.entries(MOVE_ORDERS).map(([v, name]) => new Option(name, v, false, v === detail.order)));
  cats.setAttribute('role', 'tablist'); cats.setAttribute('aria-label', 'Loại chiêu');
  const catButtons = Object.entries(MOVE_CATS).map(([v, label]) => {
    const b = el('button');
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(v === detail.cat)); b.dataset.f = `cat-${v}`;
    b.onclick = () => { detail.cat = v; for (const c of cats.children) c.setAttribute('aria-selected', String(c === b)); redo(); };
    return [v, label, b];
  });
  cats.append(...catButtons.map(([, , b]) => b));
  // (the categories count what the search finds)
  const drawList = () => {
    stopPreview();
    const words = detail.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const found = p.pool.filter(m => words.every(w => `${m.name} ${m.type} ${m.desc || ''}`.toLowerCase().includes(w)));
    for (const [v, label, b] of catButtons) { const n = v ? found.filter(m => moveCat(m) === v).length : found.length; b.textContent = `${label} ${n}`; b.disabled = !n && v !== detail.cat; }
    let ms = found.filter(m => !detail.cat || moveCat(m) === detail.cat);
    if (detail.order === 'pow') ms = ms.slice().sort((a, b) => (b.power || 0) - (a.power || 0));
    list.replaceChildren(...ms.map(m => moveCard(k, m, mine)));
    count.textContent = ms.length ? `${ms.length} chiêu` : 'Không có chiêu nào khớp tìm kiếm.';
  };
  const redo = () => { drawList(); body.scrollTop = 0; };
  q.oninput = () => { detail.q = q.value; redo(); };
  order.onchange = () => { detail.order = order.value; redo(); };
  tools.append(searchBox(q), order, cats);
  body.append(tools, count, list);
  drawList();
}

// A move of the pool as the site shows it: its facts, and its Preview on a training dummy
function moveCard(k, m, mine) {
  const p = INFO[learner(k)], mv = movesOf(k), want = movesWanted(k), on = mine && mv.includes(m.id), b = el('button', 'pmove' + (on ? ' on' : ''));
  b.style.setProperty('--tc', TC[m.type] || '#888');
  b.setAttribute('aria-pressed', String(on)); b.dataset.f = `move-${m.id}`;
  b.append(...moveFacts(m, engineLoaded?.isShot));
  const pv = el('span', 'pvbtn', '▶ Preview');
  pv.setAttribute('role', 'button'); pv.tabIndex = 0; pv.title = `Xem ${p.name} dùng ${m.name} lên dummy luyện tập`;
  const go = e => { e.stopPropagation(); e.preventDefault(); preview(b, learner(k), m.id, m.name, m.cd); };
  pv.onclick = go; pv.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && go(e);
  b.append(pv);
  b.onclick = () => {
    if (!mine) { toast(`Thêm ${p.name} vào đội để chọn chiêu.`); return; }
    if (mv.includes(m.id)) mv.splice(mv.indexOf(m.id), 1);
    else if (mv.length < want) mv.push(m.id);
    else { toast(`${p.name} đã có ${want} chiêu. Bấm ✕ ở một chiêu đang chọn (trên cùng) để đổi.`); shake(b); return; }
    drawBuilder();
  };
  return b;
}

// Forms and skins: a picture grid a page at a time, as many as the dialog holds without scrolling (the grid's columns times the
// rows that fit: the cell's size is main.css's, --cell-w and the row height), and a search over the names when there are many
// (Alcremie's 64 skins). opts [{ key, art, label, on, shiny, pick }]
const ART_SEARCH_FROM = 13, PAGE_BUTTONS_UPTO = 7;
function drawArtTab(body, sub, opts) {
  // (a small phone held sideways has the pages beside the search: as few as leave that its room)
  const buttonsUpTo = innerHeight <= 500 && innerWidth < 760 ? 4 : PAGE_BUTTONS_UPTO;
  const top = el('div', 'arttop'), grid = el('div', 'artgrid'), pager = el('nav', 'pager');
  body.classList.add('artbody'); pager.setAttribute('aria-label', 'Trang');
  top.append(el('span', 'muted small artsub', sub));
  if (opts.length >= ART_SEARCH_FROM) {
    const q = el('input');
    q.type = 'search'; q.value = detail.artQ; q.placeholder = 'Tìm theo tên'; q.autocomplete = 'off'; q.dataset.f = 'artq'; q.setAttribute('aria-label', 'Tìm theo tên');
    q.oninput = () => { detail.artQ = q.value; detail.page = 0; draw(); };
    top.append(searchBox(q));
  }
  body.append(top, grid, pager);
  const css = getComputedStyle(grid), gap = parseFloat(css.rowGap) || 0, cellW = parseFloat(css.getPropertyValue('--cell-w')), cellH = parseFloat(css.gridAutoRows);
  const size = Math.max(1, Math.floor((grid.clientWidth + gap) / (cellW + gap))) * Math.max(1, Math.floor((grid.clientHeight + gap) / (cellH + gap)));
  const draw = () => {
    const t = detail.artQ.trim().toLowerCase(), shown = opts.filter(o => !t || o.label.toLowerCase().includes(t)), pages = Math.max(1, Math.ceil(shown.length / size));
    detail.page = Math.min(detail.page ?? Math.max(0, Math.floor(shown.findIndex(o => o.on) / size)), pages - 1);
    grid.replaceChildren(...shown.slice(detail.page * size, (detail.page + 1) * size).map(o => {
      const b = el('button', 'flat');
      b.type = 'button'; b.title = o.label; b.dataset.f = `art-${o.key}`; b.setAttribute('aria-pressed', String(o.on));
      b.append(cardArt(o.art, o.shiny), el('span', '', o.label));
      b.onclick = () => { o.pick(); drawBuilder(); };
      return b;
    }), ...shown.length ? [] : [el('p', 'muted small', 'Không có kiểu nào khớp.')]);
    const page = (text, to, label) => {
      const b = el('button', 'flat', text);
      b.type = 'button'; b.disabled = to < 0 || to >= pages; b.dataset.f = `page-${label}`; b.setAttribute('aria-label', label);
      if (to === detail.page && /^\d/.test(text)) b.setAttribute('aria-current', 'page');
      b.onclick = () => { detail.page = to; draw(); };
      return b;
    };
    pager.hidden = pages < 2;
    pager.replaceChildren(page('‹', detail.page - 1, 'Trang trước'),
      ...pages <= buttonsUpTo ? Array.from({ length: pages }, (_, i) => page(String(i + 1), i, `Trang ${i + 1}`)) : [el('span', 'muted small', `${detail.page + 1} / ${pages}`)],
      page('›', detail.page + 1, 'Trang sau'));
  };
  draw();
}
/** Puts a skin on a member, or takes it off (null). One with a move of its own brings it, in place of the fourth; the others stay picked. */
function wearSkin(k, skin) {
  const moves = movesOf(k), before = learner(k);
  if (skin) team.skin[k] = skin; else delete team.skin[k];
  const now = learner(k);
  if (now !== before) team.moves[k] = legalMoves(now, now === k ? moves : [...new Set([INFO[now].defaults[0], ...moves])].slice(0, movesWanted(k)));
}
const drawSkinsTab = (k, body) => drawArtTab(body, `${SKINS[k].length + 1} kiểu · chiêu và chỉ số không đổi${SKINS[k].filter(s => SKINS_WITH_MOVES.has(s)).map(s => `, riêng ${INFO[s].skin} có thêm ${INFO[s].pool.filter(m => !INFO[k].pool.some(o => o.id === m.id)).map(m => m.name).join(", ")}`).join('')}`,
  [null, ...SKINS[k]].map(s => ({ key: s || 'base', art: s || k, label: s ? INFO[s].skin : 'Gốc', on: (team.skin[k] || null) === s, shiny: !!team.shiny[k] && hasShiny(s || k),
    pick: () => wearSkin(k, s) })));
// (a member changes into the form pressed; of one only looked at, that form is looked at)
const drawFormsTab = (k, body, mine) => drawArtTab(body, `${FAM[BASE[k]].length} dạng · hệ, chỉ số và ability theo dạng`,
  FAM[BASE[k]].map(m => ({ key: m, art: m, label: famLabel(m), on: m === k, shiny: !!team.shiny[k] && hasShiny(m), pick: () => { if (m !== k) mine ? swapMon(k, m) : showDetailOf(m); } })));

// Info: abilities, the signature mechanics, and what carries over (Mega forms, form changes)
function drawInfoTab(k, body, mine) {
  const p = INFO[k], abil = el('div', 'abilities');
  const ab = (label, name, desc) => { if (!name) return; const d = el('div', 'abil'), t = abilityText(name) || WEATHER_ABILITY_TEXT[name] || desc; d.append(el('b', '', `${label}: ${name}`), el('span', t ? '' : 'muted', t || 'Chưa có tác dụng trong ranked.')); abil.append(d); };
  ab('Ability', p.ability, p.abilityDesc);
  if (p.mega) ab(`${megaLabel(p)} ability`, p.megaAbility, p.megaAbilityDesc);
  if (p.altMega) ab(`${megaLabel(p, true)} ability`, p.altMegaAbility, p.altMegaAbilityDesc);
  if (p.gmax) ab('G-Max', p.gmaxMove, 'Gigantamax: vòng Dynamax Band ở tay trainer làm nó hoá khổng lồ ngay giữa trận, +50% HP, mọi chiêu thành Max move; sau 3 đòn nó thu nhỏ lại. Mỗi trainer một con mỗi trận, như trong anime.');
  if (p.item) { const d = el('div', 'abil'); d.append(el('b', '', `Item: ${p.item}`), el('span', '', p.itemDesc || '')); abil.append(d); }
  if (sigOf(k)) { const d = el('div', 'abil'); d.append(el('b', '', `Cơ chế đặc trưng: ${sigOf(k).name}`), el('span', '', sigOf(k).desc)); abil.append(d); }
  const ts = timeSetterOf(p.dex);
  if (ts) { const d = el('div', 'abil'); d.append(el('b', '', `Cơ chế đặc trưng: ${ts.name}`), el('span', '', ts.desc)); abil.append(d); }
  if (canDragonAscentMega(k)) { const d = el('div', 'abil'); d.append(el('b', '', `Cơ chế đặc trưng: ${DRAGON_ASCENT_SIG.name}`), el('span', '', DRAGON_ASCENT_SIG.desc)); abil.append(d); }
  if (isHoopa(k)) { const d = el('div', 'abil'); d.append(el('b', '', `Cơ chế đặc trưng: ${SUMMONING_RINGS.name}`), el('span', '', SUMMONING_RINGS.desc)); abil.append(d); }
  const text = el('div', 'infotext'); body.append(text);
  text.append(abil, el('p', 'muted small', mine ? [stonesOf(k).length ? `Trong trận, nút tròn trên nút Guard hoá nó thành ${stoneForms(k)}, một lần mỗi trận.${p.mega ? ' Dạng Mega giữ nguyên các chiêu này.' : ''}` : '', FORM_OF[k] ? formsText(k) : ''].filter(Boolean).join(' ')
    : p.megaOf ? `Dạng này chỉ có trong trận: ${INFO[p.megaOf].name} hoá thành nó một lần mỗi trận và giữ nguyên các chiêu đang mang.`
    : `Đang xem thử: ${p.name} chưa ở trong đội.${FAM[BASE[k]]?.length > 1 ? ` Có ${FAM[BASE[k]].length} dạng: ${BASE[k] === 'silvally' ? 'thêm vào đội để chọn' : 'xem ở tab Dạng'}.` : ''}${SKINS[k] ? ` Có ${SKINS[k].length} skin: thêm vào đội để chọn.` : ''}`));
}

// The site's held item grid (rules from helditems.js); Silvally's Memories first
function heldPick(k) {
  const box = el('div', 'heldpick'), limit = H.heldLimit(SIZE), i = team.mons.indexOf(k), stone = stones(k).find(s => !WORN.has(s.form));
  const why = H.cantHold(k, i, null, INFO), others = team.mons.filter(m => m !== k && team.items[m]), full = others.length >= limit, cur = team.items[k] || null;
  // Silvally: a Memory in its hand gives it that type and form (RKS System, as in the games); it takes the item's place
  const silv = BASE[k] === 'silvally', memName = m => `${INFO[m].types[0][0].toUpperCase()}${INFO[m].types[0].slice(1)} Memory`;
  const memText = m => `${memName(m)}: Silvally mang hệ ${INFO[m].types[0]}. Chiếm chỗ đồ cầm.`, mem = silv && k !== 'silvally' ? k : null;
  box.append(el('b', '', 'Đồ cầm'), el('span', 'muted small', !set.items ? '' : ` ${team.mons.filter(m => team.items[m]).length} / ${limit} trong đội${stone ? ` · cầm đồ thì không ${stone.act} được` : silv ? ' · Memory không tính vào số này' : ''}`));
  const note = el('p', 'small heldnote' + (why && !silv ? ' muted' : ''), mem ? memText(mem) : !set.items ? 'Vật phẩm bổ trợ đang tắt (bật ở mục Trận): chỉ cầm được Memory.' : why || (cur ? `${H.HELD[cur].name}: ${H.HELD[cur].text}` : full ? `Đội đã có đồ (${others.map(m => `${INFO[m].name}: ${H.HELD[team.items[m]].name}`).join(', ')}). Bỏ món đó để cho ${INFO[k].name}.` : `Bấm một món để cho ${INFO[k].name} cầm.`));
  const grid = el('div', 'heldgrid');
  if (silv) for (const m of FAM.silvally.slice(1)) {
    const on = m === k, b = el('button', 'heldbtn stonebtn' + (on ? ' on' : ''));
    b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.title = memText(m);
    const img = new Image(); img.src = itemIconURL(`${INFO[m].types[0]} memory`); img.alt = '';
    b.append(img, el('span', '', memName(m)));
    b.onmouseenter = b.onfocus = () => { note.textContent = memText(m); };
    b.onclick = () => { swapMon(k, on ? 'silvally' : m); if (!on) delete team.items[m]; drawBuilder(); };
    grid.append(b);
  }
  for (const id of set.items ? H.HELD_KEYS.filter(id => !H.RETIRED.has(id)) : []) {
    const on = cur === id, b = el('button', 'heldbtn' + (on ? ' on' : ''));
    const dup = !on && team.mons.find(m => m !== k && team.items[m] === id);
    const no = H.cantUse(k, id, INFO) || (dup ? `${INFO[dup].name} đã cầm ${H.HELD[id].name}: mỗi món chỉ một.` : null);
    b.type = 'button'; b.setAttribute('aria-pressed', String(on));
    b.title = no || `${H.HELD[id].name}: ${H.HELD[id].text}`;
    b.disabled = !!why || !!mem || !!no || (full && !on);
    const img = new Image(); img.src = itemIconURL(id); img.alt = '';
    b.append(img, el('span', '', H.HELD[id].name));
    b.onmouseenter = b.onfocus = () => { if (!why && !mem) note.textContent = no || `${H.HELD[id].name}: ${H.HELD[id].text}`; };
    b.onclick = () => { if (on) delete team.items[k]; else team.items[k] = id; drawBuilder(); };
    grid.append(b);
  }
  box.append(note, grid);   // (the note above: on a phone, under the grid it would be out of view)
  return box;
}

// Move preview, as the site's: the fighter against a training dummy on a loop
const COUNTERS = new Set(['Counter', 'Mirror Coat', 'Metal Burst', 'Sucker Punch', 'Payback', 'Avalanche', 'Revenge', 'Comeuppance', 'Bide', 'Destiny Bond', 'Protect', 'Detect', 'Spiky Shield', "King's Shield", 'Baneful Bunker', 'Obstruct', 'Silk Trap', 'Burning Bulwark', 'Endure', 'Mirror Move', 'Copycat', 'Me First', 'Upper Hand', 'Thunderclap']);
const DUMMY = { key: 'snorlax', phys: 'bruteBonnet:Crunch', spec: 'kyogre:Ice Beam', every: 100 }, PV_LEN = 60 * 30, PV_HP = 3000;
let pv = null;
function stopPreview() { pv?.stop(); pv = null; }
async function preview(card, k, id, name, cd) {
  if (pv?.card === card) return stopPreview();
  stopPreview();
  const st = pv = { card, speed: 1, dead: false };
  const box = el('div', 'pvbox'), cv = el('canvas', 'pvcv'), bar = el('div', 'pvbar'), note = el('span', 'pvnote', 'Đang tải preview…');
  for (const ev of ['click', 'pointerdown', 'keydown']) box.addEventListener(ev, e => e.stopPropagation());
  const ctl = (t, title, fn) => { const c = el('span', 'pvctl', t); c.setAttribute('role', 'button'); c.tabIndex = 0; c.title = title; c.onclick = e => { e.stopPropagation(); fn(c); }; return c; };
  bar.append(note, el('span', 'grow'), ctl('↺', 'Chạy lại', () => st.restart?.()), ctl('0.5×', 'Chậm', c => { st.speed = st.speed === 1 ? .5 : 1; c.classList.toggle('on', st.speed < 1); }), ctl('✕', 'Đóng', () => stopPreview()));
  box.append(cv, bar); card.append(box); card.classList.add('pvopen');
  st.stop = () => { st.dead = true; box.remove(); card.classList.remove('pvopen'); };
  const hits = COUNTERS.has(name) && !!INFO[DUMMY.key] && k !== DUMMY.key, dmove = name === 'Mirror Coat' ? DUMMY.spec : DUMMY.phys;
  const dummy = hits ? DUMMY.key : INFO.magikarpNM ? 'magikarpNM' : ROSTER.find(r => r !== k);
  const inputs = new Map(), at = (f, x) => (inputs.get(f) || inputs.set(f, []).get(f)).push(x);
  for (let f = 0; f < PV_LEN; f += 30) {
    at(f, { side: 0, kind: 'autoatk', on: false }); at(f, { side: 1, kind: 'manual', on: true }); at(f, { side: 1, kind: 'autoatk', on: false }); at(f, { side: 1, kind: 'autoguard', on: false });
    if (f >= 60) at(f, { side: 0, kind: 'move', name });
    if (hits && f >= 90 && f % DUMMY.every < 30) at(f + 15, { side: 1, kind: 'move', name: moveName(dmove) });
  }
  const mine = [id, ...(INFO[k].defaults || []), ...INFO[k].pool.map(m => m.id)].filter((x, i, a) => a.indexOf(x) === i).slice(0, 4);
  const dmoves = hits ? [dmove, DUMMY.phys, DUMMY.spec, ...INFO[dummy].defaults || []].filter((x, i, a) => a.indexOf(x) === i).slice(0, 4) : INFO[dummy].defaults?.length ? INFO[dummy].defaults.slice(0, 4) : [INFO[dummy].pool[0].id];
  const teams = [{ name: 'Bạn', trainer: 'red', mons: [k], moves: [mine], monBoons: own([k]), gimmick: null, bot: false }, { name: 'Training dummy', trainer: 'red', mons: [dummy], moves: [dmoves], gimmick: null, bot: false }];
  const arena = R.ARENAS[0]?.key || null;
  let E, assets;
  try {
    E = await enginePromise;
    await Promise.all([E.loadRankedAssets(E.battleKeys(teams)), E.loadTrainers(['red']), E.loadArena(arena)]);
    assets = await E.loadRankedAssets([]);
  } catch { note.textContent = 'Không tải được preview.'; return; }
  if (st.dead) return;
  const len = Math.round(60 * Math.min(20, Math.max(8, (cd || 180) / 60 * 1.3 + 4)));
  let b, draw, end, acc = 0;
  // keeps both sides alive and the dummy close, and lets it answer counter moves (app.js ya)
  const keep = (list = []) => {
    const d = b.fighters?.find(f => f && f.side === 1), me = b.fighters?.find(f => f && f.side === 0);
    if (!d || d.fainted) return list;
    if (d.maxHp < PV_HP) { d.maxHp = PV_HP; d.hp = PV_HP; }
    if (d.hp < d.maxHp * .5) d.hp = d.maxHp;
    if (!me || me.fainted) return list;
    if (me.hp < me.maxHp * .5) me.hp = me.maxHp;
    if (d.rkKey === DUMMY.key && !d.action && !d.hidden && Math.hypot(d.x - me.x, d.y - me.y) > 60) { const a = Math.atan2(d.y - me.y, d.x - me.x); d.x = me.x + Math.cos(a) * 50; d.y = me.y + Math.sin(a) * 50; }
    if (d.rkKey !== DUMMY.key || !me.action || me.action === b.rkPvSeen || d.action || d.hidden) return list;
    b.rkPvSeen = me.action;
    return [...list, { at: b.frame, side: 1, kind: 'move', name: d.moves?.[0]?.name }];
  };
  st.restart = () => {
    b = E.createBattle(assets, 7, teams, arena);
    for (let i = 0; b.frame < b.fightStart && !b.done && i < 2000; i++) E.stepRanked(b, (inputs.get(b.frame) || []).map(x => ({ ...x, at: b.frame })));
    end = b.frame + len; acc = 0;
    draw = E.makeView(cv, b, { scale: .4, plates: () => false, viewer: () => -1 });
  };
  try { st.restart(); } catch { note.textContent = 'Không tải được preview.'; return; }
  note.textContent = `${name} · lặp lại`;
  const loop = () => {
    if (st.dead || !cv.isConnected) return;
    try {
      for (acc += st.speed; acc >= 1; acc--) {
        if (b.done || b.frame >= end) { st.restart(); break; }
        E.stepRanked(b, keep((inputs.get(b.frame) || []).map(x => ({ ...x, at: b.frame }))));
      }
      draw();
    } catch { note.textContent = 'Preview bị dừng.'; return; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// The site's roster: one section per generation, cards with portrait, tier, NEW and Mega badges
function badge(p) {
  const two = [megaLabel(p), megaLabel(p, true)].map(n => n.replace(/^Mega ?/, ''));
  return [p.mega && (p.altMega ? (p.bond ? 'Battle Bond or Mega' : two.every(Boolean) ? `Can Mega Evolve (${two.join(' or ')})` : 'Can Mega Evolve (two forms)') : p.bond ? 'Battle Bond' : 'Can Mega Evolve'),
    p.gmax && (p.mega ? 'G-Max' : 'Can G-Max')].filter(Boolean).join(' or ');
}
const ALL = [...ROSTER, ...LEGENDS].filter((k, i, a) => INFO[k] && !PASSING_FORMS.has(k) && a.indexOf(k) === i);
// One card a Pokémon: its forms are the same Pokémon (as in the anime), picked in its editor; a regional form has its own card. A Mega /
// Primal card is left out when the Pokémon's own stone gives that. FAM: a card's Pokémon (its first form) → its forms; BASE: a form → its first
const regionOf = k => INFO[k].name.match(/\((Alola|Galar|Hisui|Paldea)/)?.[1] || '';
const megaCard = k => /\((Mega|Primal)\b/.test(INFO[k].name);
const FAM = {}, BASE = {}, byDex = {}, PMD_MEGAS = {};
for (const k of ALL) (byDex[`${INFO[k].num}|${regionOf(k)}`] ||= []).push(k);
for (const ks of Object.values(byDex)) {
  const plain = ks.filter(k => !megaCard(k)), forms = plain.length ? plain : ks;
  const base = forms.find(k => !INFO[k].name.includes('(')) || forms.find(k => INFO[k].name.endsWith(`(${regionOf(k)})`)) || forms[0];
  FAM[base] = [base, ...forms.filter(k => k !== base)];
  for (const k of ks) BASE[k] = base;
  if (plain.length && !ks.some(k => INFO[k].mega && !megaCard(k))) { const megas = ks.filter(megaCard).sort(); if (megas.length) PMD_MEGAS[base] = megas; }   // (no engine stone: ours)
}
const BASES = Object.keys(FAM);
const famLabel = k => FORM_OF[k] || FORM_BASE[k] ? formLabel(k) : INFO[k].name.match(/\((.+)\)/)?.[1] || (k === BASE[k] ? 'Gốc' : `Kiểu ${FAM[BASE[k]].indexOf(k) + 1}`);
const GENS = [...new Set(ALL.map(k => INFO[k].gen))].sort((a, b) => a - b);
function matches(k, q) {
  const p = INFO[k], names = [k, ...(FORM_OF[k] || []).filter(x => PASSING_FORMS.has(x))].map(x => INFO[x].name.toLowerCase());   // ("ultra", "hero": the one that takes that form)
  return q.split(/[\s,]+/).filter(Boolean).every(w => names.some(n => n.includes(w)) || p.types.includes(w)) ||
    p.pool.some(m => m.name.toLowerCase() === q) || p.pool.some(m => q.length > 3 && m.name.toLowerCase().includes(q));
}
// The list's filters: generation, types (a Pokémon with all of those picked), kind; and its order (by dex: a section a generation)
// (Huyền thoại also lists the legends' Paradox Pokémon: Walking Wake, Iron Leaves, Gouging Fire, Raging Bolt, Iron Boulder, Iron Crown)
const LEGEND_PARADOX = new Set([1009, 1010, 1020, 1021, 1022, 1023]);
const KINDS = { '': 'Tất cả', legend: 'Huyền thoại', mega: 'Mega / Primal', gmax: 'G-Max', forms: 'Đổi dạng' }, KIND = { legend: p => isLegend(p) || LEGEND_PARADOX.has(+p.num), mega: p => !!p.mega, gmax: p => !!p.gmax, forms: (p, k) => !!(FORM_OF[k] || sigOf(k)) };
const SORTS = { num: 'Số Pokédex', name: 'Tên A–Z', bst: 'Tổng chỉ số', ...STATS };
const flt = { gen: 0, types: new Set(), kind: '', sort: 'num' };
const stat = (p, s) => s === 'bst' ? Object.values(p.stats || {}).reduce((a, b) => a + b, 0) : p.stats?.[s] ?? 0;
function card(k) {
  const p = INFO[k], on = targetMons().includes(k), c = el('button', 'card' + (on ? ' on' : '') + (peeking === k ? ' peeking' : ''));
  c.setAttribute('aria-pressed', String(on)); c.title = p.name;
  const types = el('div', 'types'); p.types.forEach(t => types.append(typeChip(t)));
  c.append(el('span', 'num', `#${String(p.num).padStart(3, '0')}`), portrait(k), el('div', 'nm', p.name), types);
  const tier = usage[k]; if (tier && tier !== 'NU') c.append(el('span', `tiertag t-${tier}`, tier));
  if (k in NEW) c.append(el('span', 'newtag', 'NEW'));
  if (p.adv) c.append(el('span', 'newtag', p.pmd ? 'PMD' : 'ADV'));
  const forms = FAM[BASE[k]]?.length || 1;
  if (SKINS[k] || forms > 1) c.append(el('span', 'skintag', [forms > 1 && `${forms} dạng`, SKINS[k] && `${SKINS[k].length} skin`].filter(Boolean).join(' · ')));
  if (canMega(k) || FORM_OF[k] || sigOf(k)) { const b = el('div', 'badge', [p.mega && (p.bond ? 'Bond' : megaLabel(p) === 'Primal' ? 'Primal' : 'Mega'), p.gmax && 'G-Max', !canMega(k) && (sigOf(k)?.name || 'Đổi dạng')].filter(Boolean).join(' · ')); b.title = [canMega(k) && badge(p), (FORM_OF[k] || sigOf(k)) && formsText(k)].filter(Boolean).join(' '); c.append(b); }
  if (flt.sort in STATS || flt.sort === 'bst') c.append(el('span', 'stattag', `${STATS[flt.sort] || 'Tổng'} ${stat(p, flt.sort)}`));
  const info = el('span', 'infobtn' + (peeking === k ? ' on' : ''), 'i');
  info.setAttribute('role', 'button'); info.tabIndex = 0; info.dataset.f = `info-${k}`;
  info.setAttribute('aria-label', on ? `${p.name}: chiêu, đồ cầm, dạng, skin` : `Xem ${p.name}: chiêu, chỉ số, ability`);
  const open = e => { e.stopPropagation(); e.preventDefault(); openDetail(k); };
  info.onclick = open; info.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && open(e);
  c.append(info);
  c.dataset.f = `card-${k}`;
  c.onclick = () => target >= 0 ? toggleBotMon(k, c) : on ? removeMon(k) : addMon(k, c);
  return c;
}
function drawRoster() {
  const tabs = (id, items, cur, pick) => $(id).replaceChildren(...items.map(([v, name]) => {
    const b = el('button', '', name);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(v === cur));
    b.onclick = () => { pick(v); refilter(); };
    return b;
  }));
  tabs('gens', [[0, 'Tất cả'], ...GENS.map(g => [g, `Gen ${GEN[g]}`])], flt.gen, v => flt.gen = v);
  tabs('kinds', Object.entries(KINDS), flt.kind, v => flt.kind = v);
  $('types').replaceChildren(...Object.keys(TC).map(t => {
    const on = flt.types.has(t), b = el('button', 'flat tf' + (LIGHT.has(t) ? ' light' : ''), t);
    b.style.setProperty('--tc', TC[t]); b.setAttribute('aria-pressed', String(on));
    b.onclick = () => { on ? flt.types.delete(t) : flt.types.add(t); refilter(); };
    return b;
  }));
  const n = !!flt.gen + flt.types.size + !!flt.kind;
  $('filterCount').hidden = !n; $('filterCount').textContent = n;
  const q = $('search').value.trim().toLowerCase(), by = flt.sort;
  const pass = k => { const p = INFO[k]; return (!flt.gen || p.gen === flt.gen) && [...flt.types].every(t => p.types.includes(t)) && (!flt.kind || KIND[flt.kind](p, k)) && (!q || matches(k, q)); };
  // a card when one of its forms passes: it shows the form in the team being filled, else the first that passes
  const list = BASES.filter(b => FAM[b].some(pass)).map(b => FAM[b].find(k => targetMons().includes(k)) || FAM[b].find(pass))
    .sort(by === 'num' ? (a, b) => INFO[a].num - INFO[b].num : by === 'name' ? (a, b) => INFO[a].name.localeCompare(INFO[b].name) : (a, b) => stat(INFO[b], by) - stat(INFO[a], by));
  $('rosterCount').textContent = String(list.length);
  const groups = by === 'num' ? GENS.map(g => [`Generation ${GEN[g]} · ${REGION[g]}`, list.filter(k => INFO[k].gen === g)]).filter(([, ks]) => ks.length) : [[null, list]];
  $('roster').replaceChildren(...groups.map(([title, ks]) => {
    const sec = el('section', 'gen'), grid = el('div', 'roster');
    if (title) sec.append(el('h3', '', title));
    grid.append(...ks.map(card)); sec.append(grid);
    return sec;
  }), ...list.length ? [] : [el('p', 'muted rempty', 'Không có Pokémon nào khớp tìm kiếm và bộ lọc.')]);
}
// a new search or filter: the list from its top (wide screen: the list scrolls; narrow: the page, up to the list under its search)
const refilter = () => {
  drawRoster(); $('roster').scrollTop = 0;
  const d = $('roster').getBoundingClientRect().top - document.querySelector('#builder .rostertop').getBoundingClientRect().bottom;
  if (d < 0) scrollBy(0, d);
};
$('search').oninput = refilter;
$('sort').before(searchBox($('search')));
$('sort').replaceChildren(...Object.entries(SORTS).map(([v, name]) => new Option(`Xếp: ${name}`, v)));
$('sort').onchange = () => { flt.sort = $('sort').value; refilter(); };
const showFilters = open => { $('filters').hidden = !open; $('filterBtn').setAttribute('aria-expanded', String(open)); };
$('filterBtn').onclick = () => showFilters($('filters').hidden);
$('applyFilters').onclick = () => showFilters(false);   // (the filters apply as they are picked: this only folds them away)
$('clearFilters').onclick = () => { Object.assign(flt, { gen: 0, kind: '' }); flt.types.clear(); $('search').value = ''; refilter(); };

// Same checks the site makes before "Find battle"
function teamProblem() {
  if (team.mons.length < SIZE) return `Chọn thêm ${SIZE - team.mons.length} Pokémon`;
  const short = team.mons.find(k => movesOf(k).length < movesWanted(k));
  if (short) return `${INFO[short].name} cần ${movesWanted(short)} chiêu (mới chọn ${movesOf(short).length})`;
  if (set.format === 'mono' && !R.sharedTypes(team.mons).length) return 'Monotype: cả 6 con phải cùng một hệ';
  return H.cleanItems(team.mons.map(heldItem), team.mons, null, INFO).error || null;
}
function drawStatus() {
  const why = teamProblem();
  $('teamStatus').textContent = why || 'Đội đã sẵn sàng';
  enginePromise.then(() => { $('findBtn').disabled = !!teamProblem(); }, () => { $('teamStatus').textContent = 'Không tải được engine'; });
  $('findBtn').disabled = true;
}

function setFormat(f) { set.format = f; fitTeams(); }
/** After a change of the teams the battle has: each at most its size, and no Pokémon in two of them (picked while one was not shown) */
function fitTeams() {
  SIZE = sizeOf(-1);
  while (team.mons.length > SIZE) removeMon(team.mons[team.mons.length - 1]);
  const shown = botTeamsShown() ? botNames(set.format).length : 0, held = new Set(team.mons.map(k => BASE[k]));
  set.bots.forEach((bt, i) => {
    bt.mons.splice(sizeOf(i));
    if (i < shown) bt.mons = bt.mons.filter(k => !held.has(BASE[k]) && held.add(BASE[k]));
  });
  if (target >= shown) target = -1;
  drawSettings(); drawBuilder();
}
/** Changes a Custom battle's settings. @param {Partial<typeof set.custom>} change */
const setCustom = change => { Object.assign(set.custom, change); fitTeams(); };
function drawSettings() {
  $('formats').replaceChildren(...Object.keys(SIZES).map(f => {
    const b = el('button', '', formatName(f));
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(set.format === f));
    b.onclick = () => setFormat(f);
    return b;
  }));
  $('fmtNote').textContent = FMT_NOTE[set.format] || '';
  // the folded settings' line: what is picked
  const custom = set.format === 'custom', { allies, foes } = set.custom;
  $('setsum').textContent = [formatName(set.format), custom && `${1 + allies} đấu ${foes}`, set.format !== 'royale' && !custom && `Đối thủ ${set.botPick ? 'tự chọn' : 'ngẫu nhiên'}`, set.items && 'Có vật phẩm', set.randomMoves && 'Chiêu ngẫu nhiên', picksView() && VIEWS[set.view]].filter(Boolean).join(' · ');
  $('views').replaceChildren(...Object.entries(VIEWS).map(([v, name]) => {
    const b = el('button', '', name);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(set.view === v));
    b.onclick = () => { set.view = v; drawSettings(); };
    return b;
  }));
  $('viewcol').hidden = !picksView();
  $('itemmode').replaceChildren(...[[false, 'Tắt'], [true, 'Bật']].map(([v, name]) => {
    const b = el('button', '', name);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(set.items === v));
    b.onclick = () => { set.items = v; drawSettings(); drawBuilder(); };
    return b;
  }));
  $('movemode').replaceChildren(...[[false, 'Tắt'], [true, 'Bật']].map(([v, name]) => {
    const b = el('button', '', name);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(set.randomMoves === v));
    b.onclick = () => { if (set.randomMoves === v) return; set.randomMoves = v; team.moves = {}; drawSettings(); drawBuilder(); };   // (your team's moves are drawn again)
    return b;
  }));
  $('botcol').hidden = set.format === 'royale' || custom;   // (Battle Royale: the site's page brings its own bots; Custom: every team shows)
  $('customrow').hidden = !custom;
  if (custom) drawCustom();
  $('botmode').replaceChildren(...[[false, 'Ngẫu nhiên'], [true, 'Tự chọn']].map(([v, name]) => {
    const b = el('button', '', name);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(set.botPick === v));
    b.onclick = () => {
      set.botPick = v;
      fitTeams();
    };
    return b;
  }));
}

// Custom bot teams (Đội đối thủ: Tự chọn), under yours and filled the same way: the pen on a team's heading (or a press on one of
// its places) makes the list on the right fill that team. By bot as startBattle numbers them (Tag team: bot 0 is your ally); an
// empty place: the bot picks at random. No Pokémon in two teams
const numbered = (name, n) => Array.from({ length: n }, (_, i) => (n > 1 ? `${name} ${i + 1}` : name));
const botNames = f => f === 'tag' ? ['Đồng đội', 'Đối thủ 1', 'Đối thủ 2'] : f === 'ffa' ? numbered('Đối thủ', 3)
  : f === 'custom' ? [...numbered('Đồng minh', set.custom.allies), ...numbered('Đối thủ', set.custom.foes)] : ['Đội đối thủ'];
const botTeamsShown = () => set.format === 'custom' || set.botPick && set.format !== 'royale';
const PEN = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 20l1-4.5L15.5 5a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19z"/><path d="M13.5 7l3.5 3.5"/></svg>';
$('editMine').innerHTML = PEN;
$('editMine').onclick = () => editTeam(-1);
/** Makes the list on the right fill a team. @param {number} t -1 yours, else a bot's @param {boolean} [toList] scroll to the list (a phone: it is under the teams) */
function editTeam(t, toList) {
  if (t !== target) { target = t; toast(`Bấm Pokémon trong danh sách để chọn cho ${t < 0 ? 'đội của bạn' : botNames(set.format)[t]}.`); }
  drawBuilder();
  if (toList) $('roster').scrollIntoView({ behavior: 'smooth', block: 'start' });   // (not the search box: on a phone its keyboard would pop up)
}
// a press on a card while a bot's team is being filled: in, or out when it is there
function toggleBotMon(k, btn) {
  const ms = set.bots[target].mons, name = botNames(set.format)[target], who = heldBy(k, target);
  if (ms.includes(k)) ms.splice(ms.indexOf(k), 1);
  else if (who) { toast(`${INFO[k].name} đã ở ${who}.`); shake(btn); return; }
  else if (ms.length >= sizeOf(target)) { toast(`${name} đã đủ (${ms.length}/${sizeOf(target)}). Bấm một con đang chọn để bỏ bớt.`); shake(btn); return; }
  else ms.push(k);
  drawBuilder();
}
// the name of the team, other than t, that has the Pokémon (any of its forms), else null
function heldBy(k, t) {
  const teams = [[-1, 'đội của bạn', team.mons], ...botTeamsShown() ? botNames(set.format).map((name, i) => [i, name, set.bots[i].mons]) : []];
  return teams.find(([i, , ms]) => i !== t && ms.some(m => BASE[m] === BASE[k]))?.[1] || null;
}
/**
 * Makes a button show what is picked by its picture, and open the dialog of pictures to pick another.
 * @param {HTMLButtonElement} button
 * @param {string} title
 * @param {import('./picture-picker.js').PictureOption[]} options  the first is picked when `key` is none of them
 */
function setPictureButton(button, title, options, key, onPick, wide = false) {
  const now = options.find(o => o.key === key) || options[0];
  button.dataset.f = title;
  showPicture(button, now);
  button.setAttribute('aria-label', `${title}: ${now.name}`);
  button.onclick = async () => {
    const chosen = await pickPicture(title, options, now.key, wide);
    if (chosen !== null) onPick(chosen);
    refocus(document, title);   // (picking draws a team's heading again, this button with it)
  };
}
/** A team's trainer, on its heading. @param {{ key: string, name: string }[]} trainers  to pick from; the first when `key` is none of them */
function trainerButton(name, trainers, key, onPick) {
  const button = el('button', 'flat picbtn');
  button.type = 'button';
  setPictureButton(button, `Trainer của ${name}`, trainers.map(t => ({ ...t, picture: t.key && `/faces/${t.key}.png` })), key, onPick);
  return button;
}
/** Custom: how many Pokémon a team brings, on its heading. @param {number} t -1 yours, else a bot's */
function sizeSelect(t, name) {
  const sel = el('select', 'teamsize');
  sel.setAttribute('aria-label', `Số Pokémon của ${name}`);
  sel.append(...Array.from({ length: MAX_MONS }, (_, i) => new Option(`${i + 1} Pokémon`, i + 1, false, i + 1 === sizeOf(t))));
  sel.onchange = () => setCustom({ sizes: set.custom.sizes.map((n, i) => (i === t + 1 ? +sel.value : n)) });
  return sel;
}
let engineLoaded = null;   // (the arenas to pick from are the engine's own list)
enginePromise.then(E => { engineLoaded = E; drawSettings(); }, () => {});
/** Custom's row of settings: how many teams, how they split (one count changes the others: four teams at most), and the map. */
function drawCustom() {
  const { custom } = set, counts = (id, from, to, now, change) => $(id).replaceChildren(...Array.from({ length: to - from + 1 }, (_, i) => {
    const n = from + i, b = el('button', '', String(n));
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(n === now)); b.onclick = () => setCustom(change(custom, n));
    return b;
  }));
  counts('teamsN', 2, MAX_TEAMS, 1 + custom.allies + custom.foes, withTeams);
  counts('alliesN', 0, MAX_TEAMS - 2, custom.allies, withAllies);
  counts('foesN', 1, MAX_TEAMS - 1, custom.foes, withFoes);
  const maps = engineLoaded ? mapsFor(engineLoaded) : [];
  setPictureButton($('arenaPick'), 'Sàn đấu', [{ key: '', name: 'Vòng quay ngẫu nhiên' }, ...maps.map(m => ({ key: m.key, name: `${m.no} · ${m.name}`, note: m.region, picture: m.picture }))],
    custom.map, key => setCustom({ map: key }), true);
}
function drawBotTeams() {
  const box = $('botTeams');
  box.hidden = !botTeamsShown();
  if (box.hidden) return;
  box.replaceChildren(...botNames(set.format).flatMap((name, i) => {
    const bt = set.bots[i], head = el('div', 'row wrap teamhead' + (target === i ? ' on' : '')), h = el('h2', 'grow', `${name} `), pen = el('button', 'ghost icon penbtn'), ol = el('ol', 'team');
    h.append(el('span', 'muted', `(${bt.mons.length}/${sizeOf(i)})`));
    const trainer = trainerButton(name, [{ key: '', name: 'Trainer ngẫu nhiên' }, ...TRAINERS.filter(t => t.key !== myTrainer())], bt.trainer, t => { bt.trainer = t; drawBotTeams(); });
    pen.innerHTML = PEN; pen.setAttribute('aria-label', `Chọn Pokémon cho ${name}`); pen.setAttribute('aria-pressed', String(target === i)); pen.onclick = () => editTeam(i);
    head.append(h, trainer, ...set.format === 'custom' ? [sizeSelect(i, name)] : [], pen);
    ol.append(...Array.from({ length: sizeOf(i) }, (_, j) => {
      const k = bt.mons[j], li = el('li', k ? 'filled' : ''), b = el('button');
      b.append(...k ? [portrait(k), el('div', 'nm', INFO[k].name)] : [el('span', 'add', '+'), el('span', 'empty', 'Ngẫu nhiên')]);
      b.setAttribute('aria-label', k ? `${name}: ${INFO[k].name}` : `${name}, ô ${j + 1}: ngẫu nhiên, bấm để chọn`);
      b.onclick = () => editTeam(i, !k);
      li.append(b);
      if (k) li.append(removeX(INFO[k].name, () => { bt.mons.splice(j, 1); drawBuilder(); }));
      return li;
    }));
    return [head, ol];
  }), el('p', 'muted small', 'Ô trống: bot chọn ngẫu nhiên. Chiêu của bot theo công tắc Chiêu ngẫu nhiên.'));
}
// the music pick is the same setting the site's audio.js reads
let track = A.BATTLE_DEFAULT;
try { track = JSON.parse(localStorage.getItem('pbr.battleMusic')) || A.BATTLE_DEFAULT; } catch {}
$('music').replaceChildren(...A.BATTLE_TRACKS.map(([k, name]) => new Option(name, k)));
$('music').value = track;
$('music').onchange = () => localStorage.setItem('pbr.battleMusic', JSON.stringify($('music').value));
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => A.unlockAudio());

usagePromise.then(u => { usage = u; drawRoster(); });
// the live bot battle behind the menus, as on the site
let backdrop = null;
enginePromise.then(E => import('/shared/backdrop.js').then(({ startBackdrop }) => backdrop = startBackdrop($('backdrop'), E, { active: () => !game && !['mapWheel', 'mapIntro', 'reveal'].some($), trainers: TRAINERS.map(t => t.key) }))).catch(() => {});
drawSettings();
drawBuilder();
// the bars' heights for main.css: the list's search sticks under the top bar; on a wide screen the two columns end above the bottom one
const bars = [document.querySelector('header.bar'), document.querySelector('#builder .actionbar')], barsRO = new ResizeObserver(() => bars.forEach((b, i) => document.documentElement.style.setProperty(i ? '--act' : '--hdr', `${b.offsetHeight}px`)));
bars.forEach(b => barsRO.observe(b));
// on a wide screen the open settings lie over the columns: a press anywhere else folds them
addEventListener('pointerdown', e => { if ($('setbox').open && innerWidth >= 760 && !e.target.closest('#setbox, #picker')) $('setbox').open = false; });
$('findBtn').onclick = () => startBattle().catch(e => { console.error(e); toast('Không tải được trận đấu: ' + e.message); showBuilder(); });

// ---------- battle ----------
let game = null, v3 = null;
function showBuilder() {
  game?.audio?.stop(); game?.render?.dispose?.(); game = null; $('stats')?.remove(); $('pick')?.remove();
  $('moves').replaceChildren(); $('bench').replaceChildren();   // (their buttons hold the battle left, with all its pictures)
  document.body.dataset.screen = 'builder';
  document.body.classList.remove('fullstage', 'manualon'); toggleMenu(false);
  $('battle').hidden = true; $('builder').hidden = false;
  $('findBtn').textContent = 'Vào trận';
  drawBuilder();
}

async function startBattle() {
  const why = teamProblem();
  if (why) return toast(why);
  stopPreview();
  const fmt = set.format, line = { ...lineup() }, bots = fmt === 'ffa' ? 3 : line.allies + line.foes, places = manyTrainers();
  if (fmt === 'royale') return openRoyale();
  $('findBtn').disabled = true; $('findBtn').textContent = 'Đang tải trận…';
  const E = await enginePromise;
  // custom bot teams: their picks go in first (none of yours), the empty places at random (drawMons), no one twice in a battle;
  // Monotype fills with a type the picks share
  const picks = i => botTeamsShown() ? set.bots[i].mons.filter(k => !team.mons.some(m => BASE[m] === BASE[k])) : [];
  const used = new Set([...team.mons, ...[0, 1, 2].flatMap(picks)].map(k => BASE[k] || k)), p0 = picks(line.allies);
  const inDepth = wantsDepth(), monoType = fmt === 'mono' ? drawType(p0) : null;
  const fill = (i, n) => drawMons(n, picks(i).slice(0, n), used, monoType);
  const others = TRAINERS.filter(t => t.key !== myTrainer());
  const mine = [0, 1, 2].map(i => botTeamsShown() && others.find(t => t.key === set.bots[i].trainer)), rest = pick(others.filter(t => !mine.includes(t)), 3);
  const trainers = mine.map(t => t || rest.shift());
  const drawn = Array.from({ length: bots }, (_, i) => fill(i, sizeOf(i)));
  // (a member that changes form, yours or a bot's: the other forms load too; not one holding a stone)
  const formsAt = (t, i) => !t.gimmicks?.some(m => m.mon === i) && FORM_OF[t.mons[i]] || null;
  // (a shiny member's forms load in their shiny colours too: the engine's mark on a key)
  const alsoShiny = (t, i, keys) => t.shiny?.[i] ? [...keys, ...keys.map(x => x + E.SHINY_MARK)] : keys;
  const otherForms = t => t.mons.flatMap((k, i) => alsoShiny(t, i, formsAt(t, i)?.filter(x => x !== k) || []));
  // everyone's sheets load from here on, while the wheel spins and you pick who goes out first: they are ready before the cards have
  // turned. What fails is asked for again once the teams are set
  const early = [{ mons: team.mons.map(worn), shiny: team.mons.map(k => !!team.shiny[k] && hasShiny(worn(k))), gimmicks: stoneList(team.mons) }, ...drawn.map(mons => ({ mons }))];
  E.loadRankedAssets([...E.battleKeys(early), ...early.flatMap(otherForms)]).catch(() => {});
  // the map wheel: every map that suits the battle (Custom: the one you picked, when you did). On a battle field each bot leads with
  // the one that suits it best
  const maps = mapsFor(E), map = fmt === 'custom' && maps.find(m => m.key === set.custom.map) || await spinForMap(maps), { field, arena } = map;
  const floor = !inDepth && fmt !== 'ffa' ? ARENA_FLOORS[arena] : null;   // (an arena painted as a picture: its floor answers moves as a field does)
  const bot = (i, picked, more) => {
    const mons = field ? leadForField(picked, field, fitMon) : picked;
    return { name: trainers[i].name, trainer: trainers[i].key, mons, moves: mons.map(drawMoves), monBoons: own(mons), gimmick: null, gimmicks: botStones(mons), bot: true, level: BOT_LEVEL, ...more };
  };
  let foe = drawn[line.allies];
  // the map, and who goes out first on it; in Pick 4 both bring six and see the other's, four go in: you choose yours, the bot picks at random
  const four = fmt === 'pick4', cardOf = k => ({ name: INFO[k].name, art: portrait(k), mon: fitMon(k) });
  const chosen = await introduceMap(map, { floor, mine: team.mons, count: four ? 4 : fmt === 'dbl' ? 2 : 1, foe: four ? foe : null, cardOf });
  if (!chosen) return showBuilder();
  const mons = four ? chosen : [...chosen, ...team.mons.filter(k => !chosen.includes(k))];
  if (four) foe = pick(foe, 4);
  const items = mons.map(heldItem), gimmicks = stoneList(mons);
  const wear = mons.map(worn), shiny = mons.map((k, i) => !!team.shiny[k] && hasShiny(wear[i]));
  const me = { name: 'Bạn', trainer: myTrainer(), mons: wear, moves: mons.map(movesOf), monBoons: own(wear), gimmick: null, gimmicks, ...items.some(Boolean) ? { items } : {}, ...shiny.some(Boolean) ? { shiny } : {}, bot: false };
  // the shapes the site's server sends (rk.js createBattle): slots = places on one side (Doubles: both from your team), ffa = everyone on their own
  const teams = fmt === 'dbl' ? [{ ...me, side: 0, slots: [0, 1] }, bot(0, foe, { side: 1, slots: [0, 1] })]
    : places ? [{ ...me, side: 0, slots: [0] }, ...drawn.map((mons, i) => bot(i, mons, seatOfBot(line, i)))]
    : fmt === 'ffa' ? [{ ...me, ffa: true }, bot(0, foe, { ffa: true }), bot(1, drawn[1], { ffa: true }), bot(2, drawn[2], { ffa: true })]
    : [me, bot(0, foe)];
  for (const t of teams) t.balls = t.mons.map(k => ballFor(INFO[k]));
  for (const t of teams) { t.pmdStones = (t.gimmicks || []).filter(m => isPmdStone(m.form)); t.gimmicks = (t.gimmicks || []).filter(m => !isPmdStone(m.form)); }
  for (const t of teams) t.mons.forEach((k, i) => {   // (Rayquaza with Dragon Ascent: its Mega form on the same once-a-battle button)
    if (knowsDragonAscentMega(k, t.moves[i])) t.pmdStones.push({ mon: i, form: DRAGON_ASCENT_STONE, sig: DRAGON_ASCENT_SIG });
  });
  if (!showsModels(viewOf(teams))) {
    teams.arenaGrowth = fmt === 'ffa' ? FFA_GROWTH_2D : FIELDS[field]?.arenaGrowth ?? ARENA_GROWTH_2D;
    teams.arenaUpright = fmt !== 'ffa' && PHONE_UPRIGHT.matches;   // (a Free-for-all's arena is square)
  }
  // the cards turn over while the battle loads
  const miniorKeys = teams.flatMap(t => t.mons.flatMap((k, i) => {
    if (sigOf(k) !== SIGS.minior) return [];
    const core = (t.miniorCores ||= {})[i] = CORE_KEYS.includes(k) ? k : pick(CORE_KEYS.filter(c => INFO[c]), 1)[0];
    return alsoShiny(t, i, ['minior', core]);
  }));
  const formKeys = teams.flatMap(t => [...otherForms(t), ...t.pmdStones.flatMap(m => alsoShiny(t, m.mon, [m.form, ...m.others || []].map(form => form.slice(4))))]).concat(miniorKeys);
  teams.arenaForms = formKeys;   // (the arena has room for them: Primal Kyogre, Mega Rayquaza)
  // (a Hoopa in the battle: the legendaries its rings can call load too, not one already in a team)
  const preyKeys = teams.some(t => t.mons.some(k => /^cramorant/.test(k))) ? PREY_KEYS.filter(k => INFO[k]) : [];
  const summonKeys = teams.some(t => t.mons.some(isHoopa)) ? SUMMON_KEYS.filter(k => INFO[k] && !teams.some(t => t.mons.includes(k))) : [];
  // the battle loads and is set up behind the cards while they turn over, so it starts as soon as the last one has
  const { shown, turned } = revealTeams(teams);
  await Promise.all([E.loadRankedAssets([...E.battleKeys(teams), ...formKeys, ...summonKeys, ...preyKeys]), E.loadTrainers(teams.map(t => t.trainer)), E.loadArena(arena), shown]);
  backdrop?.forget();
  E.letSheetsGo();   // (the pictures of the battles before this one: kept, a phone's memory is full after a few)
  const b = E.createBattle(await E.loadRankedAssets([]), Math.random() * 2 ** 31 >>> 0, teams, arena);
  b.pbUsesEnergy = true;   // (all of a Pokémon's moves are paid from one pool, ENERGY in the battle's header: engine patch 74-energy)
  b.pbNoItems = !set.items;   // (engine patch 52-no-items; the bots bring no other item)
  // multi: a battle of places (Doubles, Tag team, Free-for-all): inputs and status by seat = slot * 2 + side (you: side 0)
  const g = game = { E, b, teams, fmt, multi: !!b.rk.doubles, spot: 0, partner: fmt === 'dbl', aim: {}, queue: [], manual: false, dir: 0, post: 0, turnWait: 0, movesKey: '', wantSwitch: null, forms: new Map(), rings: new Map() };
  if (g.partner) Object.assign(b.rk.seats[PARTNER_SEAT], { bot: true, level: BOT_LEVEL });   // (as good as the foe's)
  g.world = installDistortionWorld(b, { native: arena === DISTORTION_WORLD_ARENA, allowed: !field });   // (a field's rules hold its floor)
  // Summoning rings: the legendaries Hoopa can call (key, spec), and each Hoopa's rings:
  // fighter → { readyAt (the tick they may be used again), want, bot, level, use (the one going on), plan (what a press would do),
  // lastKey (the last legendary called), outSince (the tick Hoopa came out), banishAt (the tick it may banish again) }
  g.summons = summonKeys.map(k => ({ k, spec: b.speciesTable[E.rankedKey(k, legalMoves(k, []), own([k])[0])] })).filter(s => s.spec?.dex && b.assets.species[s.spec.dex]);
  // each form's fighter spec, built as the engine builds a team's (rankedKey), with the member's moves:
  // fighter → { specs, labels, at, home (the form it came out in), last, want (the form asked for), bot, level, next (a bot's next look) }
  teams.forEach((t, ti) => {
    const fighters = fightersOf(g, ti);
    t.mons.forEach((k, i) => {
      const f = formsAt(t, i) || (sigOf(k)?.solo ? [k] : null), ft = fighters[i];   // (Ditto: just itself, the foes it copies come later)
      // (Ogerpon: the mask chosen before the battle is worn all through it, as a held item in the games, no swap in the anime; its Ivy
      // Cudgel of the mask's type)
      if (ft && /^ogerpon/.test(k)) { ft.spec = withFormTypedMoves(ft.spec); ft.moves = ft.spec.moves; }
      if (!f || !ft) return;
      // (Arceus, Silvally, Ogerpon: Judgment, Multi-Attack, Ivy Cudgel of their Plate's, Memory's, mask's type; Origin Dialga and Palkia in either Forme: their signature
      // move drawn their own way)
      const plate = s => withOriginMoves(/^(arceus|silvally|ogerpon)/.test(k) ? withFormTypedMoves(s) : s);
      const specs = f.map(x => plate(x === k ? ft.spec : { ...b.speciesTable[E.rankedKey(x, formMoves(t.moves[i], INFO[k], INFO[x]), ['ownmoves'])], mega: undefined, megaAlt: undefined, gmaxForm: undefined, bond: undefined }));
      if (specs[f.indexOf(k)] !== ft.spec) { ft.spec = specs[f.indexOf(k)]; ft.moves = ft.spec.moves; }   // (it comes out holding a Plate already)
      if (specs.every(s => s?.dex && b.assets.species[s.dex])) g.forms.set(ft, { specs, labels: f.length > 1 ? f.map(formLabel) : [INFO[k].name], at: f.indexOf(k), home: f.indexOf(k), last: -1e9, want: null, bot: !!t.bot, level: t.level || 3, next: 0, sig: sigOf(k) });
    });
    t.mons.forEach((k, i) => { const fm = fighters?.[i] && g.forms.get(fighters[i]); if (fm?.sig === SIGS.eternatus) fm.specs[1] = eternamaxSpec(fm.specs[1]); if (fm?.sig === SIGS.ogerpon) fm.specs[1] = ogerponTeraSpec(fm.specs[1]); });
    t.mons.forEach((k, i) => {   // (Minior: a Meteor to start, its Core the other form)
      const ft = fighters?.[i], fm = ft && g.forms.get(ft);
      if (fm?.sig !== SIGS.minior) return;
      const specOf = key => b.speciesTable[E.rankedKey(key, t.moves[i], ['ownmoves'])], meteor = specOf('minior'), core = specOf(t.miniorCores[i]);
      if (!meteor?.dex || !core?.dex || !b.assets.species[meteor.dex] || !b.assets.species[core.dex]) return g.forms.delete(ft);
      Object.assign(fm, { specs: [meteorSpec(meteor), core], labels: ['Meteor', 'Core'], at: 0 });
      const mega = ft.mega; ft.megaEvolve(fm.specs[0]); ft.mega = mega;
    });
    for (const m of t.pmdStones) {   // (its Mega form, a mechanic of the member's: specs [itself, the Mega], once a battle)
      const ft = fighters?.[m.mon], key = m.form.slice(4), cube = g.forms.get(ft)?.sig === SIGS.zygarde ? g.forms.get(ft) : null, moves = cube ? withNihilLight(t.moves[m.mon]) : t.moves[m.mon];
      const specOf = key => ({ ...b.speciesTable[E.rankedKey(key, moves, ['ownmoves'])], mega: undefined, megaAlt: undefined, gmaxForm: undefined, bond: undefined }), isLoaded = s => s?.dex && b.assets.species[s.dex];
      const spec = ft && specOf(key);
      if (cube) { if (isLoaded(spec)) { cube.specs.push(spec); cube.labels.push(megaLabelOf(key)); } continue; }   // (after its other forms)
      const others = (m.others || []).map(form => form.slice(4)).filter(x => isLoaded(specOf(x)));
      if (isLoaded(spec)) g.forms.set(ft, { specs: [ft.spec, spec, ...others.map(specOf)], labels: [INFO[t.mons[m.mon]].name, ...[key, ...others].map(megaLabelOf)], at: 0, last: -1e9, want: null, bot: !!t.bot, level: t.level || 3, next: 0, sig: m.sig || MEGA_SIG });
    }
    t.mons.forEach((k, i) => { if (isHoopa(k) && fighters?.[i] && g.summons.length) g.rings.set(fighters[i], { readyAt: 0, want: false, bot: !!t.bot, level: t.level || 3, use: null, plan: null, lastKey: null, outSince: null, banishAt: 0 }); });
    t.mons.forEach((k, i) => { if (fighters?.[i]) { grantWeatherAbility(fighters[i].spec, INFO[k], b.speciesTable); grantSigAbility(fighters[i].spec, INFO[k].ability); } });   // (before the fight: the engine acts on a setter as it comes out)
  });
  // a shiny fighter shows shiny in the forms it takes here too (rkShinyDex: engine patch 06-shiny-forms; a copy's foes stay as they are)
  for (const [f, fm] of g.forms) for (const s of fm.specs) f.rkShinyDex?.add(s.dex);
  for (const [f, fm] of g.forms) if (fm.sig === SIGS.giratina && fm.at !== worldForm(g)) quietForm(f, fm, worldForm(g));   // (Origin only in its world)
  for (const [f, fm] of g.forms) inBall(f, fm);
  // Ice Face: Eiscue's ice takes the first physical move on it whole (every strike of it), and breaks (iceFace)
  const hit = b.hit;
  b.hit = (e, s, t, n) => {
    const fm = g.forms.get(s);
    if (fm?.sig === SIGS.eiscue && e?.action && e.action === fm.iceBy) return;
    if (fm?.sig !== SIGS.eiscue || fm.at || fm.broke || t?.cat !== 'phys' || s.fainted || s.hidden || e?.side === s.side) return hit.call(b, e, s, t, n);
    fm.broke = true; fm.iceBy = e?.action;
    const y = s.y - (s.bodyH || 30) * .8;   // (its name shows as it changes: useSig)
    b.sfx?.('freeze', .6, s.x, 1.1);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      b.fx?.add({ x: s.x, y, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 1.6 - 1, drag: .05, life: 26, size: 6, size1: 1.5, stops: [[0, [255, 255, 255], 1], [1, [150, 215, 255], 0]], shape: 'shard', add: false });
    }
  };
  g.weather = installWeather(b);   // (after Ice Face: a move that fails in the weather never reaches Eiscue's ice)
  g.field = field || floor ? installField(b, field || floor.kind, floor) : null;
  g.dayNight = installDayNight(b);
  g.tera = installTera(b);
  g.colorChange = installColorChange(b, TC);
  installHungerSwitch(b);
  installDrive(b);
  installFlowerGift(b);
  g.dancer = installDancer(b);
  g.gulp = installGulpMissile(b, Object.fromEntries(preyKeys.map(k => [k, b.speciesTable[E.rankedKey(k, legalMoves(k, []), own([k])[0])]]).filter(([, s]) => s?.dex && b.assets.species[s.dex])));
  g.shieldsDown = installShieldsDown(b);
  g.hover = installHover(b);
  g.defense = installDefense(b);
  g.commander = installCommander(b, teams.map((t, ti) => fightersOf(g, ti)));
  g.cutIns = installCutIns(b, { versus: fmt !== 'ffa' });   // (a Free-for-all has no two sides to face each other)
  b.pbSendOutShow = fmt !== 'ffa';   // each side's Pokémon sent out in turn, in a close-up with its name, then 3, 2, 1 (engine patch 37)
  if (/[?&]debug=1/.test(location.search)) window.__game = g;   // (tests, as the site's ?advdebug=1)
  try { g.audio = A.battleAudio(b); } catch { g.audio = { startMusic() {}, update() {}, ko() {}, stop() {} }; }
  document.body.dataset.screen = 'battle';
  document.body.classList.add('fullstage');   // the arena fills the screen, the controls over it (battle.css)
  document.body.dataset.format = fmt;
  $('builder').hidden = true; $('battle').hidden = false; $('result').hidden = true;
  setManual(false);
  buildBench(g);
  await makeRender(g);
  (await turned).remove();
  g.audio.startMusic();
  const ticksOf = battleClock(), isPaintingSlow = paintingWatch();
  let last = performance.now();
  const loop = now => {
    if (game !== g) return;
    requestAnimationFrame(loop);   // (asked for first: a picture that fails does not stop the battle)
    const lasted = now - last, began = performance.now(), ticks = g.pick ? 0 : ticksOf(lasted);   // (the battle waits while you pick your next Pokémon)
    last = now;
    if (!ticks && !g.pick) return;   // (a screen quicker than the battle: nothing has moved since the last picture)
    for (let n = 0; n < ticks; n++) {
      turnWithPhone(g);
      takeOverPartner(g);
      if (g.forms.size && !b.done) formTick(g);
      if (g.rings.size && !b.done) ringTick(g);
      if (!b.done) { g.field?.tick(); g.weather.tick(); g.dayNight.tick(); g.commander.tick(); g.tera.tick(); g.colorChange.tick(); g.shieldsDown.tick(); g.dancer.tick(); g.gulp.tick(); g.hover.tick(); g.defense.tick(); g.cutIns.tick(); }
      if (!b.done) E.stepRanked(b, g.queue.splice(0).map(x => ({ ...x, at: b.frame, side: 0, ...g.multi ? { slot: x.slot ?? g.spot } : {} })));
      else if (g.post++ < 600) b.step(); // the KO animation keeps playing after the result, as on the site
    }
    g.audio.update();
    g.render();
    drawControls(g);
    shakeOnHits(b.fighters[seatOf(g)]);
    if (isPaintingSlow(lasted, performance.now() - began) && finest > 1) { finest = 1; fitCanvas(g); if (g.in3d) makeRender(g); }
    const out = fmt === 'ffa' && !b.done && b.royale?.out?.includes(0);   // (Free-for-all: your last fighter down, the others play on)
    if ((b.done && g.post > 150 || out) && $('result').hidden) showResult(b.done && won(g));
  };
  requestAnimationFrame(loop);
}

// your side: your team, and your Tag team ally
const onMySide = (teams, t) => t === teams[0] || (t.side === 0 && !!t.slots);
// Free-for-all: you are player 0; else your side is 0
const won = g => g.E.winnerSide(g.b) === 0;

// a Pokémon as field-fit.js reads it: its types, dex, and whether it floats over the field (Levitate, a floater)
const fitMon = k => ({ types: INFO[k].types, dex: INFO[k].dex, flies: INFO[k].ability === 'Levitate' || floats(INFO[k].dex) });

// Before a battle: every team's cards dealt face down, turned over one at a time, a side each in turn, under a VS. A click or a
// key turns the rest at once. Your team on top (with your Tag team ally), the others below. Two promises: shown, once the screen is
// drawn, pictures and all; turned, once every card has, with the screen, which stays until the battle shows
const REVEAL_FLIP_MS = 800;   // (a card's turn: main.css #reveal .rcard.open .rin, rflip .8s)
const REVEAL_FIRST_MS = 1080, REVEAL_STEP_MS = 330;   // (when the first card turns, after the deal; the time between two)
const REVEAL_COLUMNS = [1, 2, 3, 2, 3, 3, 4, 4, 3];   // (how many cards stand side by side, for one place a team up to nine)
function revealTeams(teams) {
  const mine = t => onMySide(teams, t);
  const box = el('div'), stat = el('div', 'rstat', 'Đang lật thẻ…');
  box.id = 'reveal'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Hai đội'); box.tabIndex = -1; stat.setAttribute('aria-live', 'polite');
  box.append(el('div', 'rline'));
  for (let i = 0; i < 16; i++) { const s = el('i', 'spark'); s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;--t:${3 + Math.random() * 3}s;--d:${-Math.random() * 6}s`; box.append(s); }
  const sides = [teams.filter(mine), teams.filter(t => !mine(t))].map((ts, side) => {
    const ks = ts.flatMap(t => t.mons), shiny = ts.flatMap(t => t.mons.map((k, i) => !!t.shiny?.[i])), wrap = el('div', 'rside' + (side ? ' foe' : '')), head = el('div', 'rhead'), row = el('div', 'rcards');
    head.append(el('b', '', side ? (teams[0].ffa ? 'ĐỐI THỦ' : 'ĐỘI 2') : 'ĐỘI 1'), el('span', '', `${ks.length} Pokémon`));
    wrap.append(head, row);
    // nine cards at most: past that, the ninth says how many more (null below)
    const cards = (ks.length > 9 ? [...ks.slice(0, 8), null] : ks).map((k, i) => {
      const c = el('div', 'rcard' + (k ? '' : ' rmore')), inner = el('div', 'rin'), front = el('div', 'rface rfront');
      c.style.setProperty('--d', `${0.1 + side * 0.12 + i * 0.05}s`);
      if (k) {
        const p = INFO[k], types = el('div', 'types'), name = el('b', '', p.name);
        name.style.setProperty('--n', p.name.length); p.types.forEach(t => types.append(typeChip(t))); front.style.setProperty('--tc', TC[p.types[0]]);
        front.append(cardArt(k, shiny[i]), name, types);
        if (shiny[i]) front.append(el('i', 'rshiny', '✨'));
      } else { front.style.setProperty('--tc', side ? '#c8324a' : '#2a7fd4'); front.append(el('strong', '', `+${ks.length - 8}`), el('span', '', 'Pokémon')); }
      inner.append(el('div', 'rface rback'), front); c.append(inner); row.append(c);
      return c;
    });
    return { wrap, row, cards };
  });
  // both sides have as many places as the larger team has cards, an empty card where the other has no Pokémon; fewer than a row are in its
  // middle. Both sides stacked on an upright screen, side by side on a wide one; the cards are as large as their rows and columns leave room
  const places = Math.max(...sides.map(s => s.cards.length)), columns = REVEAL_COLUMNS[places - 1];
  for (const { row, cards } of sides) for (let i = 0, before = Math.max(0, columns - cards.length) >> 1; i < places - cards.length; i++) {
    const e = el('div', 'rcard rempty'), inner = el('div', 'rin');
    e.style.setProperty('--d', cards.at(-1)?.style.getPropertyValue('--d') || '0s'); inner.append(el('div', 'rface rback')); e.append(inner);
    if (i < before) row.prepend(e); else row.append(e);
  }
  box.style.cssText = `--cols:${columns};--rows:${Math.ceil(places / columns)}`;
  box.append(sides[0].wrap, el('div', 'vsmark', 'VS'), sides[1].wrap, stat); document.body.append(box); box.focus();
  const order = [];
  for (let i = 0; i < Math.max(sides[0].cards.length, sides[1].cards.length); i++) for (const s of sides) if (s.cards[i]) order.push(s.cards[i]);
  // Each card is given the time it turns at (--at) from the start, not turned by a timer: setting up the battle can hold the page up for
  // seconds (its arena is painted), timers with it, while the browser goes on playing animations it already has
  const dealtAt = performance.now(), lastAt = REVEAL_FIRST_MS + REVEAL_STEP_MS * (order.length - 1);
  const turnBy = ms => order.forEach((c, i) => c.style.setProperty('--at', `${Math.min(ms, REVEAL_FIRST_MS + REVEAL_STEP_MS * i)}ms`));
  turnBy(lastAt); order.forEach(c => c.classList.add('open'));
  const pictures = Promise.all([...box.querySelectorAll('img')].map(img => img.decode().catch(() => {})));
  return {
    shown: Promise.race([pictures, new Promise(late => setTimeout(late, REVEAL_FIRST_MS))]).then(() => new Promise(drawn => requestAnimationFrame(() => setTimeout(drawn)))),
    turned: new Promise(done => {
      // (as the last card turns, or a click turns the rest: held only for the flip, REVEAL_FLIP_MS, then the battle)
      const end = () => {
        const now = performance.now() - dealtAt;
        clearTimeout(timer); box.onclick = box.onkeydown = null; turnBy(now); box.classList.add('done'); stat.textContent = 'Đội hình đã lộ diện!';
        setTimeout(() => done(box), Math.min(now, lastAt) + REVEAL_FLIP_MS + 100 - now);
      };
      const timer = setTimeout(end, lastAt);
      box.onclick = box.onkeydown = end;
    }),
  };
}
const LESS_MOTION = matchMedia('(prefers-reduced-motion: reduce)');
// a card's picture, and a form's or skin's to pick: the animated Gen 5 sprite (public/assets/cards, tools/sprites/card-art.js), else a still
// one in that style; only its first frame for who asks for less motion. A look without either has the figure it fights as (below)
function cardArt(k, shiny) {
  const img = new Image(), shown = LESS_MOTION.matches ? el('canvas') : img;
  const file = `/assets/cards/${shiny ? 'shiny/' : ''}${INFO[k].dex}`;
  if (shown !== img) img.onload = () => { shown.width = img.naturalWidth; shown.height = img.naturalHeight; shown.getContext('2d').drawImage(img, 0, 0); };
  img.alt = ''; img.onerror = () => { img.onerror = () => shown.replaceWith(bodyArt(k, shiny)); img.src = `${file}.png`; };
  img.src = `${file}.gif`;
  return shown;
}
// a still picture: the first frame of its idle sheet, facing you, cropped to the Pokémon and enlarged in whole pixels
function bodyArt(k, shiny = false) {
  const p = INFO[k], size = 96;
  if (!p.icon) return portrait(k);
  const c = el('canvas'), img = new Image();
  c.width = c.height = size;
  img.onload = () => {
    const t = el('canvas'), tx = t.getContext('2d', { willReadFrequently: true }); t.width = p.icon.w; t.height = p.icon.h; tx.drawImage(img, 0, 0);
    const d = tx.getImageData(0, 0, t.width, t.height).data; let x0 = t.width, y0 = t.height, x1 = -1, y1 = -1;
    for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) if (d[(y * t.width + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = y; }
    if (x1 < 0) return;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, m = Math.max(w, h), s = m > size ? size / m : Math.floor(size / m), x = c.getContext('2d');
    x.imageSmoothingEnabled = false; x.drawImage(t, x0, y0, w, h, (size - w * s) >> 1, size - h * s, w * s, h * s);   // (standing on the card's floor)
  };
  img.onerror = () => { if (shiny) { shiny = false; img.src = p.icon.file; } };
  img.src = shiny ? `/baked2/shiny/${p.dex}/${p.icon.file.split('/').pop().replace('-Anim.png', '')}.png` : p.icon.file;
  return c;
}

// Battle Royale is the site's own page (royale.html, a copy of it: you and 15 bots, offline)
function openRoyale() {
  // the demo's copy of royale.html reads the team from here: moves, held items, gimmick, Asterra species, the bots' level
  const mons = team.mons.slice(0, 3), items = mons.map(heldItem);
  const gimmicks = stoneList(mons).map(m => ({ ...m, act: stonesOf(mons[m.mon])[0].act, labels: stonesOf(mons[m.mon]).map(s => s.label) }));   // (act: what the page's button says; labels: its forms')
  mons.forEach((k, mon) => { if (knowsDragonAscentMega(k, movesOf(k))) gimmicks.push({ kind: 'mega', mon, form: DRAGON_ASCENT_STONE }); });
  sessionStorage.setItem('pbrdemo.royale', JSON.stringify({ mons: mons.map(worn), moves: mons.map(movesOf), monBoons: own(mons.map(worn)), gimmicks, ...items.some(Boolean) ? { items } : {}, noItems: !set.items, level: BOT_LEVEL }));
  location.href = '/royale.html';
}

// how much wider and deeper than the arena's own size a 2D battle's arena is (0.5: half as much again), for room to run in, in each of
// its three sizes (engine patch 02: PB_ARENA_SIZES, by the tallest Pokémon); the smart camera (patch 26) keeps the Pokémon large on it
const ARENA_GROWTH_2D = 1.5;
// a Free-for-all's: less, for its four are all in the picture all the time
const FFA_GROWTH_2D = .5;
// a phone held upright: a battle started on one is fought on the arena's upright layout (you at the bottom, the foe at the top)
const PHONE_UPRIGHT = matchMedia('(orientation: portrait) and (max-width: 700px)');
// The 2D canvas takes the stage's shape, the whole screen's, so no empty band is left beside the battle; the camera frames the Pokémon
// on any shape, clear of the controls (engine patch 26, pbCovered). It has the screen's own pixels, so that nothing is stretched and blurred
// (engine patch 129); finest: at most so many for each px of the engine's layout (2560 across), 1 on a device too slow for that (pace.js)
let finest = 4 / 3;
function fitCanvas(g) {
  const { width, height } = $('stage').getBoundingClientRect(), layout = g.b.rkL;
  if (!width) return;
  if (g.fmt === 'ffa') layout.landscape = !PHONE_UPRIGHT.matches;   // (its arena is square, only the header turns)
  if (document.body.classList.contains('flatview')) {
    layout.W = layout.landscape || !PHONE_UPRIGHT.matches ? 1920 : 1080;   // (the engine's two canvas widths, with plates to match)
    layout.H = Math.round(layout.W * height / width);
    g.E.inArena(g.b);   // (the engine keeps a copy of the battle's layout: LAYOUT)
    Object.assign(g.E.LAYOUT, { W: layout.W, H: layout.H, landscape: layout.landscape });
    const canvas = $('c'), across = Math.round(Math.min(width * devicePixelRatio, layout.W * finest)), down = Math.round(across * height / width);
    if (canvas.width !== across || canvas.height !== down) Object.assign(canvas, { width: across, height: down });
  }
  g.b.pbCovered = placeControls($('battle'), { width, height, canvasW: layout.W });
}
let refit3d = 0;
new ResizeObserver(() => {
  if (!game) return;
  fitCanvas(game);
  clearTimeout(refit3d);
  if (game.in3d) refit3d = setTimeout(() => { if (game?.in3d) makeRender(game); }, 400);   // (the 3D view keeps the size it was made with: made again once the screen is still)
}).observe($('stage'));
// The arena turns with the phone: between two moves (or after TURN_WAIT_TICKS, the moves going on given up), never during a send-out,
// a Mega Evolution, a ring or a change of the field. Until then the canvas shows the arena as it was on the screen's new shape (fitCanvas).
const TURN_WAIT_TICKS = 90, TURN_FADE_MS = 450;
function turnWithPhone(g) {
  const { b } = g, busy = f => f && !f.hidden && (f.megaing || f.appearT > 0 || f.recallT > 0);
  if (b.rkL.landscape !== PHONE_UPRIGHT.matches || (g.in3d && showsModels(viewOf(g.teams)))) { g.turnWait = 0; return; }
  if (b.over || b.cinematic || g.field?.isChanging || b.frame < b.fightStart || b.teams.some(t => t.ctl) || b.fighters.some(busy) || [...g.rings.values()].some(r => r.use)) return;
  if (b.fighters.some(f => f?.action) && ++g.turnWait < TURN_WAIT_TICKS) return;
  const turned = b.pbTurnArena();
  g.field?.turn(turned);
  fitCanvas(g);
  b.updateCamera();
  if (g.in3d) makeRender(g);   // (2.5D: its arena is built once, for one shape)
  $('c').animate([{ opacity: 0 }, { opacity: 1 }], TURN_FADE_MS);
}
/** Whether every Pokémon of a battle has a 3D model. */
const hasModels = teams => !NO3D && !teams.some(t => t.mons.some(k => INFO[k]?.flat));
/** Whether a battle is one of places (Doubles, Tag team): in 2D only, on the site too. */
const hasPlaces = teams => !!teams[0].slots;
/** The view a battle is shown in: the one picked, or 2D when it cannot be. */
const viewOf = teams => (hasPlaces(teams) || (showsModels(set.view) && !hasModels(teams)) ? '2d' : set.view);

// 2D, or the site's 3D view on top of it (app.js on() + Wc()), for 2.5D with cards in place of the models
async function makeRender(g) {
  const tok = g.tok = (g.tok || 0) + 1;
  g.render?.dispose?.();
  const opts = { viewer: () => 0, scale: 1, plates: () => true, bannerText: () => null, winner: () => g.b.done ? g.E.winnerSide(g.b) : undefined };
  g.render = g.E.makeView($('c'), g.b, opts);
  g.in3d = false;
  const view = viewOf(g.teams);
  g.b.pbSmartCam = true;   // (until 3D is on, which has cameras of its own; 2.5D follows this one)
  document.body.classList.add('flatview');
  fitCanvas(g);
  if (!g.b.cam.z) g.b.updateCamera();   // (no zoom before the first tick: the first picture would show past the arena's painted edges)
  $('viewBtn').textContent = VIEWS[view];
  $('viewBtn').disabled = hasPlaces(g.teams);
  $('viewBtn').title = hasPlaces(g.teams) ? 'Doubles, Tag team và trận trên 2 đội chỉ có 2D' : hasModels(g.teams) ? 'Đổi góc nhìn 2D / 2.5D / 3D' : 'Đổi góc nhìn 2D / 2.5D' + (NO3D ? '' : ' (đội có Pokémon chưa có mô hình 3D)');
  if (view === '2d' || !g.E.makeBridge3D) return;
  try {
    const V = await (v3 ||= import('/view3d/index.js'));
    if (!V.supported()) { toast(`Trình duyệt này không hỗ trợ ${VIEWS[view]}, dùng 2D.`); return; }
    const r3 = await V.make3DView($('c'), g.b, g.E, { ...opts, camera: view === 'chase' ? 'chase' : 'broadcast', cardsOnly: view === 'cards', across: $('c').width });
    if (view === 'cards') await r3.ready();   // (its shaders compiled: each stops the picture when it is first used)
    if (game !== g || g.tok !== tok) return r3.dispose();
    g.render = r3;
    g.in3d = true;
    g.b.pbSmartCam = !showsModels(view);
    document.body.classList.remove('flatview');
  } catch (e) { console.warn('[3d] back to 2D:', e); toast(`Không bật được ${VIEWS[view]}, dùng 2D.`); }
}
$('viewBtn').onclick = () => {
  if (!game) return;
  const views = hasModels(game.teams) ? Object.keys(VIEWS) : ['2d', 'cards'];
  set.view = views[(views.indexOf(viewOf(game.teams)) + 1) % views.length];
  drawSettings();
  makeRender(game);
};

const send = input => game && !game.b.done && game.queue.push(input);
// the fighter out at your place, when it changes form and holds no stone: { f, fm }
const formHere = g => {
  const seat = seatOf(g), f = g.b.fighters[seat], side = g.multi ? g.b.rk.seats[seat] : g.b.rk.sides[0], fm = f && g.forms.get(f);
  return fm && !side?.gimmick && !f.fainted ? { f, fm } : null;
};
// (a bot calls its Palafin back early on and sends it out again a Hero, as every trainer with one does: how gladly it has it out, engine patch 74)
const ZERO_WANTS_OUT = -2.5, HERO_WANTS_IN = 2;
// Each tick: the bots pick their forms, then a change asked for happens once the fighter can (out, not mid-move or mid-Mega, the wait
// over): megaEvolve, the engine's own change of spec (sprite, stats, types, size, HP in proportion), keeping its move timers and Mega state
function formTick(g) {
  const { b } = g;
  for (const [f, fm] of g.forms) {
    if (f.fainted || !b.fighters.includes(f)) {   // (away: back in its ball after being out - Zero to Hero; a copy turns back to itself)
      fm.want = fm.choice = fm.go = null; fm.away = fm.seen; fm.entered = false;
      if (fm.sig === SIGS.palafin) f.pbEager = fm.away && !fm.at ? HERO_WANTS_IN : 0;
      if (fm.sig?.copy && fm.at && !f.fainted) { asSelf(f, fm, () => f.megaEvolve(fm.specs[0])); fm.at = 0; }
      if (!f.fainted) inBall(f, fm);
      if (fm.sig === SIGS.giratina) { if (g.world.opener() === f) g.world.closeNow(); if (!f.fainted && fm.at !== worldForm(g)) quietForm(f, fm, worldForm(g)); }
      continue;
    }
    fm.seen = true;
    if (fm.sig === SIGS.palafin) f.pbEager = fm.at || fm.away ? 0 : ZERO_WANTS_OUT;
    if (fm.sig === SIGS.giratina && fm.at !== worldForm(g) && !fm.go && !f.hidden && !f.action && !f.megaing) changeForm(b, f, fm, worldForm(g));
    if (fm.sig === SIGS.giratina && g.world.opener() === f && g.world.canShift() && !fm.go && !f.hidden && !f.megaing && !b.cinematic) {
      const broken = g.world.brokenOut();   // (hurt enough in its world: the foes break out at once, its move cut short, as in the movie)
      if (broken || (g.world.timeLeft() <= 0 && !f.action)) { fm.want = null; if (broken) b.abort(f); shiftWorld(b, f, fm, broken); }   // (time over: everyone back, once its move is done)
    }
    if (fm.sig?.onEntry && !fm.entered && !f.hidden && b.frame >= b.fightStart) { fm.entered = true; fm.last = -1e9; const to = fm.sig.onEntry(b, f, fm); if (to >= 0 && to !== fm.at) fm.want = to; }
    if (fm.go && (f.action !== fm.go.run || b.tick >= fm.go.at)) { if (fm.sig?.act) fm.sig.act(b, f, fm); else changeForm(b, f, fm, fm.go.to); fm.go = null; }   // (cut short, by a flinch say: it changes now)
    if (fm.sig?.lasts && fm.at !== fm.home && b.tick - fm.last >= fm.sig.lasts && !fm.go && !f.hidden && !f.action && !f.megaing && !b.cinematic) (hasScene(fm) ? startScene : changeForm)(b, f, fm, fm.home);   // (its time over: back, once its move is done)
    const after = !fm.go && fm.sig?.after?.(f, fm);
    if (after) Object.assign(fm, { sig: after, want: null, done: false, last: -1e9, next: b.tick + 240 });   // (a bot looks at it 4 s later)
    if (fm.sig?.auto) { if (!fm.done && fm.want == null) { const to = fm.sig.pick(b, f, fm); if (to >= 0 && to !== fm.at) fm.want = to; } }   // (an ability's: by itself)
    else if (onItsOwn(g, f, fm.bot) && b.tick >= fm.next) (fm.sig ? botSig : botForm)(b, f, fm);
    if (fm.want == null || fm.done || f.hidden || f.action || f.megaing || b.cinematic || b.frame < b.fightStart || b.tick - fm.last < (fm.sig ? fm.sig.cd || 0 : FORM_CD)) continue;
    fm.sig && (!fm.sig.quick || hasScene(fm)) ? useSig(b, f, fm) : changeForm(b, f, fm, fm.want);
  }
}
// A change of form shown as a scene (SIGS: scene): it takes the form at its own moment; cut short before that, formTick does.
// Drawn on the 2D picture only, so not under the 3D view
const hasScene = fm => !!fm.sig?.scene && !game.in3d;
function startScene(b, f, fm, to) {
  f.action = fm.sig.scene(b, f, () => { takeForm(b, f, fm, to); fm.go = null; }, fm.specs[to], TC, fm.labels[to]);
  f.actionSerial = (f.actionSerial || 0) + 1;
  fm.go = { run: f.action, to, at: Infinity }; fm.last = b.tick;
}
// A signature mechanic used: the form picked on its cards (choice), else the one it picks now, after 10 ticks of its lights gathering, as an action of the fighter's (no move then);
// nothing to change: the press is dropped
function useSig(b, f, fm) {
  const to = fm.choice ?? fm.sig.pick(b, f, fm), H = f.bodyH || 30;
  if (to >= 0 && fm.sig.mega) {   // (the engine's own Mega Evolution, engine patch 49; asked again next tick while a trainer is busy)
    if (game.E.megaEvolveInto(b, f, fm.specs[to])) Object.assign(fm, { at: to, last: b.tick, want: null, done: true });
    return;
  }
  fm.want = fm.choice = null;
  if (to < 0 || to === fm.at) return;
  if (fm.sig.once || to === fm.sig.final) fm.done = true;
  const say = () => b.text?.(f.x, f.y - Math.max(H, 40) - 12, `${fm.sig.name}!`, { kind: 'status', color: '#ffe6a0', life: 50 });
  if (hasScene(fm)) { startScene(b, f, fm, to); return say(); }
  const cols = fm.sig.cols.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  const run = (function* () {
    for (let i = 0; i < 26; i++) {
      for (let j = 0; i < 10 && j < 2; j++) {   // (its lights - Arceus: a Plate of each type - spiral in to the body, a spark on each)
        const n = i * 2 + j, a = n * 2.4, r = H * .9 + 18, c = cols[n % cols.length], x = f.x + Math.cos(a) * r, y = f.y - H * .55 + Math.sin(a) * r * .5;
        const vx = (-Math.cos(a) * r - Math.sin(a) * r * .6) / 12, vy = (-Math.sin(a) * r + Math.cos(a) * r * .6) * .5 / 12;
        b.fx?.add({ x, y, vx, vy, life: 12, size: 7, size1: 3, stops: [[0, c, 1], [.8, c, 1], [1, c, 0]], shape: 'shard', add: false });
        b.fx?.add({ x, y, vx, vy, life: 10, size: 3, size1: 1, stops: [[0, [255, 255, 255], 1], [1, c, 0]], shape: 'px', glow: 2, add: true });
      }
      yield;
    }
  })();
  f.action = run; f.actionSerial = (f.actionSerial || 0) + 1; f.play?.('Idle', { loop: true });
  fm.go = { run, to, at: b.tick + 10 }; fm.last = b.tick;
  say();
  if (!fm.sig.auto || fm.sig.once) showCutIn(b, f, `${fm.sig.name.toUpperCase()}!`, fm.specs[to]);   // (not a change that keeps coming back by itself: Forecast, Zen Mode…)
  b.sfx?.('og11ma_glint', .5, f.x, .8);
}
// the foe on f, and its attack: the one it is using now (its latest move, begun under 2.5 s ago, while it still acts, at f), else its
// last, else its strongest on f. lastUsed: the engine's tick each move began (a later one, 1e9: a move it may not use again)
const foeOf = (b, f) => f.foe && !f.foe.fainted && !f.foe.hidden ? f.foe : b.fighters.find(x => x && x.side !== f.side && !x.fainted && !x.hidden);
function foeHit(b, f) {
  const o = foeOf(b, f), hits = o?.moves?.filter(m => m.power > 0 && m.cat !== 'status') || [];
  if (!hits.length) return o ? { o, hits } : null;
  const at = m => o.lastUsed?.[m.name] <= b.tick ? o.lastUsed[m.name] : -1, late = ms => ms.reduce((a, m) => at(m) > at(a) ? m : a);
  const latest = late(o.moves), last = late(hits);
  const now = o.action && (!o.foe || o.foe === f) && latest === last && at(last) >= 0 && b.tick - at(last) < 150 ? last : null;
  return { o, hits, now, m: now || (at(last) >= 0 ? last : hits.reduce((a, x) => x.power * b.typeEff(x.type, f.types) > a.power * b.typeEff(a.type, f.types) ? x : a)) };
}
// Multitype (Rotom Catalog, Nectar too): the type that takes that attack best; a tie: the one that takes the foe's other attacks best, then the one it has
function multitype(b, f, fm) {
  const h = foeHit(b, f);
  if (!h?.m) return -1;
  const sc = fm.specs.map((s, i) => b.typeEff(h.m.type, s.types) * 100 + h.hits.reduce((a, x) => a + b.typeEff(x.type, s.types), 0) - (i === fm.at ? .5 : 0));
  return sc.indexOf(Math.min(...sc));
}
// Forme Change: Defense against a hit coming or when worn down, Speed after a far or very fast foe, Attack otherwise
function formeChange(b, f, fm) {
  const h = foeHit(b, f);
  if (!h) return -1;
  const want = h.now || f.hp / f.maxHp < .3 ? 'Defense' : h.o.spec.base.spe > 150 || Math.hypot(h.o.x - f.x, h.o.y - f.y) > 260 ? 'Speed' : 'Attack';
  return fm.labels.findIndex(l => l.startsWith(want));
}
// a bot's for Giratina, Shaymin, Hoopa: against a hit coming (or worn down) the form that takes it best (its type, then its
// bulk), otherwise the one with the best matchup on the foe
function shift(b, f, fm) {
  const h = foeHit(b, f);
  if (!h) return -1;
  const sc = h.now || f.hp / f.maxHp < .3 ? fm.specs.map(s => (h.m ? b.typeEff(h.m.type, s.types) : 1) * 1e3 - s.base.hp - s.base.def - s.base.spd)
    : formScores(b, fm, h.o).map(v => -v);
  return sc.indexOf(Math.min(...sc));
}
// Ultra Burst (once), DNA Splicers, a bot's Mega Evolution: to the other form (not the first) with the best matchup on the foe
function powerUp(b, f, fm) {
  const o = foeOf(b, f), sc = o ? formScores(b, fm, o) : fm.specs.map(() => 1);
  sc[0] = sc[fm.at] = -1;
  const best = Math.max(...sc);
  return fm.done || best < 0 ? -1 : sc.indexOf(best);
}
// DNA Splicers: from the form it came out in, Black or White Kyurem - the one whose moves (Fusion Bolt: Electric, Fusion Flare: Fire)
// and stats do best on the foe's types; nothing while fused (back once SIGS.kyurem.lasts is over: formTick)
function dnaSplicers(b, f, fm) { return fm.at === fm.home ? powerUp(b, f, fm) : -1; }
function fusions(fm) { return fm.at === fm.home ? anyOther(fm).filter(i => i > 0) : []; }
// a press of Shaymin's, Hoopa's: the other form (the player decides when)
function other(b, f, fm) { return 1 - fm.at; }
// Distortion World (distortion-world.js): Giratina is Origin in its world and Altered outside (FORMS order), so a press that pulls the
// battle in or takes it back out names that form; -1: the world cannot shift here now
const GIRATINA_ORIGIN = 1;
const worldForm = g => g.world?.isOpen() ? GIRATINA_ORIGIN : 0;
function worldPick(b, f, fm) { return game?.world?.canShift() ? 1 - worldForm(game) : -1; }
// a bot's: when that form has the better matchup (shift)
function worldBotPick(b, f, fm) { const to = worldPick(b, f, fm); return to >= 0 && shift(b, f, fm) === to ? to : -1; }
// the press: Giratina pulls everyone in (or takes them out; broken: the foes break out); as the worlds swap, every Giratina out takes
// the world's form.
// shortcut: no 3D view is made again on the new arena, as Giratina has no 3D model (a battle with it is 2D); do that once it has one
function shiftWorld(b, f, fm, broken = false) {
  const g = game;
  if (!g.world.canShift()) return;   // (another Giratina's pull began since the press)
  g.world.shift(f, () => {
    for (const [x, xm] of g.forms) if (xm.sig === SIGS.giratina && xm.at !== worldForm(g) && b.fighters.includes(x) && !x.fainted && !x.hidden && (x === f || !x.action)) (x === f ? takeForm : changeForm)(b, x, xm, worldForm(g));   // (its rift shows its own)
  }, broken);
}
/** One in its ball is in the form it rests in there (SIGS: rests). */
function inBall(f, fm) { const { rests } = fm.sig || {}; if (rests != null && fm.at !== rests) quietForm(f, fm, rests); }
// a form taken with nothing shown (a member in its ball, or before the battle starts), its Mega state kept
function quietForm(f, fm, to) { const mega = f.mega; f.megaEvolve(fm.specs[to]); f.mega = mega; fm.at = to; }
// Relic Song: the other form once Meloetta has sung the move since its last change (engine patch 07-legend-moves marks the tick it
// sang on, pbRelicSongAt; fm.last: the tick of its last change)
function relicSongForm(b, f, fm) { return f.pbRelicSongAt > fm.last ? 1 - fm.at : -1; }
// Transform: the foe it faces, put in the slot it is not in (1 or 2) so a new foe is always a change; -1: it is that foe already, or a Ditto,
// or Eternamax, which nobody can turn into (as in the games)
function transformInto(b, f, fm) {
  const o = foeOf(b, f);
  if (!o || o.spec === fm.specs[fm.at] || o.spec.dex === fm.specs[0].dex || o.spec.dex === INFO.eternatuseternamax?.dex) return -1;
  const slot = fm.at === 1 ? 2 : 1;
  fm.specs[slot] = o.spec; fm.labels[slot] = o.name;
  return slot;
}
// Mega Evolution (MEGA_SIG): to its Mega form, once
function megaPick(b, f, fm) { return fm.done ? -1 : 1; }
// Tera Shift: Terastal as it comes out; Terastallize: Stellar, once (SIGS.terapagos final)
function teraShift(b, f, fm) { return fm.at === 0 ? 1 : -1; }
function teraPick(b, f, fm) { return fm.at === 0 ? 1 : fm.at === 1 && !fm.done && fm.specs[2] ? 2 : -1; }
// Sketch: the move the foe began last that Smeargle does not know yet (fm.sketch, its name the button's); -1: none
function sketchPick(b, f, fm) {
  const o = foeOf(b, f), at = m => (o.lastUsed?.[m.name] <= b.tick ? o.lastUsed[m.name] : -1);
  const m = o?.moves?.filter(m => m.run && at(m) >= 0 && !f.moves.some(x => x.name === m.name)).sort((x, y) => at(y) - at(x))[0];
  if (!m) return -1;
  fm.sketch = m; fm.labels[1] = m.name;
  return 1;
}
// a bot's: only a move that hits harder than its weakest
function sketchBotPick(b, f, fm) {
  const to = sketchPick(b, f, fm);
  return to >= 0 && (f.moves.length < 4 || fm.sketch.power > Math.min(...f.moves.map(m => m.power || 0))) ? to : -1;
}
// Sketch used: the move painted into its set for the rest of the battle, in a free place or in place of its weakest
function sketch(b, f, fm) {
  const m = fm.sketch, moves = [...f.moves];
  if (!m || moves.some(x => x.name === m.name)) return;
  const at = moves.length < 4 ? moves.length : moves.reduce((w, x, i) => ((x.power || 0) < (moves[w].power || 0) ? i : w), 0);
  moves[at] = m.pbPlain || m; f.moves = moves; fm.sketch = null; fm.want = null;   // (its reach not stretched to its first user's size, engine patch 38)
  const y = f.y - (f.bodyH || 30) - 12, cols = fm.sig.cols.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  b.text?.(f.x, y, `SKETCH! ${f.name} LEARNED ${m.name.toUpperCase()}!`, { kind: 'status', color: '#ffe6a0', life: 80 });
  for (let i = 0; i < 18; i++) {   // (paint splashes off its tail)
    const a = i / 18 * Math.PI * 2, c = cols[i % cols.length];
    b.fx?.add({ x: f.x, y: f.y - (f.bodyH || 30) * .5, vx: Math.cos(a) * 2.4, vy: Math.sin(a) * 1.4 - .6, grav: .08, drag: .04, life: 30, size: 4, size1: 2, stops: [[0, c, 1], [1, c, 0]], shape: 'px', add: false });
  }
  b.sfx?.('og11ma_glint', .5, f.x, 1.4);
}
// Flower Gift: Sunshine in harsh sunlight, Overcast otherwise
function flowerGift(b, f, fm) { return weatherOf(b) === 'sun' ? 1 : 0; }
// Drive: the Drive (or none) whose type hits the foe hardest with its Normal moves; -1: the one it has
function drivePick(b, f, fm) {
  const o = foeOf(b, f);
  if (!o) return -1;
  const sc = fm.specs.map((s, i) => b.typeEff(driveType(s) || 'normal', o.types) + (i === fm.at ? .01 : 0));   // (a tie: the one it has)
  const best = sc.indexOf(Math.max(...sc));
  return best === fm.at ? -1 : best;
}
// Hunger Switch: the other mode, each time its wait (cd) is over
function hungerSwitch(b, f, fm) { return 1 - fm.at; }
// Shields Down: a Meteor above half its HP, its Core at half or less
function shieldsDown(b, f, fm) { return f.hp / f.maxHp <= .5 ? 1 : 0; }
// Power Construct: to Complete (below half its HP: SIGS.zygarde.after)
function powerConstruct(b, f, fm) { return fm.done ? -1 : fm.labels.indexOf('Complete'); }
// Zygarde Cube, a bot's: the fast 10% to catch up with a far foe, the sturdy 50% near it or against a hit coming
function cubePick(b, f, fm) {
  const h = foeHit(b, f);
  return !h ? -1 : fm.labels.indexOf(!h.now && Math.hypot(h.o.x - f.x, h.o.y - f.y) > 260 ? '10%' : '50%');
}
// Resolute Form: below half its HP Keldeo finds its resolve, as in the movie
function resolute(b, f, fm) { return fm.done || f.hp / f.maxHp >= .5 ? -1 : fm.labels.indexOf('Resolute'); }
// Forecast: the form of the weather out
function forecast(b, f, fm) { return fm.labels.indexOf({ sun: 'Sunny', rain: 'Rainy', hail: 'Snowy' }[weatherOf(b)] || 'Normal'); }
// Zen Mode: below half its HP Zen, above it Standard
function zenMode(b, f, fm) { return f.hp / f.maxHp < .5 ? 1 : 0; }
// Zero to Hero: Hero once it is back out of its ball
function zeroToHero(b, f, fm) { return fm.away ? fm.labels.indexOf('Hero') : -1; }
// Ice Face: Noice once its ice took a hit (broke: b.hit, set up with the battle); in hail a new one freezes
function iceFace(b, f, fm) {
  if (fm.at === 0) return fm.broke ? 1 : -1;
  if (weatherOf(b) !== 'hail') return -1;
  fm.broke = false;
  return 0;
}
// a bot's: a look every 1 s at level 1 … 0.2 s at 5, and it uses it whenever that would change its form (a once-a-battle one once the
// fight is under way: 4 s in at level 5 … 8 s at 1)
function botSig(b, f, fm) {
  fm.next = b.tick + 12 * (6 - fm.level);
  if ((fm.sig.once || fm.sig.final != null) && b.frame < b.fightStart + 60 * (9 - fm.level)) return;
  const to = (fm.sig.botPick || fm.sig.pick)(b, f, fm);
  if (to >= 0 && to !== fm.at) fm.want = to;
}
// each form's matchup on the foe o (engine patch 03)
function formScores(b, fm, o) { return fm.specs.map(spec => game.E.formScore(b, spec, o)); }
// A bot's pick: the best matchup on the foe out, with a little luck; it changes when one form is clearly better. A look every 7 s at
// level 1 … 3 s at 5
function botForm(b, f, fm) {
  fm.next = b.tick + 60 * (8 - fm.level);
  const o = foeOf(b, f);
  if (!o || f.hidden) return;
  const sc = formScores(b, fm, o).map(v => v * (.9 + .2 * Math.random()));
  const best = sc.indexOf(Math.max(...sc));
  if (best !== fm.at && sc[best] > sc[fm.at] * 1.2) fm.want = best;
}
// Transform (Ditto): it takes the other's spec - its look, types, stats, ability and moves - but keeps its own HP and name
function asSelf(f, fm, change) {
  const hp = f.hp, maxHp = f.maxHp, hpStat = f.st.hp, name = fm.selfName ||= f.name;
  change();
  Object.assign(f, { hp, maxHp, hpShown: hp, hpChip: hp, name }); f.st.hp = hpStat;
}
// The form itself taken, nothing shown (a scene's own effects round it: form-scenes.js, distortion-world.js)
function takeForm(b, f, fm, to) {
  const used = f.lastUsed, mega = f.mega;
  const swapSpec = () => { f.megaEvolve(fm.specs[to]); f.lastUsed = used; f.mega = mega; };
  if (fm.sig?.copy) asSelf(f, fm, swapSpec); else swapSpec();
  fm.at = to; fm.last = b.tick; fm.want = null;
}
function changeForm(b, f, fm, to) {
  const was = f.types;
  takeForm(b, f, fm, to);
  if (!fm.sig?.quick) b.flash?.([215, 195, 255], .45, 8);
  const ring = fm.sig ? [1, 3, 5].map(i => parseInt(TC[f.types.find(t => !was.includes(t)) || f.types[0]].slice(i, i + 2), 16)) : [170, 120, 255];   // (a mechanic's: the colour of the type it gained)
  const shows = !game.in3d && fm.sig?.shows;
  if (shows) shows(b, f, fm.labels[to]);
  else b.fx?.add({ x: f.x, y: f.y, life: 24, size: 6, size1: 60, stops: [[0, [255, 255, 255], .9], [1, ring, 0]], shape: 'ring', width: 3 });
  if (fm.sig && !shows) for (let i = 0; i < 14; i++) {   // (a mechanic's: shards of its new colour burst out)
    const a = i / 14 * Math.PI * 2, v = 2.2 + (i % 3) * .7;
    b.fx?.add({ x: f.x, y: f.y - (f.bodyH || 30) * .55, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6, drag: .06, life: 22, size: 6, size1: 1.5, stops: [[0, [255, 255, 255], 1], [.3, ring, 1], [1, ring, 0]], shape: 'shard', add: false });
  }
  b.text?.(f.x, f.y - (f.bodyH || 30) - 12, fm.sig?.copy ? `${f.name} TRANSFORMED INTO ${fm.specs[to].name}!` : fm.sig?.quick ? `${fm.labels[to].toUpperCase()}!` : `${f.name}!`, { kind: 'status', color: '#d8c8ff', life: 70 });
  if (!shows) b.sfx?.('mega_xy_chime', .5, f.x, 1.3);
}

// Summoning rings (hyperspace-hole.js): any form of Hoopa, a skin too
const isHoopa = k => /^hoopa/.test(k);
// the Hoopa out at your place: { f, rg }
const ringHere = g => { const f = g.b.fighters[seatOf(g)], rg = f && g.rings.get(f); return rg && !f.fainted ? { f, rg } : null; };
// Each tick: what a press would do now (ringPlan), and a use asked for (your press, or a bot's: at once to turn an attack back, save an
// ally or banish; a summon once the rings are ready, at once at level 5 … 4 s later at 1) starts once Hoopa can act and the rings
// have rested. A summon's legendary: at random, not one out, not the last one called
function ringTick(g) {
  const { b } = g;
  for (const [f, rg] of g.rings) {
    if (rg.use?.done) { rg.readyAt = b.tick + RING_REST_TICKS[rg.use.kind]; rg.use = null; }
    if (f.fainted || !b.fighters.includes(f)) { rg.want = false; rg.plan = null; rg.outSince = null; continue; }
    if (b.frame < b.fightStart) continue;
    rg.outSince ??= b.tick;
    const out = new Set(b.fighters.map(x => x?.spec?.dex)), pool = g.summons.filter(s => !out.has(s.spec.dex) && s.k !== rg.lastKey);
    rg.plan = rg.use ? null : ringPlan(b, f, rg, foeOf(b, f), pool.length > 0);
    if (onItsOwn(g, f, rg.bot)) rg.want = !!rg.plan && b.tick >= rg.readyAt + (rg.plan.use === 'summon' ? 60 * (5 - rg.level) : 0);
    if (!rg.want || !rg.plan || f.hidden || f.action || f.megaing || b.cinematic || b.tick < rg.readyAt) continue;
    const summon = rg.plan.use === 'summon' && pick(pool, 1)[0];
    if (summon) rg.lastKey = summon.k;
    if (rg.plan.use === 'banish') rg.banishAt = b.tick + BANISH_REST_TICKS;
    rg.want = false;
    rg.use = startRingUse(b, f, rg.plan, { spec: summon?.spec, typeColor: t => TC[t] || '#ffffff' });
  }
}

// bench buttons, as the site builds them
function buildBench(g) {
  const t = g.teams[0];
  $('bench').style.setProperty('--bench-cols', String(t.mons.length));
  $('bench').replaceChildren(...t.mons.map((k, i) => {
    const b = el('button', 'mon'), hp = el('div', 'hp'), st = el('em', 'bst');
    hp.append(el('i')); st.hidden = true;
    b.append(portrait(k), el('span', '', INFO[k].name), hp, st);
    if (g.b.pbUsesEnergy) { const energy = el('div', 'hp energy'); energy.append(el('i')); hp.after(energy); }   // (the bench fills up twice as fast)
    if (t.items?.[i]) { const img = new Image(); img.src = itemIconURL(t.items[i]); img.className = 'helditem'; img.title = H.HELD[t.items[i]].name; b.append(img); }
    const base = INFO[k].skinOf || k, gm = [...t.gimmicks || [], ...t.pmdStones || []].find(m => m.mon === i), s = gm && stonesOf(base)[0];
    if (s) { const img = new Image(); img.src = stonePicture(base, s); img.className = 'helditem'; img.title = `Trong trận hoá ${stoneForms(base)}`; b.append(img); }
    b.setAttribute('aria-label', b.title = `Đổi sang ${INFO[k].name}`);
    onPress(b, () => { g.wantSwitch = g.wantSwitch === i ? null : i; });
    return b;
  }));
  $('megaBtn').hidden = !t.gimmicks?.length;
  $('moves').dataset.key = '';
  $('moves').classList.toggle('dbl', g.multi);
}
// Your Pokémon fainted and you have more left (the engine's side.choosing): a card for each of your team over the battle, which waits
// for your pick, as a game's "choose your Pokémon" screen; the one picked goes out as from the bench. Fainted ones are greyed out,
// your Doubles partner still fighting too
function openPick(g, mons, ally) {
  const keys = g.teams[0].mons, shiny = g.teams[0].shiny || [];
  const cols = matchMedia('(orientation: portrait)').matches ? Math.min(3, mons.length) : mons.length;
  openCards(g, 'Chọn Pokémon', cols, mons.map((mon, i) => {
    const k = keys[i], p = INFO[k], card = el('button', 'pcard'), types = el('div', 'types'), bar = el('div', 'php'), fill = el('i'), nums = el('div', 'pnums');
    const hp = Math.max(0, mon.hp / mon.maxHp), fighting = mon === ally && !mon.hidden && !mon.fainted;
    p.types.forEach(t => types.append(typeChip(t)));
    fill.style.width = `${hp * 100}%`; fill.style.background = hp < .25 ? 'var(--bad)' : hp < .5 ? 'var(--accent)' : 'var(--good)'; bar.append(fill);
    nums.append(mon.fainted || fighting ? el('span', 'pstate', mon.fainted ? 'Đã gục' : 'Đang đấu') : el('span', '', `HP ${Math.ceil(mon.hp)} / ${mon.maxHp}`));   // (the pixel font has no Vietnamese letters)
    if (!mon.fainted && mon.status) types.append(el('em', 'bst st-' + (mon.toxic ? 'tox' : mon.status), (mon.toxic ? 'tox' : mon.status).toUpperCase()));
    card.append(el('b', '', p.name), types, cardArt(k, !!shiny[i]), bar, nums);
    if (g.b.pbUsesEnergy) {
      const energy = el('div', 'php energy'); energy.append(el('i'));
      card.append(energy, el('div', 'pnums', `ENERGY ${Math.floor(paintEnergy(g, energy, mon))}`));
    }
    card.style.cssText = `--tc:${TC[p.types[0]]};--d:${0.05 + i * 0.06}s`;
    card.classList.toggle('gone', mon.fainted); card.disabled = mon.fainted || fighting;
    card.setAttribute('aria-label', `${p.name}, ${nums.textContent}`);
    card.onclick = () => { g.wantSwitch = i; closePick(g); };
    return card;
  }));
}
/** Cards over the battle, which waits until closePick. @returns {HTMLElement} the dialog */
function openCards(g, title, cols, cards) {
  const box = el('div'), row = el('div', 'pcards');
  box.id = 'pick'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title);
  box.style.cssText = `--cols:${cols};--rows:${Math.ceil(cards.length / cols)}`;
  row.append(...cards); box.append(el('h2', '', title), row);
  // (a touch that began on a battle button makes its click once it is lifted, on what lies there by then: these cards. Not a pick, nor a press beside them)
  let isPressed = false;
  box.addEventListener('pointerdown', () => { isPressed = true; });
  box.addEventListener('click', e => { if (e.detail && !isPressed) e.stopImmediatePropagation(); }, true);
  $('pick')?.remove(); document.body.append(box); g.pick = box;
  row.querySelector('.pcard:not(:disabled)')?.focus();
  return box;
}
/** The forms one of yours can turn into now, a card each; a press beside them, ✕ or Esc: none of them. @param {Turn} turn  see turnHere */
function openForms(g, { forms, isShiny }) {
  const now = g.b.fighters[seatOf(g)].spec;
  // as many side by side as makes the cards the largest (#pick's own sum, main.css)
  const widthOf = cols => { const rows = Math.ceil(forms.length / cols); return Math.min(160, (innerWidth * .94 - (cols - 1) * 10) / cols, (innerHeight * .94 - 70 - (rows - 1) * 10) / (rows * 1.42)); };
  const cols = forms.reduce((best, _, i) => (widthOf(i + 1) >= widthOf(best) ? i + 1 : best), 1);
  const box = openCards(g, 'Chọn dạng', cols, forms.map(({ label, spec, isBest, take }, i) => {
    const card = el('button', 'pcard'), types = el('div', 'types');
    if (label.toLowerCase() !== spec.types.join()) types.append(...spec.types.map(typeChip));   // (not Arceus's, named after their type)
    card.append(el('b', '', label), types, formArt(g.b.assets, spec, isShiny), formStats(spec, now));
    if (isBest) card.append(el('div', 'pstate', 'Gợi ý'));
    card.style.cssText = `--tc:${TC[spec.types[0]]};--d:${i * .03}s`; card.classList.toggle('best', !!isBest);
    card.onclick = () => { closePick(g); take(); };
    return card;
  }));
  const close = el('button', 'pclose', '✕'), leave = () => { closePick(g); $('megaBtn').focus(); };
  close.setAttribute('aria-label', 'Đóng'); box.classList.add('forms'); box.append(close);
  box.onclick = e => { if (!e.target.closest('.pcard')) leave(); };
  box.onkeydown = e => { if (e.key === 'Escape') leave(); };
  box.querySelector('.best')?.focus();
}
/** The energy a Pokémon has, on its bar: a full one shines, as in the battle's header. @returns {number} 0 to 100 */
function paintEnergy({ E, b }, bar, mon) {
  const energy = mon.fainted ? 0 : E.pbEnergyOf(b, mon);
  bar.firstChild.style.width = `${energy}%`; bar.classList.toggle('full', energy >= 100);
  return energy;
}
const closePick = g => { g.pick?.remove(); g.pick = null; };
const seatOf = g => (g.multi ? g.spot * 2 : 0);   // (your seat: slot * 2 + side, side 0)
// Doubles: you command the Pokémon on the left; its partner on the right, from the same team, fights on its own as a bot's does: moves,
// switches, Mega Evolution, forms. Once you have nobody left to send out on the left, the partner is yours to command
const PARTNER_SEAT = 2;
const onItsOwn = (g, f, bot) => bot || g.partner && f === g.b.fighters[PARTNER_SEAT];
function takeOverPartner(g) {
  if (!g.partner || !g.b.teams.find(t => t.fi === 0)?.out) return;
  g.partner = false; g.spot = 1; g.wantSwitch = null;
  g.b.rk.seats[PARTNER_SEAT].bot = false;
  if (g.manual) send({ kind: 'manual', on: true });
}

/** The card of a move held down. @param {object} m  as moveStatus gives it */
function moveDetails(m) {
  const found = ks => { for (const k of ks) { const f = INFO[k].pool.find(x => x.name === m.name); if (f) return f; } };
  return showMoveCard($('battle'), found(game.teams[0].mons) || found(ALL), m, game.E.isShot);   // (its own reach and cooldown first)
}
// A move dragged from its button: the way it points on the floor, an angle (the 3D camera turns it, as it does the stick's), and that way shown there
const aimOf = ({ dx, dy }) => { const { x, y } = game.render?.steerDir?.(dx, dy) || { x: dx, y: dy }; return Math.atan2(y, x); };
const showAim = m => game.E.canAim(m) ? drag => game?.E.showAim(game.b, game.b.fighters[seatOf(game)], m.name, drag && aimOf(drag)) : undefined;
// Aim, as the site's (app.js Kr): auto (the nearest foe) → each foe still up in turn → auto
const AIM_COL = ['#ff5a5a', '#4aa0ff', '#4cd97b', '#ffd84a', '#ff9fe0', '#b78bff'];
function cycleAim(g, s) {
  const st = g.E.moveStatusDbl(g.b, 0, s), a = g.aim[s];
  if (!st.moves.length) return;
  g.aim[s] = st.foes.findIndex((f, i) => f && i > (a ?? -1));   // (foes: by the number to aim at, null for one that is down)
  if (g.aim[s] < 0) g.aim[s] = null;
}
// the site's bar for places (app.js Jo), for the one you command: its name, its aim, its four moves
function drawMovesMulti(g) {
  const { E, b } = g, s = g.spot, ms = E.moveStatusDbl(b, 0, s), st = ms.moves, box = $('moves'), key = s + ':' + st.map(m => m.name).join('|');
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    const row = el('div', 'spotrow'), head = el('div', 'spothead'), aim = el('button', 'aim small'), grid = el('div', 'moves');
    onPress(aim, () => cycleAim(g, s)); aim.title = 'Chọn đối thủ để nhắm chiêu'; head.append(el('span', 'spotname'), aim);
    grid.append(...(st.length ? st : [null, null, null, null]).map(m => {
      if (!m) { const x = el('button', 'move placeholder', '—'); x.disabled = true; return x; }
      const btn = moveButton(m);
      const now = () => E.moveStatusDbl(b, 0, s).moves.find(x => x.name === m.name) || m;
      onTapOrHold(btn, drag => send({ kind: 'move', name: m.name, slot: s, ...drag ? { aim: aimOf(drag) } : now().called ? { cancel: true } : g.aim[s] != null ? { target: g.aim[s] } : {} }), () => moveDetails(now()), showAim(m));
      return btn;
    }));
    row.append(head, grid); box.replaceChildren(row);
  }
  const row = box.children[0], f = b.fighters[seatOf(g)], up = f && !f.hidden && !f.fainted;
  row.querySelector('.spotname').textContent = up ? f.name : '—';
  if (g.fmt === 'ffa' && g.aim[s] != null && !ms.foes[g.aim[s]]) g.aim[s] = null;   // (that foe is out)
  const aim = row.querySelector('.aim'), a = g.aim[s], foe = a != null ? ms.foes[a] : ms.foes[ms.target] || ms.foes.find(Boolean);
  const text = st.length ? (a == null ? `auto${foe ? ` (${foe.name})` : ''}` : foe ? foe.name : 'con kia') : 'auto';
  if (aim.dataset.t !== text) { aim.dataset.t = text; aim.replaceChildren(el('span', 'aimlbl', 'Aim: '), text); }
  aim.classList.toggle('set', a != null); aim.disabled = !st.length;
  const seatHit = foe ? foe.fi ?? foe.slot * 2 + 1 : null;
  aim.style.boxShadow = seatHit != null ? `inset 4px 0 0 ${AIM_COL[seatHit]}` : '';
  st.forEach((m, i) => paintMove(row.querySelector('.moves').children[i], m));
}
/**
 * What a round button that changes the form of the one of yours that is out does now.
 * @typedef {object} Turn
 * @property {string} name  with desc, for who holds the button down
 * @property {string} desc
 * @property {string} text  what a press would do, for screen readers
 * @property {string} [art]  its picture (STONE_ART), else the button's own
 * @property {string} [tint]
 * @property {string} [note]  a few letters over it: the seconds left, ✓ once it is used
 * @property {number} [wait]  how much of its rest is left, 0 to 1
 * @property {boolean} isReady  a press does something
 * @property {boolean} [isUsed]
 * @property {boolean} [isWanted]  asked for, done as soon as it can be
 * @property {{ label: string, spec: object, isBest?: boolean, take: () => void }[]} forms  to pick from: one is taken at once, more are shown as cards
 * @property {boolean} [isShiny]
 * @property {() => void} [press]  what a press does in place of that
 */
const turnHere = g => stoneTurn(g) || formTurn(g);
/** Its Mega Stones and its trainer's Dynamax Band: one brought to the battle, any of its own to pick there. @returns {Turn | null} */
function stoneTurn(g) {
  const { b } = g, seat = seatOf(g), side = g.multi ? b.rk.seats[seat] : b.rk.sides[0], item = side?.gimmick;
  if (!item) return null;
  // (in a battle of places: { mon: the fighter, done, want }; else { mon: its place }, with the side's megaDone and wantMega)
  const list = g.multi ? side.list : b.teams[0].mons, at = g.multi ? list.indexOf(item.mon) : item.mon, mon = list[at], k = g.teams[0].mons[at], { name } = INFO[k];
  g.giant ||= list.find(m => m.spec.rkGmax);
  const isBandGone = !!g.giant && g.giant !== mon, holdsItem = !!g.teams[0].items?.[at];   // (a trainer Gigantamaxes one Pokémon a battle; no Mega Stone beside another item)
  const isUsed = (g.multi ? item.done : side.megaDone) && !(isBandGone && item.form === 'gmax');
  const keys = { '': item.pbPlain.mega, alt: item.pbPlain.megaAlt, gmax: item.pbPlain.gmaxForm };
  const forms = isUsed || mon.fainted ? [] : stones(k).filter(s => keys[s.form] && (WORN.has(s.form) ? !isBandGone : !holdsItem)).map(s => ({
    label: s.into, act: s.act, art: s.art, spec: b.speciesTable[keys[s.form]],
    take: () => { if (s.form !== (item.form || '')) g.E.chooseForm(item, mon, s.form); send({ kind: 'mega' }); },
  }));
  const { act, art } = forms.length === 1 ? forms[0] : stoneOf(k, item.form || '') || { act: 'Mega Evolve', art: 'mega' };
  const text = isUsed ? `${act === 'Mega Evolve' ? 'Mega Evolved' : act} ✓` : mon.fainted ? `${act}: ${name} fainted` : !forms.length ? 'Dynamax Band đã dùng' : forms.length > 1 ? `Chọn dạng cho ${name}` : `${act} ${name}`;
  const desc = [isUsed && 'Đã dùng trong trận này.', forms.length && `Hoá ${forms.map(f => f.label).join(' hoặc ')}. Một lần mỗi trận.`, isBandGone && keys.gmax && 'Mỗi trainer chỉ Gigantamax một con mỗi trận.'].filter(Boolean).join(' ');
  return { name: act, desc, text, art, forms, isUsed, note: isUsed ? '✓' : '', isReady: forms.length > 0 && !b.done, isWanted: g.multi ? item.want : side.wantMega, isShiny: !!g.teams[0].shiny?.[at] };
}
/** Its own mechanic (SIGS). @returns {Turn | null} */
function formTurn(g) {
  const here = formHere(g), { b } = g;
  if (!here) return null;
  const { f, fm } = here, { sig, labels } = fm, name = sig?.name || 'Đổi dạng', isWanted = fm.want != null, to = sig ? sig.pick(b, f, fm) : -1;
  const forms = (sig ? sig.forms?.(fm) || [] : anyOther(fm)).map(i => ({ label: sig?.mega ? megaName({ name: labels[0] }, labels[i]) : labels[i], spec: fm.specs[i], isBest: i === to && !sig?.mega, take: () => { fm.want = fm.choice = i; } }));
  // (DNA Splicers: the seconds its fusion has left; Distortion World: the world's)
  const ticksLeft = sig?.lasts && fm.at !== fm.home ? sig.lasts - b.tick + fm.last : sig === SIGS.giratina && g.world.opener() === f ? g.world.timeLeft() : null;
  const left = ticksLeft == null ? '' : `${Math.max(0, Math.ceil(ticksLeft / 60))}s`;
  const rest = sig ? sig.cd || 0 : FORM_CD, resting = sig?.auto || left ? 0 : Math.max(0, rest - b.tick + fm.last);
  const next = fm.choice ?? (forms.length > 1 ? fm.at : to), stays = next < 0 || next === fm.at;
  return {
    name, desc: sig?.desc || 'Đổi qua lại giữa các dạng của nó.', forms, art: sig?.mega ? 'mega' : '', tint: sig?.cols?.[0], isUsed: !!fm.done, isWanted, wait: rest && resting / rest, isShiny: !!g.teams[0].shiny?.[fightersOf(g, 0).indexOf(f)],
    text: fm.done && !left ? `${name} ✓` : sig?.auto ? `${name} · ${sig.when}` : stays && sig?.act ? name : `${name}${stays ? ':' : ' ▸'} ${labels[stays ? fm.at : next]}${left && ` · ${left}`}`,
    note: left || (fm.done ? '✓' : sig?.auto ? 'AUTO' : resting ? `${Math.ceil(resting / 60)}s` : ''),
    isReady: !b.done && !fm.done && !sig?.auto && (isWanted || forms.length > 0 || (to >= 0 && to !== fm.at)),
    // (pressed again while it waits: not after all; a mechanic with no forms to pick from picks as it is used)
    press: isWanted ? () => { fm.want = fm.choice = null; } : forms.length ? undefined : () => { fm.want = 0; },
  };
}
/** Hoopa's rings, a button of their own next to Prison Bottle's. @returns {Turn | null} */
function ringTurn(g) {
  const here = ringHere(g), { b } = g;
  if (!here) return null;
  const { rg } = here, { name, desc } = SUMMONING_RINGS, resting = rg.use ? 0 : Math.max(0, rg.readyAt - b.tick);
  return { name, desc, forms: [], isWanted: rg.want, isReady: !b.done && !rg.use, wait: Math.min(1, resting / RING_REST_TICKS), note: resting ? `${Math.ceil(resting / 60)}s` : '',
    text: rg.use ? `${name} · ${rg.use.label}` : rg.plan ? `${name} ▸ ${RING_USES[rg.plan.use]}` : name, press: () => { rg.want = !rg.want; } };
}
/** @param {HTMLButtonElement} btn  @param {Turn | null} turn  null: the one out has none */
function paintTurn(btn, turn) {
  btn.hidden = !turn;
  if (!turn) return;
  const { art = '' } = turn;
  btn.textContent = turn.text; btn.title = `${turn.name}: ${turn.desc}`; btn.dataset.note = turn.note || '';
  if ((btn.dataset.art || '') !== art) { btn.dataset.art = art; btn.style.setProperty('--icon', art && `url("${stoneURL(art)}")`); }
  btn.style.setProperty('--tint', turn.tint || ''); btn.style.setProperty('--cd', `${(turn.wait || 0) * 100}%`);
  btn.setAttribute('aria-disabled', String(!turn.isReady));   // (not disabled: held down it tells what it is)
  btn.toggleAttribute('data-cards', turn.forms.length > 1);
  btn.classList.toggle('done', !!turn.isUsed); btn.classList.toggle('want', !turn.isUsed && !!turn.isWanted);
}
/** What such a button does pressed, and held down, as a move's. */
function onTurn(btn, turnOf) {
  onTapOrHold(btn, () => {
    const turn = game && turnOf(game);
    if (!turn?.isReady) return;
    if (turn.press) turn.press(); else if (turn.forms.length > 1) openForms(game, turn); else turn.forms[0].take();
  }, () => {
    const card = el('div', 'movecard'), turn = turnOf(game);
    card.setAttribute('role', 'tooltip'); card.style.setProperty('--tc', turn?.tint || '#ff8ad0');
    if (turn) card.append(el('span', 'nm', turn.name), el('span', 'desc', turn.desc));
    $('battle').append(card);
    return card;
  });
}
function drawControls(g) {
  const { E, b } = g;
  const seat = seatOf(g), side = g.multi ? b.rk.seats[seat] : b.rk.sides[0], out = b.fighters[seat];
  const t = { mons: g.multi ? side.list : b.teams[0].mons }, ally = g.partner && b.fighters[PARTNER_SEAT];
  // the controls come on for the count, once both sides have sent out; the page's own things stand under the header the engine drew
  $('controls').classList.toggle('waiting', b.phase === 'intro' && b.pbSendOutShow && !['out', 'count'].includes(b.pbSendOut?.stage));
  b.pbHeadEnds?.forEach((end, i) => $('battle').style.setProperty(`--head${i}`, `calc(${Math.round(end)} * var(--px))`));
  if (g.multi) drawMovesMulti(g);
  const st = g.st = g.multi ? [] : E.moveStatus(b, 0) || [];
  const key = st.map(m => m.name).join('|') || 'none';
  if (!g.multi && $('moves').dataset.key !== key) {
    $('moves').dataset.key = key;
    // pressing a move that is already called cancels it, as on the site
    $('moves').replaceChildren(...st.length ? st.map(m => {
      const btn = moveButton(m), now = () => game?.st?.find(x => x.name === m.name) || m;
      onTapOrHold(btn, drag => send({ kind: 'move', name: m.name, ...drag ? { aim: aimOf(drag) } : now().called ? { cancel: true } : {} }), () => moveDetails(now()), showAim(m));
      return btn;
    })
      : Array.from({ length: 4 }, () => { const x = el('button', 'move placeholder', '—'); x.disabled = true; return x; }));
  }
  st.forEach((m, i) => paintMove($('moves').children[i], m));
  // Same rule as the site: no switching mid-action or before the switch cooldown, so hold the request until then
  if (g.wantSwitch != null && (g.multi ? !out || out.hidden || out.fainted || side.choosing || (!out.action && (E.switchReady(b, 0, g.spot) ?? 1) >= 1)
    : out && !out.action && (E.switchReady(b, 0) ?? 1) >= 1)) { send({ kind: 'switch', to: g.wantSwitch }); g.wantSwitch = null; }
  $('bench').classList.toggle('choosing', !!side?.choosing);
  const choosing = !!side?.choosing && !b.done;
  if (choosing && !g.wasChoosing) openPick(g, t.mons, ally);   // (once a faint: the cards close as you pick)
  g.wasChoosing = choosing;
  [...$('bench').children].forEach((btn, i) => {
    const mon = t.mons[i], isOut = (mon === out || mon === ally) && !mon.hidden && !mon.fainted, hp = Math.max(0, mon.hp / mon.maxHp), s = mon.fainted || !mon.status ? '' : mon.toxic ? 'tox' : mon.status;
    btn.classList.toggle('out', isOut); btn.classList.toggle('want', g.wantSwitch === i);
    btn.disabled = mon.fainted || isOut || b.done;
    const bar = btn.querySelector('.hp i'), color = hp < .25 ? 'var(--bad)' : hp < .5 ? 'var(--accent)' : 'var(--good)';
    bar.style.width = `${hp * 100}%`; bar.style.background = color;
    btn.style.setProperty('--hp', `${hp * 100}%`); btn.style.setProperty('--hc', color);   // (battle.css: the ring round its face)
    if (b.pbUsesEnergy) paintEnergy(g, btn.querySelector('.energy'), mon);
    const bst = btn.querySelector('.bst');
    if (bst.dataset.st !== s) { bst.dataset.st = s; bst.textContent = s.toUpperCase(); bst.className = 'bst' + (s ? ' st-' + s : ''); bst.hidden = !s; }
    btn.querySelector('.helditem')?.classList.toggle('gone', !!mon.rkItemGone);
  });
  paintTurn($('megaBtn'), turnHere(g));
  showTag($('wxTag'), g.weather.status(), 'Thời tiết');   // (the weather out and the time it has left; its effects on hover)
  showTag($('timeTag'), g.dayNight.status(), 'Thời gian');   // (day or night, when a legend brought one)
  showTag($('fieldTag'), g.field?.status() || null, 'Sàn đấu');   // (the field the map wheel stopped on)
  paintTurn($('ringBtn'), ringTurn(g));
  const guard = Math.min(E.guardReadyIn?.(b, 0, g.spot) ?? 0, 180), dodge = g.manual ? E.dodgeReadyIn(b, 0, g.spot) : 0;
  $('guardBtn').classList.toggle('cooling', guard > 0); $('guardBtn').style.setProperty('--cd', `${guard / 180 * 100}%`);
  for (const id of ['guardBtn', 'dodgeBtn']) $(id).dataset.energy = b.pbUsesEnergy ? `⚡${E.PB_ENERGY.reflex.costs}` : '';
  $('dodgeBtn').hidden = !g.manual; $('dodgeBtn').classList.toggle('cooling', dodge > 0); $('dodgeBtn').style.setProperty('--cd', `${Math.min(1, dodge / 90) * 100}%`);
}

// an icon under the battle clock (weather, day / night); its name, seconds left and effects on hover; hidden when there is nothing
function showTag(tag, st, what) {
  tag.hidden = !st;
  if (!st) return;
  const name = `${st.label}${st.seconds != null ? ` · còn ${st.seconds} giây` : ''}`;
  if (tag.dataset.name !== name) { tag.dataset.name = name; tag.textContent = st.icon; tag.title = `${name}. ${st.help}`; tag.setAttribute('aria-label', `${what}: ${name}. ${st.help}`); tag.style.setProperty('--wx', st.color); }
}
/** A trainer's Pokémon in the battle, in the order of its team. */
const fightersOf = ({ b, multi }, ti) => (multi ? b.rk.players?.[ti]?.list : b.teams[ti]?.mons) || [];
// After a battle: what each Pokémon did, by the engine's own count (b.monStats, by fighter name: a Mega or G-Max form fights under
// a longer name, counted with its base), and the MVP: the most damage dealt, then the most knock-outs
function battleStats(g) {
  const S = g.b.monStats || {}, rows = [];
  g.teams.forEach((t, ti) => t.mons.forEach(k => rows.push({ k, ti, base: INFO[k].name.toUpperCase(), dealt: 0, taken: 0, kos: 0, faints: 0 })));
  for (const [name, v] of Object.entries(S)) {
    const r = rows.find(r => r.base === name) || rows.filter(r => name.includes(r.base)).sort((a, b) => b.base.length - a.base.length)[0];
    if (r) for (const f of ['dealt', 'taken', 'kos', 'faints']) r[f] += v[f] || 0;
  }
  return rows;
}
/** Where battles have ENERGY: how often these trainers' Pokémon did each of its feats (counted by engine patch 74-energy). */
function featsLine(g, trainers) {
  const line = el('div', 'feats'), mons = trainers.flatMap(ti => fightersOf(g, ti));
  for (const [feat, name] of [['guard', '🛡 Perfect Guard'], ['dodge', '💨 Perfect Dodge'], ['full', '⚡ Full Power']]) {
    const chip = el('span', '', `${name} `);
    chip.append(el('b', '', String(mons.reduce((sum, f) => sum + (f.pbFeats?.[feat] || 0), 0)))); line.append(chip);
  }
  return line;
}
const countUp = (node, to, fmt) => { const t0 = performance.now(), step = () => { const k = Math.min(1, (performance.now() - t0) / 1000); node.textContent = fmt(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
// an award card: MVP (the best of the winners), SVP (the best of the losers), or TOP (your best, when neither is yours)
function awardCard(g, x, title) {
  const p = INFO[x.k], card = el('div', 'mvp' + (title === 'MVP' ? '' : ' svp')), pills = el('div', 'pills'), num = v => Math.round(v).toLocaleString('vi-VN');
  card.style.setProperty('--tc', TC[p.types[0]]);
  pills.append(el('span', '', `${num(x.dealt)} sát thương`), el('span', '', `${x.kos} hạ gục`));
  const t = g.teams[x.ti];
  card.append(el('div', 'tag', `★ ${title} ★`), cardArt(x.k, !!t.shiny?.[t.mons.indexOf(x.k)]), el('div', 'nm', p.name), el('div', 'who', t.name), pills);
  return card;
}
function showResult(won) {
  const r = $('result'), g = game, num = v => Math.round(v).toLocaleString('vi-VN');
  r.innerHTML = `<span class="sr" role="status">${won ? 'Bạn thắng!' : 'Bạn thua.'}</span>`; r.hidden = false;   // (the engine drew its own banner first)
  const rows = battleStats(g), top = Math.max(1, ...rows.map(x => x.dealt)), ffa = !!g.teams[0].ffa, idx = g.teams.map((t, i) => i);
  const mine = idx.filter(i => (ffa ? i === 0 : onMySide(g.teams, g.teams[i])));
  // the winners: the side (Free-for-all: the trainer) the engine names; before that (out early in Free-for-all), the others
  const ws = g.b.done ? g.E.winnerSide(g.b) : null;
  const winners = ws != null && ws >= 0 ? idx.filter(i => (ffa ? i === ws : (mine.includes(i) ? 0 : 1) === ws)) : won ? mine : idx.filter(i => !mine.includes(i));
  const best = list => list.filter(x => x.dealt > 0).sort((a, b) => b.dealt - a.dealt || b.kos - a.kos)[0] || null;
  const mvp = best(rows.filter(x => winners.includes(x.ti))), svp = best(rows.filter(x => !winners.includes(x.ti))), myBest = best(rows.filter(x => mine.includes(x.ti)));
  const titleOf = x => (x === mvp ? 'MVP' : x === svp ? 'SVP' : 'TOP');
  const groups = [{ label: 'ĐỘI 1', ts: mine }, { label: 'ĐỘI 2', ts: idx.filter(i => !mine.includes(i)) }];
  // a face of the board: award cards, then a table per side; its bars fill and its numbers count up the first time it shows
  const face = (cls, sets, awards) => {
    const f = el('div', 'sface ' + cls + (awards.length ? '' : ' one')), aw = el('div', 'awards'), tables = el('div', 'sgroups'), plays = [];
    let d = 0, played = false;
    if (awards.length) { awards.forEach(x => aw.append(awardCard(g, x, titleOf(x)))); f.append(aw); }
    for (const set of sets) {
      const grp = el('div', 'sgroup' + (set.ts.some(i => mine.includes(i)) ? '' : ' foe')), h = el('h3');
      h.append(el('b', '', set.label), el('span', '', 'Gây ra'), el('span', '', 'Hạ gục'), el('span', '', 'Nhận')); grp.append(h);
      if (g.b.pbUsesEnergy) grp.append(featsLine(g, set.ts));
      for (const x of rows.filter(x => set.ts.includes(x.ti)).sort((a, b) => b.dealt - a.dealt)) {
        const row = el('div', 'srow' + (x === mvp ? ' is-mvp' : x === svp ? ' is-svp' : '') + (x.faints ? ' down' : '')), who = el('div', 'who'), bar = el('div', 'sbar'), fill = el('i'), dealt = el('span', 'v', '0');
        row.style.setProperty('--d', `${0.3 + d++ * 0.06}s`); bar.append(fill); who.append(el('span', 'nm', INFO[x.k].name), bar);
        row.append(portrait(x.k), who, dealt, el('span', 'v', String(x.kos)), el('span', 'v dim', num(x.taken))); grp.append(row);
        plays.push(() => { fill.style.width = `${(100 * x.dealt) / top}%`; countUp(dealt, x.dealt, num); });
      }
      tables.append(grp);
    }
    f.append(tables);
    return { f, play: () => { if (!played) { played = true; requestAnimationFrame(() => requestAnimationFrame(() => plays.forEach(p => p()))); } } };
  };
  // two trainers: your side, then both. More (Tag team, Free-for-all): a face a trainer, yours first, turned over one after another
  // and back to yours; the board has two sides, so the one facing away takes the next trainer before it turns
  const many = g.teams.length > 2;
  const faces = many ? idx.map(i => face(i ? 'back' : 'front', [{ label: g.teams[i].name, ts: [i] }], [best(rows.filter(x => x.ti === i))].filter(Boolean)))
    : [face('front', groups.filter(s => s.ts.some(i => mine.includes(i))), myBest ? [myBest] : []), face('back', groups, [mvp, svp].filter(Boolean))];
  const box = el('div'), sb = el('div', 'sbox'), title = el('div', 'stitle'), btns = el('div', 'sbtns'), flipWrap = el('div', 'sflip'), inner = el('div', 'sinner');
  const flip = el('button', 'ghost'), again = el('button', 'primary', 'Chơi lại');
  let at = 0;
  const label = () => { const next = (at + 1) % faces.length; flip.textContent = !next ? 'Lật về đội mình' : many ? `Lật xem ${g.teams[next].name}` : 'Lật xem cả 2 đội'; };
  box.id = 'stats'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Kết quả trận');
  box.style.setProperty('--glow', won ? 'rgba(255,210,58,.75)' : 'rgba(255,90,110,.65)');
  faces.forEach((x, i) => { x.f.inert = i > 0; x.f.hidden = i > 1; });
  if (!many) flip.setAttribute('aria-pressed', 'false');
  flip.onclick = () => {
    const was = faces[at], on = flipWrap.classList.toggle('flipped'), now = faces[at = (at + 1) % faces.length];
    now.f.classList.remove('front', 'back'); now.f.classList.add(on ? 'back' : 'front');
    for (const x of faces) { x.f.hidden = x !== was && x !== now; x.f.inert = x !== now; }
    if (!many) flip.setAttribute('aria-pressed', String(on));
    label(); now.play();
  };
  label();
  again.onclick = () => { box.remove(); showBuilder(); };
  btns.append(flip, again); title.append(el('b', '', won ? 'BẠN THẮNG!' : 'BẠN THUA'), btns);
  inner.append(...faces.map(x => x.f)); flipWrap.append(inner); sb.append(title, flipWrap); box.append(sb); document.body.append(box);
  faces[0].play(); again.focus();
}

$('leaveBtn').onclick = showBuilder;
// the menu of a battle that fills the screen (view, sound, leave); a press anywhere else closes it
const toggleMenu = addMenu($('menuBtn'), document.querySelector('.stagebar'), { onChange: () => game && fitCanvas(game), toast });
onTurn($('megaBtn'), turnHere);
onTurn($('ringBtn'), ringTurn);
onPress($('guardBtn'), () => send({ kind: 'guard' }));
onPress($('dodgeBtn'), () => send({ kind: 'dodge' }));
let muted = false;
$('muteBtn2').onclick = () => { muted = !muted; A.setMuted(muted); $('muteBtn2').textContent = muted ? '🔇' : '🔊'; $('muteBtn2').setAttribute('aria-pressed', String(muted)); };
function setManual(on) {
  if (game) { game.manual = on; game.dir = 0; send({ kind: 'manual', on }); }
  $('manualBtn').setAttribute('aria-pressed', String(on)); $('manualBtn').classList.toggle('on', on); document.body.classList.toggle('manualon', on);
  $('manualBtn').textContent = on ? 'Manual' : 'Auto';
  $('stage').classList.toggle('steering', on);
  restStick();
}
$('manualBtn').onclick = () => game && setManual(!game.manual);

// Steering: 0 = stop, 1–8 = eight directions; the 3D camera turns the screen direction (app.js da/Yr)
function steer(dx, dy) {
  if (!game?.manual) return;
  const s = game.render?.steerDir?.(dx, dy);
  if (s) ({ x: dx, y: dy } = s);
  const dir = Math.hypot(dx, dy) < 14 ? 0 : 1 + (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
  if (dir !== game.dir) { game.dir = dir; send({ kind: 'steer', dir }); }
}
const held = new Set();
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const keySteer = () => { let x = 0, y = 0; for (const k of held) { x += KEYS[k][0]; y += KEYS[k][1]; } steer(x * 99, y * 99); };
addEventListener('keydown', e => {
  if (!game || $('battle').hidden || e.target.matches?.('input, select')) return;
  if (KEYS[e.code]) { held.add(e.code); keySteer(); e.preventDefault(); }
  else if (/^Digit[1-4]$/.test(e.code)) $('moves').querySelectorAll('.move')[+e.code.slice(5) - 1]?.click();
  else if (e.key === 'Shift') send({ kind: 'guard' });
  else if (e.code === 'Space' && game.manual) { send({ kind: 'dodge' }); e.preventDefault(); }
});
addEventListener('keyup', e => { if (held.delete(e.code)) keySteer(); });
const restStick = addStick($('stage'), $('stick'), { isManual: () => !!game?.manual, steer });
