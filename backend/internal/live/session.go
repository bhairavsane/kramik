package live

import (
	"context"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"log"
	"sync"
	"time"

	"github.com/coder/websocket"
	"kramik-ai/backend/internal/config"
)

const maxVisionBytes = 4 * 1024 * 1024

// SessionCallbacks reports live session events to the HTTP layer (session tracker).
type SessionCallbacks struct {
	OnIdentity func(tenantID, techID string)
	OnMetrics  func(rttMs int64, noiseDB int, pineconeMs int64)
	OnGate     func(pending bool)
}

// Session manages a single technician's bidirectional WebSocket stream.
type Session struct {
	conn       *websocket.Conn
	cfg        config.Config
	dispatcher *Dispatcher
	bridge     *GeminiBridge
	sim        *Simulator
	writeMu    sync.Mutex
	tenantID   string
	techID     string
	callbacks  SessionCallbacks
}

func NewSession(conn *websocket.Conn, cfg config.Config, disp *Dispatcher, cb SessionCallbacks) *Session {
	return &Session{
		conn:       conn,
		cfg:        cfg,
		dispatcher: disp,
		tenantID:   "plant-pune-02",
		techID:     "TECH-104",
		callbacks:  cb,
	}
}

// Run starts the live session loop and terminates when the client disconnects or context cancels.
func (s *Session) Run(ctx context.Context) {
	mode := "simulator"
	if s.cfg.GeminiAPIKey != "" {
		bridge, err := NewGeminiBridge(ctx, s.cfg.GeminiAPIKey, s.cfg.GeminiLiveModel, s.cfg.GeminiVoice, s.tenantID, s.techID, s.dispatcher, s.sendJSON, s.sendAudio)
		if err != nil {
			log.Printf("gemini live connect failed, falling back to simulator: %v", err)
		} else {
			s.bridge = bridge
			defer s.bridge.Close()
			mode = "gemini-live"
		}
	}
	if s.bridge == nil {
		s.sim = NewSimulator(s.tenantID, s.techID, s.dispatcher, s.sendJSON)
	}

	s.sendJSON(ServerEvent{Type: "session.ready", Mode: mode, NoiseDB: -38})
	go s.expiryLoop(ctx)

	for {
		msgType, data, err := s.conn.Read(ctx)
		if err != nil {
			return
		}
		if msgType == websocket.MessageBinary && len(data) > 1 && data[0] == FrameAudioUp {
			if s.bridge != nil {
				_ = s.bridge.SendAudioPCM(data[1:])
			}
			continue
		}
		if msgType == websocket.MessageText {
			s.handleControl(ctx, data)
		}
	}
}

func (s *Session) handleControl(ctx context.Context, raw []byte) {
	var msg ClientMessage
	if err := json.Unmarshal(raw, &msg); err != nil {
		return
	}
	switch msg.Type {
	case "session.init":
		if msg.TenantID != "" {
			s.tenantID = msg.TenantID
		}
		if msg.TechnicianID != "" {
			s.techID = msg.TechnicianID
		}
		if s.bridge != nil {
			s.bridge.SetIdentity(s.tenantID, s.techID)
		}
		if s.sim != nil {
			s.sim.SetIdentity(s.tenantID, s.techID)
		}
		if s.callbacks.OnIdentity != nil {
			s.callbacks.OnIdentity(s.tenantID, s.techID)
		}
	case "text.turn":
		if s.bridge != nil {
			_ = s.bridge.SendTextTurn(msg.Text)
		} else if s.sim != nil {
			s.sim.HandleText(ctx, msg.Text)
		}
	case "vision.frame":
		s.handleVision(ctx, msg)
	case "action.decision":
		s.handleDecision(ctx, msg)
	case "vad.speech":
		if s.bridge != nil {
			s.bridge.MarkSpeechInput()
		}
	case "telemetry.noise":
		if s.callbacks.OnMetrics != nil && msg.NoiseDB != 0 {
			s.callbacks.OnMetrics(0, msg.NoiseDB, 0)
		}
	}
}

func (s *Session) handleVision(ctx context.Context, msg ClientMessage) {
	img, err := base64.StdEncoding.DecodeString(msg.DataBase64)
	if err != nil || len(img) == 0 || len(img) > maxVisionBytes {
		return
	}
	if s.bridge != nil {
		_ = s.bridge.SendVisionJPEG(img, msg.Caption)
	} else if s.sim != nil {
		s.sim.HandleVision(ctx, msg.Caption)
	}
}

func (s *Session) handleDecision(ctx context.Context, msg ClientMessage) {
	out, err := s.dispatcher.Gate.Decide(ctx, msg.ActionID, msg.Decision)
	if err != nil {
		s.sendJSON(ServerEvent{Type: "action.executed", ActionID: msg.ActionID, Status: out.Status, Details: map[string]any{"error": err.Error()}})
		if s.callbacks.OnGate != nil {
			s.callbacks.OnGate(false)
		}
		return
	}
	s.sendJSON(ServerEvent{
		Type: "action.executed", ActionID: out.ActionID, System: out.System, Operation: out.Operation,
		Status: out.Status, ReferenceID: out.ReferenceID, Details: out.Details,
	})
	if s.bridge != nil {
		s.bridge.NotifyActionOutcome(out.Status + " " + out.ReferenceID)
	}
	if s.callbacks.OnGate != nil {
		s.callbacks.OnGate(false)
	}
}

func (s *Session) expiryLoop(ctx context.Context) {
	ticker := time.NewTicker(1 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			for _, exp := range s.dispatcher.Gate.ExpireStale(ctx) {
				s.sendJSON(ServerEvent{Type: "action.executed", ActionID: exp.ActionID, System: exp.System, Operation: exp.Operation, Status: "EXPIRED"})
			}
		}
	}
}

func (s *Session) sendJSON(ev ServerEvent) {
	// Report telemetry and gate events to the session tracker.
	if s.callbacks.OnMetrics != nil && (ev.RTTMs > 0 || ev.NoiseDB != 0 || ev.PineconeMs > 0) {
		s.callbacks.OnMetrics(ev.RTTMs, ev.NoiseDB, ev.PineconeMs)
	}
	if s.callbacks.OnGate != nil && ev.Type == "action.confirm_required" {
		s.callbacks.OnGate(true)
	}

	raw, err := json.Marshal(ev)
	if err != nil {
		return
	}
	s.writeMu.Lock()
	defer s.writeMu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = s.conn.Write(ctx, websocket.MessageText, raw)
}

func (s *Session) sendAudio(turnID uint32, pcm []byte) {
	frame := make([]byte, len(pcm)+5)
	frame[0] = FrameAudioDown
	binary.BigEndian.PutUint32(frame[1:5], turnID)
	copy(frame[5:], pcm)
	s.writeMu.Lock()
	defer s.writeMu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	_ = s.conn.Write(ctx, websocket.MessageBinary, frame)
}
