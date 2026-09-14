"""
Almacenamiento en disco de los archivos adjuntados a una organización
(incremento 2: documentos de respaldo reales).

Se guarda en el sistema de archivos local, no en la base de datos: la tabla
`documentos` (app/db/orm.py) solo indexa metadatos y el nombre en disco. La
ubicación es configurable por variable de entorno para poder aislarla en
tests, igual que DATABASE_URL (app/db/engine.py).
"""
from __future__ import annotations

import os
import re
import uuid
from pathlib import Path

UPLOADS_DIR = Path(os.environ.get("UPLOADS_DIR", "./uploads"))

_RE_EXTENSION = re.compile(r"\.[A-Za-z0-9]{1,10}$")


def _extension_de(nombre_original: str) -> str:
    m = _RE_EXTENSION.search(nombre_original or "")
    return m.group(0) if m else ""


def guardar_archivo(organizacion_id: str, nombre_original: str, contenido: bytes) -> str:
    """
    Guarda `contenido` en disco bajo un nombre único (no derivado del
    nombre original, para evitar colisiones y problemas de path traversal)
    y devuelve ese nombre. La carpeta destino es UPLOADS_DIR/<organizacion_id>/.
    """
    carpeta = UPLOADS_DIR / organizacion_id
    carpeta.mkdir(parents=True, exist_ok=True)
    nombre_archivo = f"{uuid.uuid4().hex}{_extension_de(nombre_original)}"
    (carpeta / nombre_archivo).write_bytes(contenido)
    return nombre_archivo


def ruta_de(organizacion_id: str, nombre_archivo: str) -> Path:
    return UPLOADS_DIR / organizacion_id / nombre_archivo


def eliminar_archivo(organizacion_id: str, nombre_archivo: str) -> None:
    ruta = ruta_de(organizacion_id, nombre_archivo)
    ruta.unlink(missing_ok=True)
