"""Download and verify a private snapshot before loading its FAISS index."""

from __future__ import annotations

import json
import re
import shutil
from collections.abc import Callable
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

from .config import Settings
from .document_loader import compute_file_sha256
from .vector_store import INDEX_FILENAME, MANIFEST_FILENAME, METADATA_FILENAME, VectorStore

_HF_ENDPOINT = "https://huggingface.co"
_COMMIT_SHA = re.compile(r"[a-f0-9]{40}")
_SHA256 = re.compile(r"[a-f0-9]{64}")
_R2_ACCOUNT_ID = re.compile(r"[a-f0-9]{32}")


def _verify_file(path: Path, expected: str) -> None:
    if compute_file_sha256(path) != expected:
        raise ValueError("RAG artifact checksum mismatch")


def _load_verified_snapshot(
    copy_artifact: Callable[[str, Path], None], manifest_digest: str, embedding_model: str
) -> VectorStore:
    with TemporaryDirectory(prefix="anatomar-rag-") as directory:
        staged = Path(directory)
        manifest_path = staged / MANIFEST_FILENAME
        copy_artifact(MANIFEST_FILENAME, manifest_path)
        _verify_file(manifest_path, manifest_digest)
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        if not isinstance(manifest, dict) or manifest.get("embedding_model") != embedding_model:
            raise ValueError("RAG artifact embedding model does not match runtime")

        digests = manifest.get("artifact_sha256")
        if not isinstance(digests, dict) or set(digests) != {INDEX_FILENAME, METADATA_FILENAME}:
            raise ValueError("RAG artifact manifest is missing file checksums")
        if not all(isinstance(value, str) and _SHA256.fullmatch(value) for value in digests.values()):
            raise ValueError("Invalid RAG artifact checksum")

        for name, expected in digests.items():
            target = staged / name
            copy_artifact(name, target)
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

    def copy_artifact(name: str, target: Path) -> None:
        source = hf_hub_download(endpoint=_HF_ENDPOINT, filename=f"index/{name}", **location)
        shutil.copyfile(source, target)

    return _load_verified_snapshot(copy_artifact, manifest_digest, settings.embedding_model)


def r2_artifact_prefix(manifest_digest: str) -> str:
    if not _SHA256.fullmatch(manifest_digest):
        raise ValueError("Invalid R2 manifest SHA-256")
    return f"rag/index/{manifest_digest}/"


def create_r2_client(settings: Settings):
    from botocore.config import Config
    from botocore.session import get_session

    access_key = settings.r2_access_key_id.get_secret_value()
    secret_key = settings.r2_secret_access_key.get_secret_value()
    if not (_R2_ACCOUNT_ID.fullmatch(settings.r2_account_id) and settings.r2_bucket and access_key and secret_key):
        raise ValueError("Incomplete R2 artifact configuration")
    return get_session().create_client(
        "s3",
        region_name="auto",
        endpoint_url=f"https://{settings.r2_account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
            connect_timeout=min(10, settings.request_timeout),
            read_timeout=settings.request_timeout,
            retries={"mode": "standard", "total_max_attempts": 3},
            request_checksum_calculation="when_required",
            response_checksum_validation="when_required",
        ),
    )


def load_r2_artifacts(settings: Settings) -> VectorStore:
    digest = settings.r2_manifest_sha256
    prefix = r2_artifact_prefix(digest)
    with closing(create_r2_client(settings)) as client:
        def copy_artifact(name: str, target: Path) -> None:
            response = client.get_object(Bucket=settings.r2_bucket, Key=prefix + name)
            with closing(response["Body"]) as body, target.open("wb") as output:
                shutil.copyfileobj(body, output)

        return _load_verified_snapshot(copy_artifact, digest, settings.embedding_model)


def load_remote_artifacts(settings: Settings) -> VectorStore:
    if settings.use_hf_artifacts and settings.use_r2_artifacts:
        raise ValueError("Choose one RAG artifact store")
    if settings.use_r2_artifacts:
        return load_r2_artifacts(settings)
    return load_hf_artifacts(settings)
