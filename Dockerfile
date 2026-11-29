FROM python:3.11-slim

WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
# Normaliza los saltos de línea del entrypoint: si el checkout local (p. ej.
# en Windows, con core.autocrlf) lo trae en formato CRLF, el shebang
# "#!/bin/sh\r" rompe la ejecución con un engañoso "No such file or
# directory". Esto lo deja siempre en LF sin importar cómo se haya clonado.
RUN sed -i 's/\r$//' docker-entrypoint.sh && chmod +x docker-entrypoint.sh

EXPOSE 8080

CMD ["sh", "./docker-entrypoint.sh"]
