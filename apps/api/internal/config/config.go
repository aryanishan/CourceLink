package config

import (
	"os"
	"strconv"
	"time"
)

type Config struct {
	Port                   string
	FrontendOrigin         string
	ControlDBDriver        string
	ControlDBDSN           string
	ObjectStoreDir         string
	JWTSecret              string
	SessionTTL             time.Duration
	ExecTimeout            time.Duration
	ExecMaxOutputBytes     int
	ExecConcurrencyPerUser int
	SQLSessionTTL          time.Duration
	SQLQueryTimeout        time.Duration
	SQLMaxRows             int
	SQLDataDir             string
}

func Load() Config {
	return Config{
		Port:                   getEnv("API_PORT", "8080"),
		FrontendOrigin:         getEnv("FRONTEND_ORIGIN", "http://localhost:3000"),
		ControlDBDriver:        getEnv("CONTROL_DB_DRIVER", "sqlite"),
		ControlDBDSN:           getEnv("CONTROL_DB_DSN", "./data/control_plane.db"),
		ObjectStoreDir:         getEnv("OBJECT_STORE_DIR", "./data/objects"),
		JWTSecret:              getEnv("JWT_SECRET", "courcelink-dev-secret-change-in-production"),
		SessionTTL:             time.Duration(getEnvInt("SESSION_TTL_HOURS", 24)) * time.Hour,
		ExecTimeout:            time.Duration(getEnvInt("EXEC_TIMEOUT_SECONDS", 60)) * time.Second,
		ExecMaxOutputBytes:     getEnvInt("EXEC_MAX_OUTPUT_BYTES", 262144),
		ExecConcurrencyPerUser: getEnvInt("EXEC_CONCURRENCY_PER_USER", 3),
		SQLSessionTTL:          time.Duration(getEnvInt("SQL_SESSION_TTL_MINUTES", 120)) * time.Minute,
		SQLQueryTimeout:        time.Duration(getEnvInt("SQL_QUERY_TIMEOUT_MS", 5000)) * time.Millisecond,
		SQLMaxRows:             getEnvInt("SQL_MAX_ROWS", 500),
		SQLDataDir:             getEnv("SQL_DATA_DIR", "./data/sql_sessions"),
	}
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if v := os.Getenv(key); v != "" {
		if parsed, err := strconv.Atoi(v); err == nil {
			return parsed
		}
	}
	return fallback
}
