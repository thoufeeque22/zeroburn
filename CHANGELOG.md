# Changelog

All notable changes to **ZeroBurn (`zeroburn`)** are documented in this file.
The canonical version is stored in [`.agents/plugins/zeroburn/plugin.json`](.agents/plugins/zeroburn/plugin.json) and stamped into `.agents/project.config.json` (`zeroburnVersion`) by `node .agents/scripts/init.mjs`.

---

## [2.14.2] - 2026-12-06

### Added
- **Ticket Completion & Commit Readiness Gate (`.agents/AGENTS.md`, `.agents/base/ORCHESTRATION.md`):**
  - Added an explicit rule in `AGENTS.md` (Rule 4) and `ORCHESTRATION.md` (Section 6, Check 0) preventing agents from jumping to commit/PR offers right after coding when a ticket still has uncompleted local, manual, or external prerequisites (e.g., CLI installs, third-party setup, manual verification).
  - Agents must present `## Next Steps to Complete Ticket` first and hold commit/PR prompts until all ticket-required steps are complete (or the user explicitly asks to commit as-is).

---

## [2.14.0] - 2026-12-04

### Added
- **Upgrade-Safe `.agents/rules/` & Custom `"preserve"` Paths (`.agents/scripts/init.mjs`):**
  - Updated `node .agents/scripts/init.mjs --upgrade` (`createUpgradeFilter` / `applyUpgradeOverlay`) to always preserve `.agents/rules/` (all files and subdirectories) alongside `.agents/project.config.json`.
  - Added support for an optional `"preserve": [...]` array of relative file or directory paths in `.agents/project.config.json` (`savedUserCfg?.preserve`), skipping matching paths during `--upgrade`.
  - Documented the 3-tier rule convention (`~/.gemini/GEMINI.md`, `.agents/AGENTS.md`, `.agents/rules/*.md`) in `README.md` and `docs/TIPS_AND_TRICKS.md`.
  - Added regression tests in `benchmarks/test-init-upgrade.mjs`.

---

## [2.13.0] - 2026-12-03

### Added
- **Mandatory Live Browser UI-UX Gate (`.agents/base/ORCHESTRATION.md`, `.agents/hooks/pre-tool-guard.mjs`):**
  - Updated Rule 9 (`UI-Diff Gate`) to require a live browser UX check (Playwright or `browser` subagent at desktop + mobile viewports, verifying zero overlap/occlusion/overflow) before `gh pr create` whenever frontend UI/layout/CSS files are modified (`jsdom` unit tests do not count as layout verification).
  - Added `checkUiUxPrGate()` to `pre-tool-guard.mjs` to block `gh pr create` when `git diff --name-only origin/main...HEAD` modifies UI/layout/CSS files without documented browser/Playwright/UX verification in the PR body.

---

## [2.12.2] - 2026-11-29

### Added
- **Mandatory `## Staging / Production Env Impact` Final Report (`.agents/AGENTS.md`, `.agents/base/ORCHESTRATION.md`):**
  - Every ticket/feature implementation final response (including Track S/M single-chat runs) MUST run `node .agents/scripts/live-audit.mjs` and `pnpm run drift-report` and include a `## Staging / Production Env Impact` section before concluding.
  - Explicitly reports DB migrations (`prisma/schema.prisma` or `None`), env vars/secrets (new `.env.example` keys AND existing runtime env/R2/OAuth/webhook configs), infra/external service/CORS/cron/queue changes (or `None — code-only deploy`), programmatic vs. manual execution instructions, and exact Staging vs Production verification/smoke-test commands.
  - Enforces a hard rule to explicitly state `None — code-only deploy` rather than omitting the section when no staging/prod changes are needed.

---

## [2.12.1] - 2026-11-29

### Fixed
- **Local Ollama Cold-Start Warmup Timeout (`.agents/scripts/live-audit.mjs`, `benchmarks/try-now.mjs`):**
  - Increased the local Ollama diff-audit `curl` timeout from `25s` to `60s` and added `keep_alive: "10m"` so cold 14B models finish loading into VRAM without timing out and remain warm for subsequent runs.

### Added
- **0-Token Staging / Production Dual-Env Drift Check (`.agents/scripts/live-audit.mjs`, `benchmarks/try-now.mjs`, `.agents/base/ORCHESTRATION.md`):**
  - Automatically inspects changed files for DB schema/migrations, `.env.example` variables, CI/deploy/infra configs, and webhook/cron/queue changes and prints a dedicated `Staging / Production Env Impact` summary on every audit (including Single-Chat Mode).

---

## [2.12.0] - 2026-11-28

### Added
- **Diff-Scoped Verification Mode & Incremental `tsc` (`quiet-cli.mjs changed`):**
  - Adds `node .agents/scripts/quiet-cli.mjs changed` running `docs-parity`, incremental `tsc --noEmit --incremental --tsBuildInfoFile /tmp/zeroburn-tsc-<hash>.tsbuildinfo`, diff-scoped `eslint` (changed files only), and `vitest related --run --passWithNoTests` for 2–3s iterative verification loops without polluting the repo.
- **Blind Repo-Tree Dump Context-Guard (`pre-tool-guard.mjs`):**
  - Blocks bare `find src` / `find .` and recursive `ls -R` dumps that waste ~15k tokens per turn (allowing narrow `-maxdepth 2 -name` queries) and steers agents to `codebase-memory-mcp` or `REPO_MAP_DIGEST`.
- **Issue `## Execution Hints`, `flash` Coordinate Pre-Mapping & Creation-Time Epic Splitting (`project-agent.md`, `ORCHESTRATION.md`):**
  - `project-agent` (`flash`) pre-maps exact `file:startLine-endLine` `## Target Coordinates` via `codebase-memory-mcp` and stamps `## Execution Hints` (`Track & Mode`, `QA Scope`, `Stage 1 Bypass`) into created issues, with fail-safe live `git diff` escalation in Stage 0.
  - Clearly decomposable huge issues (>15 files) are split into Parent Epic + 2–4 Native Sub-Issues (4–12 files each) at ticket creation; architecturally ambiguous epics remain `Discovery-First Split`.
- **Local Per-Ticket Spend Ledger (`benchmarks/token-benchmark.mjs log` & `history`):**
  - Appends per-ticket token/turn/cost receipts to `os.tmpdir()/zeroburn-ctx/tickets.jsonl` and renders a historical spend summary table.
- **Model-Switch `/compact` Cache Rule (`ORCHESTRATION.md`, `docs/TIPS_AND_TRICKS.md`):**
  - Documents running `/compact` before switching models mid-ticket so per-model prompt caches don't reset to `0` and re-bill 100k+ uncached tokens.

---

## [2.11.1] - 2026-11-27

### Improved
- **Single-Chat Default for Track S & Standard Track M (`.agents/AGENTS.md`, `.agents/base/ORCHESTRATION.md`):**
  - Defaults bounded Track S and standard Track M tickets (`<= 12–15` files, clear spec, 1 PR) to single-chat mode (`0` subagents) using `codebase-memory-mcp`, `quiet-cli.mjs`, and `live-audit.mjs` to eliminate subagent cold-start tax.
- **0-Token UI-Diff Gate for Playwright & Maestro (`.agents/base/ORCHESTRATION.md`, `.agents/plugins/zeroburn/agents/qa-agent.md`):**
  - Skips booting a dev server or running Playwright/Maestro whenever `git diff --name-only` touches zero frontend UI files (`src/components/**`, `src/app/**/page.tsx`, `src/app/**/layout.tsx`, `src/theme/**`, `*.css`), and runs only targeted route specs when UI files change.
- **Domain-Clustered 4–12 File Triage Batching (`.agents/plugins/zeroburn/agents/project-agent.md`, `.agents/AGENTS.md`):**
  - Clusters incidental observations by domain/file area into cohesive Track M GitHub issues targeting 4–12 files per ticket at triage time only, never pulling unrelated open tickets into an active PR mid-coding.

### Fixed
- **Clean `--upgrade` Clone Output (`.agents/scripts/init.mjs`):**
  - Silences the `git clone` detached-HEAD advisory banner during `node .agents/scripts/init.mjs --upgrade` via `-c advice.detachedHead=false`.

---

## [2.11.0] - 2026-11-27

### Added
- **Exact Antigravity Transcript Benchmark CLI (`benchmarks/token-benchmark.mjs`):**
  - Zero-dependency CLI (`analyze` / `compare`) that recursively parses Antigravity `transcript.jsonl` logs across a root conversation and all spawned subagents to compute ground-truth uncached input, cached input, output tokens, model steps, wall-clock duration, and estimated cloud cost.
- **Controlled End-to-End A/B Benchmark Report (`benchmarks/END_TO_END_AB_BENCHMARK.md`):**
  - Documents controlled A/B results across 3 real production tickets (Small 4-file `0%` tax, Medium 16-file `-30.7%` total tokens / `-16.1%` cost, Exploratory 5-Domain 16-file `-46.4%` total tokens / `-36.7%` wall-clock / `-26.5%` cost).

### Improved
- **Chained `&&` & `pnpm` Command Auto-Rewrite (`.agents/hooks/command-rewrite.mjs`, `benchmarks/test-pre-tool-guard.mjs`):**
  - Splits pure `&&` chains segment-by-segment so chained verification commands (`npx tsc --noEmit && pnpm lint && npx vitest run ...`, `npx tsc --noEmit && pnpm lint && pnpm test`) automatically receive 1-line `quiet-cli.mjs` receipts while preserving safe passthrough for pipes (`|`), redirects (`>`), semicolons (`;`), subshells, `--fix`, and `--watch`.
  - Adds rewrite support for `pnpm lint`, `pnpm test`, and `pnpm typecheck`.
- **Stronger `SessionStart` Orchestration Steering (`.agents/hooks/session-start.mjs`):**
  - Explicitly steers Discovery to `codebase-memory-mcp` before `rg`/`ls`/`find`, Verification to `quiet-cli.mjs`, and Final Diff Audits to `node .agents/scripts/live-audit.mjs` (0-token AST + local Ollama) instead of dumping raw `git diff` into cloud context.

---

## [2.10.1] - 2026-11-25

### Fixed
- **Broken `<owner>` Placeholder in Upgrade & Update-Check URLs (`init.mjs`, `session-start.mjs`, `live-audit.mjs`, `benchmarks/try-now.mjs`):**
  - Restored canonical `thoufeeque22/zeroburn` upstream repository URLs (with `ZEROBURN_UPSTREAM_REPO` env override in `init.mjs`) so `node .agents/scripts/init.mjs --upgrade` and in-session update banners work out of the box.
- **Preserve Existing `project.config.json` & Stamp New Version on `--upgrade` (`init.mjs`):**
  - Reads existing `.agents/project.config.json` before copying upgraded `.agents/` files, skips overwriting it during `cpSync`, reloads the upgraded `plugin.json` version, and merges new template defaults (such as `maxUnboundedReadBytes`) without clobbering custom project settings.
- **Missing `node:os` Import in `session-start.mjs`:**
  - Added `import os from 'node:os'` so `checkUpstreamVersion()`'s 24-hour cache in `os.tmpdir()` executes cleanly instead of throwing `ReferenceError`.

---

## [2.10.0] - 2026-11-25

### Added
- **Deterministic `PreToolUse` Command Auto-Rewrite & Large-Read Context-Guard (`.agents/hooks/command-rewrite.mjs`, `.agents/hooks/pre-tool-guard.mjs`, `.agents/hooks.json`):**
  - Uses Antigravity's native `PreToolUse` `overwrite` contract to transparently rewrite raw noisy verification commands (`npx/pnpm vitest run`, `npx/pnpm tsc --noEmit`, `npx/pnpm eslint`, `pnpm pr-check`, `pnpm test:unit`) into `node .agents/scripts/quiet-cli.mjs ...` so context savings hold even when an agent forgets the wrapper (safe passthrough on compound shells `&&`/`|`/`>`, `--watch`, `--fix`, or `ZEROBURN_NO_REWRITE=1`).
  - Blocks unbounded full-file `read_file` calls on large source files (`>24 KB`, configurable via `maxUnboundedReadBytes` in `project.config.json`) without `StartLine`/`EndLine`, redirecting agents to `codebase-memory-mcp` or bounded line ranges.
- **Zero-Dependency Local FTS5 Spillover Index & Queryable Search (`.agents/scripts/quiet-store.mjs`, `.agents/scripts/quiet-cli.mjs`):**
  - Uses Node's built-in `node:sqlite` FTS5 (BM25 + Porter stemming, WAL mode) on Node >=22.5 with automatic JSONL token-scoring fallback on Node 18–22.4 (0 external dependencies, 0 MCP tool-schema token tax).
  - Adds `quiet-cli.mjs exec --query "<terms>" <cmd...>` (and `--intent`) to index arbitrary command outputs and emit only top BM25-matching snippets, auto-indexes failing runs >=4 KB, and adds `quiet-cli.mjs search "<terms>" [--source <id>] [--limit <n>]` and `quiet-cli.mjs purge`.
- **Live Session Byte & Token Savings Telemetry (`quiet-cli.mjs stats`):**
  - Records exact `rawBytes` vs. `emittedBytes` on every `quiet-cli.mjs` run into a local session ledger (`os.tmpdir()/zeroburn-ctx/<repo-hash>/savings.jsonl`) and renders cumulative savings with an ASCII bar and per-command breakdown (`stats`, `stats --json`, `stats --reset`).
- **Expanded Regression Suites (`benchmarks/test-quiet-cli.mjs`, `benchmarks/test-pre-tool-guard.mjs`):**
  - Covers FTS5 `--query` retrieval, punctuation-safe `search`, live `stats`/`purge`, `PreToolUse` command auto-rewrite, passthrough safety, and large unbounded `read_file` blocking.

---

## [2.9.1] - 2026-11-24

### Fixed
- **Streaming `quiet-cli.mjs` Without Node's 1 MiB `spawnSync` `maxBuffer` Limit:**
  - Replaced `spawnSync` in `runStep()` with async streaming `spawn` that writes full stdout/stderr directly to a local temp log artifact (`os.tmpdir()`) while maintaining separate bounded stdout/stderr line ring buffers (`200` lines each) in memory—eliminating `ENOBUFS` kills on noisy test suites (`>1 MiB`) and preventing buffered stdout from drowning out stderr diagnostics.
  - Explicitly distinguishes spawn errors (`ERROR (ENOENT)`) and signal kills (`KILLED (signal SIGKILL/SIGTERM)`) from ordinary non-zero test exits, and prints the full streamed log path on failures/kills (auto-cleaning the temp log on green runs).
  - Added `exec` subcommand and regression suite (`benchmarks/test-quiet-cli.mjs`) testing `>1.5 MiB` pass, `>1.5 MiB` fail + disk artifact persistence, `ENOENT`, and `SIGKILL`.

---

## [2.9.0] - 2026-11-23

### Added
- **0-Token Docs & Knowledge Parity Guard (`parallel-audit.py`, `quiet-cli.mjs docs-parity`, `AGENTS.md`, `ORCHESTRATION.md`):**
  - Enforces strict documentation and knowledge parity across **Track S, Track M, and Track L** whenever user-facing routes, actions, billing/quotas, platforms, or schema models change (closing Track S and 4-Handoff Cliff Cap bypasses).
  - Adds `node .agents/scripts/quiet-cli.mjs docs-parity` (integrated into `pr-check`) and a deterministic 0-token Python static parity guard inside `parallel-audit.py`.
- **Dynamic Version Banner (`live-audit.mjs`):**
  - Replaces hardcoded version banners with dynamic `loadPluginVersion()` lookup across `.agents/plugins/*/plugin.json`.

---

## [2.8.0] - 2026-11-22

### Added
- **Live Working-Tree Verification for Graph Pre-Fetch & Repo Digest (`graph_prefetch.py`, `repo_digest.py`):**
  - Verifies every `codebase-memory-mcp` `search_graph` and `detect_changes` hit against the live filesystem (`verify_live_file_entry`), clamping line bounds and emitting `[STALE_INDEX_MISS]` when files moved or were deleted so subagents never trust stale coordinates.
  - Verifies configured `REPO_MAP_DIGEST` paths (`schema`, `libDir`, `actionsDir`, `coreSingletons`) against disk and flags `[STALE - RE-INDEX]` if missing.
- **0-Token Deterministic Route Auth Guard (`parallel-audit.py`, `benchmarks/try-now.mjs`, `live-audit.mjs`):**
  - Deterministically flags non-public Next.js API routes (`src/app/api/**/route.ts`) missing recognizable server-side auth/session guards in pure Python/Node before invoking local Ollama or cloud auditors (with explicit `// public-route-ok` escape hatch).
- **`tokens_to_first_green_edit` Benchmark Metric (`benchmarks/run_benchmark.py`, `benchmarks/try-now.mjs`):**
  - Instruments cumulative billed tokens from subagent spawn through the first passing `tsc`/`vitest` run (Vanilla 4-turn vs. ZeroBurn 2-turn).

### Changed
- **Modularized Python Orchestration Core (`workflow_common.py`):**
  - Split `workflow_common.py` into focused `<=200`-line modules (`ollama_gate.py`, `graph_prefetch.py`, `repo_digest.py`, `workflow_common.py`) while keeping 100% backward-compatible re-exports.
- **Demystified `README.md` & Live ASCII Benchmark:**
  - Replaced internal shorthand with plain engineering descriptions, clarified universal model/harness compatibility (Gemini, Claude, OpenAI, Cursor, Antigravity) and Git-only prerequisites (no GitHub login required), and replaced the static PNG with an always-current live ASCII terminal table.

---

## [2.7.0] - 2026-11-22

### Added
- **1-Command In-Place Upgrade (`node .agents/scripts/init.mjs --upgrade`):**
  - Allows existing users and projects to update ZeroBurn directly from GitHub with 1 command, cleanly replacing `.agents/` while preserving all custom project settings and paths in `.agents/project.config.json`.
- **Automatic In-Session Upgrade Indicator (`session-start.mjs`):**
  - SessionStart hook checks upstream GitHub releases in the background (with a 24-hour local cache) and flags `[UPDATE_AVAILABLE: vX.Y.Z -> run node .agents/scripts/init.mjs --upgrade]` directly in the agent's startup context banner.
- **Stage 0/1 Smart Bypass & Work-Resume Gate (`ORCHESTRATION.md`, `AGENTS.md`, `parallel-discovery.py`, `docs/TIPS_AND_TRICKS.md`):**
  - **Already-In-Progress Branch Auto-Resume (`already_worked_on`):** `parallel-discovery.py` and Stage 0 inspect `git diff --name-only <base>...HEAD` and working-tree changes; if a ticket branch already has commits or active implementation WIP, Stage 1 (`Product || Discovery`) is bypassed in **0 cloud tokens** and execution resumes directly at Stage 2 (`Dev`), Stage 3 (`QA`), or Stage 4 (`Audit`).
  - **Pre-Specced Ticket Discovery Bypass (`skip_discovery=True`):** Skips `discovery-agent` in 0 cloud tokens for Track L child sub-issues (already decomposed by parent Epic Discovery), observation-triage tickets, and detailed bug reports that already declare their target file blast radius and contract, synthesizing `discovery_blueprint.md` directly from the issue body + 0-token `codebase-memory-mcp` `search_graph` pre-fetch.
  - **Selective `product-agent` Trigger (`skip_product=True`):** Extends the 0-token `product-agent` bypass beyond `pure_backend=True` to also skip bug fixes, refactors, performance/a11y fixes, Track L child sub-issues, and pre-specced UI tickets, spawning `product-agent` strictly for net-new UX flows, ambiguous customer copy, or new tier/pricing decisions.

---

## [2.6.0] - 2026-11-22

### Added
- **ZeroBurn Tips, Tricks & Token Optimization Playbook (`docs/TIPS_AND_TRICKS.md`):**
  - Canonical operational playbook covering 1-line minimalist prompt startups (`start orchestration workflow on #1043`), deterministic epic branch auto-discovery without redundant topology prompts, session hygiene (1 ticket per chat, when to use `/compact`), Master Epic Branches, and 0-token test/audit mechanisms.
- **Continuous Knowledge Loop Protocol (`ORCHESTRATION.md`):**
  - Formalizes the continuous learning rule requiring agents and developers to preserve newly discovered workflow optimizations and prompt shortcuts directly into `docs/TIPS_AND_TRICKS.md`.
- **Root README Tips & Tricks Showcase (`README.md`):**
  - Adds a dedicated operational guide section linking developers directly to `docs/TIPS_AND_TRICKS.md`.

---

## [2.5.0] - 2026-11-22

### Added
- **Cloud-Audited Observation Intake (`parallel-audit.py`, `audit-agent.md`):**
  - Persists ONLY cloud-auditor-vetted actionable `medium`/`low` out-of-scope tech debt to `.agents/incidental_observations.json`, attaching `source_ticket` metadata and normalized `(file, reason)` deduplication while dropping raw local Ollama duplicates and informational PR metrics.
- **Hybrid Count-Threshold & Epic-Closure Batch Triage (`ORCHESTRATION.md`, `AGENTS.md`, `doc-agent.md`, `project-agent.md`):**
  - Replaces the dead `high`-only closure trigger with a threshold (`observationsTriageThreshold: 5` in `project.config.json`) on Track M closure and `>= 1` entry on Track L Epic final closure (`epic/<id>-*` -> `main`), routing to `project-agent` for domain-grouped batch issue creation (skipping Track S and intermediate slices).
- **SessionStart `TRIAGE_DUE` Indicator (`session-start.mjs`):**
  - Flags `pending_observations=<count> [TRIAGE_DUE>=5]` in the SessionStart context banner whenever deferred observations reach the configured threshold.

---

## [2.4.0] - 2026-11-21

### Added
- **Track L Master Feature / Epic Branch Protocol (`AGENTS.md`, `ORCHESTRATION.md`, `VARIABLES.md`):**
  - Defines the `epic/<epic-id>-<slug>` master branch strategy for multi-slice epics. Slices branch from and target the epic branch instead of `main`, completely eliminating deep PR stacking and rebase cascading across dependent sub-tasks. When all slices pass their verification gates and audits, the master epic branch merges to `main` atomically.
- **Docs-Only Zero-Test Suite Fast-Path (`AGENTS.md`, `ORCHESTRATION.md`):**
  - Explicitly bypasses `pnpm test`, Vitest, and Playwright E2E test runs when PRs or commits touch ONLY markdown or documentation files (`docs/**`, `*.md`, `.agents/**` rules) with zero application code changes, preserving valuable execution time and compute quota.
- **Mandatory README Evaluation Rule in Orchestration (`ORCHESTRATION.md`):**
  - Requires checking whether `README.md` updates are required on every ZeroBurn engine release.

---

## [2.3.0] - 2026-11-21

### Added
- **Three-Bucket Customer UI Copy Policy & Term-Tooltip Architecture (`UI_UX.md`, `workflow_common.py`):**
  - Enforces interactive `<TermTooltip>` helpers + canonical setup doc links for domain terms, human-readable tier names via `formatTierName()` (banning raw DB enum strings in customer UI), and an internal engineering jargon ban (`OAuth`, `SSRF`, `RBAC`, `Zod`, `RSC`, HTTP status codes, raw DB errors) with a provider-setup-form label exception paired with plain-English helper text.
- **Stage 4 2-Round Audit Cap & Severity Blocking Policy (`ORCHESTRATION.md`, `parallel-audit.py`):**
  - Caps Stage 4 at 2 rounds (Round 2 evaluates ONLY the remediation delta via `previous_ref`) and blocks PR progress strictly on `critical`/`high` security or data-integrity issues while deferring `medium`/`low` observations.
- **Strict Public Isolation & Release Policy (`export-public-orchestrator.mjs`):**
  - Expands `BUSINESS_LEAK_REGEX` and `sanitizePublicContent()` to guarantee zero product/domain-specific vocabulary or doc slugs ever leak into exported ZeroBurn artifacts.

---

## [2.2.0] - 2026-11-20

### Added
- **Local Ollama Judgment Kernel (`quiet-cli.mjs`):** On verbose test/lint/build failures (>12 lines), automatically invokes the dynamically resolved local prose model (`gemma4`, `llama3`, etc.) in 0 cloud tokens to emit a 3-line root-cause digest above the capped error tail.
- **0-Token Deterministic Blast-Radius Drift Guard (`parallel-audit.py`):** Compares `git diff --name-only` against file paths declared in the Discovery blueprint in Python (0 LLM tokens) to flag out-of-scope edits before any cloud auditor runs.
- **Parallel Swarm File-Path Leases (`workflow_common.py` + `pre-tool-guard.mjs`):** `claim_file_leases()` / `release_file_leases()` backed by `.agents/swarm_leases.json` prevent parallel swarm workers (`SWARM_WORKER_ID`) from colliding on shared files.
- **0-Token `/api/**` Route Introspection (`quiet-cli.mjs api-map` + `REPO_MAP_DIGEST`):** Scans App Router API routes and HTTP methods in 0 tokens so agents see live endpoints on Turn 1.
- **The 4-Handoff Cliff Cap & Rule Expiry Tags (`ORCHESTRATION.md`):** Caps routine Track M pipelines at `<= 4` handoffs and introduces `[EXPIRY: <condition>]` tags to prune obsolete model workarounds.

---

## [2.1.0] - 2026-11-20

### Added
- **1-Command Initializer & Upgrader (`.agents/scripts/init.mjs`):**
  - Auto-detects repository stack (`Next.js`, `React`, `Vue`, `SvelteKit`, `TypeScript`, `Prisma`, `Drizzle`, `Supabase`), directory layout, and `codebase-memory-mcp` graph project slug.
  - Supports `--pull` (hardware-aware RAM sizing: `<24GB` -> `7b`, `>=24GB` -> `14b`), `--pin`, and `--version` / `-v`.
- **Dynamic Local Ollama Model Resolution (`"auto"`):**
  - `workflow_common.py` and `session-start.mjs` query `/api/tags` at runtime and automatically match installed coder and prose models without hardcoded tags.
- **Version Drift Detection:**
  - `session-start.mjs` injects `zeroburn=v2.2.0` into the SessionStart context banner and flags if `.agents/project.config.json` is on an older schema version.

---

## [2.0.0] - 2026-11-20

### Added
- **0-Token Knowledge Graph Pre-Fetch (`codebase-memory-mcp`):** Pre-fetches top symbol coordinates before Discovery (`search_graph`) and 2-hop impacted call-graph nodes before Audit (`detect_changes`).
- **Inlined Rule Digests & Dynamic `REPO_MAP_DIGEST`:** Eliminates blank-slate subagent markdown and directory-listing turns.
- **Auto-Start & Fail-Closed Local Ollama Gate:** Automatically spawns `ollama serve` if `127.0.0.1:11434` is down and hard-stops before burning cloud fallback tokens.
- **Quiet CLI Verification (`.agents/scripts/quiet-cli.mjs`):** Compresses `tsc`, `lint`, `unit`, and `pr-check` runs into 1-line receipts (~15 tokens) on pass.
- **Pool-Safe `FALLBACK_CHAINS`:** Steps down through cheaper 5-hour tiers (`pro -> flash -> flash_lite -> inherit`) before touching weekly reserve models.
