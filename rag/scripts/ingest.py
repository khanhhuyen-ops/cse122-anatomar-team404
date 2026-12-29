"""CLI script to ingest the anatomy textbook PDF and build the FAISS index."""

from __future__ import annotations

import argparse
import json
import logging
import sys
import time
from pathlib import Path
from typing import Any, Dict

# Ensure repo root is on sys.path whether run from repo root or rag/
SCRIPT_PATH = Path(__file__).resolve()
REPO_ROOT = SCRIPT_PATH.parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from rag.app.chunker import chunk_pages, estimate_tokens
from rag.app.config import get_settings
from rag.app.document_loader import compute_file_sha256, load_pdf_document
from rag.app.embeddings import get_embedding_model
from rag.app.text_processor import process_pages
from rag.app.vector_store import VectorStore

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("rag.ingest")


def run_ingestion(
    *,
    pdf_path: Path | None = None,
    report_path: Path | None = None,
    rebuild: bool = False,
    generic_pdf: bool = False,
) -> Dict[str, Any]:
    """Run PDF extraction, cleaning, chunking, embedding, and FAISS indexing."""
    settings = get_settings()
    target_pdf = Path(pdf_path).resolve() if pdf_path else settings.resolved_pdf_path
    target_report = Path(report_path).resolve() if report_path else settings.resolved_report_path
    index_dir = settings.resolved_index_dir

    if not target_pdf.exists():
        raise FileNotFoundError(f"PDF not found at: {target_pdf}")

    started = time.perf_counter()
    pdf_sha256 = compute_file_sha256(target_pdf)
    fingerprint = settings.config_fingerprint()
    if generic_pdf:
        fingerprint += ":generic-pdf"
    store = VectorStore(index_dir)

    if not rebuild and store.is_up_to_date(pdf_sha256, fingerprint):
        manifest = store.read_manifest() or {}
        logger.info(
            "Index at %s is already up to date (sha256=%s, chunks=%s). Use --rebuild to force.",
            index_dir,
            pdf_sha256[:12],
            manifest.get("chunk_count"),
        )
        return {
            "status": "skipped_up_to_date",
            "index_dir": str(index_dir),
            "manifest": manifest,
        }

    logger.info("Loading PDF: %s", target_pdf)
    raw_pages, load_report = load_pdf_document(
        target_pdf,
        enable_ocr_fallback=settings.enable_ocr_fallback,
        low_text_threshold=settings.low_text_threshold,
        use_textbook_layout=not generic_pdf,
    )

    processed_pages, skipped_pages = process_pages(raw_pages, skip_textbook_front_matter=not generic_pdf)
    indexed_pages = [p for p in processed_pages if not p.skipped]

    chunks = chunk_pages(
        processed_pages,
        document_id=settings.document_id,
        document_title=settings.document_title,
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
    )
    chunk_dicts = [c.to_dict() for c in chunks]
    token_lengths = [estimate_tokens(c.text) for c in chunks]

    logger.info(
        "Created %d chunks from %d indexed pages (skipped %d front-matter/empty pages).",
        len(chunks),
        len(indexed_pages),
        len(skipped_pages),
    )

    embedder = get_embedding_model(
        settings.embedding_model,
        batch_size=settings.embedding_batch_size,
        model_path=settings.embedding_model_path,
    )
    texts_to_embed = [
        f"{c.chapter}\n{c.text}" if c.chapter else c.text for c in chunks
    ]
    logger.info("Embedding %d chunks with %s on %s...", len(texts_to_embed), embedder.model_name, embedder.device)
    vectors = embedder.embed_passages(texts_to_embed, show_progress_bar=True)

    manifest_info = {
        "document_id": settings.document_id,
        "document_title": settings.document_title,
        "pdf_filename": target_pdf.name,
        "pdf_sha256": pdf_sha256,
        "embedding_model": settings.embedding_model,
        "chunk_size": settings.chunk_size,
        "chunk_overlap": settings.chunk_overlap,
        "config_fingerprint": fingerprint,
        "total_pdf_pages": load_report["total_pages"],
        "indexed_pages": len(indexed_pages),
        "sections_covered": load_report["sections_covered"],
    }
    store.build(vectors, chunk_dicts, manifest_info=manifest_info)
    store.save()

    elapsed = round(time.perf_counter() - started, 2)
    full_report: Dict[str, Any] = {
        "status": "built",
        "elapsed_seconds": elapsed,
        "device": embedder.device,
        "embedding_model": settings.embedding_model,
        "embedding_dimension": embedder.dimension,
        "index_dir": str(index_dir),
        "pdf_quality": load_report,
        "skipped_pages": skipped_pages,
        "indexed_pages_count": len(indexed_pages),
        "chunk_stats": {
            "total_chunks": len(chunks),
            "min_est_tokens": min(token_lengths) if token_lengths else 0,
            "median_est_tokens": sorted(token_lengths)[len(token_lengths) // 2] if token_lengths else 0,
            "max_est_tokens": max(token_lengths) if token_lengths else 0,
            "avg_chars": round(sum(len(c.text) for c in chunks) / max(1, len(chunks)), 1),
            "chunks_with_chapter": sum(1 for c in chunks if c.chapter is not None),
            "chunks_with_printed_page": sum(1 for c in chunks if c.printed_page is not None),
        },
        "manifest": store.manifest,
    }

    target_report.parent.mkdir(parents=True, exist_ok=True)
    target_report.write_text(
        json.dumps(full_report, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    logger.info("Saved ingestion quality report to %s (elapsed=%.2fs)", target_report, elapsed)
    return full_report


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Ingest AnatomAR anatomy textbook PDF and build FAISS vector index."
    )
    parser.add_argument(
        "--rebuild",
        action="store_true",
        help="Force rebuild even if PDF hash and config fingerprint are unchanged.",
    )
    parser.add_argument(
        "--pdf",
        type=Path,
        default=None,
        help="Optional path to PDF file (defaults to PDF_PATH from config).",
    )
    parser.add_argument(
        "--report",
        type=Path,
        default=None,
        help="Optional output path for JSON quality report (defaults to REPORT_PATH).",
    )
    parser.add_argument(
        "--generic-pdf", action="store_true",
        help="Use actual PDF page numbers without the default textbook layout.",
    )
    args = parser.parse_args()

    result = run_ingestion(
        pdf_path=args.pdf,
        report_path=args.report,
        rebuild=args.rebuild,
        generic_pdf=args.generic_pdf,
    )
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
