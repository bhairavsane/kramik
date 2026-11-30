# Stage 1: Build SvelteKit prerendered static SPA
FROM node:20-alpine AS frontend-builder
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ .
ENV VITE_BACKEND_URL=""
RUN npm run build

# Stage 2: Build stripped Go backend binary
FROM golang:1.26-alpine AS backend-builder
WORKDIR /backend
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /kramik-server ./cmd/server

# Stage 3: Minimal unified non-root runtime (~40 MB)
FROM alpine:3.21
RUN apk add --no-cache ca-certificates && adduser -D -u 10001 kramik
WORKDIR /app
COPY --from=backend-builder /kramik-server /app/kramik-server
COPY --from=backend-builder /backend/seed_data /app/seed_data
COPY --from=frontend-builder /frontend/build/client /app/static
COPY --from=frontend-builder /frontend/build/prerendered /app/static
RUN mkdir -p /app/data && chown -R kramik:kramik /app

USER kramik
ENV PORT=8080
ENV STATIC_DIR=/app/static
ENV BOLT_PATH=/app/data/kramik.db
EXPOSE 8080
CMD ["/app/kramik-server"]
