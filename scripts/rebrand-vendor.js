// Renames the site's code in vendor/pixelmon-battle/ from PB Ranked (pbranked.com) to Pixelmon Battle.
// Run it after copying a new version of the site's files in: npm run rebrand. Running it twice changes nothing.
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '..', 'vendor', 'pixelmon-battle');

// Exact edits, applied first. pbranked.com becomes the address the game is served from (location.host / location.origin).
const EDITS = {
  'app.js': [
    ['const ml="https://pbranked.com"', 'const ml=location.origin'],
    ['const Dt="pbranked.com"', 'const Dt=location.host'],
    [`"Welcome to pbranked.com, PB Ranked's new address. Everything came with you."`, `"Welcome to Pixelmon Battle's new address. Everything came with you."`],
    // profile card: the longer name gets a width limit and the link moves right, so they do not overlap
    ['s.fillText("PB RANKED",60,1280)', 's.fillText("PIXELMON BATTLE",60,1280,400)'],
    ['+"/p/"+e.name,330,1278)', '+"/p/"+e.name,480,1278)'],
  ],
  'move.js': [
    ['v=i?.to||"https://pbranked.com"', 'v=i?.to||location.origin'],
    ['You already have a PB Ranked account on pbranked.com${', 'You already have a Pixelmon Battle account at the new address${'],
    ['<p class="movenew">pbranked.com</p>', '<p class="movenew">${new URL(v).host}</p>'],
    ['>Go to pbranked.com</button>', '>Go to the new address</button>'],
    ['"Move to pbranked.com"', '"Move to the new address"'],
    ['"PB Ranked is moving to pbranked.com"', '"Pixelmon Battle is moving to a new address"'],
    ['<h1>Moving you to pbranked.com\\u2026</h1>', '<h1>Moving you to the new address\\u2026</h1>'],
  ],
  'stream.js': [
    ['n("span","st-site","pbranked.com")', 'n("span","st-site",location.host)'],
    ['n("div","st-url","pbranked.com")', 'n("div","st-url",location.host)'],
    ['n("div","bc-small","Play your own at pbranked.com")', 'n("div","bc-small","Play your own at "+location.host)'],
    ['n("div","st-url big","pbranked.com")', 'n("div","st-url big",location.host)'],
  ],
  'style.css': [['/* the move to pbranked.com (web/move.js)', '/* the move to a new address (web/move.js)']],
  // the 3D stadium's banner is a 512 px canvas: a smaller font and a width limit keep the longer name inside it
  'view3d/arenas/stadium.js': [['i.font="900 italic 84px Rubik, sans-serif",i.textAlign="center",i.textBaseline="middle",i.fillText("PB RANKED",256,78)',
    'i.font="900 italic 64px Rubik, sans-serif",i.textAlign="center",i.textBaseline="middle",i.fillText("PIXELMON BATTLE",256,78,470)']],
};
// then the name everywhere else (text, titles, comments)
const NAMES = [[/PB RANKED/g, 'PIXELMON BATTLE'], [/PB Ranked/g, 'Pixelmon Battle'], [/pb ranked/g, 'pixelmon battle']];

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const left = [];
for (const file of walk(DIR).filter(f => /\.(js|mjs|css|html|json|md|txt)$/.test(f))) {
  const rel = path.relative(DIR, file).replace(/\\/g, '/'), before = fs.readFileSync(file, 'utf8');
  let text = before;
  for (const [from, to] of EDITS[rel] || []) {
    if (!text.includes(from) && !text.includes(to)) console.warn(`${rel}: not found, the site's code changed: ${from}`);
    text = text.split(from).join(to);
  }
  for (const [re, to] of NAMES) text = text.replace(re, to);
  if (text !== before) { fs.writeFileSync(file, text); console.log('changed', rel); }
  if (/pbranked|pb ?ranked/i.test(text)) left.push(rel);
}
if (left.length) throw new Error(`still says PB Ranked / pbranked: ${left.join(', ')} (add an edit for it above)`);
