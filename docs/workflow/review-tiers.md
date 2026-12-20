# Risk-Based PR Review Tiers

This file defines `Light`, `Standard`, and `High` risk review rules for `task-pulse`. Existing safety guardrails remain in force at every tier: no tier bypasses required CI checks, weakens test integrity rules, or authorizes auto-merge.

## Review tiers and routing

| Tier | When it applies | Reviewer & effort | Evidence required | What to skip |
| --- | --- | --- | --- | --- |
| **Light** | Copy, formatting, comments, or docs that do not change runtime behavior, permissions, privacy or opt-in disclosure copy, data handling, safeguard tests, CI workflows, or agent instructions | **Google Gemini Neon** (`medium` or `high`, different family from builder) | Green `Task Pulse CI` on the exact PR head plus a quick independent diff check (privacy, public-project boundary, scope, no accidental code or rule edits) | Local suite reruns, full evidence table, and browser exploration |
| **Standard** | Reversible product behavior, launcher or help-panel display styling, synthetic page test fixtures without new capture scope, or non-sensitive state logic that does not touch privacy, PII-redaction, or capture-boundary invariants, extension permissions, non-intervention, or safeguard rules | **Google Gemini Neon** (`high`, different family from builder) | Green `Task Pulse CI` on the exact PR head, anti-anchoring requirement check against the issue, changed-test diff audit plus builder red-then-green proof, and verification of intended behavior plus one realistic failure path (run a targeted local check only if CI leaves a gap) | Duplicate local runs of passing CI suites and manual code mutation sweeps |
| **High** | Any Task Pulse high-risk trigger listed below, or changes to review, CI, or agent safeguards themselves (including altering or weakening safeguard tests) | **Round 1 default:** **OpenAI Astra 6.3** (`medium`), scoped to sensitive seams and acceptance criteria.<br>**Round 1 escalation:** **OpenAI Astra 6.3** (`high`) only for complex privacy/capture-boundary architecture, extension permissions, single-tab isolation, or unresolved cross-cutting risks.<br>**Round 2 follow-up:** Same reviewing family (`medium`), or **Google Gemini Neon** (`high`) only when Astra quota is tight and fixes are surgical without touching a safeguard seam | Green `Task Pulse CI` on the exact PR head, anti-anchoring check, changed-test integrity inspection, targeted independent synthetic-data probe on the sensitive seam where mocks or CI leave a gap, and applicable PM 2-minute live check. Cap manual mutation testing to 1 to 2 highest-risk invariants in Round 1 only, and only if builder proof is missing or weak | Duplicate local runs of passing CI suites, auditing unrelated CSS or layout code, and fresh full-PR re-audits in Round 2 |

Note: If a PR was built by Gemini (for example, a setup or maintenance PR) or OpenAI, pick a reviewer from a different vendor family so review is always cross-vendor.

## Task Pulse-specific `High`-risk triggers

Always classify a PR as `High` if it touches any of these areas:

1. **Privacy, PII-redaction, and capture-boundary invariants:** Any code, extractor, redactor, listener, logger, state model, or fixture touching DOM reading, structural UI-label extraction, PII scrubbing, form/validation observation, mouse features, memory/storage, or outbound network calls (including any future Option 1B opt-in LLM path) that could capture, leak, or persist screenshots, PII, user-entered input values, keystroke content, raw body data, cursor paths, or analytics/telemetry uploads.
2. **Chrome extension permissions and scope boundaries:** `manifest.json` permissions, host permissions, content-script injection, opt-in start/stop gating, single-tab isolation, or discarding session state when observation ends.
3. **Non-intervention guarantee:** Any launcher, help-panel, or page-interaction code that could click, submit, edit inputs, or interfere with the host page or native form validation.
4. **Public personal-project boundary:** Any fixtures, examples, screenshots, or docs that risk leaking employer references, internal materials, customer data, proprietary examples, or secrets into this public repository.
5. **Safeguards and process rules:** CI workflows (`.github/workflows/`), agent skills (`.agents/skills/`), workflow routing or tier docs (`docs/workflow/`), `AGENTS.md`, `CLAUDE.md`, user-facing privacy or opt-in disclosure wording, or altering/weakening safeguard tests.

## Classification and splitting rules

- **Declare tier and builder model:** The PR author proposes the tier and records `Builder model` in `.github/pull_request_template.md`. The reviewer verifies cross-vendor independence and may raise the tier.
- **Err toward safety or split:** Use the higher tier when uncertain or when changes mix tiers. Better yet, split mixed-risk PRs along risk boundaries (separate sensitive capture or permission logic from unrelated styling, docs, or polish).
- **No false `Light` edits:** Changes to CI workflows, agent skills or routing docs, test assertions on safeguards, or privacy/opt-in disclosure wording are never `Light`.

## Required CI checks

- `Task Pulse CI` (`.github/workflows/ci.yml`) runs on every pull request and push to `main`.
- Today it validates the workflow harness (required root and workflow files, `@AGENTS.md` import, PR template sections, skill frontmatter and version comments, relative skill discovery symlinks, and vendor-agnostic skill files) and runs unit tests for the review gate (`.github/scripts/review-gate.test.mjs`).
- `Cross-Vendor Review Gate` (`.github/workflows/review-gate.yml`) keeps `required_approving_review_count` at `0` for solo-maintainer merges while blocking merges via commit status:
  - **Auto-pass:** PRs where every changed file (including old filenames on renames) is an ordinary Markdown file under `docs/` outside `docs/workflow/`.
  - **Review required:** `README.md`, runtime code, extension manifest, build config, test files, `.github/`, `.agents/`, `.claude/`, `AGENTS.md`, `CLAUDE.md`, `docs/workflow/`, and any other file path. The gate passes only when the latest qualifying decision ordered by edit (`updated_at`) or creation (`created_at`) time for the exact PR head SHA (full SHA or 7+ hex prefix) is either a cross-vendor `pr-reviewer` comment (`**Tier:** ... | **Round:** ... | **Reviewed SHA:** <sha> | **Reviewer:** <model> (<effort>)`, with parenthesized effort required) with verdict `Merge`, or an explicit PM disposition comment (`**PM Disposition** | **SHA:** <sha>`).
  - Runs using default-branch scripts only (`pull_request_target` and `issue_comment`), so fork PRs also receive statuses safely without executing PR head code.
  - If `Builder model` is missing, unrecognized, or names multiple vendor families, the gate fails closed until the PR description is updated.
- When the first extension code and automated tests are added, extend `.github/workflows/ci.yml` in that same PR to run the build, unit, and browser test suites (while keeping harness checks fast for docs-only PRs).

## Blocker bar, two-round cap, and explicit disposition

1. **Blocker bar:** Block only on:
   - a failed numbered acceptance criterion,
   - a regression worse than `main`,
   - a realistic privacy, PII-redaction, capture-boundary, opt-in/single-tab isolation, non-intervention, data-loss, or public-project leakage failure in normal use, or
   - missing evidence for a material risk.

   Put polish items and rare pre-existing `main` edge cases (especially on synthetic local form fixtures) under **Minor notes** with follow-up issue suggestions.

2. **Actionable blockers:** Every blocker must state the user consequence, the observed or simulated evidence, and how to verify the fix.

3. **Two-round operational cap (no automatic Round 3):**
   - **Round 1:** One consolidated review focused on material risks.
   - **Round 2:** Carry forward verified Round 1 evidence. Inspect only fixed blockers, the incremental diff since Round 1, and (for `High` risk) one neighboring failure scenario. Widen only if the fix redesigned a core safeguard.
   - **Exit after Round 2:** If still blocked because the underlying approach keeps failing, return the change to Shaping or split the PR. If all Round 1 blockers passed and only narrow, bounded edge cases remain, record an **explicit PM disposition** comment on the PR starting with `**PM Disposition** | **SHA:** <head-sha>` (naming each open finding, why it is accepted or deferred, and its follow-up issue number) before merging. Never merge over an unaddressed `Fix First` verdict without an explicit disposition.

## Calibration check (first 10 PRs)

Treat the first 10 PRs under this rubric as a calibration run:

- **Track per PR:** Tier, builder model, reviewer model and effort, review rounds, active review minutes separately from quota-wait time, attributable usage where visible (otherwise `unknown`), unique material findings by round, explicit dispositions, and any post-merge regressions over a consistent 1-week observation window.
- **Midpoint check at PR 5 of 10:** Check whether strict reviewer (Astra) usage dropped meaningfully (aim for 30 to 60% savings on comparable PRs) without losing real bug catches. Pause and adjust routing immediately at PR 5 if savings are negligible.
- **Immediate stop tripwires:**
  1. Any post-merge privacy, PII-redaction, capture-boundary, opt-in/single-tab isolation, non-intervention, or public-project leakage regression plausibly linked to reduced review.
  2. Any merged PR where deleted, skipped, or weakened tests slipped past a `Light` or `Standard` review.
