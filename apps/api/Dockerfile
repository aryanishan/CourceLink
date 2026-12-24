FROM golang:1.24-alpine AS builder
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/courcelink-api ./cmd/server

FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    python3 \
    gcc \
    g++ \
    openjdk-21-jdk-headless \
    nodejs \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 10001 runner
WORKDIR /app
COPY --from=builder /out/courcelink-api /app/courcelink-api
RUN mkdir -p /app/data/objects /app/data/sql_sessions && chown -R runner:runner /app/data
USER runner

EXPOSE 8080
ENTRYPOINT ["/app/courcelink-api"]
