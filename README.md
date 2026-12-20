# Task Pulse

Task Pulse is a standalone, personal Chrome extension experiment. It explores a two-milestone product question:

1. **Milestone 1 (current focus):** Can a quiet browser launcher extract PII-safe structural UI labels on the current screen, identify the tasks available on that page, and surface relevant on-demand help (plus accept the user's own problem statement) without recording personal data?
2. **Milestone 2 (deferred):** Once screen tasks are identified reliably, can lightweight app-state signals pulse the launcher gently when progress stalls, without crying wolf?

## Goals

- Identify the tasks available on the active screen from structural UI labels stripped of PII (Personally Identifiable Information, such as names, emails, or account numbers).
- Stay quiet by default via an on-demand launcher that users open when they want help.
- Observe and guide only: explain tasks and states in plain English, and never click, submit, edit inputs, or interfere with the page.
- Keep observation opt-in, on-device, and bounded to the single tab where the user starts it, discarding session state when observation ends.
- Isolate variables scientifically: prove page-level contextual help in Milestone 1 before adding snag nudges (Milestone 2) or application-level workflow catalogs (a later facet).

## Milestone 1 (current focus): Context-aware on-demand help

Focus strictly on the **current page** (no application-level workflow catalog or cross-page rank recalibration yet).

- **Quiet launcher:** Stays unobtrusive until the user opens it.
- **On-demand help:** Lists the likely tasks and plain-English help options for the active screen, plus a free-form box where the user can state their own problem.
- **No intervention:** Explains next steps in words; never clicks buttons, fills fields, or alters the page.
- **Execution boundary:** Run **100% on-device (Option 1A, zero network calls)** for Milestone 1. Keep an on-device PII-scrub plus optional LLM backend (**Option 1B**) in reserve as a future opt-in layer. Moving to Option 1B requires explicit PM approval, a `High`-risk PR, and verified on-device PII redaction first.

### What would count as success in Milestone 1?

- Extracts the main screen tasks accurately across synthetic pages (forms, settings screens, tables containing fake PII, modals, and messy nested layouts) using structural UI labels only.
- Passes strict zero-PII assertions: injected fake names, emails, account IDs, user-entered input values, and keystrokes never appear in extracted context or help state.
- Works cleanly with both mouse and keyboard on a single opt-in tab, and discards all session state when observation stops.

## Milestone 2 (deferred): Gentle snag nudges ("the pulse")

> **Status:** Deferred. Do not start Milestone 2 implementation until Milestone 1 is complete.

Once Milestone 1 reliably identifies screen tasks, Milestone 2 layers lightweight app-state snag triggers around those tasks so the quiet launcher pulses gently only on unmistakable app-state friction (for example, repeated validation blockers or repeated attempts on a disabled primary action), while separating slow waiting from real snags. Repeated clicks alone are not evidence of a blocker.

| State | Color | What it means |
| --- | --- | --- |
| Observing | Gray | No clear evidence yet. Reading or waiting can stay here. |
| Progress detected | Green | A visible step advanced or the app confirmed an action. |
| Possible friction | Amber | The same action was attempted again without visible progress or a confirmed blocker. |
| Blocked | Red | The app showed a clear blocker, such as validation preventing submission. |

Show the reason in words as well as color. For example: **Blocked · The same validation state followed two attempts.**

See [docs/milestone-2-snag-signals.md](docs/milestone-2-snag-signals.md) for the deferred Milestone 2 research synthesis, engineering catches, operating modes, and evaluation plan.

## Privacy and project boundaries

- **Allowed in memory (single active tab only, discarded on stop):** Structural UI labels (headings, button labels, form field labels, landmark roles, step names) and coarse app-state flags and counts.
- **Strictly forbidden:** Screenshots, user-entered input values, keystroke content, raw body or customer PII, stored cursor paths, persistent cross-session storage, and analytics or telemetry uploads.
- **Network boundary:** Zero network calls in Milestone 1 (Option 1A). Option 1B (on-device PII scrub plus optional LLM call) remains deferred and requires explicit PM approval, a `High`-risk PR, and verified redaction.
- **Personal public project:** Use synthetic examples and fixtures only. Never commit employer references, internal materials, customer data, or proprietary examples.

**Status:** Research and experiment design only (preparing Milestone 1). No extension has been implemented yet.
