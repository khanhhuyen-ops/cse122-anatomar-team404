"""Unit tests for rag.app.text_processor."""

from __future__ import annotations

import unicodedata

from rag.app.document_loader import PageRecord
from rag.app.text_processor import (
    clean_page_text,
    normalize_query,
    normalize_unicode,
    process_pages,
)


def test_normalize_unicode_nfc_and_zero_width() -> None:
    # NFD decomposed Vietnamese "Giải phẫu" + zero-width space
    nfd_text = unicodedata.normalize("NFD", "Giải phẫu\u200b người\ufeff")
    normalized = normalize_unicode(nfd_text)
    assert normalized == unicodedata.normalize("NFC", "Giải phẫu người")
    assert "\u200b" not in normalized
    assert "\ufeff" not in normalized


def test_normalize_query_collapses_whitespace() -> None:
    assert normalize_query("   Tim   có\n\tcấu tạo   gì?  ") == "Tim có cấu tạo gì?"


def test_clean_page_text_strips_artifacts_and_preserves_anatomy_terms() -> None:
    raw = (
        "■\n"
        "Bài 20\n"
        "TIM VÀ HỆ BẠCH HUYẾT\n"
        "Tim nằm trong lồng ngực, giữa hai phổi.\n"
        "Động mạch vành cấp máu cho cơ-\ntim.\n"
        "214\n"
    )
    cleaned = clean_page_text(raw, pdf_page=218, printed_page=214)
    assert "■" not in cleaned
    assert "TIM VÀ HỆ BẠCH HUYẾT" in cleaned
    assert "lồng ngực" in cleaned
    assert "cơtim." in cleaned
    # Trailing standalone printed page number stripped
    assert not cleaned.endswith("214")


def test_process_pages_skips_front_matter_and_empty_pages() -> None:
    records = [
        PageRecord(pdf_page=1, printed_page=None, chapter=None, raw_text="Bìa sách", char_count=8, image_count=1),
        PageRecord(pdf_page=7, printed_page=None, chapter=None, raw_text="Mục lục", char_count=7, image_count=0),
        PageRecord(pdf_page=11, printed_page=7, chapter="Nhập môn giải phẫu học", raw_text="Giải phẫu học người.", char_count=20, image_count=0),
        PageRecord(pdf_page=12, printed_page=8, chapter="Nhập môn giải phẫu học", raw_text="■ ■ ■", char_count=5, image_count=0),
    ]
    processed, skipped = process_pages(records)
    assert len(processed) == 4
    assert processed[0].skipped is True and processed[0].skip_reason == "cover"
    assert processed[1].skipped is True and processed[1].skip_reason == "toc"
    assert processed[2].skipped is False and "Giải phẫu học người." in processed[2].text
    assert processed[3].skipped is True and processed[3].skip_reason == "empty_after_cleaning"
    assert len(skipped) == 3
