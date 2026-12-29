---
title: AnatomAR RAG
sdk: docker
app_port: 7860
base_path: /api/rag/health
models:
  - intfloat/multilingual-e5-base
---

# AnatomAR RAG

Backend FastAPI của trợ lý giải phẫu. Quản trị viên cấu hình bộ chỉ mục riêng tư, Gemini và Supabase Auth qua biến môi trường của máy chủ. Kiểm tra `/api/rag/health` và `/api/rag/ready` sau khi khởi chạy.

Model nhúng [multilingual-e5-base](https://huggingface.co/intfloat/multilingual-e5-base) dùng giấy phép MIT.
