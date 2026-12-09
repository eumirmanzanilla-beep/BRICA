# ============================================================
# Etapa 0: construcción de la SPA React (brica-web)
# ============================================================

FROM node:22-bookworm-slim AS web-build

WORKDIR /web

COPY brica-web/package.json brica-web/package-lock.json ./
RUN npm ci

COPY brica-web/index.html brica-web/tsconfig.json brica-web/vite.config.ts ./
COPY brica-web/public ./public
COPY brica-web/src ./src

RUN npm run build


# ============================================================
# Etapa 1: construcción del servidor Spring Boot
# ============================================================

FROM eclipse-temurin:25-jdk-noble AS build

WORKDIR /workspace

# La versión de Maven procede del mismo Wrapper usado en desarrollo.
COPY mvnw .
COPY .mvn .mvn
# El contexto puede proceder de un checkout Windows con CRLF.
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw

# Copiamos primero los POM para aprovechar la caché de Docker.
COPY pom.xml .
COPY brica-server/pom.xml brica-server/pom.xml
COPY brica-client/pom.xml brica-client/pom.xml

# Descarga dependencias antes de copiar el código fuente.
RUN ./mvnw \
    --no-transfer-progress \
    -pl brica-server \
    -am \
    dependency:go-offline


# Ahora copiamos el código del servidor e inyectamos los estáticos compilados de brica-web.
COPY brica-server/src brica-server/src
COPY --from=web-build /web/dist /workspace/brica-server/src/main/resources/static

# Compilamos el servidor con la SPA embebida en el JAR.
RUN ./mvnw \
    --no-transfer-progress \
    -pl brica-server \
    -am \
    clean package \
    -DskipTests


# ============================================================
# Etapa 2: ejecución
# ============================================================

FROM eclipse-temurin:25-jre-noble

WORKDIR /app

# El procesamiento documental y la previsualización PNG son locales, sin servicio ni acceso a la base.
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        python3 python3-venv bubblewrap libseccomp2 \
        tesseract-ocr tesseract-ocr-eng tesseract-ocr-spa \
        libreoffice-writer fonts-liberation fonts-dejavu-core fontconfig \
    && fc-cache -f \
    && rm -rf /var/lib/apt/lists/*
COPY brica-server/src/main/python/requirements.txt /app/documents-python/requirements.txt
RUN python3 -m venv /opt/brica-document-python \
    && /opt/brica-document-python/bin/pip install --no-cache-dir -r /app/documents-python/requirements.txt \
    && mkdir -p /app/var/documents \
    && chown -R 10001:10001 /app/var/documents
COPY brica-server/src/main/python/brica_docx.py /app/documents-python/brica_docx.py
COPY brica-server/src/main/python/brica_extraction.py /app/extraction-python/brica_extraction.py
ENV BRICA_EXTRACTION_SCRIPT=/app/extraction-python/brica_extraction.py
ENV BRICA_DOCUMENT_PYTHON=/opt/brica-document-python/bin/python
ENV BRICA_DOCUMENT_SCRIPT=/app/documents-python/brica_docx.py
ENV BRICA_DOCUMENT_STORAGE=/app/var/documents
ENV HOME=/tmp

COPY --from=build \
    /workspace/brica-server/target/brica-server-0.1.0-SNAPSHOT.jar \
    app.jar

# Evitamos ejecutar la aplicación como root.
USER 10001:10001

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
