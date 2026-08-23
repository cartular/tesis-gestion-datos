"""
Runner mínimo sin dependencias externas.

El entorno donde se generó este prototipo no tuvo acceso a PyPI para
instalar pytest, así que este script ejecuta las funciones test_* de los
módulos de tests/ manualmente. Los archivos de test son 100% compatibles con
pytest: si tenés pytest instalado, correlos con `pytest tests/` normalmente
(recomendado); este script es solo un respaldo.
"""
import sys
import traceback
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import tests.test_gaps as test_gaps
import tests.test_weighting as test_weighting
import tests.test_engine as test_engine

MODULOS = [test_gaps, test_weighting, test_engine]


def main():
    total = 0
    fallidos = 0
    for modulo in MODULOS:
        for nombre in dir(modulo):
            if not nombre.startswith("test_"):
                continue
            fn = getattr(modulo, nombre)
            total += 1
            try:
                fn()
                print(f"OK   {modulo.__name__}.{nombre}")
            except Exception:
                fallidos += 1
                print(f"FAIL {modulo.__name__}.{nombre}")
                traceback.print_exc()
    print(f"\n{total - fallidos}/{total} tests OK")
    sys.exit(1 if fallidos else 0)


if __name__ == "__main__":
    main()
