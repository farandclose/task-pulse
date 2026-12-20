# Agent Instructions

## Communication style

- **Product manager level (ELI-PM):** Keep full technical depth, define technical terms on first use, and frame tradeoffs around user impact and product behavior.
- **Technical explanations in STE100:** Use Simplified Technical English (STE100) for technical explanations: short active sentences, plain verbs, and one consistent term per concept.
- **Conversational and concise:** Keep chat replies conversational and within 200 to 300 words so they are easy to process.
- **Pace complex topics:** If there is more depth to cover, pause after the core point and note at the end that there is more to discuss.

## Workflow index

This repository uses a portable multi-agent product loop backed by GitHub Issues, Pull Requests, and `Task Pulse CI`. Start with one open PR at a time.

| Stage | Skill / Doc | Purpose |
| --- | --- | --- |
| Capture | [.agents/skills/idea-filer/SKILL.md](.agents/skills/idea-filer/SKILL.md) | Ground ideas, bugs, and spikes against code, docs, and open issues; file after PM confirmation. |
| Triage & size | [.agents/skills/issue-groomer/SKILL.md](.agents/skills/issue-groomer/SKILL.md) | Audit recent PR drift, check open issues, and assign a 3-level sizing gate to the top 1 to 4 picks. |
| Build | [.agents/skills/issue-builder/SKILL.md](.agents/skills/issue-builder/SKILL.md) | Turn one shaped issue into one branch and one PR with red-then-green proof and a 2-minute PM check. |
| Independent review | [.agents/skills/pr-reviewer/SKILL.md](.agents/skills/pr-reviewer/SKILL.md) | Anti-anchoring cross-vendor review posted directly via `gh pr comment <PR>`. |
| Model routing | [docs/workflow/model-routing.md](docs/workflow/model-routing.md) | Vendor/model assignments per stage (kept separate from the four skills). |
| Review tiers | [docs/workflow/review-tiers.md](docs/workflow/review-tiers.md) | `Light`, `Standard`, and `High` risk triggers, blocker bar, 2-round cap, and calibration rules. |

Claude Code discovers the exact same skills through committed relative symlinks in `.claude/skills/`. Keep `.agents/skills/` free of model names, vendor names, and harness-specific tool names.

## Product context in git history

Every pull request must record its product reasoning in git history, not only on GitHub:

1. Every PR description uses `.github/pull_request_template.md`, including `What changed` (with `Closes #N` when linked to an issue, `Proposed review tier`, and `Builder model`), `Product context`, `Assumptions I made`, `Verification`, and `How to check this yourself`.
2. Put `Product context` (~150 words: User problem, Options considered, Why this one, What we learned) in the PR description itself, never in a separate PR comment.
3. Before merging, re-read the PR description and update it so it matches what actually shipped.
4. Squash merge so the PR title and description become the permanent commit message.
5. Never push directly to `main` and never auto-merge. Require green `Task Pulse CI` (`.github/workflows/ci.yml`) on the exact PR head and the PM's 2-minute live check. Require independent cross-vendor review (enforced by the `Cross-Vendor Review Gate` status check in `.github/workflows/review-gate.yml`) on every PR except PRs where every changed file is an ordinary Markdown file under `docs/` outside `docs/workflow/`. `README.md`, code, tests, `.github/`, `.agents/`, `.claude/`, `AGENTS.md`, `CLAUDE.md`, and `docs/workflow/` always require cross-vendor review (or an explicit PM disposition comment matching the exact head SHA).
6. Never include secrets, tokens, employer references, internal materials, customer data, proprietary examples, screenshots, raw user page content or PII, input values, keystroke content, or stored cursor paths in issues, PR descriptions, test fixtures, or review comments.

## Source of truth and issue tracking

- **Product goals, two-milestone roadmap, and boundaries:** [README.md](README.md) is the current source of truth for Milestone 1 (page-level context-aware on-demand help, 100% on-device via Option 1A with Option 1B scrubbed-LLM kept in reserve), Milestone 2 (gentle app-state snag nudges, deferred until Milestone 1 is complete, with the four inspectable states: `Observing`, `Progress detected`, `Possible friction`, `Blocked`), success criteria, and privacy/project boundaries.
- **Deferred Milestone 2 research:** [docs/milestone-2-snag-signals.md](docs/milestone-2-snag-signals.md) captures public research and engineering notes for Milestone 2. Do not start Milestone 2 implementation until Milestone 1 is complete.
- **Keep docs current:** As product scope, experiment notes, or design docs are added under `docs/`, update them in the same PR whenever decisions move.
- **Issue tracker:** Track every change, idea, bug, or spike as a GitHub Issue on this repository. Search existing issues before creating a new one, link PRs with `Closes #N`, and always read issues with `gh issue view <N> --json title,body,comments`.

## Task Pulse architecture, privacy, and project guardrails

- **Observe and guide only, never intervene:** The quiet launcher and help UI explain tasks and state in plain English; they must never click, submit, edit inputs, or interfere with the host page.
- **Two-milestone scope discipline:** Focus on Milestone 1 (page-level context-aware on-demand help, isolated from application-level workflow catalogs) until it is proven, then layer in Milestone 2 (gentle app-state snag nudges around those tasks). In Milestone 2, detect signs of stalled progress from observable app-state signals, not frustration, intent, or any other mental state. Repeated clicks alone are not evidence of a blocker.
- **Opt-in, on-device, single-tab scope:** Observation is opt-in, bounded to the single tab where the user starts it, and runs 100% on-device with zero network calls in Milestone 1 (Option 1A). Keep Option 1B (on-device PII scrub plus optional LLM backend) deferred until explicitly approved by the PM. Keep only structural UI labels and coarse state counts in memory, and discard all session state when observation ends.
- **Zero sensitive capture or telemetry:** Never capture or store screenshots, user-entered input values, keystroke content, raw body or customer PII, stored cursor paths, or analytics/telemetry uploads.
- **Personal public project and synthetic fixtures only:** Use synthetic examples and fixtures only. Never commit employer references, internal materials, customer data, or proprietary examples.
- **Dependencies and test integrity:** Do not add runtime dependencies without explicit PM approval. Never delete, skip, or weaken existing assertions just to make tests pass.

Current status: research and experiment design only (preparing Milestone 1), with no extension code or runtime test suite yet. When the first extension code and tests land, add the build, unit, eval, and browser test commands to `AGENTS.md`, `docs/workflow/review-tiers.md`, `.agents/skills/issue-builder/SKILL.md`, `.agents/skills/pr-reviewer/SKILL.md`, and `.github/workflows/ci.yml` in the same PR.
