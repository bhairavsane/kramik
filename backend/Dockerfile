FROM golang:1.26-alpine AS builder
WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /kramik-server ./cmd/server

FROM alpine:3.21
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /kramik-server /app/kramik-server
COPY seed_data /app/seed_data

ENV PORT=8080
ENV BOLT_PATH=/app/data/kramik.db
EXPOSE 8080
CMD ["/app/kramik-server"]
