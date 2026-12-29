// Which Pokémon used which move in the anime and its films: written to tools/species/anime-usage.json for set-defaults.js.
// Source: the "Im Anime" part of every move's page of pokewiki.de (CC BY-NC-SA; read through its API, 25 pages a request, one at a
// time), which names each user and its first episode; the German names are turned into English ones and dex numbers by PokeAPI's
// tables. Run again when the anime has moved on: node tools/species/fetch-anime-usage.js (about a minute).
//
// The file: { "<dex number>[-alola|-galar|-hisui|-paldea]": { "<move>": weight } }; a wild or nameless Pokémon counts 1, one of a
// character's 2, one of Ash's 3.
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const OUT = path.join(__dirname, 'anime-usage.json');
const HEADERS = { 'user-agent': 'anime-move-research/1.0' };
const TABLES = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
const GERMAN = '6', ENGLISH = '9';
const PAGES_A_REQUEST = 25, PAUSE_MS = 400;
// "wildes Glurak", "Trainers Glurak", "Koordinators Glurak"...: no character's own
const NAMELESS = /^(wilde|mehrere|Trainer|Koordinator|Züchter|Jäger|Pokémon-|Illusion|von |ein|Schüler|Kämpfer|Team|Officer|Schwester|Besitzer|Klon)/i;
const REGION = /^(Alola|Galar|Hisui|Paldea)-/;

/** Rows [id, name] of a PokeAPI name table in one language. */
async function namesOf(table, language) {
  const response = await fetch(TABLES + table);
  if (!response.ok) throw new Error(`${table}: ${response.status}`);
  const rows = (await response.text()).split('\n').map((line) => /^(\d+),(\d+),(?:"([^"]*)"|([^,\r]*))/.exec(line));
  return rows.filter((row) => row?.[2] === language).map(([, id, , quoted, plain]) => [id, (quoted ?? plain).replace('’', "'")]);   // (King's Shield, as the pools write it)
}

/** The wikitext of pages by title (redirects followed), a title that has no page left out. */
async function pagesOf(titles) {
  const text = new Map(), renamed = new Map();
  let more = {};
  do {
    const query = new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', format: 'json',
      formatversion: '2', redirects: '1', titles: titles.join('|'), ...more });
    const response = await fetch(`https://www.pokewiki.de/api.php?${query}`, { headers: HEADERS });
    if (!response.ok) throw new Error(`pokewiki.de: ${response.status}`);
    const answer = await response.json();
    for (const { from, to } of [...(answer.query.normalized || []), ...(answer.query.redirects || [])]) renamed.set(from, to);
    for (const page of answer.query.pages) if (page.revisions) text.set(page.title, page.revisions[0].slots.main.content);
    more = answer.continue;
    await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
  } while (more);
  return titles.map((title) => {
    while (renamed.has(title)) title = renamed.get(title);
    return text.get(title) || '';
  });
}

/** The users of a move by its page: [Pokémon as the page names it, weight] of each. */
function usersOf(page) {
  const part = /^==\s*Im Anime\s*==\s*$([\s\S]*?)(?=^==[^=])/m.exec(page)?.[1] || '', users = [];
  let pokemon = null;
  for (const [, kind, args] of part.matchAll(/\{\{AnimeAttacke\/(Pokémon|Einsatz)\|((?:[^{}]|\{\{!\}\})*)\}\}/g)) {
    const first = args.replaceAll('{{!}}', '\n').split('|')[0].split('\n').pop().trim();
    if (kind === 'Pokémon') pokemon = first;
    else if (pokemon) users.push([pokemon, first.startsWith('Ashs ') ? 3 : NAMELESS.test(first) ? 1 : 2]);
  }
  return users;
}

async function main() {
  const [german, english, species] = [await namesOf('move_names.csv', GERMAN), new Map(await namesOf('move_names.csv', ENGLISH)),
    new Map((await namesOf('pokemon_species_names.csv', GERMAN)).map(([num, name]) => [name, num]))];
  const usage = {}, unknown = new Set();
  for (let i = 0; i < german.length; i += PAGES_A_REQUEST) {
    const moves = german.slice(i, i + PAGES_A_REQUEST), pages = await pagesOf(moves.map(([, name]) => name));
    moves.forEach(([id], at) => {
      for (const [name, weight] of usersOf(pages[at])) {
        const region = REGION.exec(name)?.[1], num = species.get(name.replace(REGION, '').replace(/^Mega-/, ''));
        if (!num) { unknown.add(name); continue; }
        const moves = usage[region ? `${num}-${region.toLowerCase()}` : num] ??= {}, move = english.get(id);
        moves[move] = (moves[move] || 0) + weight;
      }
    });
  }
  // (one line a Pokémon: a rerun's changes are readable)
  fs.writeFileSync(OUT, `{\n${Object.entries(usage).map(([key, moves]) => `${JSON.stringify(key)}: ${JSON.stringify(moves)}`).join(',\n')}\n}\n`);
  console.log(`${Object.keys(usage).length} Pokémon; names not known: ${[...unknown].join(', ') || 'none'}`);
}

main();
