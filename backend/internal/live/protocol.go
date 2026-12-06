package live

// Binary frame prefix bytes defined in INTEGRATIONS.md.
const (
	FrameAudioUp   byte = 0x01 // 16kHz 16-bit mono PCM client -> server
	FrameAudioDown byte = 0x02 // [0x02][uint32 BE turn_id][24kHz 16-bit mono PCM] server -> client
)

// ClientMessage represents JSON control frames sent from client to backend.
type ClientMessage struct {
	Type         string `json:"type"`
	TenantID     string `json:"tenant_id,omitempty"`
	TechnicianID string `json:"technician_id,omitempty"`
	LanguageHint string `json:"language_hint,omitempty"`
	MimeType     string `json:"mime_type,omitempty"`
	DataBase64   string `json:"data_base64,omitempty"`
	Caption      string `json:"caption,omitempty"`
	Text         string `json:"text,omitempty"`
	ActionID     string `json:"action_id,omitempty"`
	Decision     string `json:"decision,omitempty"`
	NoiseDB      int    `json:"noise_db,omitempty"`
}

// Citation is a grounded manual chunk returned to the UI.
type Citation struct {
	DocID         string  `json:"doc_id"`
	ManualTitle   string  `json:"manual_title"`
	PageNumber    int     `json:"page_number"`
	Section       string  `json:"section"`
	SafetyLevel   string  `json:"safety_level"`
	Excerpt       string  `json:"excerpt"`
	Score         float32 `json:"score"`
}

// ServerEvent represents JSON event frames emitted from backend to client.
type ServerEvent struct {
	Type         string         `json:"type"`
	TurnID       uint32         `json:"turn_id,omitempty"`
	RTTMs        int64          `json:"rtt_ms,omitempty"`
	PineconeMs   int64          `json:"pinecone_ms,omitempty"`
	NoiseDB      int            `json:"noise_db,omitempty"`
	Text         string         `json:"text,omitempty"`
	Final        bool           `json:"final,omitempty"`
	Citations    []Citation     `json:"citations,omitempty"`
	ActionID     string         `json:"action_id,omitempty"`
	System       string         `json:"system,omitempty"`
	Operation    string         `json:"operation,omitempty"`
	Summary      string         `json:"summary,omitempty"`
	Payload      map[string]any `json:"payload,omitempty"`
	ExpiresInSec int            `json:"expires_in_sec,omitempty"`
	Status       string         `json:"status,omitempty"`
	ReferenceID  string         `json:"reference_id,omitempty"`
	Details      map[string]any `json:"details,omitempty"`
	Mode         string         `json:"mode,omitempty"`
}
