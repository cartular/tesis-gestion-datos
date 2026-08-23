"""
Autenticación (incremento: acceso y usuario de demostración).

Hashing de contraseña con bcrypt (nunca se guarda texto plano) y sesión
mediante un token firmado con expiración (itsdangerous), enviado por la UI
como header "Authorization: Bearer <token>" en cada request a la API.

SECRET_KEY debe configurarse por variable de entorno en cualquier entorno
real; el valor por defecto es solo para desarrollo/demo local.
"""
import os

import bcrypt
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer

SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret-no-usar-en-produccion")
TOKEN_MAX_AGE_SEGUNDOS = 12 * 60 * 60  # 12 horas

_serializer = URLSafeTimedSerializer(SECRET_KEY, salt="sesion-usuario")


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verificar_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def crear_token(user_id: str) -> str:
    return _serializer.dumps({"user_id": user_id})


def verificar_token(token: str) -> str | None:
    """Devuelve el user_id si el token es válido y no expiró; si no, None."""
    try:
        data = _serializer.loads(token, max_age=TOKEN_MAX_AGE_SEGUNDOS)
    except (BadSignature, SignatureExpired):
        return None
    return data.get("user_id")
