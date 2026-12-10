#!/usr/bin/env python3
"""
Carga de ejemplo: recrea, contra una instancia ya corriendo del sistema
(por defecto http://127.0.0.1:8000), el set de 7 organizaciones y 9
evaluaciones usado para la defensa/demo (ver el .md exportado).

No toca la base de datos directamente: usa la misma API que la interfaz
web, así que respeta todas las reglas de negocio (motor de recomendación,
ponderación, validación) tal como están implementadas.

Uso:
    python scripts/cargar_ejemplos.py
    python scripts/cargar_ejemplos.py --base-url http://127.0.0.1:8000 \
        --email demo@sistema.local --password Demo123!

Requiere que el servidor ya esté corriendo (uvicorn) y que exista el
usuario de demostración (se crea solo al arrancar, salvo que se haya
desactivado con DISABLE_DEMO_SEED).
"""
from __future__ import annotations

import argparse
import sys
import time

import requests

CAPACIDADES = [
    "gobierno_datos",
    "calidad_datos",
    "roles_responsabilidades",
    "seguridad_informacion",
    "procesos_datos",
    "arquitectura_datos",
    "metadatos_maestros",
    "analitica_bi",
    "riesgo_cumplimiento",
    "madurez_mejora",
]

ORGANIZACIONES = [
    {
        "clave": "entidad_financiera",
        "nombre": "Entidad Financiera",
        "sector": "Servicios Financieros",
        "telefono": "+54 11 4000-0000",
        "email": "servicios@financieros.com",
        "pais": "Argentina",
        "localidad": "Buenos Aires",
        "codigo_postal": "C1000",
        "nivel_regulacion": "alto",
        "cantidad_personas": 120,
        "entorno_tecnologico_nivel": 3,
        "entorno_tecnologico_descripcion": "Sistemas principales identificados y procedimientos definidos, con algunas integraciones estables.",
        "cantidad_sedes": 2,
        "opera_en_mas_de_un_pais": False,
        "cantidad_sistemas_criticos": 6,
        "intercambios_automatizados": True,
        "conviven_sistemas_heredados_y_nube": False,
        "organismo_control_audita": True,
        "certificacion_exigida": False,
        "trata_datos_sensibles": True,
        "personal_gestion_datos": 0,
        "presupuesto_asignado": False,
        "prioridades": ["fortalecer la gobernanza", "asegurar el cumplimiento normativo", "mejorar la calidad de los datos"],
    },
    {
        "clave": "lanaria_hogar",
        "nombre": "Lanaria Hogar",
        "sector": "Comercio minorista online de textiles",
        "telefono": "+54 351 000 0000",
        "email": "lanaria@hogar.com",
        "pais": "Argentina",
        "localidad": "Córdoba",
        "codigo_postal": "5001",
        "nivel_regulacion": "bajo",
        "cantidad_personas": 24,
        "entorno_tecnologico_nivel": 2,
        "entorno_tecnologico_descripcion": (
            "Tienda online SaaS, marketplace, planilla de stock y catálogo en la nube (es el maestro en la "
            "práctica), facturación electrónica SaaS y herramienta de newsletters. Todo está en la nube y no "
            "hay sistemas heredados. 4 de los 7 intercambios de datos son manuales, entre ellos el stock de "
            "la planilla a la tienda y al marketplace."
        ),
        "cantidad_sedes": 1,
        "opera_en_mas_de_un_pais": False,
        "cantidad_sistemas_criticos": 5,
        "intercambios_automatizados": True,
        "conviven_sistemas_heredados_y_nube": False,
        "organismo_control_audita": False,
        "certificacion_exigida": False,
        "trata_datos_sensibles": False,
        "personal_gestion_datos": 0,
        "presupuesto_asignado": False,
        "prioridades": [
            "integrar sistemas y fuentes de datos",
            "gestionar datos maestros",
            "definir roles y responsabilidades",
            "desarrollar capacidades analíticas",
            "mejorar la seguridad y privacidad",
        ],
    },
    {
        "clave": "minera_yareta",
        "nombre": "Minera Yareta S.A.",
        "sector": "Minería de litio",
        "telefono": "+5438710101010",
        "email": "minera.yareta@gmail.com",
        "pais": "Argentina",
        "localidad": "Salta",
        "codigo_postal": "4400",
        "nivel_regulacion": "alto",
        "cantidad_personas": 350,
        "entorno_tecnologico_nivel": 2,
        "entorno_tecnologico_descripcion": None,
        "cantidad_sedes": 2,
        "opera_en_mas_de_un_pais": False,
        "cantidad_sistemas_criticos": 12,
        "intercambios_automatizados": False,
        "conviven_sistemas_heredados_y_nube": False,
        "organismo_control_audita": True,
        "certificacion_exigida": True,
        "trata_datos_sensibles": True,
        "personal_gestion_datos": 1,
        "presupuesto_asignado": False,
        "prioridades": [
            "asegurar el cumplimiento normativo",
            "mejorar la calidad de los datos",
            "integrar sistemas y fuentes de datos",
            "definir roles y responsabilidades",
            "mejorar la seguridad y privacidad",
        ],
    },
    {
        "clave": "torkan",
        "nombre": "Torkan Servicios Industriales S.R.L.",
        "sector": "Servicios de mantenimiento industrial",
        "telefono": "+54 291 000 0000",
        "email": "torkan@servicios.com",
        "pais": "Argentina",
        "localidad": "Bahía Blanca",
        "codigo_postal": "8000",
        "nivel_regulacion": "medio",
        "cantidad_personas": 40,
        "entorno_tecnologico_nivel": 2,
        "entorno_tecnologico_descripcion": (
            "Software de gestión de mantenimiento en la nube desde agosto de 2026, usado solo en Bahía Blanca. "
            "Neuquén trabaja con una planilla de órdenes. Facturación en la nube, carpeta compartida con "
            "permisos, certificados y legajos, y liquidación tercerizada. 3 de los 7 intercambios son "
            "manuales. No hay sistemas heredados."
        ),
        "cantidad_sedes": 2,
        "opera_en_mas_de_un_pais": False,
        "cantidad_sistemas_criticos": 5,
        "intercambios_automatizados": True,
        "conviven_sistemas_heredados_y_nube": False,
        "organismo_control_audita": False,
        "certificacion_exigida": False,
        "trata_datos_sensibles": True,
        "personal_gestion_datos": 1,
        "presupuesto_asignado": True,
        "prioridades": [
            "asegurar el cumplimiento normativo",
            "gestionar datos maestros",
            "mejorar la disponibilidad y accesibilidad",
        ],
    },
    {
        "clave": "ventisca",
        "nombre": "Ventisca Software S.A.",
        "sector": "SaaS de RRHH y liquidación de sueldos",
        "telefono": "+54 11 0000 0000",
        "email": "ventisca@software.com",
        "pais": "Argentina",
        "localidad": "Buenos Aires",
        "codigo_postal": "1043",
        "nivel_regulacion": "alto",
        "cantidad_personas": 85,
        "entorno_tecnologico_nivel": 4,
        "entorno_tecnologico_descripcion": (
            "Plataforma propia en la nube, reescrita en 2021-2022, con infraestructura como código y réplicas "
            "en Argentina y Brasil. Plataforma de datos analítica con 640 tablas y suite comercial SaaS. 3 "
            "sistemas guardan datos críticos y los 4 intercambios están automatizados y monitoreados. No hay "
            "sistemas heredados."
        ),
        "cantidad_sedes": 3,
        "opera_en_mas_de_un_pais": True,
        "cantidad_sistemas_criticos": 3,
        "intercambios_automatizados": True,
        "conviven_sistemas_heredados_y_nube": False,
        "organismo_control_audita": True,
        "certificacion_exigida": False,
        "trata_datos_sensibles": False,
        "personal_gestion_datos": 4,
        "presupuesto_asignado": True,
        "prioridades": [
            "asegurar el cumplimiento normativo",
            "fortalecer la gobernanza",
            "optimizar la toma de decisiones",
            "mejorar la seguridad y privacidad",
            "Aplicar la retención y el borrado de datos de ex clientes",
        ],
    },
    {
        "clave": "vialtra",
        "nombre": "Vialtra Logística Integral S.A.",
        "sector": "Transporte, almacenamiento y logística",
        "telefono": "+54 341 000 0000",
        "email": "vialtra@logistica.com",
        "pais": "Argentina",
        "localidad": "Rosario, Santa Fe",
        "codigo_postal": "2000",
        "nivel_regulacion": "alto",
        "cantidad_personas": 352,
        "entorno_tecnologico_nivel": 2,
        "entorno_tecnologico_descripcion": (
            "11 sistemas guardan datos críticos. Conviven sistemas heredados con plataformas en la nube. 12 "
            "de los 22 intercambios son manuales. El primer inventario formal se hizo en 2026."
        ),
        "cantidad_sedes": 5,
        "opera_en_mas_de_un_pais": False,
        "cantidad_sistemas_criticos": 9,
        "intercambios_automatizados": True,
        "conviven_sistemas_heredados_y_nube": True,
        "organismo_control_audita": False,
        "certificacion_exigida": True,
        "trata_datos_sensibles": True,
        "personal_gestion_datos": 2,
        "presupuesto_asignado": True,
        "prioridades": [
            "mejorar la seguridad y privacidad",
            "asegurar el cumplimiento normativo",
            "mejorar la calidad de los datos",
            "fortalecer la gobernanza",
            "integrar sistemas y fuentes de datos",
        ],
    },
]

# Una organización ("entidad_financiera") se crea dos veces (dos casos
# distintos, nombre/localidad repetidos a propósito) para mostrar la
# detección de posibles duplicados.
ORGANIZACIONES_EXTRA = [
    {**ORGANIZACIONES[0], "clave": "entidad_financiera_2", "sector": "servicios financieros", "email": "contacto@entidad-ejemplo.local"}
]

# (clave_org, [(EA, EO), ...] en el orden de CAPACIDADES, estado_destino,
#  ajustes opcionales [(factor, nivel, justificacion), ...])
EVALUACIONES = [
    ("entidad_financiera", [(1, 4), (2, 4), (2, 4), (3, 4), (3, 4), (3, 4), (3, 4), (3, 3), (2, 4), (2, 4)], "aprobado", []),
    (
        "entidad_financiera_2",
        [(1, 4), (2, 4), (2, 4), (3, 4), (3, 4), (3, 4), (3, 4), (3, 3), (2, 4), (2, 4)],
        "observado_reproceso",
        [("tecnica", 2, "Justificado")],
    ),
    ("lanaria_hogar", [(1, 2), (1, 3), (1, 3), (1, 2), (2, 2), (1, 3), (1, 3), (1, 2), (1, 2), (1, 2)], "pendiente_validacion", []),
    ("minera_yareta", [(2, 3), (2, 4), (1, 3), (3, 4), (2, 3), (2, 3), (2, 3), (2, 3), (2, 4), (1, 2)], "aprobado", []),
    ("minera_yareta", [(2, 3), (2, 4), (1, 3), (2, 4), (2, 3), (2, 3), (2, 3), (2, 3), (2, 4), (2, 3)], "ponderacion_pendiente", []),
    ("torkan", [(1, 3), (1, 3), (1, 3), (1, 2), (2, 3), (2, 3), (1, 3), (1, 2), (2, 4), (1, 2)], "ponderacion_pendiente", []),
    ("ventisca", [(2, 3), (3, 4), (2, 3), (3, 4), (3, 4), (4, 4), (1, 3), (3, 4), (4, 4), (3, 4)], "pendiente_validacion", []),
    ("vialtra", [(1, 4), (2, 4), (1, 3), (2, 4), (3, 3), (2, 3), (2, 3), (2, 3), (1, 4), (1, 2)], "pendiente_validacion", []),
    ("vialtra", [(1, 4), (2, 4), (1, 3), (2, 4), (3, 3), (2, 3), (2, 3), (2, 3), (1, 4), (1, 2)], "pendiente_validacion", []),
]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base-url", default="http://127.0.0.1:8000")
    ap.add_argument("--email", default="demo@sistema.local")
    ap.add_argument("--password", default="Demo123!")
    args = ap.parse_args()

    base = args.base_url.rstrip("/")
    sesion = requests.Session()

    r = sesion.post(f"{base}/auth/login", json={"email": args.email, "password": args.password})
    if r.status_code != 200:
        print(f"No se pudo iniciar sesión ({r.status_code}): {r.text}", file=sys.stderr)
        return 1
    token = r.json()["token"]
    sesion.headers["Authorization"] = f"Bearer {token}"

    def esperar_procesamiento(ev_id: str, tiempo_limite: float = 120.0) -> None:
        """/finalizar y /ajustar-pesos procesan en segundo plano (background
        task): sin esto, un pedido inmediato siguiente puede llegar antes de
        que el resultado quede guardado."""
        inicio = time.time()
        while time.time() - inicio < tiempo_limite:
            r = sesion.get(f"{base}/evaluaciones/{ev_id}/progreso-ia")
            if r.status_code == 404:
                return  # ya no hay un procesamiento en curso (terminó y se limpió)
            r.raise_for_status()
            estado = r.json()
            if estado.get("terminado"):
                if estado.get("error"):
                    raise RuntimeError(f"El procesamiento de {ev_id} terminó con error: {estado['error']}")
                return
            time.sleep(0.4)
        raise TimeoutError(f"La evaluación {ev_id} no terminó de procesarse tras {tiempo_limite}s")

    orgs_por_clave: dict[str, str] = {}

    def crear_organizacion(datos: dict, confirmar_duplicado: bool = False) -> str:
        prioridades = [{"texto": p, "orden": i + 1} for i, p in enumerate(datos["prioridades"])]
        payload = {k: v for k, v in datos.items() if k not in ("clave", "prioridades")}
        payload["prioridades"] = prioridades
        payload["confirmar_duplicado"] = confirmar_duplicado
        r = sesion.post(f"{base}/organizaciones", json=payload)
        if r.status_code == 409 and r.json().get("error") == "posible_duplicado":
            return crear_organizacion(datos, confirmar_duplicado=True)
        if r.status_code not in (200, 201):
            raise RuntimeError(f"Error al crear organización {datos['nombre']!r}: {r.status_code} {r.text}")
        return r.json()["id"]

    print("Creando organizaciones...")
    for datos in ORGANIZACIONES + ORGANIZACIONES_EXTRA:
        org_id = crear_organizacion(datos)
        orgs_por_clave[datos["clave"]] = org_id
        print(f"  {datos['nombre']} ({datos['clave']}) -> {org_id}")

    print("\nCreando evaluaciones...")
    for clave_org, niveles, estado_destino, ajustes in EVALUACIONES:
        org_id = orgs_por_clave[clave_org]
        r = sesion.post(f"{base}/evaluaciones", json={"organizacion_id": org_id})
        if r.status_code == 409:
            print(f"  [omitida] {clave_org}: ya hay una evaluación activa para esa organización ({r.json().get('error')})")
            continue
        if r.status_code not in (200, 201):
            raise RuntimeError(f"Error al crear evaluación para {clave_org}: {r.status_code} {r.text}")
        ev_id = r.json()["id"]

        respuestas = [{"capacidad_id": cap, "nivel_actual": ea} for cap, (ea, _eo) in zip(CAPACIDADES, niveles)]
        objetivos = [{"capacidad_id": cap, "nivel_objetivo": eo} for cap, (_ea, eo) in zip(CAPACIDADES, niveles)]
        r = sesion.patch(f"{base}/evaluaciones/{ev_id}/respuestas", json={"respuestas": respuestas, "objetivos": objetivos})
        if r.status_code != 200:
            raise RuntimeError(f"Error al guardar respuestas de {clave_org}/{ev_id}: {r.status_code} {r.text}")

        r = sesion.post(f"{base}/evaluaciones/{ev_id}/calcular-pesos")
        if r.status_code != 200:
            raise RuntimeError(f"Error al calcular pesos de {clave_org}/{ev_id}: {r.status_code} {r.text}")

        # Los ajustes de nivel se aplican en esta etapa (antes de finalizar):
        # ajustar-pesos-pendiente no reprocesa con IA, solo recalcula pesos.
        for factor, nivel, justificacion in ajustes:
            r = sesion.post(
                f"{base}/evaluaciones/{ev_id}/ajustar-pesos-pendiente",
                json={"ajustes": {factor: {"nivel": nivel, "justificacion": justificacion}}},
            )
            if r.status_code != 200:
                raise RuntimeError(f"Error al ajustar pesos pendientes de {clave_org}/{ev_id}: {r.status_code} {r.text}")

        if estado_destino == "ponderacion_pendiente":
            print(f"  {clave_org} -> {ev_id} (ponderacion_pendiente)")
            continue

        r = sesion.post(f"{base}/evaluaciones/{ev_id}/finalizar")
        if r.status_code != 200:
            raise RuntimeError(f"Error al finalizar {clave_org}/{ev_id}: {r.status_code} {r.text}")
        esperar_procesamiento(ev_id)

        if estado_destino == "pendiente_validacion":
            print(f"  {clave_org} -> {ev_id} (pendiente_validacion)")
            continue

        if estado_destino == "aprobado":
            r = sesion.post(f"{base}/evaluaciones/{ev_id}/validar", json={"decision": "aprobar"})
            if r.status_code != 200:
                raise RuntimeError(f"Error al aprobar {clave_org}/{ev_id}: {r.status_code} {r.text}")
            print(f"  {clave_org} -> {ev_id} (aprobado)")
            continue

        if estado_destino == "observado_reproceso":
            r = sesion.post(f"{base}/evaluaciones/{ev_id}/validar", json={"decision": "observar"})
            if r.status_code != 200:
                raise RuntimeError(f"Error al observar {clave_org}/{ev_id}: {r.status_code} {r.text}")
            print(f"  {clave_org} -> {ev_id} (observado_reproceso)")
            continue

        raise AssertionError(f"estado_destino desconocido: {estado_destino}")

    print("\nListo.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
