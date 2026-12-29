"""PDF document loader with textbook section mapping and quality diagnostics."""

from __future__ import annotations

import hashlib
import logging
import re
import statistics
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import fitz  # PyMuPDF

logger = logging.getLogger(__name__)

# Vietnamese diacritic character pattern for OCR/text-layer quality diagnostics
VN_DIACRITIC_RE = re.compile(
    r"[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡ"
    r"ùúụủũưừứựửữỳýỵỷỹđ"
    r"ÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠ"
    r"ÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]"
)

# Exact 45-section mapping from js/modules/textbook.js (pdf_from = printed_from + 4)
_RAW_TEXTBOOK_CONTENTS: List[Tuple[str, str, int]] = [
    ("intro", "Nhập môn giải phẫu học", 7),
    ("1", "Đại cương về hệ xương và khớp", 12),
    ("2", "Đại cương hệ cơ, cơ và mạc của đầu", 22),
    ("3", "Cơ và mạc của cổ và thân", 33),
    ("4a", "Thành ngực, thành bụng và ống bẹn", 48),
    ("4b", "Đáy chậu", 58),
    ("5", "Cơ vùng nách và cánh tay", 65),
    ("6", "Cơ vùng cẳng tay và bàn tay", 73),
    ("7", "Cơ vùng mông và đùi", 81),
    ("8", "Cơ vùng cẳng chân và bàn chân", 88),
    ("9", "Động mạch dưới đòn và động mạch cảnh", 97),
    ("10", "Tĩnh mạch và thần kinh đầu cổ", 104),
    ("11", "Mạch máu của các chi", 113),
    ("12", "Thần kinh của chi trên", 133),
    ("13", "Thần kinh của chi dưới", 142),
    ("14", "Mắt và thần kinh thị giác", 152),
    ("15", "Tai và thần kinh tiền đình ốc tai", 161),
    ("16", "Mũi, thần kinh khứu giác và hầu", 172),
    ("17", "Thanh quản, khí quản và các tuyến liên quan", 178),
    ("18", "Phế quản chính, cuống phổi và phổi", 187),
    ("19", "Đại cương hệ tuần hoàn, các mạch chủ và tỳ", 198),
    ("20", "Tim và hệ bạch huyết", 210),
    ("21", "Miệng và thực quản", 222),
    ("22", "Trung thất, ổ bụng và phúc mạc", 231),
    ("23", "Dạ dày, ruột non và tụy", 244),
    ("24", "Gan, đường mật ngoài gan và cuống gan", 253),
    ("25", "Ruột già", 262),
    ("26", "Mạch và thần kinh của các cơ quan tiêu hóa trong bụng", 269),
    ("27", "Thận và niệu quản", 281),
    ("28", "Bàng quang, niệu đạo và hệ sinh dục nam", 291),
    ("29", "Hệ sinh dục nữ", 304),
    ("30", "Đại cương hệ thần kinh và các màng não tủy", 313),
    ("31", "Tủy sống", 322),
    ("32", "Thân não và tiểu não", 327),
    ("33", "Các thần kinh sọ", 336),
    ("34", "Gian não và các não thất", 350),
    ("35", "Đại não", 355),
    ("36", "Hệ thần kinh tự chủ", 362),
    ("37", "Các đường dẫn truyền thần kinh", 374),
    ("38", "Hệ nội tiết", 383),
    ("39", "Các xương và khớp của đầu", 388),
    ("40", "Các xương và khớp của thân", 401),
    ("41", "Các xương và khớp của chi trên", 413),
    ("42", "Các xương và khớp của chi dưới", 426),
    ("questions", "Bộ câu hỏi trắc nghiệm trong sách", 444),
]

TOTAL_TEXTBOOK_PDF_PAGES = 516
MAX_PRINTED_PAGE = 511
PDF_TO_PRINTED_OFFSET = 4


@dataclass(frozen=True)
class TextbookSection:
    id: str
    title: str
    printed_from: int
    printed_to: int
    pdf_from: int
    pdf_to: int


def _build_textbook_sections() -> List[TextbookSection]:
    sections: List[TextbookSection] = []
    for idx, (sec_id, raw_title, printed_from) in enumerate(_RAW_TEXTBOOK_CONTENTS):
        next_printed = (
            _RAW_TEXTBOOK_CONTENTS[idx + 1][2]
            if idx + 1 < len(_RAW_TEXTBOOK_CONTENTS)
            else None
        )
        title = (
            f"Bài {sec_id.upper()} · {raw_title}"
            if sec_id[0].isdigit()
            else raw_title
        )
        printed_to = next_printed - 1 if next_printed is not None else MAX_PRINTED_PAGE
        pdf_from = printed_from + PDF_TO_PRINTED_OFFSET
        pdf_to = (
            next_printed + PDF_TO_PRINTED_OFFSET - 1
            if next_printed is not None
            else TOTAL_TEXTBOOK_PDF_PAGES
        )
        sections.append(
            TextbookSection(
                id=sec_id,
                title=title,
                printed_from=printed_from,
                printed_to=printed_to,
                pdf_from=pdf_from,
                pdf_to=pdf_to,
            )
        )
    return sections


TEXTBOOK_SECTIONS: List[TextbookSection] = _build_textbook_sections()


def resolve_section_for_pdf_page(pdf_page: int) -> Tuple[Optional[str], Optional[int]]:
    """Map a 1-indexed PDF page number to (chapter_title, printed_page).

    Returns (None, None) for front matter or out-of-range pages.
    Never invents a printed page outside the section's printed range.
    """
    for section in TEXTBOOK_SECTIONS:
        if section.pdf_from <= pdf_page <= section.pdf_to:
            candidate_printed = pdf_page - PDF_TO_PRINTED_OFFSET
            printed_page = (
                candidate_printed
                if section.printed_from <= candidate_printed <= section.printed_to
                else None
            )
            return section.title, printed_page
    return None, None


@dataclass
class PageRecord:
    pdf_page: int
    printed_page: Optional[int]
    chapter: Optional[str]
    raw_text: str
    char_count: int
    image_count: int
    ocr_used: bool = False


def compute_file_sha256(file_path: Path) -> str:
    """Compute SHA-256 hex digest of a file."""
    hasher = hashlib.sha256()
    with file_path.open("rb") as f:
        for block in iter(lambda: f.read(65536), b""):
            hasher.update(block)
    return hasher.hexdigest()


def _try_ocr_page(page: fitz.Page) -> Optional[str]:
    """Optional Tesseract OCR fallback for low-text pages. Safe no-op if unavailable."""
    try:
        import pytesseract  # type: ignore
        from PIL import Image  # type: ignore
    except ImportError:
        return None

    try:
        pix = page.get_pixmap(dpi=250)
        mode = "RGBA" if pix.alpha else "RGB"
        img = Image.frombytes(mode, (pix.width, pix.height), pix.samples)
        text = pytesseract.image_to_string(img, lang="vie+eng")
        return text.strip() if text else None
    except Exception as exc:
        logger.debug("OCR fallback unavailable or failed on page %s: %s", page.number + 1, exc)
        return None


def load_pdf_document(
    pdf_path: Path,
    *,
    enable_ocr_fallback: bool = False,
    low_text_threshold: int = 80,
    use_textbook_layout: bool = True,
) -> Tuple[List[PageRecord], Dict[str, Any]]:
    """Extract PDF text and produce a quality report."""
    pdf_path = Path(pdf_path)
    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF file not found: {pdf_path}")

    pdf_sha256 = compute_file_sha256(pdf_path)
    pages: List[PageRecord] = []

    empty_pages: List[int] = []
    low_text_pages: List[Dict[str, Any]] = []
    ocr_attempted_pages: List[int] = []
    ocr_succeeded_pages: List[int] = []
    vn_chars = 0
    total_alpha = 0
    replacement_chars = 0
    sections_seen: set[str] = set()

    with fitz.open(str(pdf_path)) as doc:
        total_pages = len(doc)
        for idx in range(total_pages):
            pdf_page = idx + 1
            page = doc[idx]
            raw_text = page.get_text("text") or ""
            stripped = raw_text.strip()
            image_count = len(page.get_images())
            ocr_used = False

            if enable_ocr_fallback and len(stripped) < low_text_threshold and image_count > 0:
                ocr_attempted_pages.append(pdf_page)
                ocr_text = _try_ocr_page(page)
                if ocr_text and len(ocr_text) > len(stripped):
                    raw_text = ocr_text
                    stripped = ocr_text
                    ocr_used = True
                    ocr_succeeded_pages.append(pdf_page)

            char_count = len(stripped)
            chapter, printed_page = (
                resolve_section_for_pdf_page(pdf_page) if use_textbook_layout else (None, None)
            )
            if chapter:
                sections_seen.add(chapter)

            if char_count == 0:
                empty_pages.append(pdf_page)
            elif char_count < low_text_threshold:
                low_text_pages.append(
                    {
                        "pdf_page": pdf_page,
                        "printed_page": printed_page,
                        "chapter": chapter,
                        "char_count": char_count,
                        "preview": stripped[:100],
                    }
                )

            vn_chars += len(VN_DIACRITIC_RE.findall(raw_text))
            total_alpha += sum(1 for c in raw_text if c.isalpha())
            replacement_chars += raw_text.count("\ufffd")

            pages.append(
                PageRecord(
                    pdf_page=pdf_page,
                    printed_page=printed_page,
                    chapter=chapter,
                    raw_text=raw_text,
                    char_count=char_count,
                    image_count=image_count,
                    ocr_used=ocr_used,
                )
            )

    char_counts = [p.char_count for p in pages]
    report: Dict[str, Any] = {
        "pdf_filename": pdf_path.name,
        "pdf_sha256": pdf_sha256,
        "total_pages": len(pages),
        "total_chars": sum(char_counts),
        "min_chars_per_page": min(char_counts) if char_counts else 0,
        "median_chars_per_page": int(statistics.median(char_counts)) if char_counts else 0,
        "max_chars_per_page": max(char_counts) if char_counts else 0,
        "empty_pages": empty_pages,
        "low_text_pages": low_text_pages,
        "ocr_fallback_enabled": enable_ocr_fallback,
        "ocr_attempted_pages": ocr_attempted_pages,
        "ocr_succeeded_pages": ocr_succeeded_pages,
        "vn_diacritics_ratio": round(vn_chars / max(1, total_alpha), 4),
        "replacement_char_count": replacement_chars,
        "sections_defined": len(TEXTBOOK_SECTIONS) if use_textbook_layout else 0,
        "sections_covered": len(sections_seen),
    }
    return pages, report


def page_record_to_dict(record: PageRecord) -> Dict[str, Any]:
    return asdict(record)
