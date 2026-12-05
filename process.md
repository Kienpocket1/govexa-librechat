# Tiến độ GOVEXA trên LibreChat

Kế hoạch: fork LibreChat v0.8.9, làm giao diện theo ảnh anh Huy (`govexa-design/`).

## Các bước

- [x] 1. Clone v0.8.9, tạo nhánh `govexa` (01/12/2026)
- [x] 1b. CLAUDE.md, process.md, lưu ảnh thiết kế (01/12/2026)
- [x] 2. Nạp skill ui-ux-pro-max, design-taste-frontend; màu đo từ ảnh; font giữ Inter (có sẵn, đủ dấu tiếng Việt) (01/12)
- [x] 3. Theme `govexa` trong `librechat.yaml`, logo/favicon/PWA icon, tiêu đề, endpoint giữ chỗ để ô nhập hiện (01/12)
- [x] 4. `orgName` từ env `GOVEXA_ORG_NAME` (01/12)
- [x] 5. `client/src/components/Govexa/`: Panel, Nav, TopBar, Home, SkillPick, Soon (01/12)
- [x] 6. Móc upstream: Sidebar (ẩn rail khi panel GOVEXA mở), ConversationsSection (`lead`), useUnifiedSidebarLinks, Header, Landing, ChatView, Composer/Bar (01/12)
- [x] 7. `.env` (ENDPOINTS=custom,agents, CUSTOM_FOOTER, SEARCH=true, tài khoản test GOVEXA_TEST_*), override compose, launch.json `E:MVP.claude` (librechat-api :3080, librechat-web :3090), modelSpecs mặc định GOVEXA (01/12)
- [x] Ngôn ngữ mặc định `vi` (01/12); bản dịch vi upstream mới ~430 khóa, chỗ khác còn tiếng Anh

## Kiểm tra

- [x] `npx tsc --noEmit` trong `client` sạch (01/12)
- [ ] Test jest liên quan
- [x] So ảnh chụp với thiết kế (01/12): `govexa-design/ket-qua-ban-lam-viec.jpg`
- [x] Liên kết chạy: /skills, /projects, Chọn kỹ năng mở popover, "Sắp có" không lỗi (01/12)
- [x] Sáng/tối, khổ 375px (drawer mobile, không tràn ngang) (01/12)
- [x] Docker chạy ở :3080 (01/12): image `govexa-librechat:0.8.9` = image chính thức v0.8.9 + `client/dist` + `config.js` (`Dockerfile.govexa`). Dockerfile gốc lỗi binding rolldown musl khi build trong Alpine.

## Quyết định

- Fork thay vì chỉ dùng theme, vì bố cục khác hẳn (01/12/2026).
- Mục chưa có thì hiện "Sắp có", không dùng dữ liệu giả.
- Tên xã lấy từ env `GOVEXA_ORG_NAME`, mặc định "UBND xã Đại Lai".
- Lời chào không ghi "anh/chị".

## Kỹ năng đã nạp (01/12)

- KN3 `chuan-bi-tiep-cong-dan` từ `E:MVPdistchuan-bi-tiep-cong-dan.zip` (16 tệp).
- KN1 `tong-hop-bao-cao`: LibreChat giới hạn 10 MB/tệp nên bỏ `samples/KinhTe_T10_scan.pdf` (13 MB, chỉ là mẫu scan); zip gốc trong `dist/` giữ nguyên.
- Nạp: đăng nhập `POST /api/auth/login` lấy token, rồi `POST /api/skills/import` (multipart, field `file`); tên hiển thị đặt bằng `PATCH /api/skills/:id` (`expectedVersion`, `displayTitle`).
- Đã thử: thẻ ở trang chủ hiện 2 kỹ năng; bấm thẻ gắn skill vào ô nhập. Chưa chạy thật vì chưa có LLM/sandbox.

## Đợt 2: làm thật các mục "Sắp có" (01/12/2026)

- [x] Phòng ban = Group + `leaderIds`; quyền: ADMIN = lãnh đạo xã, trưởng phòng, cán bộ (`packages/api/src/govexa/access.ts`, test 9/9)
- [x] Dữ liệu: `packages/data-schemas/src/{schema,types,models,methods}/govexa.ts` (test MongoDB 4/4)
- [x] API `/api/govexa` (`api/server/routes/govexa.js` → `packages/api/src/govexa/handlers.ts`)
- [x] Vòng nền 60 giây: sinh việc định kỳ (lease, không trùng kỳ), báo sắp hạn/quá hạn (`recurring.ts`)
- [x] Trang: /tasks (Phối hợp), /recurring (Định kỳ), /messages (Trao đổi), /departments (Phòng ban, chỉ ADMIN)
- [x] Chuông thông báo, "Việc cần chú ý", badge số trên menu (polling 30/15/5 giây)
- [x] Trợ lý cuộc họp = skill `tro-ly-cuoc-hop` (`E:\MVP\skill`, chỉ SKILL.md) + mục menu mở chat gắn sẵn skill
- [x] Seed dữ liệu giả: `node config/govexa-seed.js` (7 tài khoản `*@govexa.test`, mật khẩu `GOVEXA_SEED_PASSWORD` trong `.env`)
- [x] Đã kiểm trên trình duyệt và qua API cho 3 vai trò; Docker :3080 chạy bản mới
- [ ] KN1 chưa chia sẻ cho mọi người: Kho kỹ năng > tong-hop-bao-cao > Chia sẻ > bật "Share with everyone" > Lưu (skill họp và KN3 đã chia sẻ)
- [ ] Chạy thử Trợ lý cuộc họp với LLM thật (khóa DevQuota đã có, Haiku chạy được)

Lưu ý: script gọi API phải gửi User-Agent Chrome đầy đủ (uaParser chặn và ghi vi phạm, 02/12 đã bị khóa 1 lần). KHÔNG gọi `/api/permissions` bằng script (curl/node): LibreChat coi là "non-browser", khóa tài khoản và IP 2 giờ (bản ghi `BANS:`/`ban:` trong collection `logs`).

## Đợt 3: chạy skill và tri thức giống MSagent (kế hoạch 02/12/2026, ~3-4 ngày)

Dịch vụ của viện (đã thử 02/12, gọi không cần khóa; mở ra internet nên vẫn chỉ dùng dữ liệu giả đến khi sếp xác nhận):
- Embedding `<dịch vụ của viện>`, model `Octen/Octen-Embedding-0.6B`, 1024 chiều, tương thích OpenAI: chạy.
- Reranker `<dịch vụ của viện>` `{model:"BAAI/bge-reranker-v2-m3", query, documents}`: chạy.
- TTS `<dịch vụ của viện>`, model `vieneu-tts-v3-turbo`, giọng "Minh Đức"…: chạy (WAV).
- STT `<dịch vụ của viện>` (multipart, trường `audio`): chạy, ~2,4 giây/câu.
- OCR `<dịch vụ của viện>`: 404 mọi đường dẫn, chờ sếp gửi đường dẫn/model đúng.
- DevQuota không có model embedding (`/v1/embeddings` trả not found).

- [x] 1. Dữ liệu & Tri thức (02/12):
  - `.env`: `RAG_OPENAI_BASEURL=<dịch vụ của viện>`, `EMBEDDINGS_MODEL=Octen/Octen-Embedding-0.6B`, `RAG_CHECK_EMBEDDING_CTX_LENGTH=false` (gửi chuỗi thô), `RAG_OPENAI_API_KEY=khong-can` (để không rơi về `OPENAI_API_KEY`). `docker compose up -d rag_api`.
  - Agent "GOVEXA" `agent_PqF-EYfmtlHE5sRcgDd4d` (chủ: tài khoản test), `claude-haiku-4-5`, tool `file_search`, lời dặn bắt ghi tên tệp nguồn, thiếu thì "Chưa có trong tài liệu".
  - Nạp qua API: `POST /api/agents` rồi `POST /api/files` (multipart `file`, `endpoint=agents`, `agent_id`, `tool_resource=file_search`, `file_id`=uuid). 9 tệp: 5 KN3 `tiep_cd_01` + 4 KN1 `bao_cao_T10` (bỏ PDF scan). Vector 1024 chiều.
  - Hỏi thử trên Chrome: KN3 (số lần gửi đơn, ngày, nội dung, số văn bản) đúng và ghi đúng tệp; hỏi sai họ "Nguyễn Văn Bình" thì báo chưa có rồi gợi ý ông Trần Văn Bình. KN1: không gán nhầm 431 hồ sơ TTHC cho đất đai, giữ đơn vị "lượt" tiêm chủng (96, VHXH_T10.xlsx).
  - Mục "Dữ liệu & Tri thức" = trang `/projects`. Đã tạo dự án "Kho tri thức xã (dữ liệu giả)" của tài khoản test, 9 tệp. Tệp dự án phải là `context: message_attachment` đã nhúng: tải `POST /api/files` với `message_file=true`, `tool_resource=file_search` (không `agent_id`), chờ nhúng xong rồi `POST /api/projects/:id/files {file_id}` (gọi ngay thì 400 "Project file unavailable"). Dự án là của từng người, không chia sẻ được; tệp Agent và tệp dự án là 2 bản riêng.
  - Chưa làm: chia sẻ agent cho mọi người (làm trên giao diện, không gọi `/api/permissions` bằng script).
- [x] 1b. Trang riêng "Dữ liệu & Tri thức" `/knowledge` (Kiên chọn 02/12, thay cho trỏ `/projects`): kho chung cả xã = tệp `file_search` của Agent GOVEXA (env `GOVEXA_KNOWLEDGE_AGENT_ID`). Mọi người xem danh sách (`GET /api/govexa/knowledge`); tải lên/xóa dùng `/api/files` có sẵn, chỉ người sửa được Agent (tác giả hoặc ADMIN). Hết cảnh 2 bản tệp (Agent và Dự án).
  - Đã làm (02/12): `client/src/components/Govexa/Knowledge.tsx` (danh sách, nhãn Sẵn sàng/Đang xử lý tự làm mới 3 giây, Tải tài liệu lên, xóa, nút "Hỏi kho tri thức" mở chat với Agent); API `knowledge` trong `packages/api/src/govexa/handlers.ts`; menu trỏ `/knowledge` (`/projects` vẫn còn, tiêu đề "Dự án"). Docker :3080 đã build lại.
  - Đã thử trên Chrome: hiện 9 tệp; tải `tiep_cd_01_ghi_chep.txt` lên, vài giây sau "Sẵn sàng".
  - Xóa tệp (02/12): lỗi "Retained file cleanup requires upgraded readers" rồi "Vector ownership predates the safe writer rollout". Sửa trong `librechat.yaml`: `fileConfig.retainedFileCleanup: true` (chỉ 1 bản chạy) và `vectorOwnershipTrackingStart: '2026-12-02T00:00:00Z'` (kho vector trống trước mốc này; nếu nạp lại DB cũ hơn thì tệp cũ không xóa được). Đã thử xóa trên Chrome: mất khỏi danh sách, vector và bản ghi Mongo về 0. Giao diện báo "Không xóa được" khi tệp vẫn còn sau lệnh xóa.
  - Chưa thử: tài khoản không phải tác giả Agent (cần chia sẻ Agent cho mọi người bằng giao diện để họ hỏi được). Dự án "Kho tri thức xã" tạo lúc trước nay thừa, có thể xóa.
- [x] 1c. Nhiều cơ sở tri thức như MSagent (Kiên chọn 02/12): mỗi CSTT = 1 Agent `category: govexa_kb`, có File search; trong CSTT chỉ danh sách tệp (không thư mục).
  - `/knowledge`: thẻ các CSTT + form "Cơ sở tri thức mới" (tạo bằng `POST /api/agents`, mô hình mặc định env `GOVEXA_KB_PROVIDER`/`GOVEXA_KB_MODEL`, mặc định GOVEXA/claude-haiku-4-5). `/knowledge/:id` (`KnowledgeBase.tsx`): tệp, tải lên, xóa tệp, xóa CSTT (xóa tệp trước rồi xóa Agent), "Hỏi cơ sở tri thức này".
  - API: `GET /api/govexa/knowledge` (danh sách), `GET /api/govexa/knowledge/:id` (tệp). Bỏ env `GOVEXA_KNOWLEDGE_AGENT_ID`. Agent cũ đổi thành CSTT "Công văn PCTN" (0 tệp).
  - Đã thử trên Chrome: tạo CSTT "Tiếp công dân (dữ liệu giả)", tải 5 hồ sơ KN3 → Sẵn sàng; hỏi → đúng nội dung, ghi nguồn, báo đơn lần 2 chưa có văn bản trả lời.
  - Còn: chưa thử nút "Xóa cơ sở tri thức"; CSTT mới chỉ người tạo hỏi được, người khác cần chia sẻ Agent trên giao diện; mỗi cuộc chat chỉ hỏi 1 CSTT.
- [ ] 2. Chọn LLM gọi tool ổn định trên DevQuota (thử `gpt-6.1-sol`, `claude-sonnet-5-5`… thay Terra đang lỗi) (~1 giờ)
- [ ] 3. Skill runner MCP cho KN1/KN3: container Python (code + venv), tool chạy `kn1`/`kn3`, ghi JSON, đọc tệp đính kèm, trả link tải tệp xuất; viết lại SKILL.md gọi tool MCP; đường đọc từ kho tri thức (như `ingest --cstt`); chạy trọn luồng KN3 và KN1 (1-2 ngày)
- [ ] 4. Trợ lý cuộc họp nhận ghi âm: tool MCP gọi STT viện → chữ → biên bản (~0,5 ngày)
- [ ] 5. Chuẩn bị demo: build lại Docker, kịch bản demo, sửa chữ giao diện còn tiếng Anh (~0,5 ngày)

Chưa làm: OCR (chờ đường dẫn), reranker và TTS (chưa cần cho demo).

## Việc còn lại

- Trợ giúp: ẩn đến khi có HELP_AND_FAQ_URL thật.
- Trang /skills, /projects chưa có thanh trên GOVEXA (Header chỉ ở trang chat).
- Trình duyệt từng mở bản dev ở :3080 có thể còn service worker cũ: gỡ SW (DevTools > Application) nếu thấy giao diện tiếng Anh.
- Compose mặc định mở :3080 và admin-panel :3000 trên 0.0.0.0 (máy khác trong LAN vào được).
- Chữ gợi ý dưới ô nhập ("/ for prompts · @ for models") và nhãn pill kỹ năng còn tiếng Anh/slug.

## Phụ trách

- Kiên đảm nhận toàn bộ dự án (LLM, chạy skill, giao diện, chức năng) để mang đi demo cho xã (02/12/2026).
