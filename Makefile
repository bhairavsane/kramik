.PHONY: dev test build verify

dev:
	@echo "Starting Kramik AI backend (:8080) and frontend (:5173)..."
	(cd backend && go run ./cmd/server) & \
	(cd frontend && npm run dev) & \
	wait

test:
	cd backend && go vet ./... && go test -count=1 ./...
	cd frontend && npm run check

build:
	cd backend && go build -o bin/kramik-server ./cmd/server
	cd frontend && npm run build

verify:
	bash antigravity-engineering-skills-v2-hybrid/.agents/skills/verify-deterministic/scripts/check_file_size.sh
	bash antigravity-engineering-skills-v2-hybrid/.agents/skills/verify-deterministic/scripts/check_bypass.sh
	bash antigravity-engineering-skills-v2-hybrid/.agents/skills/verify-deterministic/scripts/secrets_scan.sh
	$(MAKE) test
	$(MAKE) build
