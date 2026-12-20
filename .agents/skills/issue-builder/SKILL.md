---
name: issue-builder
description: >-
  Executes one GitHub issue on a clean branch or isolated worktree into a single
  reviewable PR, enforcing pre-flight acceptance checks, red-then-green tests,
  doc sync, and a plain-English PM verification walkthrough.
---

# Issue Builder
<!-- skill-version: 1.1 -->

Turn one shaped GitHub issue (`#N`) into one clean branch and one reviewable PR for a non-technical PM who will never review code line by line.

## Core guardrails

- **One issue, one branch, one PR:** Keep changes focused on `#N`. Do not bundle unrelated cleanups or unrequested features. Split PRs along risk boundaries where practical (avoid bundling privacy, capture-boundary, permission, single-tab isolation, or non-intervention changes with unrelated styling or copy edits).
- **Repo architecture guardrails (`AGENTS.md`):** Respect every constraint in `AGENTS.md` (do not add runtime dependencies without explicit PM approval; keep the workflow harness portable and clean).
- **Task Pulse safety and privacy rules:**
  - Observe and guide only: never click, submit, edit inputs, or interfere with the host page or native validation.
  - Keep Milestone 1 focused on page-level context-aware on-demand help (100% on-device via Option 1A, zero network calls); leave Milestone 2 snag nudges and Option 1B scrubbed-LLM deferred until explicitly unlocked.
  - Keep observation opt-in, on-device, and limited to the single tab where the user starts it; keep only structural UI labels and coarse state counts in memory, and discard session state when observation ends.
  - Never capture or store screenshots, user-entered input values, keystroke content, raw body or customer PII, or stored cursor paths, and never send analytics or telemetry uploads.
  - Use synthetic examples and fixtures only. Never commit secrets, tokens, employer references, internal materials, customer data, or proprietary examples.
- **Never auto-merge or push directly to `main`:** Open the PR and leave it open for independent cross-vendor review and PM verification.

## Workflow

1. **Pre-flight Gate (mandatory before editing any file):**
   - Read the issue (`gh issue view <N> --json title,body,comments`), `AGENTS.md`, `README.md`, and any relevant docs under `docs/`.
   - Check that numbered, observable acceptance criteria ("when I do X, I see Y") and explicit **Non-goals** exist.
   - **Stop and ask the PM** before writing code if acceptance criteria are missing or ambiguous on a non-trivial task, or if implementation reveals a materially different UX/product fork.
   - **Visual design check:** If a non-trivial issue reshapes the launcher, help panel, user-facing layout, or multi-step flow and no agreed prototype or visual design is linked in the issue or under `docs/design/`, stop and ask the PM whether to lock a quick HTML or visual prototype first instead of guessing the UI in code.
   - **Locked contract:** Never silently edit, weaken, or reinterpret acceptance criteria, and obey **Non-goals** strictly.
2. **Branch and Implementation:**
   - Start from a clean, up-to-date default branch (`main`, or an isolated worktree) for `#N`.
   - Keep code clean, small, and aligned with existing repo patterns.
   - Update `README.md`, `AGENTS.md`, or relevant `docs/` files in the same PR whenever scope, design decisions, or verification commands change (including wiring new runtime test commands into `.github/workflows/ci.yml` when the first extension code lands).
3. **Red-then-Green Test Proof:**
   - Once runtime code and automated tests exist, write or update tests covering the requested behavior and key edge cases (including mouse and keyboard paths and native validation rejection where relevant).
   - Confirm the new or updated test **fails against prior behavior (red)** and **passes after your change (green)**. Capture that proof for the PR description.
   - Never delete, skip, or weaken existing assertions just to make tests pass. If an existing test genuinely must change due to revised requirements, document the reason explicitly.
   - For docs-only or workflow-harness-only PRs (before runtime tests exist), run the harness validation checks defined in `.github/workflows/ci.yml` and record exact results instead of inventing fake unit tests.
4. **Local Verification Suite:**
   - Run the workflow harness checks from `.github/workflows/ci.yml` whenever root instructions, skills, workflow docs, PR templates, or CI config change.
   - Run the repository's required unit/integration tests once added.
   - Run browser/end-to-end checks whenever extension, launcher, or help-panel behavior changed (covering mouse and keyboard flows, PII redaction, and native validation where applicable).
5. **Open the PR using `.github/pull_request_template.md`:**
   - Re-read your full diff (`git diff main...HEAD`, substituting the repo's default branch if different) before writing the PR body so every claim matches what actually shipped.
   - Fill out all required sections cleanly in plain English:
     - `What changed` (including `Closes #N` when linked to an issue, `Proposed review tier` per `docs/workflow/review-tiers.md`, and `Builder model`).
     - `Product context` (~150 words: User problem, Options considered, Why this one, What we learned; no secrets, employer references, or private data).
     - `Assumptions I made` (list every smaller judgment call made without interrupting the PM, or write `None`).
     - `Verification` (commands run, exact pass counts, and red-then-green proof where applicable).
     - `How to check this yourself` (a 2-minute plain-English walkthrough with exact clicks or checks for the PM).
   - Confirm the required automated GitHub Actions job `Task Pulse CI` (`.github/workflows/ci.yml`) passes cleanly on the PR head, then hand the PR over for independent review.
