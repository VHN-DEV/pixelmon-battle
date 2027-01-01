// Engine patch 132-called-by-name: what the trainers call their Pokémon, and what the battle's texts call your side.
//
// The engine's names are in capitals, and it made a name to call out of one by keeping the first letter and lowering the rest: "Go, Mr.
// mime!", "Ho-oh, come back!", "Zygarde (mega), come back!". And your team goes by BẠN (you), the name the pages give it, which the texts
// put among their English words: "BẠN'S LAST POKÉMON!".

/** The name the pages give your team (src/offline/js/main.js, royale.js). */
const PB_YOU = 'BẠN';

/** What a trainer calls a fighter: Mr. Mime, Ho-Oh, and Charizard whatever form it is in; its nickname as that was given. */
const pbCalledName = ({ rkNick, name }) =>
  rkNick ||
  pbHeadName({ name })
    .replace(/ \(.+\)$|-[FM]$/, '') // Zapdos (Galar), Zygarde (Mega), Nidoran-F
    .replace(/^(?:Mega|Primal|G-Max|Alolan|G|Ash)[ -](.+?)(?: [XYZ])?$/, '$1'); // Mega Charizard X, G-Zapdos, Ash-Greninja

const pbIsYours = (team) => team.trainer === PB_YOU;

/** "CYNTHIA'S", or "YOUR" for your own team. */
const pbWhose = (team) => (pbIsYours(team) ? 'YOUR' : `${team.trainer}'S`);
