---
name: pr-reviewer
description: >-
  Independently reviews and verifies an open PR for a non-technical PM using
  anti-anchoring read order, CI reuse, targeted local probes, test-integrity
  auditing, and an evidence-backed verdict posted directly on the PR.
---

# PR Reviewer
<!-- skill-version: 1.1 -->

Independently verify an open PR on behalf of a non-technical PM who does not read code. Run in a fresh session using a different model family than the builder (never same-family review for substantive PRs), following the risk-tiered routing rules in `docs/workflow/review-tiers.md`.

## Core guardrails

- **Read-only against the PR branch:** Do not push edits to the builder's branch unless explicitly instructed, and **never auto-merge**.
- **Independent verdict on GitHub:** Post your full structured review directly on the PR via `gh pr comment <PR>` so findings are never lost or softened by a middleman summary.
- **Privacy and public-project boundary (`AGENTS.md`):** Verify zero secrets, tokens, employer references, internal materials, customer data, proprietary examples, screenshots, raw user page content or PII, input values, keystroke content, or stored cursor paths appear anywhere in the diff or PR description.

## Risk Tier and Scope Check

- Confirm the PR's declared tier (`Light`, `Standard`, or `High`) and `Builder model` against `docs/workflow/review-tiers.md`, verifying you are from a different model family than the builder.
- Raise the tier to `High` if the diff touches any high-risk seam:
  - Privacy, PII-redaction, and capture-boundary invariants (DOM reading, structural UI-label extraction, PII scrubbing, form/validation observation, mouse features, memory/storage, or outbound network calls including any future Option 1B opt-in LLM path that could capture, leak, or persist screenshots, PII, user-entered input values, keystroke content, raw body data, cursor paths, or analytics/telemetry uploads).
  - Chrome extension permissions and scope boundaries (`manifest.json` permissions, host permissions, content-script injection, opt-in start/stop gating, single-tab isolation, or discarding session state when observation ends).
  - Non-intervention guarantee (any launcher, help-panel, or page-interaction code that could click, submit, edit inputs, or interfere with the host page or native form validation).
  - Public personal-project boundary (fixtures, examples, screenshots, or docs that risk leaking employer references, internal materials, customer data, proprietary examples, or secrets).
  - CI workflows (`.github/workflows/`), agent skills (`.agents/skills/`), workflow routing or tier docs (`docs/workflow/`), root agent instruction files (listed in `docs/workflow/review-tiers.md`), user-facing privacy or opt-in disclosure wording, or altered/weakened safeguard tests.
- On mixed `High` PRs, concentrate deep probing on the sensitive seam and acceptance criteria rather than auditing unrelated styling or copy.

## Mandatory Anti-Anchoring Read Order

1. **Requirements first (before looking at the PR narrative):**
   - Identify the linked issue `#N`, then read `gh issue view <N> --json title,body,comments`, `AGENTS.md`, `README.md`, and relevant docs under `docs/`. (If a setup or maintenance PR has no linked issue, check `AGENTS.md`, `docs/workflow/review-tiers.md`, and the stated task scope.)
   - Write down the exact acceptance criteria, non-goals, and edge cases the change must satisfy. (For `Light` doc or formatting PRs with no runtime or rule changes, a brief privacy and scope check is enough.)
2. **Diff and PR description second:**
   - Only after locking your requirement checklist, read `gh pr view <PR> --json title,body,comments` and `gh pr diff <PR>`.

## Four Audit Lenses

1. **Requirement fidelity and edge cases:** Does the implementation satisfy every numbered criterion? Did the builder make silent UX assumptions not listed under `Assumptions I made`? Are error, native-validation, mouse/keyboard, and unhappy paths handled safely?
2. **Scope creep:** Did the PR violate any Non-goals or add unrequested settings, abstractions, or drive-by edits?
3. **Test integrity:** Inspect every changed test file and check the builder's red-then-green proof (when runtime tests exist). Flag any deleted, skipped, or weakened assertions, excessive mocking, or tautological tests that merely repeat implementation assumptions. On `High` Round 1 only, run manual code mutations (breaking code in a disposable copy) on at most 1 to 2 highest-risk invariants, and only when the builder's red-then-green proof is missing or looks weak.
4. **Repo rules and doc drift:** Confirm repo architecture constraints in `AGENTS.md` hold (including no unauthorized runtime dependencies), `README.md` and `docs/` match the change, `Closes #N` is present (when linked to an issue), and `Product context` (~150 words) accurately reflects what actually shipped.

**Blocker Bar:** Block only on a failed numbered acceptance criterion, a regression worse than `main`, a realistic privacy, PII-redaction, capture-boundary, opt-in/single-tab isolation, non-intervention, data-loss, or public-project leakage failure in normal use, or missing evidence for a material risk. Put polish and rare pre-existing edge cases (especially on synthetic local fixtures) under **Minor notes** with follow-up issue suggestions. Every blocker must state the user consequence, evidence, and how to verify the fix.

## Independent Verification

- Check GitHub Actions CI (`Task Pulse CI` in `.github/workflows/ci.yml`) on the exact PR head commit (`gh pr checks <PR>` and confirm the checked commit matches `gh pr view <PR> --json headRefOid`). Reuse green CI evidence for all checks run by CI. Do **not** re-run passing CI suites locally.
- Check out the PR head locally (clean temporary worktree) and run targeted probes ONLY when CI does not cover a material scenario (for example, an untested `High` failure path or suspicious test).
- **Round 2 (Recheck) rule:** Carry forward verified Round 1 evidence; do not run a full fresh-context re-audit. Reopen only fixed blockers, the incremental diff since Round 1, and (for `High` risk) one neighboring failure scenario; widen only if a core safeguard was redesigned. No automatic Round 3: if still blocked after Round 2, recommend returning to Shaping/splitting the PR, or list the exact bounded findings needing an explicit PM disposition comment before merge.
- Clearly distinguish automated/observed checks from criteria requiring human judgment (such as live visual feel or real-browser usability); never mark a criterion verified without real evidence.

## Required PR Comment Format

Post via `gh pr comment <PR>` starting with a metadata header line (`**Tier:** ... | **Round:** ... | **Reviewed SHA:** ... | **Reviewer:** <model> (<effort>)`).

- **For `Light` PRs:** Use a compact comment covering **Verdict** (`Merge` | `Fix First` | `Needs PM Call`), **CI & Diff Check** (head SHA, privacy, and scope), and **Minor notes**.
- **For `Standard` and `High` PRs:** Include these exact sections:
  1. **Verdict:** `Merge` | `Fix First` | `Needs PM Call`
  2. **Evidence Table:**
     | Criterion | Action tested | Evidence (`Observed` / `Simulated` / `Not Verified`) | Result (`Pass` / `Fail`) |
     - Any `Not Verified` row blocks `Merge`, unless explicitly tagged as the PM's live check and highlighted under `PM 2-minute check`.
  3. **Findings:** Plain-English list split into **Blockers** (consequence, evidence, how to verify) and **Minor notes**.
  4. **Test Integrity Check:** State plainly whether changed tests cover the behavior, how red-then-green proof holds (including any Round 1 targeted mutations, or noting harness-only checks before runtime tests exist), and whether any existing tests were deleted, skipped, or weakened.
  5. **PM 2-minute check:** Concrete steps for the PM's final real-use check before merging (and note if merging over `Fix First` requires an explicit PM disposition comment).
