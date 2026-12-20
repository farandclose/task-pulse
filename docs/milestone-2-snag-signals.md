# Milestone 2 Research: App-State Snag Signals ("The Pulse")

> **Status: Deferred until Milestone 1 is complete.** Do not begin Milestone 2 implementation until Milestone 1 (page-level context-aware on-demand help, 100% on-device via Option 1A) reliably extracts PII-safe screen tasks and passes its zero-PII checks. This note preserves public HCI and browser telemetry research, privacy guardrails, and concrete evaluation rules to guide Milestone 2 once it starts.

This note is intentionally self-contained and limited to generic browser workflows and public academic literature.

## 1. Core Thesis: App State First, Mouse Movement Second

Public HCI and behavioral telemetry research points to a clear design principle: track **visible task progress and UI-state friction first**, and treat raw cursor movement as optional secondary evidence that must earn its keep.

Key public findings behind this boundary:

- **Cursors are a weak proxy for attention or confusion:** In [Huang, White, and Buscher (CHI 2012)](https://jeffhuang.com/papers/GazeCursor_CHI12.pdf), the cursor sat idle 58.8% of the time at a median distance of 233 px from gaze. Individual cursor habits varied more than task differences.
- **Large field tests fail for generic mouse-to-mental-state detection:** [Freihaut et al. (2021, N=994)](https://link.springer.com/article/10.3758/s13428-021-01568-8) found no systematic link between stress and mouse dynamics, with deep models performing at chance. [Fernandez-Fontelo et al. (2023, N=1,250)](https://journals.sagepub.com/doi/10.1177/08944393211032950) found 27% of desktop respondents did not use a mouse at all, and concluded mouse measures alone were not reliable enough to predict difficulty.
- **Hardware swaps break personal cursor baselines:** [Jorgensen and Yu (2011)](https://dl.acm.org/doi/10.1145/1966913.1966983) showed that training on one pointing device (such as a desk mouse) and testing on another (such as a laptop trackpad) pushed error rates above 50% for nearly all users.
- **Rare blockers create a severe base-rate trap:** In real work, true blockers are rare. [Adobe Research (2019, 350,000 sessions)](https://arxiv.org/abs/1906.08973) achieved 0.83 AU-ROC using rich command sequences and timing, yet live precision was only 27% (73% false alarms). Lab accuracy hides false-alert volume.
- **Navigation and click outcomes outperform cursor paths:** In a 567-hour live browser-extension study, [Vigo and Harper (IJHCS 2017)](https://www.sciencedirect.com/science/article/pii/S1071581916301707) reached 85% precision using navigation behaviors such as retracing loops during goal-directed use, not cursor trajectories. [Tian (2021)](https://arxiv.org/abs/2103.12958) likewise achieved 74% precision / 75% recall by modeling abnormal backtracking loops.
- **Without task context, even full-screen models struggle:** In [GUIDE (CVPR 2026)](https://openaccess.thecvf.com/content/CVPR2026/papers/Yang_GUIDE_A_Benchmark_for_Understanding_and_Assisting_Users_in_Open-Ended_CVPR_2026_paper.pdf), frontier multimodal models watching screen recordings reached only 44.6% on behavior-state detection and 55.0% on help prediction until structured user context was supplied.
- **No-emotion framing is safer legally and ethically:** Under [EU AI Act Article 5(1)(f) and the 2025 European Commission Guidelines (para 251)](https://ai-act-service-desk.ec.europa.eu/sites/default/files/2025-08/guidelines_on_prohibited_artificial_intelligence_practices_established_by_regulation_eu_20241689_ai_act_english_ied3r5nwo50xggpcfmwckm3nuc_112367-1.PDF), inferring emotions from rhythmic motor behavior (behavioral biometrics) faces strict workplace prohibitions. Detecting objective **application-state friction** (an action produced no progress or hit a validation state) stays cleanly outside emotion inference.

## 2. Coarse In-Memory State Summary (Zero User Content or PII)

For Milestone 2 snag tracking, do not compare raw HTML or hash DOM snapshots, URLs, or error text. Hashing is not a substitute for data minimization, and modern web apps constantly repaint hover styles, tooltips, and badges (incidental DOM churn).

Instead, keep a tiny 6-item structural state tuple in memory before and after each user action, and discard it when observation ends:

1. **View / step ID:** Ephemeral session-local ID for the active form, dialog, or step (tracks step advancement or backtracking without storing URLs or raw selectors).
2. **Primary action state:** Whether the Submit/Next control is `enabled`, `disabled`, or `busy`.
3. **Required-field fill count:** Count of required inputs currently filled vs. empty (counts only, never typed values).
4. **Validation blocker count:** Count of fields in native `:invalid` state, `aria-invalid="true"`, or visible `role="alert"` regions (counts and flags only, never error text).
5. **Loading / waiting flag:** Whether a visible loading indicator (`aria-busy="true"`, `<progress>`, `role="progressbar"`, `role="status"`, or a disabled-while-submitting button) is active (critical to separate **Waiting** from **Blocked**).
6. **Repeat-attempt counter:** Consecutive attempts on the same action control (click or Enter submit) while items 1 through 4 remain unchanged.

### Native HTML validation catch

Native browser constraint validation (`required`, `type="email"`, `pattern`) can reject a submission before a `submit` event fires. Listen explicitly for the browser-generated capture-phase `invalid` event and read passive `:invalid` counts alongside click and Enter submit attempts. Never call `checkValidity()` or `reportValidity()`, because those methods dispatch synthetic `invalid` events (or show native popups) that can run the host page's error handlers and fabricate a failed attempt.

### Waiting detection under `activeTab`

Chrome's `activeTab` permission runs the extension's content script in an isolated sandbox. It can inspect visible DOM state (attributes, roles, buttons, spinners), but it **cannot directly observe in-flight `fetch`/`XHR` network requests** without injecting hooks into page JavaScript (which violates observe-only rules) or requesting broader browser permissions. Therefore:

- Base Waiting detection on visible DOM signals (`aria-busy="true"`, disabled-while-submitting primary controls, `<progress>`, `role="progressbar"`, and `role="status"`).
- Include both **labeled-spinner delays** and **unlabeled silent delays** in Milestone 2 synthetic test fixtures so false-alert limits are measured honestly.

### State recovery and decay rules

Define clear rules for moving *down* from Amber, Red, and Green so the launcher never feels sticky:

- **Clearing `Blocked` (Red):** When the user edits an invalid field or fills a missing required field, drop Red back to `Observing` (Gray) once validation blocker counts decrease or the user makes structural progress on the blocked requirement. Always re-evaluate cleanly on the next submit attempt.
- **Clearing `Possible friction` (Amber):** Expire Amber back to `Observing` (Gray) after a quiet settle window with no repeat attempts on the same control, or immediately when any forward progress occurs.
- **Settling `Progress detected` (Green):** Keep Green visible only for a brief confirmation window before returning to `Observing` (Gray), so completed steps stay calm.

## 3. Expanding the App-State Baseline: Dead Clicks and Backtracking Loops

Form validation alone misses common blockers where no error banner appears (for example, a silently disabled Submit button caused by an off-screen required field, a broken control, or a non-interactive label that looks clickable).

### Local dead-click check (no text captured)

After a user attempts to activate a control, inspect a short settle window (500 ms to 1.5 s) across five structural checks:

1. Did the route or view/step ID change?
2. Did a visible loading indicator appear or a primary button enter a busy state? *(If yes, classify as **Waiting**, not a dead click.)*
3. Did focus move to a new control, or did a dialog, menu, or dropdown open?
4. Did any control flip structural state (checked, selected, enabled/disabled, invalid count)?
5. Did scroll position change or did a concrete interactive region mount/unmount or flip visibility (`hidden`/`aria-expanded`)? *(Restrict Check 5 to concrete structural DOM changes; ignore CSS hover animations, tooltip churn, and live timers.)*

If all five are **No**, record 1 dead click against that control's ephemeral local ID:

- **1 dead click** stays `Observing` (people casually click blank space or misclick once).
- **2 or more dead clicks on a disabled or `aria-disabled="true"` primary Submit control** within ~10 seconds combines repeated attempts with clear app-state evidence, so it can promote to `Blocked` (Red) with a plain-English reason such as: `Blocked: clicked a disabled Submit control twice with no state change.`
- **2 or more dead clicks on a generic enabled control** within ~10 seconds stays capped at `Possible friction` (Amber), never `Blocked` (Red), to honor the guardrail that repeated clicks alone are not evidence of a blocker.

### Native `<button disabled>` click-swallowing catch

In Chrome, a native `<button disabled>` element **does not fire normal `click` events** and cannot receive keyboard focus for keyboard activation tests (unlike a custom control with `aria-disabled="true"`, which stays focusable, still fires `click` events, and ignores them in JavaScript). Synthetic fixtures for Scenario 4 must explicitly cover **both** native `disabled` (pointer path) and `aria-disabled="true"` (pointer and keyboard paths). Detecting repeated pointer attempts on a native `disabled` button requires lower-level pointer-event listening with hit-testing (still strictly read-only and never modifying page behavior).

### Backtracking loops (for multi-step workflows)

Track repeated oscillation between ephemeral view/step IDs (for example, Step A -> Step B -> Step A -> Step B) with zero progress in required-field counts or step completion. Treat a single back-navigation as normal editing; only flag repeated loops with no forward progress.

Note for Single-Page Apps (SPAs): navigating `Step A -> Step B -> Step A` often destroys and recreates Step A's DOM nodes. Naive element-reference identity maps will misread the rebuilt Step A as a brand-new Step C and miss the loop. Pair ephemeral IDs with an in-memory structural signature (such as landmark count, form field count, and structural role pattern, without storing raw text or URLs) when evaluating Stage 2B backtracking.

## 4. Three Operating Modes: Avoiding Observer Bias

Showing live Amber or Red indicators while measuring detector accuracy biases testers (people react to the UI, click prompts out of curiosity, or alter how they recover; see [Horvitz et al., Lumiere, UAI 1998](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/11/lum.pdf) and [Bailey and Konstan, 2006](https://www.sciencedirect.com/science/article/pii/S074756320500107X)).

Separate the Milestone 2 UI into three explicit modes:

- **Inspectable Prototype Mode (for development and PM checks):** Shows all four states (`Observing`, `Progress detected`, `Possible friction`, `Blocked`) with plain-English reasons so a reviewer can inspect *why* every state transition happened.
- **Blind Shadow Mode (for human evaluation):** Keeps snag indicators hidden (or fixed on neutral `Observing`) while logging internal Gray/Amber/Red transitions and timestamps silently in memory. Anchor ground truth primarily to **scripted blockers on synthetic flows**, supplemented by an optional manual *"I am blocked"* button and post-run check (noting that self-reports can lag by 10 to 30 seconds or miss brief snags).
- **Quiet Pulse UX Mode (for Milestone 2 launcher integration):** Keeps `Observing` (Gray) and `Possible friction` (Amber) silent inside the Milestone 1 launcher, treating Amber strictly as an internal evidence-gathering state. Pulses gently only on high-confidence `Blocked` (Red), protected by an explicit cooldown and per-session cap.

## 5. Milestone 2 Validation Plan: Stage 2A vs. Stage 2B and Kill Criteria

### Permissions and isolation

- Use Chrome's [`activeTab` permission](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) so observation is strictly user-started and scoped to one demo tab, with all session state cleared on stop.
- Keep everything on-device with zero analytics uploads, screenshots, user-entered input values, keystroke content, raw body/customer PII, or stored cursor paths.

### Synthetic form test scenarios

Test every run across **mouse**, **trackpad**, and **keyboard-only** input (where missing cursor input is recorded as `unknown`, never as a negative signal):

1. Normal reading, pausing, and steady form editing (must stay Gray -> Green).
2. Slow server response (for example, 3 to 5 second loading state, covering both visible spinners and silent unlabeled delays) that eventually succeeds (must stay Gray/Waiting -> Green with zero Red false alerts; repeated clicks during a silent wait remain capped at Amber because the control is not proven blocked).
3. Submission blocked repeatedly by native HTML validation or custom `aria-invalid` / `role="alert"` validation (must trigger Red with clear reason).
4. Attempting to click a silently disabled Submit button twice with no progress (testing native `<button disabled>` on pointer paths and focusable `aria-disabled="true"` on both pointer and keyboard paths).
5. Failed first attempt followed by a quick self-corrected successful retry (must clear Red and return cleanly to Green without sticky false alarms).
6. Deliberate single backtracking to edit an earlier field, then completing normally (must not false-alarm as blocked).

### Two-stage execution gate

- **Stage 2A (Deterministic single-form baseline):** Run automated mouse and keyboard tests across Scenarios 1 to 6 using **app-state rules only**. Require **0 false alerts** on clean editing, slow-loading runs that succeed (both labeled spinners and silent unlabeled delays), quick self-corrected retries, and single deliberate backtracks before moving on.
- **Stage 2B (Blind-shadow human pilot, 3-way mouse ablation, and multi-step backtracking):** Run held-out testers in **Blind Shadow Mode** and compare three pipelines on the exact same sessions:
  1. **App-state rules only** (baseline)
  2. **Mouse-only coarse features** (pause duration, direction changes; no stored trajectories)
  3. **App-state + coarse mouse features**

### Metrics and reconciled false-alarm budget

Evaluate Stage 2B on:

- **Precision at a strict false-alarm budget:** Target **`>= 80%` precision**, **0 false alerts** on clean/slow-loading synthetic runs, and **`<= 0.2` false alerts per realistic session** (note: a `<= 1` false-alert cap allows 0% to 50% precision whenever a session has 1 false alert and 0 or 1 real blocker).
- **Missed blockers** (false negatives)
- **Time to first correct flag** (lead time before the user self-reports blocked)
- **Abstention rate** (how often the detector stays cleanly in `Observing`)

### Decision rule for keeping or dropping mouse features

- **First gate (Stage 2A):** Confirm whether **app-state rules alone** cleanly separate `waiting` from `blocked` on the synthetic form. If not, improve app-state progress signals before adding any model or mouse features.
- **Mouse gate (Stage 2B):** Keep coarse mouse features **only** if they catch meaningful blockers missed by app-state rules at a comparable false-alarm rate, or materially reduce false alerts across held-out users on both mouse and trackpad without delaying detection. Otherwise, drop mouse features permanently.

## 6. Deferred to Later Phases (Explicit Non-Goals for Milestone 2)

Keep Milestone 2 tightly scoped by leaving these out until deterministic app-state rules pass Stage 2A:

- **Static cross-site page-type guessing:** Trying to classify arbitrary pages as reading vs. search vs. form up front. Milestone 1 handles page-level structural task extraction directly; future runtime activation can stay asleep until a user opens the launcher or interacts inside a known workflow.
- **Per-user habit baselines:** Suffer from cold start on unfamiliar forms (exactly where help is needed most) and break across device changes.
- **Machine learning / dual-process decision gates:** Once deterministic app-state signals prove high precision, future phases can explore cost-sensitive selective gating (such as [PRISM, ICLR 2026](https://proceedings.iclr.cc/paper_files/paper/2026/file/ba1293b663ddd4a29c6854e4d3bf766a-Paper-Conference.pdf)) or on-device constrained contextual bandits with a `DoNothing` arm and prompt budget (such as [Fan, Liu, and Pan, CHI 2026](https://doi.org/10.1145/3772318.3791358)). Do not add ML, neural models, or LLM snag reviewers before simple rules pass Stage 2A.
- **Intervention / automation:** Task Pulse observes and explains state; it does not click, submit, edit inputs, or inject unsolicited pop-ups.
