"""
Base de conocimiento de marcos (5.7.2).

Los seis marcos principales caracterizados en el Capítulo II y analizados en
el Capítulo IV (apartado 4.2) se cargan aquí como datos semilla: cada uno con
una única versión "vigente", su perfil de adopción (rúbrica estable, ver
PerfilAdopcionMarco) y la matriz de cobertura frente al catálogo de
capacidades (Tabla 23, "matriz de correspondencia").

En el alcance de la tesis (5.3.2 y 5.7.4) esta información la administra el
rol Administrador y se conserva por versión; en el prototipo se representa
como datos semilla para poder ejecutar el flujo completo sin una pantalla de
administración todavía.
"""
from app.core.models import Marco, VersionMarco, PerfilAdopcionMarco, NivelCobertura

# ---------------------------------------------------------------------------
# Perfiles de adopción (rúbrica estable, independiente de la organización)
# ---------------------------------------------------------------------------

_PERFIL_DAMA = PerfilAdopcionMarco(
    complejidad_adopcion="media",
    dependencia_tecnologica="media",
    foco_normativo="bajo",
    esfuerzo_recursos="medio",
    permite_certificacion=False,
    aplicable_pyme=True,
)

_PERFIL_DCAM = PerfilAdopcionMarco(
    complejidad_adopcion="alta",
    dependencia_tecnologica="media",
    foco_normativo="bajo",
    esfuerzo_recursos="alto",
    permite_certificacion=False,
    aplicable_pyme=False,
)

_PERFIL_COBIT = PerfilAdopcionMarco(
    complejidad_adopcion="alta",
    dependencia_tecnologica="media",
    foco_normativo="alto",
    esfuerzo_recursos="alto",
    permite_certificacion=False,
    aplicable_pyme=False,
)

_PERFIL_ISO8000 = PerfilAdopcionMarco(
    complejidad_adopcion="media",
    dependencia_tecnologica="baja",
    foco_normativo="medio",
    esfuerzo_recursos="medio",
    permite_certificacion=False,
    aplicable_pyme=True,
)

_PERFIL_ISO27001 = PerfilAdopcionMarco(
    complejidad_adopcion="alta",
    dependencia_tecnologica="alta",
    foco_normativo="alto",
    esfuerzo_recursos="alto",
    permite_certificacion=True,
    aplicable_pyme=False,
)

_PERFIL_DMM = PerfilAdopcionMarco(
    complejidad_adopcion="media",
    dependencia_tecnologica="baja",
    foco_normativo="bajo",
    esfuerzo_recursos="medio",
    permite_certificacion=False,
    aplicable_pyme=True,
)

# NIST CSF no forma parte de los seis marcos caracterizados en el Capítulo II
# de la tesis: se agrega a pedido, con una caracterización propia (no la
# metodología de comparación aplicada a los seis originales) a partir de la
# documentación pública de NIST. Antes de tratarlo como parte formal de la
# base de conocimiento de la tesis, conviene revisarlo con el mismo criterio
# usado en el Capítulo IV para los demás marcos.
_PERFIL_NIST_CSF = PerfilAdopcionMarco(
    complejidad_adopcion="media",
    dependencia_tecnologica="media",
    foco_normativo="alto",
    esfuerzo_recursos="medio",
    permite_certificacion=False,
    aplicable_pyme=True,
)

# ---------------------------------------------------------------------------
# Marcos y versión vigente
# ---------------------------------------------------------------------------

MARCOS: list[Marco] = [
    Marco(
        id="dama_dmbok",
        nombre="DAMA-DMBOK",
        tipo="cuerpo de conocimiento",
        descripcion_breve=(
            "Cuerpo de conocimiento integral sobre gestión de datos, de carácter "
            "descriptivo y no prescriptivo, con amplia cobertura funcional."
        ),
        versiones=[
            VersionMarco(
                marco_id="dama_dmbok",
                version="2.ª edición",
                estado="vigente",
                perfil_adopcion=_PERFIL_DAMA,
                fuentes=["DAMA International (2017). DAMA-DMBOK: Data Management Body of Knowledge."],
            )
        ],
    ),
    Marco(
        id="dcam",
        nombre="DCAM",
        tipo="modelo de evaluación de capacidades",
        descripcion_breve=(
            "Modelo orientado a evaluar el grado de institucionalización de las "
            "capacidades de gestión de datos mediante prácticas y evidencia."
        ),
        versiones=[
            VersionMarco(
                marco_id="dcam",
                version="2022",
                estado="vigente",
                perfil_adopcion=_PERFIL_DCAM,
                fuentes=["EDM Council (2022). Data Management Capability Assessment Model (DCAM)."],
            )
        ],
    ),
    Marco(
        id="cobit2019",
        nombre="COBIT 2019",
        tipo="marco de gobierno y gestión de TI",
        descripcion_breve=(
            "Marco de gobierno y gestión de la información y la tecnología "
            "empresarial, con factores de diseño para adaptación contextual."
        ),
        versiones=[
            VersionMarco(
                marco_id="cobit2019",
                version="2019",
                estado="vigente",
                perfil_adopcion=_PERFIL_COBIT,
                fuentes=["ISACA (2019). COBIT 2019 Framework: Governance and Management Objectives."],
            )
        ],
    ),
    Marco(
        id="iso8000",
        nombre="ISO 8000",
        tipo="estándar de calidad de datos",
        descripcion_breve=(
            "Serie de estándares orientados a la calidad de los datos y su "
            "gestión a lo largo del ciclo de vida."
        ),
        versiones=[
            VersionMarco(
                marco_id="iso8000",
                version="serie vigente",
                estado="vigente",
                perfil_adopcion=_PERFIL_ISO8000,
                fuentes=["ISO 8000 series. International Organization for Standardization."],
            )
        ],
    ),
    Marco(
        id="iso27001",
        nombre="ISO/IEC 27001",
        tipo="estándar de gestión de seguridad de la información",
        descripcion_breve=(
            "Estándar internacional que establece requisitos para un Sistema de "
            "Gestión de Seguridad de la Información (SGSI), certificable."
        ),
        versiones=[
            VersionMarco(
                marco_id="iso27001",
                version="2022",
                estado="vigente",
                perfil_adopcion=_PERFIL_ISO27001,
                fuentes=["ISO/IEC 27001:2022. Information security management systems — Requirements."],
            )
        ],
    ),
    Marco(
        id="dmm",
        nombre="DMM",
        tipo="modelo de madurez",
        descripcion_breve=(
            "Modelo orientado a evaluar el grado de madurez de las capacidades "
            "de gestión de datos mediante una escala evolutiva."
        ),
        versiones=[
            VersionMarco(
                marco_id="dmm",
                version="1.3",
                estado="vigente",
                perfil_adopcion=_PERFIL_DMM,
                fuentes=["CMMI Institute (2020). Data Management Maturity (DMM) Model."],
            )
        ],
    ),
    Marco(
        id="nist_csf",
        nombre="NIST CSF 2.0",
        tipo="marco de gestión de riesgo de ciberseguridad",
        descripcion_breve=(
            "Marco de gestión de riesgo de ciberseguridad organizado en seis "
            "funciones (Gobernar, Identificar, Proteger, Detectar, Responder, "
            "Recuperar), con perfiles y niveles de implementación adaptables "
            "al contexto. Su cobertura de la gestión de datos en sentido "
            "amplio es parcial: fuerte en seguridad y gobierno del riesgo, "
            "no aborda calidad de datos, metadatos ni analítica."
        ),
        versiones=[
            VersionMarco(
                marco_id="nist_csf",
                version="2.0",
                estado="vigente",
                perfil_adopcion=_PERFIL_NIST_CSF,
                fuentes=["NIST (2024). The NIST Cybersecurity Framework (CSF) 2.0."],
            )
        ],
    ),
]

MARCOS_POR_ID = {m.id: m for m in MARCOS}

# ---------------------------------------------------------------------------
# Matriz de correspondencia capacidad requerida × marco (Tabla 23)
# Elaborada a partir de la caracterización cualitativa del apartado 4.2.
# ---------------------------------------------------------------------------

_A = NivelCobertura.ALTO
_M = NivelCobertura.MEDIO
_B = NivelCobertura.BAJO
_N = NivelCobertura.NO_CONTEMPLADO

MATRIZ_COBERTURA: dict[str, dict[str, NivelCobertura]] = {
    "gobierno_datos": {
        "dama_dmbok": _A, "dcam": _A, "cobit2019": _A,
        "iso8000": _B, "iso27001": _M, "dmm": _M, "nist_csf": _M,
    },
    "calidad_datos": {
        "dama_dmbok": _A, "dcam": _M, "cobit2019": _B,
        "iso8000": _A, "iso27001": _N, "dmm": _A, "nist_csf": _N,
    },
    "roles_responsabilidades": {
        "dama_dmbok": _A, "dcam": _A, "cobit2019": _A,
        "iso8000": _B, "iso27001": _M, "dmm": _M, "nist_csf": _A,
    },
    "seguridad_informacion": {
        "dama_dmbok": _M, "dcam": _M, "cobit2019": _A,
        "iso8000": _N, "iso27001": _A, "dmm": _B, "nist_csf": _A,
    },
    "procesos_datos": {
        "dama_dmbok": _A, "dcam": _A, "cobit2019": _M,
        "iso8000": _M, "iso27001": _M, "dmm": _M, "nist_csf": _B,
    },
    "arquitectura_datos": {
        "dama_dmbok": _A, "dcam": _M, "cobit2019": _M,
        "iso8000": _B, "iso27001": _B, "dmm": _M, "nist_csf": _B,
    },
    "metadatos_maestros": {
        "dama_dmbok": _A, "dcam": _M, "cobit2019": _B,
        "iso8000": _M, "iso27001": _N, "dmm": _M, "nist_csf": _N,
    },
    "analitica_bi": {
        "dama_dmbok": _A, "dcam": _M, "cobit2019": _B,
        "iso8000": _N, "iso27001": _N, "dmm": _M, "nist_csf": _N,
    },
    "riesgo_cumplimiento": {
        "dama_dmbok": _B, "dcam": _B, "cobit2019": _A,
        "iso8000": _B, "iso27001": _A, "dmm": _B, "nist_csf": _A,
    },
    "madurez_mejora": {
        "dama_dmbok": _B, "dcam": _M, "cobit2019": _M,
        "iso8000": _N, "iso27001": _B, "dmm": _A, "nist_csf": _M,
    },
}
