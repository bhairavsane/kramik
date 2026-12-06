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
	emitAudio     func(uint32, []byte)
	mu            sync.Mutex
	sendMu        sync.Mutex
	toolMu        sync.Mutex
	toolCancels   map[string]context.CancelFunc
	tenantID      string
	techID        string
	turnID        uint32
	lastInput     time.Time
	turnResponded bool
}

func NewGeminiBridge(ctx context.Context, apiKey, model, voice, tenantID, techID string, disp *Dispatcher, emitJSON func(ServerEvent), emitAudio func(uint32, []byte)) (*GeminiBridge, error) {
	client, err := genai.NewClient(ctx, &genai.ClientConfig{
		APIKey:      apiKey,
		Backend:     genai.BackendGeminiAPI,
		HTTPOptions: genai.HTTPOptions{APIVersion: "v1beta"},
	})
	if err != nil {
		return nil, fmt.Errorf("genai client: %w", err)
	}
	if voice == "" {
		voice = "Charon"
	}
	prefixMs := int32(120)
	silenceMs := int32(550)
	cfg := &genai.LiveConnectConfig{
		ResponseModalities: []genai.Modality{genai.ModalityAudio},
		SpeechConfig: &genai.SpeechConfig{
			LanguageCode: "en-IN",
			VoiceConfig: &genai.VoiceConfig{
				PrebuiltVoiceConfig: &genai.PrebuiltVoiceConfig{
					VoiceName: voice,
				},
			},
		},
		SystemInstruction:        genai.NewContentFromText(SystemInstruction, genai.RoleUser),
		Tools:                    GeminiTools(),
		InputAudioTranscription:  &genai.AudioTranscriptionConfig{},
		OutputAudioTranscription: &genai.AudioTranscriptionConfig{},
		RealtimeInputConfig: &genai.RealtimeInputConfig{
			AutomaticActivityDetection: &genai.AutomaticActivityDetection{
				StartOfSpeechSensitivity: genai.StartSensitivityUnspecified,
				EndOfSpeechSensitivity:   genai.EndSensitivityUnspecified,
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
		session:     liveSess,
		dispatcher:  disp,
		emitJSON:    emitJSON,
		emitAudio:   emitAudio,
		toolCancels: make(map[string]context.CancelFunc),
		tenantID:    tenantID,
		techID:      techID,
		turnID:      1,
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
	b.sendMu.Lock()
	defer b.sendMu.Unlock()
	return b.session.SendRealtimeInput(genai.LiveRealtimeInput{
		Audio: &genai.Blob{Data: pcm, MIMEType: "audio/pcm;rate=16000"},
	})
}

func (b *GeminiBridge) SendVisionJPEG(jpeg []byte, caption string) error {
	b.mu.Lock()
	b.lastInput = time.Now()
	b.turnResponded = false
	b.mu.Unlock()
	b.sendMu.Lock()
	err := b.session.SendRealtimeInput(genai.LiveRealtimeInput{
		Video: &genai.Blob{Data: jpeg, MIMEType: "image/jpeg"},
	})
	b.sendMu.Unlock()
	if err != nil {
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
	b.sendMu.Lock()
	defer b.sendMu.Unlock()
	return b.session.SendClientContent(genai.LiveClientContentInput{
		Turns:        []*genai.Content{genai.NewContentFromText(text, genai.RoleUser)},
		TurnComplete: &turnComplete,
	})
}

func (b *GeminiBridge) NotifyActionOutcome(summary string) {
	_ = b.SendTextTurn("System confirmation update: " + summary)
}

func (b *GeminiBridge) Close() {
	b.toolMu.Lock()
	for id, cancel := range b.toolCancels {
		cancel()
		delete(b.toolCancels, id)
	}
	b.toolMu.Unlock()
	b.sendMu.Lock()
	_ = b.session.Close()
	b.sendMu.Unlock()
}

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
			b.dispatchToolCalls(ctx, msg.ToolCall)
		}
		if msg.ToolCallCancellation != nil {
			b.cancelToolCalls(msg.ToolCallCancellation.IDs)
		}
	}
}

func (b *GeminiBridge) handleServerContent(sc *genai.LiveServerContent) {
	if sc.Interrupted {
		b.mu.Lock()
		b.turnID++
		nextTurn := b.turnID
		b.turnResponded = false
		b.lastInput = time.Time{}
		b.mu.Unlock()
		b.emitJSON(ServerEvent{Type: "audio.interrupt", TurnID: nextTurn})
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
				turnID := b.turnID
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
				b.emitAudio(turnID, part.InlineData.Data)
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
		b.turnID++
		b.turnResponded = false
		b.lastInput = time.Time{}
		b.mu.Unlock()
		b.emitJSON(ServerEvent{Type: "transcript.agent", Final: true})
	}
}

func (b *GeminiBridge) dispatchToolCalls(ctx context.Context, tc *genai.LiveServerToolCall) {
	if len(tc.FunctionCalls) == 0 {
		return
	}
	b.mu.Lock()
	tenantID, techID := b.tenantID, b.techID
	b.mu.Unlock()

	type pendingCall struct {
		fc     *genai.FunctionCall
		ctx    context.Context
		cancel context.CancelFunc
	}
	calls := make([]pendingCall, 0, len(tc.FunctionCalls))
	b.toolMu.Lock()
	for _, fc := range tc.FunctionCalls {
		callCtx, cancel := context.WithCancel(ctx)
		if fc.ID != "" {
			b.toolCancels[fc.ID] = cancel
		}
		calls = append(calls, pendingCall{fc: fc, ctx: callCtx, cancel: cancel})
	}
	b.toolMu.Unlock()

	go func() {
		defer func() {
			b.toolMu.Lock()
			for _, c := range calls {
				if c.fc.ID != "" {
					delete(b.toolCancels, c.fc.ID)
				}
				c.cancel()
			}
			b.toolMu.Unlock()
		}()

		responses := make([]*genai.FunctionResponse, 0, len(calls))
		for _, c := range calls {
			if c.ctx.Err() != nil {
				continue
			}
			out := b.dispatcher.Execute(c.ctx, tenantID, techID, c.fc.Name, c.fc.Args, b.emitJSON)
			if c.ctx.Err() != nil {
				continue
			}
			responses = append(responses, &genai.FunctionResponse{ID: c.fc.ID, Name: c.fc.Name, Response: out})
		}
		if len(responses) == 0 || ctx.Err() != nil {
			return
		}
		b.mu.Lock()
		b.lastInput = time.Now()
		b.turnResponded = false
		b.mu.Unlock()

		b.sendMu.Lock()
		_ = b.session.SendToolResponse(genai.LiveToolResponseInput{FunctionResponses: responses})
		b.sendMu.Unlock()
	}()
}

func (b *GeminiBridge) cancelToolCalls(ids []string) {
	b.toolMu.Lock()
	defer b.toolMu.Unlock()
	for _, id := range ids {
		if cancel, ok := b.toolCancels[id]; ok {
			cancel()
			delete(b.toolCancels, id)
		}
	}
}
