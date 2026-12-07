# Agent Orchestration & Workflow

> Read by the **Main Orchestrator** (subagents read their template + referenced domain docs only).
> Use constants from [VARIABLES.md](VARIABLES.md) exclusively.

## 1. Hybrid Quota-Conservation & Automatic Best-Model Routing Policy (Options A + B + C)

The user grants standing authorization for the Orchestrator to enforce the **Hybrid Quota-Conservation Policy** across all stages:

- **Auto-Start & Fail-Closed Local Ollama Gate:**
  - Before starting Stage 1 (`Product || Discovery`), Stage 2 (`Dev` diff/boilerplate offload), or Stage 4 (`Audit`), local Ollama (`127.0.0.1:11434`) MUST be running with `qwen2.5-coder:14b-custom` and `gemma4:latest` available.
  - Both [.agents/hooks/session-start.mjs](.agents/hooks/session-start.mjs) and `ensure_local_ollama_up()` in [.agents/scripts/workflow_common.py](.agents/scripts/workflow_common.py) **automatically start `ollama serve` in the background** (`ollama serve` / `open -g -a Ollama`) and poll for up to 10s when `127.0.0.1:11434` is down.
  - Only if auto-start fails after 10s (or required local models are not pulled) do `parallel-discovery.py`, `parallel-audit.py`, and the Orchestrator **HARD-STOP** rather than silently burning cloud quota (unless `allow_cloud_only=True` is explicitly approved).
- **Option A — Zero-Token Static Pre-Checks + Graph Pre-Fetch + Local Ollama Offload + 1 Consolidated Cloud Auditor:**
  - **Zero-Token Rule:** Never spend LLM tokens on checks already enforced by `.agents/hooks.json`, `pnpm pr-check`, or Python static guards (`parallel-audit.py` runs 0-token Python checks for blast radius, `≤ 200` line modularity, `'use server'` line 1, and explicit `any`).
  - **Zero-Turn Graph Pre-Fetch & Inlined Rule Digests (`workflow_common.py`):**
    - `parallel-discovery.py` pre-fetches top matching graph nodes via `codebase-memory-mcp` -> `search_graph(project="<your-graph-project-id>", query=summary, limit=15, include_connected=True)` in **0 LLM tokens** and injects exact `file_path:start_line-end_line` + `qualified_name` coordinates into the `discovery-agent` prompt.
    - `parallel-audit.py` pre-fetches 2-hop impacted call-graph symbols via `codebase-memory-mcp` -> `detect_changes(project="<your-graph-project-id>", base_branch="main", depth=2)` in **0 LLM tokens** and injects them into the `audit-agent` prompt.
    - `workflow_common.py` injects pre-compressed digests of `CORE.md`, `PRODUCTION.md`, `UI_UX.md`, and the `GRAPH_MCP_CHEATSHEET` directly into subagent prompts so subagents never spend tool turns calling `read_file` on `.agents/base/*.md`, reading lazy MCP schema JSONs, calling `list_projects`, or reading full source files when a symbol snippet (`get_code_snippet` or `StartLine..EndLine`) suffices.
  - **Local Ollama Offloading (`ollama_chat` / `127.0.0.1:11434`):**
    - `qwen2.5-coder:14b-custom`: mandatory first-pass git diff review in `parallel-audit.py`, privacy-sensitive `.env*`/secrets inspection, and boilerplate/unit-test drafting.
    - `gemma4:latest`: transcript learning extraction, orchestration doc audits, long CI/Playwright log summaries, and PR prose drafts.
  - **Consolidated Cloud Audit:** Stage 4 spawns **1 consolidated cloud `audit-agent`** (receiving the pre-computed static + graph impact + local Ollama findings) instead of 3 parallel cloud subagents (~65% cloud quota reduction).
- **Option B — Track-Aware `flash`-First Subagent Tiering & Argon-Safe `FALLBACK_CHAINS`:**
  - `flash` (Default for Track S & Standard Track M): `product-agent`, standard Track M `discovery-agent` (backed by deterministic `codebase-memory-mcp`), routine `qa-agent`, `browser` visual spot-checks, standard Track M `audit-agent`, `doc-agent`, `project-agent`, Track S edits (`cavecrew-builder`).
  - `pro` (Reserved for High-Risk & Track L): Track L `discovery-agent`, pricing strategy `product-agent`, Track L `dev-agent`, `system-agent`, and any `discovery-agent` / `audit-agent` / `qa-agent` run touching high-risk paths (`src/lib/auth/`, `src/lib/billing/`, `src/lib/ai/`, `src/app/api/webhooks/`, `prisma/schema.prisma`).
  - `inherit`: Track M `dev-agent`.
  - `flash_lite`: High-volume `run_workflow` fan-outs (20+ file scans, bulk lint triage).
  - **Argon-Safe Quota-Exhaustion Fallback Chain (`FALLBACK_CHAINS`):** When a designated tier hits `RESOURCE_EXHAUSTED` / `429`, cascade down cheaper 5-hour tiers **before** falling back to `"inherit"` (`pro -> flash -> flash_lite -> inherit`; `flash -> flash_lite -> pro -> inherit`) so a weekly-reset main-thread model (`Gemini 4 Argon`) is never drained first. Check `swarm(action="models", all=true)` quotas to switch to an available cross-family 5-hour pool (`Gemini 4 Neon`, `Claude Sonnet 5.5`, `GPT-OSS 120B`).
- **Option C — Quota Pool Rotation, 20/80 Thinking Split & Context Hygiene (7 Efficiency Rules):**
  1. **Parallel Tool Batching ($O(N^2)$ Turn Reduction):** Batch all independent `read_file`, `edit_file`, and `call_mcp_tool` calls into 1 parallel turn; never run sequential single-tool turns when targets are known.
  2. **Quiet CLI & Diff-Scoped Verification (`QUIET_CLI_CMD`):** During iterative Dev/QA/Doc checks, prefer `node .agents/scripts/quiet-cli.mjs changed` (incremental `tsc` + diff-scoped `eslint` + `vitest related` + `docs-parity`) or `node .agents/scripts/quiet-cli.mjs <tsc|lint|unit|pr-check>` so passing runs emit 1 line (~15 tokens) and failures cap at 35 lines instead of dumping 500-line logs into chat history. Reserve full-repo `pr-check` for CI or final Epic merge.
  3. **20/80 Thinking Effort Split & Pool Rotation:**
     - **Pool A (5h rolling — `Gemini 4 Neon`, `Gemini 3.8 Flash`, `Orchestrator (Neon)`)** & **Pool B (5h rolling — `Claude Sonnet 5.5`, `Claude Opus 5.5`, `GPT-OSS 120B`)**: Primary daily drivers. Use `(Medium)` thinking effort for the 80% implementation/test loop; reserve `(High)` strictly for the 20% Track L architectural design.
     - **Pool C (7-day weekly reserve — `Gemini 4 Argon`, `Orchestrator (Argon)`)**: Keep as weekly emergency reserve or deep Track L planning; switch back to Pool A or Pool B as soon as their 5-hour window resets.
  4. **One-Shot Codemods for Multi-File Refactors (`≥ 4` files):** For mechanical renames, import updates, or pattern changes across `≥ 4` files, execute a single 1-shot Python/Node transform script in 1 turn instead of N `edit_file` calls, then verify with `node .agents/scripts/quiet-cli.mjs tsc`.
  5. **Pre-Computed `REPO_MAP_DIGEST` + Graph Pre-Fetch:** `workflow_common.py` dynamically builds and injects `REPO_MAP_DIGEST` (all Prisma models, `src/lib/*` domains, `src/app/actions/*` paths, core singletons) so agents never spend turns listing directories.
  6. **Caveman Output Compression:** Subagents and internal workflow stages reply in terse caveman-compressed bullet receipts / strict JSON (`file:line` + action/reason only; zero pleasantries or filler prose).
  7. **Artifact-Checkpoint Compaction (`/compact`) & Model-Switch Cache Rule:** Use one chat per ticket and recommend `/compact` after Stage 1 (`Discovery`) or Stage 2 (`Development`) when conversation history exceeds ~15 tool turns. **Always run `/compact` BEFORE switching models mid-ticket** — prompt caches (`cache_read_tokens`) are per-model, so switching models on a long uncompacted chat resets cache hits to `0` and bills 100% uncached input.
  8. **Single-Chat Default for Track S & Standard Track M (0 Subagent Cold-Start Tax):** For Track S and standard Track M tickets (≤ 12–15 files, clear spec, non-auth/non-billing/non-schema-migration), execute directly in **1 single warm-cache chat (0 subagents spawned)** using `codebase-memory-mcp`, `quiet-cli.mjs` (auto-rewritten even on chained `&&` commands), and `node .agents/scripts/live-audit.mjs` (0-token AST + local Ollama + Staging/Prod Dual-Env Drift Check) for final diff review. Before concluding, ALWAYS run `node .agents/scripts/live-audit.mjs` and `pnpm run drift-report` and include the mandatory `## Staging / Production Env Impact` section in the final reply (never omitted even for Track S/M single-chat runs — see Section 6.4; if no staging/prod changes are needed, explicitly state `None — code-only deploy`). Reserve full multi-subagent orchestration (`Product` / `Discovery` / `Dev` / `QA` / `Audit` / `Doc`) and swarms strictly for **Track L epics (>12–15 files, multi-phase)** or high-risk `auth/`/`billing/`/`ai/`/`prisma/schema.prisma` changes. **Never** skip documentation or `docs/` parity updates: update them inline before PR creation. When `quiet-cli.mjs` encounters a >12-line test/build failure, it invokes the local Ollama `gemma4:latest` **Judgment Kernel** to emit a 3-line root-cause digest in 0 cloud tokens.
  9. **UI-Diff Gate for Playwright / Maestro (Mandatory Live UX Check + 0-Token Non-UI Skip):** Never boot a dev server or run Playwright/Maestro unless `git diff --name-only` actually modifies frontend UI files (`src/components/**`, `src/app/**/page.tsx`, `src/app/**/layout.tsx`, `src/theme/**`, `*.css`). For pure backend, infra, worker, or core-logic diffs, verify with `quiet-cli.mjs` (`tsc`, `lint`, Vitest unit/integration tests) + `live-audit.mjs` only. **When UI/layout/CSS files ARE modified, a live browser UX check (targeted Playwright spec or `browser` subagent at desktop + mobile viewports, verifying zero overlap/occlusion/overflow and interactive controls) is MANDATORY before `gh pr create`** (`jsdom` unit tests never count as layout verification; enforced by `pre-tool-guard.mjs`).
  10. **Swarm File-Path Leases & 0-Token API Route Map:** On Track L parallel swarms, claim exclusive file paths in `.agents/swarm_leases.json` via `claim_file_leases(worker_id, file_paths)` (enforced by `pre-tool-guard.mjs` when `SWARM_WORKER_ID` is set). Use `node .agents/scripts/quiet-cli.mjs api-map` (and `REPO_MAP_DIGEST`) for 0-token `/api/**` endpoint introspection.
- **Track L Cross-Family Swarm Matrix (`swarm`, epics with parallel non-overlapping slices):**
  - Builders (Next.js/TS/Prisma/MUI): `Claude Sonnet 5.5 (Medium)` (or `Claude Opus 5.5 (High)` for complex slices) in `workspace: "share"`.
  - Deep Discovery & Cross-Family Verifier / Security Auditor: `Gemini 4 Neon (High)` (or `Gemini 4 Argon (High)` reserve) in `workspace: "inherit"`.
  - Fast Helpers (Docs, Issue Triage, Simple Tests): `Gemini 3.8 Flash (Medium)` or `Claude Sonnet 5.5 (Low)`.
  - Bulk / Fallback Code Worker: `GPT-OSS 120B (Medium)`.

## 2. Stage 0: Initialization, Worktree Option & Track Triage

Follow `Issue -> Branch/Worktree -> Triage -> Artifact`:
1. **Resolve Ticket ID:** Parse request or query GitHub (`gh issue view <num>`). Never invent an ID. If no issue exists, invoke `project-agent` (`Model="flash"`) first.
2. **Pre-Flight Branch Guard & Epic Branch Strategy (Zero-Stranded Branch Policy):**
   - **Track S / Track M:**
     - Run `git rev-list --count HEAD ^origin/main`. If ahead, check `gh pr list --head $(git branch --show-current) --state all --json state,number`:
       - `MERGED` or `OPEN`: Safe to switch.
       - `CLOSED` (unmerged) or **No PR found**, OR current branch has active WIP: **do NOT switch branches in place.** Create an isolated worktree from `main` (`git worktree add <path> -b <FEATURE_BRANCH_PATTERN> main`) and ensure gitignored `.agents`, `.env`, and `node_modules` are symlinked from the main repo root (automatic when `.git/hooks/post-checkout` is installed), or get explicit user permission first.
     - Otherwise: `git checkout main && git pull`, then `git checkout -b <FEATURE_BRANCH_PATTERN>` (or switch to existing).
   - **Track L (Multi-Slice Epics — Master Feature Branch Protocol):**
     - Before launching slice implementations, initialize a shared master feature branch from `main`: `git checkout -b epic/<epic-id>-<slug> main && git push -u origin epic/<epic-id>-<slug>`.
     - Each sub-issue / slice branches from `epic/<epic-id>-<slug>`: `git checkout -b feature/<slice-id>-<slug> epic/<epic-id>-<slug>`.
     - Slice PRs target `base: epic/<epic-id>-<slug>` instead of `main` (`gh pr create --base epic/<epic-id>-<slug>`).
     - Once merged into the epic branch, subsequent slices branch from up-to-date `epic/<epic-id>-<slug>`, resolving dependent primitive/type changes immediately without deep PR stacking against unmerged feature branches.
     - Upon completion of all epic slices, the master feature branch is rebased on `main`, undergoes final verification, and merges to `main` atomically.
3. **T-Shirt Track Triage:**
   - **Track S (Quick Fix / Chore):** ≤ 3 files, zero DB schema, tier, security, or UI-architecture changes.
   - **Track M (Standard Feature / Bug):** 1 PR, ≤ ~10 files.
   - **Track L (Complex Epic):** > 2 phases, > 10 files, or spans schema + billing + security + UI/mobile.
4. **Stage 0 Work-Resume, Execution Hints & Pre-Spec Inspection (Smart Stage 1 Bypass Gate):**
   Before invoking Stage 1 (`Product || Discovery`), inspect the active branch/worktree (`git log <base>..HEAD`, `git status -s`) and the GitHub issue body (`gh issue view <num>`):
   - **(0) Issue `## Execution Hints` & `## Target Coordinates`:** If the issue body contains `## Execution Hints` (`Track & Mode`, `QA Scope`, `Stage 1 Bypass`) and/or `## Target Coordinates` (`file:startLine-endLine` pre-mapped by `project-agent` on `flash`), honor them on Turn 1 to avoid redundant discovery and subagent spawns. **Fail-Safe Escalation:** Treat hints as starting defaults, never blind overrides — if the live `git diff` touches frontend UI files, exceeds 15 files, or touches `auth/`/`billing/`/`ai/`/`prisma/schema.prisma`, automatically escalate to targeted Playwright / Track L / Pro Audit.
   - **(A) Already-In-Progress Branch / Worktree Resume ("Already Worked Upon"):**
     - If `feature/<id>-*` already has implementation commits ahead of `<base>` (`main` or `epic/<epic-id>-*`), active source diffs, or an existing `discovery_blueprint.md`, **skip Stage 1 (`Product || Discovery`) completely in 0 tokens**.
     - Synthesize or reuse `ARTIFACT_DIR/discovery_blueprint.md` from `git diff --name-only <base>...HEAD` + the issue body, and resume directly at **Stage 2 (`Development`)** (if implementation/unit tests are incomplete), **Stage 3 (`QA Verification`)** (if code + unit tests pass and E2E is pending), or **Stage 4 (`Hybrid Audit`)** (if E2E already passes).
   - **(B) Pre-Specced Issues (Track L Child Sub-Issues, Observation-Triage Tickets & Detailed Bug Reports -> `skip_discovery=True`):**
     - If the GitHub issue body already specifies the target files (blast radius), technical contract, and acceptance criteria (e.g., Native GitHub Sub-Issues decomposed by a Parent Track L Epic's Discovery, or batch-triaged debt issues from `.agents/incidental_observations.json`), **skip `discovery-agent` in 0 cloud tokens** (`skip_discovery=True`).
     - Use a 0-token `codebase-memory-mcp` `search_graph` pre-fetch + the issue's declared file list to write `ARTIFACT_DIR/discovery_blueprint.md` directly.
   - **(C) Selective `product-agent` Gate (`skip_product=True` by default on non-UX-strategy tickets):**
     - **Skip `product-agent` in 0 tokens** (`pure_backend=True` or `skip_product=True`) for: pure backend/infra, bug fixes, refactors, performance/a11y remediation, test-only tickets, Track L child sub-issues whose parent Epic already defined the UX/tier matrix, and tickets where UX copy and tier rules are already unambiguous in the issue body.
     - **Spawn `product-agent` ONLY** when a ticket introduces net-new user-facing UX flows, ambiguous customer copy, or new/modified tier entitlement & pricing decisions.
5. **Initial Artifact:** Write ticket plan/status via `write_file` in `ARTIFACT_DIR`.

## 3. Epic Sub-Issue Splitting Protocol (Hybrid Rule)

- **Track S / Track M:** **Do NOT split into GitHub sub-issues.** Track steps inside `ARTIFACT_DIR/plan.md`.
- **Track L (Epic):** Split at the end of **Discovery (BEFORE coding)** into 2–4 **vertical**, independently mergeable **Native GitHub Sub-Issues** linked via `./scripts/link-gh-subissue.sh`. Each sub-issue gets its own blast radius, PR, and verification gate.
- **Strict Track L Decomposition Rule:** Any ticket OR epic sub-issue projected to exceed **12–15 files** MUST be decomposed into smaller vertical, independently mergeable sub-issues during Discovery BEFORE Dev begins.
- **Mid-Implementation Escape Hatch:** Split during Dev ONLY if blast radius expands > 30% or uncovers an unrelated prerequisite refactor -> spawn 1 linked sub-issue so the active PR stays small.

## 4. Workflow Tracks & Human Gates

### Track S Fast Path
`Branch Init -> Dev (inline / cavecrew-builder / flash) -> tsc + lint + targeted Vitest -> Docs & Knowledge Parity Check -> live-audit + drift-report -> Pre-PR Sync + Mandatory ## Staging / Production Env Impact -> PR` *(skips Product, Discovery, cloud Audit, and transcript mining; MUST still update `docs/**` and `src/lib/ai/docs-knowledge/**` whenever user-facing copy, routes, quotas, settings, schema, or architecture change, and MUST include `## Staging / Production Env Impact` in the final response)*.
- **Docs-Only Bypass Rule:** When changes touch ONLY markdown/documentation files (e.g. `*.md`, `docs/**`, `.agents/**` markdown rules) with zero application code (`src/**`) or schema (`prisma/**`) diffs, **skip all test suites entirely** (`pnpm test`, Vitest, Playwright, E2E). Only run syntax/lint checks (`pnpm lint` or static doc link verification) if applicable. Never waste time or quota running unit/integration/E2E tests for pure documentation updates.

### Track M / Track L Pipeline (Contract-First TDD, Selector-Last E2E)
1. **Stage 1 — `Product || Discovery` (Smart Bypass & Selective Spawn):**
   - Apply the **Stage 0 Work-Resume & Pre-Spec Inspection Gate** first:
     - If the branch is **already worked upon** (has commits/WIP) OR the issue is **fully pre-specced** (`skip_product=True` and `skip_discovery=True`), bypass cloud Stage 1 subagents in **0 cloud tokens** (run `PARALLEL_DISCOVERY_WORKFLOW` with `skip_product=True, skip_discovery=True` or write `ARTIFACT_DIR/discovery_blueprint.md` directly from the issue spec + 0-token `search_graph` pre-fetch) and proceed immediately to Stage 2/3/4.
     - If only `discovery-agent` is needed (`pure_backend=True` or `skip_product=True` for bugfixes, refactors, a11y/perf, or pre-specced UX/tiers), `PARALLEL_DISCOVERY_WORKFLOW` skips `product-agent` in 0 tokens and runs only `discovery-agent` (`flash` on standard Track M; `pro` on Track L or high-risk auth/billing/schema/AI).
     - If both net-new UX/tier strategy and technical discovery are needed, run `product-agent` (`flash`, or `pro` for pricing) and `discovery-agent` concurrently via `run_workflow(ScriptPath=PARALLEL_DISCOVERY_WORKFLOW)`.
   - Output `ARTIFACT_DIR/discovery_blueprint.md` containing the 5-Dimension Blast Radius, **QA Acceptance Contract + `data-testid` spec**, and (for Track L parent Epics) the Sub-Issue Split Proposal.
   - **Human Gate #1:** Pause ONLY if Verdict is `NEEDS-INFO` / `REJECTED` or Track L Sub-Issue split needs approval.
2. **Stage 2 — `Development` (`dev-agent`):** Write Vitest unit/Server Action contract tests FIRST, implement modular code (`≤ 200` lines) within Blast Radius (using `architect` on Track L only) complying with [UI_UX.md](UI_UX.md) (including Customer UI Copy Policy & Term-Tooltip Standard), spot-check live UI with `browser` (`flash`) + `agentation` MCP, and run `TYPE_CHECK_CMD`, `LINT_CMD`, `UNIT_TEST_CMD`, `SMOKE_TEST_CMD`.
3. **Stage 3 — `QA Verification` (`qa-agent`):** Write/run Playwright `E2E_TEST_FILE_PATTERN` against real `data-testid`s (Reload Rule + Dual-Persona Tier Gate + Light/Dark `checkA11y` + `375px` overflow + screenshots in `SCREENSHOT_DIR`) and **compile `ARTIFACT_DIR/visual_testing_evidence.md`**. Author `MANUAL_TEST_FILE_PATTERN` ONLY for flows Playwright cannot automate.
4. **Stage 4 — `Hybrid Audit` (`PARALLEL_AUDIT_WORKFLOW`):** Hard-stops if local Ollama is down. Runs: (a) 0-token Python static checks (blast radius, modularity `≤ 200` lines, `'use server'` line 1, zero `any`), (b) local Ollama `qwen2.5-coder:14b-custom` application-code diff review excluding test files (0 cloud tokens), and (c) **1 consolidated cloud `audit-agent`** (`flash` on standard Track M; `pro` on Track L or diffs touching `auth/`, `billing/`, `ai/`, `webhooks/`, or `prisma/schema.prisma`).
   - **Hard Cap of 2 Audit Rounds:** Stage 4 is capped at a **MAXIMUM of 2 rounds**. Round 1 (`audit_round=1`) reviews the full diff against `base_ref`; Round 2 (`audit_round=2`) evaluates **ONLY the remediation delta** against `previous_ref` (never the full diff). Any `audit_round > 2` aborts immediately with escalation without spawning a cloud auditor.
   - **Severity Blocking Policy:** Only `Critical` and `High` security or data-integrity vulnerabilities can block PR progress (`FAIL`). Only cloud-auditor-vetted actionable `Medium` and `Low` out-of-scope findings (after corroborating/filtering raw local Ollama output) are persisted to `.agents/incidental_observations.json` and deferred — never block PR closure.
   - **Auto-Route Loops on `FAIL` (Round 1 only):** `TESTS_REQUIRED: YES -> QA -> Dev -> Audit (Round 2, delta-only via previous_ref)`; `TESTS_REQUIRED: NO -> Dev -> Audit (Round 2, delta-only via previous_ref)`. Round 2 artifacts MUST include Root Cause / Gap Analysis. If `Critical`/`High` issues persist after Round 2, escalate to human decision instead of looping.
5. **Human Gate #2 — Post-Audit Visual Sign-Off:** Present `ARTIFACT_DIR/visual_testing_evidence.md` (compiled in Stage 3) for user visual approval before PR creation.
6. **Stage 5 — `Documentation & Pre-PR Closure` (`doc-agent`, `flash`):** Complete Section 6 checks before asking to commit/push.

## 5. Incidental Observations & Decoupled Hygiene

- Append cloud-vetted, actionable out-of-scope debt discovered in any stage to `OBSERVATIONS_FILE` (`{ "id": "OBS-<timestamp>-<hash>", "source_ticket": "<id>", "discovery_agent": "...", "observation": "...", "file": "path:line", "severity": "low|medium|high" }`).
- **Hybrid Threshold + Epic-Closure Triage Policy (Zero Per-Slice Tax):** Skip observation triage on Track S and intermediate Track L slices. Trigger `project-agent` (`flash`) for domain-grouped batch triage (dropping stale/duplicate/scoped entries, grouping related debt into cohesive GitHub issues, and resetting `OBSERVATIONS_FILE` to `[]`) when **ANY** of these triggers hold:
  1. **Track M closure** and `OBSERVATIONS_FILE` reaches `>= 5` entries (`observationsTriageThreshold` in `.agents/project.config.json`),
  2. **Track L Epic final closure** (`epic/<id>-*` merging to `main`) and `OBSERVATIONS_FILE` has `>= 1` entry, OR
  3. Any `high`-severity out-of-scope entry exists.
- **Zero Per-Ticket Hygiene Tax & Rule Expiry Tags ("Harness Rot" Prevention):** Do NOT run `orchestration-auditor` or full transcript mining on every ticket. Capture learnings on demand via `/learn` (or explicit user correction) and run `orchestration-auditor` plus a weekly `/schedule` safety-net triage for any `< 5` leftover observations sitting for > 7 days. Tag any model-specific workaround rule with `[EXPIRY: <model-or-condition>]` so `system-agent` can prune obsolete prompt rules as models improve.

## 6. Pre-PR Closure & Dual-Environment Operations Gate

Before requesting commit/push permission or running `gh pr create`, confirm all ticket-required manual/external prerequisites are complete and pass ALL checks below:
0. **Ticket Completion & Remaining Next Steps:**
   - Verify whether the ticket still has uncompleted local, manual, or external steps (e.g., CLI/tool installation, third-party dashboard/secret provisioning, manual verification, or environment cutovers) before treating the ticket as ready to commit.
   - If any ticket-scoped steps remain, **do not** prompt to commit or open a PR yet — output `## Next Steps to Complete Ticket` with exact commands/instructions so the user can complete and verify them first (unless the user explicitly asks to commit the code as-is).
1. **Upstream Rebase & In-Flight PR Scan:**
   - `git fetch origin main && git rev-list --count HEAD..origin/main`. If `> 0`, rebase on `origin/main` and re-run `pnpm pr-check` + E2E.
   - Run `gh pr list --state open`; inspect `gh pr diff <num>` on any PR touching shared files (`src/lib/billing/*`, `prisma/schema.prisma`) to prevent collisions.
2. **Local CI Gate & Dependency Parity:** Run `PR_CHECK_CMD` (`pnpm pr-check` / `node .agents/scripts/quiet-cli.mjs pr-check`: declared `package.json` dependency parity guard against phantom local hoisted packages, 0 lint errors/warnings, 0 `tsc` errors, 100% passing `pnpm test`). *Exception: For pure documentation/orchestration rule updates (`docs/**`, `*.md`, `.agents/**` docs without code changes), skip test runs (`pnpm test`) and run only `pnpm lint` / type-checking if relevant.*
3. **Production Data Integrity Check:** Confirm real DB models/constraints persist across page reload (`NODE_ENV === 'production'` path intact).
4. **Staging & Production Operations, Docs Parity & Mandatory Final Report:** Run `node .agents/scripts/quiet-cli.mjs docs-parity`, `node .agents/scripts/live-audit.mjs`, and `DRIFT_REPORT_CMD` (`pnpm run drift-report`) before writing the final reply, and confirm zero `[ACTION REQUIRED]` documentation or `docs/` parity gaps. EVERY ticket/feature implementation final response (never omitted, even for Track S/M single-chat runs) MUST include a mandatory `## Staging / Production Env Impact` section before concluding, explicitly reporting:
   - **DB migrations:** `prisma/schema.prisma` changes, or `None`
   - **Env vars / secrets:** both new `.env.example` keys AND any existing env vars / R2 / OAuth / webhook configs that the new code path now requires at runtime (with exact Staging Vercel / `.env.preview` vs Production VPS `.env` retrieval/CLI commands when applicable)
   - **Infra / external service / CORS / cron / queue changes:** explicit steps (Stripe, object storage, background queues, OAuth/DNS, CORS, cron), or `None — code-only deploy`
   - **Programmatic vs. manual execution:** for every required DB, env, or infra change, explicitly state whether it can be done programmatically (providing the exact CLI/API/migration commands); if it cannot be automated, provide clear step-by-step manual instructions to achieve it
   - **Exact Staging vs Production verification / smoke-test commands** (e.g. `node scripts/smoke-test.mjs https://app.example.com` and `https://app.example.com`, or exact endpoint/CLI checks)
   - **Persist to `docs/ops/DEPLOY_CHECKLIST.md`:** Whenever DB, env, or infra actions are required (not `None — code-only deploy`), append them as `- [ ] **#<id>** — <summary>` items under **Pre-Deploy** / **Post-Deploy** in `docs/ops/DEPLOY_CHECKLIST.md` (when present in the repo) before committing so they are tracked by `drift-report` until deployed. **Each checklist item MUST include detailed, self-contained nested steps** (exact programmatic CLI/SQL/SSH commands or step-by-step manual dashboard instructions, Staging vs. Production file paths/env keys, and verification commands — never a bare 1-line summary, and never generic `<placeholder>` URLs/tokens; use actual env-retrieval commands like `bws run -- ...`, `source .env`, or Keychain/secret-manager CLI lookups without committing secrets — avoid `vercel env pull` for secret values since Vercel masks them as `"[SENSITIVE]"`). Do NOT mutate live Staging/Production environments from an unmerged feature branch unless explicitly asked.
   - **Hard Rule:** If no staging/prod changes are needed, explicitly state `None — code-only deploy` rather than omitting the section.
5. **ZeroBurn (`../zeroburn`) Public Sync & Release Policy:**
   - **Strict Isolation:** Always keep public `zeroburn` orchestration strictly isolated from `<your-brand-name>`-specific product, tier, brand, doc-slug, and internal infrastructure terms via `export-public-orchestrator.mjs` (`sanitizePublicContent()` + fail-closed `BUSINESS_LEAK_REGEX`).
   - **Bump, Export & Release (with Mandatory README Review):** Whenever a branch updates any file under `.agents/**` (`git diff --name-only origin/main...HEAD -- .agents`):
     - Check and update `PUBLIC_README` in `export-public-orchestrator.mjs` if new features, architectural mechanisms, or workflows were introduced.
     - Bump `ZEROBURN_VERSION` + `PUBLIC_CHANGELOG` in `export-public-orchestrator.mjs` (plus `plugin.json`, `project.config.json`, `project.config.example.json`, and script fallbacks).
     - Run `EXPORT_ORCHESTRATOR_CMD` (`node .agents/scripts/export-public-orchestrator.mjs ../zeroburn`).
     - Push feature branch, open PR, merge, and tag/release `v<ZEROBURN_VERSION>` in `../zeroburn` (`gh release create v<VERSION> --notes "..."`).
   - **Permission / Sandbox Boundary:** Operations on `../zeroburn` outside this workspace require explicit user permission (`BypassSandbox: true`); if sandbox blocks access to `../zeroburn`, report clearly so the coordinator can run the `../zeroburn` export, push, merge, and release with user approval.
