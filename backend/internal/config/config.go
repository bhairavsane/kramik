package config

import (
	"os"
	"path/filepath"
	"strings"
)

// Config holds runtime configuration loaded from environment variables.
type Config struct {
	AppEnv                string
	Port                  string
	GeminiAPIKey          string
	GeminiLiveModel       string
	GeminiVoice           string
	GeminiEmbedModel      string
	PineconeAPIKey        string
	PineconeIndexName     string
	PineconeCloud         string
	PineconeRegion        string
	ERPMode               string
	SAPBaseURL            string
	SAPAPIKey             string
	ServiceNowInstanceURL string
	ServiceNowToken       string
	ServiceNowUser        string
	ServiceNowPassword    string
	GCPProjectID          string
	BoltPath              string
	AllowedOrigin         string
	DemoAccessKey         string
	StaticDir             string
}

// Load reads configuration from the environment (loading .env or ../.env if present) with safe local defaults.
func Load() Config {
	loadDotEnv(".env", filepath.Join("..", ".env"))
	return Config{
		AppEnv:                envOr("APP_ENV", "development"),
		Port:                  envOr("PORT", "8080"),
		GeminiAPIKey:          os.Getenv("GEMINI_API_KEY"),
		GeminiLiveModel:       envOr("GEMINI_LIVE_MODEL", "gemini-3.1-flash-live-preview"),
		GeminiVoice:           envOr("GEMINI_VOICE", "Charon"),
		GeminiEmbedModel:      envOr("GEMINI_EMBED_MODEL", "gemini-embedding-001"),
		PineconeAPIKey:        os.Getenv("PINECONE_API_KEY"),
		PineconeIndexName:     envOr("PINECONE_INDEX_NAME", "kramik-manuals"),
		PineconeCloud:         envOr("PINECONE_CLOUD", "aws"),
		PineconeRegion:        envOr("PINECONE_REGION", "us-east-1"),
		ERPMode:               envOr("ERP_MODE", "sandbox"),
		SAPBaseURL:            envOr("SAP_BASE_URL", "https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap"),
		SAPAPIKey:             os.Getenv("SAP_API_KEY"),
		ServiceNowInstanceURL: os.Getenv("SERVICENOW_INSTANCE_URL"),
		ServiceNowToken:       os.Getenv("SERVICENOW_TOKEN"),
		ServiceNowUser:        os.Getenv("SERVICENOW_USER"),
		ServiceNowPassword:    os.Getenv("SERVICENOW_PASSWORD"),
		GCPProjectID:          os.Getenv("GCP_PROJECT_ID"),
		BoltPath:              envOr("BOLT_PATH", filepath.Join(".", "data", "kramik.db")),
		AllowedOrigin:         envOr("ALLOWED_ORIGIN", "http://localhost:5173"),
		DemoAccessKey:         os.Getenv("DEMO_ACCESS_KEY"),
		StaticDir:             os.Getenv("STATIC_DIR"),
	}
}

func envOr(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}

// loadDotEnv loads KEY=VALUE pairs from the first existing .env file without overriding existing env vars.
func loadDotEnv(paths ...string) {
	for _, p := range paths {
		raw, err := os.ReadFile(p)
		if err != nil {
			continue
		}
		for _, line := range strings.Split(string(raw), "\n") {
			line = strings.TrimSpace(strings.TrimSuffix(line, "\r"))
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			line = strings.TrimPrefix(line, "export ")
			k, v, ok := strings.Cut(line, "=")
			if !ok {
				continue
			}
			k = strings.TrimSpace(k)
			v = strings.Trim(strings.TrimSpace(v), `"'`)
			if k != "" && os.Getenv(k) == "" {
				_ = os.Setenv(k, v)
			}
		}
		return
	}
}
