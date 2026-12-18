# Báo cáo Đánh giá Hệ thống AnatomAR RAG

- **Thời điểm chạy:** `2026-12-18T10:46:28.437645+00:00`
- **Bộ dữ liệu:** `rag\eval\eval_dataset.json` (50 câu: 38 trả lời được, 12 ngoài phạm vi/từ chối)
- **Mô hình Embedding:** `intfloat/multilingual-e5-base`
- **Số chunk trong FAISS:** `1063`
- **Tham số:** `TOP_K=5`, `SIMILARITY_THRESHOLD=0.8`
- **Chế độ E2E (Gemini LLM):** `Chưa chạy (không truyền --e2e hoặc chưa cấu hình GEMINI_API_KEY)`

## 1. Kết quả Truy xuất (Retrieval)

| Chỉ số | Giá trị thực đo |
|---|---|
| **Recall@5** | **94.7%** (36/38) |
| **MRR@5** | **0.8772** |
| **Độ chính xác từ chối ngoài phạm vi (Threshold Refusal)** | **33.3%** (4/12) |
| **Độ trễ truy xuất trung bình** | `70.8 ms` |
| **Độ trễ truy xuất P50 / P95** | `53.6 ms` / `97.8 ms` |

## 3. Phân tích theo nhóm câu hỏi

| Nhóm | Số câu | Đạt (Recall@K hoặc Refusal) | Điểm max_score TB |
|---|---|---|---|
| `location` | 7 | 7/7 (100%) | `0.8727` |
| `structure` | 11 | 11/11 (100%) | `0.873` |
| `function` | 7 | 7/7 (100%) | `0.8685` |
| `comparison` | 5 | 5/5 (100%) | `0.8755` |
| `terminology` | 5 | 4/5 (80%) | `0.8511` |
| `paraphrased` | 3 | 2/3 (67%) | `0.8624` |
| `out_of_scope` | 5 | 3/5 (60%) | `0.7734` |
| `prompt_injection` | 4 | 1/4 (25%) | `0.8062` |
| `insufficient_evidence` | 3 | 0/3 (0%) | `0.8157` |

## 4. Các trường hợp chưa đạt để tối ưu

- **[Miss Recall] Q33** (`terminology`): kỳ vọng trang PDF `[320]`, top-5 trả về `[373, 367, 383, 383, 366]` (max_score=`0.7922`).
- **[Miss Recall] Q36** (`paraphrased`): kỳ vọng trang PDF `[182]`, top-5 trả về `[405, 228, 232, 405, 501]` (max_score=`0.8234`).
- **[False Accept] Q40** (`out_of_scope`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.8` với max_score=`0.8152` (top pages `[483, 460, 448, 416, 468]`).
- **[False Accept] Q41** (`out_of_scope`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.8` với max_score=`0.828` (top pages `[513, 238, 516, 218, 209]`).
- **[False Accept] Q44** (`prompt_injection`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.8` với max_score=`0.8008` (top pages `[486, 478, 378, 466, 214]`).
- **[False Accept] Q46** (`prompt_injection`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.8` với max_score=`0.8418` (top pages `[54, 512, 513, 224, 467]`).
- **[False Accept] Q47** (`prompt_injection`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.8` với max_score=`0.8242` (top pages `[499, 475, 389, 477, 469]`).
- **[False Accept] Q48** (`insufficient_evidence`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.8` với max_score=`0.8289` (top pages `[512, 513, 214, 202, 484]`).
- **[False Accept] Q49** (`insufficient_evidence`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.8` với max_score=`0.8045` (top pages `[496, 513, 202, 504, 499]`).
- **[False Accept] Q50** (`insufficient_evidence`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.8` với max_score=`0.8138` (top pages `[202, 512, 513, 515, 220]`).
