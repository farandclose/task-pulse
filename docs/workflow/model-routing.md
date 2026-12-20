# Multi-Model Workflow and Routing

This file holds all vendor and model assignments for `task-pulse`. Keeping model choices here keeps the four workflow skills under [.agents/skills/](../../.agents/skills/idea-filer/SKILL.md) completely portable: you can swap models, tune reasoning effort, or rebalance quotas without rewriting a single skill.

## Budget and quota baseline

Treat this initial split as a hypothesis. Subscription prices do not guarantee proportional token quotas, so check each vendor's real usage dashboard after the first 5 merged PRs and adjust if one bucket hits limits early.

- **Anthropic Claude (`Claude Opus 5.5`):** Primary workhorse for multi-file implementation, shaping, visual prototypes, and periodic whole-repo health audits.
- **OpenAI (`OpenAI Astra 6.3`):** Reserved for surgical, high-leverage `High`-risk independent PR reviews, test auditing on sensitive seams, and sanity-checking health audits.
- **Google (`Google Gemini Neon`):** Handles screenshots, rough idea capture (`idea-filer`), backlog triage (`issue-groomer`), throwaway spikes, `Light` / `Standard` cross-vendor reviews, and selective multi-model coordination (`Orchestrator (Neon)`).

The non-negotiable rule is **never same-family review** for substantive PRs.

## Stage-to-model routing

| Stage | Skill / Mode | Default model & effort | Why this slot owns it | Fallback / escalation |
| --- | --- | --- | --- | --- |
| **1. Capture** | `idea-filer` | **Google Gemini Neon** (`high`) | Handles screenshots, rough notes, and broad repo grounding without spending build quota. | **Claude Opus 5.5** if Google quota runs tight. |
| **2. Triage** | `issue-groomer` | **Google Gemini Neon** (`high`) | Reconciles open issues against `README.md`, `docs/`, and recent PRs at low budget impact. | **Claude Opus 5.5** if Google quota runs tight. |
| **3. Shape** | Sizing gate: skip, 5-min text spec, or visual prototype | **Claude Opus 5.5** (`high`) | Resolves crisp text specs, numbered acceptance criteria, and visual prototypes cleanly. | Groomer labels every top pick: `Skip shaping (small fix)`, `5-minute text shaping`, or `Visual prototype first`. |
| **4. Build** | `issue-builder` | **Claude Opus 5.5** (`high`) | Best sustained workhorse for multi-file implementation, red-then-green tests, and doc sync. | Pause and return to shaping or split the issue if the primary builder stalls twice on the same problem. |
| **5. Review & Verify** | `pr-reviewer` (fresh thread) | **Light & Standard:** **Google Gemini Neon** (`medium` for Light, `high` for Standard).<br>**High:** **OpenAI Astra 6.3** (`medium` default; `high` only for complex privacy/capture-boundary, extension permissions, single-tab isolation, or cross-cutting safeguard risks). | Guarantees cross-vendor independence from Claude builders while reserving OpenAI quota for sensitive seams. **Never use same-family review** (record `Builder model` in every PR). | If a PR was built by Gemini (such as a setup or maintenance PR) or OpenAI, route review to a different vendor family (for example, **OpenAI Astra 6.3** for `High`-risk Gemini builds, or **Claude Opus 5.5** / **OpenAI Astra 6.3** for `Light`/`Standard` Gemini builds). Follow-ups stay in the same reviewing family at `medium`. Hold genuinely complex `High`-risk reviews if Astra is unavailable. See [review-tiers.md](review-tiers.md). |
| **6. Health Audit** | Every 5 to 10 PRs (read-only) | **Claude Opus 5.5** (`high`) | Whole-repo architectural reasoning to catch drift and fragile code before regressions hit. | Have **OpenAI Astra 6.3** sanity-check the top findings. |
| **Spikes** | Throwaway prototypes | **Google Gemini Neon** (`high`) or **Claude Opus 5.5** (`medium`) | Fast exploration with an explicit disposal rule; never merge spike code straight into `main`. | Keep `main` clean. |

## Direct threads vs. Orchestrator (Neon)

- **Default to direct top-level threads** for Shaping, Building, and Review. Direct threads keep product questions and review verdicts visible firsthand, avoid spending quota just forwarding messages, and prevent "telephone game" paraphrasing.
- **Use Orchestrator (Neon) only when orchestration genuinely saves work:**
  1. **Multi-model consultations** on major product or architecture forks.
  2. **Parallel builds in isolated git worktrees** on independent, already-shaped issues (unlock only after ~5 smooth sequential PRs prove where waiting actually hurts).
  3. **Unattended build-then-review chains**, provided the reviewer posts its full verdict directly on the GitHub PR via `gh pr comment` and the orchestrator never summarizes away review findings.

## Loop discipline (for a PM who does not read code)

- Start with **one builder, one reviewer, and one open PR at a time**. Parallel builds multiply the one scarce bottleneck: PM verification bandwidth.
- Match review depth and model routing to PR risk (`Light`, `Standard`, `High`) and split mixed-risk PRs along risk boundaries where practical. See [review-tiers.md](review-tiers.md).
- Cap review loops at **2 review rounds** (no automatic Round 3). Bounce recurring structural design failures back to Shaping, or post an explicit written PM disposition comment on the PR for any deferred finding before merging over a `Fix First` verdict.
- Require the automated GitHub Actions job (`Task Pulse CI` in `.github/workflows/ci.yml`) to pass on the exact PR head, and reuse green CI evidence instead of repeating passing suites locally. Follow with a 2-minute PM live check. **Never auto-merge.**

## Cross-harness portability

All four skills, repo rules, CI checks, and product context live inside git and GitHub so the workflow runs identically inside T3 Code, standalone Codex, standalone Antigravity, or standalone Claude Code:

- **Rules:** Codex and Antigravity read [AGENTS.md](../../AGENTS.md) natively; Claude Code reads [CLAUDE.md](../../CLAUDE.md) (which imports `@AGENTS.md`).
- **Skills:** Codex and Antigravity discover `.agents/skills/<name>/SKILL.md`; Claude Code discovers `.claude/skills/<name>/SKILL.md` via committed relative symlinks.
- **Trigger syntax differences:** Codex uses `$skill-name`, Claude Code uses `/skill-name`, and Antigravity triggers from YAML descriptions or plain English (such as *"run the issue-builder skill on #12"*). Run each stage as its own top-level session on the assigned provider; the GitHub issue and PR carry the handoff.
