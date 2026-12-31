# Pixelmon Battle

Game chơi offline: đấu với bot, Battle Royale và Asterra Adventure, chạy trên chính engine của game (`engine.bundle.js`). Có bản web (chạy bằng Node) và bản app Android (WebView).

## Yêu cầu

- Node.js 18 trở lên
- Android Studio (Android SDK 36) và JDK 17 trở lên: chỉ cần khi build APK, xem [Build APK](#build-apk)

## Lệnh

```bash
npm install        # cài esbuild (công cụ nén JS/CSS)
npm run dev        # chạy game từ src/ (mã dễ đọc)       → http://localhost:8765
npm run build      # nén src/ ra dist/ (.min.js, .min.css)
npm run preview    # build rồi chạy bản nén từ dist/      → http://localhost:8765
npm run animations # cập nhật mục "Hoạt ảnh của các loài" bên dưới
npm run pages      # dựng bản GitHub Pages vào _site/ (giống bản tự deploy)
npm run apk        # build APK Android → android/app/build/outputs/apk/debug/app-debug.apk
```

Bản web: https://vhn-dev.github.io/pixelmon-battle/. Mỗi lần push lên `main`, `.github/workflows/pages.yml` tự dựng lại và deploy (Settings → Pages → Source: GitHub Actions). GitHub Pages chỉ cho mỗi trang 1 GB, nên bản này:

- bỏ sprite shiny (`baked2/shiny/`, ~509 MB) và mô hình 3D (`models3d/`, ~221 MB): không có nút ✨, trận chỉ chạy 2D;
- đưa mọi đường dẫn gốc (`/assets/…`) vào thư mục con `/pixelmon-battle/`, chỉ trong `_site/`; mã trong repo vẫn giữ đường dẫn gốc.

## Build APK

```bash
npm run apk    # → android/app/build/outputs/apk/debug/app-debug.apk (~500 MB)
```

Lệnh này tự nén web rồi đóng gói vào APK, không cần build trước. Lệnh dành cho Windows; trên macOS/Linux thì chạy `cd android && ./gradlew assembleDebug`.

Máy mới cần cài một lần: `npm install`, Android Studio (cài thêm SDK Platform 36), JDK 17 trở lên, và đặt biến `ANDROID_HOME` trỏ tới thư mục SDK.

Cài lên điện thoại: chép file APK vào máy rồi mở. Nếu APK được build trên máy khác (khoá ký khác), nó sẽ không cài đè được bản cũ. Khi đó phải gỡ app cũ trước, và **gỡ app sẽ xoá save Adventure**.

## Cấu trúc thư mục

```
├── src/                   Mã của game: sửa ở đây
│   ├── index.html         Trang chính: chọn đội, chọn chế độ, vào trận
│   ├── royale.html        Battle Royale (bản chép trang của web, đọc đội từ trang chính)
│   ├── adventure.html     Asterra Adventure (bản chép trang chủ của web)
│   ├── game/              app.js (ứng dụng của web: màn hình trận, Adventure…) và các module chỉ nó dùng: i18n, wiki, dojo…
│   ├── shared/            Module mà code của trang chính cũng dùng: roster, audio, gmax, balance, controls…
│   ├── adventure/         Asterra Adventure: bản đồ, cốt truyện, hình vẽ, menu
│   ├── view3d/            Trận đấu 3D
│   ├── doll/              Trình tạo trainer
│   ├── styles/            CSS của web: style.css, phone.css, looks/ (các giao diện)
│   └── offline/           Code riêng của bản offline: trang chính, Royale, Adventure (khi build được nén thành bản .min)
│       ├── css/
│       │   ├── main.css   Giao diện riêng của trang chính
│       │   ├── royale.css
│       │   └── adventure.css
│       └── js/
│           ├── main.js    Logic trang chính: builder, đội bot, trận đấu, màn lật thẻ, thống kê
│           ├── royale.js  Logic Battle Royale
│           ├── adventure.js   Mở Adventure ngay khi vào trang
│           └── adventure-offline.js   Server Adventure giả lập trong trình duyệt (lưu vào localStorage): mở cả vùng Asterra (8 gym, Liên đoàn, huyền thoại, thú lang thang, Battle Frontier, DexNav, Move Relearner, bay tự do sau khi thắng Nhà vô địch, mọi sự kiện phụ)
│
├── public/                File tĩnh, phục vụ nguyên trạng theo đúng đường dẫn URL
│   ├── sprites/           Ảnh Pokémon cho builder
│   ├── shiny.json         Danh sách shiny (của web + phần game thêm)
│   ├── pokedex.json       Chiều cao, giới tính, nhóm trứng, tiến hoá trên mặt sau thẻ Pokémon
│   ├── adventure/         species.json, anims.json (của web + loài từ pmd-sprites) và tài nguyên Adventure
│   └── assets/ audio/ baked2/ models3d/ bundles/ fonts/ …   Tài nguyên game (ảnh, âm thanh, mô hình 3D…)
│
├── scripts/
│   ├── dev-server.js      Server phát triển (cổng 8765)
│   ├── build.js           Nén src/ → dist/
│   ├── make-logo.js       Vẽ logo pixel 32×32 → public/branding/logo_160.png và icon app Android
│   ├── animations-report.js  Liệt kê loài đủ / thiếu hoạt ảnh vào README
│   ├── import-pmd-variants.js  Nhập biến thể (đổi màu, giới tính…) từ SpriteCollab thành skin của loài đã có
│   └── build-pages.js     Dựng bản GitHub Pages → _site/
├── android/               App Android (WebView, đọc web từ assets của APK)
├── .github/workflows/pages.yml  Tự deploy GitHub Pages khi push lên main
├── dist/                  Kết quả build (tự sinh, không lên git)
├── _site/                 Bản GitHub Pages (tự sinh, không lên git)
└── docs/                  Tài liệu tham khảo, không lên git: my-web/ (mã nguồn web), pmd-sprites/
```

### Thứ tự phục vụ file

Mỗi URL được lấy từ thư mục đầu tiên có file đó:

1. `src/` (hoặc `dist/` khi preview và trong APK)
2. `public/`

Bản gốc của web (`vendor/pixelmon-battle/`) đã được xoá khi tái cấu trúc xong, và vẫn còn trong lịch sử git.
Không thấy ở đâu thì trả về 404: game chạy hoàn toàn offline, không tải gì từ mạng.

### Quy ước

- Chỉ sửa trong `src/`, không sửa `dist/`, vì thư mục này bị xoá và tạo lại mỗi lần build.
- Engine nạp file theo đường dẫn của web (`/assets/…`, `/audio/…`), nên các thư mục con trong `public/` phải giữ đúng tên như trên web.
- Trang của game dùng `/offline/css/…` và `/offline/js/…`; khi build, các đường dẫn này được đổi sang bản `.min`.

### Ghi công hình

- Phần lớn hình Pokémon bổ sung lấy từ [PMD SpriteCollab](https://sprites.pmdcollab.org) (tác giả ghi trong `tracker.json` của kho đó).
- Tornadus và Thundurus dạng Therian (`public/assets/sprites/0641-0001`, `0642-0001`): cắt từ bộ "PMD custom sprites" của [PowerCristal](https://www.deviantart.com/powercristal). Tác giả để "No License" trên DeviantArt.
- Cũng từ bộ của PowerCristal, cắt bằng `tools/sprites/powercristal.js`:
  - các hoạt ảnh của Stunfisk (`0618`), trừ Rotate (của SpriteCollab);
  - toàn bộ hình và ảnh chân dung của Crustle (`0558`), Amoonguss (`0591`) và Frillish (`0592`). Zebstrika (`0523`) và Bouffalant (`0626`) từng dùng bộ này, từ 2026-12-18 dùng lại bộ hình gốc của web;
  - Keldeo dạng Resolute (`0647-0001`) và hai skin của Mewtwo: Armored (`0150-0006`) và khoác áo choàng (`0150-0007`).
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Lugia và Shadow Lugia (`public/baked2/0249s`, `public/baked2/shiny/0249s`, `public/baked2/0249-0001s`, `public/assets/fx/lugia-smash.png`): cắt bằng `tools/sprites/lugia-smash.js` và `tools/sprites/lugia-smash-fx.js` từ "Lugia - Sprite sheet - Credits desc" của [XxAlexsmashxX](https://www.deviantart.com/xxalexsmashxx), đổi màu theo hình PMD của từng con. Tác giả ghi nguồn là bộ hình Pokémon Mystery Dungeon: Explorers of Time/Darkness trên The Spriters Resource và không ghi giấy phép. Lúc đứng, đi và bay Lugia vẫn dùng hình PMD. Các tư thế nhìn từ phía trước, dáng lao tới của cả hai con và hiệu ứng Shadow Blast (`public/assets/fx/shadow-lugia-smash.png`, `tools/sprites/shadow-lugia-smash-fx.js`) cắt từ "Shadow Lugia - Sprite sheet - Credits desc" của cùng tác giả. Cách làm, để nâng cấp Pokémon khác theo cùng cách: `docs/battle/nang-cap-pokemon.md` (chỉ có trên máy).
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Mewtwo, Shadow Mewtwo và các bản Mega (`public/baked2/0150s`, `0150-0001s` đến `0150-0004s`, `0150-0008s` cùng các bản trong `shiny/`, `public/assets/fx/mewtwo-smash.png`): cắt bằng `tools/sprites/mewtwo-smash.js`, `tools/sprites/mewtwo-megas.js` và `tools/sprites/mewtwo-smash-fx.js` từ ba tấm "Mewtwo", "Mewtwo - Addons" và "Shadow Mewtwo" ("Sprite sheet - Credits desc"), cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng, đi và bay Mewtwo vẫn dùng hình PMD.
- Bước đi của Mega Mewtwo X (`0150-0001`) và toàn bộ hình của hai skin Shadow Mega Mewtwo X (`0150-0004`) và Shadow Mega Mewtwo Y (`0150-0008`): `tools/sprites/mewtwo-megas.js` dựng từ các tấm trên. Phần các tấm đó không vẽ được tô lại từ bản Mega thường: lưng của X (Smogon Sprite Project), toàn thân của Y và hai ảnh chân dung (SpriteCollab).
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Talonflame (`public/baked2/0663s`, `public/baked2/shiny/0663s`, `public/assets/fx/talonflame-smash.png`): cắt bằng `tools/sprites/talonflame-smash.js` và `tools/sprites/talonflame-smash-fx.js` từ "Talonflame - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của nó. Lúc đứng, đi và bay Talonflame vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Pikachu, Pikachu cái và Pikachu Cosplay (`public/baked2/0025s`, `0025-fs`, `0025-0007s` cùng các bản trong `shiny/`, `public/assets/fx/pikachu-smash.png`): cắt bằng `tools/sprites/pikachu-smash.js` và `tools/sprites/pikachu-smash-fx.js` từ "Pikachu - Sprite sheet", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng và đi Pikachu vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Decidueye (`public/baked2/0724s`, `public/baked2/shiny/0724s`, `public/assets/fx/decidueye-smash.png`): cắt bằng `tools/sprites/decidueye-smash.js` và `tools/sprites/decidueye-smash-fx.js` từ "Decidueye - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của nó. Lúc đứng và đi Decidueye vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Blastoise, skin đổi màu của nó và Mega Blastoise (`public/baked2/0009s`, `0009-0004s`, `0009ms` cùng các bản trong `shiny/`, `public/assets/fx/blastoise-smash.png`): cắt bằng `tools/sprites/blastoise-smash.js` và `tools/sprites/blastoise-smash-fx.js` từ "Blastoise - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng và đi Blastoise vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Chandelure (`public/baked2/0609s`, `public/baked2/shiny/0609s`, `public/assets/fx/chandelure-smash.png`, bản lửa cam `chandelure-smash-shiny.png`): cắt bằng `tools/sprites/chandelure-smash.js` và `tools/sprites/chandelure-smash-fx.js` từ "Chandelure - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của nó. Lúc đứng và đi Chandelure vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Blaziken, Blaziken cái, skin Alternate của nó và Mega Blaziken (`public/baked2/0257s`, `0257-fs`, `0257-0002s`, `0257ms` cùng các bản trong `shiny/`, `public/assets/fx/blaziken-smash.png`): cắt bằng `tools/sprites/blaziken-smash.js` và `tools/sprites/blaziken-smash-fx.js` từ "Blaziken - Sprite sheet - Credits desc", cũng của XxAlexsmashxX (trên sheet ghi công thêm VVizard và Sprite_star0), đổi màu theo hình vốn có của từng con. Lúc đứng và đi Blaziken vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Fennekin (`public/baked2/0653s`, `public/baked2/shiny/0653s`, `public/assets/fx/fennekin-smash.png`): cắt bằng `tools/sprites/fennekin-smash.js` và `tools/sprites/fennekin-smash-fx.js` từ "Commission: Fennekin - Sprite sheet", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của nó. Lúc đứng và đi Fennekin vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Braixen (`public/baked2/0654s`, `public/baked2/shiny/0654s`, `public/assets/fx/braixen-smash.png`): cắt bằng `tools/sprites/braixen-smash.js` và `tools/sprites/braixen-smash-fx.js` từ "Braixen (RoA) - Sprite sheet", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của nó. Lúc đứng và đi Braixen vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Delphox và Mega Delphox (`public/baked2/0655s`, `0655ms` cùng các bản trong `shiny/`, `public/assets/fx/delphox-smash.png`): cắt bằng `tools/sprites/delphox-smash.js` và `tools/sprites/delphox-smash-fx.js` từ "Delphox - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng và đi Delphox vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Garchomp, Garchomp cái, skin Altcolor của cả hai và Mega Garchomp (`public/baked2/0445s`, `0445-fs`, `0445-0003s`, `0445-0003-fs`, `0445zs` cùng các bản trong `shiny/`, `public/assets/fx/garchomp-smash.png`): cắt bằng `tools/sprites/garchomp-smash.js` và `tools/sprites/garchomp-smash-fx.js` từ "Garchomp - Sprite sheet - Credits desc (RoA)", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Riêng con rồng ánh sáng của Dragon Rush do `garchomp-smash-fx.js` tự vẽ. Lúc đứng và đi Garchomp vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Gengar và Mega Gengar (`public/baked2/0094s`, `0094ms` cùng các bản trong `shiny/`, `public/assets/fx/gengar-smash.png`): cắt bằng `tools/sprites/gengar-smash.js` và `tools/sprites/gengar-smash-fx.js` từ "Gengar - Sprite sheet - Credits desc (RoA)", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng và đi Gengar vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Mawile và skin Altcolor (`public/baked2/0303s`, `0303-0003s` cùng các bản trong `shiny/`, `public/assets/fx/mawile-smash.png`; Mega Mawile dùng chung hiệu ứng): cắt bằng `tools/sprites/mawile-smash.js` và `tools/sprites/mawile-smash-fx.js` từ "Mawile - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng và đi Mawile vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Absol, skin Alternate của nó và tư thế thắng trận của Mega Absol (`public/baked2/0359s`, `0359-0004s`, `0359ms` cùng các bản trong `shiny/`, `public/assets/fx/absol-smash.png`): cắt bằng `tools/sprites/absol-smash.js` và `tools/sprites/absol-smash-fx.js` từ "Absol - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng và đi Absol vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Corviknight (`public/baked2/0823s` cùng bản trong `shiny/`, `public/assets/fx/corviknight-smash.png`): cắt bằng `tools/sprites/corviknight-smash.js` và `tools/sprites/corviknight-smash-fx.js` từ "Corviknight - Sprite sheet - Credits desc", cũng của XxAlexsmashxX (trên sheet còn ghi công anarlaurendil), đổi màu theo hình vốn có của nó. Lúc đứng, đi và bay Corviknight vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Gardevoir và Mega Gardevoir (`public/baked2/0282s`, `0282ms` cùng các bản trong `shiny/`, `public/assets/fx/gardevoir-smash.png`): cắt bằng `tools/sprites/gardevoir-smash.js` và `tools/sprites/gardevoir-smash-fx.js` từ hai tấm "Gardevoir - Sprite sheet - Credits desc" cũng của XxAlexsmashxX và hai tấm "Gardevoir sprite sheet - my versions" và "Gardevoir WIP 2" của PurpleShadow738, đổi màu theo hình vốn có của từng con. Lúc đứng và đi Gardevoir vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Typhlosion, skin Altcolor của nó và Typhlosion Hisui (`public/baked2/0157s`, `0157-0002s`, `0157hs` cùng các bản trong `shiny/`, `public/assets/fx/typhlosion-smash.png`): cắt bằng `tools/sprites/typhlosion-smash.js` và `tools/sprites/typhlosion-smash-fx.js` từ "Typhlosion - Sprite sheet - Credits desc" và "Typhlosion (Hisuian) - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng và đi chúng vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Zoroark (`public/baked2/0571s`, `public/baked2/shiny/0571s`, `public/assets/fx/zoroark-smash.png`), cả lúc nó hoá Raikou, Entei, Suicune và con búp bê: cắt bằng `tools/sprites/zoroark-smash.js` và `tools/sprites/zoroark-smash-fx.js` từ "Zoroark - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Zoroark. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hiệu ứng chiêu của Zeraora (`public/baked2/0807s`, `public/baked2/shiny/0807s`, `public/assets/fx/zeraora-smash.png`): cắt bằng `tools/sprites/zeraora-smash.js` và `tools/sprites/zeraora-smash-fx.js` từ "Zeraora - Sprite sheet - Credits desc" và "Zeraora new moveset - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Zeraora. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh và tư thế tung chiêu của Lucario và skin Alternate của nó (`public/baked2/0448s`, `public/baked2/shiny/0448s`, `public/baked2/0448-0003s`): cắt bằng `tools/sprites/lucario-smash.js` từ "Lucario ssf2 - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của từng con. Lúc đứng và đi chúng vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Iron Valiant (`public/baked2/1006s`, `public/baked2/shiny/1006s`, `public/assets/fx/iron-valiant-smash.png`): cắt bằng `tools/sprites/iron-valiant-smash.js` và `iron-valiant-smash-fx.js` từ "Iron Valiant - Sprite sheet - Credits desc", cũng của XxAlexsmashxX. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Tinkaton (`public/baked2/0959s`, `public/baked2/shiny/0959s`, `public/assets/fx/tinkaton-smash.png`): cắt bằng `tools/sprites/tinkaton-smash.js` và `tinkaton-smash-fx.js` từ "Tinkaton - Sprite sheet - Credits desc", cũng của XxAlexsmashxX. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Scolipede (`public/baked2/0545s`, `public/baked2/shiny/0545s`, `public/assets/fx/scolipede-smash.png`): cắt bằng `tools/sprites/scolipede-smash.js` và `scolipede-smash-fx.js` từ "Scolipede - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Scolipede. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Lopunny và Mega Lopunny (`public/baked2/0428s`, `public/baked2/0428ms`, hai bản shiny trong `public/baked2/shiny`, `public/assets/fx/lopunny-smash.png`): cắt bằng `tools/sprites/lopunny-smash.js` và `lopunny-smash-fx.js` từ "Lopunny - Sprite sheet - Credits desc" và "Lopunny (My version) - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Lopunny. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Meowscarada (`public/baked2/0908s`, `public/baked2/shiny/0908s`, `public/assets/fx/meowscarada-smash.png`): cắt bằng `tools/sprites/meowscarada-smash.js` và `meowscarada-smash-fx.js` từ "Meowscarada - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Meowscarada. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Incineroar (`public/baked2/0727s`, `public/baked2/shiny/0727s`, `public/assets/fx/incineroar-smash.png`): cắt bằng `tools/sprites/incineroar-smash.js` và `incineroar-smash-fx.js` từ "Incineroar - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Incineroar. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Luxray (`public/baked2/0405s`, `public/baked2/0405-0001s`, cùng hai bản trong `public/baked2/shiny`, và `public/assets/fx/luxray-smash.png`): cắt bằng `tools/sprites/luxray-smash.js` và `luxray-smash-fx.js` từ "Luxray - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Luxray. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Purrloin (`public/baked2/0509s`, `public/baked2/shiny/0509s`, `public/assets/fx/purrloin-smash.png`): cắt bằng `tools/sprites/purrloin-smash.js` và `purrloin-smash-fx.js` từ "Purrloin - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Purrloin. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Snorlax (`public/baked2/0143s`, `public/baked2/0143-0002s`, `public/baked2/shiny/0143s`, và `public/assets/fx/snorlax-smash.png`): cắt bằng `tools/sprites/snorlax-smash.js` và `snorlax-smash-fx.js` từ "Snorlax - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Snorlax. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Eevee (`public/baked2/0133s`, `public/baked2/0133-0002s`, `public/baked2/shiny/0133s`, và `public/assets/fx/eevee-smash.png`): cắt bằng `tools/sprites/eevee-smash.js` và `eevee-smash-fx.js` từ "Eevee - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Eevee. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Snivy (`public/baked2/0495s`, `public/baked2/shiny/0495s`, `public/assets/fx/snivy-smash.png`): cắt bằng `tools/sprites/snivy-smash.js` và `snivy-smash-fx.js` từ "Snivy - Sprite sheet - Credits desc", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Snivy. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Meowth Kanto và Alola (`public/baked2/0052s`, `public/baked2/0052-0001s`, cùng hai bản trong `public/baked2/shiny`, và `public/assets/fx/meowth-smash.png`): cắt bằng `tools/sprites/meowth-smash.js` và `meowth-smash-fx.js` từ "Meowth - Sprite sheet" và "Meowth (Alolan) - Sprite sheet", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Meowth. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Machamp (`public/baked2/0068s`, bản shiny trong `public/baked2/shiny`, và `public/assets/fx/machamp-smash.png`): cắt bằng `tools/sprites/machamp-smash.js` và `machamp-smash-fx.js` từ "Machamp - Sprite sheet" và "Machamp - New movements", cũng của XxAlexsmashxX, đổi màu theo hình vốn có của Machamp. Lúc đứng và đi nó vẫn dùng hình PMD.
- Tư thế đánh, tư thế tung chiêu và hình hiệu ứng của Reuniclus (`public/baked2/0579s`, `public/baked2/shiny/0579s`, `public/assets/fx/reuniclus-smash.png`): cắt bằng `tools/sprites/reuniclus-smash.js` và `reuniclus-smash-fx.js` từ "Reuniclus (RoA) - Sprite sheet - Credits desc", cũng của XxAlexsmashxX (trên sheet ghi hình vẽ của Inv3rted), đổi màu theo hình vốn có của Reuniclus. Lúc đứng và đi nó vẫn dùng hình PMD.
- Mọi hình của Gecqua: thân tám hướng (`public/assets/sprites/1032`, bản shiny `public/baked2/shiny/1032`), chân dung, ảnh thẻ và hiệu ứng chiêu (`public/assets/fx/gecqua-smash.png`), dựng và cắt bằng `tools/sprites/gecqua.js`, `gecqua-art.js` và `gecqua-smash-fx.js` từ "Gecqua - Sprite sheet - Credits desc", cũng của XxAlexsmashxX (trên sheet ghi hình vẽ của FelixBl0bDev). Sheet chỉ vẽ Gecqua nhìn nghiêng; các hướng còn lại, nét mặt quyết tâm và đau, và nhịp thở trên thẻ do các script trên tự vẽ thêm. Màu shiny lấy theo bộ màu đầu tiên trên sheet; màu shiny chính thức chưa được công bố.
- Lưỡi chém bằng nọc của Cross Poison và đám mây của Venom Drench cho Salazzle và Salandit (`public/assets/fx/salazzle-smash.png`): cắt bằng `tools/sprites/salazzle-smash-fx.js` từ một sheet kiểu Smash của XxAlexsmashxX và Teal Phoenix trên DeviantArt (`dlld76f`). Sheet vẽ một nhân vật không phải Pokémon nên chỉ lấy hiệu ứng; đám mây đổi từ xám sang tím.
- Tư thế đánh của Groudon nguyên thủy và Kyogre nguyên thủy (`public/baked2/0383-0001s`, `0382-0001s` cùng các bản trong `shiny/`): cắt bằng `tools/sprites/weather-trio-poses.js` từ "Groudon Primigenio" và "Kyogre Primigenio" của Jhony Ryu ([jhony-rex](https://www.deviantart.com/jhony-rex) trên DeviantArt), đổi màu theo hình vốn có của chúng. Lúc đứng và đi vẫn là hình PMD. Dáng ra đòn của Mega Rayquaza vẽ theo mẫu "Mega Rayquaza" cũng của tác giả này, không cắt hình.
- Cột nước bắn lên và vệt nước sau chân trên các sàn đấu (`public/assets/fx/water-splash.png`, cắt và đổi màu bằng `tools/sprites/water-splash.js`): từ "Blastoise - Sprite sheet - Credits desc", cũng của XxAlexsmashxX.
- Các hoạt ảnh đánh của Raging Bolt (`1021`), Gouging Fire (`1020`, kể cả Walk) và Mega Sceptile (`0254-0001`, lấy từ bộ `0254m`): hình gốc của web. Tấm shiny của chúng tô bằng `tools/sprites/shiny-sheets.js`, theo màu của các tấm shiny đã có. Chóp mào và bàn chân sau bị cắt cụt, màu mào và các mảng trắng bị thủng của Gouging Fire được vá bằng `tools/sprites/gouging-fire.js`; ngực, mào và móng trắng cùng bàn chân bị cắt của Raging Bolt bằng `tools/sprites/raging-bolt.js`, đều theo hình Idle của chúng. Tấm `public/baked2/1020/` và `1021/` được nướng (`bakeSheet` trong `tools/sprites/sheets.js`) từ các tấm đã vá này, không lấy bản baked2 của web.
- Attack, Kick, Charge, Shoot, Hop, Hurt và Sleep của Mega Hawlucha (`0701-0001`): chưa ai vẽ, `tools/sprites/mega-hawlucha.js` dựng từ các khung Idle của chính nó (SpriteCollab), theo chuyển động của Hawlucha thường.
- Dáng bay uốn lượn của Rayquaza (Fly và Front trong `0384`, Front trong `0384-0002` và Mega `0384-0001`, cả bản shiny): đầu, cổ, cổ áo và tay cắt từ Idle, Attack và Shoot của SpriteCollab (tấm PMD Red/Blue), đầu lúc bay xoay cho thẳng hàng với cổ, thân dài phía sau vẽ bằng mã theo đúng nét của tấm đó; của Mega thì lông hàm, tay, râu và dải đuôi cũng vẽ bằng mã, theo phim: `tools/sprites/rayquaza-flight.js` và `engine/patches/84-rayquaza-flight`.
- Hover của Emolga (`0587`): chưa ai vẽ, `tools/sprites/emolga-glide.js` vẽ màng dang rộng lên khung Idle của chính nó (SpriteCollab).
- Hoạt ảnh trận của 13 bộ hình mà SpriteCollab mới vẽ tư thế đứng (Aromatisse, Toucannon, Copperajah, Dolliv, Grafaiai, Toedscool, Iron Treads, Ting-Lu, Charizard và Alcremie Gigantamax, hai bản Mega Chimecho, Mega Scrafty): `tools/sprites/idle-only.js` dựng từ chính tư thế đó.
- 15 loài, 7 Mega, 4 dạng Tera của Ogerpon, 19 dạng Gigantamax, 8 Pikachu đội mũ, Necrozma Dusk Mane và Dawn Wings, Calyrex Ice Rider và Shadow Rider, Darmanitan Galar Zen, Terapagos Stellar, Stunfisk Galar, Oinkologne cái, Gimmighoul rương, 3 màu Squawkabilly, 4 bộ đồ của Pikachu, 8 kiểu lông của Furfrou, Zarude Dada, Dudunsparce ba khúc (danh sách: `tools/sprites/showdown.js`): hình trước và hình lưng của [Smogon Sprite Project](https://www.smogon.com/forums/threads/smogon-sprite-project.3647722/), lấy từ [Pokémon Showdown](https://play.pokemonshowdown.com/sprites/). Các hoạ sĩ cho dùng miễn phí nếu không kiếm tiền và có ghi công. `tools/sprites/showdown.js` dựng các hoạt ảnh trận từ đó. Ảnh chân dung của chúng lấy từ SpriteCollab; dạng Gigantamax nào ở đó chưa có thì dùng ảnh của dạng thường.
- Hình trước, hình lưng và bản shiny của 17 Mega: Victreebel (`0071-0001`), Starmie (`0121-0001`), Feraligatr (`0160-0001`), Lucario Z (`0448-0002`), Heatran (`0485-0001`), Emboar (`0500-0001`), Scolipede (`0545-0001`), Golurk (`0623-0001`), Chesnaught (`0652-0001`), Pyroar (`0668-0001`), Meowstic (`0678-0001`), Malamar (`0687-0001`), Magearna (`0801-0002`), Magearna màu gốc (`0801-0003`), Scovillain (`0952-0001`), Glimmora (`0970-0001`), Baxcalibur (`0998-0001`): của [DoveKyle](https://x.com/DoveKyle) ([kyledovey](https://github.com/kyledovey) trên GitHub), lấy từ [PokeAPI/sprites](https://github.com/PokeAPI/sprites/pull/236), cho dùng tự do nếu ghi công. `tools/sprites/showdown.js` dựng các hoạt ảnh trận từ đó.
- Mega Tatsugiri Stretchy (`0978-0004`) và Droopy (`0978-0005`): chưa ai vẽ, `tools/sprites/tatsugiri-megas.js` tô lại Mega Tatsugiri Curly của SpriteCollab (`0978-0003`) theo màu trong Pokémon HOME.
- Mega Chandelure (`0609-0001`), Mega Meganium (`0154-0001`) và Brambleghast (`0947`): hình trước, hình lưng và bản shiny của [Ghasty001](https://github.com/Ghasty001/Animated_sprites_by_Ghasty001), cho dùng tự do nếu ghi công. Mega Chandelure do Ghasty001 vẽ hoàn toàn; mặt trước của Mega Meganium vẽ từ hình gốc của kiriaura (DeviantArt); Brambleghast vẽ từ hình gốc của KingOfThe-X-Roads (Smogon Sprite Project). `tools/sprites/showdown.js` dựng các hoạt ảnh trận từ đó.
- Hình của Throh (`0538`) từ "Thorh - PMD custom sprites" của [PowerCristal](https://www.deviantart.com/powercristal), của Mega Ampharos (`0181-0001`) từ "Mega Ampharos Sprite" của [SnazThePMUGuy](https://www.deviantart.com/snazthepmuguy) (sửa từ hình Ampharos trên [The Spriters Resource](https://www.spriters-resource.com)), và của Grimmsnarl Gigantamax (`0861-0001`) từ "PMD - Gigantamax Grimmsnarl Sprites" của [P1nkKecleon](https://www.deviantart.com/p1nkkecleon), đều trên DeviantArt: `tools/sprites/fan-sheets.js` cắt và dựng các hoạt ảnh trận còn thiếu, tấm shiny đổi màu từ hình thường.
- Hình PMD của tám loài, chưa có trong SpriteCollab: Simisear (`0514`) của butchcats; Blitzle (`0522`) của Pokejavi và PowerCristal; Tirtouga (`0564`) của Pokejavi và Soulja; Shelmet (`0616`) của Pokejavi; Squawkabilly xanh lá (`0931`) của Pokejavi và pi; Mabosstiff (`0943`) của Gust và DavKriz; Flamigo (`0973`) của pi; Okidogi (`1014`) của JaiFain. Lấy qua bản mod [Vivid Worlds](https://github.com/poooooby/wilds-of-hoenn/releases) (từ Discord của PMDCollab, giấy phép CC BY-NC 4.0), tám hướng của Okidogi lấy từ [Pokémon Auto Chess](https://github.com/keldaanCommunity/pokemonAutoChess). `tools/sprites/vivid-worlds.js` cắt và dựng các hoạt ảnh trận còn thiếu.
- Ảnh chân dung Determined của Nidorino: [koshechkazlatovlaska](https://www.deviantart.com/koshechkazlatovlaska); ba ảnh chân dung của Linoone: [HeartTheGlaceon](https://www.deviantart.com/hearttheglaceon) (`tools/sprites/fan-portraits.js`).
- Coalossal (`0839`) và Mega của Scizor (`0212-0001`), Abomasnow (`0460-0001`), Pidgeot (`0018-0001`), Staraptor (`0398-0001`), Barbaracle (`0689-0001`): hình gốc của web, tấm shiny tô bằng `tools/sprites/site-sheets.js` theo màu shiny của Pokémon Showdown.
- Hai dạng Gigantamax của Urshifu, Single Strike (`0892-0002`) và Rapid Strike (`0892-0003`): hình gốc của web, tấm shiny cũng tô bằng `tools/sprites/site-sheets.js`.
- Ảnh động trên thẻ lúc vào trận và lúc chọn Pokémon ra thay (`public/assets/cards`, tải bằng `tools/sprites/card-art.js`; hình G-Max là hình tĩnh, nhịp thở và mây đỏ do trang vẽ): hình trước của Pokémon Black/White cho thế hệ 1–5, hình cùng kiểu của Smogon Sprite Project cho các thế hệ sau, lấy từ [Pokémon Showdown](https://play.pokemonshowdown.com/sprites/); dạng nào ở đó không có thì lấy từ kho [PokeAPI/sprites](https://github.com/PokeAPI/sprites).
- 6 sàn đấu Grass Stadium, Forest Clearing, Seaside Deck, Volcanic Crater, Frozen Rink và Unown Ruins (`public/assets/arena/poke2darena`): hình của [poke2darena.com](https://poke2darena.com), dùng với sự cho phép của họ.
- 18 biểu tượng hệ trên thẻ Pokémon (`public/assets/types`): [partywhale/pokemon-type-icons](https://github.com/partywhale/pokemon-type-icons), © 2022 James Watkins, giấy phép MIT (kèm trong thư mục).
- Hình vật phẩm (`public/assets/items`, cắt bằng `tools/sprites/item-icons.js`): tấm hình vật phẩm và các hình rời của [Pokémon Showdown](https://play.pokemonshowdown.com/sprites/itemicons-sheet.png); Black Augurite, Peat Block, hai Scroll, Gimmighoul Coin, Leader's Crest, Dynamax Band và Key Stone từ [PokeAPI/sprites](https://github.com/PokeAPI/sprites). Các hình này là của Nintendo và Game Freak. Field Hourglass, vật phẩm riêng của web, dựng từ hình vẽ trong túi đồ Adventure.
- Chiều cao, tỉ lệ giới tính, nhóm trứng, chuỗi tiến hoá, vật phẩm tiến hoá và đá Mega trên mặt sau thẻ (`public/pokedex.json`): tạo bằng `tools/species/make-pokedex.js` từ dữ liệu của [Pokémon Showdown](https://github.com/smogon/pokemon-showdown), giấy phép MIT.

### Tham số hữu ích khi thử

- `/?debug=1`: mở `window.__game` cho test
- `/adventure.html?advdebug=1`: mở `window.__adv` và `window.__advBattle`

<!-- animations:start -->
## Hoạt ảnh của các loài

> Phần này do `npm run animations` sinh ra (2026-12-31), đừng sửa tay.

Khi đánh, engine dùng 11 hoạt ảnh: `Idle`, `Walk`, `Attack`, `Shoot`, `Charge`, `Swing`, `Double`, `Hop`, `Rotate`, `Hurt`, `Sleep`. Loài thiếu hoạt ảnh nào thì game dùng tạm hoạt ảnh khác (vd. `Attack` thay cho `Shoot`), nên vẫn đánh được nhưng động tác ít đa dạng hơn.
Loài không có mô hình 3D thì trận có nó chỉ chạy 2D. "Web" là các loài có sẵn trên web; "pmd-sprites" là các loài, dạng và skin bổ sung từ `docs/pmd-sprites`.

| Nhóm | Số bộ hình | Đủ 11 hoạt ảnh | Thiếu | Có mô hình 3D |
|---|---:|---:|---:|---:|
| Web: đấu hạng | 337 | 287 | 50 | 235 |
| Web: Adventure | 224 | 191 | 33 | 0 |
| pmd-sprites: loài | 483 | 414 | 69 | 14 |
| pmd-sprites: dạng | 233 | 183 | 50 | 0 |
| pmd-sprites: skin | 592 | 502 | 90 | 1 |

Bổ sung hoạt ảnh cho một loài: chép các tấm `<Tên>-Anim.png`, `<Tên>-Shadow.png`, `<Tên>-Offsets.png` (theo định dạng SpriteCollab) vào `public/assets/sprites/<dex>/`, thêm mục tương ứng vào `AnimData.xml` và vào `public/adventure/anims.json` (loài của web: `public/assets/sprites/anims.json`), rồi chạy lại `npm run animations`.

<details><summary>Thiếu hoạt ảnh (292)</summary>

| Tên | Dex | Nhóm | Thiếu | 3D |
|---|---|---|---|:-:|
| Beedrill | 0015 | Web: đấu hạng | Idle |  |
| Bouffalant | 0626 | Web: đấu hạng | Shoot, Swing, Double, Hop, Rotate |  |
| Brute Bonnet | 0986 | Web: đấu hạng | Swing, Double |  |
| Carracosta | 0565 | Web: đấu hạng | Rotate | ✓ |
| Clefable | 0036 | Web: đấu hạng | Shoot | ✓ |
| Coalossal | 0839 | Web: đấu hạng | Rotate |  |
| Comfey | 0764 | Web: đấu hạng | Shoot | ✓ |
| Dodrio | 0085 | Web: đấu hạng | Shoot | ✓ |
| Dracovish | 0882 | Web: đấu hạng | Shoot |  |
| Dragonair | 0148 | Web: đấu hạng | Idle | ✓ |
| Dugtrio | 0051 | Web: đấu hạng | Shoot | ✓ |
| Duraludon | 0884 | Web: đấu hạng | Shoot | ✓ |
| Electrode | 0101 | Web: đấu hạng | Shoot |  |
| Espathra | 0956 | Web: đấu hạng | Shoot, Swing, Double, Hop, Rotate |  |
| Fezandipiti | 1016 | Web: đấu hạng | Shoot |  |
| Gardevoir | 0282 | Web: đấu hạng | Shoot | ✓ |
| Golisopod | 0768 | Web: đấu hạng | Shoot | ✓ |
| Golurk | 0623 | Web: đấu hạng | Shoot | ✓ |
| Gouging Fire | 1020 | Web: đấu hạng | Sleep |  |
| Great Tusk | 0984 | Web: đấu hạng | Shoot |  |
| Grimmsnarl | 0861 | Web: đấu hạng | Shoot |  |
| Hawlucha | 0701 | Web: đấu hạng | Shoot | ✓ |
| Heracross | 0214 | Web: đấu hạng | Shoot | ✓ |
| Hitmonchan | 0107 | Web: đấu hạng | Shoot |  |
| Hitmonlee | 0106 | Web: đấu hạng | Shoot |  |
| Incineroar | 0727 | Web: đấu hạng | Shoot | ✓ |
| Iron Valiant | 1006 | Web: đấu hạng | Shoot | ✓ |
| Lilligant | 0549 | Web: đấu hạng | Shoot |  |
| Lucario | 0448 | Web: đấu hạng | Shoot | ✓ |
| Machamp | 0068 | Web: đấu hạng | Shoot | ✓ |
| Machoke | 0067 | Web: đấu hạng | Shoot | ✓ |
| Medicham | 0308 | Web: đấu hạng | Shoot |  |
| Meowstic | 0678 | Web: đấu hạng | Shoot | ✓ |
| Moltres (Galar) | 0146ga | Web: đấu hạng | Shoot |  |
| Orthworm | 0968 | Web: đấu hạng | Hurt |  |
| Pheromosa | 0795 | Web: đấu hạng | Shoot | ✓ |
| Pinsir | 0127 | Web: đấu hạng | Shoot |  |
| Primeape | 0057 | Web: đấu hạng | Shoot |  |
| Sableye | 0302 | Web: đấu hạng | Shoot |  |
| Sandslash | 0028 | Web: đấu hạng | Shoot |  |
| Sandslash (Alola) | 0028a | Web: đấu hạng | Shoot |  |
| Scovillain | 0952 | Web: đấu hạng | Shoot |  |
| Sirfetch’d | 0865 | Web: đấu hạng | Attack, Shoot, Charge, Hop, Hurt, Sleep |  |
| Sudowoodo | 0185 | Web: đấu hạng | Shoot | ✓ |
| Tauros | 0128 | Web: đấu hạng | Shoot | ✓ |
| Tinkaton | 0959 | Web: đấu hạng | Shoot | ✓ |
| Trevenant | 0709 | Web: đấu hạng | Shoot |  |
| Wailord | 0321w | Web: đấu hạng | Swing, Double, Hop, Rotate | ✓ |
| Wobbuffet | 0202 | Web: đấu hạng | Shoot | ✓ |
| Zebstrika | 0523 | Web: đấu hạng | Shoot, Swing, Double, Hop, Rotate |  |
| Beldum | 0374 | Web: Adventure | Shoot |  |
| Braixen | 0654 | Web: Adventure | Shoot |  |
| Charmander | 0004 | Web: Adventure | Shoot |  |
| Clefairy | 0035 | Web: Adventure | Shoot |  |
| Darumaka | 0554 | Web: Adventure | Shoot |  |
| Diglett | 0050 | Web: Adventure | Shoot |  |
| Doduo | 0084 | Web: Adventure | Shoot |  |
| Espurr | 0677 | Web: Adventure | Shoot |  |
| Golett | 0622 | Web: Adventure | Shoot |  |
| Kirlia | 0281 | Web: Adventure | Shoot |  |
| Lileep | 0345 | Web: Adventure | Idle |  |
| Litwick | 0607 | Web: Adventure | Shoot |  |
| Mankey | 0056 | Web: Adventure | Shoot |  |
| Mienfoo | 0619 | Web: Adventure | Shoot |  |
| Pawniard | 0624 | Web: Adventure | Shoot |  |
| Pichu | 0172 | Web: Adventure | Shoot |  |
| Raboot | 0814 | Web: Adventure | Shoot |  |
| Ralts | 0280 | Web: Adventure | Shoot |  |
| Riolu | 0447 | Web: Adventure | Shoot |  |
| Sandshrew | 0027 | Web: Adventure | Shoot |  |
| Scorbunny | 0813 | Web: Adventure | Shoot |  |
| Servine | 0496 | Web: Adventure | Shoot |  |
| Snivy | 0495 | Web: Adventure | Shoot |  |
| Teddiursa | 0216 | Web: Adventure | Shoot |  |
| Tinkatink | 0957 | Web: Adventure | Shoot |  |
| Tinkatuff | 0958 | Web: Adventure | Shoot |  |
| Togepi | 0175 | Web: Adventure | Shoot |  |
| Togetic | 0176 | Web: Adventure | Shoot |  |
| Tranquill | 0520 | Web: Adventure | Shoot, Charge, Swing, Double, Hop, Rotate |  |
| Treecko | 0252 | Web: Adventure | Shoot |  |
| Tympole | 0535 | Web: Adventure | Charge |  |
| Tynamo | 0602 | Web: Adventure | Shoot |  |
| Zweilous | 0634 | Web: Adventure | Shoot |  |
| Aipom | 0190 | pmd-sprites: loài | Shoot |  |
| Amoonguss | 0591 | pmd-sprites: loài | Charge, Swing, Double, Hop, Rotate |  |
| Arceus | 0493 | pmd-sprites: loài | Shoot |  |
| Arctovish | 0883 | pmd-sprites: loài | Shoot, Charge, Swing, Hop, Hurt, Sleep |  |
| Baxcalibur | 0998 | pmd-sprites: loài | Shoot |  |
| Bellossom | 0182 | pmd-sprites: loài | Shoot |  |
| Binacle | 0688 | pmd-sprites: loài | Shoot |  |
| Carbink | 0703 | pmd-sprites: loài | Shoot |  |
| Cascoon | 0268 | pmd-sprites: loài | Idle, Shoot |  |
| Clobbopus | 0852 | pmd-sprites: loài | Shoot |  |
| Cosmoem | 0790 | pmd-sprites: loài | Shoot |  |
| Cosmog | 0789 | pmd-sprites: loài | Shoot |  |
| Crustle | 0558 | pmd-sprites: loài | Charge, Swing, Double, Hop, Rotate |  |
| Cubone | 0104 | pmd-sprites: loài | Shoot |  |
| Dedenne | 0702 | pmd-sprites: loài | Shoot |  |
| Ditto | 0132 | pmd-sprites: loài | Shoot |  |
| Farfetch’d | 0083 | pmd-sprites: loài | Shoot |  |
| Ferroseed | 0597 | pmd-sprites: loài | Shoot |  |
| Flapple | 0841 | pmd-sprites: loài | Shoot |  |
| Floragato | 0907 | pmd-sprites: loài | Shoot |  |
| Florges | 0671 | pmd-sprites: loài | Shoot |  |
| Frillish | 0592 | pmd-sprites: loài | Charge, Swing, Double, Hop, Rotate |  |
| Girafarig | 0203 | pmd-sprites: loài | Shoot |  |
| Glimmet | 0969 | pmd-sprites: loài | Shoot |  |
| Gothitelle | 0576 | pmd-sprites: loài | Shoot |  |
| Gothorita | 0575 | pmd-sprites: loài | Shoot |  |
| Gurdurr | 0533 | pmd-sprites: loài | Shoot |  |
| Hoopa | 0720 | pmd-sprites: loài | Shoot |  |
| Jellicent | 0593 | pmd-sprites: loài | Attack, Shoot, Charge, Double, Hop, Hurt |  |
| Kakuna | 0014 | pmd-sprites: loài | Shoot |  |
| Klefki | 0707 | pmd-sprites: loài | Shoot |  |
| Komala | 0775 | pmd-sprites: loài | Shoot |  |
| Milcery | 0868 | pmd-sprites: loài | Charge, Swing |  |
| Minccino | 0572 | pmd-sprites: loài | Shoot |  |
| Mothim | 0414 | pmd-sprites: loài | Idle |  |
| Nacli | 0932 | pmd-sprites: loài | Shoot |  |
| Natu | 0177 | pmd-sprites: loài | Shoot |  |
| Pancham | 0674 | pmd-sprites: loài | Shoot |  |
| Pecharunt | 1025 | pmd-sprites: loài | Attack, Shoot, Double, Hop |  |
| Phantump | 0708 | pmd-sprites: loài | Shoot |  |
| Pineco | 0204 | pmd-sprites: loài | Shoot |  |
| Regieleki | 0894 | pmd-sprites: loài | Shoot | ✓ |
| Rellor | 0953 | pmd-sprites: loài | Shoot |  |
| Rolycoly | 0837 | pmd-sprites: loài | Shoot |  |
| Sandygast | 0769 | pmd-sprites: loài | Shoot |  |
| Sawk | 0539 | pmd-sprites: loài | Shoot |  |
| Scraggy | 0559 | pmd-sprites: loài | Shoot |  |
| Shuckle | 0213 | pmd-sprites: loài | Shoot |  |
| Shuppet | 0353 | pmd-sprites: loài | Shoot |  |
| Silcoon | 0266 | pmd-sprites: loài | Idle, Shoot |  |
| Solgaleo | 0791 | pmd-sprites: loài | Shoot |  |
| Solosis | 0577 | pmd-sprites: loài | Shoot |  |
| Steenee | 0762 | pmd-sprites: loài | Shoot |  |
| Stonjourner | 0874 | pmd-sprites: loài | Shoot, Charge, Swing, Hop, Hurt, Sleep |  |
| Stunfisk | 0618 | pmd-sprites: loài | Charge, Swing, Double, Hop |  |
| Tapu Lele | 0786 | pmd-sprites: loài | Shoot |  |
| Tarountula | 0917 | pmd-sprites: loài | Shoot, Charge, Swing, Double, Hop |  |
| Terapagos | 1024 | pmd-sprites: loài | Shoot |  |
| Timburr | 0532 | pmd-sprites: loài | Shoot |  |
| Togedemaru | 0777 | pmd-sprites: loài | Shoot |  |
| Trubbish | 0568 | pmd-sprites: loài | Shoot |  |
| Tsareena | 0763 | pmd-sprites: loài | Shoot |  |
| Unown | 0201 | pmd-sprites: loài | Shoot |  |
| Volbeat | 0313 | pmd-sprites: loài | Shoot |  |
| Voltorb | 0100 | pmd-sprites: loài | Shoot |  |
| Watchog | 0505 | pmd-sprites: loài | Shoot |  |
| Wiglett | 0960 | pmd-sprites: loài | Shoot |  |
| Wugtrio | 0961 | pmd-sprites: loài | Shoot |  |
| Zeraora | 0807 | pmd-sprites: loài | Shoot | ✓ |
| Abomasnow (Mega) | 0460-0001 | pmd-sprites: dạng | Rotate |  |
| Absol (Mega) | 0359-0001 | pmd-sprites: dạng | Shoot |  |
| Arceus (Bug) | 0493-0001 | pmd-sprites: dạng | Shoot |  |
| Arceus (Dark) | 0493-0002 | pmd-sprites: dạng | Shoot |  |
| Arceus (Dragon) | 0493-0003 | pmd-sprites: dạng | Shoot |  |
| Arceus (Electric) | 0493-0004 | pmd-sprites: dạng | Shoot |  |
| Arceus (Fairy) | 0493-0017 | pmd-sprites: dạng | Shoot |  |
| Arceus (Fighting) | 0493-0005 | pmd-sprites: dạng | Shoot |  |
| Arceus (Fire) | 0493-0006 | pmd-sprites: dạng | Shoot |  |
| Arceus (Flying) | 0493-0007 | pmd-sprites: dạng | Shoot |  |
| Arceus (Ghost) | 0493-0008 | pmd-sprites: dạng | Shoot |  |
| Arceus (Grass) | 0493-0009 | pmd-sprites: dạng | Shoot |  |
| Arceus (Ground) | 0493-0010 | pmd-sprites: dạng | Shoot |  |
| Arceus (Ice) | 0493-0011 | pmd-sprites: dạng | Shoot |  |
| Arceus (Poison) | 0493-0012 | pmd-sprites: dạng | Shoot |  |
| Arceus (Psychic) | 0493-0013 | pmd-sprites: dạng | Shoot |  |
| Arceus (Rock) | 0493-0014 | pmd-sprites: dạng | Shoot |  |
| Arceus (Steel) | 0493-0015 | pmd-sprites: dạng | Shoot |  |
| Arceus (Water) | 0493-0016 | pmd-sprites: dạng | Shoot |  |
| Barbaracle (Mega) | 0689-0001 | pmd-sprites: dạng | Rotate |  |
| Darmanitan (Zen) | 0555-0001 | pmd-sprites: dạng | Shoot |  |
| Darumaka (Galar) | 0554-0001 | pmd-sprites: dạng | Shoot |  |
| Dialga (Origin) | 0483-0001 | pmd-sprites: dạng | Shoot |  |
| Diglett (Alola) | 0050-0001 | pmd-sprites: dạng | Shoot |  |
| Dugtrio (Alola) | 0051-0001 | pmd-sprites: dạng | Shoot |  |
| Electrode (Hisui) | 0101-0001 | pmd-sprites: dạng | Shoot |  |
| Eternatus (Eternamax) | 0890-0001 | pmd-sprites: dạng | Walk |  |
| Farfetch’d (Galar) | 0083-0001 | pmd-sprites: dạng | Shoot |  |
| Gimmighoul (Roaming) | 0999-0001 | pmd-sprites: dạng | Shoot |  |
| Hoopa (Unbound) | 0720-0001 | pmd-sprites: dạng | Shoot |  |
| Keldeo (Resolute) | 0647-0001 | pmd-sprites: dạng | Charge, Swing, Double, Hop, Rotate |  |
| Lucario (Mega) | 0448-0001 | pmd-sprites: dạng | Shoot |  |
| Marowak (Alola) | 0105-0001 | pmd-sprites: dạng | Shoot |  |
| Medicham (Mega) | 0308-0001 | pmd-sprites: dạng | Shoot |  |
| Meloetta (Pirouette) | 0648-0001 | pmd-sprites: dạng | Shoot |  |
| Meowstic (Female) | 0678-f | pmd-sprites: dạng | Shoot |  |
| Mr. Mime (Galar) | 0122-0001 | pmd-sprites: dạng | Shoot |  |
| Palafin (Hero) | 0964-0001 | pmd-sprites: dạng | Shoot |  |
| Palkia (Origin) | 0484-0001 | pmd-sprites: dạng | Shoot |  |
| Sableye (Mega) | 0302-0001 | pmd-sprites: dạng | Shoot |  |
| Sandshrew (Alola) | 0027-0001 | pmd-sprites: dạng | Shoot |  |
| Sharpedo (Mega) | 0319-0001 | pmd-sprites: dạng | Shoot, Charge, Swing, Hop, Hurt, Sleep |  |
| Slowbro (Mega Altcolor) | 0080-0004 | pmd-sprites: dạng | Shoot, Hurt, Sleep |  |
| Slowbro (Mega) | 0080-0002 | pmd-sprites: dạng | Shoot, Hurt, Sleep |  |
| Staraptor (Mega) | 0398-0001 | pmd-sprites: dạng | Rotate |  |
| Tauros (Paldea Blaze) | 0128-0002 | pmd-sprites: dạng | Shoot |  |
| Thundurus (Therian) | 0642-0001 | pmd-sprites: dạng | Idle, Charge, Swing, Double, Hop, Rotate |  |
| Tornadus (Therian) | 0641-0001 | pmd-sprites: dạng | Idle, Charge, Swing, Double, Hop, Rotate |  |
| Voltorb (Hisui) | 0100-0001 | pmd-sprites: dạng | Shoot |  |
| Zeraora (Mega) | 0807-0001 | pmd-sprites: dạng | Shoot |  |
| Arceus (skin Beta) | 0493-0019 | pmd-sprites: skin | Shoot |  |
| Arceus (skin Question Mark) | 0493-0018 | pmd-sprites: skin | Shoot |  |
| Beldum (skin Altcolor) | 0374-0001 | pmd-sprites: skin | Shoot |  |
| Charmander (skin Altcolor) | 0004-0001 | pmd-sprites: skin | Shoot |  |
| Clefable (skin Altcolor) | 0036-0002 | pmd-sprites: skin | Shoot |  |
| Ditto (skin Altcolor) | 0132-0001 | pmd-sprites: skin | Shoot |  |
| Dodrio (skin Altcolor, Female) | 0085-0001-f | pmd-sprites: skin | Shoot |  |
| Dodrio (skin Altcolor) | 0085-0001 | pmd-sprites: skin | Shoot |  |
| Dodrio (skin Female) | 0085-f | pmd-sprites: skin | Shoot |  |
| Doduo (skin Alternate, Female) | 0084-0001-f | pmd-sprites: skin | Shoot |  |
| Doduo (skin Alternate) | 0084-0001 | pmd-sprites: skin | Shoot |  |
| Doduo (skin Female) | 0084-f | pmd-sprites: skin | Shoot |  |
| Dragonair (skin Altcolor) | 0148-0001 | pmd-sprites: skin | Idle |  |
| Farfetch’d (skin Altcolor) | 0083-0002 | pmd-sprites: skin | Shoot |  |
| Florges (skin Blue) | 0671-0003 | pmd-sprites: skin | Shoot |  |
| Florges (skin Orange) | 0671-0002 | pmd-sprites: skin | Shoot |  |
| Florges (skin White) | 0671-0004 | pmd-sprites: skin | Shoot |  |
| Florges (skin Yellow) | 0671-0001 | pmd-sprites: skin | Shoot |  |
| Girafarig (skin Alternate, Female) | 0203-0001-f | pmd-sprites: skin | Shoot |  |
| Girafarig (skin Alternate) | 0203-0001 | pmd-sprites: skin | Shoot |  |
| Girafarig (skin Female) | 0203-f | pmd-sprites: skin | Shoot |  |
| Hawlucha (skin Beta) | 0701-0002 | pmd-sprites: skin | Shoot |  |
| Heracross (skin Altcolor, Female) | 0214-0002-f | pmd-sprites: skin | Shoot |  |
| Heracross (skin Altcolor) | 0214-0002 | pmd-sprites: skin | Shoot |  |
| Heracross (skin Female) | 0214-f | pmd-sprites: skin | Shoot |  |
| Hitmonlee (skin Altcolor) | 0106-0001 | pmd-sprites: skin | Shoot |  |
| Jellicent (skin Female) | 0593-f | pmd-sprites: skin | Attack, Shoot, Charge, Double, Hop, Hurt |  |
| Klang (skin Alternate) | 0600-0001 | pmd-sprites: skin | Shoot |  |
| Klink (skin Alternate) | 0599-0001 | pmd-sprites: skin | Shoot |  |
| Klinklang (skin Alternate) | 0601-0001 | pmd-sprites: skin | Shoot |  |
| Kommo-o (skin Totem) | 0784-t | pmd-sprites: skin | Idle, Walk, Attack, Shoot, Charge, Swing, Double, Hop, Rotate, Hurt, Sleep |  |
| Kyurem (Black) (skin Classic) | 0646-0103 | pmd-sprites: skin | Shoot, Charge, Swing, Double, Hop, Rotate |  |
| Kyurem (skin Classic) | 0646-0101 | pmd-sprites: skin | Shoot, Charge, Swing, Double, Hop, Rotate |  |
| Kyurem (White) (skin Classic) | 0646-0102 | pmd-sprites: skin | Shoot, Charge, Swing, Double, Hop, Rotate |  |
| Lucario (skin Alternate) | 0448-0003 | pmd-sprites: skin | Shoot |  |
| Lurantis (skin Totem) | 0754-t | pmd-sprites: skin | Idle, Walk, Attack, Shoot, Charge, Swing, Double, Hop, Rotate, Hurt, Sleep |  |
| Machoke (skin Altcolor) | 0067-0001 | pmd-sprites: skin | Shoot |  |
| Mankey (skin Altcolor) | 0056-0001 | pmd-sprites: skin | Shoot |  |
| Marowak (Alola) (skin Totem) | 0105-0001-t | pmd-sprites: skin | Shoot |  |
| Marshadow (skin Alternate) | 0802-0001 | pmd-sprites: skin | Shoot |  |
| Medicham (skin Cutscene, Female) | 0308-0002-f | pmd-sprites: skin | Shoot |  |
| Medicham (skin Female) | 0308-f | pmd-sprites: skin | Shoot |  |
| Mewtwo (skin Armored) | 0150-0006 | pmd-sprites: skin | Charge, Swing, Double, Hop, Rotate |  |
| Mewtwo (skin Cloak) | 0150-0007 | pmd-sprites: skin | Charge, Swing, Double, Hop, Rotate |  |
| Mimikyu (skin Totem) | 0778-t | pmd-sprites: skin | Idle, Walk, Attack, Shoot, Charge, Swing, Double, Hop, Rotate, Hurt, Sleep |  |
| Morpeko (skin Hangry) | 0877-0001 | pmd-sprites: skin | Attack, Shoot, Charge |  |
| Pichu (skin Spiky) | 0172-0001 | pmd-sprites: skin | Shoot |  |
| Pinsir (skin Altcolor) | 0127-0002 | pmd-sprites: skin | Shoot |  |
| Primeape (skin Altcolor) | 0057-0001 | pmd-sprites: skin | Shoot |  |
| Pyroar (skin Female) | 0668-f | pmd-sprites: skin | Attack, Shoot, Charge, Hop, Hurt, Sleep |  |
| Ribombee (skin Totem) | 0743-t | pmd-sprites: skin | Idle, Walk, Attack, Shoot, Charge, Swing, Double, Hop, Rotate, Hurt, Sleep |  |
| Shuppet (skin Altcolor) | 0353-0001 | pmd-sprites: skin | Shoot |  |
| Stantler (skin Alternate) | 0234-0002 | pmd-sprites: skin | Attack, Shoot, Double, Hop, Hurt, Sleep |  |
| Sudowoodo (skin Alternate) | 0185-0001 | pmd-sprites: skin | Shoot |  |
| Tauros (skin Altcolor) | 0128-0004 | pmd-sprites: skin | Shoot |  |
| Tauros (skin Paldea) | 0128-0001 | pmd-sprites: skin | Shoot |  |
| Teddiursa (skin Altcolor) | 0216-0001 | pmd-sprites: skin | Shoot |  |
| Togedemaru (skin Totem) | 0777-t | pmd-sprites: skin | Shoot |  |
| Togepi (skin Altcolor) | 0175-0001 | pmd-sprites: skin | Shoot |  |
| Treecko (skin Alternate) | 0252-0001 | pmd-sprites: skin | Shoot |  |
| Unown (skin B) | 0201-0001 | pmd-sprites: skin | Shoot |  |
| Unown (skin C) | 0201-0002 | pmd-sprites: skin | Shoot |  |
| Unown (skin D) | 0201-0003 | pmd-sprites: skin | Shoot |  |
| Unown (skin E) | 0201-0004 | pmd-sprites: skin | Shoot |  |
| Unown (skin Exclamation) | 0201-0026 | pmd-sprites: skin | Shoot |  |
| Unown (skin F) | 0201-0005 | pmd-sprites: skin | Shoot |  |
| Unown (skin G) | 0201-0006 | pmd-sprites: skin | Shoot |  |
| Unown (skin H) | 0201-0007 | pmd-sprites: skin | Shoot |  |
| Unown (skin I) | 0201-0008 | pmd-sprites: skin | Shoot |  |
| Unown (skin J) | 0201-0009 | pmd-sprites: skin | Shoot |  |
| Unown (skin K) | 0201-0010 | pmd-sprites: skin | Shoot |  |
| Unown (skin L) | 0201-0011 | pmd-sprites: skin | Shoot |  |
| Unown (skin M) | 0201-0012 | pmd-sprites: skin | Shoot |  |
| Unown (skin N) | 0201-0013 | pmd-sprites: skin | Shoot |  |
| Unown (skin O) | 0201-0014 | pmd-sprites: skin | Shoot |  |
| Unown (skin P) | 0201-0015 | pmd-sprites: skin | Shoot |  |
| Unown (skin Q) | 0201-0016 | pmd-sprites: skin | Shoot |  |
| Unown (skin Question) | 0201-0027 | pmd-sprites: skin | Shoot |  |
| Unown (skin R) | 0201-0017 | pmd-sprites: skin | Shoot |  |
| Unown (skin S) | 0201-0018 | pmd-sprites: skin | Shoot |  |
| Unown (skin T) | 0201-0019 | pmd-sprites: skin | Shoot |  |
| Unown (skin U) | 0201-0020 | pmd-sprites: skin | Shoot |  |
| Unown (skin V) | 0201-0021 | pmd-sprites: skin | Shoot |  |
| Unown (skin W) | 0201-0022 | pmd-sprites: skin | Shoot |  |
| Unown (skin X) | 0201-0023 | pmd-sprites: skin | Shoot |  |
| Unown (skin Y) | 0201-0024 | pmd-sprites: skin | Shoot |  |
| Unown (skin Z) | 0201-0025 | pmd-sprites: skin | Shoot |  |
| Volbeat (skin Altcolor) | 0313-0002 | pmd-sprites: skin | Shoot |  |
| Wobbuffet (skin Cutscene, Female) | 0202-0001-f | pmd-sprites: skin | Shoot |  |
| Wobbuffet (skin Female) | 0202-f | pmd-sprites: skin | Shoot |  |

</details>

<details><summary>Đủ 11 hoạt ảnh · Web: đấu hạng (287)</summary>

Abomasnow `0460` · Absol `0359` · Accelgor `0617` · Aegislash `0681` · Aerodactyl `0142` · Aggron `0306` · Alakazam `0065` · Altaria `0334` · Ampharos `0181` · Annihilape `0979` · Arbok `0024` · Arcanine `0059` · Arcanine (Hisui) `0059h` · Archaludon `1018` · Archeops `0567` · Ariados `0168` · Armaldo `0348` · Armarouge `0936` · Articuno `0144` · Articuno (Galar) `0144ga` · Audino `0531` · Aurorus `0699` · Avalugg `0713` · Banette `0354` · Barbaracle `0689` · Beartic `0614` · Bellibolt `0939` · Bewear `0760` · Bisharp `0625` · Blastoise `0009` · Blaziken `0257` · Braviary `0628` · Breloom `0286` · Bronzong `0437` · Bulbasaur `0001` · Butterfree `0012` · Buzzwole `0794` · Camerupt `0323` · Carnivine `0455` · Castform `0351` · Centiskorch `0851` · Ceruledge `0937` · Chandelure `0609` · Charizard `0006` · Chesnaught `0652` · Cinderace `0815` · Claydol `0344` · Cloyster `0091` · Cofagrigus `0563` · Conkeldurr `0534` · Corviknight `0823` · Crabominable `0740` · Cradily `0346` · Crawdaunt `0342` · Crobat `0169` · Cryogonal `0615` · Darmanitan `0555` · Decidueye `0724` · Decidueye (Hisui) `0724h` · Delcatty `0301` · Delibird `0225` · Delphox `0655` · Dewgong `0087` · Donphan `0232` · Dragapult `0887` · Dragonite `0149` · Drapion `0452` · Drifblim `0426` · Druddigon `0621` · Dubwool `0832` · Dudunsparce `0982` · Dusclops `0356` · Dusknoir `0477` · Eelektross `0604` · Electabuzz `0125` · Electivire `0466` · Emolga `0587` · Empoleon `0395` · Entei `0244` · Escavalier `0589` · Espeon `0196` · Excadrill `0530` · Exeggutor `0103` · Exploud `0295` · Falinks `0870b` · Feebas `0349` · Feraligatr `0160` · Floette (Eternal) `0670e` · Flutter Mane `0987` · Flygon `0330` · Froslass `0478` · Gallade `0475` · Galvantula `0596` · Garchomp `0445` · Gastrodon `0423e` · Gengar `0094` · Glalie `0362` · Glimmora `0970` · Gliscor `0472` · Gogoat `0673` · Golem `0076` · Goodra `0706` · Goodra (Hisui) `0706h` · Gourgeist `0711s` · Grapploct `0853` · Graveler `0075` · Greninja `0658` · Gyarados `0130s` · Hariyama `0297` · Haxorus `0612s` · Heliolisk `0695` · Hippowdon `0450` · Hitmontop `0237` · Honchkrow `0430` · Houndoom `0229` · Hydrapple `1019` · Hydreigon `0635` · Hypno `0097` · Infernape `0392` · Inteleon `0818` · Iron Bundle `0991` · Iron Hands `0992` · Iron Jugulis `0993` · Iron Moth `0994` · Iron Thorns `0995` · Jolteon `0135` · Jynx `0124` · Kabutops `0141` · Kingambit `0983` · Kingdra `0230` · Kingler `0099` · Kleavor `0900` · Klinklang `0601` · Kommo-o `0784` · Krookodile `0553` · Lairon `0305` · Lanturn `0171` · Lapras `0131` · Lopunny `0428` · Ludicolo `0272` · Lurantis `0754` · Luvdisc `0370` · Luxray `0405` · Lycanroc `0745m` · Lycanroc (Midday) `0745` · Magcargo `0219` · Magearna `0801` · Magikarp `0129` · Magmar `0126` · Magneton `0082` · Magnezone `0462` · Malamar `0687` · Mamoswine `0473` · Manectric `0310` · Mantine `0226` · Marshadow `0802` · Masquerain `0284` · Mawile `0303` · Meganium `0154` · Meowscarada `0908` · Metagross `0376` · Mienshao `0620` · Mightyena `0262` · Milotic `0350` · Mimikyu `0778` · Minun `0312` · Mismagius `0429` · Moltres `0146` · Mr. Mime `0122` · Muk `0089` · Nidoking `0034` · Nidoqueen `0031` · Ninetales `0038` · Ninetales (Alola) `0038a` · Ninjask `0291` · Noctowl `0164` · Noivern `0715` · Obstagoon `0862` · Ogerpon `1017` · Omastar `0139` · Onix `0095` · Pangoro `0675` · Pawmot `0923` · Pelipper `0279` · Persian `0053` · Pidgeot `0018` · Pikachu `0025` · Piloswine `0221` · Plusle `0311` · Politoed `0186` · Poliwrath `0062` · Porygon2 `0233` · Probopass `0476` · Purugly `0432` · Pyroar `0668` · Quagsire `0195` · Raging Bolt `1021` · Raichu `0026` · Raichu (Alola) `0026a` · Raikou `0243` · Raticate `0020` · Relicanth `0369` · Rhydon `0112` · Rhyperior `0464` · Ribombee `0743` · Rillaboom `0812` · Roaring Moon `1005` · Roserade `0407` · Salamence `0373` · Samurott `0503` · Samurott (Hisui) `0503h` · Sandy Shocks `0989` · Sceptile `0254` · Scizor `0212` · Scrafty `0560` · Scream Tail `0985` · Scyther `0123` · Seismitoad `0537` · Serperior `0497` · Sharpedo `0319` · Shedinja `0292` · Shiftry `0275` · Sigilyph `0561` · Simipour `0516` · Skarmory `0227` · Skuntank `0435` · Slaking `0289` · Slither Wing `0988` · Slowbro `0080` · Sneasel `0215` · Sneasler `0903` · Snorlax `0143` · Solrock `0338` · Spiritomb `0442` · Squirtle `0007` · Staraptor `0398` · Starmie `0121` · Steelix `0208` · Suicune `0245` · Swampert `0260` · Swanna `0581` · Swellow `0277` · Swoobat `0528` · Sylveon `0700` · Talonflame `0663` · Tentacruel `0073` · Terrakion `0639` · Togekiss `0468` · Torkoal `0324` · Torterra `0389` · Toxicroak `0454` · Toxtricity `0849` · Tropius `0357` · Typhlosion `0157` · Typhlosion (Hisui) `0157h` · Tyranitar `0248` · Tyrantrum `0697` · Umbreon `0197` · Unfezant `0521` · Ursaluna `0901` · Ursaring `0217` · Vanilluxe `0584` · Veluza `0976` · Venomoth `0049` · Venusaur `0003` · Vespiquen `0416` · Victreebel `0071` · Vikavolt `0738` · Virizion `0640` · Vivillon `0666` · Volcanion `0721` · Volcarona `0637` · Walking Wake `1009` · Walrein `0365` · Weavile `0461` · Weezing `0110` · Whimsicott `0547` · Whiscash `0340` · Wishiwashi `0746s` · Wormadam `0413` · Wyrdeer `0899` · Xatu `0178` · Yanmega `0469` · Zapdos `0145` · Zapdos (Galar) `0145ga` · Zoroark `0571` · Zoroark (Hisui) `0571h`

</details>

<details><summary>Đủ 11 hoạt ảnh · Web: Adventure (191)</summary>

Abra `0063` · Amaura `0698` · Anorith `0347` · Archen `0566` · Aron `0304` · Axew `0610` · Bagon `0371` · Baltoy `0343` · Barboach `0339` · Bayleef `0153` · Bonsly `0438` · Bronzor `0436` · Budew `0406` · Buneary `0427` · Burmy `0412` · Carvanha `0318` · Caterpie `0010` · Charcadet `0935` · Charmeleon `0005` · Chespin `0650` · Chikorita `0152` · Chimchar `0390` · Chinchou `0170` · Cleffa `0173` · Combusken `0256` · Corphish `0341` · Corvisquire `0822` · Croagunk `0453` · Croconaw `0159` · Cutiefly `0742` · Cyndaquil `0155` · Dartrix `0723` · Deino `0633` · Dewott `0502` · Doublade `0680` · Drakloak `0886` · Dratini `0147` · Dreepy `0885` · Drilbur `0529` · Drizzile `0817` · Drowzee `0096` · Duskull `0355` · Eelektrik `0603` · Eevee `0133` · Electrike `0309` · Elekid `0239` · Exeggcute `0102` · Fennekin `0653` · Flaaffy `0180` · Flabébé `0669` · Fletchinder `0662` · Fletchling `0661` · Fraxure `0611` · Froakie `0656` · Frogadier `0657` · Gabite `0444` · Gastly `0092` · Geodude `0074` · Gible `0443` · Gligar `0207` · Golbat `0042` · Goomy `0704` · Grimer `0088` · Grookey `0810` · Grotle `0388` · Grovyle `0253` · Growlithe `0058` · Hakamo-o `0783` · Haunter `0093` · Honedge `0679` · Horsea `0116` · Houndour `0228` · Impidimp `0859` · Inkay `0686` · Ivysaur `0002` · Jangmo-o `0782` · Kadabra `0064` · Klang `0600` · Klink `0599` · Koffing `0109` · Krabby `0098` · Krokorok `0552` · Lampent `0608` · Larvesta `0636` · Larvitar `0246` · Litleo `0667` · Litten `0725` · Lombre `0271` · Lotad `0270` · Loudred `0294` · Luxio `0404` · Machop `0066` · Magby `0240` · Magnemite `0081` · Makuhita `0296` · Mantyke `0458` · Mareep `0179` · Marshtomp `0259` · Meowth `0052` · Metang `0375` · Metapod `0011` · Mime Jr. `0439` · Monferno `0391` · Morgrem `0860` · Mudkip `0258` · Munchlax `0446` · Murkrow `0198` · Nidoran-F `0029` · Nidoran-M `0032` · Nidorina `0030` · Nidorino `0033` · Nincada `0290` · Noibat `0714` · Numel `0322` · Nuzleaf `0274` · Omanyte `0138` · Oshawott `0501` · Palpitoad `0536` · Panpour `0515` · Phanpy `0231` · Pidgeotto `0017` · Pidgey `0016` · Pidove `0519` · Piplup `0393` · Poliwag `0060` · Poliwhirl `0061` · Poochyena `0261` · Porygon `0137` · Prinplup `0394` · Pumpkaboo `0710` · Pupitar `0247` · Quilava `0156` · Quilladin `0651` · Rattata `0019` · Rayquaza `0384` · Rhyhorn `0111` · Rockruff `0744` · Rookidee `0821` · Roselia `0315` · Rowlet `0722` · Rufflet `0627` · Sandile `0551` · Seadra `0117` · Sealeo `0364` · Seedot `0273` · Seel `0086` · Shelgon `0372` · Shellder `0090` · Shellos `0422` · Shinx `0403` · Shroomish `0285` · Skitty `0300` · Skorupi `0451` · Slakoth `0287` · Sliggoo `0705` · Slowpoke `0079` · Smoochum `0238` · Snorunt `0361` · Sobble `0816` · Spheal `0363` · Stantler `0234` · Staravia `0397` · Starly `0396` · Staryu `0120` · Surskit `0283` · Swablu `0333` · Swinub `0220` · Taillow `0276` · Tentacool `0072` · Thwackey `0811` · Torchic `0255` · Torracat `0726` · Totodile `0158` · Toxel `0848` · Trapinch `0328` · Turtwig `0387` · Tyrunt `0696` · Vanillish `0583` · Vanillite `0582` · Vibrava `0329` · Vigoroth `0288` · Vulpix `0037` · Wailmer `0320` · Wartortle `0008` · Whismur `0293` · Wimpod `0767` · Wingull `0278` · Wynaut `0360` · Yamask `0562` · Zorua `0570` · Zubat `0041`

</details>

<details><summary>Đủ 11 hoạt ảnh · pmd-sprites: loài (414)</summary>

Alcremie `0869` · Alomomola `0594` · Ambipom `0424` · Appletun `0842` · Applin `0840` · Araquanid `0752` · Arboliva `0930` · Arctibax `0997` · Arctozolt `0881` · Aromatisse `0683` · Arrokuda `0846` · Azelf `0482` · Azumarill `0184` · Azurill `0298` · Barraskewda `0847` · Basculegion `0902` · Basculin `0550` · Bastiodon `0411` · Beautifly `0267` · Beheeyem `0606` · Bellsprout `0069` · Bergmite `0712` · Bibarel `0400` · Bidoof `0399` · Blacephalon `0806` · Blipbug `0824` · Blissey `0242` · Blitzle `0522` · Boldore `0525` · Boltund `0836` · Bombirdier `0962` · Bounsweet `0761` · Brambleghast `0947` · Bramblin `0946` · Brionne `0729` · Bruxish `0779` · Buizel `0418` · Bunnelby `0659` · Cacnea `0331` · Cacturne `0332` · Calyrex `0898` · Capsakid `0951` · Carkol `0838` · Celebi `0251` · Celesteela `0797` · Cetitan `0975` · Cetoddle `0974` · Chansey `0113` · Charjabug `0737` · Chatot `0441` · Cherrim `0421` · Cherubi `0420` · Chewtle `0833` · Chi-Yu `1004` · Chien-Pao `1002` · Chimecho `0358` · Chingling `0433` · Cinccino `0573` · Clamperl `0366` · Clauncher `0692` · Clawitzer `0693` · Clodsire `0980` · Cobalion `0638` · Combee `0415` · Copperajah `0879` · Corsola `0222` · Cottonee `0546` · Crabrawler `0739` · Cramorant `0845` · Cranidos `0408` · Cresselia `0488` · Crocalor `0910` · Cubchoo `0613` · Cufant `0878` · Cursola `0864` · Cyclizar `0967` · Dachsbun `0927` · Darkrai `0491` · Deerling `0585` · Deoxys `0386` · Dewpider `0751` · Dhelmise `0781` · Dialga `0483` · Diancie `0719` · Diggersby `0660` · Dipplin `1011` · Dolliv `0929` · Dondozo `0977` · Dottler `0825` · Dracozolt `0880` · Dragalge `0691` · Drampa `0780` · Drednaw `0834` · Drifloon `0425` · Ducklett `0580` · Dunsparce `0206` · Duosion `0578` · Durant `0632` · Dustox `0269` · Dwebble `0557` · Eevee (Starter) `0133` · Eiscue `0875` · Ekans `0023` · Eldegoss `0830` · Elgyem `0605` · Emboar `0500` · Enamorus `0905` · Eternatus `0890` · Farigiraf `0981` · Fearow `0022` · Ferrothorn `0598` · Fidough `0926` · Finizen `0963` · Finneon `0456` · Flamigo `0973` · Flareon `0136` · Flittle `0955` · Floatzel `0419` · Floette `0670` · Fomantis `0753` · Foongus `0590` · Forretress `0205` · Frigibax `0996` · Frosmoth `0873` · Fuecoco `0909` · Furfrou `0676` · Furret `0162` · Garbodor `0569` · Garganacl `0934` · Gastrodon `0423` · Gecqua `1032` · Genesect `0649` · Gholdengo `1000` · Gigalith `0526` · Gimmighoul `0999` · Giratina `0487` · Glaceon `0471` · Glameow `0431` · Glastrier `0896` · Gloom `0044` · Goldeen `0118` · Golduck `0055` · Gorebyss `0368` · Gossifleur `0829` · Gothita `0574` · Grafaiai `0945` · Granbull `0210` · Greavard `0971` · Greedent `0820` · Groudon `0383` · Grubbin `0736` · Grumpig `0326` · Gulpin `0316` · Gumshoos `0735` · Guzzlord `0799` · Happiny `0440` · Hatenna `0856` · Hatterene `0858` · Hattrem `0857` · Haxorus `0612` · Heatmor `0631` · Heatran `0485` · Helioptile `0694` · Herdier `0507` · Hippopotas `0449` · Ho-Oh `0250` · Hoothoot `0163` · Hoppip `0187` · Houndstone `0972` · Huntail `0367` · Igglybuff `0174` · Illumise `0314` · Indeedee `0876` · Iron Boulder `1022` · Iron Crown `1023` · Iron Leaves `1010` · Iron Treads `0990` · Jigglypuff `0039` · Jirachi `0385` · Joltik `0595` · Jumpluff `0189` · Kabuto `0140` · Kangaskhan `0115` · Karrablast `0588` · Kartana `0798` · Kecleon `0352` · Keldeo `0647` · Kilowattrel `0941` · Klawf `0950` · Koraidon `1007` · Kricketot `0401` · Kricketune `0402` · Kubfu `0891` · Kyogre `0382` · Kyurem `0646` · Landorus `0645` · Latias `0380` · Latios `0381` · Leafeon `0470` · Leavanny `0542` · Lechonk `0915` · Ledian `0166` · Ledyba `0165` · Lickilicky `0463` · Lickitung `0108` · Liepard `0510` · Lillipup `0506` · Linoone `0264` · Lokix `0920` · Lugia `0249` · Lumineon `0457` · Lunala `0792` · Lunatone `0337` · Mabosstiff `0943` · Magmortar `0467` · Manaphy `0490` · Mandibuzz `0630` · Maractus `0556` · Mareanie `0747` · Marill `0183` · Marowak `0105` · Maschiff `0942` · Maushold `0925` · Meditite `0307` · Melmetal `0809` · Meloetta `0648` · Meltan `0808` · Mesprit `0481` · Mew `0151` · Mewtwo `0150` · Miltank `0241` · Minior `0774` · Misdreavus `0200` · Morelull `0755` · Morpeko `0877` · Mr. Rime `0866` · Mudbray `0749` · Mudsdale `0750` · Munkidori `1015` · Munna `0517` · Musharna `0518` · Naclstack `0933` · Naganadel `0804` · Necrozma `0800` · Nickit `0827` · Nihilego `0793` · Nosepass `0299` · Nymble `0919` · Octillery `0224` · Oddish `0043` · Oinkologne `0916` · Okidogi `1014` · Oranguru `0765` · Orbeetle `0826` · Oricorio `0741` · Overqwil `0904` · Pachirisu `0417` · Palafin `0964` · Palkia `0484` · Palossand `0770` · Pansage `0511` · Pansear `0513` · Paras `0046` · Parasect `0047` · Passimian `0766` · Patrat `0504` · Pawmi `0921` · Pawmo `0922` · Perrserker `0863` · Petilil `0548` · Phione `0489` · Pignite `0499` · Pikachu (Starter) `0025` · Pikipek `0731` · Pincurchin `0871` · Poipole `0803` · Poltchageist `1012` · Polteageist `0855` · Ponyta `0077` · Popplio `0728` · Porygon-Z `0474` · Primarina `0730` · Psyduck `0054` · Purrloin `0509` · Pyukumuku `0771` · Quaquaval `0914` · Quaxly `0912` · Quaxwell `0913` · Qwilfish `0211` · Rabsca `0954` · Rampardos `0409` · Rapidash `0078` · Regice `0378` · Regidrago `0895` · Regigigas `0486` · Regirock `0377` · Registeel `0379` · Remoraid `0223` · Reshiram `0643` · Reuniclus `0579` · Revavroom `0966` · Rockruff (Own Tempo) `0744` · Roggenrola `0524` · Rotom `0479` · Runerigus `0867` · Salandit `0757` · Salazzle `0758` · Sandaconda `0844` · Sawsbuck `0586` · Scatterbug `0664` · Scolipede `0545` · Seaking `0119` · Sentret `0161` · Seviper `0336` · Sewaddle `0540` · Shaymin `0492` · Shelmet `0616` · Shieldon `0410` · Shiinotic `0756` · Shroodle `0944` · Silicobra `0843` · Silvally `0773` · Simisage `0512` · Simisear `0514` · Sinistcha `1013` · Sinistea `0854` · Sizzlipede `0850` · Skeledirge `0911` · Skiddo `0672` · Skiploom `0188` · Skrelp `0690` · Skwovet `0819` · Slowking `0199` · Slugma `0218` · Slurpuff `0685` · Smeargle `0235` · Smoliv `0928` · Snom `0872` · Snover `0459` · Snubbull `0209` · Spearow `0021` · Spectrier `0897` · Spewpa `0665` · Spidops `0918` · Spinarak `0167` · Spinda `0327` · Spoink `0325` · Sprigatito `0906` · Spritzee `0682` · Squawkabilly `0931` · Stakataka `0805` · Stoutland `0508` · Stufful `0759` · Stunky `0434` · Sunflora `0192` · Sunkern `0191` · Swadloon `0541` · Swalot `0317` · Swirlix `0684` · Tadbulb `0938` · Tandemaus `0924` · Tangela `0114` · Tangrowth `0465` · Tapu Bulu `0787` · Tapu Fini `0788` · Tapu Koko `0785` · Tatsugiri `0978` · Tepig `0498` · Thievul `0828` · Throh `0538` · Thundurus `0642` · Ting-Lu `1003` · Tirtouga `0564` · Toedscool `0948` · Toedscruel `0949` · Tornadus `0641` · Toucannon `0733` · Toxapex `0748` · Trumbeak `0732` · Turtonator `0776` · Type: Null `0772` · Tyrogue `0236` · Urshifu `0892` · Uxie `0480` · Vaporeon `0134` · Varoom `0965` · Venipede `0543` · Venonat `0048` · Victini `0494` · Vileplume `0045` · Vullaby `0629` · Wattrel `0940` · Weedle `0013` · Weepinbell `0070` · Whirlipede `0544` · Wigglytuff `0040` · Wo-Chien `1001` · Woobat `0527` · Wooloo `0831` · Wooper `0194` · Wurmple `0265` · Xerneas `0716` · Xurkitree `0796` · Yamper `0835` · Yanma `0193` · Yungoos `0734` · Yveltal `0717` · Zacian `0888` · Zamazenta `0889` · Zangoose `0335` · Zarude `0893` · Zekrom `0644` · Zigzagoon `0263` · Zygarde `0718`

</details>

<details><summary>Đủ 11 hoạt ảnh · pmd-sprites: dạng (183)</summary>

Aegislash (Blade) `0681-0001` · Alakazam (Mega) `0065-0001` · Altaria (Mega) `0334-0001` · Ampharos (Mega) `0181-0001` · Audino (Mega) `0531-0001` · Avalugg (Hisui) `0713-0001` · Banette (Mega) `0354-0001` · Basculegion (Female) `0902-f` · Baxcalibur (Mega) `0998-0001` · Beedrill (Mega) `0015-0001` · Braviary (Hisui) `0628-0001` · Calyrex (Ice Rider) `0898-0001` · Calyrex (Shadow Rider) `0898-0002` · Camerupt (Mega) `0323-0001` · Castform (Rainy) `0351-0002` · Castform (Snowy) `0351-0003` · Castform (Sunny) `0351-0001` · Chandelure (Mega) `0609-0001` · Chesnaught (Mega) `0652-0001` · Chimecho (Mega Altcolor) `0358-0003` · Chimecho (Mega) `0358-0001` · Corsola (Galar) `0222-0001` · Darkrai (Mega) `0491-0002` · Darmanitan (Galar Zen) `0555-0003` · Darmanitan (Galar) `0555-0002` · Deoxys (Attack Altcolor) `0386-0005` · Deoxys (Attack) `0386-0001` · Deoxys (Defense Altcolor) `0386-0006` · Deoxys (Defense) `0386-0002` · Deoxys (Speed Altcolor) `0386-0007` · Deoxys (Speed) `0386-0003` · Diancie (Mega) `0719-0001` · Dragalge (Mega) `0691-0001` · Drampa (Mega) `0780-0001` · Eiscue (Noice) `0875-0001` · Emboar (Mega) `0500-0001` · Enamorus (Therian) `0905-0001` · Excadrill (Mega) `0530-0001` · Exeggutor (Alola) `0103-0001` · Feraligatr (Mega) `0160-0001` · Floette (Mega) `0670-0006` · Gallade (Mega) `0475-0001` · Garchomp (Mega) `0445-0001` · Gengar (Mega) `0094-0001` · Geodude (Alola) `0074-0001` · Giratina (Origin Alternate) `0487-0003` · Giratina (Origin) `0487-0001` · Glalie (Mega) `0362-0001` · Glimmora (Mega) `0970-0001` · Golem (Alola) `0076-0001` · Golurk (Mega) `0623-0001` · Gourgeist (Large) `0711-0002` · Gourgeist (Small) `0711-0001` · Gourgeist (Super) `0711-0003` · Graveler (Alola) `0075-0001` · Grimer (Alola) `0088-0001` · Groudon (Primal) `0383-0001` · Growlithe (Hisui) `0058-0001` · Hawlucha (Mega) `0701-0001` · Heatran (Mega) `0485-0001` · Heracross (Mega) `0214-0001` · Houndoom (Mega) `0229-0001` · Indeedee (Alternate, Female) `0876-0001-f` · Indeedee (Female) `0876-f` · Kangaskhan (Mega) `0115-0001` · Kyogre (Primal) `0382-0001` · Kyurem (Black Skytemple) `0646-0007` · Kyurem (Black) `0646-0001` · Kyurem (White Skytemple) `0646-0006` · Kyurem (White) `0646-0002` · Landorus (Therian) `0645-0001` · Latias (Mega) `0380-0001` · Latios (Mega) `0381-0001` · Lilligant (Hisui) `0549-0001` · Linoone (Galar) `0264-0001` · Lucario (Mega Z) `0448-0002` · Lycanroc (Dusk) `0745-0002` · Malamar (Mega) `0687-0001` · Manectric (Mega) `0310-0001` · Mawile (Mega) `0303-0001` · Meganium (Mega) `0154-0001` · Meowstic (Mega) `0678-0001` · Meowth (Alola) `0052-0001` · Meowth (Galar) `0052-0002` · Mewtwo (Mega X) `0150-0001` · Mewtwo (Mega Y) `0150-0002` · Miraidon (Low Power) `1008-0001` · Muk (Alola) `0089-0001` · Necrozma (Dawn Wings) `0800-0002` · Necrozma (Dusk Mane) `0800-0001` · Necrozma (Ultra) `0800-0003` · Ogerpon (Cornerstone Mask) `1017-0007` · Ogerpon (Cornerstone Tera) `1017-0011` · Ogerpon (Cornerstone) `1017-0003` · Ogerpon (Hearthflame Mask) `1017-0006` · Ogerpon (Hearthflame Tera) `1017-0010` · Ogerpon (Hearthflame) `1017-0002` · Ogerpon (Teal Tera) `1017-0008` · Ogerpon (Wellspring Mask) `1017-0005` · Ogerpon (Wellspring Tera) `1017-0009` · Ogerpon (Wellspring) `1017-0001` · Oinkologne (Female) `0916-f` · Oricorio (Pa U) `0741-0002` · Oricorio (Pom Pom) `0741-0001` · Oricorio (Sensu) `0741-0003` · Persian (Alola) `0053-0001` · Pidgeot (Mega) `0018-0001` · Pikachu (Cosplay) `0025-0007` · Pikachu (Libre) `0025-0006` · Pinsir (Mega) `0127-0001` · Ponyta (Galar Alternate) `0077-0002` · Ponyta (Galar) `0077-0001` · Pumpkaboo (Large) `0710-0002` · Pumpkaboo (Small) `0710-0001` · Pumpkaboo (Super) `0710-0003` · Pyroar (Mega) `0668-0001` · Qwilfish (Hisui) `0211-0001` · Rapidash (Galar) `0078-0001` · Raticate (Alola) `0020-0001` · Rattata (Alola) `0019-0001` · Rayquaza (Mega) `0384-0001` · Rotom (Fan) `0479-0004` · Rotom (Frost) `0479-0003` · Rotom (Heat) `0479-0001` · Rotom (Mow) `0479-0005` · Rotom (Wash) `0479-0002` · Salamence (Mega) `0373-0001` · Sceptile (Mega) `0254-0001` · Scizor (Mega) `0212-0001` · Scolipede (Mega) `0545-0001` · Scovillain (Mega) `0952-0001` · Scrafty (Mega) `0560-0001` · Shaymin (Sky) `0492-0001` · Silvally (Bug) `0773-0006` · Silvally (Dark) `0773-0016` · Silvally (Dragon) `0773-0015` · Silvally (Electric) `0773-0012` · Silvally (Fairy) `0773-0017` · Silvally (Fighting) `0773-0001` · Silvally (Fire) `0773-0009` · Silvally (Flying) `0773-0002` · Silvally (Ghost) `0773-0007` · Silvally (Grass) `0773-0011` · Silvally (Ground) `0773-0004` · Silvally (Ice) `0773-0014` · Silvally (Poison) `0773-0003` · Silvally (Psychic) `0773-0013` · Silvally (Rock) `0773-0005` · Silvally (Steel) `0773-0008` · Silvally (Water) `0773-0010` · Sliggoo (Hisui) `0705-0001` · Slowbro (Galar) `0080-0001` · Slowking (Galar) `0199-0001` · Slowpoke (Galar) `0079-0001` · Sneasel (Hisui) `0215-0001` · Squawkabilly (White) `0931-0003` · Squawkabilly (Yellow) `0931-0002` · Starmie (Mega) `0121-0001` · Stunfisk (Galar) `0618-0001` · Tatsugiri (Mega) `0978-0003` · Tauros (Paldea Aqua) `0128-0003` · Terapagos (Stellar) `1024-0002` · Terapagos (Terastal) `1024-0001` · Toxtricity (Lowkey) `0849-0001` · Tyranitar (Mega) `0248-0001` · Ursaluna (Bloodmoon) `0901-0001` · Urshifu (Rapid Strike) `0892-0001` · Victreebel (Mega) `0071-0001` · Vulpix (Alola) `0037-0001` · Weezing (Galar) `0110-0001` · Wooper (Paldea) `0194-0002` · Wormadam (Trash) `0413-0002` · Xerneas (Neutral) `0716-0001` · Yamask (Galar) `0562-0001` · Zacian (Crowned Sword) `0888-0001` · Zamazenta (Crowned Shield) `0889-0001` · Zigzagoon (Galar) `0263-0001` · Zorua (Hisui) `0570-0001` · Zygarde (10) `0718-0001` · Zygarde (Complete Skytemple) `0718-0006` · Zygarde (Complete) `0718-0002` · Zygarde (Mega Skytemple) `0718-0007` · Zygarde (Mega) `0718-0005`

</details>

<details><summary>Đủ 11 hoạt ảnh · pmd-sprites: skin (502)</summary>

Absol (skin Alternate) `0359-0004` · Aerodactyl (skin Altcolor) `0142-0002` · Aggron (skin Altcolor) `0306-0003` · Aggron (skin Cutscene Altcolor) `0306-0004` · Alcremie (skin Berry Sweet) `0869-0001` · Alcremie (skin Caramel Swirl Berry Sweet) `0869-0050` · Alcremie (skin Caramel Swirl Clover Sweet) `0869-0053` · Alcremie (skin Caramel Swirl Flower Sweet) `0869-0054` · Alcremie (skin Caramel Swirl Love Sweet) `0869-0051` · Alcremie (skin Caramel Swirl Ribbon Sweet) `0869-0055` · Alcremie (skin Caramel Swirl Star Sweet) `0869-0052` · Alcremie (skin Caramel Swirl Strawberry Sweet) `0869-0049` · Alcremie (skin Clover Sweet) `0869-0004` · Alcremie (skin Flower Sweet) `0869-0005` · Alcremie (skin Lemon Cream Berry Sweet) `0869-0029` · Alcremie (skin Lemon Cream Clover Sweet) `0869-0032` · Alcremie (skin Lemon Cream Flower Sweet) `0869-0033` · Alcremie (skin Lemon Cream Love Sweet) `0869-0030` · Alcremie (skin Lemon Cream Ribbon Sweet) `0869-0034` · Alcremie (skin Lemon Cream Star Sweet) `0869-0031` · Alcremie (skin Lemon Cream Strawberry Sweet) `0869-0028` · Alcremie (skin Love Sweet) `0869-0002` · Alcremie (skin Matcha Cream Berry Sweet) `0869-0015` · Alcremie (skin Matcha Cream Clover Sweet) `0869-0018` · Alcremie (skin Matcha Cream Flower Sweet) `0869-0019` · Alcremie (skin Matcha Cream Love Sweet) `0869-0016` · Alcremie (skin Matcha Cream Ribbon Sweet) `0869-0020` · Alcremie (skin Matcha Cream Star Sweet) `0869-0017` · Alcremie (skin Matcha Cream Strawberry Sweet) `0869-0014` · Alcremie (skin Mint Cream Berry Sweet) `0869-0022` · Alcremie (skin Mint Cream Clover Sweet) `0869-0025` · Alcremie (skin Mint Cream Flower Sweet) `0869-0026` · Alcremie (skin Mint Cream Love Sweet) `0869-0023` · Alcremie (skin Mint Cream Ribbon Sweet) `0869-0027` · Alcremie (skin Mint Cream Star Sweet) `0869-0024` · Alcremie (skin Mint Cream Strawberry Sweet) `0869-0021` · Alcremie (skin Rainbow Swirl Berry Sweet) `0869-0057` · Alcremie (skin Rainbow Swirl Clover Sweet) `0869-0060` · Alcremie (skin Rainbow Swirl Flower Sweet) `0869-0061` · Alcremie (skin Rainbow Swirl Love Sweet) `0869-0058` · Alcremie (skin Rainbow Swirl Ribbon Sweet) `0869-0062` · Alcremie (skin Rainbow Swirl Star Sweet) `0869-0059` · Alcremie (skin Rainbow Swirl Strawberry Sweet) `0869-0056` · Alcremie (skin Ribbon Sweet) `0869-0006` · Alcremie (skin Ruby Cream Berry Sweet) `0869-0008` · Alcremie (skin Ruby Cream Clover Sweet) `0869-0011` · Alcremie (skin Ruby Cream Flower Sweet) `0869-0012` · Alcremie (skin Ruby Cream Love Sweet) `0869-0009` · Alcremie (skin Ruby Cream Ribbon Sweet) `0869-0013` · Alcremie (skin Ruby Cream Star Sweet) `0869-0010` · Alcremie (skin Ruby Cream Strawberry Sweet) `0869-0007` · Alcremie (skin Ruby Swirl Berry Sweet) `0869-0043` · Alcremie (skin Ruby Swirl Clover Sweet) `0869-0046` · Alcremie (skin Ruby Swirl Flower Sweet) `0869-0047` · Alcremie (skin Ruby Swirl Love Sweet) `0869-0044` · Alcremie (skin Ruby Swirl Ribbon Sweet) `0869-0048` · Alcremie (skin Ruby Swirl Star Sweet) `0869-0045` · Alcremie (skin Ruby Swirl Strawberry Sweet) `0869-0042` · Alcremie (skin Salted Cream Berry Sweet) `0869-0036` · Alcremie (skin Salted Cream Clover Sweet) `0869-0039` · Alcremie (skin Salted Cream Flower Sweet) `0869-0040` · Alcremie (skin Salted Cream Love Sweet) `0869-0037` · Alcremie (skin Salted Cream Ribbon Sweet) `0869-0041` · Alcremie (skin Salted Cream Star Sweet) `0869-0038` · Alcremie (skin Salted Cream Strawberry Sweet) `0869-0035` · Alcremie (skin Star Sweet) `0869-0003` · Applin (skin No Apple) `0840-0001` · Araquanid (skin Totem) `0752-t` · Arbok (skin Alternate) `0024-0002` · Arcanine (skin Altcolor) `0059-0002` · Archeops (skin Alternate) `0567-0001` · Ariados (skin Altcolor) `0168-0001` · Armaldo (skin Altcolor) `0348-0002` · Articuno (skin Alternate) `0144-0003` · Bagon (skin Altcolor) `0371-0001` · Banette (skin Altcolor) `0354-0003` · Basculin (skin Blue) `0550-0001` · Basculin (skin White) `0550-0002` · Bastiodon (skin Altcolor) `0411-0001` · Bayleef (skin Altcolor) `0153-0001` · Beautifly (skin Female) `0267-f` · Bellsprout (skin Altcolor) `0069-0001` · Bibarel (skin Cutscene, Female) `0400-0001-f` · Bibarel (skin Female) `0400-f` · Bidoof (skin Cutscene, Female) `0399-0001-f` · Bidoof (skin Female) `0399-f` · Blastoise (skin Altcolor) `0009-0004` · Blaziken (skin Alternate) `0257-0002` · Blaziken (skin Female) `0257-f` · Bonsly (skin Altcolor) `0438-0001` · Bronzong (skin Altcolor) `0437-0001` · Bronzor (skin Altcolor) `0436-0001` · Buizel (skin Female) `0418-f` · Bulbasaur (skin Altcolor) `0001-0001` · Burmy (skin Sand) `0412-0001` · Burmy (skin Trash) `0412-0002` · Butterfree (skin Altcolor, Female) `0012-0002-f` · Butterfree (skin Altcolor) `0012-0002` · Butterfree (skin Female) `0012-f` · Cacturne (skin Female) `0332-f` · Camerupt (skin Altcolor Male) `0323-0002-0001` · Camerupt (skin Altcolor) `0323-0002` · Camerupt (skin Altcolor) `0323-0002` · Charizard (skin Altcolor) `0006-0004` · Charizard (skin Alternate) `0006-0005` · Charmeleon (skin Altcolor) `0005-0001` · Cherrim (skin Altcolor) `0421-0002` · Cherrim (skin Sunshine) `0421-0001` · Chimecho (skin Altcolor) `0358-0002` · Chinchou (skin Alternate) `0170-0001` · Chingling (skin Altcolor) `0433-0001` · Claydol (skin Altcolor) `0344-0001` · Cloyster (skin Altcolor) `0091-0001` · Combee (skin Female) `0415-f` · Combusken (skin Female) `0256-f` · Corphish (skin Cutscene Altcolor) `0341-0003` · Cradily (skin Altcolor) `0346-0001` · Croagunk (skin Altcolor, Female) `0453-0002-f` · Croagunk (skin Altcolor) `0453-0002` · Croagunk (skin Cutscene Altcolor, Female) `0453-0003-f` · Croagunk (skin Cutscene Altcolor) `0453-0003` · Croagunk (skin Cutscene, Female) `0453-0001-f` · Croagunk (skin Female) `0453-f` · Crobat (skin Altcolor) `0169-0001` · Cyndaquil (skin Altcolor) `0155-0001` · Darkrai (skin Altcolor) `0491-0003` · Darkrai (skin Cutscene Altcolor) `0491-0004` · Deerling (skin Autumn) `0585-0002` · Deerling (skin Summer) `0585-0001` · Deerling (skin Winter) `0585-0003` · Deoxys (skin Altcolor) `0386-0004` · Dialga (skin Altcolor) `0483-0003` · Dialga (skin Cutscene Altcolor) `0483-0006` · Dialga (skin Primal) `0483-0002` · Donphan (skin Female) `0232-f` · Dragonite (skin Altcolor) `0149-0002` · Dratini (skin Altcolor) `0147-0001` · Drifblim (skin Altcolor) `0426-0001` · Drifloon (skin Altcolor) `0425-0001` · Drowzee (skin Altcolor) `0096-0002` · Drowzee (skin Cutscene Altcolor) `0096-0003` · Dudunsparce (skin Three-Segment) `0982-0001` · Dunsparce (skin Altcolor) `0206-0002` · Duskull (skin Altcolor) `0355-0001` · Dustox (skin Altcolor) `0269-0001` · Eevee (skin Alternate, Female) `0133-0002-f` · Eevee (skin Alternate) `0133-0002` · Eevee (skin Female) `0133-f` · Empoleon (skin Altcolor) `0395-0001` · Entei (skin Altcolor) `0244-0002` · Espeon (skin Altcolor) `0196-0001` · Exeggutor (skin Altcolor) `0103-0002` · Exploud (skin Alternate) `0295-0001` · Flabébé (skin Blue) `0669-0003` · Flabébé (skin Orange) `0669-0002` · Flabébé (skin White) `0669-0004` · Flabébé (skin Yellow) `0669-0001` · Flareon (skin Altcolor) `0136-0001` · Floatzel (skin Female) `0419-f` · Floette (skin Blue) `0670-0003` · Floette (skin Orange) `0670-0002` · Floette (skin White) `0670-0004` · Floette (skin Yellow) `0670-0001` · Forretress (skin Altcolor) `0205-0001` · Furfrou (skin Dandy) `0676-0006` · Furfrou (skin Debutante) `0676-0004` · Furfrou (skin Diamond) `0676-0003` · Furfrou (skin Heart) `0676-0001` · Furfrou (skin Kabuki) `0676-0008` · Furfrou (skin La Reine) `0676-0007` · Furfrou (skin Matron) `0676-0005` · Furfrou (skin Pharaoh) `0676-0009` · Furfrou (skin Star) `0676-0002` · Furret (skin Alternate) `0162-0001` · Gabite (skin Female) `0444-f` · Gallade (skin Altcolor) `0475-0002` · Garchomp (skin Altcolor, Female) `0445-0003-f` · Garchomp (skin Altcolor) `0445-0003` · Garchomp (skin Female) `0445-f` · Genesect (skin Burn) `0649-0003` · Genesect (skin Chill) `0649-0004` · Genesect (skin Douse) `0649-0001` · Genesect (skin Shock) `0649-0002` · Geodude (skin Altcolor) `0074-0002` · Gible (skin Female) `0443-f` · Giratina (skin Altcolor) `0487-0002` · Glaceon (skin Altcolor) `0471-0001` · Glameow (skin Alternate) `0431-0001` · Gligar (skin Altcolor) `0207-0001` · Gligar (skin Alternate) `0207-0004` · Gligar (skin Cutscene Altcolor) `0207-0003` · Gliscor (skin Altcolor) `0472-0001` · Gloom (skin Altcolor, Female) `0044-0001-f` · Gloom (skin Altcolor) `0044-0001` · Gloom (skin Female) `0044-f` · Golbat (skin Altcolor) `0042-0002` · Golbat (skin Alternate) `0042-0001` · Goldeen (skin Altcolor) `0118-0001` · Golduck (skin Altcolor) `0055-0001` · Golem (skin Altcolor) `0076-0002` · Golem (skin Cutscene Altcolor) `0076-0004` · Golisopod (skin Alternate) `0768-0002` · Gourgeist (skin PMD) `0711` · Granbull (skin Altcolor) `0210-0001` · Graveler (skin Altcolor) `0075-0002` · Grovyle (skin Altcolor) `0253-0002` · Growlithe (skin Altcolor) `0058-0002` · Grumpig (skin Altcolor) `0326-0001` · Gulpin (skin Female) `0316-f` · Gumshoos (skin Totem) `0735-t` · Gyarados (skin Altcolor, Female) `0130-0002-f` · Gyarados (skin Altcolor) `0130-0002` · Gyarados (skin Female) `0130-f` · Gyarados (skin PMD) `0130` · Happiny (skin Altcolor) `0440-0001` · Heatran (skin Altcolor) `0485-0002` · Hippopotas (skin Female) `0449-f` · Hippowdon (skin Female) `0450-f` · Ho-Oh (skin Alternate) `0250-0001` · Honchkrow (skin Altcolor) `0430-0001` · Hoppip (skin Altcolor) `0187-0001` · Hoppip (skin Beta) `0187-0002` · Horsea (skin Altcolor) `0116-0001` · Houndoom (skin Altcolor) `0229-0002` · Houndour (skin Altcolor) `0228-0001` · Igglybuff (skin Cutscene Altcolor) `0174-0003` · Illumise (skin Altcolor) `0314-0002` · Ivysaur (skin Altcolor) `0002-0001` · Jigglypuff (skin Altcolor) `0039-0002` · Jirachi (skin Altcolor) `0385-0001` · Jirachi (skin Cutscene Altcolor) `0385-0003` · Jumpluff (skin Altcolor) `0189-0002` · Jynx (skin Alternate) `0124-0001` · Kabutops (skin Altcolor) `0141-0001` · Kangaskhan (skin Altcolor) `0115-0004` · Kecleon (skin Altcolor) `0352-0004` · Kecleon (skin Purple Cutscene) `0352-0003` · Kecleon (skin Purple) `0352-0001` · Kingler (skin Altcolor) `0099-0002` · Krabby (skin Altcolor) `0098-0001` · Kyogre (skin Altcolor) `0382-0002` · Lairon (skin Altcolor) `0305-0001` · Lanturn (skin Altcolor) `0171-0001` · Lapras (skin Alternate) `0131-0002` · Larvitar (skin Alternate) `0246-0001` · Ledian (skin Altcolor, Female) `0166-0001-f` · Ledian (skin Altcolor) `0166-0001` · Ledian (skin Female) `0166-f` · Ledyba (skin Altcolor, Female) `0165-0001-f` · Ledyba (skin Altcolor) `0165-0001` · Ledyba (skin Female) `0165-f` · Lickitung (skin Altcolor) `0108-0001` · Lombre (skin Altcolor) `0271-0002` · Lombre (skin Cutscene Altcolor) `0271-0003` · Ludicolo (skin Altcolor) `0272-0002` · Ludicolo (skin Cutscene Altcolor) `0272-0003` · Lugia (skin Shadow) `0249-0001` · Lumineon (skin Female) `0457-f` · Luxio (skin Altcolor, Female) `0404-0001-f` · Luxio (skin Altcolor) `0404-0001` · Luxio (skin Female) `0404-f` · Luxray (skin Altcolor, Female) `0405-0001-f` · Luxray (skin Altcolor) `0405-0001` · Luxray (skin Female) `0405-f` · Magby (skin Altcolor) `0240-0001` · Magcargo (skin Altcolor) `0219-0001` · Magearna (skin Original) `0801-0001` · Magearna (skin Silver) `0801s` · Magikarp (skin Female) `0129-f` · Magneton (skin Altcolor) `0082-0001` · Makuhita (skin Altcolor) `0296-0001` · Mantine (skin Altcolor) `0226-0002` · Mantine (skin Alternate Altcolor) `0226-0003` · Mantine (skin Alternate) `0226-0001` · Mantyke (skin Altcolor) `0458-0001` · Mareep (skin Altcolor) `0179-0001` · Marowak (skin Altcolor) `0105-0002` · Marshtomp (skin Altcolor) `0259-0001` · Masquerain (skin Altcolor) `0284-0001` · Maushold (skin Baby) `0925-0002` · Maushold (skin Three) `0925-0001` · Mawile (skin Altcolor) `0303-0003` · Meganium (skin Alternate2, Female) `0154-0003-f` · Meganium (skin Alternate2) `0154-0003` · Meganium (skin Female) `0154-f` · Metagross (skin Altcolor) `0376-0002` · Metang (skin Altcolor) `0375-0001` · Mew (skin Alternate) `0151-0001` · Mewtwo (Mega X) (skin Shadow) `0150-0004` · Mewtwo (Mega Y) (skin Shadow) `0150-0008` · Mewtwo (skin Shadow) `0150-0003` · Milotic (skin Alternate, Female) `0350-0001-f` · Milotic (skin Alternate) `0350-0001` · Milotic (skin Female) `0350-f` · Mime Jr. (skin Altcolor) `0439-0001` · Minior (skin Blue) `0774-0005` · Minior (skin Green) `0774-0004` · Minior (skin Indigo) `0774-0006` · Minior (skin Orange) `0774-0002` · Minior (skin Red) `0774-0001` · Minior (skin Violet) `0774-0007` · Minior (skin Yellow) `0774-0003` · Misdreavus (skin Altcolor) `0200-0001` · Mismagius (skin Altcolor) `0429-0001` · Moltres (skin Alternate) `0146-0003` · Mr. Mime (skin Altcolor) `0122-0002` · Mudkip (skin Alternate) `0258-0001` · Munchlax (skin Altcolor) `0446-0001` · Murkrow (skin Altcolor) `0198-0001` · Nidoking (skin Altcolor) `0034-0001` · Nidoqueen (skin Alternate) `0031-0001` · Nidoran-M (skin Altcolor) `0032-0001` · Nidorina (skin Altcolor) `0030-0001` · Nidorino (skin Altcolor) `0033-0001` · Nincada (skin Altcolor) `0290-0001` · Ninetales (skin Altcolor) `0038-0002` · Ninetales (skin Alternate) `0038-0004` · Nosepass (skin Altcolor) `0299-0001` · Numel (skin Alternate, Female) `0322-0001-f` · Numel (skin Alternate) `0322-0001` · Numel (skin Female) `0322-f` · Nuzleaf (skin Altcolor, Female) `0274-0001-f` · Nuzleaf (skin Altcolor) `0274-0001` · Nuzleaf (skin Female) `0274-f` · Octillery (skin Cutscene Altcolor) `0224-0003` · Ogerpon (skin Teal Mask) `1017-0004` · Onix (skin Altcolor) `0095-0001` · Pachirisu (skin Female) `0417-f` · Paras (skin Altcolor) `0046-0001` · Parasect (skin Altcolor) `0047-0001` · Phanpy (skin Alternate) `0231-0001` · Pikachu (skin Alola Cap) `0025-0013` · Pikachu (skin Belle) `0025-0003` · Pikachu (skin Female) `0025-f` · Pikachu (skin Hoenn Cap) `0025-0009` · Pikachu (skin Kalos Cap) `0025-0012` · Pikachu (skin Original Cap) `0025-0008` · Pikachu (skin Partner Cap) `0025-0014` · Pikachu (skin PhD) `0025-0005` · Pikachu (skin Pop Star) `0025-0004` · Pikachu (skin Rock Star) `0025-0002` · Pikachu (skin Sinnoh Cap) `0025-0010` · Pikachu (skin Unova Cap) `0025-0011` · Pikachu (skin World Cap) `0025-0015` · Piplup (skin Altcolor) `0393-0001` · Poltchageist (skin Artisan) `1012` · Polteageist (skin Antique) `0855` · Ponyta (skin Altcolor) `0077-0003` · Porygon (skin Altcolor) `0137-0001` · Porygon-Z (skin Altcolor) `0474-0001` · Probopass (skin Altcolor) `0476-0002` · Probopass (skin Beta) `0476-0001` · Purugly (skin Altcolor) `0432-0001` · Quagsire (skin Altcolor) `0195-0001` · Quilava (skin Altcolor) `0156-0001` · Qwilfish (skin Alternate) `0211-0002` · Raichu (skin Female) `0026-f` · Raticate (Alola) (skin Totem) `0020-0001-t` · Raticate (skin Altcolor) `0020-0002` · Rattata (skin Altcolor) `0019-0002` · Rattata (skin Alternate) `0019-0003` · Rayquaza (skin Altcolor) `0384-0002` · Regice (skin Altcolor) `0378-0001` · Regirock (skin Altcolor) `0377-0001` · Registeel (skin Altcolor) `0379-0001` · Relicanth (skin Female) `0369-f` · Remoraid (skin Altcolor) `0223-0001` · Reshiram (skin Skytemple) `0643-0001` · Rhydon (skin Altcolor) `0112-0001` · Rhyhorn (skin Female) `0111-f` · Roselia (skin Altcolor) `0315-0001` · Roserade (skin Female) `0407-f` · Rotom (skin Drone) `0479-0008` · Salamence (skin Altcolor) `0373-0002` · Salazzle (skin Totem) `0758-t` · Sawsbuck (skin Autumn) `0586-0002` · Sawsbuck (skin Summer) `0586-0001` · Sawsbuck (skin Winter) `0586-0003` · Scizor (skin Cutscene Altcolor) `0212-0005` · Scyther (skin Altcolor) `0123-0001` · Seaking (skin Altcolor) `0119-0001` · Sealeo (skin Altcolor) `0364-0001` · Sentret (skin Altcolor) `0161-0001` · Seviper (skin Altcolor) `0336-0001` · Sharpedo (skin Altcolor) `0319-0002` · Shaymin (skin Altcolor) `0492-0003` · Shellder (skin Altcolor) `0090-0001` · Shellos (skin East) `0422-0001` · Shiftry (skin Cutscene, Female) `0275-0001-f` · Shiftry (skin Female) `0275-f` · Shinx (skin Altcolor, Female) `0403-0001-f` · Shinx (skin Altcolor) `0403-0001` · Shinx (skin Female) `0403-f` · Shroomish (skin Altcolor) `0285-0001` · Sinistcha (skin Masterpiece) `1013` · Sinistea (skin Antique) `0854` · Skiploom (skin Altcolor) `0188-0001` · Skitty (skin Alternate) `0300-0001` · Skuntank (skin Altcolor) `0435-0002` · Slowbro (skin Alternate) `0080-0003` · Slowking (skin Altcolor) `0199-0002` · Slowpoke (skin Altcolor) `0079-0002` · Slugma (skin Altcolor) `0218-0002` · Smeargle (skin Altcolor) `0235-0001` · Sneasel (skin Alternate) `0215-0003` · Snorlax (skin Altcolor) `0143-0002` · Snover (skin Female) `0459-f` · Snubbull (skin Altcolor) `0209-0001` · Spheal (skin Altcolor) `0363-0001` · Spinda (skin Altcolor) `0327-0002` · Spinda (skin Cutscene Altcolor) `0327-0003` · Spiritomb (skin Cutscene Altcolor) `0442-0003` · Squawkabilly (skin Blue) `0931-0001` · Stantler (skin Altcolor) `0234-0001` · Staraptor (skin Female) `0398-f` · Staravia (skin Female) `0397-f` · Starly (skin Female) `0396-f` · Steelix (skin Female) `0208-f` · Stunky (skin Altcolor) `0434-0001` · Suicune (skin Altcolor) `0245-0002` · Sunflora (skin Altcolor) `0192-0002` · Sunkern (skin Beta) `0191-0001` · Swalot (skin Altcolor, Female) `0317-0001-f` · Swalot (skin Altcolor) `0317-0001` · Swalot (skin Female) `0317-f` · Swampert (skin Altcolor) `0260-0002` · Tandemaus (skin Pants) `0924-0002` · Tandemaus (skin Shirt) `0924-0001` · Tangela (skin Altcolor) `0114-0001` · Tangrowth (skin Altcolor, Female) `0465-0001-f` · Tangrowth (skin Altcolor) `0465-0001` · Tangrowth (skin Female) `0465-f` · Tatsugiri (Mega) (skin Droopy) `0978-0005` · Tatsugiri (Mega) (skin Stretchy) `0978-0004` · Tatsugiri (skin Droopy) `0978-0002` · Tatsugiri (skin Stretchy) `0978-0001` · Tentacool (skin Altcolor) `0072-0001` · Tentacruel (skin Altcolor) `0073-0001` · Tepig (skin Beta) `0498-0001` · Ting-Lu (skin Temp) `1003-0001` · Torkoal (skin Altcolor) `0324-0002` · Torterra (skin Altcolor) `0389-0001` · Tropius (skin Altcolor) `0357-0001` · Turtwig (skin Altcolor) `0387-0001` · Typhlosion (skin Altcolor) `0157-0002` · Tyranitar (skin Alternate) `0248-0003` · Tyrogue (skin Altcolor) `0236-0001` · Umbreon (skin Altcolor) `0197-0001` · Unfezant (skin Female) `0521-f` · Ursaring (skin Altcolor) `0217-0001` · Vaporeon (skin Altcolor) `0134-0001` · Venomoth (skin Altcolor) `0049-0001` · Venonat (skin Altcolor) `0048-0001` · Venusaur (skin Alternate, Female) `0003-0003-f` · Venusaur (skin Alternate) `0003-0003` · Venusaur (skin Female) `0003-f` · Victreebel (skin Altcolor) `0071-0002` · Vikavolt (skin Totem) `0738-t` · Vileplume (skin Alternate, Female) `0045-0001-f` · Vileplume (skin Alternate) `0045-0001` · Vileplume (skin Female) `0045-f` · Vivillon (skin Archipelago) `0666-0009` · Vivillon (skin Continental) `0666-0004` · Vivillon (skin Elegant) `0666-0006` · Vivillon (skin Fancy) `0666-0018` · Vivillon (skin Garden) `0666-0005` · Vivillon (skin High Plains) `0666-0010` · Vivillon (skin Icy Snow) `0666-0001` · Vivillon (skin Jungle) `0666-0017` · Vivillon (skin Marine) `0666-0008` · Vivillon (skin Modern) `0666-0007` · Vivillon (skin Monsoon) `0666-0013` · Vivillon (skin Ocean) `0666-0016` · Vivillon (skin Pokeball) `0666-0019` · Vivillon (skin Polar) `0666-0002` · Vivillon (skin River) `0666-0012` · Vivillon (skin Sandstorm) `0666-0011` · Vivillon (skin Savannah) `0666-0014` · Vivillon (skin Sun) `0666-0015` · Vivillon (skin Tundra) `0666-0003` · Vulpix (skin Altcolor) `0037-0002` · Vulpix (skin Alternate) `0037-0003` · Wailmer (skin Alternate) `0320-0001` · Wailord (skin PMD) `0321` · Walrein (skin Alternate) `0365-0002` · Wartortle (skin Altcolor) `0008-0001` · Weedle (skin Altcolor) `0013-0001` · Weepinbell (skin Altcolor) `0070-0001` · Weezing (skin Altcolor) `0110-0002` · Whiscash (skin Altcolor) `0340-0001` · Whismur (skin Altcolor) `0293-0001` · Wigglytuff (skin Altcolor) `0040-0004` · Wishiwashi (skin PMD) `0746` · Wooloo (skin Alternate) `0831-0001` · Wooper (skin Altcolor, Female) `0194-0003-f` · Wooper (skin Altcolor) `0194-0003` · Wooper (skin Female) `0194-f` · Wormadam (skin Sand) `0413-0001` · Zapdos (skin Altcolor) `0145-0003` · Zarude (skin Dada) `0893-0001` · Zigzagoon (skin Alternate) `0263-0002` · Zubat (skin Altcolor) `0041-0002`

</details>

<!-- animations:end -->
