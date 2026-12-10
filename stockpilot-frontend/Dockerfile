# ---- Build stage: Node 22 + Vite production build ----
FROM node:22-alpine AS build
WORKDIR /app

# Copy manifest(s) first to layer-cache npm install. npm ci requires a
# lockfile; if it is not committed yet, fall back to npm install.
COPY package*.json ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund

COPY . .
ARG APP_ENV=local
ENV APP_ENV=$APP_ENV
RUN npm run build

# ---- Runtime stage: Nginx serving the SPA and proxying /api/ ----
FROM nginx:alpine
WORKDIR /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist .

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
