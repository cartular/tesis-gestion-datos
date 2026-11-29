#!/bin/sh
# Arranque del contenedor en producción (Fly.io): aplica las migraciones
# pendientes contra la base persistida en el volumen montado y recién
# después levanta el servidor. UPLOADS_DIR y DATABASE_URL (ver fly.toml)
# apuntan dentro de ese volumen para que los datos sobrevivan a cada deploy.
set -e

mkdir -p "${UPLOADS_DIR:-/data/uploads}"

alembic upgrade head

exec uvicorn app.api.main:app --host 0.0.0.0 --port "${PORT:-8080}"
