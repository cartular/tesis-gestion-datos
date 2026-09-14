"""
Seed idempotente (incremento: usuario de demostración).

Se ejecuta al iniciar la API (app/api/main.py, evento de startup). No
recrea ni sobrescribe nada si el usuario demo ya existe: es seguro correrlo
en cada arranque.
"""
import os

from app.core.auth import hash_password
from app.core.models import RolUsuario, Usuario
from app.db.repository import store

DEMO_EMAIL = "demo@tesis.local"
DEMO_PASSWORD = "Demo123!"  # solo entorno de desarrollo/demo, ver ui/streamlit_app.py


def seed_usuario_demo() -> None:
    if store.obtener_usuario_por_email(DEMO_EMAIL) is not None:
        return
    store.crear_usuario(
        Usuario(
            email=DEMO_EMAIL,
            nombre="Consultor de demostración",
            password_hash=hash_password(DEMO_PASSWORD),
            # Administrador para poder mostrar, en el mismo entorno de demo,
            # la gestión de usuarios y roles (único usuario disponible al
            # arrancar de cero).
            rol=RolUsuario.ADMIN,
            activo=True,
        )
    )


def entorno_es_demo() -> bool:
    """Las credenciales demo solo se muestran como ayuda fuera de producción."""
    return os.environ.get("APP_ENV", "development") != "production"
