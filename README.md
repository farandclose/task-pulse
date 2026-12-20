# Task Pulse

Task Pulse is a standalone, personal Chrome extension experiment. It asks a narrow question: **Can a browser tell when a task may be blocked without recording what the user is doing?**

## Goals

- Detect signs of stalled progress in a known browser workflow, not frustration, intent, or any other mental state.
- Show the evidence in a small floating bar so a user can see why the state changed.
- Keep observation opt-in, on-device, and limited to the tab where the user starts it.

## First experiment

Start with one synthetic form and use app-state signals only. Compare the relevant states, such as whether validation appeared, a step advanced, or the app confirmed completion. Track only coarse states and counts in memory. Repeated clicks alone are not evidence of a blocker.

| State | Color | What it means |
| --- | --- | --- |
| Observing | Gray | No clear evidence yet. Reading or waiting can stay here. |
| Progress detected | Green | A visible step advanced or the app confirmed an action. |
| Possible friction | Amber | The same action was attempted again without visible progress or a confirmed blocker. |
| Blocked | Red | The app showed a clear blocker, such as validation preventing submission. |

Show the reason in words as well as color. For example: **Blocked · The same validation state followed two attempts.** The bar observes; it does not click, submit, or intervene.

## What would count as success?

Tell apart three cases on the same form: a slow submission that eventually succeeds, a submission blocked by validation, and normal reading or editing. Try the flow with both a mouse and the keyboard. Native validation can reject an attempt before a submit event fires, so test that path explicitly. Count missed blockers, false alerts, and time to a correct flag. If the app-state baseline works, test whether coarse mouse features add enough value to justify observing them.

## Privacy and project boundaries

No screenshots, page text, input values, keystroke content, stored cursor paths, or analytics uploads. Discard session state when observation ends. Use synthetic examples and fixtures only. This is an independent personal project: do not commit employer references, internal materials, customer data, or proprietary examples.

**Status:** Research and experiment design only. No extension has been implemented yet.
