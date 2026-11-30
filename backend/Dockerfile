FROM golang:1.26-alpine AS builder
WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /kramik-server ./cmd/server

FROM alpine:3.21
RUN apk add --no-cache ca-certificates && adduser -D -u 10001 kramik
WORKDIR /app
COPY --from=builder /kramik-server /app/kramik-server
COPY seed_data /app/seed_data
RUN mkdir -p /app/data && chown -R kramik:kramik /app

USER kramik
ENV PORT=8080
ENV BOLT_PATH=/app/data/kramik.db
EXPOSE 8080
CMD ["/app/kramik-server"]
