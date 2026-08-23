"""
Configuración de la base de datos (incremento: persistencia real).

Reemplaza el repositorio en memoria (app/api/store.py, primer incremento)
por SQLite + SQLAlchemy. La ubicación del archivo es configurable por
variable de entorno para poder usar una base de datos separada en tests.
"""
import os

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./tesis_gestion_datos.db")

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
