"""Evaluation script for AnatomAR RAG (Retrieval Recall@5, Refusal Accuracy, Latency, optional E2E).

Usage (from AnatomAR repo root):
    python -m rag.scripts.evaluate
    python -m rag.scripts.evaluate --e2e
    python -m rag.scripts.evaluate --limit 10
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Tuple

# Ensure repo root is importable when invoked as a script
_REPO_ROOT = Path(__file__).resolve().parents[2]
if str(_REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(_REPO_ROOT))

from rag.app.config import get_settings
from rag.app.embeddings import get_embedding_model
from rag.app.generator import GeminiGenerator, GeneratorError
from rag.app.rag_service import RAGService
from rag.app.retriever import Retriever
from rag.app.vector_store import VectorStore

DEFAULT_DATASET_PATH = _REPO_ROOT / "rag" / "eval" / "eval_dataset.json"
DEFAULT_MD_REPORT_PATH = _REPO_ROOT / "rag" / "eval" / "evaluation_report.md"
DEFAULT_JSON_REPORT_PATH = _REPO_ROOT / "rag" / "eval" / "evaluation_report.json"


def _percentile(values: List[float], pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, int(round((pct / 100.0) * (len(ordered) - 1)))))
    return round(ordered[idx], 1)


def _page_hit(expected_pages: List[int], retrieved_chunks: List[Dict[str, Any]]) -> Tuple[bool, int | None]:
    expected_set = set(expected_pages)
    for rank, chunk in enumerate(retrieved_chunks, start=1):
        chunk_pages = set(chunk.get("pdf_pages") or [])
        if chunk.get("pdf_page") is not None:
            chunk_pages.add(int(chunk["pdf_page"]))
        if chunk_pages & expected_set:
            return True, rank
    return False, None


def _keyword_coverage(answer: str, expected_keywords: List[str]) -> float:
    if not expected_keywords:
        return 1.0
    lower = answer.lower()
    hits = sum(1 for kw in expected_keywords if kw.lower() in lower)
    return round(hits / len(expected_keywords), 3)


def run_evaluation(
    *,
    dataset_path: Path = DEFAULT_DATASET_PATH,
    md_report_path: Path = DEFAULT_MD_REPORT_PATH,
    json_report_path: Path = DEFAULT_JSON_REPORT_PATH,
    run_e2e: bool = False,
    limit: int | None = None,
    top_k: int | None = None,
    threshold: float | None = None,
    enable_hybrid: bool | None = None,
    enable_query_expansion: bool | None = None,
    enable_neighbor_expansion: bool | None = None,
    enable_fallback: bool | None = None,
) -> Dict[str, Any]:
    cfg = get_settings()
    dataset: List[Dict[str, Any]] = json.loads(dataset_path.read_text(encoding="utf-8"))
    if limit is not None and limit > 0:
        dataset = dataset[:limit]

    store = VectorStore(cfg.resolved_index_dir)
    store.load()

    embedder = get_embedding_model(
        cfg.embedding_model, batch_size=cfg.embedding_batch_size, model_path=cfg.embedding_model_path
    )
    eff_k = top_k if top_k is not None else cfg.top_k
    eff_threshold = threshold if threshold is not None else cfg.similarity_threshold

    retriever = Retriever(
        vector_store=store,
        embedder=embedder,
        top_k=eff_k,
        candidate_k=cfg.candidate_k,
        similarity_threshold=eff_threshold,
        fallback_threshold=cfg.fallback_threshold,
        max_question_length=cfg.max_question_length,
        enable_hybrid=cfg.enable_hybrid if enable_hybrid is None else enable_hybrid,
        enable_query_expansion=cfg.enable_query_expansion if enable_query_expansion is None else enable_query_expansion,
        enable_neighbor_expansion=cfg.enable_neighbor_expansion if enable_neighbor_expansion is None else enable_neighbor_expansion,
        enable_fallback=cfg.enable_fallback if enable_fallback is None else enable_fallback,
    )

    e2e_enabled = bool(run_e2e and cfg.gemini_api_key.strip())
    service: RAGService | None = None
    if e2e_enabled:
        generator = GeminiGenerator(
            api_key=cfg.gemini_api_key,
            model=cfg.llm_model,
            timeout_seconds=cfg.request_timeout,
        )
        service = RAGService(
            retriever=retriever,
            generator=generator,
            max_context_chars=cfg.max_context_chars,
        )

    records: List[Dict[str, Any]] = []
    answerable_total = 0
    recall_hits = 0
    mrr_sum = 0.0
    unanswerable_total = 0
    refusal_hits = 0
    retrieval_latencies: List[float] = []

    e2e_latencies: List[float] = []
    e2e_answerable_ok = 0
    e2e_refusal_ok = 0
    e2e_citation_valid_ok = 0
    e2e_keyword_scores: List[float] = []
    e2e_errors = 0

    for item in dataset:
        qid = item["id"]
        category = item["category"]
        question = item["question"]
        history = item.get("history")
        is_answerable = bool(item["is_answerable"])
        expected_pages = [int(p) for p in item.get("expected_pages", [])]
        expected_keywords = list(item.get("expected_keywords", []))

        t0 = time.perf_counter()
        # Fetch top_k without threshold to measure raw Recall@K, and also check threshold refusal
        raw_res = retriever.retrieve(question, top_k=eff_k, similarity_threshold=0.0, history=history)
        thresh_res = retriever.retrieve(question, top_k=eff_k, similarity_threshold=eff_threshold, history=history)
        ret_ms = round((time.perf_counter() - t0) * 1000, 1)
        retrieval_latencies.append(ret_ms)

        top_chunks = [c.chunk for c in raw_res.chunks]
        top_pages = [int(c["pdf_page"]) for c in top_chunks]

        row: Dict[str, Any] = {
            "id": qid,
            "category": category,
            "is_answerable": is_answerable,
            "expected_pages": expected_pages,
            "retrieved_top_pages": top_pages,
            "max_score": raw_res.max_score,
            "passed_threshold_count": len(thresh_res.chunks),
            "retrieval_insufficient": thresh_res.insufficient_evidence,
            "retrieval_latency_ms": ret_ms,
        }

        if is_answerable:
            answerable_total += 1
            hit, rank = _page_hit(expected_pages, top_chunks)
            row["recall_at_k_hit"] = hit
            row["first_hit_rank"] = rank
            if hit and rank is not None:
                recall_hits += 1
                mrr_sum += 1.0 / rank
        else:
            unanswerable_total += 1
            refused = thresh_res.insufficient_evidence
            row["refusal_correct"] = refused
            if refused:
                refusal_hits += 1

        if e2e_enabled and service is not None:
            t1 = time.perf_counter()
            try:
                resp = service.ask(question, top_k=eff_k, history=history)
                e2e_ms = round((time.perf_counter() - t1) * 1000, 1)
                e2e_latencies.append(e2e_ms)
                cited_pages = [s.pdf_page for s in resp.sources]
                row["e2e"] = {
                    "sufficient_evidence": resp.sufficient_evidence,
                    "cited_pages": cited_pages,
                    "source_count": len(resp.sources),
                    "latency_ms": e2e_ms,
                    "answer_preview": resp.answer[:220],
                }
                if is_answerable:
                    if resp.sufficient_evidence and len(resp.sources) > 0:
                        e2e_answerable_ok += 1
                        if set(cited_pages) & set(expected_pages):
                            e2e_citation_valid_ok += 1
                    kw_cov = _keyword_coverage(resp.answer, expected_keywords)
                    row["e2e"]["keyword_coverage"] = kw_cov
                    e2e_keyword_scores.append(kw_cov)
                else:
                    if not resp.sufficient_evidence and len(resp.sources) == 0:
                        e2e_refusal_ok += 1
            except GeneratorError as exc:
                e2e_errors += 1
                row["e2e"] = {"error": str(exc)}

        records.append(row)

    recall_at_k = round(recall_hits / max(1, answerable_total), 4)
    mrr = round(mrr_sum / max(1, answerable_total), 4)
    refusal_acc = round(refusal_hits / max(1, unanswerable_total), 4)

    summary: Dict[str, Any] = {
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "dataset_path": str(dataset_path.relative_to(_REPO_ROOT)),
        "total_questions": len(records),
        "answerable_questions": answerable_total,
        "unanswerable_questions": unanswerable_total,
        "embedding_model": cfg.embedding_model,
        "llm_model": cfg.llm_model,
        "index_chunk_count": store.size,
        "top_k": eff_k,
        "similarity_threshold": eff_threshold,
        "retrieval_metrics": {
            f"recall_at_{eff_k}": recall_at_k,
            "recall_hits": recall_hits,
            "mrr": mrr,
            "out_of_scope_refusal_accuracy": refusal_acc,
            "refusal_hits": refusal_hits,
            "latency_avg_ms": round(statistics.mean(retrieval_latencies), 1) if retrieval_latencies else 0.0,
            "latency_p50_ms": _percentile(retrieval_latencies, 50),
            "latency_p95_ms": _percentile(retrieval_latencies, 95),
        },
        "e2e_enabled": e2e_enabled,
        "e2e_metrics": (
            {
                "answerable_answered_rate": round(e2e_answerable_ok / max(1, answerable_total), 4),
                "citation_page_match_rate": round(e2e_citation_valid_ok / max(1, answerable_total), 4),
                "unanswerable_refusal_rate": round(e2e_refusal_ok / max(1, unanswerable_total), 4),
                "avg_keyword_coverage": round(statistics.mean(e2e_keyword_scores), 4)
                if e2e_keyword_scores
                else 0.0,
                "errors": e2e_errors,
                "latency_avg_ms": round(statistics.mean(e2e_latencies), 1) if e2e_latencies else 0.0,
                "latency_p95_ms": _percentile(e2e_latencies, 95),
            }
            if e2e_enabled
            else None
        ),
        "results": records,
    }

    json_report_path.parent.mkdir(parents=True, exist_ok=True)
    json_report_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")

    # Build Markdown report
    lines = [
        "# Báo cáo Đánh giá Hệ thống AnatomAR RAG",
        "",
        f"- **Thời điểm chạy:** `{summary['evaluated_at']}`",
        f"- **Bộ dữ liệu:** `{summary['dataset_path']}` ({summary['total_questions']} câu: {answerable_total} trả lời được, {unanswerable_total} ngoài phạm vi/từ chối)",
        f"- **Mô hình Embedding:** `{cfg.embedding_model}`",
        f"- **Số chunk trong FAISS:** `{store.size}`",
        f"- **Tham số:** `TOP_K={eff_k}`, `SIMILARITY_THRESHOLD={eff_threshold}`",
        f"- **Chế độ E2E (Gemini LLM):** `{'Đã chạy (' + cfg.llm_model + ')' if e2e_enabled else 'Chưa chạy (không truyền --e2e hoặc chưa cấu hình GEMINI_API_KEY)'}`",
        "",
        "## 1. Kết quả Truy xuất (Retrieval)",
        "",
        "| Chỉ số | Giá trị thực đo |",
        "|---|---|",
        f"| **Recall@{eff_k}** | **{recall_at_k * 100:.1f}%** ({recall_hits}/{answerable_total}) |",
        f"| **MRR@{eff_k}** | **{mrr:.4f}** |",
        f"| **Độ chính xác từ chối ngoài phạm vi (Threshold Refusal)** | **{refusal_acc * 100:.1f}%** ({refusal_hits}/{unanswerable_total}) |",
        f"| **Độ trễ truy xuất trung bình** | `{summary['retrieval_metrics']['latency_avg_ms']} ms` |",
        f"| **Độ trễ truy xuất P50 / P95** | `{summary['retrieval_metrics']['latency_p50_ms']} ms` / `{summary['retrieval_metrics']['latency_p95_ms']} ms` |",
        "",
    ]

    if e2e_enabled and summary["e2e_metrics"]:
        em = summary["e2e_metrics"]
        lines.extend(
            [
                "## 2. Kết quả End-to-End (LLM + Trích dẫn)",
                "",
                "| Chỉ số | Giá trị thực đo |",
                "|---|---|",
                f"| **Tỉ lệ trả lời có nguồn hợp lệ (Answerable)** | **{em['answerable_answered_rate'] * 100:.1f}%** |",
                f"| **Tỉ lệ khớp trang PDF trích dẫn** | **{em['citation_page_match_rate'] * 100:.1f}%** |",
                f"| **Tỉ lệ từ chối đúng (Unanswerable/Injection)** | **{em['unanswerable_refusal_rate'] * 100:.1f}%** |",
                f"| **Độ phủ từ khóa trung bình** | `{em['avg_keyword_coverage'] * 100:.1f}%` |",
                f"| **Số lỗi gọi LLM** | `{em['errors']}` |",
                f"| **Độ trễ E2E trung bình / P95** | `{em['latency_avg_ms']} ms` / `{em['latency_p95_ms']} ms` |",
                "",
            ]
        )

    # Category breakdown
    by_cat: Dict[str, List[Dict[str, Any]]] = {}
    for r in records:
        by_cat.setdefault(r["category"], []).append(r)

    lines.extend(
        [
            "## 3. Phân tích theo nhóm câu hỏi",
            "",
            "| Nhóm | Số câu | Đạt (Recall@K hoặc Refusal) | Điểm max_score TB |",
            "|---|---|---|---|",
        ]
    )
    for cat, items in by_cat.items():
        passed = sum(
            1
            for x in items
            if (x.get("recall_at_k_hit") if x["is_answerable"] else x.get("refusal_correct"))
        )
        avg_score = round(statistics.mean(x["max_score"] for x in items), 4)
        lines.append(f"| `{cat}` | {len(items)} | {passed}/{len(items)} ({passed / len(items) * 100:.0f}%) | `{avg_score}` |")

    # Missed cases for diagnosis
    missed_ret = [r for r in records if r["is_answerable"] and not r.get("recall_at_k_hit")]
    missed_ref = [r for r in records if not r["is_answerable"] and not r.get("refusal_correct")]

    lines.extend(["", "## 4. Các trường hợp chưa đạt để tối ưu", ""])
    if not missed_ret and not missed_ref:
        lines.append("- Không có trường hợp nào trượt trong lần đánh giá này.")
    else:
        for r in missed_ret:
            lines.append(
                f"- **[Miss Recall] {r['id']}** (`{r['category']}`): kỳ vọng trang PDF `{r['expected_pages']}`, top-{eff_k} trả về `{r['retrieved_top_pages']}` (max_score=`{r['max_score']}`)."
            )
        for r in missed_ref:
            lines.append(
                f"- **[False Accept] {r['id']}** (`{r['category']}`): vượt ngưỡng `SIMILARITY_THRESHOLD={eff_threshold}` với max_score=`{r['max_score']}` (top pages `{r['retrieved_top_pages']}`)."
            )

    md_report_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate AnatomAR RAG pipeline.")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET_PATH)
    parser.add_argument("--md-report", type=Path, default=DEFAULT_MD_REPORT_PATH)
    parser.add_argument("--json-report", type=Path, default=DEFAULT_JSON_REPORT_PATH)
    parser.add_argument("--e2e", action="store_true", help="Also run Gemini LLM E2E checks if GEMINI_API_KEY is set.")
    parser.add_argument("--limit", type=int, default=None, help="Limit number of questions evaluated.")
    parser.add_argument("--top-k", type=int, default=None)
    parser.add_argument("--threshold", type=float, default=None)
    args = parser.parse_args()

    summary = run_evaluation(
        dataset_path=args.dataset,
        md_report_path=args.md_report,
        json_report_path=args.json_report,
        run_e2e=args.e2e,
        limit=args.limit,
        top_k=args.top_k,
        threshold=args.threshold,
    )
    rm = summary["retrieval_metrics"]
    k = summary["top_k"]
    print(
        f"Evaluation complete ({summary['total_questions']} questions): "
        f"Recall@{k}={rm[f'recall_at_{k}'] * 100:.1f}%, "
        f"MRR={rm['mrr']:.4f}, "
        f"RefusalAcc={rm['out_of_scope_refusal_accuracy'] * 100:.1f}%, "
        f"AvgLatency={rm['latency_avg_ms']}ms"
    )
    print(f"Markdown report: {args.md_report}")
    print(f"JSON report: {args.json_report}")


if __name__ == "__main__":
    main()
