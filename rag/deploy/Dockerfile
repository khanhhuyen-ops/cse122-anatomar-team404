# syntax=docker/dockerfile:1
FROM python:3.12-slim-bookworm

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 \
    HOME=/home/anatomar HF_HOME=/home/anatomar/.cache/huggingface \
    OMP_NUM_THREADS=2 MKL_NUM_THREADS=2 TOKENIZERS_PARALLELISM=false \
    EMBEDDING_MODEL=intfloat/multilingual-e5-base \
    EMBEDDING_MODEL_PATH=/opt/models/multilingual-e5-base \
    RAG_SUPABASE_AUTH_REQUIRED=true ALLOWED_ORIGINS=https://vtkh.cloud

RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 1000 --create-home anatomar \
    && mkdir -p /opt/models /app \
    && chown 1000:1000 /opt/models /app

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu "torch==2.11.0+cpu" \
    && pip install --no-cache-dir -r requirements.txt \
    && pip check

USER 1000
# Cache only the public encoder, at the revision used to validate the deployment.
RUN python - <<'PY'
import os
from huggingface_hub import snapshot_download

snapshot_download(
    repo_id=os.environ["EMBEDDING_MODEL"],
    revision="d128750597153bb5987e10b1c3493a34e5a4502a",
    local_dir=os.environ["EMBEDDING_MODEL_PATH"],
    allow_patterns=[
        "1_Pooling/config.json", "config.json", "model.safetensors", "modules.json",
        "sentence_bert_config.json", "sentencepiece.bpe.model",
        "special_tokens_map.json", "tokenizer.json", "tokenizer_config.json",
    ],
    token=False,
)
PY

COPY --chown=1000:1000 rag/app ./rag/app
EXPOSE 7860
CMD ["sh", "-c", "exec uvicorn rag.app.main:app --host 0.0.0.0 --port ${PORT:-7860} --workers 1"]
