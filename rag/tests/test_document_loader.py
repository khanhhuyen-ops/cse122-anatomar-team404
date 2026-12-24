"""Unit tests for rag.app.document_loader."""

from __future__ import annotations

from pathlib import Path

import pytest

from rag.app.document_loader import (
    TEXTBOOK_SECTIONS,
    compute_file_sha256,
    load_pdf_document,
    resolve_section_for_pdf_page,
)


def test_load_pdf_document_reads_fixture(sample_pdf_path: Path) -> None:
    pages, report = load_pdf_document(sample_pdf_path)

    assert len(pages) == 14
    assert report["total_pages"] == 14
    assert report["pdf_filename"] == sample_pdf_path.name
    assert len(report["pdf_sha256"]) == 64
    assert report["total_chars"] > 0
    assert pages[10].pdf_page == 11
    assert pages[10].printed_page == 7
    assert pages[10].chapter == "Nhập môn giải phẫu học"
    assert "NHAP MON GIAI PHAU HOC" in pages[10].raw_text


def test_load_pdf_document_missing_file(tmp_path: Path) -> None:
    missing = tmp_path / "does_not_exist.pdf"
    with pytest.raises(FileNotFoundError):
        load_pdf_document(missing)


def test_resolve_section_for_pdf_page_mappings() -> None:
    # Front matter returns (None, None)
    assert resolve_section_for_pdf_page(1) == (None, None)
    assert resolve_section_for_pdf_page(10) == (None, None)

    # Intro starts at PDF page 11 -> printed page 7
    assert resolve_section_for_pdf_page(11) == ("Nhập môn giải phẫu học", 7)

    # Bài 20 (Tim và hệ bạch huyết) starts at printed 210 -> PDF 214
    chapter, printed = resolve_section_for_pdf_page(218)
    assert chapter == "Bài 20 · Tim và hệ bạch huyết"
    assert printed == 214

    # Bài 27 (Thận và niệu quản) starts at printed 281 -> PDF 285
    chapter, printed = resolve_section_for_pdf_page(286)
    assert chapter == "Bài 27 · Thận và niệu quản"
    assert printed == 282

    # Out of range returns (None, None)
    assert resolve_section_for_pdf_page(999) == (None, None)
    assert len(TEXTBOOK_SECTIONS) == 45


def test_compute_file_sha256_deterministic(sample_pdf_path: Path) -> None:
    h1 = compute_file_sha256(sample_pdf_path)
    h2 = compute_file_sha256(sample_pdf_path)
    assert h1 == h2
    assert len(h1) == 64
