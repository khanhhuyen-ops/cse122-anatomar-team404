"""Download and verify a private snapshot before loading its FAISS index."""

from __future__ import annotations

import hashlib
import json
import re
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

from .config import Settings
from .vector_store import INDEX_FILENAME, MANIFEST_FILENAME, METADATA_FILENAME, VectorStore

_HF_ENDPOINT = "https://huggingface.co"
_COMMIT_SHA = re.compile(r"[a-f0-9]{40}")
_SHA256 = re.compile(r"[a-f0-9]{64}")


def _verify_file(path: Path, expected: str) -> None:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        for block in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(block)
    if digest.hexdigest() != expected:
        raise ValueError("RAG artifact checksum mismatch")


def load_hf_artifacts(settings: Settings) -> VectorStore:
    """Load approved artifacts from a private Hub repo at a pinned commit."""
    revision = settings.hf_artifact_revision
    manifest_digest = settings.hf_artifact_manifest_sha256
    token = settings.hf_artifact_token.get_secret_value()
    if (
        not settings.hf_artifact_repo
        or not _COMMIT_SHA.fullmatch(revision)
        or not _SHA256.fullmatch(manifest_digest)
        or not token
    ):
        raise ValueError("Incomplete private artifact configuration")

    from huggingface_hub import HfApi, hf_hub_download

    location = {
        "repo_id": settings.hf_artifact_repo,
        "repo_type": settings.hf_artifact_repo_type,
        "revision": revision,
        "token": token,
    }
    repo = HfApi(endpoint=_HF_ENDPOINT).repo_info(**location, timeout=settings.request_timeout)
    if not repo.private or repo.sha != revision:
        raise ValueError("RAG artifact repo must be private and match the pinned commit")

    with TemporaryDirectory(prefix="anatomar-rag-") as directory:
        staged = Path(directory)
        manifest_path = staged / MANIFEST_FILENAME
        manifest_source = hf_hub_download(
            endpoint=_HF_ENDPOINT, filename=f"index/{MANIFEST_FILENAME}", **location
        )
        shutil.copyfile(manifest_source, manifest_path)
        _verify_file(manifest_path, manifest_digest)
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if not isinstance(manifest, dict) or manifest.get("embedding_model") != settings.embedding_model:
            raise ValueError("RAG artifact embedding model does not match runtime")

        digests = manifest.get("artifact_sha256")
        if not isinstance(digests, dict) or set(digests) != {INDEX_FILENAME, METADATA_FILENAME}:
            raise ValueError("RAG artifact manifest is missing file checksums")
        if not all(isinstance(value, str) and _SHA256.fullmatch(value) for value in digests.values()):
            raise ValueError("Invalid RAG artifact checksum")

        for name, expected in digests.items():
            source = hf_hub_download(endpoint=_HF_ENDPOINT, filename=f"index/{name}", **location)
            target = staged / name
            shutil.copyfile(source, target)
            _verify_file(target, expected)

        store = VectorStore(staged)
        store.load()
        if (
            not store.size
            or store.size != manifest.get("chunk_count")
            or store.index.d != manifest.get("dimension")
        ):
            raise ValueError("RAG artifact index shape does not match manifest")
    return store
