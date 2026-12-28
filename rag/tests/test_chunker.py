"""Unit tests for rag.app.chunker."""

from __future__ import annotations

from rag.app.chunker import chunk_pages, estimate_tokens
from rag.app.text_processor import ProcessedPage


def test_estimate_tokens_basic() -> None:
    assert estimate_tokens("") == 0
    assert estimate_tokens("Tim nằm trong lồng ngực") >= 5


def test_chunk_pages_respects_chapter_boundaries_and_metadata() -> None:
    pages = [
        ProcessedPage(
            pdf_page=218,
            printed_page=214,
            chapter="Bài 20 · Tim và hệ bạch huyết",
            text=(
                "2. TIM (HEART)\n"
                "Tim là một khối cơ rỗng nằm trong lồng ngực, giữa hai phổi, trên cơ hoành.\n"
                "Tim có bốn buồng gồm hai tâm nhĩ ở trên và hai tâm thất ở dưới."
            ),
        ),
        ProcessedPage(
            pdf_page=219,
            printed_page=215,
            chapter="Bài 20 · Tim và hệ bạch huyết",
            text=(
                "2.1. Hình thể ngoài\n"
                "Mặt ức-sườn còn gọi là mặt trước, có rãnh vành chạy ngang chia thành hai phần.\n"
                "Mặt hoành nằm trên cơ hoành, liên quan với gan và dạ dày."
            ),
        ),
        ProcessedPage(
            pdf_page=286,
            printed_page=282,
            chapter="Bài 27 · Thận và niệu quản",
            text=(
                "1. THẬN (KIDNEY)\n"
                "Hai thận nằm sau phúc mạc, ở hai bên cột sống thắt lưng.\n"
                "Mỗi thận dài khoảng 11 cm, rộng 6 cm và dày 3 cm."
            ),
        ),
    ]

    chunks = chunk_pages(
        pages,
        document_id="anatomy-textbook",
        document_title="Giải phẫu người",
        chunk_size=120,
        chunk_overlap=25,
    )

    assert len(chunks) >= 2
    for ch in chunks:
        assert ch.chunk_id.startswith("chunk_")
        assert ch.document_id == "anatomy-textbook"
        assert ch.document_title == "Giải phẫu người"
        assert ch.pdf_page in ch.pdf_pages
        assert ch.printed_page is None or ch.printed_page in ch.printed_pages
        # No chunk may mix pages from two different chapters
        if ch.chapter == "Bài 20 · Tim và hệ bạch huyết":
            assert all(p in (218, 219) for p in ch.pdf_pages)
        elif ch.chapter == "Bài 27 · Thận và niệu quản":
            assert ch.pdf_pages == [286]
            assert ch.printed_page == 282


def test_chunk_pages_splits_oversized_paragraph_with_overlap() -> None:
    long_para = " ".join(
        [f"Câu giải phẫu thứ {i} mô tả chi tiết cấu trúc cơ quan trong cơ thể người." for i in range(1, 50)]
    )
    pages = [
        ProcessedPage(
            pdf_page=194,
            printed_page=190,
            chapter="Bài 18 · Phế quản chính, cuống phổi và phổi",
            text="2. PHỔI\n" + long_para,
        )
    ]

    chunks = chunk_pages(
        pages,
        document_id="anatomy-textbook",
        document_title="Giải phẫu người",
        chunk_size=120,
        chunk_overlap=30,
    )

    assert len(chunks) >= 4
    # Token budget respected
    for ch in chunks:
        assert estimate_tokens(ch.text) <= 135
    # Verify overlap: consecutive chunks share some text or heading
    assert any(
        chunks[i].text.split()[-3:] != chunks[i + 1].text.split()[:3]
        for i in range(len(chunks) - 1)
    )


def test_chunk_pages_preserves_null_printed_page_without_inventing() -> None:
    pages = [
        ProcessedPage(
            pdf_page=516,
            printed_page=None,
            chapter="Bộ câu hỏi trắc nghiệm trong sách",
            text="Câu hỏi ôn tập cuối sách về hệ tuần hoàn và hệ hô hấp.",
        )
    ]
    chunks = chunk_pages(
        pages,
        document_id="anatomy-textbook",
        document_title="Giải phẫu người",
        chunk_size=400,
        chunk_overlap=80,
    )
    assert len(chunks) == 1
    assert chunks[0].pdf_page == 516
    assert chunks[0].printed_page is None
    assert chunks[0].printed_pages == []
