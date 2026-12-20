---
name: issue-groomer
description: >-
  Grooms the GitHub backlog against recent merged PRs, live code, and project docs;
  separates ready-to-build work from PM decisions and external blockers; and
  recommends the next 1 to 4 issues to work on.
---

# Issue Groomer
<!-- skill-version: 1.1 -->

Audit the GitHub backlog against live code, recent PRs, and project docs; keep backlog status honest; and recommend the next 1 to 4 highest-leverage issues to tackle next.

## Mode and guardrails

- **Read-only by default:** Never edit runtime code or close/relabel GitHub issues unless the PM explicitly approves cleanup actions.
- **Privacy and public-project boundary (`AGENTS.md`):** Never expose secrets, tokens, employer references, internal materials, customer data, proprietary examples, screenshots, raw user page content or PII, input values, keystroke content, or stored cursor paths.
- **Tool-agnostic execution:** Use standard `gh`, `git`, and repo files.

## Workflow

1. **Goal / Milestone Anchor (always start here):**
   - Read `AGENTS.md`, `README.md`, and any active plan, scope, or design docs under `docs/`.
   - Open every grooming readout with a 2-line **Goal / Milestone Check**: state the single current experiment milestone or product question we are proving right now, and how candidate picks move us closer to it.
2. **Recent Drift and Debt Check:**
   - Inspect the last 3 to 5 merged PRs (`gh pr list --state merged --limit 5 --json number,title,mergedAt,url`).
   - Check whether recent merges left behind doc drift (`README.md` or `docs/` out of sync with code), missing automated or browser tests, missing CI wiring for newly added code, or brittle duplicated code.
   - Surface any findings under **Missing gaps / debt** so cleanup is prioritized alongside features before complexity compounds.
3. **Two-tier backlog scan:**
   - **Tier 1 (all open issues):** Run `gh issue list --state open --limit 100 --json number,title,labels,updatedAt` to inspect titles, labels, and recency without overflowing context.
   - **Tier 2 (deep read on relevant issues):** Run `gh issue view <N> --json title,body,comments` only on active candidates, recently updated issues, and issues potentially unblocked by recent PRs. Skip deep reads of parked or `Later` issues unless the PM asks for a **full backlog sweep**.
4. **Live-code and lead-time verification:**
   - Check active candidates against current code and tests (when present) before calling any issue ready.
   - Check whether each candidate touches a `High`-risk seam defined in `docs/workflow/review-tiers.md` (privacy, PII-redaction, capture-boundary, or outbound network invariants; extension permissions/scope/single-tab isolation; non-intervention guarantee; public personal-project boundary; or CI/agent safeguards).
   - Separate issues cleanly into:
     - **Ready to build:** Clear observable acceptance criteria, explicit non-goals, and no unstated UX forks.
     - **Needs shaping / PM decision:** Ambiguous criteria, missing edge-case decisions, unresolved product tradeoffs, or structural UI and flow changes that need a visual prototype before coding.
     - **Blocked on external gates:** Waiting on external approvals, browser API constraints, or outside verification.
     - **Stale / Superseded / Overlapping:** Candidates to close or consolidate.
5. **Rank the Top 1 to 4 Picks:**
   - Score by unblocking power, signal-to-effort, active friction, and parallel safety.
   - Explicitly flag which picks touch disjoint areas (safe to parallelize later) vs which share files or sequence dependencies.
6. **Produce crisp execution handoff briefs:**
   - For each top pick, list: issue `#N`, why now, exact acceptance criteria and non-goals, expected review tier (`Light`, `Standard`, or `High` per `docs/workflow/review-tiers.md`), key docs/files to read, and a required **sizing call** with a one-line rationale choosing exactly one of:
     - **Skip shaping (small fix):** Isolated bug, copy edit, or bounded logic fix with clear acceptance criteria and no UX or layout fork; go straight to `issue-builder`.
     - **5-minute text shaping:** Medium behavior change, new state rule, or unclear edge cases where locking 3 to 5 product questions, numbered acceptance criteria, and non-goals in text resolves all ambiguity before coding.
     - **Visual prototype first:** Structural user-facing layout, launcher or help-panel design, interaction, or multi-screen flow change where a clickable HTML prototype or visual design should be reviewed and locked with the PM before invoking `issue-builder`.
