"""Text normalization and PDF artifact cleaning for Vietnamese anatomy textbooks."""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import List, Optional, Tuple

from .document_loader import PageRecord

# Front-matter PDF pages (1..10): cover, blank, title page, editorial board,
# foreword, abbreviations, TOC (pp. 7-8), duplicate intro p.7 (p. 9), duplicate TOC p.6 (p. 10).
# Indexed content starts at PDF page 11 (printed page 7) matching js/modules/textbook.js.
FRONT_MATTER_REASONS = {
    1: "cover",
    2: "blank",
    3: "title_page",
    4: "editorial_board",
    5: "foreword",
    6: "abbreviations",
    7: "toc",
    8: "toc",
    9: "duplicate_intro_page",
    10: "duplicate_toc_page",
}

# Stray OCR box/control noise characters to strip while keeping Vietnamese & punctuation
_ZERO_WIDTH_RE = re.compile(r"[\u200b\u200c\u200d\ufeff\u00ad]")
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_OCR_NOISE_LINE_RE = re.compile(r"^[\s■□▪▫•●◦·~`^_=\-–—|\\/*+<>\"'.,:;!@#$%&()\[\]{}]{1,15}$")
_OCR_INLINE_BOX_RE = re.compile(r"[■□▪▫]")
_MULTI_SPACE_RE = re.compile(r"[ \t]{2,}")
_MULTI_NEWLINE_RE = re.compile(r"\n{3,}")
_STANDALONE_PAGE_NUM_RE = re.compile(r"^\d{1,3}$")


@dataclass
class ProcessedPage:
    pdf_page: int
    printed_page: Optional[int]
    chapter: Optional[str]
    text: str
    skipped: bool = False
    skip_reason: Optional[str] = None


def normalize_unicode(text: str) -> str:
    """Normalize text to Unicode NFC and remove zero-width / control characters."""
    if not text:
        return ""
    text = unicodedata.normalize("NFC", text)
    text = _ZERO_WIDTH_RE.sub("", text)
    text = _CONTROL_CHARS_RE.sub("", text)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    return text


def normalize_query(text: str) -> str:
    """Normalize a user query string safely (NFC + collapse whitespace)."""
    cleaned = normalize_unicode(text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def clean_page_text(
    raw_text: str,
    *,
    pdf_page: Optional[int] = None,
    printed_page: Optional[int] = None,
) -> str:
    """Clean OCR/PDF artifacts from a page while preserving anatomy terms and structure."""
    text = normalize_unicode(raw_text)
    if not text.strip():
        return ""

    raw_lines = text.split("\n")
    cleaned_lines: List[str] = []

    for line in raw_lines:
        # Remove inline OCR box artifacts without merging words
        line = _OCR_INLINE_BOX_RE.sub(" ", line)
        line = _MULTI_SPACE_RE.sub(" ", line).strip()
        if not line:
            cleaned_lines.append("")
            continue
        # Drop pure punctuation/box noise lines (e.g. "■", "• r" excluded if alpha)
        if _OCR_NOISE_LINE_RE.match(line):
            continue
        cleaned_lines.append(line)

    # Strip leading/trailing empty lines
    while cleaned_lines and not cleaned_lines[0]:
        cleaned_lines.pop(0)
    while cleaned_lines and not cleaned_lines[-1]:
        cleaned_lines.pop()

    # Strip isolated trailing page number footer if it matches printed_page or pdf_page
    if cleaned_lines and _STANDALONE_PAGE_NUM_RE.match(cleaned_lines[-1]):
        num = int(cleaned_lines[-1])
        expected = {p for p in (printed_page, pdf_page) if p is not None}
        if not expected or num in expected or (printed_page is not None and abs(num - printed_page) <= 1):
            cleaned_lines.pop()

    # Strip isolated leading page number header if present
    if cleaned_lines and _STANDALONE_PAGE_NUM_RE.match(cleaned_lines[0]):
        num = int(cleaned_lines[0])
        expected = {p for p in (printed_page, pdf_page) if p is not None}
        if not expected or num in expected:
            cleaned_lines.pop(0)

    # Re-join and collapse excessive blank lines
    joined = "\n".join(cleaned_lines)
    # Rejoin obvious hyphenated word-breaks across newlines (letter-\nletter)
    joined = re.sub(r"(?<=[A-Za-zÀ-ỹ])-\n(?=[a-zà-ỹ])", "", joined)
    joined = _MULTI_NEWLINE_RE.sub("\n\n", joined).strip()
    return joined


def process_pages(
    pages: List[PageRecord], *, skip_textbook_front_matter: bool = True
) -> Tuple[List[ProcessedPage], List[dict]]:
    """Process extracted PDF pages, marking front matter / empty pages as skipped."""
    processed: List[ProcessedPage] = []
    skipped_summary: List[dict] = []

    for page in pages:
        if skip_textbook_front_matter and page.pdf_page in FRONT_MATTER_REASONS:
            reason = FRONT_MATTER_REASONS[page.pdf_page]
            processed.append(
                ProcessedPage(
                    pdf_page=page.pdf_page,
                    printed_page=page.printed_page,
                    chapter=page.chapter,
                    text="",
                    skipped=True,
                    skip_reason=reason,
                )
            )
            skipped_summary.append({"pdf_page": page.pdf_page, "reason": reason})
            continue

        cleaned = clean_page_text(
            page.raw_text,
            pdf_page=page.pdf_page,
            printed_page=page.printed_page,
        )
        if not cleaned:
            processed.append(
                ProcessedPage(
                    pdf_page=page.pdf_page,
                    printed_page=page.printed_page,
                    chapter=page.chapter,
                    text="",
                    skipped=True,
                    skip_reason="empty_after_cleaning",
                )
            )
            skipped_summary.append({"pdf_page": page.pdf_page, "reason": "empty_after_cleaning"})
            continue

        processed.append(
            ProcessedPage(
                pdf_page=page.pdf_page,
                printed_page=page.printed_page,
                chapter=page.chapter,
                text=cleaned,
                skipped=False,
                skip_reason=None,
            )
        )

    return processed, skipped_summary
