"""Package the RAG backend and publish versioned, approved indexes to R2."""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory

import faiss
from botocore.exceptions import BotoCoreError, ClientError

from rag.app.artifacts import create_r2_client, r2_artifact_prefix
from rag.app.config import RAG_DIR, Settings, get_settings
from rag.app.document_loader import compute_file_sha256
from rag.app.vector_store import INDEX_FILENAME, MANIFEST_FILENAME, METADATA_FILENAME, VectorStore

INDEX_FILES = (INDEX_FILENAME, METADATA_FILENAME)


def bundle_backend(destination: Path) -> None:
    """Copy the Docker configuration and executable Python source only."""
    app = destination / "rag" / "app"
    destination.mkdir(parents=True)
    app.mkdir(parents=True)
    for name in ("Dockerfile", "README.md", "requirements.txt"):
        shutil.copyfile(RAG_DIR / "deploy" / name, destination / name)
    for source in sorted((RAG_DIR / "app").glob("*.py")):
        shutil.copyfile(source, app / source.name)


def prepare_index(source: Path, staged: Path, embedding_model: str) -> str:
    """Validate a locally built index and pin its manifest and companion files."""
    for name in (*INDEX_FILES, MANIFEST_FILENAME):
        shutil.copyfile(source / name, staged / name)
    store = VectorStore(staged)
    manifest = store.read_manifest()
    if not isinstance(manifest, dict) or manifest.get("embedding_model") != embedding_model:
        raise ValueError("The index embedding model must match the deployment model")
    if (
        not manifest.get("document_id")
        or manifest["document_id"] == "anatomy-textbook"
        or manifest.get("pdf_filename") == "Giai Phau Nguoi-DH Y HN - virad.org.pdf"
    ):
        raise ValueError("Use an identified and approved document. The default textbook stays local.")
    store.load()
    if not store.size or store.size != manifest.get("chunk_count") or store.index.d != manifest.get("dimension"):
        raise ValueError("The index must be nonempty and match the manifest")
    if any(chunk.get("document_id") == "anatomy-textbook" for chunk in store.metadata):
        raise ValueError("The default textbook stays local")
    if store.index.metric_type != faiss.METRIC_INNER_PRODUCT:
        raise ValueError("The deployment requires the project's inner-product FAISS index")

    manifest["artifact_sha256"] = {name: compute_file_sha256(staged / name) for name in INDEX_FILES}
    manifest_path = staged / MANIFEST_FILENAME
    manifest_path.write_bytes((json.dumps(manifest, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8"))
    return compute_file_sha256(manifest_path)


def _put_without_overwrite(client, bucket: str, key: str, path: Path) -> None:
    try:
        with path.open("rb") as source:
            client.put_object(Bucket=bucket, Key=key, Body=source, IfNoneMatch="*")
    except ClientError as error:
        if error.response.get("ResponseMetadata", {}).get("HTTPStatusCode") != 412:
            raise
        response = client.get_object(Bucket=bucket, Key=key)
        digest = hashlib.sha256()
        with closing(response["Body"]) as body:
            for block in iter(lambda: body.read(65536), b""):
                digest.update(block)
        if digest.hexdigest() != compute_file_sha256(path):
            raise ValueError("The R2 release key already exists with different content") from None


def publish_r2_index(staged: Path, manifest_digest: str, settings: Settings) -> None:
    """Make the manifest available after both data files have been written."""
    prefix = r2_artifact_prefix(manifest_digest)
    with closing(create_r2_client(settings)) as client:
        for name in (*INDEX_FILES, MANIFEST_FILENAME):
            _put_without_overwrite(client, settings.r2_bucket, prefix + name, staged / name)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    bundle = commands.add_parser("bundle", help="Assemble a code-only Docker context")
    bundle.add_argument("destination", type=Path)
    r2 = commands.add_parser("r2", help="Prepare and optionally publish one approved index")
    r2.add_argument("index_dir", type=Path)
    r2.add_argument("--publish", action="store_true", help="Write to the configured private R2 bucket")
    args = parser.parse_args()
    try:
        if args.command == "bundle":
            bundle_backend(args.destination)
            print(args.destination.resolve())
            return
        settings = get_settings()
        with TemporaryDirectory(prefix="anatomar-index-") as directory:
            staged = Path(directory)
            digest = prepare_index(args.index_dir, staged, settings.embedding_model)
            if args.publish:
                publish_r2_index(staged, digest, settings)
                print(f"Published R2 prefix {r2_artifact_prefix(digest)}")
            else:
                print("Dry run passed")
            print(f"RAG_R2_ARTIFACT_MANIFEST_SHA256={digest}")
    except (BotoCoreError, ClientError) as error:
        parser.exit(1, f"R2 request failed ({type(error).__name__}).\n")
    except (RuntimeError, OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
