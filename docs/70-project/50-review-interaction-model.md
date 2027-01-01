# Review interaction model

Status: **draft for user review**. No runtime behavior is changed by this
document. The three-lane model below is the accepted design direction from the
2027-01-01 discussion; the increment order and detailed trigger defaults are
proposals until the user accepts this contract.

## Purpose

Restore the founding interaction: a background reviewer acts like an angel on
the builder's shoulder, while the supervisor prevents clear violations and the
gate decides stage transitions. The user must not have to watch a spinner,
avoid typing, prompt to flush delivery, or ask an agent what the reviewer said.

At any idle moment, the system must answer three questions without the user
inspecting raw records:

1. **Who acts next?** builder, reviewer/supervisor, or user.
2. **Why?** the current gate, finding, wait, or completed work that causes it.
3. **What should they do?** continue, fix, wait, grant, review/commit, or retry.

This is not a plan to put a model in permission checks, review every tool call,
or make the builder wait for a background review on every turn.

## Current failure modes

- **Recency is presented as state.** The badge selects the newest completed or
  failed review for the session; the panel selects the newest completed report
  in the worktree. A no-op, minor-only, unrelated-session, or timed-out review
  can displace the meaningful concern.
- **Turn end is treated as work settled.** A review can start while a helper is
  still producing the evidence the review needs. The result is timeout,
  insufficient evidence, or a finding about missing evidence rather than work.
- **Review, gate, and delivery are visually conflated.** The user cannot tell
  whether a transition was granted, whether findings require correction, or
  whether anyone is still running.
- **The user is the pump.** Prompting advances delivery and the next batch even
  when the declared workflow already determines what should happen.

## Three lanes

### 1. Prevent — immediate and deterministic

- Known rules are evaluated at the action boundary. No model judgment runs in a
  permission check.
- In `enforce`, an out-of-scope edit/write or a locked-file edit is denied with
  a short reason before the write.
- Below `enforce`, the same clear violation may produce a short nudge, but the
  existing mode semantics do not turn it into a general write denial. Protected
  supervisor paths and locks keep their existing denial rules.
- Shell containment is required where prevention must cover writes that bypass
  observed tools. Detection plus a later refusal is not represented as
  prevention.
- The nudge names the rule and the immediate safe action: revert, use the
  allowed path, request a sanctioned reopen, or stop at the gate.

### 2. Guide — asynchronous and selective

- The background reviewer watches meaningful activity and can nudge while the
  builder continues. Delivery is at the next model boundary; it does not wait
  for the user to type.
- Guidance is for consequential ambiguity, not general commentary. Blocking and
  major issues may nudge; minor-only issues remain report-only.
- One issue has one live nudge. Repetition uses the existing repeat and
  escalation discipline; reworded findings must not create a new loop.
- No-op and chore activity must not create a state-displacing review. The exact
  automatic claims-only policy is an open default below.
- A nudge never asks the user a question through the builder and never grants a
  transition.

### 3. Decide — gate evaluation

- The builder's `interlock.transition` request is the explicit **ready for
  judgment** signal. The builder requests; it never grants.
- Deterministic rules run first. A declared review runs only when the gate can
  use it; its result belongs to the transition record, not the incidental turn
  feed.
- Clean transitions with no declared approval auto-advance. Failures and
  judgment calls park. The user is never summoned merely because a clean gate
  passed.
- The gate surface shows the current transition and its failing rules
  independently of the latest turn review.

## Quiescence and review triggering

Automatic turn review is a backstop, not the primary workflow driver.

An automatic review may start only when the observed work is quiescent:

- the turn has ended;
- no child/helper session that can still supply evidence is running;
- no tool call, command, or permission wait required for the evidence is
  outstanding;
- no deferred capture is waiting for a result;
- the evidence window is complete enough for the review's question.

Unknown quiescence means **wait**, not review. A deadline may end a wait, but it
must record `quiescence_timeout` (or an equivalent explicit state) and the
missing evidence; it must not present a hollow review as a normal verdict.

A user-input wait is shown as **blocked on user**, never as **reviewing**.
A reviewer timeout is a supervisor failure, not a finding against the builder.

Proposed automatic no-op default, for review before implementation:

- conversational turns with no verification or gate claim do not launch a
  review;
- a no-op turn that makes a verification or gate claim may receive a bounded
  claims-only review, classified as incidental activity;
- an explicit user question always runs and is retained as a requested review;
- no incidental review replaces the current actionable review in the UI.

## Review classes and retention

Every checkpoint is classified before it is used for display or delivery:

| Class | Examples | Display and delivery |
| --- | --- | --- |
| `gate` | Transition-request review and rule evaluation | Lives in the gate/transition surface; never displaced by turn reviews. |
| `requested` | Explicit user question or builder readiness request | Retained until answered, resolved, or superseded by another requested review. |
| `actionable` | Blocking/major finding; required evidence correction | Current actionable review until resolved or superseded by another actionable review; may guide/wake. |
| `incidental` | Routine no-op, chore, clean automatic checkpoint, minor-only report | Available in history; never the headline current review. |
| `failed` | Reviewer timeout, launch failure, unparseable result | Shown as a supervisor failure alongside the retained review; never erases it. |

The panel may show recent activity, but its headline is **current actionable
state**, not newest checkpoint. Reviews are scoped to the selected session;
worktree-wide history is labeled separately.

## Next-action read model

The supervisor derives a structured `nextAction` from durable state, not from
reviewer prose:

```jsonc
{
  "actor": "user | builder | supervisor | none",
  "kind": "wait | fix | grant | review_commit | retry | continue | configure",
  "summary": "one plain-language sentence",
  "reasons": ["red -> green#scope"],
  "checkpointId": "optional",
  "requestId": "optional",
  "suggestedCommand": "optional literal command",
  "suggestedPrompt": "optional builder prompt"
}
```

Precedence is explicit: configuration failure → user-input wait → pending or
denied gate → undelivered actionable findings → active review/helper wait →
reviewer failure → completed batch awaiting user review/commit → ordinary idle.

The footer carries a compressed form. The panel leads with the full form and
then the retained review, gate details, delivery state, and recent activity.
Silence, clean, failed, and waiting must never render as the same state.

Examples:

```text
Next action: YOU — red → green is pending
Why: scope failed (implementation files changed during RED).
Do: grant with /interlock-transition, or send the builder back to fix scope.
Reviewer: idle. Latest completed review: minor finding only.
Builder: idle; no findings waiting.
```

```text
Next action: SUPERVISOR — waiting for the delegated test run
Why: the review requires its output; no review has started.
You: nothing unless the run is blocked on a permission decision.
```

```text
Next action: BUILDER — restore tests and redo RED
Why: a fresh RED instance started after the scaffold commit.
You: review/commit when the batch is complete.
```

## Continuation and the user's stopping point

Autonomous continuation through declared work is a founding requirement, not an
optional attended-mode add-on. The current need to prompt for each next stage
or batch is a gap.

The working stopping point for the next increments is the one the user accepted
on 2027-01-01: **the user may still perform the final “approved and committed”
review at a batch boundary.** The system should handle the work between those
points: stage discipline, reviews, correction wakes, and clean transitions.
Continuation to another declared batch without that review is a separate later
choice, not silently assumed here.

Stage context must eventually tell the builder the current stage, allowed file
roles, done criteria, and how to request the transition. The user's prompt
should name the work, not restate the workflow rules.

## Proposed increment sequence

Each implementation item gets its own contract, RED suite, registered-reviewer
gate, lock, implementation, and implementation gate. No item below is approved
to start until this interaction contract is accepted.

| Order | Increment | Scope | Runtime change |
| --- | --- | --- | --- |
| 1 | `STATE-VIS` | Review classes, session-scoped retention, structured `nextAction`, footer/panel/read-model tests | Read-only presentation and derivation |
| 2 | `TRIGGER` | Mechanical quiescence, helper/evidence waits, no-op policy, honest wait/failure states | Scheduling only |
| 3 | `PERSIST` | Existing checkpoint durability work, adjusted to the settled review classes and next-action records | Durability |
| 4 | `REVIEWER` | Existing structured envelope/report work; supplies reliable finding identity and severity | Review protocol |
| 5 | `CONTAIN` | Stage-scoped shell containment where enforce must prevent unobserved writes | Prevention |
| 6 | `GUIDE` | Immediate deterministic nudges and bounded asynchronous reviewer nudges | Guidance |
| 7 | `CONTINUE` | Stage-context injection and continuation to the accepted user stopping point | Continuation |

The remaining `EVIDENCE`, `IDENTITY`, `COMMANDS`, `CONTEXT`, `INTERCHANGE`,
`PACKAGE`, and `INSTALLER` items retain their requirement ownership. Dependencies
may reorder them after the contract review, but unrelated work is never bundled
into one increment.

## Acceptance criteria

- At any idle moment, the UI names the actor, reason, and next action without a
  file read or a question to an agent.
- A no-op, minor-only, unrelated-session, or failed review cannot displace a
  retained actionable review.
- No automatic review starts while a required helper or evidence result is
  outstanding.
- A timeout never masquerades as a clean or adverse verdict on the work.
- A user prompt is never required to deliver a finding, finish a review, or
  release a wake.
- A clear enforce-mode violation is denied before the write; shell bypasses are
  either contained or explicitly reported as unclosed.
- Clean gates auto-advance; failures park with the failing rule and the exact
  available action.
- The user can remain at the accepted review/commit boundary without becoming
  the pump between stages.

## Decisions for the user review

1. Accept the three-lane model as the governing interaction contract.
2. Accept `STATE-VIS` and `TRIGGER` ahead of the previously next `PERSIST` item.
3. Confirm the proposed no-op default, or choose **no automatic claims-only
   reviews at all** versus **bounded claims-only reviews only when a turn makes
   a verification/gate claim**.
4. Confirm that the current stopping point remains user review/commit at batch
   boundaries, with continuation beyond that boundary deferred.
