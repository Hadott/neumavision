FROM python:3.12-slim-bookworm

WORKDIR /app/inference

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY inference/requirements.txt .
RUN pip install torch==2.8.0 torchvision==0.23.0 --index-url https://download.pytorch.org/whl/cu126 \
    && pip install -r requirements.txt

COPY inference/api.py inference/detection.py inference/pipeline.py inference/postprocessing.py inference/segmentation.py ./
COPY backend/app/services/ancho_pista.py /app/backend/app/services/ancho_pista.py

EXPOSE 8001

CMD ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
