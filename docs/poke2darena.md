# So sánh với poke2darena.com

Kiểm tra ngày 2026-12-22, đọc từ trang web và mã game của họ, chưa chơi thử.

**Kết luận:** đây là game khác, chạy engine khác. Pokémon, dạng và sàn đấu họ hơn mình đã được thêm vào game cùng ngày, và 8 chiêu đã làm đẹp hơn. Còn lại là chế độ chơi (mục 4) và 10 chiêu mình chưa có (mục 3).

| | Họ | Mình, trước | Mình, sau |
|---|---:|---:|---:|
| Số loài | 861 | 999 | 1.011 |
| Số chiêu | 119 | 502 | 502 |
| Số sàn | 6 | 60 | 66 |

**Bản quyền:** [trang About](https://poke2darena.com/about/) của họ cấm sao chép mã, hiệu ứng, sàn và giao diện. Chủ dự án đã xin và được họ cho phép dùng 6 sàn; nên giữ lại văn bản cho phép. Hình Pokémon thì không lấy của họ (mục 1).

## 1. Pokémon và dạng họ có, mình chưa có — **đã thêm đủ**

### 12 loài

| Dex | Loài | Dex | Loài |
|---|---|---|---|
| 0514 | Simisear | 0735 | Gumshoos |
| 0522 | Blitzle | 0756 | Shiinotic |
| 0538 | Throh | 0839 | Coalossal |
| 0564 | Tirtouga | 0866 | Mr. Rime |
| 0616 | Shelmet | 1001 | Wo-Chien |
| 0732 | Trumbeak | 1002 | Chien-Pao |

Ngày 30/12/2026 thêm nốt 14 loài mà họ cũng không có, nên game đủ mọi loài: Oranguru, Zarude, Squawkabilly, Maschiff, Mabosstiff, Shroodle, Brambleghast, Toedscruel, Klawf, Rabsca, Flamigo, Okidogi, Iron Boulder, Iron Crown.

### 40 dạng

| Nhóm | Số | Gồm |
|---|---:|---|
| Mega | 6 | Beedrill, Ampharos, Scizor, Salamence, Abomasnow, Mewtwo X |
| G-Max | 10 | Meowth, Eevee, Garbodor, Cinderace, Orbeetle, Drednaw, Coalossal, Flapple, Appletun, Hatterene (từ 2026-12-25 hoá khổng lồ ngay trong trận, không còn là skin) |
| Pikachu | 9 | Mũ Original, Hoenn, Sinnoh, Unova, Kalos, Alola, Partner, World; bản Starter |
| Totem | 10 | Raticate Alola, Marowak Alola, Gumshoos, Vikavolt, Ribombee, Araquanid, Lurantis, Togedemaru, Mimikyu, Kommo-o (Salazzle thêm sau, 2026-12-31) |
| Khác | 5 | Necrozma Dusk Mane, Necrozma Dawn Wings, Calyrex Ice Rider, Rockruff Dusk, Eevee Starter |

### Nguồn ảnh

SpriteCollab, nguồn ảnh 8 hướng của mình, chưa có ảnh trận cho nhóm trên (đã tra `tracker.json`), nên lấy từ ba nơi:

- **Coalossal, Mega Scizor, Mega Abomasnow:** bộ hình gốc của pbranked.com (`tools/sprites/site-sheets.js`).
- **Totem, Pikachu và Eevee Starter, Rockruff Own Tempo:** dùng lại hình loài gốc. Totem được phóng to đúng chiều cao Totem (`engine/patches/42-new-forms`).
- **Throh, Mega Ampharos:** tấm PMD của người hâm mộ, từ 30/12/2026 (`tools/sprites/fan-sheets.js`).
- **Số còn lại:** hình trước và hình lưng của Smogon Sprite Project trên Pokémon Showdown. `tools/sprites/showdown.js` dựng thành đủ 11 hoạt ảnh trận, bản thường và shiny. Vì dựng từ hai hình nên chúng ít hướng hơn bộ vẽ tay. Wo-Chien và Chien-Pao chưa ai vẽ hình lưng, đang dùng hình trước lật lại.

Khi SpriteCollab vẽ xong con nào thì thay bằng bộ của họ.

## 2. Sàn đấu — **đã thêm đủ 6 sàn**

| Sàn của họ | Tên trong game mình | Mã |
|---|---|---|
| Grass | Grass Stadium | `grassstadium` |
| Forest | Forest Clearing | `forestclearing` |
| Seaside | Seaside Deck | `seasidedeck` |
| Volcanic | Volcanic Crater | `volcaniccrater` |
| Ice | Frozen Rink | `frozenrink` |
| Ruins | Unown Ruins | `unownruins` |

Chiêu làm sàn phản ứng theo đúng chất liệu, như các sàn có sẵn: cỏ cháy, băng nứt và tan, gỗ ướt, đá vỡ (`src/offline/js/arena-floor.js`).

## 3. Hiệu ứng chiêu

63 chiêu của họ có hiệu ứng riêng. Mình đã có đủ 63 chiêu này.

### 8 chiêu đã làm đẹp hơn (2026-12-22, chỉ ở 2D)

Đã đặt 30 chiêu bộ mới của họ cạnh chiêu của mình. Phần lớn của mình hơn, vì có diễn xuất riêng: Crunch, Power Whip, Surf, Waterfall, Earth Power, Blizzard, Hurricane, Heat Wave, Draco Meteor. Tám chiêu sau thì họ rõ và đẹp hơn. Mỗi chiêu mới xem trên một Pokémon dùng nó, nên trước khi sửa phải xem lại trên vài con khác.

| Ưu tiên | Chiêu | Trước đây của mình (xem trên) | Họ làm hay ở chỗ | Đã làm |
|---:|---|---|---|---|
| 1 | Power Gem | Tia mảnh, hạt ngọc nhỏ (Persian) | Khối đá quý lớn, có mặt cắt, bay kèm mảnh tinh thể | Sáu viên ngọc hồng và xanh lớn dần thành vòng quanh thân, bay mũi trước, trúng thì vỡ thành mảnh |
| 2 | Iron Tail | Chỉ thấy chớp trắng (Raichu) | Lưỡi thép cong, có ánh lóe ở đầu | Đuôi hóa lưỡi thép, vệt thép cong theo cú quất, tia lửa khi trúng |
| 3 | Bug Buzz | Vài vòng cung màu vàng xanh (Masquerain) | Sóng răng cưa hai màu, tỏa ra từ cánh | Sóng răng cưa xanh và hổ phách tỏa rộng dần, hai bên mục tiêu rung theo |
| 4 | Seed Bomb | Hạt nhỏ, khó thấy (Chesnaught) | Hạt lớn có đuôi lửa, nổ bung vỏ | Hạt to có đuôi lửa, nổ sáng ra mảnh vỏ |
| 5 | Aqua Tail | Vệt nước ngắn (Nidoking) | Lưỡi nước cong trọn vòng quét | Lưỡi nước cong theo vòng quét của Nidoking, bắn giọt ra ngoài (loài khác đã đẹp từ bản sửa 35) |
| 6 | Iron Head | Chớp trắng (Mawile) | Mũi thép bọc phía trước lúc lao tới | Mũi thép trước đầu, rẽ gió hai bên khi lao |
| 7 | Take Down | Vệt gió mảnh (Luvdisc) | Mũi sóng vàng lớn dần theo tốc độ | Mũi sóng vàng lớn dần theo tốc độ |
| 8 | Poison Jab | Vệt tím ngắn (Nidoking) | Ba mũi đâm, giọt độc văng | Ba mũi độc xuyên qua mục tiêu, giọt độc đọng lại rồi chảy xuống |

Tất cả vẽ mới bằng công cụ của game (engine/patches/43-bold-strikes), không chép hình của họ; muốn dùng thẳng hình thì phải xin phép riêng cho phần hiệu ứng. Không tìm được mô tả cảnh anime của các chiêu này, nên hình dựa vào mô tả chiêu trong game gốc. Sát thương, thời điểm và diễn biến trận không đổi. Loài có hình vẽ riêng vẫn giữ hình riêng.

2.5D và 3D giữ nguyên hiệu ứng cũ: khung nhìn đó đánh dấu `pbIs3DView` lên trận đấu, và mỗi chỗ vẽ chọn hình cũ khi có dấu này.

### Danh sách chiêu của họ

**Bộ mới (30 chiêu)**
- Tầm xa và diện rộng: Hyper Voice, Bug Buzz, Sludge Bomb, Surf, Earth Power, Draco Meteor, Dark Pulse, Blizzard, Hurricane, Leaf Storm, Power Gem, Heat Wave, Dragon Pulse, Seed Bomb, Dazzling Gleam.
- Cận chiến: Power Whip, Aqua Tail, Flare Blitz, Crunch, Play Rough, Iron Tail, Leaf Blade, Wild Charge, Take Down, Body Slam, Poison Jab, X-Scissor, Iron Head, Leech Life, Waterfall.

**Các bộ trước đó (16 chiêu)**
- Fire Blast, Thunderbolt, Shadow Ball, Dragon Claw, Close Combat, Volt Tackle, Double-Edge, Earthquake, Energy Ball, Psychic, Brave Bird, Moonblast, Hydro Pump, Sludge Wave, Ice Beam, Flamethrower.

**Hiệu ứng nhỏ, 4 khung hình (17 chiêu)**
- Air Slash, Aura Sphere, Rock Slide, Will-O-Wisp, Thunder Wave, Sleep Powder, Hypnosis, Fire Punch, Ice Punch, Bullet Punch, Night Slash, Extreme Speed, Protect, Swords Dance, Dragon Dance, Calm Mind, Nasty Plot.

**10 chiêu họ có, mình chưa có** (không thấy hiệu ứng riêng)
- Heal Order, Milk Drink, Snarl, Astonish, Acid, Poison Sting, Poison Powder, Mud-Slap, Harden, Growl.

**Gói hiệu ứng mở:** một phần hiệu ứng cận chiến của họ làm từ các gói miễn phí mà mình cũng dùng được, nếu lấy từ nguồn gốc:
- [Battle Effects của pimen](https://pimen.itch.io/pixel-battle-effects): CC BY 4.0, phải ghi tên tác giả.
- [Free Pixel Effects Pack của CodeManu](https://opengameart.org/content/free-pixel-effects-pack): CC0.
- [Swoosh của Buch](https://opengameart.org/content/a-platformer-in-the-forest): CC0.

### Khoảnh khắc trong trận

Quay từ trang của họ và từ game của mình ngày 2026-12-22. Mình đã có đủ, chủ dự án quyết định không lấy thêm.

| Lúc | Họ | Mình |
|---|---|---|
| Mở trận | Thẻ VS đứng yên rồi đếm ngược; Pokémon đứng sẵn trên sân, không có huấn luyện viên, không ném bóng | Màn VS của hai huấn luyện viên, từng bên ném bóng, cận cảnh kèm tên, rồi 3, 2, 1 |
| Thay Pokémon | Tia đỏ thu về quả bóng sau lưng; bóng bay vòng, nảy rồi mở (0,8 giây) | Huấn luyện viên gọi tên, thu về bằng tia đỏ rồi ném bóng (khoảng 1,3 giây) |
| Gục | Con tiếp theo tự ra ngay | Báo tên con gục, thu về, rồi hiện thẻ để chọn con tiếp theo |
| Hạ con cuối | "KO!" nhỏ, camera tới con thua rồi con thắng, con thắng nhảy mừng, hoa giấy, thẻ kết quả có huy hiệu | "K.O.!" lớn, quay chậm, dải "YOU WON!", camera lùi ra cả sân, bảng kết quả có MVP |

Chỉ có ba thứ nhỏ là mình không có: con thắng nhảy mừng, hoa giấy và huy hiệu (PERFECT, SWEEP, CLUTCH).

## 4. Chế độ chơi họ có, mình chưa có

| Chế độ | Chi tiết |
|---|---|
| Endless Tower | Leo tầng không giới hạn, có tầng tinh anh và trùm. Máu giữ nguyên qua các tầng; thắng thì chọn 1 trong 3 nâng cấp. |
| Daily Challenge | Mỗi ngày một thử thách 6 tầng, ai cũng dùng cùng 3 Pokémon mượn và gặp cùng đối thủ. |
| Nhiệm vụ ngày và gói thẻ | Đánh trận lấy xu, mở gói chọn 1 trong 3 thẻ để có Pokémon hiếm. |
| Đồ rơi giữa trận | Hồi máu, tăng tốc hoặc nạp chiêu cuối. |
| Chế độ truyện | 4 chương, 16 màn. |
| Đấu online | Phòng 2–3 người. |

Battle Frontier của mình cũng tính chuỗi thắng, nhưng chỉ có trong Adventure.

## 5. Đề xuất

1. **Leo tháp cho trang chính:** dùng lại trận đấu, bot và sàn sẵn có. Daily Challenge làm sau, chỉ cần cố định đội và đối thủ theo ngày.
2. **Heal Order cho Vespiquen:** mình đã có Attack Order và Defend Order của nó.

Chưa mục nào ở đây được làm.

## Cách kiểm tra lại

- Nhật ký cập nhật của họ dừng ở 2026-11-06 và không nhắc tới Endless Tower hay Daily Challenge, nên phải xem cả mã game: `/play-online/`, file `assets/index-*.js`.
- Loài và dạng: tìm các mục dạng ``{id:`…`,dex:…,name:`…`}`` trong file đó, rồi so với `public/roster.json` và `public/adventure/species.json`.
- Ảnh trận mới: tra `sprite_files` trong `tracker.json` của [SpriteCollab](https://github.com/PMDCollab/SpriteCollab).
