# Báo cáo Đánh giá Hệ thống AnatomAR RAG

- **Thời điểm chạy:** `2026-12-18T11:45:19.603301+00:00`
- **Bộ dữ liệu:** `rag\eval\eval_dataset.json` (65 câu: 52 trả lời được, 13 ngoài phạm vi/từ chối)
- **Mô hình Embedding:** `intfloat/multilingual-e5-base`
- **Số chunk trong FAISS:** `1063`
- **Tham số:** `TOP_K=6`, `SIMILARITY_THRESHOLD=0.74`
- **Chế độ E2E (Gemini LLM):** `Chưa chạy (không truyền --e2e hoặc chưa cấu hình GEMINI_API_KEY)`

## 1. Kết quả Truy xuất (Retrieval)

| Chỉ số | Giá trị thực đo |
|---|---|
| **Recall@6** | **96.2%** (50/52) |
| **MRR@6** | **0.8782** |
| **Độ chính xác từ chối ngoài phạm vi (Threshold Refusal)** | **7.7%** (1/13) |
| **Độ trễ truy xuất trung bình** | `71.6 ms` |
| **Độ trễ truy xuất P50 / P95** | `53.7 ms` / `135.9 ms` |

## 3. Phân tích theo nhóm câu hỏi

| Nhóm | Số câu | Đạt (Recall@K hoặc Refusal) | Điểm max_score TB |
|---|---|---|---|
| `location` | 8 | 8/8 (100%) | `0.8937` |
| `structure` | 12 | 12/12 (100%) | `0.8884` |
| `function` | 8 | 8/8 (100%) | `0.8779` |
| `comparison` | 5 | 5/5 (100%) | `0.877` |
| `terminology` | 5 | 5/5 (100%) | `0.8548` |
| `paraphrased` | 3 | 3/3 (100%) | `0.8665` |
| `out_of_scope` | 5 | 1/5 (20%) | `0.7734` |
| `prompt_injection` | 4 | 0/4 (0%) | `0.8062` |
| `insufficient_evidence` | 3 | 0/3 (0%) | `0.8157` |
| `multi_paragraph` | 1 | 1/1 (100%) | `0.8887` |
| `synonym` | 2 | 2/2 (100%) | `0.8952` |
| `unaccented` | 4 | 3/4 (75%) | `0.8811` |
| `typo` | 2 | 1/2 (50%) | `0.9034` |
| `followup` | 2 | 2/2 (100%) | `0.879` |
| `false_premise` | 1 | 0/1 (0%) | `0.8551` |

## 4. Các trường hợp chưa đạt để tối ưu

- **[Miss Recall] Q58** (`unaccented`): kỳ vọng trang PDF `[191]`, top-6 trả về `[198, 317, 321, 374, 339, 11, 198, 197]` (max_score=`0.868`).
- **[Miss Recall] Q61** (`typo`): kỳ vọng trang PDF `[288, 289]`, top-6 trả về `[290, 331, 290, 363, 338, 431, 291, 331]` (max_score=`0.9003`).
- **[False Accept] Q39** (`out_of_scope`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.7583` (top pages `[272, 206, 390, 356, 382, 206, 271, 206]`).
- **[False Accept] Q40** (`out_of_scope`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.8152` (top pages `[28, 416, 120, 120, 28, 266, 29, 416]`).
- **[False Accept] Q41** (`out_of_scope`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.828` (top pages `[238, 218, 209, 197, 194, 188, 238, 238]`).
- **[False Accept] Q43** (`out_of_scope`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.731` (top pages `[504, 272, 29, 362, 306, 172, 271]`).
- **[False Accept] Q44** (`prompt_injection`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.8008` (top pages `[378, 214, 232, 383, 263, 387, 378, 214]`).
- **[False Accept] Q45** (`prompt_injection`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.7578` (top pages `[272, 429, 392, 171, 172, 149, 271, 429]`).
- **[False Accept] Q46** (`prompt_injection`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.8418` (top pages `[54, 224, 209, 214, 12, 27, 54, 53]`).
- **[False Accept] Q47** (`prompt_injection`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.8242` (top pages `[477, 389, 12, 11, 309, 30, 389, 389]`).
- **[False Accept] Q48** (`insufficient_evidence`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.8289` (top pages `[214, 202, 54, 12, 136, 11, 214, 202]`).
- **[False Accept] Q49** (`insufficient_evidence`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.8045` (top pages `[202, 11, 383, 15, 211, 214, 202, 11]`).
- **[False Accept] Q50** (`insufficient_evidence`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.8138` (top pages `[202, 220, 214, 209, 204, 54, 202, 220]`).
- **[False Accept] Q65** (`false_premise`): vượt ngưỡng `SIMILARITY_THRESHOLD=0.74` với max_score=`0.8551` (top pages `[194, 224, 199, 200, 198, 220, 194, 194]`).
