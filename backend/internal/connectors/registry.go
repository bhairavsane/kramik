package connectors

import (
	"net/http"
	"strings"
	"time"

	"kramik-ai/backend/internal/config"
	"kramik-ai/backend/internal/store"
)

// Registry bundles all enterprise ERP/FSM adapters configured for sandbox or live mode.
type Registry struct {
	Mode       string
	SAP        *SAPClient
	ServiceNow *ServiceNowClient
	Tally      *TallyClient
}

// NewRegistry initializes SAP, ServiceNow, and Tally connectors from runtime config.
func NewRegistry(cfg config.Config, st store.Store) *Registry {
	mode := strings.ToLower(strings.TrimSpace(cfg.ERPMode))
	if mode != "live" {
		mode = "sandbox"
	}
	httpClient := &http.Client{Timeout: 10 * time.Second}
	return &Registry{
		Mode:       mode,
		SAP:        NewSAPClient(mode, cfg.SAPBaseURL, cfg.SAPAPIKey, st, httpClient),
		ServiceNow: NewServiceNowClient(mode, cfg.ServiceNowInstanceURL, cfg.ServiceNowToken, st, httpClient),
		Tally:      NewTallyClient(mode, httpClient),
	}
}
