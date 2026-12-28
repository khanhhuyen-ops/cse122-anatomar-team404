"""Shared pytest fixtures for AnatomAR RAG tests."""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Iterable, List

import fitz
import numpy as np
import pytest


@pytest.fixture()
def sample_pdf_path(tmp_path: Path) -> Path:
    """Create a small 14-page synthetic PDF fixture using PyMuPDF.

    Pages 1..10 simulate front matter; pages 11..14 contain Vietnamese anatomy text
    (matching the pdf_from=11 offset in document_loader.TEXTBOOK_SECTIONS).
    """
    pdf_file = tmp_path / "sample_anatomy.pdf"
    doc = fitz.open()
    for i in range(1, 15):
        page = doc.new_page()
        if i <= 10:
            page.insert_text((72, 72), f"Front matter page {i}")
        elif i == 11:
            page.insert_text(
                (72, 72),
                "NHAP MON GIAI PHAU HOC\n"
                "1. GIOI THIEU\n"
                "Giai phau hoc nguoi nghien cuu cau truc co the con nguoi.\n"
                "7",
            )
        elif i == 12:
            page.insert_text(
                (72, 72),
                "2. TIM VA HE TUAN HOAN\n"
                "Tim nam trong long nguc, giua hai phoi, tren co hoanh.\n"
                "Tim co 4 buong: hai tam nhi va hai tam that.\n"
                "8",
            )
        elif i == 13:
            page.insert_text(
                (72, 72),
                "3. PHOI VA HE HO HAP\n"
                "Phoi la co quan chinh cua he ho hap, thuc hien trao doi khi.\n"
                "Phoi phai co 3 thuy, phoi trai co 2 thuy.\n"
                "9",
            )
        else:
            page.insert_text(
                (72, 72),
                "4. THAN VA HE TIET NIEU\n"
                "Than nam sau phuc mac, hai ben cot song that lung.\n"
                "Moi than gom vung vo va vung tuy.\n"
                "10",
            )
    doc.save(str(pdf_file))
    doc.close()
    return pdf_file


class DeterministicFakeEmbedder:
    """Fast, offline, deterministic normalized embedding model for unit/integration tests.

    Produces unit-norm vectors where texts sharing lexical tokens have higher cosine similarity.
    """

    def __init__(self, dim: int = 64) -> None:
        self.dim = dim
        self.model_name = "fake-deterministic-embedder"

    def _encode_one(self, text: str) -> np.ndarray:
        vec = np.zeros(self.dim, dtype=np.float32)
        cleaned = text.lower().replace("passage:", "").replace("query:", "")
        tokens = [t for t in cleaned.split() if len(t) >= 2]
        if not tokens:
            vec[0] = 1.0
            return vec
        for tok in tokens:
            digest = hashlib.md5(tok.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "little") % self.dim
            sign = 1.0 if digest[4] % 2 == 0 else -1.0
            vec[idx] += sign
        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec /= norm
        else:
            vec[0] = 1.0
        return vec

    def embed_passages(self, texts: Iterable[str]) -> np.ndarray:
        rows = [self._encode_one(t) for t in texts]
        if not rows:
            return np.zeros((0, self.dim), dtype=np.float32)
        return np.vstack(rows).astype(np.float32)

    def embed_query(self, query: str) -> np.ndarray:
        return self._encode_one(query).astype(np.float32)

    # Support alternate method names if called generically
    def encode_passages(self, texts: Iterable[str]) -> np.ndarray:
        return self.embed_passages(texts)

    def encode_query(self, query: str) -> np.ndarray:
        return self.embed_query(query)


@pytest.fixture()
def fake_embedder() -> DeterministicFakeEmbedder:
    return DeterministicFakeEmbedder(dim=64)
