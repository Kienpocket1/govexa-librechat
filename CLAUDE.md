@AGENTS.md

# GOVEXA – bản fork LibreChat

Trả lời người dùng bằng tiếng Việt. Đây là giao diện chat GOVEXA cho cán bộ UBND xã, dựa trên LibreChat.
Tiến độ: `process.md` (tick sau mỗi bước). Thiết kế gốc của anh Huy (PM): `govexa-design/ban-lam-viec.webp`, logo `govexa-design/logo.png`.

## Quy tắc fork

- Nhánh `govexa` tách từ tag `v0.8.9`. Nâng cấp: `git fetch --tags && git rebase <tag mới>`. KHÔNG theo luật nhánh `dev`/PR trong AGENTS.md (đó là luật upstream).
- Chỉ sửa client. Server chỉ thêm `orgName` (env `GOVEXA_ORG_NAME`) vào startup config và API `/api/govexa`.
- Component mới để trong `client/src/components/Govexa/`. Mọi chỗ sửa file upstream đều đánh dấu `GOVEXA` trong comment để rebase dễ: `grep -rn GOVEXA client/src api packages`.
- Chữ giao diện qua `useLocalize()` với khóa `com_govexa_*` (thêm cả `locales/en` và `locales/vi`); lint pre-commit bắt buộc. Ngôn ngữ mặc định `vi` (`client/src/store/language.ts`).
- Không dùng giá trị arbitrary (`text-[15px]`…): dùng thang có sẵn (`text-1sm`, `text-1xs`, `text-2xs`). Không restyle component của `@librechat/client` (SplitText, Description…).
- Quyền GOVEXA: ADMIN = lãnh đạo xã; trưởng phòng = Group.leaderIds; logic thuần ở `packages/api/src/govexa/access.ts` (có test).
- Không dùng số liệu giả trên giao diện. Dữ liệu thử: `node config/govexa-seed.js`.
- Không gọi `/api/permissions` bằng script: bị khóa tài khoản + IP 2 giờ.
- Lời chào không ghi "anh/chị" vì không biết giới tính người dùng.

## Ánh xạ thiết kế → LibreChat

| Thiết kế | LibreChat |
|---|---|
| + Công việc mới / Bàn làm việc | `useNewChat`, `/c/new` |
| Kho kỹ năng | `/skills` |
| Dữ liệu & Tri thức | `/knowledge`: mỗi CSTT = 1 Agent `category: govexa_kb` |
| Lịch sử, Đã ghim, Gần đây | `/search`, Favorites, danh sách hội thoại |
| Chọn kỹ năng | `SkillsPopover` (`showSkillsPopoverFamily`) |
| Phối hợp / Định kỳ / Trao đổi / Phòng ban | `/tasks`, `/recurring`, `/messages`, `/departments` (API `/api/govexa`, logic `packages/api/src/govexa`) |
| Trợ lý cuộc họp | skill `tro-ly-cuoc-hop` gắn sẵn vào chat mới |
| Việc cần chú ý, chuông | tổng hợp từ việc thật, polling |

## Phụ trách

- Kiên đảm nhận toàn bộ dự án (LLM, chạy skill, giao diện, chức năng) để mang đi demo cho xã (từ 02/12/2026).

## Làm việc nhiều phiên

- Có một phiên điều phối; các phiên con được mở từ phiên đó, mỗi phiên làm một bước trong `process.md`.
- Phiên con tự tick và ghi kết quả vào `process.md`, chỉ sửa dòng/mục của bước mình (không viết lại cả file, Edit chính xác vì phiên khác có thể đang sửa cùng lúc). Xong báo lại: đã sửa gì, kết quả thử, lỗi còn lại. Phiên điều phối kiểm lại.
- Phiên con chỉ sửa đúng tệp của bước mình (brief ghi rõ), không đụng tệp phiên khác đang sửa, không commit (phiên điều phối xem diff rồi commit).
- Test trình duyệt bằng **Claude in Chrome** (Chrome thật của người dùng, để họ xem được), không dùng browser pane trong app. Mở tab mới, không đóng tab sau khi dùng.
- Không in khóa/mật khẩu trong `.env` ra hội thoại; không gọi `/api/permissions` bằng script.

## Lệnh

```bash
docker compose up -d mongodb meilisearch   # DB cho dev
npm run backend:dev                        # API :3080
npm run frontend:dev                       # Vite :3090
cd client && npx jest <path>               # test client
npm run build:data-provider && npm run build:data-schemas && npm run build:api && npm run build:chat && npm run build:client
docker compose up -d --build               # bản demo :3080 (Dockerfile.govexa: image chính thức + dist của fork)
node config/govexa-seed.js                 # dữ liệu giả GOVEXA
```
