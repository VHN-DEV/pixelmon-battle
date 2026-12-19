# Kế hoạch tái cấu trúc: từ `vendor/pixelmon-battle` sang `src/` + `public/`

Mục tiêu: toàn bộ mã của game nằm trong `src/` dưới dạng đọc được, đặt tên rõ ràng, chia thư mục theo chức năng. Tài nguyên tĩnh nằm trong `public/`.
**Đích cuối (người dùng chốt ngày 2026-12-17): xoá hẳn `vendor/pixelmon-battle/` mà web, bản GitHub Pages và APK vẫn chạy bình thường.** Bản gốc chỉ còn trong lịch sử git, để tham chiếu và khôi phục.

Nguyên tắc xuyên suốt:
- **Giữ tính năng 100%.** Giai đoạn 1–4 chỉ làm những thay đổi mà máy chứng minh được là giống hệt: dời file, định dạng lại, đổi tên, thêm ghi chú, tách file. Mỗi thay đổi phải qua phép kiểm ở mục 4 rồi mới được giữ lại.
- **Tối ưu làm sau, ở giai đoạn 5.** Gồm tách hàm, gom code lặp, thay số "magic" bằng hằng số, bundle. Chỉ bắt đầu khi giai đoạn 1–4 đã xong và bạn đồng ý. Phần này không chứng minh tuyệt đối bằng máy được (xem mục 6), nên mỗi thay đổi phải nhỏ và là một commit riêng.
- **Tên, cấu trúc và ghi chú theo [docs/code-style.md](code-style.md).**
- **Gặp lỗi của game thì ghi lại, không sửa ngay.** Sửa lỗi cũng là đổi hành vi, nên làm trong commit riêng sau khi giai đoạn đang làm đã xong.
- **Chỉ commit, merge hoặc push khi bạn đồng ý.** Xong mỗi bước, tôi báo kết quả kiểm chứng rồi hỏi bạn.

## 0. Bàn giao cho phiên mới (2026-12-16)

**Tái cấu trúc đã xong (2026-12-18).** Các giai đoạn 0, 1, 2, 3-B, 4a, 4b và 6 đã xong; vendor đã xoá. Phần dưới đây là ghi chép lịch sử. Còn lại chỉ là việc tuỳ chọn: 3-A và giai đoạn 5 (làm khi cần), gom JSON vào `public/data/`, gỡ dần code online, và các lỗi game đã ghi ở giai đoạn 2. Bốn lỗi ở sảnh online của `src/game/app.js` (cảnh báo Sign out, thông báo mastery, tên đội "(2) (2)", số Pokémon bị bỏ của `importTeam`) sẽ không sửa (người dùng chọn ngày 2026-12-18). Lý do: bản offline chỉ chạy app.js trong Adventure, còn bấm ✕ thì về `index.html`, trang dùng `main.js` riêng và không có các chức năng này, nên người chơi không gặp chúng. Chúng đi theo quyết định "code online để lại, gỡ dần khi cần". Commit `44d559260` sửa ghi chú cũ trong `engine/patches/01–04/edits.js` và xoá `tests/equivalence/canonicalize.js` cùng 3 gói `@babel/*`.

**Tiến độ (2026-12-17).** Giai đoạn 2 đã xong (lô 1–30 đã commit: 101 module minify, rồi 42 file `adventure/*.js` được định dạng ở lô 29 và đặt tên, ghi chú ở lô 30). Giai đoạn 4a (commit `cb1e45547`: vendor không còn được phục vụ) và phần xoá vendor của giai đoạn 6 (commit `aff9e9681`) cũng đã xong, nên **đích cuối đã đạt: `vendor/pixelmon-battle/` đã bị xoá, web, Pages và APK vẫn chạy.** Commit đó xoá luôn `tools/restructure/` và `tests/restructure/`: convert.js, migrated.json và các probe nhắc tới bên dưới chỉ còn trong lịch sử git (lấy lại bằng `git show cb1e45547:tools/restructure/<file>`). Đã push lên `origin/main`, deploy Pages thành công. **Người dùng đã quyết (2026-12-17):** (1) làm 4b **từng nhóm nhỏ**: mỗi lần dời một nhóm, kiểm bằng golden, smoke test và build rồi commit ngay; nhóm nào đang có phiên khác sửa dở thì để sau. (2) Giai đoạn 5 **làm dần khi cần**: chỉ tối ưu phần code mà một tính năng hay một lần sửa lỗi đụng tới, mỗi thay đổi nhỏ, có test viết trước và là một commit riêng; không mở thành dự án riêng. (3) Các tính năng chỉ chạy online trong `app.js`: **khảo sát trước** xem cái nào đang hiện nút hay màn hình hỏng, báo danh sách cho người dùng duyệt, rồi gỡ từng cái, mỗi cái một commit có ảnh trước/sau. Từ nay không còn bản vendor để so: 4b so code mới với code cũ trong git (`tests/equivalence/canonicalize.js` vẫn còn), cộng golden, smoke test và build.

**Lô 28 (app.js), cách làm (2026-12-17, đã xong).** app.js không tách được "chỉ theo các khối có sẵn": nó có 86 biến `let` cấp cao nhất bị gán lại từ nhiều nơi, 74 câu lệnh chạy ngay khi nạp và không có export. Tách thành nhiều module ES thì phải viết lại phần trạng thái dùng chung, vì import là chỉ đọc. Vì vậy lô 28 làm app.js đọc được **trong một file** (định dạng, đổi tên, ghi chú, kiểm bằng so AST như 100 file trước). Việc tách để giai đoạn 4 hoặc 5, và phải hỏi người dùng trước. Các bước:
1. `convert.js format app.js` (xong, 10931 dòng).
2. Một agent đặt tên cho 649 binding cấp cao nhất (xong, check đạt, 11167 dòng; đã commit là "batch 28 (part 1)" sau npm test 194/194, build, probe-app SAME ở dev và dist, kiểm trang sạch). Các tên gốc mà ghi chú của tác giả trong adventure.html, style.css, phone.css, adventure/*.js nhắc tới (renderRoster, playReplay, openSound…) được giữ đúng. Bảng thuật ngữ (mỗi tên một dòng) ở thư mục nháp `b28/glossary.txt`.
3. (xong) Bốn agent chạy song song, mỗi agent một vùng (dòng 1–3589, 3590–5800, 5801–8572, 8573–11167 của bản đóng băng `b28/base1.js`). Mỗi agent đặt tên biến cục bộ và viết ghi chú trên bản sao riêng, kiểm bằng `tools/restructure/probes/rename-region.js`. Nó nộp một file renames (khóa theo dòng của base1.js) và một file notes (anchor theo code đã đổi tên).
4. (xong, commit là "batch 28 (part 2)") Người dẫn ghép bốn file renames thành một, chạy `run-renames.js` trên src/app.js (lúc đó phải còn giống hệt base1.js), rồi `apply-notes.js` với bốn file notes, `npx prettier --write src/app.js`, rồi `convert.js check app.js`.
Probe: `tools/restructure/probes/probe-app.js` so DOM và localStorage của adventure.html giữa app.js bản src và bản vendor (`--self` cho SAME, `--mutate` cho DIFF). Thư mục nháp của phiên này: `C:/Users/Asus/AppData/Local/Temp/claude/s/645482313413/scratchpad/b28/` (có thể đã bị xoá; nếu mất thì làm lại bước 3 từ src/app.js đã commit hoặc chưa commit). Kiểm `git log --oneline -5` để chắc chắn.

**Những gì người dùng đã quyết, vẫn còn hiệu lực:**
- Trả lời bằng tiếng Việt. Ghi chú trong code viết bằng tiếng Anh, tài liệu viết bằng tiếng Việt.
- Không cần chụp ảnh cho các lô tái cấu trúc, nhưng vẫn chạy kiểm lỗi trang tự động.
- Xong lô nào thì commit lô đó ngay, không hỏi lại, rồi làm lô kế tiếp. Chỉ push khi người dùng bảo.
- Giữ tính năng 100%: chỉ đổi tên biến cục bộ và thêm ghi chú. Không đổi logic, tên thuộc tính, tên export hay tên chiêu. Không sửa `vendor/`.
- Engine: làm theo hướng B, xem giai đoạn 3. Chỉ làm A dần dần, và phải hỏi trước.

**Thứ tự các lô còn lại** (mỗi lô 2 agent chạy song song, mỗi agent một file):
- Lô 20: d.js, e.js.
- Lô 21: g.js, h.js.
- Lô 22: v2b.js, famA.js.
- Lô 23: famB.js, famC.js.
- Lô 24: famD.js, famE.js.
- Lô 25: famF.js, famG.js.
- Lô 26: famH.js, moves/table.js, moves/index.js. Ba file này nhỏ; table và index cần viết probe mới.
- Lô 27: view3d/index.js.
- Các lô cuối: app.js (258 KB), tách thành nhiều file theo các khối code có sẵn, kiểm bằng so bundle (mục 4.2). Sau đó thêm ghi chú cho `adventure/*.js`.

**Sự thật đã kiểm, cần ghi vào header (và vào note của brief):**
- `moves/index.js` tra chiêu bằng `(env.blocks ? MOVES3D : MOVES3D_V2)[tên]`. MOVES3D_V2 không có a–h. Trong MOVES3D, các file gộp sau định nghĩa lại mọi chiêu của a–h, nên không chiêu nào của a–h được dùng.
  - Với a và b, các file định nghĩa lại là v2, v2b và famA–famG.
  - Với d, e, g, h, chỉ có famA–famG.
  - Chạy `node tools/restructure/probes/move-overrides.js` để xem lại.
- Bảng dựng theo dạng chiêu (arch) trong table.js cũng bị ghi đè hết trong MOVES3D và không có trong MOVES3D_V2.
- Có file khác import helper của các file sau, nên probe phải thêm `--via`:
  - famA–famG export helper cho famH: probe trực tiếp, rồi thêm `--via view3d/moves/custom/famH.js`.
  - famG import v2b: khi làm v2b thì thêm `--via view3d/moves/custom/famG.js`.
  - Từ lô 22, `probe-moves.js` chạy bản src và bản vendor mỗi bản trong một tab mới, vì các module dùng chung giữ trạng thái giữa các lần gọi.
  - famB–famG là chiêu thật sự được dùng trong game, giống v2b và famA: ghi chú về hình ảnh phải viết cẩn thận.

**Quy trình một lô.** Chạy mọi lệnh từ gốc repo, luôn bắt đầu bằng `cd /d/Projects/pixelmon-battle`.
1. `node tools/restructure/convert.js format view3d/moves/custom/<x>.js` cho từng file, rồi `node tools/restructure/convert.js check …` (phải in "same program as the vendor file").
2. Tạo brief: `node tools/restructure/probes/make-brief.js <x> <file kia> <thư mục nháp> "<note>" > <thư mục nháp>/brief-<x>.txt`. Note là đoạn sự thật đã kiểm ở trên. Mở agent chạy nền với lời nhắn ngắn: "đọc brief ở <đường dẫn> và làm đúng theo đó". Brief đã có sẵn các luật: không chạy lệnh git nào, không sửa file khác, tên import theo quy ước (`V as vec3`, `pal as paletteOf`, `mixc as mixColor`, `THREE`). Nếu agent bị dừng giữa chừng (ví dụ khi phiên kết thúc), dùng SendMessage tới agent đó để nó làm tiếp; phần đã đổi tên vẫn còn trong file.
3. Duyệt kết quả:
   - `convert.js check` phải đạt.
   - Lệnh `awk 'length > 140 && /^\s*(\/\/|\*|\/\*)/' <file>` không in ra gì.
   - `node tools/restructure/probes/bindings.js <file> 3` chỉ còn tên ngắn hợp lý.
   - Đọc header và đối chiếu vài khẳng định với code. Agent đôi khi đoán sai, nên sửa lại cho đúng.
4. `npm test` và `npm run build`.
5. Probe, chạy nền vì mỗi lần mất vài phút, trên cả dev và dist:
   - `node tools/restructure/probes/probe-moves.js "D:/Projects/pixelmon-battle" --file view3d/moves/custom/<x>.js [--via …] [--dist]`
   - Phải in "SAME src vs vendor" và "errors: 0".
6. Kiểm trang, trên cả dev và dist:
   - `node tests/smoke/capture.js <thư mục> [--dist]`: lọc output bằng `grep -ci 'error\|NOT READY'`, phải ra 0, và ảnh PNG phải mới.
   - `node tools/restructure/probes/adventure-dive.js "D:/Projects/pixelmon-battle" <thư mục> [--dist]`: phải in "page errors: none".
7. Thêm mục "Lô N đã xong" vào giai đoạn 2, ngay trước đoạn "Hết các module lá".
8. Commit:
   - Stage bằng `git add --pathspec-from-file=<danh sách>`, chỉ gồm các file src của lô và `tools/restructure/migrated.json`. Không dùng `-A` hay `commit -a`.
   - Ngay trước khi commit, xem `git diff tools/restructure/migrated.json`: phải chỉ có các mục của lô. Phiên khác có thể đã sửa file này (ở lô 24, một phiên khác đổi `public/roster.json` sang `"changed"`). Nếu có dòng lạ, chỉ stage phần của lô.
   - Phiên khác dùng chung cây thư mục: các thay đổi trong `engine/patches/`, `src/js/`, `public/…`, `tests/patches/` không phải của lô.
   - Tiêu đề commit: "Restructure phase 2, batch N: …", dòng cuối là "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".

**Probe cho các file không phải chiêu custom.** table.js dùng `probe-moves.js --file view3d/moves/table.js`; moves/index.js dùng `probe-moves-index.js` (có `--mutate` để tự kiểm). view3d/index.js dùng `probe-view3d.js` (xem lô 27: các cách làm cho ảnh WebGL lặp lại được, và `--self`, `--mutate`). Với app.js, viết probe mới theo mẫu trong `tools/restructure/probes/examples/` (probe-doll.js, probe-lroom.js), `probe-moves-index.js` và `probe-view3d.js`. **Khi chạy probe ở chế độ dev**, engine.bundle.js được dựng từ `engine/patches/` mỗi lần có yêu cầu. Nếu session khác đang sửa patch, engine có thể đổi giữa hai bản được so, thậm chí hỏng hẳn. Khi đó chạy `--dist` (sau `npm run build`).
- Nạp bản src qua `?probe`, nạp bản vendor qua blob URL, rồi so kết quả của hai bản.
- Cố định Math.random và đồng hồ (performance.now, requestAnimationFrame chạy mọi callback trong hàng đợi, Date.now nếu cần).
- Thay Web Audio và ResizeObserver bằng bản giả có ghi lại lệnh gọi, rồi băm điểm ảnh của canvas.
- Cho chạy một lượt khởi động trước khi so.
- Mẫu đổi tên và mẫu ghi chú: `examples/renames-dolledit.js` (chạy bằng `run-renames.js`), `examples/notes-dolledit.js` (chạy bằng `apply-notes.js`).

**Lưu ý khi chạy:**
- Lệnh dài quá 2 phút sẽ bị dừng, nên chạy nền và chạy dev và dist riêng.
- Thư mục làm việc của shell đôi khi bị đổi, nên luôn `cd` trước.
- Có các thay đổi chưa commit của phiên khác trong cây thư mục. Đừng đụng vào chúng.

## 1. Hiện trạng (khảo sát ngày 2026-12-15)

| Nhóm | Số file | Dung lượng | Tình trạng |
|---|---|---|---|
| `engine.bundle.js` | 1 | 20 MB | esbuild đã gộp mọi module vào một scope và minify. Không có source map. Đo bằng parser ngày 2026-12-15: chuỗi 1,3 MB, mảng số (dáng, hoạt ảnh) 3,6 MB, **code đã minify khoảng 15 MB**. Có 14.328 câu lệnh cấp cao nhất, 9.135 hàm cấp cao nhất, **45.124 hàm tính cả arrow function**, 9,5 triệu node AST, 104 namespace, 71 export. (Ước tính cũ "90% là dữ liệu" là sai.) |
| Module JS minify từng file (`app.js`, `roster.js`, `view3d/**`, các chamber, doll…) | ~104 | ~1.3 MB | Mỗi file vẫn là một module riêng và tên export còn nguyên, chỉ tên biến cục bộ bị rút gọn. Dễ hơn engine nhiều. |
| Thư viện bên thứ ba | 2 | 0.8 MB | `vendor/three/three.bundle.js` (three.js r170), `rrweb-record.js` |
| File đã đọc được sẵn (có comment) | 46 | 2.2 MB | 39 file `adventure/*.js`, `style.css`, `phone.css`, `broadcast.css`, `looks/*.css`, `royale.html` |
| Dữ liệu và tài nguyên | ~20 | ~6 MB | `roster.json`, `legends.json`, `bosses.json`, `trainers.json`, `vote.json`, `roster-history.json`, `manifest.json`, `assets/`, `audio/` |

- **Cả 146 file JS trong vendor đều đang được nạp**, vì `src/adventure.html` nạp nguyên `/app.js` của web gốc. Không có file JS nào là thừa.
- **Một số file vendor đã bị che, không bao giờ được dùng:** `shiny.json`, `adventure/species.json` và `adventure/anims.json` bị bản trong `public/` thay thế, còn `royale.html` bị bản trong `src/` thay thế.
- **Các nơi đang ghép 3 lớp `src|dist` → `public` → `vendor/pixelmon-battle`:** [scripts/dev-server.js](../scripts/dev-server.js), [scripts/build-pages.js](../scripts/build-pages.js) và `android/app/build.gradle` (task `syncWeb` và `packWeb`).
- **Từ sau commit đầu, dự án đã sửa trực tiếp vào vendor:** 40 file đã bị sửa, gồm các patch `// PB …` trong engine. Việc chuyển đổi lấy **bản vendor hiện tại** làm gốc, nên các patch đi theo luôn.
- **Engine chạy tất định, nên có thể kiểm chứng tự động.** Engine dùng bộ sinh số ngẫu nhiên có seed (`a.rng`), không gọi `Math.random`, không dùng `eval` hay `new Function`, và có hàm `stateHash` (tên minify là `Qi2`) băm frame, tick, HP, vị trí x/y và trạng thái gục.

## 2. Cấu trúc đích

```
pixelmon-battle/
├── src/                      Mã nguồn duy nhất: đọc được, đặt tên rõ
│   ├── pages/                index.html, royale.html, adventure.html
│   ├── demo/                 Mã riêng của bản demo (main.js, royale.js, adventure.js, adventure-offline.js), lấy từ src/js
│   ├── game/                 app.js và các module giao diện: roster, ranks, tower, dojo, i18n, wiki…
│   ├── adventure/            adventure/*.js
│   ├── chambers/             chamber*, *rules, *room, roompaint*, lroom
│   ├── doll/                 doll, dolledit, dollstrip
│   ├── view3d/               view3d/**
│   ├── shared/               audio, controls, gmax, balance, polyfills, roundrect…
│   ├── lib/                  thư viện bên thứ ba giữ nguyên từng byte: three/, rrweb/
│   └── styles/               src/css, style.css, phone.css, broadcast.css, stream.css, looks/
├── engine/                   Engine (hướng C, mục 7). Dev server và build dựng /engine.bundle.js từ đây
│   ├── pb-ranked/            engine.bundle.js gốc của PB Ranked, giữ nguyên từng byte (build.js kiểm sha256)
│   ├── patches/              thay đổi của Pixelmon Battle: mỗi thư mục một patch (edits.js find/replace, prelude.js đọc được); index.js giữ thứ tự
│   └── build.js              ghép prelude + engine gốc đã áp patch
├── public/                   Tài nguyên tĩnh, phục vụ nguyên trạng, giữ đường dẫn URL như cũ
├── tests/                    so sánh AST, golden hash của engine, danh sách smoke test
├── tools/restructure/        script chuyển đổi và bảng đổi tên (đã xoá cùng vendor, commit `aff9e9681`)
├── scripts/                  dev-server, build, build-pages…
├── vendor/pixelmon-battle/   ĐÃ XOÁ ngày 2026-12-17 (commit `aff9e9681`); bản gốc còn trong lịch sử git
└── dist/                     kết quả build (bundle bằng esbuild)
```

three.js (r170) và rrweb là thư viện bên thứ ba. Giai đoạn 4 đặt chúng vào `src/lib/` và giữ nguyên từng byte. Chuyển sang gói npm là việc tối ưu, để ở giai đoạn 5.

## 3. Đường lui

| Mức | Cách lùi | Dùng được từ lúc nào |
|---|---|---|
| Toàn bộ | Tag git `pre-restructure` đặt trên commit trước khi bắt đầu. Mở bản cũ song song: `git worktree add ../pixelmon-battle-legacy pre-restructure`, rồi chạy `npm run dev` trong thư mục đó (đổi cổng nếu bản mới cũng đang chạy) | Luôn luôn |
| Một giai đoạn | Mỗi giai đoạn làm trên nhánh `restructure/<số>`, chỉ merge khi đã qua mọi bước kiểm chứng, merge xong gắn tag `restructure-<số>`. Lùi bằng `git revert` commit merge | Luôn luôn |
| Một file | Từ giai đoạn 1 đến 3, file đã chuyển nằm trong `src/` hoặc `public/` **ở đúng đường dẫn URL cũ**, nên lớp ghép hiện có tự che bản vendor. Lùi một file chỉ cần xoá bản mới, bản vendor tự được dùng lại. Không cần cơ chế mới | Đến hết giai đoạn 3 |
| Bản gốc nguyên vẹn | `vendor/pixelmon-battle/` không bị sửa cho đến khi xoá ở giai đoạn 6. Một test sẽ báo lỗi nếu `git diff` thấy vendor bị đổi; test này bỏ cùng lúc với vendor. Sau đó bản gốc chỉ còn trong lịch sử git. **Đã xoá ngày 2026-12-17**: xem lại bằng `git show cb1e45547:vendor/pixelmon-battle/<file>`, hoặc mở cả bản cũ bằng `git worktree add <thư mục> cb1e45547` | Từ giai đoạn 0 |

## 4. Cách đảm bảo giữ nguyên tính năng

Bốn phép kiểm đầu là kiểm bằng máy, chạy trong `npm test`. Giai đoạn 1–4 chỉ giữ lại thay đổi nào qua được phép kiểm tương ứng.

1. **So sánh AST**, dùng khi định dạng lại, đổi tên, thêm ghi chú. Parse bản cũ và bản mới, gán lại tên chuẩn cho mọi biến theo thứ tự xuất hiện, bỏ qua ghi chú, rồi so sánh. Trùng khớp nghĩa là chỉ có tên, định dạng và ghi chú thay đổi, hành vi giống 100%. Ngoại lệ là code đọc `fn.name` hoặc `toString()` của hàm: giai đoạn 0 sẽ rà danh sách này một lần.
2. **So sánh bundle**, dùng khi tách file, dời code giữa các file, đổi đường dẫn import, đổi tên export. Bundle bản mới bằng esbuild, rồi so AST (đã chuẩn hoá tên) với bản cũ. Với engine, bản cũ là chính `engine.bundle.js`. Với các module khác, bản cũ được bundle cùng cấu hình. Trùng khớp nghĩa là giống 100%. Nếu chỉ lệch ở các hàm phụ mà esbuild tự sinh (`__export`, `__esm`, do khác phiên bản esbuild), thì xem từng chỗ lệch bằng tay và ghi lý do vào commit.
3. **Golden hash của engine**, lớp kiểm thứ hai cho mọi thay đổi trong engine. Chạy một bộ trận có seed (đơn, đôi, Royale, Mega/G-Max, beam clash) trên engine vendor hiện tại, lưu `stateHash` sau mỗi tick. Mọi phiên bản sau phải tái tạo y hệt chuỗi hash đó.
4. **Dời file:** so hash nội dung. Bản mới phải giống từng byte với bản gốc.
5. **Smoke test kèm ảnh chụp trước/sau**, kiểm bằng tay. Đây là lớp cuối, bắt những gì máy không thấy (vẽ, âm thanh, cảm giác điều khiển). Danh sách nằm trong `tests/smoke.md` (giai đoạn 0 sẽ viết). Ảnh chụp bằng Chrome headless qua CDP. Các mục: trang chính, đấu bot, đội tự chọn có Mega/G-Max, Royale, Adventure (đi lại, bắt Pokémon, đấu trainer, lưu và tải), bật/tắt 3D, build APK, build Pages. Không được có lỗi nào trong console. Khi cần thì mở bản cũ chạy song song để so.
6. **Test viết trước khi sửa**, chỉ dùng ở giai đoạn 5 (tối ưu). Trước khi tách hoặc gộp một hàm, ghi lại đầu ra hiện tại của nó với một bộ input đại diện. Sau khi sửa, đầu ra phải giống hệt.

## 5. Các giai đoạn

Thời lượng ghi theo số phiên làm việc và chỉ là ước lượng thô.

### Giai đoạn 0: Lưới an toàn (xong, commit `1f0fedca4`)
Đã xong (2026-12-15):
- Tag `pre-restructure` trên `a788de361`. Patch beam/clash đã được commit sẵn ở `0f26343fc`.
- devDependencies `@babel/parser`, `@babel/traverse`, `@babel/generator`, `prettier`, cùng `.prettierrc`. Các lệnh mới: `npm test`, `npm run golden:record`, `npm run format`.
- `tests/equivalence/canonicalize.js`: so AST (4.1), kèm 9 nhóm test. Đã thử trên code thật: 145/145 file JS của vendor (trừ engine) cho cùng dạng chuẩn trước và sau Prettier.
- `tests/golden/`: chạy engine thật trong Chrome headless qua CDP (`tests/browser/`). 6 trận gồm đơn 3v3, Mega/G-Max, 6v6, Doubles, Tag team, Free-for-all. Hai lần ghi cho kết quả trùng khớp. Đã thử cố ý sửa 1 HP ở tick 300: test báo lệch đúng giây đó.
- `tools/restructure/migrated.json` và `tests/restructure/migrated.test.js`: mỗi file đã chuyển phải giữ nguyên bản vendor và vẫn tương đương bản mới.
- `tests/smoke.md` và `tests/smoke/capture.js` để chụp ảnh trước/sau ba trang chính.
- `scripts/dev-server.js` nhận cổng qua `PORT`, để test chạy song song với dev server đang mở.

Còn lại:
- **Bộ chuẩn hoá vẫn không chạy được trên cả engine** (parse 2,3 GB, duyệt cây vượt 4 GB heap). Hướng B tránh được: phần thân engine so từng byte, chỉ phần đầu nhỏ (prelude) so AST theo từng khai báo (`tools/restructure/verify-engine-patches.js`). Hướng A sẽ chỉ chuẩn hoá từng cụm nhỏ.
- `tools/restructure/convert.js`: định dạng, đổi tên, sửa import. Viết khi bắt đầu giai đoạn 2.
- ~~`scripts/build.js` build cả thư mục con trong `src/`~~: xong cùng engine B (chưa commit).

### Giai đoạn 1: Dời các file đã đọc được (xong 2026-12-15, chưa commit)
**Đã làm:** chép 63 file, giữ nguyên từng byte, mỗi file có một mục `bytes` trong `migrated.json`:
- `src/adventure/`: cả 42 file `adventure/*.js`. Ba file có dòng dữ liệu rất dài (`edits.js`, `earlytables.js`, `kit.js`) cũng chép luôn, sẽ định dạng lại ở giai đoạn 2.
- 7 file CSS: `src/style.css`, `phone.css`, `broadcast.css`, `stream.css`, `src/looks/*.css`.
- 14 file dữ liệu vào `public/`: 7 file JSON ở gốc, `assets/**`, `audio/**`, `adventure/audio/music.json`.

Bỏ qua 4 file vendor vốn đã bị che từ trước: `royale.html`, `shiny.json`, `adventure/anims.json`, `adventure/species.json`.

Đi kèm:
- `build.js` dựng cả các file ở gốc `src/`. Bản dist giờ minify thêm `adventure/*.js` và CSS; trước đây vendor được phục vụ nguyên văn.
- Thêm trạng thái `"changed"` trong `migrated.json` cho file đã chuyển và sau đó được sửa có chủ đích.
- `capture.js --dist` chụp ảnh bản build.

**Đã kiểm chứng:**
- dev server trả đúng byte cũ cho cả 63 URL;
- `npm test` 76/76;
- ảnh chụp builder, royale, adventure giống ảnh trước, ở cả dev lẫn dist;
- vào adventure, chọn File 1 rồi qua phần mở đầu: dev và dist giống hệt nhau, không có lỗi trang.

**Kế hoạch gốc:**
- Chép 39 file `adventure/*.js` vào `src/adventure/` và các file CSS đọc được vào `src/` theo đúng đường dẫn URL cũ.
- Chép dữ liệu và tài nguyên (`roster.json`, `legends.json`, `bosses.json`, `trainers.json`, `vote.json`, `roster-history.json`, `manifest.json`, `assets/`, `audio/`) vào `public/`, giữ đúng đường dẫn URL cũ.
- Bỏ qua các file vendor vốn đã bị che (mục 1).
- **Kiểm chứng:** hash nội dung giống hệt bản gốc, và smoke test.

Các file `adventure/*.js` đã đọc được, nhưng giai đoạn 2 vẫn đặt lại tên theo quy ước và bổ sung ghi chú cho chúng.

### Giai đoạn 2: Các module minify từng file và các file adventure (~143 file, 5–9 phiên)
**Đang làm (bắt đầu 2026-12-15).** Công cụ `tools/restructure/convert.js`, có test trong `tests/restructure/convert.test.js`, gồm ba lệnh:
- `format <path>`: chạy Prettier, viết `!0`/`!1` thành `true`/`false` và viết chuỗi bằng chính ký tự của nó (`'Pokémon ▲'` thay cho `'Pok\xE9mon \u25B2'`; template literal thì giữ nguyên vì phép so xét cả dạng thô), rồi đăng ký file trong `migrated.json` với check `ast`.
- `rename <path> <renames.json>`: đổi tên binding theo scope của Babel. Khoá dạng `"name"` hoặc `"line:name"`; nếu trên một dòng có nhiều binding cùng tên thì truyền một mảng tên. Công cụ đổi qua tên tạm trước nên kết quả không phụ thuộc thứ tự, và từ chối tên bị che hoặc trùng biến toàn cục.
- `check <path>`: chạy lại phép so dạng chuẩn, và báo chỗ khác nhau đầu tiên nếu có.

Mọi lệnh chỉ ghi file khi dạng chuẩn vẫn trùng bản vendor. Ghi chú thêm bằng tay rồi chạy `check`.

Không làm ở giai đoạn này: `rrweb-record.js` (thư viện bên thứ ba, giữ nguyên từng byte, sang `src/lib/` ở giai đoạn 4).

Lô 1–2 đã xong (22/101 module): polyfills, roundrect, skins, phrases, gmax, braille, league, fights, pick4hour, hilo, eventrec, backdrop, các file phòng (ice, rock, electric, dragon, mirror, gigas) và luật phòng (icerules, chamberrules, elekirules, dragorules). Đã kiểm `npm test` 103/103, ảnh chụp ở dev và dist, và phần mở đầu adventure ở dev và dist.

Lô 3 đã xong (34/101): balance, grid, helditems, mirrorrules, achievements, promo, ranks, move, buff1206, cuprules, view3d/colour, view3d/attackstyles. Đã kiểm `npm test` 116/116, `npm run build` (83 file khác của src/), ảnh chụp ở dev và dist, và phần mở đầu adventure ở dev và dist, không lỗi trang. Lưu ý: ở dev, `tests/smoke/capture.js` đôi khi chụp trước khi sprite và font tải xong (dev phục vụ file chưa nén); chờ thêm vài giây thì ảnh khớp dist.

Lô 4 đã xong (44/101): abilities, itemicons, shouts, cosmetics, bracketview, controls, roompaint, gigasrules, view3d/trainers, view3d/cards. Đã kiểm `npm test` 126/126, `npm run build` (93 file khác của src/), và không có lỗi trang ở builder, royale, adventure (dev và dist). Từ lô này không gửi ảnh chụp cho người dùng nữa vì tái cấu trúc không đổi giao diện; vẫn chạy kiểm tra lỗi trang tự động.

Mẹo khi đổi tên: khai báo class có hai binding (tên trong và ngoài class), nên truyền tên hai lần, ví dụ `et: ['Trainer3D', 'Trainer3D']`.

Lô 5 đã xong (49/101): i18n, audio, stream, dojo, view3d/shiny3d. Đã kiểm `npm test` 131/131, `npm run build` (98 file khác của src/), không có lỗi trang ở dev và dist.

Chú ý: đáp án các câu đố mà bản gốc cố ý giấu (ví dụ `KEYS` của phòng rồng là mã băm) thì ghi chú cũng không nói ra.

Lô 6 đã xong (52/101): broadcast, tickets, view3d/arenas/kit. Đã kiểm `npm test` 134/134, `npm run build` (101 file khác của src/), không có lỗi trang ở dev và dist. Ba module này không có trang nào trong `capture.js` mở tới, nên kiểm thêm trong trình duyệt: nạp cả ba (không lỗi), và chạy các hàm của kit (rngOf, noise2, Blocks có chia sector, Terrain, Shapes, smoothGround) với bản src và bản vendor gốc (nạp qua blob URL) trên dev và dist: kết quả trùng khớp.

Lô 7 đã xong (54/101): dollstrip, view3d/vfx. Đã kiểm `npm test` 136/136, `npm run build` (103 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, bản src so với bản vendor gốc (blob URL) trên dev và dist: `stripOf`/`armsOf` với 60 búp bê khác nhau, và `Vfx` (sprite mọi ô atlas, mọi loại mesh, trail, đèn, veil, cả ảnh atlas và noise): trùng khớp.

Lô 8 đã xong (58/101): roster, wiki, tower, multiwatch. Đã kiểm `npm test` 140/140, `npm run build` (107 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, bản src (nạp mới bằng `?probe`, vì module trang đã nạp có thể bị app thêm dữ liệu) so với bản vendor gốc (blob URL) trên dev và dist: roster (mọi giá trị export, và mọi hàm với từng loài, boss và một khóa không tồn tại) và wiki (cửa sổ Guide với từng mục): trùng khớp. tower và multiwatch là hàm tạo cần nhiều phụ thuộc của app, nên chỉ dựa vào kiểm tra AST. `lroom` được dời sang lô chamber vì nó nhập các chamber bằng đường dẫn tương đối.

Lô 9 đã xong (63/101): cả thư mục view3d/arenas (index, stadium, mtsilver, scenery, table; kit đã xong ở lô 6). Đã kiểm `npm test` 145/145, `npm run build` (112 file khác của src/), không có lỗi trang ở dev và dist. Các arena 3D chỉ hiện trong trận nên kiểm thêm trong trình duyệt: dựng cả 24 arena bằng bản src và bản vendor gốc (blob URL, nối import với nhau) trên dev và dist, so mọi object của scene (ma trận, geometry, instance, vật liệu, cả ảnh canvas) và kết quả trả về, trước và sau khi chạy update() qua nhiều frame: trùng khớp. Tên thuộc tính của đối tượng stage (R, B, G, D, DG, DC…) giữ nguyên vì table.js dùng chúng; ý nghĩa ghi ở ghi chú của makeScene.

Lô 10 đã xong (66/101): view3d/fx3d.js (Fx3D, vẽ particle 2D thành khối và sprite 3D), view3d/anim.js (Feel, Rig: chuyển động model 3D) và view3d/moves/kit.js (Kit: bộ công cụ của các chiêu 3D, TYPE, SHAPES). Đã kiểm `npm test` 148/148, `npm run build` (115 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, so bản src với bản vendor gốc (blob URL) trên dev và dist: Fx3D chạy 90 frame particle đủ mọi shape và cách gom nhóm, kèm light và beam (so dữ liệu instance từng frame và mọi lời gọi vfx); Kit gọi cả 64 method với 3 bộ đối số rồi chạy các hiệu ứng spawn qua 80 frame (so mọi lời gọi fx/vfx và giá trị trả về), kèm các hàm thuần; Feel và Rig chạy 260 frame trên 10 model 3D thật, bật và tắt MOTION (so mọi bone từng frame): trùng khớp. Lưu ý khi so: lần chạy đầu tiên trên một trang mới đôi khi lệch ở chữ số cuối của số thực (cả khi so src với chính nó), nên probe chạy một lượt khởi động trước.

Lô 11 đã xong (68/101): view3d/mons.js (Mon: model 3D của một Pokémon: tải, tô màu, viền toon, bản nhìn xuyên, tư thế mỗi frame, chân chạm đất) và view3d/moves/custom/rend.js (hiệu ứng 3D của Spacial Rend). Đã kiểm `npm test` 150/150, `npm run build` (117 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, so bản src với bản vendor gốc trên dev và dist (có lượt khởi động): Mon trên 12 model thật (có model sprite, không anim, sizePose, fix, lửa, lăn khi ngất, lún, shiny), kiểu thường và kiểu toon/shiny với MOTION, 240 frame mỗi model (so ma trận, bone, vật liệu, shader sau khi vá, điểm neo, dấu chân); các hook của Spacial Rend chạy trên Kit thật qua 3 kịch bản (trúng và đóng vết rách, trượt, kết thúc sớm): trùng khớp.

Lô 12 đã xong (70/101): chamber.js (phòng đẩy đá: vẽ phòng bằng pixel art, nhân vật đi, điều khiển bàn phím/tay cầm/nút cảm ứng, âm thanh, camera; các chamber khác dùng chung loadWalker, frameAt, paintPad, CHAMBER_CSS) và roompaint2.js (màu và hook vẽ của 4 phòng electric, dragon, steel, gigas; có ghi chú hợp đồng hook phía trên ROOMS2). Đã kiểm `npm test` 152/152, `npm run build` (119 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, so bản src với bản vendor gốc trên dev và dist (đồng hồ giả, Math.random cố định, có lượt khởi động): createChamber chơi 4 phòng (phòng đá thật, cửa sau, cầu thang và prefix, không đẩy được đá) bằng phím, cả restart và applyMoves, so từng điểm ảnh canvas, chữ, trạng thái và âm thanh; paintPad, frameAt, loadWalker, CHAMBER_CSS; roompaint2: chạy các chamber eleki, drago (thường và retry) và gigas (đủ 4 sảnh) của vendor, chỉ đổi roompaint2 giữa bản src và vendor: trùng khớp.

Lô 13 đã xong (72/101): icechamber.js (phòng băng trơn: trượt tới khi bị chặn, làm vỡ hết băng mỏng thì cửa ra mở, bước lên băng vỡ là rơi về chỗ xuất phát) và elekichamber.js (phòng Regieleki: các tấm đèn nối dây đồng, dẫm lên một tấm thì nó và các tấm nối với nó đổi trạng thái, sáng hết thì cửa ra mở; routeWires() đi dây trên lưới ô). Sửa luôn ghi chú sai trong chamber.js: tấm cửa sau chìm xuống chứ không trượt lên. Đã kiểm `npm test` 154/154, `npm run build` (121 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, so bản src với bản vendor gốc trên dev và dist (đồng hồ giả, Math.random cố định, có lượt khởi động): phòng băng thật, một phòng băng nhỏ và phòng điện thật, chơi bằng phím (cả giữ phím), look, restart, startOver, applyMoves có X, nút Restart và Leave; so từng điểm ảnh mọi canvas, chữ, moves, state, view và âm thanh: trùng khớp.

Lô 14 đã xong (74/101): mirrorchamber.js (phòng Registeel: tia sáng từ nguồn A, B dội qua gương, đâm vào gương thì cả nhóm gương xoay một phần tư; giai đoạn 1 thắp pha lê a, b, rồi gương chìm nhô lên, giai đoạn 2 thắp c, d để mở cửa) và dragochamber.js (phòng Regidrago: người chơi là con rắn, ăn ngọc để dài ra, lửa chỉ qua được với hệ phù hợp, tấm nén mở cổng, ô đôi phải phủ kín). Đã kiểm `npm test` 157/157, `npm run build` (123 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, so bản src với bản vendor gốc trên dev và dist (đồng hồ giả, Math.random cố định, có lượt khởi động): phòng gương thật, phòng rồng thật (đội hệ rồng và hệ thường) và phòng retry, chơi bằng phím (cả giữ phím), look, restart, startOver, applyMoves có X, nút Restart và Leave; so từng điểm ảnh mọi canvas, chữ, moves, state, view và âm thanh: trùng khớp.

Lô 15 đã xong (76/101), hết phần chamber: gigaschamber.js (phòng Regigigas: chuỗi sảnh, mỗi lần điều khiển một Regi, mỗi Regi một năng lực; 4 kiểu sảnh frost, prism, wyrm, throne) và lroom.js (mở phòng chamber khi server yêu cầu, gửi lời giải chamberSolve, nhận trả lời qua onChamber, ghi trace phím và chuột gửi theo đợt). Lỗi có sẵn trong code gốc, giữ nguyên và ghi trong comment: hiệu ứng xoay gương ở gigas không bao giờ hiện, vì step() lưu view.flips theo ô còn drawMirror() đọc theo số thứ tự gương. Đã kiểm `npm test` 159/159, `npm run build` (125 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, so bản src với bản vendor gốc trên dev và dist (đồng hồ giả, Date.now và Math.random cố định, có lượt khởi động): gigas từ cả 4 sảnh (phím, pick, restart, applyMoves có X, goto), lroom mở đủ 6 loại phòng (thêm rồng retry và một loại không có), phím, trả lời sai/đúng/khác key, đóng phòng, so cả trace đã gửi: trùng khớp.

Lô 16 đã xong (78/101): doll.js (doll của người chơi: các bộ phận bằng lưới pixel-art, bảng màu, cleanDoll kiểm tra doll, paintDoll vẽ hình 44 × 44; header mô tả đủ cấu trúc một doll) và dolledit.js (trình sửa doll: tab từng bộ phận, nút có hình xem trước, hàng ô màu, hình đi bộ động, ngẫu nhiên, lưu/xoá/huỷ; dollUrl, dollFaceOn). Đã kiểm `npm test` 161/161, `npm run build` (127 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, so bản src với bản vendor gốc trên dev và dist (Math.random cố định, có lượt khởi động): mọi dữ liệu export; cleanDoll, wornDoll, supOf, dollKey, dollArms, paintDoll (có và không có nền), paintDollStrip trên 70 doll (hợp lệ, sai, supporter, ngẫu nhiên); trình sửa doll bấm qua mọi tab, lựa chọn, ô màu, màu tự chọn, ngẫu nhiên, lưu, xoá, Escape, đóng; dollUrl, dollFaceOn: trùng khớp.

Lô 17 đã xong (80/101): view3d/moves/arch.js (bộ dựng chiêu theo dạng chiêu: after, aim, beam, buff, facing, focus, perp, roll, segment, show… mà các file custom dùng lại; header ghi rõ bảng dựng theo dạng chiêu trong table.js bị các chiêu custom ghi đè hết trong MOVES3D và không có trong MOVES3D_V2) và view3d/moves/custom/v2.js (bộ chiêu v2 dùng chung cho famA–famG: header, JSDoc, ghi chú từng chiêu; các export ball, ray, spires, fromOf không nơi nào import, giữ nguyên). Đã kiểm `npm test` 170/170, `npm run build` (129 file khác của src/), không có lỗi trang ở dev và dist. Kiểm thêm trong trình duyệt, so bản src với bản vendor gốc trên dev và dist (Math.random và đồng hồ cố định, có lượt khởi động): chạy từng chiêu như view3d/moves/index.js (start, 130 frame, hit ở frame 20/34/60, miss, end, các hook hide/keep/hideGround; 3 tình huống mỗi chiêu, ghi lại mọi lệnh fx/vfx): arch qua các file dùng nó (a, d, famD, famE: 133 chiêu), v2 trực tiếp (7 chiêu) và qua famA–famG (270 chiêu): trùng khớp, không lỗi.

Lô 18 đã xong (82/101): view3d/moves/custom/c.js và custom/f.js (mỗi file 35 chiêu 3D custom; header, JSDoc cho mọi helper, ghi chú từng chiêu; các chỗ code lạ của bản gốc ghi lại trong ghi chú). **Phát hiện:** cả 8 file custom a–h đều không được dùng. moves/index.js tra chiêu bằng `(env.blocks ? MOVES3D : MOVES3D_V2)[tên]`; MOVES3D_V2 không có a–h, còn trong MOVES3D thì famA–famG gộp sau và định nghĩa lại mọi chiêu của a–h (c: 35/35, f: 35/35, các file còn lại cũng 0 chiêu còn sống). Header của c.js và f.js đã ghi rõ điều này. Giai đoạn tối ưu có thể bỏ a–h (cùng bảng dựng theo dạng chiêu trong table.js), sau khi hỏi. Đã kiểm `npm test` 172/172, `npm run build` (131 file khác của src/), không có lỗi trang ở dev và dist. Probe trong trình duyệt chạy từng chiêu của c.js và f.js (35 + 35 chiêu, 3 tình huống mỗi chiêu) từ bản src và bản vendor trên dev và dist: trùng khớp, không lỗi.

Lô 19 đã xong (84/101): view3d/moves/custom/a.js (33 chiêu) và custom/b.js (35 chiêu). Header ghi rõ: v2, v2b và famA–famG định nghĩa lại mọi chiêu của hai file này trong MOVES3D, MOVES3D_V2 không có chúng, nên không chiêu nào được dùng. Các chỗ code lạ của bản gốc (biến không dùng, `!!!user.underground`, `addScaledVector(tilt, 0)`, ICE_WHITES…) được ghi lại trong ghi chú. Đã kiểm `npm test` 174/174, `npm run build` (133 file khác của src/), không có lỗi trang ở dev và dist. Probe trong trình duyệt chạy từng chiêu của a.js và b.js (33 + 35 chiêu, 3 tình huống mỗi chiêu) từ bản src và bản vendor trên dev và dist: trùng khớp, không lỗi.

Lô 20 đã xong (86/101): view3d/moves/custom/d.js (33 chiêu) và custom/e.js (35 chiêu). Header ghi rõ: famA–famG định nghĩa lại mọi chiêu của hai file này trong MOVES3D (v2 và v2b không trùng chiêu nào), MOVES3D_V2 không có chúng, nên không chiêu nào được dùng. Riêng d.js báo lỗi trong các hook tùy chọn bằng `console.warn` (mỗi lỗi một lần) thay vì nuốt lỗi; famD và famG cũng làm vậy. Các chỗ code lạ của bản gốc (biến không dùng, `.add(vec3(0, 0, 0))`, `kit.H(target) * 1`, Toxic Spikes thiếu `track`, bảng màu trùng nhau, `isGlow` không dùng…) được ghi lại trong ghi chú. Đã kiểm `npm test` 176/176, `npm run build` (135 file khác của src/), không có lỗi trang ở dev và dist. Probe trong trình duyệt chạy từng chiêu của d.js và e.js (33 + 35 chiêu, 3 tình huống mỗi chiêu) từ bản src và bản vendor trên dev và dist: trùng khớp, không lỗi.

Lô 21 đã xong (88/101): view3d/moves/custom/g.js (36 chiêu) và custom/h.js (35 chiêu). Header ghi rõ: famA–famG định nghĩa lại mọi chiêu của hai file này trong MOVES3D (v2 và v2b không trùng chiêu nào), MOVES3D_V2 không có chúng, nên không chiêu nào được dùng. Header cũng ghi helper nào giống hệt helper của file a–f (đã so bằng AST, bỏ ghi chú). Các chỗ code lạ của bản gốc (X_AXIS, UP, isGlow, stabSpike không dùng, biến không dùng, `SELF_DESTRUCT.fire` không phải hook…) được ghi lại trong ghi chú. Đã kiểm `npm test` 177/178, `npm run build` (137 file khác của src/), không có lỗi trang ở dev và dist. Test hỏng là golden của engine (trận doubles lệch từ tick 2520), do thay đổi chưa commit của phiên khác trong `engine/patches/`: test này chỉ nạp engine.bundle.js và roster.js, không nạp view3d. Probe trong trình duyệt chạy từng chiêu của g.js và h.js (36 + 35 chiêu, 3 tình huống mỗi chiêu) từ bản src và bản vendor trên dev và dist: trùng khớp, không lỗi.

Lô 22 đã xong (90/101): view3d/moves/custom/v2b.js (4 chiêu) và custom/famA.js (40 chiêu). Đây là hai file đầu tiên có chiêu thật sự được dùng trong game: table.js gộp chúng vào cả MOVES3D và MOVES3D_V2, và không file nào gộp sau định nghĩa lại các chiêu này. famG dùng `CUSTOM.Earthquake` của v2b làm Magnitude. famA dựng cả 40 chiêu bằng builder `blow`, và famH dùng `blow` cho 10 chiêu. **Lỗi của game, giữ nguyên và ghi trong ghi chú:** ở Megahorn (famA), `onHit` vẽ cái sừng lớn dưới mục tiêu một lần chứ không đặt trong `kit.spawn`, nên sừng chỉ hiện 1 khung hình. Ở Earthquake (v2b), các tảng đá dọc vết nứt chính chọn bên theo chỉ số chẵn/lẻ; khi bước nhảy là số chẵn thì tất cả trồi lên cùng một bên. Các chỗ code lạ khác (hằng và bảng màu không dùng, nhánh `'drain'` không bao giờ chạy, tùy chọn không có tác dụng…) cũng được ghi lại. **Sửa probe:** khi chạy `probe-moves.js --via famH.js`, 9 chiêu chém của famH lệch giữa bản src và bản vendor. Lệch cả khi server phục vụ cùng một bản vendor famA cho hai lần chạy, nên lỗi nằm ở probe. Nguyên nhân: các module dùng chung (famB–famG…) giữ trạng thái giữa các lần gọi, và trạng thái đó còn lại từ lần chạy src sang lần chạy vendor trong cùng một tab. Giờ mỗi bản chạy trong một tab mới, sau cùng một lượt khởi động. Sau khi sửa, lần đối chứng ra trùng khớp. Đã kiểm `npm test` 179/180 (vẫn là test golden hỏng do thay đổi engine của phiên khác), `npm run build` (139 file khác của src/), không có lỗi trang ở dev và dist. Probe chạy trên dev và dist: v2b trực tiếp và `--via famG.js` (41 chiêu), famA trực tiếp và `--via famH.js` (96 chiêu): trùng khớp, không lỗi.

Lô 23 đã xong (92/101): view3d/moves/custom/famB.js (35 chiêu cào, cắn, chém) và custom/famC.js (45 chiêu lao vào mục tiêu). Cả hai đều được dùng trong game. famB export claws, fangs, slice (famH gọi slice 8 lần, fangs 3 lần, claws 1 lần). famC dựng cả 45 chiêu bằng `charge`, và famH gọi `charge` 8 lần. famB giữ trạng thái cấp module: `swingCount` cho mỗi nhát chém một khóa vệt riêng, `furyCutterCombos` giữ combo Fury Cutter của từng người dùng giữa các lần dùng. Đây là nguồn gốc lỗi probe đã sửa ở lô 22. Các chỗ code lạ của bản gốc (tùy chọn `edge:` không ai đọc, biến và bảng màu không dùng, khóa vệt của drawWingBlades có thể trùng khóa của nhát chém trong trường hợp hiếm…) được ghi lại trong ghi chú. Đã kiểm `npm test` 181/182 (vẫn là test golden hỏng do engine của phiên khác), `npm run build` (141 file khác của src/), không có lỗi trang ở dev và dist. Có một lần kiểm trang dính lỗi `RING_COOLDOWN_TICKS` do `src/js/main.js` của phiên khác đang sửa dở; chạy lại sau khi phiên đó sửa xong (và build lại dist) thì sạch. Probe trên dev và dist: famB và famC, trực tiếp và `--via famH.js`, trùng khớp, không lỗi.

Lô 24 đã xong (94/101): view3d/moves/custom/famD.js (32 chiêu bắn đạn, builder hurl và volley) và custom/famE.js (35 chiêu tia, hơi thở, âm thanh, tâm linh; builder beam, waterBeam, breath, sound, mind, bolt). Cả hai đều được dùng trong game. famH là file duy nhất khác import helper của chúng: 13 export của famD và 9 export của famE. Các export còn lại không file nào import. Trạng thái được ghi chú: ở famD, `metronomeCalled` (WeakMap cấp module, đánh dấu người dùng mà Metronome đã gọi ra chiêu) và các map của trackBlobs/trackParticles trên use.data (giữ id cho từng viên đạn 2D qua các khung hình); ở famE, `segGrow` và `fronts` trên use.data. Các chỗ code lạ của bản gốc (helper và bảng màu không dùng, nhánh dự phòng không bao giờ chạy, seedAt đọc `arguments[8]`, Ancient Power có `fly: false` nên trail2 không bao giờ chạy…) được ghi lại trong ghi chú. Đã kiểm `npm test` 181/184: test golden hỏng như trước, và test các file đã dời báo `public/roster.json` không còn giống bản vendor. File đó do phiên khác sửa lúc 12:38, chưa commit, không phải của lô này. `npm run build` (143 file khác của src/), không có lỗi trang ở dev và dist. Probe trên dev và dist: famD và famE, trực tiếp và `--via famH.js`, trùng khớp, không lỗi.

Lô 25 đã xong (96/101): view3d/moves/custom/famF.js (42 chiêu tăng chỉ số, hồi máu, khiên, thời tiết; builder power, heal, dome, wall, weather) và custom/famG.js (41 chiêu trời, phun trào, bão, nổ; builder sky, erupt, storm, nova, sent). Cả hai đều được dùng trong game. famH import power, heal, wall, auraOf của famF và sky, erupt, storm, nova của famG. Các export còn lại (famF: chevrons, dome, weather; famG: ifTook, sent, took, wave) không file nào import. famG dùng `v2bMoves.Earthquake` làm Magnitude. Map `data.v0` của storm được ghi chú: nó nhớ điểm chân đầu tiên của từng hình 2D, để cột bão đi theo các hình đó. Các chỗ code lạ của bản gốc (helper và bảng màu không dùng, tham số không dùng, `data.g`/`data.R` của novaBurst không ai đọc, `core` và `centre` của dome là cùng một vector…) được ghi lại trong ghi chú. Đã kiểm `npm test` 186/186 (phiên khác đã commit phần engine và roster), `npm run build` (145 file khác của src/), không có lỗi trang ở dev và dist. Probe trên dev và dist: famF và famG, trực tiếp và `--via famH.js`, trùng khớp, không lỗi.

Lô 26 đã xong (99/101): view3d/moves/custom/famH.js (96 chiêu, gần như tất cả dựng bằng builder của famA–famG), moves/table.js và moves/index.js. famH.js do agent làm; table.js và index.js tôi tự làm vì nhỏ. **Phát hiện ở table.js:** bảng ARCH_MOVES (281 chiêu dựng từ arch.js) và a–h đều bị các file gộp sau định nghĩa lại hết. Vì vậy MOVES3D và MOVES3D_V2 có cùng 378 tên chiêu, mỗi tên lấy def từ cùng một file; chỉ thứ tự khóa khác nhau (đã kiểm bằng cách phân tích các file vendor). Nói cách khác, tùy chọn `moves3d: 'blocks'` không đổi chiêu nào được chơi, nhưng ARCH_MOVES vẫn được dựng khi nạp module. Giai đoạn tối ưu có thể bỏ ARCH_MOVES, a–h và một trong hai bảng, sau khi hỏi. **Lỗi của game, giữ nguyên và ghi trong ghi chú:** Zap Cannon và Dragon Tail (famH) chỉ vẽ trong `frame` qua `use.blobs`. Nhưng index.js chỉ điền blobs cho def có `track`, và chỉ lấy các hình 2D mà 3D che đi, trong khi hai def này đặt `hide: false` và không có `track`. Nên hai chiêu này không có hiệu ứng 3D nào. Một số chiêu của famH mượn hình của chiêu khác và bỏ qua bảng màu riêng (Weather Ball ra mặt trăng hồng của Moonblast, Present ra vỏ xanh của Focus Blast…); cũng đã ghi lại. **Probe mới:** `probe-moves-index.js` chạy Moves3D (index.js) qua một trận đấu dựng sẵn, với các def thật của cả hai bảng. Nó băm mọi lệnh vẽ của Kit, console.warn, các trường của use, count() và kết quả các bộ lọc skip ở mỗi khung hình. Có tùy chọn `--mutate` để tự kiểm probe: sửa bản vendor (linger 150 thành 149) thì probe báo DIFF. `probe-moves.js` khi chạy trên table.js giờ ghi lại mỗi mục lấy def từ file nào và thứ tự khóa của từng bảng (trước đây nó bỏ qua mọi def custom, nên phép so với table.js là vô nghĩa). Đã kiểm `npm test` 192/192, `npm run build` (148 file khác của src/), không có lỗi trang ở dev và dist. Probe trên dev và dist: famH, table.js (758 mục) và index.js đều trùng khớp, không lỗi.

Lô 27 đã xong (100/101): view3d/index.js (make3DView, 1931 dòng sau định dạng, 2457 dòng sau ghi chú). Agent làm: đổi tên 796/797 binding (import `MOTION` đã đúng tên export), thêm ghi chú đầu file, JSDoc cho make3DView liệt kê mọi option nó đọc, JSDoc cho từng hàm phụ. Ba dòng dài hơn 140 là GLSL trong template literal của shader sàn, không gói được. **Điểm lạ, giữ nguyên và ghi trong ghi chú:** ở `placeCamera`, `punch` chỉ quyết định có chạy khối rung hay không, còn độ rung chỉ dùng `shake`; với `opts.spread === false`, `updateSpread` dừng sớm nên `camFade` và `thruOn` không bao giờ được đặt; `drawDust` có màu dự phòng không bao giờ dùng; đoạn bụi theo bước chân và hàm lift3 đều lặp hai lần. Các option gỡ lỗi (`camOld`, `camTurn`, `camHook`, `warmCap`, `now`, `perCall`) không file nào truyền. **Probe mới:** `probe-view3d.js` chơi trận thật của engine (ba kịch bản golden: singles-3v3 camera chase scale 1, singles-mega-gmax camera broadcast scale 0.5 có đổi camera giữa trận, free-for-all dạng thẻ scale 0.5) qua make3DView. Mỗi khung nó lấy mẫu trận (frame, tick, stateHash); cứ 3 khung băm ảnh của still() (canvas 3D cộng lớp HUD 2D); cứ 10 khung lấy debug(), info(), steps, courtAt, steerDir, screenOf; cuối cùng gọi dispose(). Để ảnh WebGL lặp lại được, đã phải làm như sau (mỗi điều đều gặp thật khi viết): (1) mỗi trận của mỗi bản chạy trong một Chrome mới, vì dispose() cố ý làm mất context WebGL và sau vài lần như vậy Chrome chặn site tạo context mới ("Web page caused context loss and was blocked"); (2) trên GPU Intel của máy này, Chrome headless mất context của trận singles-3v3 (1920×1080) quanh tick 657 ở mọi lần chạy, rồi khôi phục vào lúc tùy giờ thật, nên trận đó chỉ chạy 640 tick, và probe dừng trận nếu mất context; (3) hai canvas 2D để CPU (`willReadFrequently`); (4) ảnh và model đang tải được chờ xong giữa hai khung; (5) cố định Math.random, performance.now, Date.now; (6) băm engine.bundle.js ở mỗi bản và báo nếu nó đổi giữa chừng. Các lần lệch "chỉ ở ảnh" lúc đầu là do session khác sửa patch engine 13 (ảnh chân dung HUD) đúng lúc probe chạy. `--self` (chạy bản vendor hai lần) cho SAME ở cả dev và dist; `--mutate "16774368,1.7|16774368,1.6"` (ánh nắng yếu đi) cho DIFF ở mọi ảnh. Đã kiểm `node convert.js check`, `npm test` 193/193, `npm run build` (149 file khác của src/), không có lỗi trang ở dev và dist (smoke và adventure-dive). Probe trên dist và dev: cả ba trận đều trùng khớp, không lỗi (trên dev, trận free-for-all phải chạy lại một lần vì engine đổi giữa hai bản). **Ghi nhận về môi trường, chưa kiểm trong game thật:** trận 3D 1080p có thể làm mất context WebGL trên GPU Intel UHD, ít nhất là trong Chrome headless.

Lô 28 đã xong (101/101): app.js, trang của site (10931 dòng sau định dạng, 13203 dòng sau ghi chú). Không tách file, lý do ở mục 0. Phần 1 đặt 649 tên cấp cao nhất. Phần 2: bốn agent theo vùng đặt 2863 tên cục bộ và viết 518 ghi chú. Tên còn ngắn chỉ là i, a/b, x/y, dx/dy, id, `_`, ms, `me` (người chơi) và `el`. **Điểm lạ, giữ nguyên và ghi trong ghi chú:** `unusedNoop` không ai gọi; `TURNED_VIEW_ENABLED = false` nên chế độ xoay cho điện thoại dựng đứng không bao giờ chạy; `DISCORD_ASK_AFTER` và `YOUTUBE_ASK_AFTER` là Infinity nên hai lời mời không bao giờ hiện; `GIMMICK_NOTE` vẫn ghi G-Max "coming later"; `gridHosts` duyệt một danh sách chỉ có một id; `renderVote` có `showRanked = false` nên luôn ẩn các đấu thủ đã "In ranked"; `renderControls` và `renderDoubleControls` gần như trùng nhau, các nút cấp độ luyện tập được dựng hai lần, đoạn nháy tiêu đề tab cũng lặp; `MAJOR_TRAINER` là bản sao của `MAJOR` trong ow.js; có các móc gỡ lỗi trên window (pbrGame, pb3d, __advBattle, __advQuit); `rpDragging` có được `stepReplay` đọc; `parseClockTime` đọc "130" thành 1:30. **Có thể là lỗi của game, chưa sửa (sẽ không sửa vì chỉ chạy online, xem mục 0):** ở `renderAccount`, cảnh báo của nút Sign out không bao giờ hiện; thông báo mastery ghi "reached" ở mọi lần thay đổi; `saveTeam` có thể đặt tên "(2) (2)"; số Pokémon bị bỏ mà `importTeam` báo có đếm cả loài lặp lại và loài không biết. **Code chết:** tham số `maxLevel` của `medalIcon` và tham số đầu của `renderFfaTable` không được dùng; khoá lưu `gridDone` được ghi mà không ai đọc; `replay.endedAt` và `looped: true` cũng không ai đọc; `hits` của `previewSetup` không dùng và `dummy` bị bỏ qua; `addPiece(true)` không ai gọi; kết quả của `frameSource()` không được dùng. **Sửa probe-app:** (1) bản dist đổi tên trình mở Adventure của demo thành `/js/adventure.min.js`, luật chặn cũ không bắt được, nên trang tự vào Adventure nếu server chào trong 30 s. Lần chạy đầu trên dist báo DIFF vì lẽ đó (bản src kịp, bản vendor thì không, do máy đang bận). Nay probe chặn cả hai tên. (2) Chrome chết giữa chừng làm probe chờ mãi (đã gặp hai lần). Nay mỗi bản có tối đa 6 phút. Đã kiểm `convert.js check` (same program), `npm test` 194/194, `npm run build` (150 file khác của src/), probe-app SAME ở dev và dist, smoke và adventure-dive không lỗi ở dev và dist.

Lô 29 đã xong: 42 file `adventure/*.js` được định dạng bằng Prettier, và mỗi file nay được kiểm bằng `ast` thay cho `bytes`. Tổng cộng 16.188 dòng thành 59.697 dòng; `paint.js` dài nhất vì code gốc dồn nhiều câu lệnh trên một dòng. **Không dùng `convert.js format` cho code viết tay:** lệnh đó in lại cây bằng Babel, làm mất chỗ xuống dòng của bản gốc, nên Prettier bung mọi object ra nhiều dòng (lần thử đầu cho 77.002 dòng, mỗi `{ kind, x, y, w, h }` thành 7 dòng). Vì vậy lô này chạy `npx prettier --write` thẳng trên văn bản gốc rồi `convert.js check` từng file; các mục `migrated.json` do lần thử đầu ghi (check `ast`) vẫn đúng nên được giữ. **Hai lỗi của công cụ, đã sửa (commit riêng, có test):** (1) `canonicalize.js` coi mọi biến cục bộ trong `export function …` là tên export, nên không chuẩn hoá chúng. Lỗi này chỉ làm phép so khắt khe hơn (từ chối đổi tên hợp lệ), không bao giờ cho qua thay đổi sai. File minify export qua `export { a as b }` nên 28 lô trước không gặp, còn `ow.js` thì nằm trọn trong một `export function`. (2) `renameBindings` in lại cây bằng Babel nên cũng làm bung object. Nay nó vẫn dùng phân tích scope của Babel và các phép chặn như cũ, nhưng chỉ viết lại các tên được đổi ngay trong văn bản gốc (dạng viết tắt giữ tên công khai: `{ a }` thành `{ a: count }`, `export { a }` thành `export { count as a }`), rồi chạy Prettier. Đã kiểm: `convert.js check` 42/42, `npm test` (193/194: golden test hỏng ở trận tag-team, vì engine dựng từ các patch mà phiên khác đang sửa dở; golden chỉ nạp engine.bundle.js và roster.js, không nạp file nào của lô), `npm run build`, smoke và adventure-dive không lỗi ở dev và dist.

Lô 30 đã xong: tên và ghi chú cho `adventure/*.js`. Đổi 38 file; `brand.js`, `dexentries.js`, `earlytables.js` và `edits.js` không cần sửa. Trước khi chia việc, người dẫn tự đặt tên cho 17 tên ngắn được dùng ở nhiều vùng (`paint.js`: `mk`→`makeCanvas`, `C`→`PALETTE`, `P`→`pieceByKind`, `TG`, `BW`, `E2`, `FG`, `FY`, `RM`, các biến ảnh của `paintMap`; `ow.js`: `cv`→`canvas`, `W`→`world`, `P`→`player`, và ghi chú gốc "or P" được sửa thành "or the player"; `menu.js`: `h`→`makeElement`). Sau đó 9 agent làm song song: `paint.js` chia 4 vùng (cắt ở dòng 4263, 8486, 12946 của bản đóng băng), `ow.js` chia 2 vùng (cắt ở mục "drawing", dòng 4016), và 3 nhóm file. Agent không được sửa ghi chú gốc, và giữ tên nào mà ghi chú gốc có nhắc tới. Mỗi agent vùng có danh sách các biến khai báo trong vùng nhưng dùng ở vùng khác (`keep.txt`) và không được đổi tên chúng. Khi ghép `paint.js`, một anchor của vùng 3 (`let wallBelow = 0;`) khớp 3 chỗ vì vùng 4 cũng dùng tên đó, nên được nới thêm phần đầu dòng kế tiếp. Kết quả: `paint.js` 3276 tên, 142 ghi chú; `ow.js` 1319 tên, 99 ghi chú (có JSDoc cho `createAdventureUI`, đối chiếu với app.js, và ghi chú ở mỗi tin nhắn `adv*` gửi server); `menu.js` 526; `maps.js` 224; các file còn lại vài chục mỗi file. Tên ngắn còn lại là toạ độ và chỉ số (x, y, X, Y, i, j, k, dx, dy, tx, ty…), w/h cạnh toạ độ khi vẽ, a/b khi so để sắp xếp, và những tên mà ghi chú gốc nhắc tới. **Code chết hoặc lạ, giữ nguyên và ghi trong ghi chú:** nhiều số hạng nhân với 0 hoặc điều kiện `&& false` không bao giờ đúng (`paint.js`: tượng rồng, góc dragonhall, cánh wyrmling, sườn mái dojo, `paintFenGym` coi ô ngoài bản đồ là trống, `drawBall`; `ow.js`: `(frame * 0) % 8` nên vạch của làn gió đứng yên không chạy; `logo.js`: `(j ? 0 : 0)`); `if (y % 8 < 8)` luôn đúng (cột điện); code nằm trong ghi chú từ bản gốc (cầu Glimmer Glade: tường thấp và mép sáng không bao giờ được vẽ, chỉ có dây thường xuân; mấu và đinh của cầu gỗ Sourmire); nhánh "rubble" của vũng nước trong hang không bao giờ chạy; `gnarlTree` đẩy cả đầu rễ vào `tips`, nên chùm lá và rêu Sourmire có thể mọc ở rễ (có vẻ không cố ý); `regionmap.js` tính `roofOf` mà không đọc; `daycare` tính `estimatedLevel` mà không hiện; `starterpick.js` có canvas `face` không bao giờ hiện; `rematch.js` gửi G-Max dưới dạng `kind: 'mega'` với `form: 'gmax'`; `menu.js` có bảng `STATS` thứ hai trong `createMenu` che bảng cùng tên ở ngoài; nhiều tham số không dùng (`camera(isFree)`, `dynItems(view)`, `baseLearnset(from, to)`, `ballMult(map)`, `resolve(room)` của kit.js, `fronds(top)`…). **Ghi chú gốc đã cũ, để nguyên:** `rematch.js` ghi "T: the trainer" nhưng tham số là `id`; ghi chú `hookDim` nằm trên `FROG_COL`; "Mistral Heights: a wind chime" nằm trên người tuyết; ghi chú của `halloffame.js` kể giai đoạn 0–2 nhưng code có giai đoạn 3. **Lưu ý:** đầu `kit.js` ghi là file do `export_game.py` sinh ra; công cụ đó không có trong repo, nhưng nếu sinh lại thì tên mới sẽ mất. Đã kiểm: `convert.js check` 42/42, số dòng ghi chú dài quá 140 ký tự giữ như bản gốc ở mọi file (một JSDoc mới của `paint.js` đã được gói lại), cùng các kiểm tra ghi trong commit.

**Giai đoạn 2 đã xong** (lô 1–30). Việc tiếp theo là giai đoạn 4.

**Kế hoạch gốc:**
- Đi từ lá lên gốc: trước là module dữ liệu và hằng số (abilities, phrases, gmax, ranks…), rồi `shared`, `chambers`, `doll`, `view3d`, `roster`, `adventure`, cuối cùng là `app.js`.
- **Với mỗi file:** định dạng lại, đặt tên, thêm ghi chú đầu file và JSDoc, đặt vào `src/` ở đúng URL cũ. Kiểm bằng so AST (4.1).
- **File lớn** (`app.js` 258 KB, `view3d/moves/custom/*`): tách thành nhiều file theo việc, chỉ cắt theo các khối code có sẵn, không viết lại. Kiểm bằng so bundle (4.2).
- Trong giai đoạn này tên export giữ nguyên, vì các module chưa chuyển vẫn import theo tên đó. Tên export chưa tốt thì ghi lại để đổi ở giai đoạn 4.
- **Kiểm chứng:** 4.1 hoặc 4.2 cho từng file, rồi smoke test cho phần liên quan.

### Giai đoạn 3: Engine (hướng C: B trước, A dần dần)
**3-B (xong 2026-12-15, chưa commit).** Engine gốc lấy từ `25b05fa89` vào `engine/pb-ranked/`. Năm commit đã sửa engine được tách thành 4 patch trong `engine/patches/` (01 đổi tên Asterra, 02 kích thước Pokémon, 03 gimmick theo đồ cầm, 04 beam/clash). Riêng `3ce670477` chỉ sửa ghi chú đầu file nên không thành patch. Công cụ tách: `tools/restructure/extract-engine-patches.js`, chỉ chạy một lần. Phần prelude (PB_SIZE, pbFit, pbGimmicks, pbSide, pbSeat…) đã viết lại dễ đọc, kèm JSDoc.
- Dev server dựng `/engine.bundle.js` từ `engine/` và tự dựng lại khi một file patch đổi. `npm run build` ghi `dist/engine.bundle.js`. APK và Pages lấy từ dist.
- `migrated.json` ghi `vendor/.../engine.bundle.js` là "superseded". Nếu file vendor bị sửa, dev server sẽ cảnh báo và test sẽ báo lỗi.
- **Đã kiểm chứng:**
  - thân engine giống bản vendor từng byte (20.959.110 ký tự), 8 khai báo ở phần đầu có cùng dạng chuẩn AST;
  - golden 6/6 trận khớp từng tick;
  - dist, dev server và preview đều phục vụ đúng engine dựng;
  - ảnh chụp builder, royale và adventure giống ảnh trước;
  - Prettier không đổi engine dựng ra (cùng sha256).
- **Sửa engine từ nay:** thêm hoặc sửa patch trong `engine/patches/`, không sửa `vendor/` và không sửa `engine/pb-ranked/`. Mỗi `find` phải xuất hiện đúng một lần, nếu không build sẽ báo lỗi.

**3-A (dần dần, mỗi cụm một lần, cần hỏi trước).** Khi cần sửa hay đọc phần nào của engine thì đặt tên cho cụm đó: namespace, nhóm hàm hoặc bảng dữ liệu. Cụm đó được viết lại thành module đọc được, kèm ghi chú và JSDoc, rồi đưa vào `engine/`. Cách ghép (patch thay thế hay module riêng) quyết định ở cụm đầu tiên. Kiểm chứng gồm golden, so AST riêng cụm đó, và smoke test.

### Giai đoạn 4: Sắp xếp thư mục (1–3 phiên)
Người dùng chọn (2026-12-17) làm giai đoạn này thành hai phần: **4a cắt vendor** trước, **4b sắp xếp thư mục** sau. 4b đụng `src/js/` và các file mà phiên khác đang sửa hằng ngày, nên phải hỏi lại trước khi bắt đầu.

**4b, các nhóm đã dời (2026-12-18).** Mỗi nhóm là một commit, kiểm bằng import từng module đã dời (dev và dist, cả cây import phải tải được), `npm test` (có golden), build, smoke test và `tests/smoke/adventure-battle.js` ở dev và dist, không lỗi trang:
- Nhóm 1 `e71e83edb`: `chambers/` (21 file chamber*, *room, *rules, roompaint*, lroom).
- Nhóm 2 `c961be554`: `doll/` (doll, dolledit, dollstrip).
- Nhóm 3 `1d1b4903d`: `online/` (11 module chỉ chạy khi có máy chủ: broadcast, stream, multiwatch, tickets, tower, bracketview, cuprules, promo, pick4hour, league, eventrec). Người dùng chọn tách thư mục này riêng khỏi `game/`.
- Nhóm 4 `bca5fd469`: `shared/` (10 module mà `src/js` cũng dùng: roster, audio, gmax, balance, abilities, helditems, itemicons, backdrop, controls, fights). Golden import `/shared/roster.js`.
- Nhóm 5 `e4808fb4c`: `game/` (app.js và 16 module chỉ nó dùng). `adventure.html` nạp `/game/app.js`.
- Nhóm 6 `29ed89bf3`: `styles/` (style.css, phone.css, looks/); broadcast.css và stream.css vào `online/`.
- README (`8beecf923`) có thêm các thư mục mới.
Cách đặt đường dẫn import: cùng thư mục thì dùng `./`, khác thư mục thì dùng đường dẫn gốc (`/shared/roster.js`). Kế hoạch cũ định đổi mọi import thành tương đối; việc đó đụng gần hết file mà không thêm lợi ích gì, vì build-pages đã tự đổi đường dẫn gốc, nên không làm. Cũng không làm `index.js` cho mỗi thư mục: khi không bundle, mỗi `index.js` chỉ thêm một lượt tải module. Không có tên export nào được ghi lại để đổi ở giai đoạn 2, nên 4b không đổi export. Ba trang HTML ở lại gốc `src/`, vì đường dẫn của chúng chính là địa chỉ của trang web.
- Nhóm 7 `b451f7bec`: người dùng chọn đổi `src/js` và `src/css` thành `src/demo/js` và `src/demo/css`. build.js dựng và trỏ tới `/demo/js/*.min.js`, `/demo/css/*.min.css`. Import trong code demo vẫn dùng đường dẫn gốc (`/demo/js/x.js`), vì build.js dựa vào dạng đó để đổi sang `.min.js`. Ghi chú nhắc `src/js/` trong test, view3d, build-pages và 5 patch engine được sửa theo; `docs/legend-moves-handoff.md` (của phiên khác, không lên git) cũng được sửa 2 đường dẫn.
- Hai thư viện `public/vendor/three/` và `public/rrweb-record.js` ở lại `public/` (người dùng chọn): chúng là file build sẵn, phục vụ nguyên trạng.
- Sau đó người dùng đổi tên `src/demo/` thành `src/offline/` (commit `272d438a2`), vì đây là game chính chơi offline chứ không phải bản thử. Đường dẫn: `/offline/js/…`, `/offline/css/…`. Phiên "Lugia skin riêng" đã được báo.
**4b đã xong.** Gốc `src/` còn 3 trang HTML và các thư mục adventure, chambers, doll, game, offline, online, shared, styles, view3d.

**4a đã xong (2026-12-17).** Hai thư viện `rrweb-record.js` và `vendor/three/three.bundle.js` được chép nguyên từng byte vào `public/` ở đúng đường dẫn cũ và ghi vào `migrated.json` (check `bytes`). Sau đó `vendor/pixelmon-battle` được bỏ khỏi các lớp ghép của `scripts/dev-server.js`, `scripts/build-pages.js` và `android/app/build.gradle`. Phép kiểm chính là `p4/shadowed.js` trong thư mục nháp: mọi file của vendor (171 file) đều có ở lớp trên (`src/` hoặc `public/` khi dev, `/engine.bundle.js` thì được dựng; `dist/` hoặc `public/` cho Pages và APK). Vì vendor là lớp thấp nhất, nó chưa từng thắng ở đường dẫn nào mà lớp trên có, nên bỏ nó đi thì mọi đường dẫn vẫn trả về đúng nội dung như cũ (kể cả danh sách tên cấp cao nhất mà build-pages dùng để đổi đường dẫn gốc). `scripts/animations-report.js` nay đọc `public/roster.json` và `public/assets/sprites/anims.json`, là bản game thật sự dùng; hai file này đã khác bản vendor (`changed`), nên lần chạy `npm run animations` tới sẽ cho báo cáo đúng hơn. README, ghi chú đầu `src/js/main.js` và `scripts/build.js` được sửa theo. Cảnh báo "file vendor bị sửa sau khi đã dời" của dev-server được giữ đến khi xoá vendor. Các công cụ so với bản gốc (`tools/restructure/`, `tests/restructure/`, `tests/equivalence/`) vẫn đọc vendor, và sẽ bỏ ở giai đoạn 6.

- Dời file vào cấu trúc đích ở mục 2. Đổi import gốc (`'/roster.js'`) thành import tương đối. Đổi các tên export đã ghi lại ở giai đoạn 2. Mỗi thư mục lớn có `index.js`.
- Đặt three.js và rrweb vào `src/lib/`, giữ nguyên từng byte.
- `build.js` vẫn chỉ minify từng file như hiện nay, không bundle, nên cách trình duyệt nạp module không đổi.
- Bỏ `vendor/pixelmon-battle` khỏi các lớp ghép trong `dev-server.js`, `build-pages.js` và `android/app/build.gradle`.
- **Kiểm kê ngày 2026-12-17:** mọi file của vendor đều đã có bản trong `src/` hoặc `public/`, trừ 3 file: `engine.bundle.js` (không còn được phục vụ: dev server dựng nó từ `engine/`, `dist/` có bản dựng sẵn), `rrweb-record.js` và `vendor/three/three.bundle.js` (hai thư viện này dời vào `src/lib/`). Những chỗ khác còn đọc vendor: `scripts/dev-server.js`, `scripts/build-pages.js`, `android/app/build.gradle`, `scripts/animations-report.js` (đọc `roster.json` và `assets/sprites/anims.json` của vendor, chuyển sang bản trong `src/` hoặc `public/`), README, ghi chú đầu `src/js/main.js`, và các công cụ so với bản gốc (`tools/restructure/`, `tests/restructure/`).
- Tuỳ chọn: gom các file JSON vào `public/data/` và sửa đường dẫn `fetch`. Nội dung file giống từng byte, trong code chỉ khác chuỗi đường dẫn.
- **Kiểm chứng:** so bundle (4.2) cho toàn bộ, golden hash, hash nội dung cho file dời, smoke test đầy đủ, build APK và build Pages. Từ giai đoạn này không còn lùi từng file được, chỉ lùi bằng git.

### Giai đoạn 5: Tối ưu để dễ bảo trì (nhiều phiên, chỉ làm khi bạn đồng ý)
Đến đây toàn bộ code đã đọc được, đã nằm đúng thư mục, và đã chứng minh là giống bản gốc 100%. Mọi thay đổi trong giai đoạn này đều là commit nhỏ, riêng lẻ, lùi được riêng.
- Tách hàm dài, thay số "magic" bằng hằng số có tên, tách luật game thành hàm thuần để test được.
- Gom code lặp, cả trong nhóm lẫn giữa các nhóm, vào `src/shared/`. Ví dụ `clamp01`, `ease`, `hash`, `rng` hiện đang được định nghĩa riêng trong chamber, view3d và engine.
- Bỏ code chết.
- Chuyển three.js và rrweb sang npm. Trước đó phải kiểm `three.bundle.js` có gồm addon nào ngoài bản chuẩn r170 hay không.
- Bundle bằng esbuild cho `dist/`, dùng code splitting để giữ các `import()` động. Chú ý `roster.js` dùng top-level await.
- **Kiểm chứng:** test viết trước khi sửa (4.6), golden hash, smoke test và ảnh chụp trước/sau.

### Giai đoạn 6: Dọn dẹp (1 phiên)
- Cập nhật README theo cấu trúc mới.
- **Xoá `vendor/pixelmon-battle/`.** Trước khi xoá, thử trong một git worktree riêng đã bỏ thư mục đó (không đổi tên trong cây làm việc chung, vì các phiên khác đang chạy game từ đó), rồi chạy `npm test`, golden, smoke test (dev và dist), adventure-dive, build Pages và build APK. Không được có lỗi trang hay yêu cầu 404 nào.
- Xoá `tools/restructure/` và `tests/restructure/` cùng lúc, vì chúng so code với bản trong vendor.

**Xoá vendor đã xong (2026-12-17, commit `aff9e9681`).** Người dùng chọn làm việc này ngay sau 4a, trước 4b. Commit được làm và kiểm trong một git worktree riêng (nhánh tạm `restructure/6-delete-vendor`, đã xoá), rồi cherry-pick sang `main`. Commit xoá `vendor/pixelmon-battle/`, `tools/restructure/`, `tests/restructure/` và cảnh báo `editedVendorCopies` của dev-server, sửa README, ghi chú đầu `scripts/build.js` và một câu trong `src/view3d/index.js`. Kết quả kiểm trong worktree:
- `npm test` 22/22, có golden. 175 test bớt đi chính là của `tests/restructure` (convert 7, migrated 167+).
- Build đạt. Smoke test dev và dist: cả ba trang sẵn sàng, không lỗi trang. adventure-dive dev và dist: không lỗi trang.
- 404 trong lúc chạy chỉ là các file chưa từng có trong vendor hay public: `assets/portraits/<số>g_Pain.png`, `<số>g_Determined.png` (chân dung G-Max) và `baked2/0746.json`. Game thử nạp các file này rồi tự dùng bản thay thế, nên đây là hành vi sẵn có, không phải do xoá vendor.
- Build Pages: 108.152 file, 857 MB, 80 file dời vào /pixelmon-battle/, giống hệt lần chạy trong cây chính. Có đủ hai thư viện.
- Build APK: BUILD SUCCESSFUL. Thư mục web có 27.080 file và pack.idx có 109.924 mục, giống hệt bản build trong cây chính. APK dựng mới nặng 1,47 GB, còn APK trong cây chính nặng 2,68 GB. Chênh lệch là do cây chính đóng gói tăng dần nên chỗ của pack.bin cũ còn nằm lại trong APK, nội dung không khác.
Sau đó, trong cây chính, dev server phục vụ đủ các trang, `app.js`, `roster.json` và hai thư viện (200), không còn in cảnh báo nào. `docs/code-style.md` (không lên git) được sửa câu nói về `// PB change`.
- Tuỳ chọn, cần quyết định riêng: gỡ các tính năng chỉ chạy online trong `app.js` (league, tickets, stream, broadcast, multiwatch, wiki, ghi rrweb).

**Khảo sát tính năng online (2026-12-18).** `app.js` chỉ chạy trong `adventure.html`. Trang này mở thẳng vào Adventure, còn `js/adventure-offline.js` thay socket bằng một máy chủ trong trang, máy chủ này bỏ qua mọi tin nhắn không bắt đầu bằng `adv`. Vì vậy sảnh online (ranked, phòng, cup, đăng nhập, bạn bè, hồ sơ, replay, bình chọn, Championship) và 10 module broadcast, stream, multiwatch, tickets, tower, bracketview, cuprules, promo, pick4hour, league, cùng `eventrec` và `rrweb`, **không bao giờ hiện ra**. Các module này chiếm khoảng 83 KB đã nén, cộng một phần trong 252 KB của app.js. Thứ duy nhất hiện ra mà hỏng là nút cờ "Report a problem" trong trận Adventure: bấm gửi thì form treo mãi. Người dùng chọn ẩn nút này (commit `3194e6485`, một luật trong `src/css/adventure.css`, có ảnh trước/sau). Phần online còn lại để nguyên, chỉ gỡ khi một việc khác đụng tới. Những phần chạy được offline thì giữ: "How battles work" và Guide (`wiki.js`), `shouts.js` (câu nói theo loài), dojo, hilo. Kiểm trận Adventure: `tests/smoke/adventure-battle.js` (mở `adventure.html?advdebug=1`, gửi `advSlot`, `advStarter`, `advEncounter` qua `__adv.send`, chụp màn hình trận, in các nút đang hiện và lỗi trang; `--dist` để chạy trên bản build). Dùng nó cùng smoke test khi làm 4b.

**Gỡ phần online (2026-12-18, xong).** Người dùng chọn "Chỉ gỡ online/ và chambers/": xoá các module, các móc của chúng trong `app.js` và phần CSS/HTML đi kèm. Code sảnh trong `app.js` vẫn giữ. Đã làm 8 nhóm, mỗi nhóm một commit sau khi qua đủ kiểm tra (lint so với baseline, npm test, build, smoke dev/dist, trận Adventure dev/dist, chạy thử offline):
- Nhóm 1 `400261c6f`: chambers/, eventrec, rrweb-record. Nhóm 2 `fca367235`: promo, pick4hour. Nhóm 3 `a53124835`: league. Nhóm 4 `a5c193def`: broadcast, stream. Nhóm 5 `bb7b550a9`: multiwatch. Nhóm 6 `b042cc2bc`: tickets. Nhóm 7 `9a60175be`: Battle Tower.
- Nhóm 8 `dc515aa07`: `cuprules.js` và `bracketview.js` phục vụ màn hình giải đấu của sảnh (vẫn giữ), nên người dùng chọn chuyển sang `src/game/` thay vì xoá. `src/online/` không còn. Lint giờ quét cả hai file này, thêm 5 cảnh báo cũ (hằng số kích thước không dùng trong bracketview), baseline đã cập nhật.
- Còn giữ có chủ đích: `:not(.tw-card)` trong `looks/broadcast.css` (đổi độ ưu tiên có thể đổi giao diện nút offline).

## 6. Rủi ro đã biết
- **Engine lớn hơn ước tính khoảng 7 lần** (khoảng 15 MB code, 45.124 hàm). Đặt tên bằng tay cho toàn bộ là không thực tế. Xem mục 7.
- **Một phiên khác vẫn sửa engine và `src/js/` hằng ngày.** Từ khi có 3-B, sửa `vendor/pixelmon-battle/engine.bundle.js` không còn tác dụng gì. Mọi thay đổi engine phải làm trong `engine/patches/`. Mỗi lần engine bị sửa có chủ đích thì phải ghi lại golden (`npm run golden:record`).
- **Tách engine thành nhiều file (3d)** có thể đổi thứ tự khởi tạo và gây lỗi TDZ. So bundle (4.2) sẽ báo ngay vì thứ tự code khác đi, và 3d làm theo từng cụm nhỏ.
- **So bundle có thể lệch ở các hàm phụ esbuild tự sinh**, nếu esbuild của dự án khác phiên bản esbuild đã build bản gốc. Giai đoạn 0 thử trước để biết mức lệch. Chỗ lệch nào cũng được xem bằng tay và ghi lý do.
- **Golden hash chỉ bảo đảm phần mô phỏng.** Phần vẽ và giao diện dựa vào so AST/bundle, rồi smoke test làm lớp cuối.
- **Giai đoạn 5 (tối ưu) không có phép kiểm tuyệt đối như so AST.** Mỗi lần sửa phải nhỏ, có test viết trước khi sửa, và là commit riêng để lùi riêng được.
- **Bản quyền:** đổi tên và sắp xếp lại không làm mã này thành mã của dự án. Repo đang tự deploy lên GitHub Pages công khai.

## 7. Làm engine tới đâu (đã chọn C ngày 2026-12-15)

Engine có khoảng 15 MB code minify và 45.124 hàm. Hành vi thì máy vẫn bảo đảm được 100% (so AST, golden hash), vì vậy khó khăn chỉ còn nằm ở **khối lượng việc đặt tên**.

| Hướng | Làm gì | Ưu | Nhược |
|---|---|---|---|
| **A. Đầy đủ** | Định dạng lại, tách dữ liệu, tách theo 104 namespace, rồi đặt tên toàn bộ. Phần lõi (mô phỏng, AI, gimmick) đặt tên tay cẩn thận. Phần nội dung (hiệu ứng chiêu, từng loài) đặt tên tự động theo khoá mà nó được đăng ký, có AI hỗ trợ hàng loạt. | Đạt đúng mục tiêu: engine đọc được hết. | Hàng chục phiên làm việc, tốn nhiều token. Tên do máy đặt cho phần nội dung chỉ ở mức "đủ hiểu". |
| **B. Engine là thư viện đóng** | Giữ `engine.bundle.js` nguyên bản trong `src/lib/engine/`. Các patch PB chuyển thành file đọc được, áp vào khi phục vụ hoặc build. Mọi phần khác chuyển đầy đủ như kế hoạch. | Nhanh. Cấu trúc thư mục chuyên nghiệp ngay. Vendor vẫn không còn dùng. | Bên trong engine vẫn khó đọc. |
| **C. B trước, A dần dần** | Làm B. Sau đó, mỗi khi cần sửa phần nào của engine thì tách và đặt tên cụm đó (kiểm bằng golden). | Có kết quả sớm. Công sức đổ vào đúng phần hay phải sửa. | Engine sẽ nửa đọc được, nửa chưa, trong thời gian dài. |
