"""
Repositorio en memoria.

El alcance del prototipo (primer incremento) no incluye persistencia en base
de datos; este módulo concentra el almacenamiento para que, si se agrega
persistencia en un incremento posterior, sea el único punto a reemplazar.
"""
from app.core.models import Evaluacion, Organizacion


class MemoryStore:
    def __init__(self):
        self.organizaciones: dict[str, Organizacion] = {}
        self.evaluaciones: dict[str, Evaluacion] = {}

    # Organizaciones -------------------------------------------------
    def crear_organizacion(self, org: Organizacion) -> Organizacion:
        self.organizaciones[org.id] = org
        return org

    def obtener_organizacion(self, org_id: str) -> Organizacion | None:
        return self.organizaciones.get(org_id)

    def listar_organizaciones(self) -> list[Organizacion]:
        return list(self.organizaciones.values())

    # Evaluaciones -----------------------------------------------------
    def crear_evaluacion(self, ev: Evaluacion) -> Evaluacion:
        self.evaluaciones[ev.id] = ev
        return ev

    def obtener_evaluacion(self, ev_id: str) -> Evaluacion | None:
        return self.evaluaciones.get(ev_id)

    def listar_evaluaciones(self, organizacion_id: str | None = None) -> list[Evaluacion]:
        valores = list(self.evaluaciones.values())
        if organizacion_id:
            valores = [e for e in valores if e.organizacion_id == organizacion_id]
        return valores


store = MemoryStore()
