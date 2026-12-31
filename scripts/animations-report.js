// Writes the "Hoạt ảnh của các loài" section of README.md: which species have all the battle animations the engine uses,
// and which lack some (most of the ones added from pmd-sprites). Run after adding sheets: npm run animations
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const CORE = ['Idle', 'Walk', 'Attack', 'Shoot', 'Charge', 'Swing', 'Double', 'Hop', 'Rotate', 'Hurt', 'Sleep'];
const siteAnims = read('public/assets/sprites/anims.json'), advAnims = read('public/adventure/anims.json');
const models = read('public/models3d/manifest.json').models, species = Object.values(read('public/adventure/species.json'));
const nameOf = Object.fromEntries(read('public/roster.json').map(p => [p.key, p.name]));

// one row per sprite set the game fights with; an animation that is only a copy of another one (copyOf) counts as missing
const rows = [];
const add = (name, dex, group, anims) => {
  const real = new Set(Object.entries(anims?.anims || {}).filter(([, a]) => !a.copyOf).map(([k]) => k));
  rows.push({ name, dex, group, missing: CORE.filter(a => !real.has(a)), model: !!models[dex] });
};
for (const p of read('public/roster.json')) add(p.name, p.dex, 'Web: đấu hạng', siteAnims[p.dex]);
for (const p of species) {
  if (!p.skinOf && nameOf[p.key]) continue; // (the roster's own entry wins, as in the builder: its row is above)
  if (!p.pmd) add(p.name, p.dex, 'Web: Adventure', advAnims[p.dex] || siteAnims[p.dex]);
  else if (p.skinOf) add(`${nameOf[p.skinOf] || p.name} (skin ${p.skin || p.dex})`, p.dex, 'pmd-sprites: skin', advAnims[p.dex.replace(/-t$/, '')] || siteAnims[p.dex]);   // (a Totem has its species' sheets, silver Magearna the site's)
  else add(p.name, p.dex, p.dex.includes('-') ? 'pmd-sprites: dạng' : 'pmd-sprites: loài', advAnims[p.dex] || siteAnims[p.dex] || siteAnims[p.icon.file.split('/')[2]]);   // (Gourgeist in another size has its species' sheets)
}
const GROUPS = ['Web: đấu hạng', 'Web: Adventure', 'pmd-sprites: loài', 'pmd-sprites: dạng', 'pmd-sprites: skin'];
const byName = (a, b) => a.name.localeCompare(b.name);

const md = [
  '## Hoạt ảnh của các loài',
  '',
  `> Phần này do \`npm run animations\` sinh ra (${new Date().toISOString().slice(0, 10)}), đừng sửa tay.`,
  '',
  `Khi đánh, engine dùng 11 hoạt ảnh: ${CORE.map(a => `\`${a}\``).join(', ')}. Loài thiếu hoạt ảnh nào thì game dùng tạm hoạt ảnh khác (vd. \`Attack\` thay cho \`Shoot\`), nên vẫn đánh được nhưng động tác ít đa dạng hơn.`,
  'Loài không có mô hình 3D thì trận có nó chỉ chạy 2D. "Web" là các loài có sẵn trên web; "pmd-sprites" là các loài, dạng và skin bổ sung từ `docs/pmd-sprites`.',
  '',
  '| Nhóm | Số bộ hình | Đủ 11 hoạt ảnh | Thiếu | Có mô hình 3D |',
  '|---|---:|---:|---:|---:|',
  ...GROUPS.map(g => { const r = rows.filter(x => x.group === g), full = r.filter(x => !x.missing.length).length; return `| ${g} | ${r.length} | ${full} | ${r.length - full} | ${r.filter(x => x.model).length} |`; }),
  '',
  'Bổ sung hoạt ảnh cho một loài: chép các tấm `<Tên>-Anim.png`, `<Tên>-Shadow.png`, `<Tên>-Offsets.png` (theo định dạng SpriteCollab) vào `public/assets/sprites/<dex>/`, thêm mục tương ứng vào `AnimData.xml` và vào `public/adventure/anims.json` (loài của web: `public/assets/sprites/anims.json`), rồi chạy lại `npm run animations`.',
  '',
  `<details><summary>Thiếu hoạt ảnh (${rows.filter(x => x.missing.length).length})</summary>`,
  '',
  '| Tên | Dex | Nhóm | Thiếu | 3D |',
  '|---|---|---|---|:-:|',
  ...GROUPS.flatMap(g => rows.filter(x => x.group === g && x.missing.length).sort(byName).map(x => `| ${x.name} | ${x.dex} | ${g} | ${x.missing.join(', ')} | ${x.model ? '✓' : ''} |`)),
  '',
  '</details>',
  '',
  ...GROUPS.flatMap(g => {
    const full = rows.filter(x => x.group === g && !x.missing.length).sort(byName);
    return [`<details><summary>Đủ 11 hoạt ảnh · ${g} (${full.length})</summary>`, '', full.map(x => `${x.name} \`${x.dex}\``).join(' · '), '', '</details>', ''];
  }),
].join('\n');

const START = '<!-- animations:start -->', END = '<!-- animations:end -->', file = path.join(ROOT, 'README.md');
let readme = fs.readFileSync(file, 'utf8');
const block = `${START}\n${md}\n${END}`;
readme = readme.includes(START) ? readme.slice(0, readme.indexOf(START)) + block + readme.slice(readme.indexOf(END) + END.length) : `${readme.trimEnd()}\n\n${block}\n`;
fs.writeFileSync(file, readme);
console.log(GROUPS.map(g => `${g}: ${rows.filter(x => x.group === g).length}`).join(', '));
