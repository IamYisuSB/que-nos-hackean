# syntax=docker/dockerfile:1
# Imagen multietapa. Versiones fijas; existe para amd64 y arm64 (Oracle Ampere).
ARG BUN_IMAGE=oven/bun:1.4.5-alpine

# 1. Dependencias completas (incluye las de desarrollo para compilar la web)
FROM ${BUN_IMAGE} AS deps
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/engine/package.json packages/engine/
COPY packages/shared/package.json packages/shared/
RUN bun install --frozen-lockfile

# 2. Compilar la web
FROM deps AS build
COPY . .
RUN bun run build

# 3. Imagen final: solo dependencias de producción, código de la API y web compilada
FROM ${BUN_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package.json bun.lock bunfig.toml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/engine/package.json packages/engine/
COPY packages/shared/package.json packages/shared/
RUN bun install --frozen-lockfile --production
COPY tsconfig.base.json ./
COPY packages ./packages
# Los casos se cargan en la base de datos al arrancar
COPY cases ./cases
COPY apps/api ./apps/api
COPY --from=build /app/apps/web/dist ./apps/web/dist

# Usuario sin privilegios (ya existe en la imagen oficial)
USER bun
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:3000/api/health || exit 1
CMD ["bun", "src/index.ts"]
