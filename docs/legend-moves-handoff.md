# Bàn giao: hiệu ứng chiêu đặc trưng của Pokémon huyền thoại

Tài liệu cho phiên làm việc tiếp theo, viết ngày 2026-12-16. Mục tiêu: mỗi Pokémon huyền thoại/thần thoại dùng đúng chiêu đặc
trưng của nó, với hiệu ứng vẽ theo anime, chuyên nghiệp, khớp tư thế sprite; ngoài ra thêm 11 chiêu thường còn thiếu (mục 2b).
Người dùng đọc trả lời bằng **tiếng Việt** và duyệt
bằng **ảnh chụp** (đưa đường dẫn tuyệt đối đầy đủ).

## 1. Đã xong

Commit `abb63322d` và `a1ef89c1b` (nhánh main).

**Chiêu engine có sẵn, đã nối vào pool + bộ chiêu mặc định** (qua `tools/species/add-engine-moves.js`):
Psystrike (Mewtwo), Aeroblast (Lugia), Sacred Fire (Ho-Oh, Entei), Luster Purge (Latios), Precipice Blades (Groudon),
Origin Pulse (Kyogre), Roar of Time (Dialga), Spacial Rend (Palkia), Shadow Force (Giratina), Judgment (Arceus và các dạng),
Blue Flare / Fusion Flare (Reshiram, Kyurem White), Bolt Strike / Fusion Bolt (Zekrom, Kyurem Black), Techno Blast (Genesect),
Plasma Fists (Zeraora), Multi-Attack (Silvally), Meteor Assault (Sirfetch'd), Dark Void (Darkrai).

**Chiêu tự vẽ** (engine không có), nằm trong patch `engine/patches/07-legend-moves/`:

| Chiêu | Pokémon | Hàm | Ghi chú |
|---|---|---|---|
| Secret Sword | Keldeo | `pbSecretSword` (prelude.js) | lưỡi kiếm sáng mọc từ sừng |
| Glaciate | Kyurem | `pbGlaciate` | hít khí lạnh, thổi từ **miệng** ở tư thế Shoot |
| Diamond Storm | Diancie | `pbDiamondStorm` | 50% Def +2 |
| V-create | Victini | `pbVCreate` | chữ V lửa trên trán |
| Oblivion Wing | Yveltal | `pbOblivionWing` | cầu đỏ đen trước chóp mỏ, tia từ cầu, hồi 3/4 sát thương |
| Thousand Arrows | Zygarde | `pbThousandArrows` | trúng cả Pokémon đang bay (rkSmacked) |

Luster Purge của engine đã sửa bằng một edit: quả cầu tụ trước chóp mõm Latios (trước đây ở ngực).

Patch `09-water-moves` (cùng commit): Whirlpool là lốc xoáy nước pixel, Surf của Milotic là sóng cuộn.

### 1b. Phiên 2026-12-16 (chưa commit lúc viết, chờ người dùng duyệt ảnh)

- **Mọi chiêu ở bảng mục 2 đã xong** (patch 07, file riêng theo nhóm: `charge-and-fire.js`, `beam-moves.js`, `orb-moves.js`,
  `strike-moves.js`, `burst-moves.js`, `support-moves.js`, `hoopa-moves.js`), đã nối vào pool và bộ chiêu mặc định. Fleur Cannon
  (magearnasilver, magearnaoriginal) và Spectral Thief (marshadowalternate) thì pool đã có sẵn từ trước, không cần nối.
- **Giằng co**: hai tia (patch 04, kéo dài tới ~2,5 s), cầu với cầu và cầu với tia (patch 10-orb-clash: đứng lại đẩy nhau ~2 s,
  ngang sức thì cùng nổ, chênh thì bên mạnh lấn qua).
- **11 chiêu thường mục 2b**: patch mới `engine/patches/11-common-moves/` (holder ẩn `pbCommonMoves`). Klawf vẫn chưa có trong game
  nên Vise Grip chưa có loài nào mang (chờ người dùng quyết thêm Klawf); Rock Throw đã cho Stonjourner.
- **Meloetta**: bỏ nút riêng; hát xong Relic Song thì đổi dạng (main.js `relicSongForm`, engine đánh dấu `pbRelicSongAt`).
- **Rayquaza**: Mega không cần đá nếu mang Dragon Ascent trong 4 chiêu (nút Mega riêng, `DRAGON_ASCENT_SIG`).
- **Vòng triệu hồi của Hoopa** (`src/offline/js/hyperspace-hole.js`, nút "Vòng triệu hồi", tự chọn theo tình huống): đổi hướng đòn (cầu/tia
  đang bay tới Hoopa vào vòng trước nó, ra vòng sau lưng kẻ đánh), cứu đồng đội (đấu đôi), trục xuất (chỉ Hoopa Unbound, sau 45 s
  trên sân, hồi 90 s; đối thủ mất hẳn Pokémon đó, tính như bị Hoopa hạ), triệu hồi (từ 2027-01-01: huyền thoại ở lại 30 s, tới ba con cùng lúc, chiêu
  đi qua vòng nhỏ và ra vòng sau lưng đối thủ, lúc về lùi vào vòng mở dần rồi đóng). Hoopa không tự đi qua vòng của nó (như phim).
- Golden test `singles-3v3` lệch từ tick 600 vì luật giằng co mới: phải ghi lại bằng `npm run golden:record` trong cùng commit.
- Tất cả ở trên đã commit (`f9dc9d316`). Sau commit đó:
  - **Cổng của Hoopa**: vòng tròn 3D, vẽ theo góc camera của game (đi ngang thì là elip đứng hẹp, `EDGE_SQUASH`; đi về phía
    camera thì tròn). Cỡ vòng theo vật đi qua: Pokémon theo thân (`ringSize`), cầu theo bán kính thật (`ballRingSize`, vòng co
    giãn theo quả cầu khi nó ra), tia/chiêu chưa biết cỡ theo sức mạnh (`moveRingSize`). Tạo hình: quầng vàng, vành vàng có ánh,
    lòng xoáy tím có đốm sáng, sao lấp lánh khi mở/đóng.
  - **Patch 12-ko-freeze-moves**: lúc chờ Pokémon thay thế ra sân (KO freeze `b.rkKoFreeze`), chiêu đang tung dở chạy tiếp tới
    hết thay vì đứng hình; không ai bắt đầu chiêu mới, đòn trúng Pokémon trên sân vẫn bị chặn như cũ.
  - **Skin Kyurem "Classic"** (thường / White / Black, dex `0646-0101..0103`) từ sprite sheet người dùng gửi: công cụ mới
    `tools/sprites/sheet-to-spritecollab.js` (sheet 8 hướng → thư mục SpriteCollab), rồi `scripts/import-pmd-variants.js`
    (đã sửa: `from` lấy theo mẫu, không phải `v.base`, vì loài phiêu lưu như Kyurem có thân engine khác tên). `idleVis` tính lại
    theo sprite mới (chiều cao nhìn thấy lớn nhất của khung Idle đầu).
  - **DNA Splicers làm lại** (`src/offline/js/main.js`, `SIGS.kyurem`, `dnaSplicers`, `KYUREM_MOVES`, `kyuremMoves`): bấm nút thì
    Kyurem hoá Black/White, dạng nào `formScores` tốt hơn trước đối thủ. Chiêu đổi theo dạng như BW2: Glaciate ↔ Freeze
    Shock / Ice Burn, Blizzard hoặc Scary Face ↔ Fusion Bolt / Fusion Flare. Giữ 15 giây (`lasts: 900`), hết giờ tự về
    dạng ra sân (`fm.home`; đợi xong chiêu đang tung), hồi 20 giây tính từ lúc về (`cd: 1200`). Không còn một lần mỗi trận.
    Probe: `scratchpad/dna.js <foeKey> <out> <ticks> [revert]` sau `setupL.sh "Kyurem" ...`.

## 2. Còn lại (bảng gốc lúc bàn giao, đã làm xong ở 1b)

Tất cả đã có trong `tools/species/anime-moves.js`, nên khi chiêu tồn tại, `set-defaults.js` sẽ tự đưa nó lên đầu bộ chiêu.

**Dễ, engine đã có sẵn, chỉ cần nối** (thêm vào `MOVES`/`GIVE` của `add-engine-moves.js`; holder tra bằng
`b.speciesTable`):

| Chiêu | Holder trong engine | Pokémon trong species.json |
|---|---|---|
| Fleur Cannon | `magearna:Fleur Cannon` | magearnasilver, magearnaoriginal |
| Spectral Thief | `marshadow:Spectral Thief` | marshadowalternate |
| Crush Grip | `regigigasRG:Crush Grip` | regigigas |

Volcanion (Steam Eruption, holder `volcanion`) chưa có trong species.json.

**Engine có nhưng không nằm trong holder nào** (phải truyền vào qua edit, xem mục 3):
- Doom Desire (Jirachi): biến `Ela` trong bundle, bản thường (`steel spec 140, range [30,300], cooldown 900, sureHit, beam`).
  Nằm trong `RW5 = q1t ? {} : {jirachiEG: {...}}`, nhưng `jirachiEG` không có trong `b.speciesTable`.
- Hyperspace Fury (`qes`), Prismatic Laser (`jes`): bản "OP" trong `ra1` của chế độ finale (Metronome); chúng **vẽ thêm bóng ma
  của huyền thoại** (`Yz1(z,"HOOPA",...)`), nên Hoopa thật dùng sẽ bị vẽ chồng một Hoopa ma. Cần thêm cooldown, và nên tự vẽ lại
  hoặc bỏ phần bóng ma.

**Phải tự vẽ** (engine không có):

| Pokémon (key species.json) | Chiêu |
|---|---|
| hoopa / hoopaunbound | Hyperspace Hole / Hyperspace Fury |
| necrozma, necrozmaultra | Photon Geyser (và Prismatic Laser) |
| latias | Mist Ball |
| deoxys | Psycho Boost |
| shaymin, shayminsky | Seed Flare |
| victini | Searing Shot (chiêu thứ hai) |
| meloetta, meloettapirouette | Relic Song (đổi dạng Aria ↔ Pirouette) |
| xerneas | Geomancy (tụ lực 1 lượt, rồi SpA/SpD/Spe +2) |
| zygarde (các dạng) | Land's Wrath (chiêu thứ hai) |
| solgaleo / lunala | Sunsteel Strike / Moongeist Beam |
| melmetal | Double Iron Bash |
| zacian / zamazenta | Behemoth Blade / Behemoth Bash |
| eternatus | Dynamax Cannon, Eternabeam |
| kyuremblack / kyuremwhite | Freeze Shock / Ice Burn (tụ lực rồi bắn) |
| manaphy | Heart Swap, Tail Glow |

Ưu tiên những chiêu có cảnh anime/phim rõ ràng: Hyperspace Hole/Fury (phim Hoopa), Psycho Boost (phim Deoxys), Seed Flare
(phim Shaymin), Mist Ball (Pokémon Heroes), Geomancy (phim Diancie), Photon Geyser, Sunsteel Strike/Moongeist Beam (anime Sun &
Moon), Behemoth Blade/Bash, Eternabeam (Journeys), Doom Desire (phim Jirachi).

## 2b. Thêm 11 chiêu thường còn thiếu (người dùng yêu cầu thêm)

Người dùng chép bảng dưới từ trên mạng và dặn: **không cần làm giống 100%**, bảng có thể không hợp với game này. Hãy chuyển
luật sang kiểu của engine (thời gian thực, cooldown, tầm) như các chiêu engine tương tự, và giữ tinh thần của chiêu.

| Chiêu | Hệ | Loại | Sức mạnh / chính xác | Hiệu ứng (theo game gốc) | Loài cần |
|---|---|---|---|---|---|
| Bind | Normal | Vật lý | 15 / 85% | Trói mục tiêu 4–5 lượt, mất 1/8 máu mỗi lượt, không rút được | Carnivine |
| Growth | Normal | Trạng thái | — | +1 Atk, +1 Sp. Atk (trời nắng gắt +2 mỗi chỉ số) | Carnivine |
| Hidden Power | Normal* | Đặc biệt | 60 / 100% | *Một kịch bản, hệ và màu lấy theo hệ của chiêu, mở luôn các bản Hidden Power Fire, Water, …, Dark | Unown |
| Fairy Wind | Fairy | Đặc biệt | 40 / 100% | — | Spritzee, Aromatisse |
| Sweet Kiss | Fairy | Trạng thái | — / 75% | Gây bối rối | Spritzee, Aromatisse |
| Echoed Voice | Normal | Đặc biệt | 40 / 100% | Dùng liên tiếp thì mạnh thêm 40 mỗi lần, tối đa 200 | Aromatisse |
| Struggle Bug | Bug | Đặc biệt | 50 / 100% | Đánh mọi đối thủ, giảm 1 bậc Sp. Atk (100%) | Blipbug |
| Rock Throw | Rock | Vật lý | 50 / 90% | — | Stonjourner, Klawf |
| Play Nice | Normal | Trạng thái | — / luôn trúng | Giảm 1 bậc Atk, xuyên Protect | Indeedee (♂ và ♀) |
| Stored Power | Psychic | Đặc biệt | 20 / 100% | Mỗi bậc chỉ số đang tăng của người dùng cộng thêm 20 sức mạnh | Indeedee (♂ và ♀) |
| Vise Grip | Normal | Vật lý | 55 / 100% | Chiêu tiếp xúc | Klawf |

Đã kiểm tra lúc bàn giao:
- **Engine chưa có chiêu nào trong 11 chiêu này**. Growth, Struggle Bug, Play Nice chỉ xuất hiện như chuỗi tên, không có định
  nghĩa chiêu. Vì không phải chiêu huyền thoại, nên làm ở **patch mới** (ví dụ `engine/patches/10-missing-moves/`) với holder
  ẩn riêng (theo mẫu `pbLegendMoves`), không nhét vào 07.
- Engine có sẵn cơ chế để dựa vào: trói `rkTrap` (Whirlpool, Fire Spin; xem edit `rkWhirlTrap` ở `09-water-moves`) cho Bind;
  bối rối (`confusedT`, `confuse`) cho Sweet Kiss; chiêu đổi hệ (Multi-Attack, Weather Ball, Techno Blast) làm mẫu cho Hidden
  Power; `b.changeStage` cho Growth / Play Nice / Struggle Bug.
- Loài trong `public/adventure/species.json`: Unown (đủ 28 dạng `unown`, `unownb` … `unownquestion`, pool hiện chỉ 4 chiêu),
  Spritzee, Aromatisse, Blipbug, Stonjourner, Indeedee (`indeedee`, `indeedeefemale`, `indeedeealternatefemale`).
- **Carnivine** nằm trong `public/roster.json` (roster làm tay, có holder engine `carnivine` với Crunch, Knock Off, Leech Seed,
  Power Whip, Sleep Powder); `set-defaults.js` không đụng roster.json, nên phải thêm chiêu vào đó bằng tay.
- **Klawf không có trong game** (không thấy ở species.json, roster.json hay engine): muốn cho Klawf chiêu thì phải thêm loài trước
  (chỉ lấy tài nguyên Pokémon). Hỏi người dùng trước khi làm.

## 3. Cách thêm một chiêu mới

1. **Tìm mô tả anime trước** (tìm kiếm web). Bulbapedia chặn tải trang trực tiếp (403) nhưng đoạn trích trong kết quả tìm kiếm
   đủ dùng. Lấy ký ức người dùng làm chuẩn nếu họ mô tả cảnh.
2. **Viết hàm** `function* pbXxx(b, user, target, move, { glow })`. `signature-moves.js` đã ~870 dòng, nên mỗi nhóm chiêu mới để
   ở **file riêng** trong `engine/patches/07-legend-moves/` (quy ước: tính năng mới ở file riêng), rồi thêm file đó vào danh sách
   `prelude` của mục 07 trong `engine/patches/index.js`. `engine/build.js` đặt các prelude lên đầu bundle, và bundle là mã phẳng
   ở top-level, nên hàm `pbLm*` gọi được từ code engine. Theo quy ước hiện có, tên rút gọn của bundle (như `B`, `Ela`) được
   **truyền vào qua edit** (`{glow:B}`) chứ không gọi thẳng, để chỗ phụ thuộc vào bundle nằm gọn trong edits.js.
3. **Thêm một dòng** vào bảng `moves` trong `pbAddLegendMoves` (`prelude.js`):
   `[tên, hệ, 'phys'|'spec'|'status', power, [tầm gần, tầm xa], cooldown, hàm]`. Tầm và cooldown lấy như các chiêu engine cùng sức.
   Chiêu engine có sẵn mà không có holder: sửa edit `'Hya(ca);Bya(ca);pbAddLegendMoves(ca,{glow:B});'` để truyền thêm biến (ví
   dụ `{glow:B, engine:{doomDesire:Ela}}`) rồi đưa vào bảng. Mỗi chuỗi `find` trong edits.js phải xuất hiện **đúng một lần**
   trong bundle.
4. **Nối vào Pokémon**: thêm vào `MOVES` (id `"pbLegendMoves:<Tên>"`) và `GIVE` trong `tools/species/add-engine-moves.js`, chạy
   `node tools/species/add-engine-moves.js`, rồi `node tools/species/set-defaults.js`. Kiểm tra `defaults` trong
   `public/adventure/species.json` đã có chiêu ở đầu.
5. **Kiểm tra**: `npm test` (lúc bàn giao: 174/174 qua), rồi chụp khung hình bằng công cụ ở mục 6, có dấu thập ở đầu
   (`MARK=1`), xem từng giai đoạn tụ lực / bắn / trúng.
6. **Báo người dùng** bằng ảnh, đường dẫn tuyệt đối đầy đủ. Không commit khi họ chưa duyệt.

## 4. API engine hay dùng

- Hiệu ứng vẽ: `b.visual({ layer: 'top'|'ground'|'depth'|'none', y, owner, life, draw(ctx, frame, age) })`; trả về đối tượng, đặt
  `.dead = true` để gỡ (luôn gỡ trong `finally`).
- Hạt: `b.fx.add({ x, y, z, vx, vy, vz, life, size, size1, stops, shape: 'px'|'glow'|'streak', stretch, glow })`;
  `stops = [[vị trí, [r,g,b], alpha], ...]`.
- Đòn: `b.hit(user, target, move, { frac, kb, kbAng, hitstop, shake, punch, fx, launch })` trả về sát thương (0 nếu miễn nhiễm);
  `b.miss(target, move)`; `b.threat(user, target, 'beam'|'proj'|...)` báo trước để đối thủ né.
- Chỉ số: `b.changeStage(f, stat, by)`, `b.freeze`, `b.text`. Âm thanh / màn hình: `b.sfx(tên, vol, x, pitch)`, `b.flash`,
  `b.shakeAdd`, `b.dimT`.
- Ngẫu nhiên: `b.rng` cho luật, `b.vrng` cho hình ảnh. Code vẽ không dùng `b.rng` (dùng `pbLmNoise`).
- Tư thế: `user.play('Charge', { loop: true })`; bắn: `user.play('Shoot'); user.freezeFrame = user.spec.shootPose ?? 2;` và trả
  `freezeFrame = null` sau đó (cả trong `finally`). `pbLmPose(f, 'Roar', 'Attack', 'Idle')` chọn tư thế đầu tiên sprite có.
- Điểm trên sprite: `f.pt('head' | 'center' | 'lh' | 'rh')`, lấy từ offset của khung hiện tại (đã tính z và tỉ lệ).
- Fighter: `x, y, z, bodyH, radius, scale, sx, sy, hp, maxHp, hpChip, stages, frost, rkSmacked, face(angle), anim, dir`.

**Hàm trợ giúp đã có** (prelude.js, signature-moves.js):
- Hình học: `pbLmLerp`, `pbLmEaseOut`, `pbLmRgba`, `pbLmWrap`, `pbLmAngle`, `pbLmDistance`, `pbLmBody`, `pbLmCanHit`, `pbLmStep`,
  `pbLmNoise`, `pbLmPose`.
- Miệng/đầu: `pbLmMouth(f, facing)`; `pbLmOrbAtMouth(f, facing, r, raised)` đặt cầu tụ lực ngay trước chóp nhọn của đầu (tìm
  từ pixel khung sprite hiện tại; `raised = true` khi ngước đầu tụ lực, `false` khi đã bắn); `pbLmHeadTip(f, aim)`.
- Luật: `pbLmStage`, `pbLmHeal`, `pbLmSay`. Pha lê: `pbLmCrystal`, `pbLmCrystalRing`.

## 5. Quy tắc người dùng đã đặt (bắt buộc)

- **Tìm anime trước**; hiệu ứng phải "chuyên nghiệp"; xem cả 2D và 3D (3D có hiệu ứng riêng, patch chỉ đổi 2D).
- **Đổi hiệu ứng của chiêu đã có thì phải có ảnh so sánh cũ/mới** (cùng tick); chiêu mới thì không cần.
- **Tụ lực rồi bắn**: Pokémon ngẩng đầu tụ lực, quả cầu phải nằm **ngay trước chóp nhọn nhất của đầu** (mõm, mỏ), theo hướng đầu;
  khi bắn thì cầu **ngang miệng**; tia/hơi thở xuất phát từ đó, không bao giờ từ cổ, ngực hay giữa thân. Dùng `pbLmOrbAtMouth`.
  Người dùng soi rất kỹ điểm này: chụp cận đầu để kiểm tra.
- Chỉ lấy tài nguyên Pokémon; không vượt rào bảo vệ của trang web.
- Code: tên chuyên nghiệp, comment tiếng Anh, tài liệu tiếng Việt, tính năng mới ở file riêng (`docs/code-style.md`).
- Commit chỉ khi được yêu cầu, thẳng trên main, kết thúc bằng dòng Co-Authored-By. Push / build APK chỉ khi được yêu cầu
  (`npm run apk` chạy nền, không cần máy ảo).
- Các quy tắc này cũng nằm trong bộ nhớ dự án (MEMORY.md).

## 6. Công cụ kiểm tra (`tools/legend-moves/probes/`)

Chép cả thư mục sang scratchpad của phiên rồi chạy ở đó (ảnh xuất ra thư mục hiện tại):

- Dev server: `node scripts/dev-server.js` (cổng 8765; tự build lại engine mỗi lần tải trang).
- Chrome headless (chỉ có **một** tab):
  `"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --remote-debugging-port=9334 --user-data-dir="<scratchpad>/chrome-cdp" --window-size=1920,1080 --autoplay-policy=no-user-gesture-required about:blank`
- `bash setupL.sh "Latios" "Lugia" "Dialga"`: vào trận với Latios ra sân, khóa đổi Pokémon và AI.
- `MARK=1 FOCUS=user W=300 H=200 SCALE=2.4 node legendfire.js "Luster Purge" out 8,16,24,32` : bắt fighter 0 dùng chiêu, đóng
  băng ở từng tick để chụp `out_<tick>.png`, in sát thương và lỗi. `MARK=1` vẽ dấu thập xanh ở `pt('head')`. `FOCUS=head` chụp
  cận đầu. Đối thủ là ngẫu nhiên, có thể miễn nhiễm (sát thương 0), khi đó chạy lại.
- `node fullshot.js "file:///<thư mục>/strip.html?rows=Tiêu đề|out|8,16,24;..." sheet.png`: ghép ảnh thành bảng.
- `node spriteframe.js RearUp -1 out.png`: xuất các khung sprite phóng 8 lần, đánh dấu điểm `head` (xem hình đầu thật).
- `markcheck.sh`: mẫu chạy hàng loạt (tự chạy lại khi đối thủ miễn nhiễm).
- `HOLDER=pbCommonMoves bash runmoves.sh <<'LIST'` (dòng `key|Card|Move|ticks`): chạy hàng loạt chiêu của một holder, ghi
  `runmoves.log`, tự chạy lại khi sát thương 0.
- `bash setupD.sh` + 6 thẻ: như `setupL.sh` nhưng đấu đôi (của bạn là `fighters[0]`, `[2]`).
- `SUMMON=kyogre node ringfire.js out 8,20,e0,e10`: Hoopa (thẻ "Hoopa") dùng vòng triệu hồi; `eN` = N tick sau khi huyền thoại bắt
  đầu rời đi. `MOVE="Shadow Ball" node ringuse.js redirect|rescue|banish out 4,10,...`: thử đổi hướng đòn, cứu đồng đội (sau
  `setupD.sh`), trục xuất (tự đổi sang Hoopa Unbound).

## 7. Bẫy đã gặp

- **Không chạy `fullshot.js` / `cdp.js` khi đang chạy hàng loạt**: cùng một tab, sẽ phá trận đang chụp
  (`__game is not defined`).
- **Không sửa file patch khi đang chạy hàng loạt**: dev server build lại engine, trang bị tải lại giữa chừng.
- `__game is not defined` sau khi sửa patch: chạy lại `setupL.sh`.
- Dạng không có thẻ riêng (Kyurem White/Black) không chọn được trong `setupL.sh`: thử chiêu qua Pokémon gốc có chiêu đó
  (Fusion Flare qua Reshiram).
- Pokémon bay né được chiêu hệ Đất (trừ Thousand Arrows); Dark miễn nhiễm Psychic; Eiscue (Ice Face) đỡ đòn vật lý đầu.
- **Không sửa `engine/pb-ranked/engine.bundle.js`** (có kiểm tra sha); mọi thay đổi qua `engine/patches/`.
- `fullshot.js` mở `strip.html` trong **chính tab trận đấu**: sau đó phải chạy lại `setupL.sh` mới có `__game`.
- `sureHit` là cờ của chiêu (đặt ở dòng bảng `{ sureHit: true }`), không phải tùy chọn của `b.hit`.
- Hàm `pick` của một SIG trong main.js phải thuần (không đổi trạng thái): giao diện cũng gọi nó để hiện nhãn.
- Không có thẻ "Hoopa (Unbound)": dùng thẻ "Hoopa" rồi đổi dạng qua `g.forms`.
- Thư mục làm việc dùng chung với các phiên Claude khác: chỉ `git add` file của mình, không `git add -A` / `commit -a`. Nếu
  `engine/patches/index.js` có mục của phiên khác chưa commit, tạo blob riêng (bản HEAD + phần của mình, `git hash-object -w`,
  `git update-index --cacheinfo`). Lúc bàn giao, các thay đổi chưa commit của phiên khác: patch `08-recall-beam`
  (thư mục, mục trong index.js, `tests/patches/recall-beam.test.js`) và `src/view3d/mons.js`; đừng commit chúng.
