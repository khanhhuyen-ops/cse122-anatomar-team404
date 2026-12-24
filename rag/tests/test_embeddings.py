"""Unit tests for rag.app.embeddings."""

from __future__ import annotations

import numpy as np

from rag.app.embeddings import EmbeddingModel, _l2_normalize


def test_l2_normalize_1d_and_2d() -> None:
    v1 = _l2_normalize(np.array([3.0, 4.0], dtype=np.float32))
    assert np.isclose(np.linalg.norm(v1), 1.0, atol=1e-6)
    assert np.allclose(v1, [0.6, 0.8], atol=1e-6)

    v2 = _l2_normalize(np.array([[3.0, 4.0], [0.0, 0.0]], dtype=np.float32))
    assert np.isclose(np.linalg.norm(v2[0]), 1.0, atol=1e-6)
    assert np.allclose(v2[1], [0.0, 0.0], atol=1e-6)


def test_e5_prefix_formatting_avoids_double_prefix() -> None:
    # Instantiate without loading real weights by bypassing __init__
    model = EmbeddingModel.__new__(EmbeddingModel)
    model._is_e5 = True

    passages = model._format_passages(["Tim nằm trong lồng ngực", "passage: Phổi trao đổi khí"])
    assert passages == ["passage: Tim nằm trong lồng ngực", "passage: Phổi trao đổi khí"]

    assert model._format_query("Tim có mấy buồng?") == "query: Tim có mấy buồng?"
    assert model._format_query("query: Tim có mấy buồng?") == "query: Tim có mấy buồng?"


def test_non_e5_model_does_not_add_prefixes() -> None:
    model = EmbeddingModel.__new__(EmbeddingModel)
    model._is_e5 = False

    assert model._format_passages(["Tim"]) == ["Tim"]
    assert model._format_query("Tim?") == "Tim?"
