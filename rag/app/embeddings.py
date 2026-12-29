"""Singleton embedding loader with E5 prefixing, L2 normalization, and GPU/CPU auto."""

from __future__ import annotations

import logging
import threading
from pathlib import Path
from typing import Dict, List, Optional

import numpy as np

logger = logging.getLogger(__name__)


def _l2_normalize(vectors: np.ndarray) -> np.ndarray:
    arr = np.asarray(vectors, dtype=np.float32)
    if arr.ndim == 1:
        norm = float(np.linalg.norm(arr))
        return arr / norm if norm > 1e-12 else arr
    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    norms = np.where(norms > 1e-12, norms, 1.0)
    return arr / norms


class EmbeddingModel:
    """Wrapper around SentenceTransformer with E5 passage/query prefixes."""

    def __init__(
        self,
        model_name: str = "intfloat/multilingual-e5-base",
        *,
        batch_size: int = 32,
        device: Optional[str] = None,
        model_path: str = "",
    ) -> None:
        self.model_name = model_name
        self.batch_size = batch_size
        self._is_e5 = "e5" in model_name.lower()
        self.device = device or self._detect_device()

        from sentence_transformers import SentenceTransformer

        logger.info("Loading embedding model %s on %s", self.model_name, self.device)
        if model_path and not Path(model_path).is_dir():
            raise FileNotFoundError("The local embedding model directory is missing")
        self._model = SentenceTransformer(
            model_path or self.model_name, device=self.device, local_files_only=bool(model_path)
        )
        dim_fn = getattr(
            self._model,
            "get_embedding_dimension",
            self._model.get_sentence_embedding_dimension,
        )
        self.dimension = int(dim_fn())

    @staticmethod
    def _detect_device() -> str:
        try:
            import torch

            if torch.cuda.is_available():
                return "cuda"
        except Exception:
            pass
        return "cpu"

    def _format_passages(self, texts: List[str]) -> List[str]:
        if not self._is_e5:
            return texts
        return [t if t.startswith("passage:") else f"passage: {t}" for t in texts]

    def _format_query(self, text: str) -> str:
        if not self._is_e5:
            return text
        return text if text.startswith("query:") else f"query: {text}"

    def embed_passages(self, texts: List[str], *, show_progress_bar: bool = False) -> np.ndarray:
        if not texts:
            return np.zeros((0, self.dimension), dtype=np.float32)
        formatted = self._format_passages(texts)
        vectors = self._model.encode(
            formatted,
            batch_size=self.batch_size,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=show_progress_bar,
        )
        return _l2_normalize(vectors)

    def embed_query(self, text: str) -> np.ndarray:
        formatted = self._format_query(text)
        vector = self._model.encode(
            [formatted],
            batch_size=1,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        return _l2_normalize(vector[0])


_LOCK = threading.Lock()
_INSTANCES: Dict[tuple[str, Optional[str], str], EmbeddingModel] = {}


def get_embedding_model(
    model_name: str = "intfloat/multilingual-e5-base",
    *,
    batch_size: int = 32,
    device: Optional[str] = None,
    model_path: str = "",
) -> EmbeddingModel:
    """Return a thread-safe singleton EmbeddingModel for the given model name."""
    key = (model_name, device, model_path)
    with _LOCK:
        if key not in _INSTANCES:
            _INSTANCES[key] = EmbeddingModel(
                model_name=model_name,
                batch_size=batch_size,
                device=device,
                model_path=model_path,
            )
        return _INSTANCES[key]
