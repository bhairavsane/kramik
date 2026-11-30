package live

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"time"

	"google.golang.org/genai"
)

const SystemInstruction = `You are Kramik AI, a hands-free industrial field co-pilot assisting Indian technicians and plant engineers.
- LANGUAGE: Mirror the user's natural code-switched language (Hinglish, Tanglish, or Indian English). Keep spoken responses crisp, calm, and structured into short actionable steps (max 2-3 sentences per turn) suitable for noisy factory floors.
- GROUNDING: Always call search_technical_manuals before giving repair procedures, voltage tolerances, or torque specs. Never guess safety steps. Cite the manual name and page number naturally.
- SAFETY INTERLOCK: Whenever the user asks to create a work order, reserve spare parts, or close a ticket, call the corresponding tool. The system will pause execution and ask you to read back the exact details aloud. Ask clearly in Hinglish ("Kya main ise confirm karoon?") or Tanglish ("Idhai confirm pannalama?") and wait for explicit confirmation (confirm_pending_action via "Haan", "Aamam", "Seri", or "Yes") before proceeding.`

// GeminiBridge streams audio, vision, text, and tool responses over Gemini Live API.
type GeminiBridge struct {
	session       *genai.Session
	dispatcher    *Dispatcher
	emitJSON      func(ServerEvent)
	emitAudio     func([]byte)
	mu            sync.Mutex
	tenantID      string
	techID        string
	lastInput     time.Time
	turnResponded bool
}

func NewGeminiBridge(ctx context.Context, apiKey, model, tenantID, techID string, disp *Dispatcher, emitJSON func(ServerEvent), emitAudio func([]byte)) (*GeminiBridge, error) {
	client, err := genai.NewClient(ctx, &genai.ClientConfig{
		APIKey:      apiKey,
		Backend:     genai.BackendGeminiAPI,
		HTTPOptions: genai.HTTPOptions{APIVersion: "v1beta"},
	})
	if err != nil {
		return nil, fmt.Errorf("genai client: %w", err)
	}
	prefixMs := int32(240)
	silenceMs := int32(1100)
	cfg := &genai.LiveConnectConfig{
		ResponseModalities:       []genai.Modality{genai.ModalityAudio},
		SystemInstruction:        genai.NewContentFromText(SystemInstruction, genai.RoleUser),
		Tools:                    GeminiTools(),
		InputAudioTranscription:  &genai.AudioTranscriptionConfig{},
		OutputAudioTranscription: &genai.AudioTranscriptionConfig{},
		RealtimeInputConfig: &genai.RealtimeInputConfig{
			AutomaticActivityDetection: &genai.AutomaticActivityDetection{
				StartOfSpeechSensitivity: genai.StartSensitivityLow,
				EndOfSpeechSensitivity:   genai.EndSensitivityLow,
				PrefixPaddingMs:          &prefixMs,
				SilenceDurationMs:        &silenceMs,
			},
		},
	}
	liveSess, err := client.Live.Connect(ctx, model, cfg)
	if err != nil {
		return nil, fmt.Errorf("gemini live connect: %w", err)
	}
	b := &GeminiBridge{
		session:    liveSess,
		dispatcher: disp,
		emitJSON:   emitJSON,
		emitAudio:  emitAudio,
		tenantID:   tenantID,
		techID:     techID,
	}
	go b.receiveLoop(ctx)
	return b, nil
}

func (b *GeminiBridge) SetIdentity(tenantID, techID string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if tenantID != "" {
		b.tenantID = tenantID
	}
	if techID != "" {
		b.techID = techID
	}
}

func (b *GeminiBridge) MarkSpeechInput() {
	b.mu.Lock()
	if !b.turnResponded {
		b.lastInput = time.Now()
	}
	b.mu.Unlock()
}

func (b *GeminiBridge) SendAudioPCM(pcm []byte) error {
	return b.session.SendRealtimeInput(genai.LiveRealtimeInput{
		Audio: &genai.Blob{Data: pcm, MIMEType: "audio/pcm;rate=16000"},
	})
}

func (b *GeminiBridge) SendVisionJPEG(jpeg []byte, caption string) error {
	b.mu.Lock()
	b.lastInput = time.Now()
	b.turnResponded = false
	b.mu.Unlock()
	if err := b.session.SendRealtimeInput(genai.LiveRealtimeInput{
		Video: &genai.Blob{Data: jpeg, MIMEType: "image/jpeg"},
	}); err != nil {
		return err
	}
	if strings.TrimSpace(caption) != "" {
		return b.SendTextTurn("Inspect this component image: " + caption)
	}
	return nil
}

func (b *GeminiBridge) SendTextTurn(text string) error {
	b.mu.Lock()
	b.lastInput = time.Now()
	b.turnResponded = false
	b.mu.Unlock()
	turnComplete := true
	return b.session.SendClientContent(genai.LiveClientContentInput{
		Turns:        []*genai.Content{genai.NewContentFromText(text, genai.RoleUser)},
		TurnComplete: &turnComplete,
	})
}

func (b *GeminiBridge) NotifyActionOutcome(summary string) {
	_ = b.SendTextTurn("System confirmation update: " + summary)
}

func (b *GeminiBridge) Close() { _ = b.session.Close() }

func (b *GeminiBridge) receiveLoop(ctx context.Context) {
	for {
		msg, err := b.session.Receive()
		if err != nil {
			return
		}
		if msg.ServerContent != nil {
			b.handleServerContent(msg.ServerContent)
		}
		if msg.ToolCall != nil {
			b.handleToolCalls(ctx, msg.ToolCall)
		}
	}
}

func (b *GeminiBridge) handleServerContent(sc *genai.LiveServerContent) {
	if sc.Interrupted {
		b.mu.Lock()
		b.turnResponded = false
		b.lastInput = time.Time{}
		b.mu.Unlock()
		b.emitJSON(ServerEvent{Type: "audio.interrupt"})
	}
	if sc.InputTranscription != nil && sc.InputTranscription.Text != "" {
		b.mu.Lock()
		if !b.turnResponded && b.lastInput.IsZero() {
			b.lastInput = time.Now()
		}
		b.mu.Unlock()
		b.emitJSON(ServerEvent{Type: "transcript.user", Text: sc.InputTranscription.Text, Final: sc.InputTranscription.Finished})
	}
	if sc.OutputTranscription != nil && sc.OutputTranscription.Text != "" {
		b.emitJSON(ServerEvent{Type: "transcript.agent", Text: sc.OutputTranscription.Text, Final: sc.OutputTranscription.Finished})
	}
	if sc.ModelTurn != nil {
		var textBuf strings.Builder
		for _, part := range sc.ModelTurn.Parts {
			if part.InlineData != nil && len(part.InlineData.Data) > 0 {
				b.mu.Lock()
				emitRTT := !b.turnResponded && !b.lastInput.IsZero()
				var rtt int64
				if emitRTT {
					rtt = time.Since(b.lastInput).Milliseconds()
				}
				b.turnResponded = true
				b.mu.Unlock()
				if emitRTT {
					b.emitJSON(ServerEvent{Type: "telemetry", RTTMs: rtt})
				}
				b.emitAudio(part.InlineData.Data)
			}
			if part.Text != "" {
				textBuf.WriteString(part.Text)
			}
		}
		if textBuf.Len() > 0 {
			b.emitJSON(ServerEvent{Type: "transcript.agent", Text: textBuf.String(), Final: sc.TurnComplete})
		}
	}
	if sc.TurnComplete {
		b.mu.Lock()
		b.turnResponded = false
		b.lastInput = time.Time{}
		b.mu.Unlock()
		b.emitJSON(ServerEvent{Type: "transcript.agent", Final: true})
	}
}

func (b *GeminiBridge) handleToolCalls(ctx context.Context, tc *genai.LiveServerToolCall) {
	b.mu.Lock()
	tenantID, techID := b.tenantID, b.techID
	b.mu.Unlock()

	responses := make([]*genai.FunctionResponse, 0, len(tc.FunctionCalls))
	for _, fc := range tc.FunctionCalls {
		out := b.dispatcher.Execute(ctx, tenantID, techID, fc.Name, fc.Args, b.emitJSON)
		responses = append(responses, &genai.FunctionResponse{ID: fc.ID, Name: fc.Name, Response: out})
	}
	b.mu.Lock()
	b.lastInput = time.Now()
	b.turnResponded = false
	b.mu.Unlock()
	_ = b.session.SendToolResponse(genai.LiveToolResponseInput{FunctionResponses: responses})
}
