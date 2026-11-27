package config

import (
	"os"
	"path/filepath"
)

// Config holds runtime configuration loaded from environment variables.
type Config struct {
	Port                  string
	GeminiAPIKey          string
	GeminiLiveModel       string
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
	GCPProjectID          string
	BoltPath              string
	AllowedOrigin         string
}

// Load reads configuration from the environment with safe local defaults.
func Load() Config {
	return Config{
		Port:                  envOr("PORT", "8080"),
		GeminiAPIKey:          os.Getenv("GEMINI_API_KEY"),
		GeminiLiveModel:       envOr("GEMINI_LIVE_MODEL", "gemini-2.5-flash-native-audio-preview-09-2025"),
		GeminiEmbedModel:      envOr("GEMINI_EMBED_MODEL", "text-embedding-004"),
		PineconeAPIKey:        os.Getenv("PINECONE_API_KEY"),
		PineconeIndexName:     envOr("PINECONE_INDEX_NAME", "kramik-manuals"),
		PineconeCloud:         envOr("PINECONE_CLOUD", "aws"),
		PineconeRegion:        envOr("PINECONE_REGION", "us-east-1"),
		ERPMode:               envOr("ERP_MODE", "sandbox"),
		SAPBaseURL:            envOr("SAP_BASE_URL", "https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap"),
		SAPAPIKey:             os.Getenv("SAP_API_KEY"),
		ServiceNowInstanceURL: os.Getenv("SERVICENOW_INSTANCE_URL"),
		ServiceNowToken:       os.Getenv("SERVICENOW_TOKEN"),
		GCPProjectID:          os.Getenv("GCP_PROJECT_ID"),
		BoltPath:              envOr("BOLT_PATH", filepath.Join(".", "data", "kramik.db")),
		AllowedOrigin:         envOr("ALLOWED_ORIGIN", "http://localhost:5173"),
	}
}

func envOr(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}
