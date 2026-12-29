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
1. `window.ANATOMAR_RAG_API_URL` (khai báo toàn cục khi triển khai production).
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

Với artifact HF hoặc khi bật yêu cầu Auth, `POST /api/rag/ask` và `GET /api/rag/documents` cần `Authorization: Bearer <supabase-access-token>`. Cấu hình frontend chỉ gửi token tới URL HTTPS production đã được xác nhận. Giữ giáo trình hiện tại, trích đoạn và chỉ mục dẫn xuất của giáo trình trên máy nhóm. Gói triển khai backend chỉ cần mã và dependency. Dùng fixture tổng hợp để kiểm thử tải artifact.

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

1. **Quản lý bí mật:** Đặt `GEMINI_API_KEY` bằng biến môi trường của máy chủ / secret manager (Docker secrets, systemd `EnvironmentFile`, Cloud Secret Manager), không lưu trên repo.
2. **CORS chặt chẽ:** Chỉ định chính xác tên miền frontend trong `ALLOWED_ORIGINS` (ví dụ `https://anatomar.edu.vn`), không dùng `*`.
3. **Cấu hình URL Frontend:** Khai báo `window.ANATOMAR_RAG_API_URL = 'https://api.anatomar.edu.vn'` trước khi tải module frontend (không hardcode `localhost`).
4. **Reverse Proxy & HTTPS:** Đặt Nginx/Caddy phía trước `uvicorn` (hoặc `gunicorn -k uvicorn.workers.UvicornWorker --workers 2`), bật HTTPS và nén gzip.
5. **Chỉ mục & bộ nhớ:** Xây dựng sẵn `rag/storage/index` trong bước build hoặc mount volume bền vững; hạn chế số worker vì mỗi worker nạp một bản sao mô hình embedding (~1.1 GB RAM).
6. **Giám sát & giới hạn tần suất:** Điều chỉnh `RATE_LIMIT_PER_MINUTE` phù hợp lưu lượng lớp học; nếu chạy nhiều worker, cân nhắc chuyển rate limiter sang Redis.

---

## 10. Giới hạn hiện tại & Lưu ý học thuật

- **Chất lượng OCR của giáo trình gốc (2006):** Tệp PDF gốc là bản quét có lớp OCR sẵn nên vẫn tồn tại một số lỗi chính tả dấu tiếng Việt nhỏ (ví dụ lỗi nhận dạng dấu hỏi/ngã ở vài trang). Mô hình embedding đa ngôn ngữ chịu nhiễu khá tốt nhưng một số thuật ngữ rất hiếm có thể bị giảm điểm tương đồng.
- **Phạm vi tri thức:** Hệ thống chỉ trả lời dựa trên nội dung trong giáo trình *Giải phẫu người (ĐH Y Hà Nội, 2006)* đã nạp. Mọi kiến thức mới hơn hoặc nằm ngoài giáo trình sẽ được từ chối để tránh ảo giác.
- **Không dùng cho chẩn đoán y khoa:** Trợ lý chỉ phục vụ mục đích học tập, ôn tập giải phẫu học; không thay thế bác sĩ hay tư vấn điều trị lâm sàng.
- **Hạn mức API & tốc độ CPU:** Khi chạy không có GPU, bước `ingest.py` toàn bộ 516 trang mất vài phút; tốc độ phản hồi `/api/rag/ask` phụ thuộc vào độ trễ và hạn mức (RPM/TPM) của Google Gemini API.
