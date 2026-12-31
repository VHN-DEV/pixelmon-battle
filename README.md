# Pixelmon Battle

Game chơi offline: đấu với bot, Battle Royale và Asterra Adventure, chạy trên chính engine của game (`engine.bundle.js`). Có bản web (chạy bằng Node) và bản app Android (WebView).

## Yêu cầu

- Node.js 22 trở lên
- Android Studio (Android SDK 36) và JDK 17 trở lên: chỉ cần khi build APK, xem [Build APK](#build-apk)

## Lệnh

```bash
npm install        # cài esbuild (nén JS/CSS) và Prettier (định dạng code)
npm run dev        # chạy game từ src/ (mã dễ đọc)       → http://localhost:8765
npm run build      # nén src/ ra dist/ (.min.js, .min.css)
npm run preview    # build rồi chạy bản nén từ dist/      → http://localhost:8765
npm test           # chạy mọi test (30–60 phút); một phần: node --test tests/builder/*.test.js
npm run golden:record  # ghi lại các trận mẫu sau khi đổi luật đánh hay hiệu ứng (tests/golden/)
npm run format     # định dạng tests/, tools/, engine/ bằng Prettier
npm run animations # cập nhật danh sách hoạt ảnh của các loài: docs/hoat-anh.md
npm run pages      # dựng bản GitHub Pages vào _site/ (giống bản tự deploy)
npm run apk        # build APK Android → android/app/build/outputs/apk/debug/app-debug.apk
```

Bản web: https://vhn-dev.github.io/pixelmon-battle/. Mỗi lần push lên `main`, `.github/workflows/pages.yml` tự dựng lại và deploy (Settings → Pages → Source: GitHub Actions). GitHub Pages chỉ cho mỗi trang 1 GB, nên bản này:

- bỏ sprite shiny (`baked2/shiny/`, `assets/cards/shiny/`, ~770 MB) và mô hình 3D (`models3d/`, ~221 MB): không có nút ✨, trận chỉ chạy 2D;
- nén lại các tấm PNG (`scripts/shrink-pngs.js`), điểm ảnh giữ nguyên;
- đưa mọi đường dẫn gốc (`/assets/…`) vào thư mục con `/pixelmon-battle/`, chỉ trong `_site/`; mã trong repo vẫn giữ đường dẫn gốc.

## Build APK

```bash
npm run apk    # → android/app/build/outputs/apk/debug/app-debug.apk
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
├── engine/                Engine của trận đấu: build.js ghép bản gốc với các patch thành engine.bundle.js
│   ├── pb-ranked/         Engine gốc của web, không sửa tay
│   └── patches/           Mọi thay đổi của game này lên engine, mỗi thư mục một patch (thứ tự ở index.js)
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
│   ├── animations-report.js  Liệt kê loài đủ / thiếu hoạt ảnh → docs/hoat-anh.md
│   ├── import-pmd-variants.js  Nhập biến thể (đổi màu, giới tính…) từ SpriteCollab thành skin của loài đã có
│   ├── shrink-pngs.js     Nén PNG của bản GitHub Pages, không đổi điểm ảnh
│   └── build-pages.js     Dựng bản GitHub Pages → _site/
├── tests/                 Test tự động (npm test); tests/smoke.md là danh sách kiểm bằng tay
├── tools/                 Công cụ chạy tay: cắt sprite (sprites/), thêm loài và chiêu (species/), đồng bộ Adventure với web…
├── android/               App Android (WebView, đọc web từ assets của APK)
├── .github/workflows/pages.yml  Tự deploy GitHub Pages khi push lên main
├── dist/                  Kết quả build (tự sinh, không lên git)
├── _site/                 Bản GitHub Pages (tự sinh, không lên git)
└── docs/                  Tài liệu: ghi công, hoạt ảnh, quy ước code, trận đấu (battle/), sheet gốc của các bộ hình (smash/, PowerCristal…)
```

### Thứ tự phục vụ file

Mỗi URL được lấy từ thư mục đầu tiên có file đó:

1. `src/` (hoặc `dist/` khi preview và trong APK)
2. `public/`

Không thấy ở đâu thì trả về 404: game chạy hoàn toàn offline, không tải gì từ mạng.

### Quy ước

- Chỉ sửa trong `src/`, không sửa `dist/`, vì thư mục này bị xoá và tạo lại mỗi lần build.
- Engine nạp file theo đường dẫn của web (`/assets/…`, `/audio/…`), nên các thư mục con trong `public/` phải giữ đúng tên như trên web.
- Đổi engine bằng một patch trong `engine/patches/`, không sửa `engine/pb-ranked/`: build kiểm mã băm của bản gốc.
- Quy ước đặt tên và ghi chú: [docs/code-style.md](docs/code-style.md).
- Trang của game dùng `/offline/css/…` và `/offline/js/…`; khi build, các đường dẫn này được đổi sang bản `.min`.

### Ghi công hình

Nguồn, tác giả và giấy phép của từng bộ hình: [docs/ghi-cong.md](docs/ghi-cong.md).

### Tham số hữu ích khi thử

- `/?debug=1`: mở `window.__game` cho test
- `/adventure.html?advdebug=1`: mở `window.__adv` và `window.__advBattle`
