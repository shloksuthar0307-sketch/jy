# Multi-stage production Dockerfile for Jyoti Engineering Backend
# Stage 1: Build dependencies
FROM python:3.12.9-slim-bookworm AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.lock /app/
RUN pip install --no-cache-dir --user --require-hashes -r requirements.lock

# Stage 2: Final minimal production image
FROM python:3.12.9-slim-bookworm AS runner

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000 \
    PATH=/home/appuser/.local/bin:$PATH

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Run as non-root user
RUN groupadd -g 10001 appuser && \
    useradd -u 10001 -g appuser -m -d /home/appuser -s /bin/bash appuser

WORKDIR /app

# Copy python dependencies from builder
COPY --from=builder --chown=appuser:appuser /root/.local /home/appuser/.local

# Copy backend application code
COPY --chown=appuser:appuser backend/ /app/

# Ensure directories for static and media exist with proper permissions
RUN mkdir -p /app/staticfiles /app/media /app/media/quotation_attachments && \
    chown -R appuser:appuser /app/staticfiles /app/media

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -fsS -H "Host: ${API_DOMAIN:-api.jyotiengineering.com}" http://localhost:8000/api/v1/health/ || exit 1

CMD ["sh", "-c", "python manage.py collectstatic --noinput && exec gunicorn jyoti_backend.wsgi:application --bind 0.0.0.0:8000 --workers 3 --threads 2 --timeout 30 --access-logfile - --error-logfile -"]
