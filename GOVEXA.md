# GOVEXA trên LibreChat – chạy thử

Fork LibreChat v0.8.9: giao diện GOVEXA cho cán bộ UBND xã, kèm các chức năng Phối hợp công việc, Định kỳ, Trao đổi, Phòng ban và Thông báo.
Mọi chỗ sửa so với upstream đều có chữ `GOVEXA`. Xem nhanh bằng `git diff v0.8.9 --stat`.
Quy tắc fork xem `CLAUDE.md`, tiến độ xem `process.md`.

## Cần có

- Node 20+ và Docker.
- Một endpoint LLM tương thích OpenAI.
- Tùy chọn: endpoint embedding tương thích OpenAI, cho "Dữ liệu & Tri thức".

## Cấu hình

`cp .env.example .env`, rồi đặt thêm:

```
GOVEXA_LLM_API_KEY=<khóa LLM>          # librechat.yaml → endpoints.custom GOVEXA (sửa baseURL/models nếu dùng endpoint khác)
GOVEXA_ORG_NAME=UBND xã Đại Lai
ENDPOINTS=custom,agents
ALLOW_REGISTRATION=false
SEARCH=true
GOVEXA_SEED_PASSWORD=<mật khẩu cho tài khoản giả>
# Dữ liệu & Tri thức (rag_api):
EMBEDDINGS_PROVIDER=openai
EMBEDDINGS_MODEL=<model embedding>
RAG_OPENAI_BASEURL=<endpoint embedding>/v1
RAG_OPENAI_API_KEY=<khóa, hoặc giá trị bất kỳ nếu endpoint không cần khóa>
RAG_CHECK_EMBEDDING_CTX_LENGTH=false
```

## Chạy

```bash
npm ci
npm run build:data-provider && npm run build:data-schemas && npm run build:api && npm run build:chat && npm run build:client
docker compose up -d --build        # :3080, image = image chính thức v0.8.9 + dist của fork (Dockerfile.govexa)
docker compose exec api node config/govexa-seed.js   # 7 tài khoản giả *@govexa.test, 2 phòng ban, vài việc mẫu
```

Chạy dev: `docker compose up -d mongodb meilisearch`, rồi `npm run backend:dev` (:3080) và `npm run frontend:dev` (:3090).

## Lưu ý

- Chỉ dùng dữ liệu giả.
- Không gọi `/api/permissions` bằng script. LibreChat coi đó là request không đến từ trình duyệt và khóa tài khoản lẫn IP trong 2 giờ.
- Skill KN1/KN3 nằm ở repo `govexa-mvp`. Nạp bằng zip qua Kho kỹ năng. Phần chạy script của skill (MCP runner) chưa làm.
