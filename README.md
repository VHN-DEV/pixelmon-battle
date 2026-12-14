# pixelmon-battle

Bản demo chơi offline: đấu với bot, Battle Royale và Hollen Adventure, chạy trên chính engine của game (`engine.bundle.js`). Có bản web (chạy bằng Node) và bản app Android (WebView).

## Yêu cầu

- Node.js 18 trở lên
- Android Studio / JDK 17 (chỉ cần khi build APK)

## Lệnh

```bash
npm install        # cài esbuild (công cụ nén JS/CSS)
npm run dev        # chạy demo từ src/ (mã dễ đọc)       → http://localhost:8765
npm run build      # nén src/ ra dist/ (.min.js, .min.css)
npm run preview    # build rồi chạy bản nén từ dist/      → http://localhost:8765
```

Build APK (tự chạy `npm run build` trước khi đóng gói web):

```bash
cd android
gradlew assembleDebug    # → android/app/build/outputs/apk/debug/app-debug.apk
```

## Cấu trúc thư mục

```
├── src/                   Mã của demo: sửa ở đây
│   ├── index.html         Trang chính: chọn đội, chọn chế độ, vào trận
│   ├── royale.html        Battle Royale (bản chép trang của web, đọc đội từ demo)
│   ├── adventure.html     Hollen Adventure (bản chép trang chủ của web)
│   ├── css/
│   │   ├── main.css       Giao diện riêng của trang chính
│   │   ├── royale.css
│   │   └── adventure.css
│   └── js/
│       ├── main.js        Logic trang chính: builder, đội bot, trận đấu, màn lật thẻ, thống kê
│       ├── royale.js      Logic Battle Royale
│       ├── adventure.js   Mở Adventure ngay khi vào trang
│       └── adventure-offline.js   Server Adventure giả lập trong trình duyệt (lưu vào localStorage)
│
├── public/                File tĩnh, phục vụ nguyên trạng theo đúng đường dẫn URL
│   ├── sprites/           Ảnh Pokémon cho builder
│   ├── shiny.json         Danh sách shiny (của web + phần demo thêm)
│   ├── adventure/         species.json, anims.json (của web + loài từ pmd-sprites) và tài nguyên Adventure
│   └── assets/ audio/ baked2/ models3d/ bundles/ fonts/ …   Tài nguyên game (ảnh, âm thanh, mô hình 3D…)
│
├── vendor/pixelmon-battle/  Mã của web game (engine.bundle.js, roster.js, app.js…): KHÔNG sửa
├── scripts/
│   ├── dev-server.js      Server phát triển (cổng 8765)
│   └── build.js           Nén src/ → dist/
├── android/               App Android (WebView, đọc web từ assets của APK)
├── dist/                  Kết quả build (tự sinh, không lên git)
└── docs/                  Tài liệu tham khảo, không lên git: my-web/ (mã nguồn web), pmd-sprites/
```

### Thứ tự phục vụ file

Mỗi URL được lấy từ thư mục đầu tiên có file đó:

1. `src/` (hoặc `dist/` khi preview và trong APK)
2. `public/`
3. `vendor/pixelmon-battle/`

Vì vậy, file của demo trong `public/` (ví dụ `shiny.json`, `adventure/species.json`) sẽ thay file cùng tên của web.
Không thấy ở đâu thì trả về 404: demo chạy hoàn toàn offline, không tải gì từ mạng.

### Quy ước

- Chỉ sửa trong `src/`, không sửa `dist/`, vì thư mục này bị xoá và tạo lại mỗi lần build.
- Không sửa `vendor/pixelmon-battle/`. Khi web cập nhật, chép lại từ `docs/my-web/` (trừ `index.html`).
- Engine nạp file theo đường dẫn của web (`/assets/…`, `/audio/…`), nên các thư mục con trong `public/` phải giữ đúng tên như trên web.
- Trang của demo dùng `/css/…` và `/js/…`; khi build, các đường dẫn này được đổi sang bản `.min`.

### Tham số hữu ích khi thử

- `/?debug=1`: mở `window.__game` cho test
- `/adventure.html?advdebug=1`: mở `window.__adv` và `window.__advBattle`
