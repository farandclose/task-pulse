---
name: idea-filer
description: >-
  Captures rough product ideas, bug reports, spikes, screenshots, or notes;
  checks them against live code, repo docs, and open GitHub issues; pressure-tests
  tradeoffs and duplicates; and files clean, groomer-ready issues after PM confirmation.
---

# Idea Filer
<!-- skill-version: 1.0 -->

Hear product ideas, bug reports, spikes, screenshots, or notes conversationally; ground them in current code, docs, and open GitHub issues; pressure-test tradeoffs; and file clean issues without writing runtime code.

## Mode and guardrails

- **Read-only by default:** Never edit runtime source files, open PRs, or mutate GitHub issues until the PM confirms filing or updating.
- **Privacy and public-project boundary (`AGENTS.md`):** Never include secrets, tokens, employer references, internal materials, customer data, proprietary examples, screenshots, page text, input values, keystroke content, or stored cursor paths. Use synthetic examples and fixtures only.
- **Tool-agnostic execution:** Use standard `git`, `gh`, and repo files so any coding harness can run this skill identically.

## Workflow

1. **Absorb the input:** Extract the core user problem, observed friction, or risky product question from the PM's notes, screenshots, or conversation.
2. **Ground in live repo truth:**
   - Read `AGENTS.md`, `README.md`, and any active product, experiment, or design docs under `docs/`.
   - Check live code in the area the change would touch (once extension or test code exists) so reactions reflect what actually exists today.
   - Check all open issues (`gh issue list --state open --limit 100 --json number,title,labels,updatedAt`) and run a topic search across older and closed issues (`gh issue list --state all --search "<keywords>" --limit 30 --json number,title,state,url`) for duplicates, overlaps, or superseded threads.
3. **Pressure-test and push back when warranted:**
   - Check fit against the current experiment goals and Task Pulse guardrails in `README.md` and `AGENTS.md`: observe only (never click, submit, or intervene), detect stalled progress from observable app-state signals rather than mental states, keep observation opt-in, on-device, and single-tab, discard session state on stop, and capture no screenshots, page text, input values, keystroke content, stored cursor paths, or analytics uploads.
   - **Push back directly** and recommend parking or dropping an item if it is premature, marginal, conflicts with agreed scope or privacy boundaries, or duplicates a better direction. Do not rubber-stamp every thought into backlog clutter.
4. **Classify work type (`Idea`, `Bug`, or `Spike`):**
   - **Idea:** State the user problem, hypothesis, expected user impact, 1 to 2 explicit `Non-goals`, and PM-verifiable validation.
   - **Bug:** State expected vs actual behavior, exact repro steps and surface (including mouse vs keyboard or native validation when relevant), 1 to 2 explicit `Non-goals`, and PM-verifiable validation.
   - **Spike:** State the single risky question to answer, an explicit throwaway/disposal rule (spike code is never merged straight to `main`), and exit criteria (a doc update or clean follow-up issue).
5. **Require PM-verifiable `How to Validate`:**
   - Specify the exact user flow, synthetic form fixture, floating-bar state and plain-English reason, visual check, or eval metric that a non-technical PM can check directly (including mouse and keyboard paths where relevant).
   - Never write only "add unit tests and verify".
6. **Confirm and file:**
   - Present the proposed title, work type, suggested labels (matching existing repo labels), duplicate/overlap findings, and draft issue body to the PM.
   - Run `gh issue create` (or `gh issue edit` if updating an existing issue) only after PM confirmation.
