"""Lightweight pure-Python BM25 sparse index with Vietnamese diacritic-insensitive matching."""

from __future__ import annotations

import math
import re
from collections import Counter
from typing import Any, Dict, List, Sequence, Tuple

from .query_processor import strip_diacritics

_TOKEN_RE = re.compile(r"[a-z0-9àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]+", re.IGNORECASE)

_STOPWORDS = frozenset(
    {
        "la", "va", "cua", "cac", "nhung", "trong", "ngoai", "co", "duoc", "cho",
        "mot", "tu", "den", "voi", "khi", "ma", "tai", "theo", "nhu", "hay", "hoac",
        "khong", "phai", "de", "boi", "bi", "ve", "sau", "truoc", "tren", "duoi",
        "gi", "nao", "dau", "may", "bao", "nhieu", "trinh", "bay", "neu", "biet",
    }
)


def tokenize_vietnamese(text: str) -> List[str]:
    """Tokenize into accented + ASCII-folded unigrams and folded bigrams.

    Indexing both forms makes exact Vietnamese terms score highest while still
    matching unaccented queries and minor OCR/diacritic noise (e.g., 'câu tạo' vs 'cấu tạo').
    """
    if not text:
        return []
    folded_raw = strip_diacritics(text)
    ascii_tokens = [t for t in re.findall(r"[a-z0-9]+", folded_raw) if len(t) >= 2 and t not in _STOPWORDS]
    bigrams = [f"{ascii_tokens[i]}_{ascii_tokens[i + 1]}" for i in range(len(ascii_tokens) - 1)]
    return ascii_tokens + bigrams


class BM25Index:
    """In-memory Okapi BM25 index built from chunk metadata (no extra dependencies)."""

    def __init__(self, k1: float = 1.5, b: float = 0.75) -> None:
        self.k1 = k1
        self.b = b
        self._doc_count: int = 0
        self._avgdl: float = 0.0
        self._doc_lengths: List[int] = []
        self._idf: Dict[str, float] = {}
        self._postings: Dict[str, List[Tuple[int, int]]] = {}
        self._chunks: List[Dict[str, Any]] = []

    @property
    def size(self) -> int:
        return self._doc_count

    def build(self, chunks: Sequence[Dict[str, Any]]) -> None:
        self._chunks = list(chunks)
        self._doc_count = len(self._chunks)
        self._doc_lengths = []
        self._postings = {}
        self._idf = {}

        if self._doc_count == 0:
            self._avgdl = 0.0
            return

        df: Counter[str] = Counter()
        total_len = 0

        for idx, chunk in enumerate(self._chunks):
            # Weight chapter & section titles gently by repeating them once
            chapter = str(chunk.get("chapter") or "")
            body = str(chunk.get("text") or "")
            combined = f"{chapter} {body}"
            tokens = tokenize_vietnamese(combined)
            doc_len = len(tokens)
            self._doc_lengths.append(doc_len)
            total_len += doc_len

            tf = Counter(tokens)
            for term, freq in tf.items():
                self._postings.setdefault(term, []).append((idx, freq))
                df[term] += 1

        self._avgdl = total_len / max(self._doc_count, 1)
        for term, doc_freq in df.items():
            # Standard Okapi BM25+ smoothed IDF
            self._idf[term] = math.log(1.0 + (self._doc_count - doc_freq + 0.5) / (doc_freq + 0.5))

    def search(self, query: str, *, top_k: int = 15) -> List[Tuple[int, float]]:
        """Return [(chunk_idx, bm25_score), ...] sorted descending."""
        if self._doc_count == 0 or top_k <= 0:
            return []

        q_tokens = tokenize_vietnamese(query)
        if not q_tokens:
            return []

        scores: Dict[int, float] = {}
        q_counts = Counter(q_tokens)

        for term, q_weight in q_counts.items():
            postings = self._postings.get(term)
            if not postings:
                continue
            idf = self._idf[term]
            # Slightly boost compound bigrams ("tam_nhi", "dai_nao", "chuc_nang")
            boost = 1.35 if "_" in term else 1.0
            term_factor = idf * boost * min(q_weight, 2)
            for doc_idx, tf in postings:
                dl = self._doc_lengths[doc_idx]
                denom = tf + self.k1 * (1.0 - self.b + self.b * (dl / max(self._avgdl, 1.0)))
                scores[doc_idx] = scores.get(doc_idx, 0.0) + term_factor * ((tf * (self.k1 + 1.0)) / denom)

        ranked = sorted(scores.items(), key=lambda pair: pair[1], reverse=True)
        return ranked[:top_k]
