"""Hierarchical anatomy textbook chunker with accurate page metadata tracking."""

from __future__ import annotations

import math
import re
from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional, Tuple

from .text_processor import ProcessedPage

# Headings in Vietnamese anatomy textbook:
# e.g. "1. ĐẠI CƯƠNG...", "1.2. Cấu tạo...", "I. MỞ ĐẦU", "MỤC TIÊU", "Bài 20"
_HEADING_RE = re.compile(
    r"^(?:"
    r"Bài\s+\d+[A-Za-z]?\b|"
    r"PHẦN\s+\d+|"
    r"MỤC\s+TIÊU\b|"
    r"\d+(?:\.\d+){0,3}\.\s+\S|"
    r"[IVX]{1,4}\.\s+\S"
    r")"
)
_ALL_CAPS_HEADING_RE = re.compile(r"^[A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ0-9\s\-.,:/()]{6,100}$")
_BULLET_START_RE = re.compile(r"^(?:[-–—•*]|\d+\)|[a-zA-Z]\.|[a-zA-Z]\))\s+")
_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+(?=[A-ZÀ-Ỹ0-9\"'(])")


@dataclass
class Chunk:
    chunk_id: str
    document_id: str
    document_title: str
    chapter: Optional[str]
    pdf_page: int
    pdf_pages: List[int]
    printed_page: Optional[int]
    printed_pages: List[int]
    text: str

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class _AtomicUnit:
    text: str
    pdf_page: int
    printed_page: Optional[int]
    is_heading: bool = False


def estimate_tokens(text: str) -> int:
    """Estimate subword token count for Vietnamese/English anatomy text.

    For multilingual-e5 (XLM-R tokenizer), 1 Vietnamese whitespace word averages
    ~1.35 subword tokens. Keeping chunks <= 400 estimated tokens safely avoids
    truncation at E5's 512-token limit.
    """
    words = text.split()
    if not words:
        return 0
    return int(math.ceil(len(words) * 1.35))


def _is_heading_line(line: str) -> bool:
    stripped = line.strip()
    if not stripped or len(stripped) > 120:
        return False
    if _HEADING_RE.match(stripped):
        return True
    if _ALL_CAPS_HEADING_RE.match(stripped) and any(c.isalpha() for c in stripped):
        # Avoid treating short acronyms or MCQ option labels as headings
        if len(stripped) >= 8 and not stripped.startswith(("A.", "B.", "C.", "D.", "E.")):
            return True
    return False


def _extract_paragraphs_from_page(page: ProcessedPage) -> List[_AtomicUnit]:
    """Reconstruct heading- and paragraph-level units from a single cleaned page."""
    lines = page.text.split("\n")
    units: List[_AtomicUnit] = []
    buffer: List[str] = []

    def flush_buffer() -> None:
        if not buffer:
            return
        para = " ".join(buffer).strip()
        para = re.sub(r"\s{2,}", " ", para)
        if para:
            units.append(
                _AtomicUnit(
                    text=para,
                    pdf_page=page.pdf_page,
                    printed_page=page.printed_page,
                    is_heading=False,
                )
            )
        buffer.clear()

    for raw_line in lines:
        line = raw_line.strip()
        if not line:
            flush_buffer()
            continue

        if _is_heading_line(line):
            flush_buffer()
            units.append(
                _AtomicUnit(
                    text=line,
                    pdf_page=page.pdf_page,
                    printed_page=page.printed_page,
                    is_heading=True,
                )
            )
            continue

        if _BULLET_START_RE.match(line):
            flush_buffer()
            buffer.append(line)
            continue

        # If previous line ended a sentence and this line starts uppercase/digit,
        # treat as paragraph break when buffer is already substantial.
        if (
            buffer
            and buffer[-1].endswith((".", "!", "?", ":"))
            and len(" ".join(buffer)) > 240
            and line[0].isupper()
        ):
            flush_buffer()

        buffer.append(line)

    flush_buffer()
    return units


def _split_oversized_unit(unit: _AtomicUnit, max_tokens: int) -> List[_AtomicUnit]:
    """Split a paragraph that exceeds max_tokens by sentence, then by word window."""
    if estimate_tokens(unit.text) <= max_tokens:
        return [unit]

    sentences = [s.strip() for s in _SENTENCE_SPLIT_RE.split(unit.text) if s.strip()]
    if len(sentences) <= 1:
        # Fallback: word-level split
        words = unit.text.split()
        max_words = max(20, int(max_tokens / 1.35))
        parts: List[_AtomicUnit] = []
        for i in range(0, len(words), max_words):
            piece = " ".join(words[i : i + max_words]).strip()
            if piece:
                parts.append(
                    _AtomicUnit(
                        text=piece,
                        pdf_page=unit.pdf_page,
                        printed_page=unit.printed_page,
                        is_heading=False,
                    )
                )
        return parts

    result: List[_AtomicUnit] = []
    cur: List[str] = []
    for sent in sentences:
        if estimate_tokens(sent) > max_tokens:
            if cur:
                result.append(
                    _AtomicUnit(" ".join(cur), unit.pdf_page, unit.printed_page, False)
                )
                cur = []
            # Recursively word-split single huge sentence
            words = sent.split()
            max_words = max(20, int(max_tokens / 1.35))
            for i in range(0, len(words), max_words):
                piece = " ".join(words[i : i + max_words]).strip()
                if piece:
                    result.append(_AtomicUnit(piece, unit.pdf_page, unit.printed_page, False))
            continue

        candidate = " ".join(cur + [sent]) if cur else sent
        if estimate_tokens(candidate) <= max_tokens:
            cur.append(sent)
        else:
            if cur:
                result.append(
                    _AtomicUnit(" ".join(cur), unit.pdf_page, unit.printed_page, False)
                )
            cur = [sent]

    if cur:
        result.append(_AtomicUnit(" ".join(cur), unit.pdf_page, unit.printed_page, False))
    return result


def _take_overlap_tail(units: List[_AtomicUnit], overlap_tokens: int) -> List[_AtomicUnit]:
    """Keep trailing units from the previous chunk up to overlap_tokens."""
    if overlap_tokens <= 0 or not units:
        return []
    kept: List[_AtomicUnit] = []
    total = 0
    for u in reversed(units):
        t = estimate_tokens(u.text)
        if kept and total + t > overlap_tokens:
            break
        kept.append(u)
        total += t
        if total >= overlap_tokens:
            break
    kept.reverse()
    return kept


def _finalize_chunk(
    units: List[_AtomicUnit],
    *,
    chunk_index: int,
    document_id: str,
    document_title: str,
    chapter: Optional[str],
) -> Chunk:
    pdf_pages = sorted({u.pdf_page for u in units})
    printed_pages = sorted({u.printed_page for u in units if u.printed_page is not None})
    text = "\n".join(u.text for u in units).strip()
    return Chunk(
        chunk_id=f"chunk_{chunk_index:04d}",
        document_id=document_id,
        document_title=document_title,
        chapter=chapter,
        pdf_page=pdf_pages[0],
        pdf_pages=pdf_pages,
        printed_page=printed_pages[0] if printed_pages else None,
        printed_pages=printed_pages,
        text=text,
    )


def chunk_pages(
    pages: List[ProcessedPage],
    *,
    document_id: str,
    document_title: str,
    chunk_size: int = 400,
    chunk_overlap: int = 80,
) -> List[Chunk]:
    """Hierarchically chunk processed pages (chapter -> heading -> paragraph -> sentence)."""
    if chunk_overlap >= chunk_size:
        chunk_overlap = max(0, chunk_size // 4)

    # Group contiguous non-skipped pages by chapter so chunks never cross chapter boundaries
    chapter_groups: List[Tuple[Optional[str], List[ProcessedPage]]] = []
    for page in pages:
        if page.skipped or not page.text.strip():
            continue
        if chapter_groups and chapter_groups[-1][0] == page.chapter:
            chapter_groups[-1][1].append(page)
        else:
            chapter_groups.append((page.chapter, [page]))

    chunks: List[Chunk] = []
    chunk_counter = 1

    for chapter, ch_pages in chapter_groups:
        raw_units: List[_AtomicUnit] = []
        for p in ch_pages:
            raw_units.extend(_extract_paragraphs_from_page(p))

        # Split any oversized paragraphs into sentence/word units
        atomic_units: List[_AtomicUnit] = []
        for u in raw_units:
            atomic_units.extend(_split_oversized_unit(u, chunk_size))

        if not atomic_units:
            continue

        current_units: List[_AtomicUnit] = []
        current_tokens = 0
        active_heading: Optional[_AtomicUnit] = None

        for unit in atomic_units:
            unit_tokens = estimate_tokens(unit.text)

            # Start a fresh chunk at a new heading if current chunk is already >= 60% full
            if (
                unit.is_heading
                and current_units
                and current_tokens >= int(chunk_size * 0.6)
            ):
                chunks.append(
                    _finalize_chunk(
                        current_units,
                        chunk_index=chunk_counter,
                        document_id=document_id,
                        document_title=document_title,
                        chapter=chapter,
                    )
                )
                chunk_counter += 1
                current_units = []
                current_tokens = 0

            if unit.is_heading:
                active_heading = unit

            if current_units and current_tokens + unit_tokens > chunk_size:
                chunks.append(
                    _finalize_chunk(
                        current_units,
                        chunk_index=chunk_counter,
                        document_id=document_id,
                        document_title=document_title,
                        chapter=chapter,
                    )
                )
                chunk_counter += 1

                # Carry overlap tail from previous chunk (excluding duplicate heading)
                overlap_units = _take_overlap_tail(current_units, chunk_overlap)
                # Ensure we make forward progress even if overlap + unit > chunk_size
                while (
                    overlap_units
                    and sum(estimate_tokens(x.text) for x in overlap_units) + unit_tokens
                    > chunk_size
                ):
                    overlap_units.pop(0)

                current_units = overlap_units
                current_tokens = sum(estimate_tokens(x.text) for x in current_units)

                # Preserve heading context if chunk starts mid-section without a heading
                if (
                    active_heading is not None
                    and not unit.is_heading
                    and (not current_units or not current_units[0].is_heading)
                    and current_tokens + estimate_tokens(active_heading.text) + unit_tokens
                    <= chunk_size
                ):
                    current_units.insert(0, active_heading)
                    current_tokens += estimate_tokens(active_heading.text)

            current_units.append(unit)
            current_tokens += unit_tokens

        if current_units:
            chunks.append(
                _finalize_chunk(
                    current_units,
                    chunk_index=chunk_counter,
                    document_id=document_id,
                    document_title=document_title,
                    chapter=chapter,
                )
            )
            chunk_counter += 1

    return chunks
