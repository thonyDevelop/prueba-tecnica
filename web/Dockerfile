# Imagen del Front. Se usa desde docker-compose.yml con el perfil "app".
# NEXT_PUBLIC_API_URL se incrusta en el JavaScript durante el build: es la URL
# de la API tal como la ve el NAVEGADOR (puerto publicado), no el host "api".

# --- Etapa 1: compilación ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG NEXT_PUBLIC_API_URL=http://localhost:3000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_TELEMETRY_DISABLED=1
RUN npm run build && rm -rf .next/cache

# --- Etapa 2: ejecución (solo dependencias de producción) ---
FROM node:22-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY next.config.ts ./
COPY --from=build --chown=node:node /app/.next ./.next
USER node
EXPOSE 3001
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3001"]
