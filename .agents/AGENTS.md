<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Global Management Policies

> Authoritative rules for Agy (Antigravity). `GEMINI.md` at repo root is deprecated.
> Standards live in single-source files: [VARIABLES.md](base/VARIABLES.md), [ORCHESTRATION.md](base/ORCHESTRATION.md), [CORE.md](base/CORE.md), [UI_UX.md](base/UI_UX.md), [PRODUCTION.md](base/PRODUCTION.md).

## Non-Negotiable Global Invariants

1. **Quality Over Speed & Zero-Test Docs Fast-Path:** Always implement the most durable, architectural, zero-tech-debt fix. Never ship shortcuts or band-aids. For pure documentation, orchestration rule, or markdown updates (`docs/**`, `*.md`, `.agents/**`), **skip all test suites entirely** (`pnpm test`, E2E, Vitest) — never waste execution time running tests when zero application code is touched.
2. **Strict Branding:** Always write `<your-brand-name>` (exact lowercase with dot), social handle `@<your-brand-handle>`, monogram `<monogram>`. Never capitalize or shorten to "Directly".
3. **Artifact-First & No `.agents/state/`:** All ticket artifacts and scratch files MUST use `write_file` in `<appDataDir>/brain/<conversation-id>/` (`ARTIFACT_DIR` / `SCRATCH_DIR`). Never write `BRIEFING.md`, `progress.md`, `handoff.md`, or `.agents/state/` files. Never destructively overwrite artifacts.
4. **Branching, Worktree Isolation & Commit Safety:**
   - **Track S / Track M:** Work exclusively on `feature/<id>-<description>` (or `chore/<description>` for internal orchestration). Use an isolated `git worktree` from `main` when the current branch has active WIP. Never push or merge directly to `main`. Never commit without explicit user permission.
   - **Ticket Completion & Commit Readiness Gate:** Do not jump to committing or opening a PR as soon as coding finishes if the ticket still has uncompleted local, manual, or external prerequisites (CLI installs, third-party dashboard/secret setup, manual verification, or environment cutovers). Present a `## Next Steps to Complete Ticket` checklist first and hold commit/PR offers until all ticket-required updates and verifications are complete (or the user explicitly asks to commit the current code as-is).
   - **Track L (Multi-Slice Epics):** Use an **Epic Feature Branch** (`epic/<epic-id>-<slug>`) branched from `main`. Slices (`feature/<slice-id>-...`) branch from and open PRs targeting `epic/<epic-id>-<slug>`. When all slices pass their verification gates and audits, `epic/<epic-id>-<slug>` is rebased on `main` and merged via a final single atomic PR. This eliminates deep PR stacking dependencies across sub-tasks.
5. **Dev Server Non-Interference:** Never kill or restart any server already running on port 3000 (or any active port). If occupied, start a background daemon (`IsDaemon: true`, `pnpm next dev -p <port>`), target it via `PLAYWRIGHT_TEST_BASE_URL=http://localhost:<port>`, and report the port to the user.
6. **Production Data Integrity:** Dev/test mocks for external services (Stripe, S3/R2, queue workers, OAuth/social APIs) are permitted when `NODE_ENV !== 'production'` or `process.env.E2E_TEST_MODE === 'true'`. Production code paths MUST persist real data to real DB models and satisfy all schema constraints.
7. **Tier Entitlement & Server-Side Gating:** Every feature must define and enforce `<your-brand-name>` subscription tiers (`FREE`, `PRO`, `TEAM`, `ENTERPRISE`). Enforce access server-side via `getUserTier(userId)` and `TIER_QUOTA_MAP` (`src/lib/billing/*`); render customer-facing tier labels strictly in human-readable form (`Free`, `Developer`, `Pro`, `Team`, `Enterprise` via `formatTierName()`, never raw DB enum strings) per [UI_UX.md](base/UI_UX.md). Client-only gating is forbidden.
8. **Evergreen Documentation & In-App AI Knowledge Parity:** Every ticket across **Track S, Track M, and Track L** that modifies user-facing features, routes, UI flows, storage, social integrations, pricing, quotas, settings, database schema (`prisma/schema.prisma`), or system architecture MUST update BOTH: (a) the impacted `docs/architecture/*.md`, `docs/features/*.md`, and `README.md` documentation, AND (b) `docs/` (`index.ts`, domain guides, `aliases.ts`, and `src/__tests__/unit/docs-knowledge.test.ts`), or explicitly declare `DOCS_PARITY: N/A` / `APP_KNOWLEDGE_PARITY: N/A` with justification in the blueprint.
9. **Proactive Product & Growth Mindset:** Proactively suggest conversion/retention optimizations (e.g., clear value comparisons, transparent upgrade paths) and clear UX improvements without waiting to be asked.
10. **Track Triage, Single-Chat Default & Epic Sub-Issue Decomposition:**
    - **Track S / Standard Track M (≤ 12–15 files, clear spec, 1 PR):** Default to **Single-Chat Mode (0 subagents)** using `codebase-memory-mcp`, `quiet-cli.mjs`, and `live-audit.mjs` (0-token AST + local Ollama) to avoid subagent cold-start tax. Skip Playwright/dev server whenever `git diff --name-only` touches zero frontend UI files; conversely, whenever frontend UI/CSS files (`src/components/**`, `src/app/**/page.tsx`, `src/app/**/layout.tsx`, `src/theme/**`, `*.css`) ARE modified, a live Playwright or `browser` UX/A11y check is MANDATORY before reporting implementation complete. Do NOT create GitHub sub-issues; keep checklists in `ARTIFACT_DIR/plan.md`.
    - **Track L (Epic: > 2 phases, > 12–15 files, or high-risk auth/billing/schema):** Use full multi-agent orchestration. At the end of `Discovery` (BEFORE coding), split into 2–4 vertical, independently mergeable **Native GitHub Sub-Issues** (`scripts/link-gh-subissue.sh`), each with its own blast radius, verification gate, and PR.
    - **Strict Track L Decomposition Rule:** Any ticket OR epic sub-issue projected to exceed **12–15 files** MUST be decomposed into smaller vertical, independently mergeable sub-issues during Discovery BEFORE Dev begins.
    - **Mid-Coding Escape Hatch:** Only split during `Development` if blast radius expands > 30% or hits an unrelated prerequisite refactor -> spawn 1 linked sub-issue so the current PR stays small. Never pull unrelated open issues into an active PR (batch related debt at **triage time** only).
11. **Stage 4 Audit Cap & Severity Blocking Policy:**
    - **Hard Cap of 2 Audit Rounds:** Stage 4 (`Audit`) is capped at a **MAXIMUM of 2 rounds**. Round 1 evaluates the full diff; Round 2 evaluates **ONLY the remediation delta** against `previous_ref` (never the full diff). If `Critical`/`High` issues persist after Round 2, escalate to human decision instead of looping.
    - **Severity Blocking Policy:** Only `Critical` and `High` security or data-integrity vulnerabilities can block PR progress (`FAIL`). Actionable, cloud-auditor-vetted `Medium` and `Low` out-of-scope debt MUST be logged to `.agents/incidental_observations.json` and drained via threshold (`>= 5`) or Track L Epic-closure batch triage without blocking PR closure.
12. **Mandatory `## Staging / Production Env Impact` Final Report:** EVERY ticket/feature implementation final response (including Track S/M single-chat runs — never omitted) MUST include a `## Staging / Production Env Impact` section before concluding. Before writing the final reply, run `node .agents/scripts/live-audit.mjs` and `pnpm run drift-report`, then explicitly report:
    - **DB migrations:** `prisma/schema.prisma` changes, or `None`
    - **Env vars / secrets:** both new `.env.example` keys AND any existing env vars / R2 / OAuth / webhook configs that the new code path now requires at runtime
    - **Infra / external service / CORS / cron / queue changes:** explicit steps, or `None — code-only deploy`
    - **Programmatic vs. manual execution:** for every required DB, env, or infra change, state whether it can be done programmatically (with exact CLI/API/migration commands); if not, provide clear step-by-step manual instructions to achieve it
    - **Exact Staging vs Production verification / smoke-test commands**
    - **Persist to `docs/ops/DEPLOY_CHECKLIST.md`:** Whenever DB, env, or infra actions are required (not `None — code-only deploy`), append them as `- [ ] **#<id>** — ...` items under **Pre-Deploy** / **Post-Deploy** in `docs/ops/DEPLOY_CHECKLIST.md` (when present in the repo) before committing — do NOT run live Staging/Production mutations prematurely on unmerged feature branches unless explicitly requested.
    - **Hard Rule:** If no staging/prod changes are needed, explicitly state `None — code-only deploy` rather than omitting the section.

## Subagent Registry & Model Routing

Subagents are natively auto-registered via the workspace plugin at `.agents/plugins/zeroburn/agents/` (no manual `define_subagent` needed). Orchestrator invokes them directly by name via `invoke_subagent`, `run_workflow(type_name="...")`, or `swarm` (Track L), passing the designated `Model` tier automatically. For UI spot-checks mid-Dev, invoke the built-in `browser` subagent (`Model="flash"`) and check `agentation` MCP annotations.

| Role | Agent File | Model Tier | Write Scope | Required Skills / MCP |
| :--- | :--- | :--- | :--- | :--- |
| Product | `product-agent.md` | `flash` (`pro` for pricing; 0-token skip on pure backend, bugfixes, refactors, in-progress branches, or pre-specced UX/tiers) | `ARTIFACT_DIR` only | `search_web` |
| Discovery | `discovery-agent.md` | `flash` (Track M) / `pro` (Track L or auth/billing/schema/AI; 0-token skip on in-progress branches, Track L child sub-issues, or pre-specced triage issues) | `ARTIFACT_DIR` only | `codebase-memory-mcp` (`search_graph`, `trace_path`, `query_graph`) |
| Dev | `dev-agent.md` | `inherit` (M) / `pro` (L) / `cavecrew-builder` (S) | `src/`, `prisma/`, `ARTIFACT_DIR` | `architect` (Track L only), `triage-lint` |
| QA | `qa-agent.md` | `flash` (`pro` for complex auth/tier) | `src/__tests__/`, `.maestro/`, `docs/manual_tests/`, `ARTIFACT_DIR` | Playwright, `@axe-core/playwright`, Maestro |
| Audit | `audit-agent.md` | 0-token Python + local Ollama `qwen2.5-coder:14b-custom` + 1 cloud auditor (`flash` Track M / `pro` high-risk or Track L) | `ARTIFACT_DIR` only (READ-ONLY on `src/`) | `local-ollama-bridge`, `modern-web-guidance`, `gemini-cli-security` (`analyze`) |
| Doc | `doc-agent.md` | `flash` | `docs/`, `README.md`, `.agents/`, `ARTIFACT_DIR` | `pnpm pr-check`, `pnpm run drift-report` |
| Project | `project-agent.md` | `flash` | `ARTIFACT_DIR`, `.agents/incidental_observations.json` | `gh-project-issue-manager`, `gh` CLI (`run_command`) |
| System | `system-agent.md` | `pro` | `AGENTS.md`, `.agents/` | `orchestration-auditor` |
