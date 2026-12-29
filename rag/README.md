# AnatomAR RAG — Trợ lý Hỏi đáp Giải phẫu học dựa trên Giáo trình

Hệ thống **Retrieval-Augmented Generation (RAG)** tích hợp trực tiếp vào nền tảng học tập **AnatomAR**, cho phép sinh viên đặt câu hỏi bằng tiếng Việt về giải phẫu học và nhận câu trả lời có căn cứ kèm **trích dẫn chính xác số trang PDF / trang in** từ giáo trình *Giải phẫu người — Bộ môn Giải phẫu, Trường Đại học Y Hà Nội (NXB Y học, 2006)*.

---

## 1. Kiến trúc tổng quan

```
assets/data/Giai Phau Nguoi-DH Y HN - virad.org.pdf (516 trang)
        │
        ▼  [1. Ingestion — rag/scripts/ingest.py]
  PyMuPDF (fitz) + Mapping 45 bài/chương (đồng bộ js/modules/textbook.js)
        │
        ▼  [2. Làm sạch & Chunking — text_processor.py, chunker.py]
  Chuẩn hóa Unicode NFC, loại bỏ rác OCR/số trang lẻ, bỏ 10 trang đầu (bìa/mục lục)
  Chunking phân cấp: Chương → Đề mục → Đoạn → Câu (400 token, overlap 80)
        │
        ▼  [3. Embedding & Vector Store — embeddings.py, vector_store.py]
  intfloat/multilingual-e5-base (L2 normalized, prefix passage:/query:)
  FAISS IndexFlatIP + metadata.json + manifest.json (SHA-256 & fingerprint)
        │
        ▼  [4. Truy xuất & Sinh câu trả lời — retriever.py, generator.py, rag_service.py]
  Top-K cosine search → Lọc ngưỡng tương đồng → Prompt chống bịa/chống injection
  Google Gemini API (JSON có cấu trúc) → Kiểm duyệt Citation IDs chặt chẽ
        │
        ▼  [5. FastAPI & Frontend Chatbot — main.py, js/modules/rag-chatbot.js]
  POST /api/rag/ask · GET /api/rag/health · GET /api/rag/documents
  Giao diện Chatbot nổi góc dưới phải → Mở thẳng trang PDF qua `#page=<pdf_page>`
```

### Nguyên tắc thiết kế cốt lõi
- **Chống ảo giác & bảo vệ trích dẫn:** Mọi nguồn trích dẫn (`sources`) đều được ánh xạ từ metadata thực của chunk trong FAISS; hệ thống loại bỏ mọi `chunk_id` không hợp lệ và không bao giờ tin số trang do LLM tự sinh.
- **Tách biệt trang in & trang PDF:** Giáo trình có độ lệch cố định `pdf_page = printed_page + 4` (từ trang PDF 11 tương ứng trang in 7). Đường dẫn mở giáo trình luôn dùng `pdf_page` thực tế (`#page=<pdf_page>`).
- **An toàn & Bảo mật:** `GEMINI_API_KEY` chỉ lưu phía backend (`rag/.env`), tuyệt đối không lộ ra frontend, log hay response lỗi.

---

## 2. Yêu cầu hệ thống & Cài đặt môi trường

- **Python:** 3.10 trở lên (đã kiểm chứng trên Python 3.14).
- **RAM khuyến nghị:** Tối thiểu 4 GB (tải mô hình `intfloat/multilingual-e5-base` ~1.1 GB trên CPU; tự động dùng CUDA nếu có GPU).
- **API Key:** Tài khoản Google AI Studio có `GEMINI_API_KEY` (dùng cho sinh câu trả lời; truy xuất vector và kiểm thử unit/retrieval vẫn hoạt động offline không cần API key).

### 2.1. Cài đặt trên Windows (PowerShell)

```powershell
# Tại thư mục gốc của dự án AnatomAR
python -m venv rag\.venv
rag\.venv\Scripts\Activate.ps1

pip install --upgrade pip
pip install -r rag\requirements.txt
```

### 2.2. Cài đặt trên Linux / macOS (Bash)

```bash
# Tại thư mục gốc của dự án AnatomAR
python3 -m venv rag/.venv
source rag/.venv/bin/activate

pip install --upgrade pip
pip install -r rag/requirements.txt
```

*(Tùy chọn OCR fallback)* Nếu muốn bật OCR dự phòng cho trang ít chữ (`ENABLE_OCR_FALLBACK=true`), cần cài thêm Tesseract OCR kèm gói ngôn ngữ `vie` và `eng`, cùng `pytesseract` và `Pillow`. Mặc định giáo trình hiện tại đã có lớp văn bản đầy đủ nên không bắt buộc cài Tesseract.

---

## 3. Cấu hình biến môi trường

Sao chép tệp mẫu `rag/.env.example` thành `rag/.env`:

```cmd
:: Windows Command Prompt (CMD)
copy rag\.env.example rag\.env
```

```powershell
# Windows PowerShell
Copy-Item rag\.env.example rag\.env
```

```bash
# Linux / macOS
cp rag/.env.example rag/.env
```

Mở `rag/.env` và điền `GEMINI_API_KEY`:

| Biến môi trường | Mặc định | Mô tả |
|---|---|---|
| `GEMINI_API_KEY` | *(trống)* | Khóa API Google Gemini (bắt buộc để sinh câu trả lời LLM). **Không commit lên Git.** |
| `LLM_MODEL` | `gemini-3.5-flash-lite` | Tên mô hình Gemini sử dụng. |
| `EMBEDDING_MODEL` | `intfloat/multilingual-e5-base` | Mô hình embedding đa ngôn ngữ (hỗ trợ tốt tiếng Việt). |
| `EMBEDDING_BATCH_SIZE` | `32` | Kích thước batch khi mã hóa chunk. |
| `CHUNK_SIZE` | `400` | Ngân sách token ước lượng cho mỗi chunk. |
| `CHUNK_OVERLAP` | `80` | Số token gối đầu giữa các chunk liên tiếp. |
| `TOP_K` | `5` | Số lượng chunk tối đa gửi vào ngữ cảnh LLM. |
| `SIMILARITY_THRESHOLD` | `0.80` | Ngưỡng cosine similarity tối thiểu; dưới ngưỡng sẽ từ chối trả lời (`insufficient_evidence`). |
| `MAX_CONTEXT_CHARS` | `12000` | Giới hạn ký tự ngữ cảnh đưa vào prompt. |
| `PDF_PATH` | `assets/data/Giai Phau Nguoi-DH Y HN - virad.org.pdf` | Đường dẫn tới tệp PDF giáo trình. |
| `INDEX_DIR` | `rag/storage/index` | Thư mục lưu `faiss.index`, `metadata.json`, `manifest.json` (được gitignore). |
| `REPORT_PATH` | `rag/storage/ingestion_report.json` | Đường dẫn lưu báo cáo chất lượng nạp dữ liệu. |
| `ENABLE_OCR_FALLBACK` | `false` | Bật/tắt OCR dự phòng bằng Tesseract cho trang ít chữ. |
| `MAX_QUESTION_LENGTH` | `1000` | Độ dài tối đa (ký tự) của câu hỏi người dùng. |
| `REQUEST_TIMEOUT` | `30` | Thời gian chờ tối đa (giây) khi gọi Gemini API. |
| `ALLOWED_ORIGINS` | `http://localhost:5500,...` | Danh sách origin được phép gọi API (phân tách bằng dấu phẩy). |
| `RATE_LIMIT_PER_MINUTE` | `30` | Giới hạn số yêu cầu mỗi phút theo địa chỉ IP. |
| `LOG_LEVEL` | `INFO` | Mức ghi log (`DEBUG`, `INFO`, `WARNING`, `ERROR`). |

---

## 4. Nạp dữ liệu & Xây dựng chỉ mục (Ingest / Rebuild)

Chạy từ **thư mục gốc của dự án AnatomAR**:

```bash
# Xây dựng chỉ mục lần đầu (tự động bỏ qua nếu PDF và cấu hình không đổi)
python -m rag.scripts.ingest

# Bắt buộc xây dựng lại toàn bộ chỉ mục
python -m rag.scripts.ingest --rebuild

# Chỉ định tệp PDF hoặc tệp báo cáo tùy chỉnh
python -m rag.scripts.ingest --pdf "assets/data/Giai Phau Nguoi-DH Y HN - virad.org.pdf" --report "rag/storage/ingestion_report.json" --rebuild
```

### Cơ chế chống rebuild thừa
`manifest.json` lưu **SHA-256 của tệp PDF** và **config fingerprint** (embedding model, `chunk_size`, `chunk_overlap`, `document_id`, phiên bản pipeline). Nếu cả hai khớp với chỉ mục đang có trên đĩa và không truyền `--rebuild`, script sẽ bỏ qua bước tạo lại embedding để tiết kiệm thời gian.

---

## 5. Khởi chạy Backend FastAPI & Frontend AnatomAR

### 5.1. Khởi chạy FastAPI backend

```bash
# Tại thư mục gốc AnatomAR
uvicorn rag.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Kiểm tra nhanh trạng thái backend:
- Health check: `http://127.0.0.1:8000/api/rag/health`
- Danh sách tài liệu đã nạp: `http://127.0.0.1:8000/api/rag/documents`
- Swagger UI (chỉ dùng khi phát triển): `http://127.0.0.1:8000/docs`

### 5.2. Khởi chạy Frontend AnatomAR

Phục vụ thư mục gốc bằng máy chủ tĩnh bất kỳ (ví dụ Python HTTP server hoặc VS Code Live Server):

```bash
python -m http.server 5500
```

Truy cập `http://127.0.0.1:5500`, đăng nhập vai trò **Học sinh (Student)** — nút nổi **"Hỏi đáp giải phẫu"** sẽ tự động hiển thị ở góc dưới bên phải các trang học tập.

### Cấu hình URL Backend trên Frontend
Frontend (`js/modules/rag-api.js`) hỗ trợ cấu hình linh hoạt theo thứ tự ưu tiên:
1. `window.ANATOMAR_RAG_API_URL` từ script cấu hình tin cậy, hoặc `PUBLISHED_RAG_API_URL` trong `js/modules/rag-api.js` khi triển khai production.
2. `localStorage.getItem('anatomar.rag.apiUrl')` (ghi đè nhanh trên trình duyệt).
3. Mặc định `http://127.0.0.1:8000` khi chạy trên `localhost` / `127.0.0.1`.

---

## 6. Tài liệu API

### Kiểm tra sẵn sàng và nạp artifact riêng tư

`GET /api/rag/health` (hoặc `/health`) cho biết tiến trình có phản hồi. `GET /api/rag/ready` (hoặc `/ready`) trả 503 khi chỉ mục, embedding, cấu hình bộ sinh hoặc cấu hình Auth bắt buộc chưa sẵn sàng. Kiểm tra này xác nhận cấu hình bộ sinh đã có, chưa gửi yêu cầu thực tới mô hình ngôn ngữ.

Để dùng một bộ artifact **đã được phép lưu trữ**, chuẩn bị repository riêng tư trên Hugging Face với `index/faiss.index`, `index/metadata.json` và `index/manifest.json`. Manifest giữ metadata của bước ingest và bổ sung trường `artifact_sha256` với khóa `faiss.index` và `metadata.json`, giá trị là SHA-256 dạng hex thường của từng tệp. Đặt các biến sau trong môi trường server.

| Biến | Giá trị |
| --- | --- |
| `RAG_HF_ARTIFACT_REPO` | Mã repo riêng tư, dạng `namespace/repository` |
| `RAG_HF_ARTIFACT_REPO_TYPE` | `dataset` (mặc định) hoặc `model` |
| `RAG_HF_ARTIFACT_REVISION` | SHA của commit đã kiểm tra, đủ 40 ký tự hex thường |
| `RAG_HF_ARTIFACT_MANIFEST_SHA256` | SHA-256 của `manifest.json` đã xác minh |
| `RAG_HF_ARTIFACT_TOKEN` | Token đọc chỉ có quyền trên repo đó |
| `RAG_SUPABASE_URL` | URL HTTPS gốc của dự án Supabase |
| `RAG_SUPABASE_PUBLISHABLE_KEY` | Publishable key dạng `sb_publishable_…` |
| `ALLOWED_ORIGINS` | Danh sách origin HTTPS của frontend, ví dụ `https://vtkh.cloud` |

Backend xác nhận repo còn riêng tư, kiểm tra revision và checksum trước khi đọc FAISS, rồi giữ chỉ mục trong bộ nhớ đến khi tiến trình khởi động lại. Nếu kiểm tra lỗi, API báo chưa sẵn sàng. Khi các biến chọn artifact HF để trống, backend đọc `INDEX_DIR` như trước. Có thể yêu cầu Auth cho chế độ chỉ mục cục bộ bằng `RAG_SUPABASE_AUTH_REQUIRED=true`.

Với artifact HF hoặc R2, hoặc khi bật yêu cầu Auth, `POST /api/rag/ask` và `GET /api/rag/documents` cần `Authorization: Bearer <supabase-access-token>`. Cấu hình frontend chỉ gửi token tới URL HTTPS khai báo trong mã hoặc script cấu hình. Giữ giáo trình hiện tại, trích đoạn và chỉ mục dẫn xuất của giáo trình trên máy nhóm. Gói triển khai backend chứa mã và dependency. Dùng fixture tổng hợp để kiểm thử tải artifact.

### `GET /api/rag/health`
Kiểm tra tình trạng nạp mô hình embedding, chỉ mục FAISS và cấu hình API key.

### `GET /api/rag/documents`
Trả về thông tin giáo trình đã được đánh chỉ mục (tên tài liệu, số trang, số chunk, ngày tạo chỉ mục, mô hình embedding).

### `POST /api/rag/ask`
Gửi câu hỏi giải phẫu và nhận câu trả lời kèm nguồn trích dẫn đã kiểm duyệt.

**Request JSON:**
```json
{
  "question": "Tim có cấu tạo như thế nào?"
}
```

**Response JSON (thành công):**
```json
{
  "status": "answered",
  "answer": "Tim được cấu tạo bằng ba lớp từ ngoài vào trong là ngoại tâm mạc, cơ tim và nội tâm mạc [1]...",
  "sufficient_evidence": true,
  "sources": [
    {
      "citation_id": 1,
      "chunk_id": "chunk_0512",
      "document_id": "anatomy-textbook",
      "document_title": "Giải phẫu người — Bộ môn Giải phẫu, Đại học Y Hà Nội (NXB Y học, 2006)",
      "chapter": "Bài 20 · Tim và hệ bạch huyết",
      "pdf_page": 221,
      "pdf_pages": [221],
      "printed_page": 217,
      "printed_pages": [217],
      "score": 0.864,
      "excerpt": "Tim được cấu tạo bằng ba lớp, từ ngoài vào là: ngoại tâm mạc, cơ tim và nội tâm mạc..."
    }
  ],
  "latency_ms": 1420.5,
  "metadata": {
    "model": "gemini-2.5-flash",
    "retrieved_chunks": 5,
    "cited_chunks": 1,
    "max_score": 0.864,
    "latency_ms": 1420.5
  }
}
```

Khi câu hỏi nằm ngoài giáo trình hoặc không đủ bằng chứng, `sufficient_evidence` là `false`, `sources` rỗng `[]`, và câu trả lời luôn là:
> *"Giáo trình hiện tại chưa cung cấp đủ thông tin để trả lời chính xác câu hỏi này."*

---

## 7. Kiểm thử (Testing)

### 7.1. Unit & Integration Tests (Backend)
Bộ kiểm thử `rag/tests/` sử dụng PDF fixture tự sinh và fake embedder/LLM nên chạy nhanh, ổn định, không phụ thuộc mạng hay API key:

```bash
python -m pytest rag/tests/ -v
```

Phạm vi kiểm thử bao gồm:
- Đọc PDF bằng PyMuPDF, ánh xạ chương/trang in, tính SHA-256 (`test_document_loader.py`).
- Chuẩn hóa Unicode NFC, loại bỏ rác OCR, bỏ qua trang bìa/mục lục (`test_text_processor.py`).
- Chunking phân cấp, giới hạn token, overlap, không trộn chương (`test_chunker.py`).
- Chuẩn hóa L2 và tiền tố E5 `passage:` / `query:` (`test_embeddings.py`).
- Lưu/tải FAISS `IndexFlatIP`, kiểm tra hash/fingerprint, xử lý thiếu chỉ mục (`test_vector_store.py`).
- Truy xuất ngữ nghĩa, kiểm duyệt trích dẫn, từ chối citation giả, validation FastAPI, xử lý lỗi LLM & rate limit (`test_rag_pipeline.py`, `test_api.py`).

### 7.2. Kiểm thử giao diện & E2E (Frontend)
Kiểm thử trên Microsoft Edge/Chromium qua Playwright trên 3 kích thước màn hình: Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`390×844`) — kiểm tra FAB, mở/đóng panel, phím `Escape`/`Enter`/`Shift+Enter`, câu hỏi gợi ý, chống gửi trùng lặp, hiển thị thẻ trích dẫn kèm link `#page=`, sao chép câu trả lời, tạo cuộc trò chuyện mới, lưu lịch sử theo `sessionStorage` và xóa khi đăng xuất, trạng thái lỗi offline/timeout và xác nhận không ảnh hưởng Atlas 3D.

---

## 8. Đánh giá chất lượng hệ thống (Evaluation)

Bộ câu hỏi đánh giá gồm **50 câu hỏi tiếng Việt** được xây dựng trực tiếp từ các trang đã kiểm chứng trong giáo trình (`rag/eval/eval_dataset.json`), bao gồm: vị trí cơ quan, cấu tạo, chức năng, so sánh, định nghĩa thuật ngữ, câu hỏi diễn đạt lại, câu hỏi ngoài phạm vi (`out_of_scope`), câu hỏi tấn công prompt injection (`prompt_injection`) và câu hỏi thiếu bằng chứng (`insufficient_evidence`).

Chạy kịch bản đánh giá:

```bash
# Đánh giá truy xuất (Retrieval Recall@5, Refusal Accuracy, Latency — không cần GEMINI_API_KEY)
python -m rag.scripts.evaluate

# Đánh giá đầy đủ cả End-to-End LLM + Trích dẫn (khi đã cấu hình GEMINI_API_KEY trong rag/.env)
python -m rag.scripts.evaluate --e2e

# Giới hạn số câu hỏi khi thử nghiệm nhanh
python -m rag.scripts.evaluate --limit 10
```

Kết quả thực tế (không làm giả số liệu) được xuất ra:
- Báo cáo Markdown: `rag/eval/evaluation_report.md`
- Dữ liệu chi tiết JSON: `rag/eval/evaluation_report.json`

---

## 9. Triển khai Production

### RAG đang phục vụ trên website

Sinh viên mở [Bản Demo](https://vtkh.cloud/cse122-anatomar-team404/pages/student-dashboard.html?source=demo) hoặc [Bản Cloud](https://vtkh.cloud/cse122-anatomar-team404/pages/student-dashboard.html?source=cloud), đăng nhập theo chế độ đã chọn và mở «Hỏi đáp giải phẫu». Cả hai truy cập Edge Function `rag-api`. Luồng Demo dùng quyền đọc học liệu công khai. Luồng Cloud kiểm tra phiên Supabase trước khi hỏi.

Function truy xuất từ danh mục hệ và cơ quan công khai trên Supabase rồi gửi ngữ cảnh phù hợp tới Gemini. Nguồn trong câu trả lời dẫn về mục giải phẫu AnatomAR. Khi danh mục đã chỉnh sửa được công bố, function nạp lại sau khi cache hết hạn 5 phút. Gói FastAPI/E5 và các chỉ mục FAISS được dùng theo hướng dẫn Docker bên dưới.

Backend có hạn mức theo ngày, đếm riêng cho Bản Demo và Bản Cloud trong PostgreSQL. Bảng đếm chỉ lưu mã người gọi đã băm có salt. Bản Demo cho phép 100 lượt tạo câu trả lời mỗi ngày, tối đa 15 lượt theo IP. Bản Cloud cho phép 300 lượt mỗi ngày, tối đa 40 lượt mỗi tài khoản.

#### Các bước đã dùng để phát hành

1. Từ thư mục gốc repo, đăng nhập Supabase CLI bằng tài khoản quản lý dự án AnatomAR. Áp dụng riêng [SQL hạn mức RAG](../supabase/functions/rag-api/quota.sql) để tạo bảng đếm và RPC dành cho service role.

   ```powershell
   $ragProjectRef = 'zqxwkgvnrnyigdegsqsn'
   npx.cmd --yes supabase login
   npx.cmd --yes supabase db query "--remote=$ragProjectRef" --yes --file supabase/functions/rag-api/quota.sql
   ```

2. Nạp biến môi trường cho function từ tệp tạm ngoài repo. Lấy khóa Gemini từ `rag/.env`, dùng publishable key của dự án AnatomAR và tạo một salt ngẫu nhiên cho hạn mức. Supabase cấp `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` cho function lúc chạy. Lần cập nhật mã có thể dùng lại các secrets đã đặt. [Biến môi trường Edge Functions](https://supabase.com/docs/guides/functions/secrets)

   ```dotenv
   ANATOMAR_RAG_GEMINI_API_KEY=<khóa Gemini của nhóm>
   ANATOMAR_RAG_GEMINI_MODEL=gemini-3.5-flash-lite
   ANATOMAR_RAG_PUBLISHABLE_KEY=<publishable key của dự án Supabase>
   ANATOMAR_RAG_QUOTA_SALT=<giá trị ngẫu nhiên dành cho hạn mức>
   ```

   ```powershell
   $ragSecretsFile = 'D:\duong-dan\anatomar-rag.env'
   npx.cmd --yes supabase secrets set "--remote=$ragProjectRef" --yes --env-file $ragSecretsFile
   ```

   Xóa tệp tạm sau khi nạp thành công.

3. Deploy function từ [entrypoint](../supabase/functions/rag-api/index.ts). `--use-api` để Supabase đóng gói phía máy chủ. `--no-verify-jwt` cho phép yêu cầu Demo đi qua gateway. Handler giới hạn origin về `https://vtkh.cloud` và xác minh Supabase access token đối với yêu cầu Cloud. [Triển khai Edge Function](https://supabase.com/docs/guides/functions/deploy)

   ```powershell
   npx.cmd --yes supabase functions deploy rag-api "--remote=$ragProjectRef" --use-api --no-verify-jwt --yes
   ```

4. Đặt `PUBLISHED_RAG_API_URL` trong [module RAG](../js/modules/rag-api.js) thành `https://zqxwkgvnrnyigdegsqsn.supabase.co/functions/v1/rag-api`. Trên `vtkh.cloud`, giao diện gọi `POST /api/rag/ask` dưới URL đó. Bản Demo gửi `mode: "demo"`. Bản Cloud gửi `mode: "cloud"` và access token. Đợt này đẩy commit `2ecc3ab` lên `dev` để GitHub Pages phát hành giao diện. [Lượt phát hành GitHub Pages](https://github.com/khanhhuyen-ops/cse122-anatomar-team404/actions/runs/52560341475)

5. Kiểm tra backend, sau đó thử hỏi trên hai màn hình sinh viên đã phát hành. Đợt này `ready` trả HTTP 200 với 221 mục danh mục. Hai lượt hỏi thật đều trả lời kèm liên kết nguồn. [Bản Demo](https://vtkh.cloud/cse122-anatomar-team404/pages/student-dashboard.html?source=demo) · [Bản Cloud](https://vtkh.cloud/cse122-anatomar-team404/pages/student-dashboard.html?source=cloud)

   ```powershell
   $ragApiUrl = "https://$ragProjectRef.supabase.co/functions/v1/rag-api"
   curl.exe --fail --silent --show-error "$ragApiUrl/api/rag/ready"
   ```

### 9.1 Đóng gói FastAPI

Từ gốc repo, tạo một thư mục build mới. Gói chứa Dockerfile CPU, cấu hình Spaces, các dependency đã ghim phiên bản và mã `rag/app`. Docker nạp sẵn model embedding công khai theo revision trong Dockerfile và chạy một worker ở cổng 7860. Có thể đặt `PORT` theo máy chủ ngoài Spaces.

```powershell
python -m rag.scripts.deploy bundle .\qa-artifacts\rag-deploy
docker build -t anatomar-rag .\qa-artifacts\rag-deploy
```

Với máy chủ chạy liên tục, có thể bắt đầu đo trên 2 vCPU và 4 GB RAM, kiểm tra mức RAM và độ trễ theo tải trước khi mở cho lớp. Docker Space CPU Basic có 16 GB RAM và tự ngủ sau thời gian không dùng. Tạo Docker Space hiện cần quyền của gói PRO hoặc Team/Enterprise. Có thể dùng cùng gói trên máy chủ Docker khi cần hoạt động liên tục. [Docker Spaces](https://huggingface.co/docs/hub/spaces-sdks-docker) · [Gói và tài nguyên Spaces](https://huggingface.co/docs/hub/spaces-overview) · [Chế độ ngủ của Spaces](https://huggingface.co/docs/hub/spaces-gpus#set-a-custom-sleep-time)

### 9.2 Lưu chỉ mục phiên bản hóa trên R2

Tạo bucket riêng tư dành cho RAG. Chọn **Object Read & Write** cho khóa của người phát hành và **Object Read only** cho khóa của backend, giới hạn cả hai trong bucket đó. R2 lưu `faiss.index`, `metadata.json` và `manifest.json`. Vì metadata chứa các đoạn trích truy xuất, chỉ dùng dữ liệu có quyền triển khai và giữ lô giáo trình mặc định trên máy nhóm. Backend đọc R2 qua S3 API từ máy chủ. [Khóa R2](https://developers.cloudflare.com/r2/api/tokens/) · [API tương thích S3](https://developers.cloudflare.com/r2/api/s3/api/)

Đối với tài liệu bổ sung đã được nhóm duyệt, đặt ID, tiêu đề và thư mục chỉ mục riêng. Dùng cùng model và revision nhúng với Dockerfile để vector câu hỏi và vector tài liệu tương thích. Có thể tải trọng số công khai vào cache cục bộ như sau.

```powershell
$env:EMBEDDING_MODEL_PATH = (python -c "from huggingface_hub import snapshot_download; print(snapshot_download('intfloat/multilingual-e5-base', revision='d128750597153bb5987e10b1c3493a34e5a4502a', ignore_patterns=['onnx/*', 'openvino/*', 'pytorch_model.bin'], token=False))").Trim()
$env:DOCUMENT_ID = 'hoc-lieu-da-duyet'
$env:DOCUMENT_TITLE = 'Học liệu giải phẫu đã duyệt'
$env:INDEX_DIR = 'rag/storage/hoc-lieu-v1'
python -m rag.scripts.ingest --generic-pdf --pdf 'D:\hoc-lieu\giai-phau-da-duyet.pdf' --report 'rag/storage/hoc-lieu-v1-ingest.json'
python -m rag.scripts.deploy r2 $env:INDEX_DIR
```

Tùy chọn `--generic-pdf` dùng số trang thật của PDF bổ sung. Trình ingest nhận một PDF cho mỗi lần dựng chỉ mục. Khi thêm phần kiến thức, nhóm có thể cập nhật bản PDF đã duyệt và dựng một thư mục chỉ mục mới. Dùng `--publish` sau khi kiểm tra chỉ mục và cấu hình khóa ghi trong `rag/.env` hoặc biến môi trường của người phát hành.

```powershell
python -m rag.scripts.deploy r2 $env:INDEX_DIR --publish
```

Lệnh in giá trị `RAG_R2_ARTIFACT_MANIFEST_SHA256`. Mỗi bản nằm dưới `rag/index/<sha256-manifest>/`. Script tải hai tệp dữ liệu trước và manifest sau cùng, dùng PUT có điều kiện để tránh ghi đè bản đã phát hành. Nếu tải bị gián đoạn, chạy lại với cùng thư mục chỉ mục. Backend kiểm tra checksum trước khi mở FAISS, giữ bản đang dùng trong bộ nhớ và báo `503` nếu lần khởi động mới không đọc được bản đã chọn.

### 9.3 Nối website và cập nhật kiến thức

| Biến trên backend | Giá trị |
| --- | --- |
| `RAG_R2_ACCOUNT_ID`, `RAG_R2_BUCKET`, `RAG_R2_ARTIFACT_MANIFEST_SHA256` | Tài khoản R2, bucket riêng tư và mã bản chỉ mục |
| `RAG_R2_ACCESS_KEY_ID`, `RAG_R2_SECRET_ACCESS_KEY` | Khóa đọc của bucket, lưu dưới dạng secret |
| `GEMINI_API_KEY` | Secret Gemini của nhóm |
| `RAG_SUPABASE_URL`, `RAG_SUPABASE_PUBLISHABLE_KEY` | Dự án Supabase của ứng dụng |
| `ALLOWED_ORIGINS` | Origin HTTPS của website, ví dụ `https://vtkh.cloud` |

Chọn R2 hoặc nguồn artifact Hugging Face cho mỗi backend. Cho reverse proxy hoặc dịch vụ host kiểm tra `/api/rag/ready` và chỉ điều hướng lưu lượng khi trả 200. Sau đó thử câu có nguồn, câu ngoài phạm vi và đối chứng không đăng nhập. Điền URL HTTPS đã xác minh vào `PUBLISHED_RAG_API_URL` trong [module RAG](../js/modules/rag-api.js). Trong S01 Bản Cloud, nút hỏi đáp hiện sau khi sinh viên đăng nhập. Website gửi phiên Supabase tới URL đó. [Health check của Render](https://render.com/docs/health-checks)

Khi phát hành bộ kiến thức mới, kiểm tra các câu hỏi mới, câu cũ và trích dẫn trên một backend thử nghiệm với SHA mới. Chuyển một biến `RAG_R2_ARTIFACT_MANIFEST_SHA256` trên backend chính sau khi đạt kiểm thử. Giữ SHA trước và đổi lại biến đó nếu cần quay về bản cũ. Có thể dùng cùng ảnh Docker cho các lần đổi chỉ mục với cùng encoder. Với backend chạy một instance, lần chuyển này cần khởi động lại. Nếu cần tránh gián đoạn, dùng hai instance sau proxy và chuyển lưu lượng sau khi instance mới báo sẵn sàng.

---

## 10. Giới hạn hiện tại & Lưu ý học thuật

- **Chất lượng OCR của giáo trình gốc (2006):** Tệp PDF gốc là bản quét có lớp OCR sẵn nên vẫn tồn tại một số lỗi chính tả dấu tiếng Việt nhỏ (ví dụ lỗi nhận dạng dấu hỏi/ngã ở vài trang). Mô hình embedding đa ngôn ngữ chịu nhiễu khá tốt nhưng một số thuật ngữ rất hiếm có thể bị giảm điểm tương đồng.
- **Phạm vi tri thức:** Hệ thống chỉ trả lời dựa trên nội dung trong giáo trình *Giải phẫu người (ĐH Y Hà Nội, 2006)* đã nạp. Mọi kiến thức mới hơn hoặc nằm ngoài giáo trình sẽ được từ chối để tránh ảo giác.
- **Không dùng cho chẩn đoán y khoa:** Trợ lý chỉ phục vụ mục đích học tập, ôn tập giải phẫu học; không thay thế bác sĩ hay tư vấn điều trị lâm sàng.
- **Hạn mức API & tốc độ CPU:** Khi chạy không có GPU, bước `ingest.py` toàn bộ 516 trang mất vài phút; tốc độ phản hồi `/api/rag/ask` phụ thuộc vào độ trễ và hạn mức (RPM/TPM) của Google Gemini API.
