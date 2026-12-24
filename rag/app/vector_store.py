"""FAISS IndexFlatIP vector store with JSON metadata and manifest fingerprinting."""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import faiss
import numpy as np

logger = logging.getLogger(__name__)

INDEX_FILENAME = "faiss.index"
METADATA_FILENAME = "metadata.json"
MANIFEST_FILENAME = "manifest.json"


class VectorStore:
    """FAISS IndexFlatIP over L2-normalized vectors with JSON-only metadata."""

    def __init__(self, index_dir: Path) -> None:
        self.index_dir = Path(index_dir)
        self.index: Optional[faiss.Index] = None
        self.metadata: List[Dict[str, Any]] = []
        self.manifest: Dict[str, Any] = {}

    @property
    def index_path(self) -> Path:
        return self.index_dir / INDEX_FILENAME

    @property
    def metadata_path(self) -> Path:
        return self.index_dir / METADATA_FILENAME

    @property
    def manifest_path(self) -> Path:
        return self.index_dir / MANIFEST_FILENAME

    @property
    def is_loaded(self) -> bool:
        return self.index is not None and len(self.metadata) == self.index.ntotal

    @property
    def size(self) -> int:
        return int(self.index.ntotal) if self.index is not None else 0

    def exists_on_disk(self) -> bool:
        return (
            self.index_path.exists()
            and self.metadata_path.exists()
            and self.manifest_path.exists()
        )

    def read_manifest(self) -> Optional[Dict[str, Any]]:
        if not self.manifest_path.exists():
            return None
        try:
            return json.loads(self.manifest_path.read_text(encoding="utf-8"))
        except Exception as exc:
            logger.warning("Failed to read manifest %s: %s", self.manifest_path, exc)
            return None

    def is_up_to_date(self, pdf_sha256: str, config_fingerprint: str) -> bool:
        """Check whether an existing on-disk index matches the PDF hash and config."""
        if not self.exists_on_disk():
            return False
        manifest = self.read_manifest()
        if not manifest:
            return False
        return (
            manifest.get("pdf_sha256") == pdf_sha256
            and manifest.get("config_fingerprint") == config_fingerprint
            and int(manifest.get("chunk_count", 0)) > 0
        )

    def build(
        self,
        embeddings: np.ndarray,
        chunks: List[Dict[str, Any]],
        *,
        manifest_info: Dict[str, Any],
    ) -> None:
        """Build an in-memory FAISS IndexFlatIP from normalized float32 vectors."""
        vectors = np.ascontiguousarray(embeddings, dtype=np.float32)
        if vectors.ndim != 2 or vectors.shape[0] != len(chunks):
            raise ValueError(
                f"Embeddings shape {vectors.shape} does not match chunk count {len(chunks)}"
            )
        if vectors.shape[0] == 0:
            raise ValueError("Cannot build vector store with zero chunks")

        # Ensure L2 normalization for cosine similarity via inner product
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        norms = np.where(norms > 1e-12, norms, 1.0)
        vectors = np.ascontiguousarray(vectors / norms, dtype=np.float32)

        dim = int(vectors.shape[1])
        index = faiss.IndexFlatIP(dim)
        index.add(vectors)

        self.index = index
        self.metadata = chunks
        self.manifest = {
            **manifest_info,
            "dimension": dim,
            "chunk_count": len(chunks),
            "index_type": "IndexFlatIP",
            "created_at": datetime.now(timezone.utc).isoformat(),
        }

    def save(self) -> None:
        """Persist FAISS index, UTF-8 JSON metadata, and manifest (no pickle)."""
        if not self.is_loaded or self.index is None:
            raise RuntimeError("Vector store is not built/loaded; nothing to save")

        self.index_dir.mkdir(parents=True, exist_ok=True)
        faiss.write_index(self.index, str(self.index_path))
        self.metadata_path.write_text(
            json.dumps(self.metadata, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        self.manifest_path.write_text(
            json.dumps(self.manifest, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        logger.info("Saved FAISS index (%d chunks) to %s", self.size, self.index_dir)

    def load(self) -> None:
        """Load FAISS index, metadata JSON, and manifest JSON from disk."""
        if not self.exists_on_disk():
            raise FileNotFoundError(
                f"Vector store artifacts missing in {self.index_dir}. Run rag/scripts/ingest.py first."
            )

        index = faiss.read_index(str(self.index_path))
        metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
        manifest = json.loads(self.manifest_path.read_text(encoding="utf-8"))

        if not isinstance(metadata, list) or len(metadata) != index.ntotal:
            raise ValueError(
                f"Metadata count ({len(metadata) if isinstance(metadata, list) else 'invalid'}) "
                f"does not match FAISS index ntotal ({index.ntotal})"
            )

        self.index = index
        self.metadata = metadata
        self.manifest = manifest
        logger.info("Loaded FAISS index (%d chunks) from %s", self.size, self.index_dir)

    def search(
        self, query_vector: np.ndarray, top_k: int = 5
    ) -> List[Tuple[Dict[str, Any], float]]:
        """Search top_k nearest chunks by cosine similarity (inner product)."""
        if not self.is_loaded or self.index is None:
            raise RuntimeError("Vector store is not loaded")
        if self.size == 0 or top_k <= 0:
            return []

        q = np.asarray(query_vector, dtype=np.float32).reshape(1, -1)
        norm = float(np.linalg.norm(q))
        if norm > 1e-12:
            q = q / norm
        q = np.ascontiguousarray(q, dtype=np.float32)

        k = min(top_k, self.size)
        scores, indices = self.index.search(q, k)

        results: List[Tuple[Dict[str, Any], float]] = []
        for idx, score in zip(indices[0], scores[0]):
            if idx < 0 or idx >= len(self.metadata):
                continue
            results.append((self.metadata[int(idx)], float(score)))
        return results
