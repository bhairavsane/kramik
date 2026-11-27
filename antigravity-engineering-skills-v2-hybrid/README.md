# Antigravity Engineering Skill Pack

Makes the agent write less, better, verified code across plan -> design -> build -> test -> deploy -> maintain.

## Hybrid design (v2)
Lean always-on `AGENTS.md` (10 laws) + on-demand lifecycle skills + scripts that enforce the rules.
Use ONE always-on file: `AGENTS.md` at repo root, or `.agents/rules/engineering-contract.md` (identical content)
if your Antigravity version does not read AGENTS.md. Do not keep both active.

## Install
Workspace (recommended, committed to git so the whole team and CI share it):
```
cp -r .agents AGENTS.md docs <your-repo>/        # docs/agent-lessons.md is the learning log
chmod +x <your-repo>/.agents/skills/verify-deterministic/scripts/*.sh
```
Global (all projects): copy `.agents/skills/*` to `~/.gemini/antigravity/skills/`
(scripts then live there; update paths in the skills, or keep workspace install).
Older Antigravity builds use `.agent/` instead of `.agents/`: rename the folder if skills are not detected.

## Layout
```
.agents/
  rules/engineering-contract.md        same content as AGENTS.md (fallback location)
  skills/engineering-core/             MAIN router + 10 laws + lifecycle gates
  skills/plan-spec/                    spec, acceptance criteria, task slicing
  skills/design-architecture/          contract-first design, ADRs
  skills/build-minimal-code/           anti-slop writing rules
  skills/modular-file-size/            200-250 line limit and safe splitting
  skills/verify-deterministic/         verify.sh + helper scripts (the real enforcement)
  skills/test-strategy/                red-green, deterministic tests
  skills/debug-root-cause/             reproduce -> prove -> fix -> regress
  skills/security-baseline/            security checklist
  skills/self-review/                  adversarial diff review
  skills/deploy-release/               release gates, CI template, rollback
  skills/maintain-evolve/              upkeep, incidents, agent learning loop
  workflows/                           /feature /fix-bug /verify /split-file /ship
docs/agent-lessons.md
```

## Make it actually deterministic
1. Add scripts `lint`, `typecheck`, `test`, `build` to package.json (or equivalents). Missing `test` => exit 3 UNVERIFIED.
2. Add a pre-commit hook (lefthook/husky) running `verify.sh --fast`.
3. Make CI run `verify.sh` and require it on the main branch (`deploy-release/resources/ci.yml`).
4. In Antigravity, run builder and reviewer as separate agents; reviewer re-runs the gate.
5. In Settings, keep terminal command approval on for anything outside the allowlist; never allowlist deploy or delete commands.

Exit codes: 0 passed, 1 failed, 3 unverified (required gate did not run).
Tune with env vars: `MAX_LINES=250 SOFT_LINES=200 DIFF_BUDGET=300 REQUIRE=lint,typecheck,test STRICT=1 SKIP_AUDIT=1`.
Size limit is a ratchet on changed files only; audit the whole repo with `check_file_size.sh --all`.
Globs in `.agents/size-ignore` exempt generated/data files (justify each with a comment).
