# Sistema de apoyo a la selección de marcos de gestión de datos — Prototipo

Prototipo funcional correspondiente al Capítulo V (diseño) y Capítulo VI
(implementación) de la tesis *"Diseño de una herramienta de apoyo a la
decisión para la selección de marcos de gestión y gobernanza de datos"*.

Implementa el flujo completo definido en el apartado 5.5:

```
Registrar organización → Registrar relevamiento y objetivos
  → Procesamiento autónomo (diagnóstico, brechas, capacidades requeridas,
     valoración de factores de adecuación, ponderación, ranking,
     recomendación individual/combinada, roadmap)
  → Resultado consolidado
  → Validación única del consultor (aprobar / observar / rechazar)
  → Informe final
```

Un único punto de intervención humana, al final del proceso — no hay
confirmaciones parciales de parámetros intermedios (ver apartado 5.1.1 de la
tesis, nivel de automatización adoptado).

## Estructura

```
app/
  core/            Núcleo de dominio, sin dependencias de framework web
    models.py        Entidades (Organización, Evaluación, Marco, Brecha, …)
    gaps.py           Bj = EOj − EAj (4.5)
    adequacy.py       Los 5 factores de adecuación (4.7)
    weighting.py      Ponderación de factores (4.8.1)
    engine.py         NAm, ranking, proximidad, individual/combinada (4.8)
    roadmap.py        Generación del roadmap
    llm.py            Componente de IA enchufable (mock determinístico / Anthropic real)
    orchestrator.py   Orquesta el procesamiento autónomo + validación (5.5)
  data/              Base de conocimiento semilla (6 marcos + 10 capacidades)
  api/               API HTTP (Starlette) sobre el núcleo de dominio
ui/
  streamlit_app.py  Interfaz de demostración
tests/               Tests unitarios del núcleo de dominio
```

## Decisiones de diseño relevantes

- **Motor determinístico + IA solo para texto**: el cálculo de brechas,
  cobertura, factores de adecuación, ponderaciones y nivel de adecuación
  (NAm) es 100% reglas explícitas y reproducibles (ver `app/core/adequacy.py`
  y `app/core/weighting.py`). El componente de IA (`app/core/llm.py`) se usa
  únicamente para redactar justificaciones y explicaciones en lenguaje
  natural — nunca decide un número. Esto responde directamente al riesgo de
  reproducibilidad (RNF-10) discutido en el apartado 5.1.1 del Capítulo V.
- **Cliente de IA enchufable**: por defecto se usa `MockLLMClient`, que no
  hace ninguna llamada de red y no requiere API key — ideal para correr el
  prototipo y los tests sin configuración. Si definís la variable de entorno
  `ANTHROPIC_API_KEY`, el sistema usa automáticamente `AnthropicLLMClient`
  (Claude) para generar los textos explicativos con temperatura 0.
- **Sin base de datos todavía**: el primer incremento usa un repositorio en
  memoria (`app/api/store.py`). Es el único punto a reemplazar si se agrega
  persistencia en un incremento posterior.
- **Starlette en vez de FastAPI**: se generó en un entorno sin acceso a
  PyPI y FastAPI no estaba preinstalado; Starlette sí. Ambos son ASGI y el
  comportamiento HTTP es equivalente — si preferís FastAPI, es un cambio
  mecánico en `app/api/main.py`.

## Puesta en marcha

```bash
python3 -m venv .venv
source .venv/bin/activate   # en Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Migraciones (crea/actualiza la base SQLite local)
alembic upgrade head

# API + interfaz web (una sola terminal): el frontend en web/ se sirve
# desde el mismo servidor, en http://localhost:8000/
uvicorn app.api.main:app --reload --port 8000
```

La interfaz principal es la que está en `web/` (HTML/CSS/JS sin build step,
fiel al mockup "Herramienta de Marcos"): se abre sola al entrar a
`http://localhost:8000/`. La interfaz previa en Streamlit se conserva en
`ui/` y sigue funcionando igual que antes, como alternativa:

Los documentos de respaldo adjuntados a una organización se guardan en el
sistema de archivos local, en `./uploads/` (configurable con la variable de
entorno `UPLOADS_DIR`), no en la base de datos ni en git.

```bash
# Terminal aparte, con la API ya corriendo
export API_URL=http://localhost:8000   # en Windows (PowerShell): $env:API_URL="http://localhost:8000"
streamlit run ui/streamlit_app.py
```

Para usar el LLM real (Claude) en la capa de explicaciones:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

## Tests

```bash
pytest tests/
```

Si no tenés pytest instalado, hay un runner sin dependencias:

```bash
python3 tests/run_tests.py
```

## Estado del prototipo (primer incremento)

Implementado: motor de recomendación completo (brechas, factores de
adecuación, ponderación, ranking, individual/combinada), roadmap, API REST,
interfaz de demo, validación del resultado (aprobar/observar/rechazar),
generación de informe, tests del núcleo de dominio.

Pendiente para incrementos siguientes: persistencia en base de datos,
autenticación de usuarios y roles (RF-25), gestión administrativa de la
base de conocimiento de marcos (RF-17 a RF-20, hoy son datos semilla),
RAG documental real sobre fuentes de los marcos (RF-21, hoy el componente de
IA no recupera fragmentos de documentos, solo redacta texto), reprocesamiento
de una evaluación observada con parámetros ajustados.
