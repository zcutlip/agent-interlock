# Review interaction model

Status: **draft revision 4 for user review**, following the independent design
audit in `docs/80-records/review-interaction-model-design-audit.md`. No runtime
behavior is changed by this document. Every model, default, stopping rule, and
sequence choice below remains proposed until the user accepts it.

## Purpose

Restore the founding interaction: a background reviewer acts like an angel on
the builder's shoulder, while the supervisor prevents clear violations and the
gate decides stage transitions. The user must not have to watch a spinner,
avoid typing, prompt to flush delivery, or ask an agent what the reviewer said.

At any idle moment, the system must answer three questions without the user
inspecting raw records:

1. **Who acts next?** builder, supervisor/reviewer, user, or nobody.
2. **Why?** the current gate, finding, wait, or completed stopping unit.
3. **What happens next?** automatic correction/wait/continuation, or the exact
   user action when one is genuinely required.

This is not a plan to put a model in permission checks, review every tool call,
or make the builder wait for a background review on every turn.

## Current state, precisely

- The badge retains the newest completed or failed review **for the selected
  session**; the panel selects the newest completed report **in the worktree**.
  The panel is therefore the broader recency-feed problem. The footer already
  has separate `gate` and `review` fields.
- Helper defer, durable defer re-arm, forced-capture provenance, and delegate
  finding wakes already exist. The remaining quiescence gaps are general
  tool/evidence waits, unavailable host signals, and honest wait presentation.
- Existing wakes concern findings delivery. No automatic next-stage or
  next-batch continuation was found after a clean stage advance.
- Severity and repeat identity still depend on prose parsing; active,
  reviewing, held-wake, and unresolved state is only partly durable.

The work below is therefore not a blank-slate rebuild and does not describe
existing settlement, delivery, or gate/review separation as absent.

## Three lanes and their authority

### 1. Prevent — immediate and deterministic

- Known rules are evaluated at the action boundary. No model judgment runs in a
  permission check.
- In `enforce`, an out-of-scope edit/write or a locked-file edit is denied with
  a short reason before the write.
- Below `enforce`, this lane does not acquire a new general write denial.
  Existing protected-path and lock denials retain their own rules.
- Prevention contains no reviewer nudge. Below-enforce guidance belongs to
  Guide and only where that mode authorizes builder delivery.
- Shell containment is required where prevention must cover writes that bypass
  observed tools. Detection plus a later refusal is not represented as
  prevention.

### 2. Guide — asynchronous and mode-bounded

- The background reviewer watches meaningful activity and may nudge while the
  builder continues. Delivery is at the next model boundary; it never waits for
  the user to type.
- `advisory` remains report-only. Builder guidance requires `steer` or the
  corresponding enforce-mode delivery path. Collab, mute, and user-driven
  stages suppress automatic guidance exactly as they suppress other automatic
  supervision.
- Guidance is for consequential ambiguity, not general commentary. Blocking and
  major issues may nudge; minor-only issues remain report-only.
- One issue has one live nudge. Repetition uses finding identity and the
  existing repeat/escalation discipline; reworded findings must not create a
  new loop.
- Routine correction uses automatic delivery/wake. It is never rendered as a
  prompt the user should copy to the builder.
- A nudge never asks the user a question through the builder and never grants a
  transition.

### 3. Decide — gate evaluation

- The builder's `interlock.transition` request is the explicit **ready for
  judgment** signal. The builder requests; it never grants.
- Deterministic rules run first. A declared review runs only when the gate can
  use it; its result belongs to the transition record, not the incidental turn
  feed.
- Clean transitions with no declared approval auto-advance. Declared approvals
  wait for the user even when clean.
- Below `enforce`, a deterministic failure parks with its failing rule IDs for
  an informed user grant. In `enforce`, it denies and requires builder
  correction and a fresh request. Locks are never overridable.
- A declared-approval wait is a user grant even when clean. A denial for
  reviewer failure alone is the only **override**. Informed parking below
  `enforce` is deliberately a different mechanism from that override, settled
  by A32/A33; this draft preserves it rather than treating it as a correctness
  defect. Removing it would require an explicit user amendment and a fresh
  locked-suite gate.
- Reviewer `CONCERNS` or `INSUFFICIENT_EVIDENCE` is not an override invitation:
  correct the work or evidence and re-request.

## Quiescence state machine

Automatic turn review is a backstop. Transition requests and explicit typed
review questions are the meaningful foreground review signals.

```text
turn active
  → waiting for helper / capture / evidence / unknown signal
  → quiescent
  → review running
  → completed | review failed
```

An automatic review may enter **review running** only when all required signals
are known settled:

- the turn has ended;
- no child/helper session that can still supply evidence is running;
- no tracked command, tool result, or deferred capture required for the review
  is outstanding;
- the evidence window is complete enough for the assigned question.

Unknown is never quiescent. A host permission wait may be labeled
**blocked on user** only when the host actually supplies an observable wait
signal. The currently known undelivered permission-event path produces
**quiescence unknown**, not a fabricated user wait.

A quiescence deadline produces `quiescence_timeout`, records the outstanding
signals and missing evidence, and launches **no review**. This is distinct from
a reviewer timeout after launch. In an enabled session, an explicit user
`/interlock-review` may still ask for an incomplete-evidence review, but its
assignment and report must name that incompleteness and it cannot automatically
advance a gate. Off/manual explicit review remains `COMMANDS` work; this draft
does not claim that path is available everywhere.

Before `TRIGGER` may lock its implementation contract, live host probes must
establish which child, command, tool, permission, and evidence-result signals
actually exist. If common turns cannot be proven quiescent, the conservative
fallback is to disable automatic execution reviews for that path and retain
transition/explicit reviews, never to guess.

## Review state is orthogonal, not one class

A checkpoint has independent dimensions:

- **Origin:** `execution`, `explicit`, or `transition`; execution reviews also
  carry turn shape (`ordinary`, `no-op`, `chore`, `unknown`).
- **Outcome:** the raw R-REP verdict is retained: `SUPPORTS_TRANSITION`,
  `CONCERNS`, `INSUFFICIENT_EVIDENCE`, or `NOT_REQUESTED`, alongside supervisor
  `failed` and `unknown` states. The display projection maps these to supports,
  concerns, insufficient, not_requested, failed, and unknown respectively.
  `NOT_REQUESTED` is incidental, is not gate evidence, and resolves no finding.
- **Scope:** observed session plus worktree. Another session's report never
  changes this session's actionable state.
- **Ownership:** builder correction, supervisor evidence/capture correction,
  user decision, or no action.

Consequences:

- A transition review is gate-owned regardless of who requested the transition.
- An explicit requested review can fail; the question and failure remain visible
  without erasing prior findings.
- A no-op-origin review that produces a major finding is actionable by outcome.
  Incidental origin never suppresses a consequential finding.
- A failed review changes no finding's resolution state.
- A supervisor evidence gap is not a builder finding and never wakes the builder
  to attempt an impossible correction.

## Finding identity and durable lifecycle

Blocking and major findings, and explicit requested questions, have durable
records. Minor findings remain report-only and do not hold open actionable
state.

### Identity allocation and matching

- The supervisor, not the reviewer, allocates each finding ID from a durable
  **worktree-scoped** sequence (for example `f-00000007`) when the structured
  report first arrives. Contract-only sessions use the same worktree sequence;
  instance end/restart never resets it. Open IDs therefore cannot collide across
  sessions or instances. A checkpoint ID is not a finding ID.
- Every later reviewer envelope includes the open findings for that session:
  ID, original evidence, severity, owner, and delivery state. The reviewer must
  use those IDs for `repeats` and `resolutions`.
- A resolution is structured data: `{ findingId, evidence }`. It is valid only
  for an open ID and names the current evidence that proves the fix. A reviewer
  may resolve some findings and leave others open. A complete review may instead
  record `{ findingId, evidence, resolution: "superseded" }` when the original
  finding no longer applies; rewording alone is never supersession evidence.
- An incomplete-evidence review emits **proposed resolutions only**. Its
  resolutions and supersessions never close a finding, release continuation, or
  substitute for a complete review or explicit user close.
- An uncertain match stays open. The supervisor never merges, resolves, or
  supersedes findings by prose similarity. A genuinely new issue receives a new
  supervisor-issued ID.
- A finding closes only by same-ID resolution evidence or an explicit user close
  recorded with its source. Delivery, prompt admission, a failed review, and
  time expiry close nothing.

### Delivery and correction recovery

A finding record contains its identity, owner, current evidence, lifecycle
(`open`, `resolved`, `superseded`, or user-closed), delivery/execution state,
and resolution evidence. Delivery and execution states are explicit:

- `undelivered` — no accepted delivery yet;
- `accepted` — the host accepted a message, with no correction proven;
- `wake_held` — an automatic wake is waiting for folder quiescence;
- `wake_sent` — a wake was sent, with no execution observed yet;
- `correction_running` — a correction execution started;
- `awaiting_review` — correction execution succeeded and its asynchronous review
  has not completed; no redelivery, wake, or retry is allowed;
- `delivery_failed` or `wake_interrupted` — sending failed, or execution failed
  or was interrupted before same-ID resolution;
- `escalated` — the bounded automatic recovery budget is exhausted.

Accepted, wake-sent, correction-running, and awaiting-review findings remain
open. A successful correction enters `awaiting_review`: the supervisor waits for
one review to determine same-ID resolution and causes zero redeliveries, wakes,
or retries. Only failed or interrupted execution becomes `wake_interrupted`.
Reviewer failure after a successful correction follows bounded reviewer
recovery, not wake recovery.

Automatic reviewer, capture, and delivery/wake retries each use a bounded
budget, with a reference default of **three automatic attempts per incident**.
Exhaustion records `escalated` and stops automatic retries. A user retry starts
a new explicitly authorized budget for that incident; unrelated new reports do
not reset it. These recovery budgets are separate from the existing steering
repeat budget.

## Next-action read model

`nextAction` is a **pure projection** of durable source facts. It is never a
second authority and is not persisted as a record that can go stale. PERSIST
stores source facts, not next-action answers.

```jsonc
{
  "actor": "user | builder | supervisor | none",
  "kind": "wait | fix | grant | review_commit | retry | continue | configure",
  "summary": "one plain-language sentence",
  "reasons": ["all matching rule/finding/wait IDs"],
  "checkpointId": "optional",
  "requestId": "optional",
  "userCommand": "optional literal user command",
  "automaticAction": "optional supervisor delivery/wake/retry description",
  "secondaryActions": [
    { "actor": "user | builder | supervisor | none", "kind": "wait | fix | grant | review_commit | retry | continue | configure", "summary": "other currently valid action" }
  ]
}
```

There is exactly one **primary** actor/kind. Other true states remain visible in
`reasons` and `secondaryActions`; the projection never claims that only one
actor could legitimately act.

### Deterministic selection and actor matrix

Primary selection uses this order: configuration failure → observed user-input
wait → gate decision → supervisor evidence gap → failed/interrupted correction
delivery → undelivered or held builder finding → accepted/running builder
finding → correction awaiting review → quiescence/helper wait →
reviewer/stale/abandoned-claim recovery →
reached stopping point → declared continuation → ordinary idle.

| Source state | Primary actor / kind | Required behavior |
| --- | --- | --- |
| Configuration failure | user / configure | Show the exact failure; no automatic review. |
| Observed user-input wait | user / wait | Name the wait; do not render reviewing. |
| Enforce deterministic denial | builder / fix | Correct and re-request; no grant. |
| Below-enforce deterministic pending | user / grant | Show failing IDs and informed-grant command; builder correction is a secondary action. |
| Clean declared-approval gate after all declared reviews pass | user / grant | Show results and exact approval command; reviewer denial uses only the separate override path. |
| Permitted reviewer-failure override | user / grant | Name the eligible override; supervisor retry is secondary. |
| Builder-owned review denial | builder / fix | Correct and re-request; no blind grant. |
| Supervisor evidence gap | supervisor / fix | Capture/repair or escalate; never wake builder for impossible evidence. |
| Delivery failure or interrupted wake | supervisor / retry | Redeliver/wake within budget; finding stays open. |
| Open builder finding, undelivered | supervisor / wait | Deliver/wake automatically; no user courier prompt. |
| Wake held for folder activity | supervisor / wait | Show hold reason; release mechanically. |
| Accepted or correction-running finding | builder / fix | Remains open until same-ID resolution. |
| Correction awaiting review | supervisor / wait | Zero redelivery, wake, or retry; one review determines same-ID resolution. |
| Recovery budget exhausted | user / wait | Escalation names the stalled finding/incident; automatic retries stop. |
| Helper/evidence outstanding or quiescence unknown | supervisor / wait | No reviewer launch; show outstanding signals. |
| Quiescence timeout | supervisor / retry | No hollow review; retry only within its bound, then escalate. |
| Reviewer launch/timeout/parse failure | supervisor / retry | Retain findings; bounded retry, then escalate. |
| Stale review | supervisor / retry | IDENTITY marks stale; re-review current tree within budget. |
| Abandoned checkpoint claim | supervisor / retry | Recover or mark failed exactly once; no duplicate reviewer. |
| Durable stopping point reached | user / review_commit | Show completed unit; continuation cannot cross it. |
| Declared next work, no stopping point | builder / continue | Continue only after granted transition and quiescence. |
| No declared next work | none / wait | Do not invent a batch or prompt for one by default. |

A reached stopping point with open blocking/major findings creates the one
intentional precedence decision for the user. **Proposed default:** open findings
outrank review/commit, so the builder fixes first; the user may explicitly close
or accept the disclosed findings and then review/commit. The alternative — user
review/commit with findings disclosed before fixes — must be a deliberate
choice, not an accidental consequence of row order.

Collab, mute, and user-driven stages are modifiers, not automatic user summons:

- they suppress guidance and continuation only where those modes authorize it;
- they never mask a higher-priority configuration, gate, finding, or failure
  state;
- collab/user-driven idle may show `user / wait` because the user is driving;
- mute-only ordinary idle is `none / wait`.

The footer carries a compressed form. The panel leads with this projection,
then open findings, gate details, the latest requested answer, delivery/wait
state, secondary actions, and clearly labeled recent activity.

## Transition, turn review, and continuation ordering

- A turn covered by a granted transition review records
  `covered_by_transition`; an equivalent automatic turn review is suppressed.
- A transition with no review rule may still receive a quiescent turn backstop,
  but it is incidental origin and never changes the gate outcome.
- Pending or denied transitions never trigger next-stage continuation.
- Continuation requires a granted transition, the current execution finished,
  quiescence, no open blocking/major builder finding, no required evidence
  failure, and no reached stopping point. Only complete-review same-ID
  resolutions or explicit user closes count; proposed resolutions from an
  incomplete-evidence review never satisfy this precondition.
- A user prompt is never required to deliver a finding, finish a review, release
  a wake, or perform an authorized continuation.

## Stopping unit and continuation

Autonomous continuation through declared work is a founding requirement. The
current need to prompt for each next stage or batch is a gap.

**Batch is not currently a durable workflow unit.** The UI must not infer one
from a stage name, turn, or commit. `review_commit` is allowed only from an
explicit stopping-point record:

- a terminal stage/instance boundary;
- a user-declared batch with an ID, done criteria, and completion record; or
- an explicit user pause/stop command.

The proposed working posture is user review/commit at a declared batch boundary,
with stage-level continuation inside that boundary. Continuation beyond the
boundary is a separate later choice. Until such a boundary is declared, the
system must say ordinary idle or declared continuation, not invent
`review_commit`.

`STOP-UNIT` owns the stopping-point record schema, durable declaration,
completion path, and pause/stop records. `STATE-VIS` only projects those records;
`CONTINUE` only consumes them.

Stage context belongs to the existing `CONTEXT` increment: current stage,
allowed roles, done criteria, and transition-request instructions, plus its
existing change-only reassertion ownership. `CONTINUE` consumes that context;
it does not duplicate it.

## Proposed increment sequence

Each implementation item gets its own contract, RED suite, registered-reviewer
gate, lock, implementation, and implementation gate. No item below is approved
to start until this interaction contract is accepted.

| Order | Increment | Scope | Why it can gate independently |
| --- | --- | --- | --- |
| 1 | `VIS-SLICE` | Session-filter the panel report; show existing instance/gate/wait facts; no retention or nextAction | Small read-only presentation slice using current records |
| 2 | `PERSIST` | Existing checkpoint durability, claims, wait/defer source facts, evidence-last and abandoned-claim recovery | Durability only; persists no derived nextAction |
| 3 | `REVIEWER` | Structured envelope/report, supervisor-issued finding IDs, structured reviewer severity, typed failures, open-ID resolutions | Supplies reliable outcomes and identity inputs |
| 4 | `FINDINGS` | Durable open/resolved/superseded lifecycle, ownership, delivery/execution recovery including awaiting_review, and budgets | Supplies actionable state without prose guessing |
| 5 | `IDENTITY` | Existing question/attempt/earlier identity work plus stale marking | Required before STATE-VIS can project stale reviews |
| 6 | `EVIDENCE-WINDOW` | Required turn-window and completeness slice, including unobserved-path inputs for containment | Required before TRIGGER can call evidence complete |
| 7 | `TRIGGER` | Host-probed quiescence, no-op policy, honest wait/timeout states, gate-turn suppression | Consumes durable findings and complete evidence windows |
| 8 | `STOP-UNIT` | Stopping-point schema, declaration, completion, pause records, and consumers | Creates the records STATE-VIS projects and CONTINUE consumes |
| 9 | `STATE-VIS` | Pure nextAction projection, open-finding panel, full actor matrix and live UI verification | All required source facts now exist; enabled sessions only |
| 10 | `CONTAIN` | Named chronology-critical shell operations, fail-closed denial, live before-write proof, accepted residuals | Uses the settled evidence-window inputs |
| 11 | `GUIDE` | Mode/episode-bounded deterministic and reviewer nudges with dedupe/wake bounds | Builds on correct triggers and finding lifecycle |
| 12 | `CONTEXT` | Existing change-only reassertion plus stage rules/done criteria | Supplies builder discipline without user restatement |
| 13 | `CONTINUE` | Quiescent continuation inside declared stopping boundaries | Consumes gates, guidance, and context without owning them |

There is no `GATE-AUTH` increment while current informed-parking semantics
remain: R-GAT-7 ownership stays with `COMMANDS`. If the user later amends
A32/A33, that amendment becomes its own recorded, gated increment with the
locked `wiring.test.ts` reopened and a fresh gate run.

The remaining `EVIDENCE` work outside `EVIDENCE-WINDOW`, `COMMANDS`,
`INTERCHANGE`, `PACKAGE`, and `INSTALLER` items retain their requirement
ownership. `STATE-VIS` promises its full projection only for enabled sessions;
off/manual explicit review remains `COMMANDS` and must render unavailable
rather than implied working. Dependencies may reorder remaining items after
contract review; unrelated work is never bundled.

## Falsifiable acceptance matrix

Every case asserts durable state, reviewer-launch count, wake count, retry and
escalation counts, primary and secondary actor/kind, and where relevant whether
the write occurred. Fixtures are required; the listed host seams also require
live verification.

| Case | Required result |
| --- | --- |
| Outstanding child/helper | Zero reviewer launches; supervisor wait names helper. |
| Outstanding tool/evidence result | Zero reviewer launches; missing result named. |
| Unobservable permission wait | Quiescence unknown, not blocked on user; no review. |
| Quiescence timeout | Zero reviewer launches; wait failure and outstanding signals recorded. |
| Reviewer timeout after launch | Review failure visible; prior open findings unchanged. |
| No-op-origin major finding | Finding is open and actionable despite incidental origin. |
| Minor-only or clean incidental review | No open actionable finding and no displacement. |
| Unrelated-session report | Selected session's actor/findings unchanged. |
| Enforce deterministic failure | Builder/fix; no grant; correction and fresh request required. |
| Below-enforce deterministic pending | User/grant with failing IDs; builder correction remains a secondary action. |
| Declared approval | Clean declared approval after all declared reviews pass; reviewer denial uses only the separately eligible override with failing IDs. |
| Reviewer-failure override | User/grant only for the eligible reviewer failure; never conflated with declared approval. |
| Two simultaneous true states | Exactly one schema-valid primary action; all others remain secondary/reasons. |
| Mute-only ordinary idle | None/wait; no user summon and no masking of higher-priority state. |
| Stopping point with open major finding | Proposed builder/fix first; user review/commit only after explicit close/accept. |
| Interrupted wake or failed delivery | Bounded supervisor retry; finding stays open; exhaustion escalates. |
| Successful correction awaiting review | Zero redeliveries, wakes, or retries; one review determines same-ID resolution. |
| Contract-only finding / instance restart | Worktree-scoped ID remains stable; no collision with any open finding. |
| Incomplete-evidence proposed resolution | Finding stays open; zero continuation wakes; complete review or user close required. |
| `NOT_REQUESTED` checkpoint | No gate evidence and no finding resolution. |
| Delivered but unresolved finding | Builder/fix remains after ack and prompt admission. |
| Supervisor evidence gap | No builder wake; supervisor repair/escalation. |
| Reload during wait/open finding/held wake | Source state recovers once; no duplicate review or wake. |
| Abandoned claim | One recovery/failure transition; no duplicate reviewer. |
| Gate-covered turn | Zero equivalent duplicate turn-review launches. |
| Pending/denied transition | Zero continuation wakes. |
| Clean granted transition | Continuation only after execution ends and quiesces. |
| Declared stopping point | User/review_commit; no continuation across it. |
| Contained shell write | Denied before write; zero bytes changed; incident names operation. |
| Residual shell path | Four-part accepted limitation recorded; never called prevented. |

A before/after live run must also show fewer user interventions and no increase
in duplicate gate/turn reviews, correction wakes, or minor/noise findings. A
state-matrix case whose actor differs from actual transition, delivery, or
permission authority falsifies the read model, not merely its presentation.

## Decisions for the user review

1. Accept the three-lane model as the governing interaction contract.
2. Preserve the settled below-enforce informed-parking behavior, or explicitly
   amend A32/A33 through a recorded, gated change with the locked suite reopened.
3. Choose the no-op policy:
   - **Recommended:** retain bounded claims-only reviews, with incidental origin
     but outcome-based actionability; no semantic claim detector is required.
   - Eliminate automatic claims-only reviews, explicitly amending the existing
     no-op review requirement and losing that false-claim backstop.
   - Require a mechanically detectable verification/gate claim policy, which
     needs its own design before `TRIGGER` can lock.
4. Define the stopping unit: declared batch with completion record, terminal
   stage/instance only, or another explicit record; decide later whether
   continuation may cross it. At that boundary with major findings open, choose
   builder-fix-first (the proposed default) or user review/commit with findings
   disclosed.
5. Confirm that automatic quiescence timeout always parks without review, and
   whether explicit user-requested incomplete-evidence reviews remain allowed
   with mandatory disclosure.
6. At the `CONTAIN` contract, choose the ordinary shell operations that must be
   contained and accept each residual explicitly.
7. Confirm that findings resolve or supersede only by complete-review same-ID
   evidence or an explicit user close, never by delivery, time expiry, or an
   incomplete-evidence proposed resolution.
8. Accept the split/reordered sequence: `VIS-SLICE` only before dependencies,
   `IDENTITY` before full `STATE-VIS`, `EVIDENCE-WINDOW` before
   `TRIGGER`/`CONTAIN`, `STOP-UNIT` before `STATE-VIS`/`CONTINUE`, no
   `GATE-AUTH` while informed parking remains, and `STATE-VIS` claiming enabled
   sessions only.
