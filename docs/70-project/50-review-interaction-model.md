# Review interaction model

Status: **draft revision 2 for user review**, following the independent design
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
- **A failed deterministic rule requires builder correction and a fresh
  request.** It is not presented as user-grantable. A declared-approval wait and
  the specifically permitted reviewer-failure override are different cases.
- The current format deliberately parks a below-enforce deterministic failure
  for an informed user grant, while R-GAT-7 says failed deterministic rules are
  never overridden. Whether that parking grant is distinct from an override is a
  specification ambiguity to reconcile in `GATE-AUTH`. This draft proposes
  removing that path; retaining any below-enforce deterministic exception is an
  explicit user decision, not an assumption.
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
a reviewer timeout after launch. An explicit user `/interlock-review` may still
ask for an incomplete-evidence review, but its assignment and report must name
that incompleteness and it cannot automatically advance a gate.

Before `TRIGGER` may lock its implementation contract, live host probes must
establish which child, command, tool, permission, and evidence-result signals
actually exist. If common turns cannot be proven quiescent, the conservative
fallback is to disable automatic execution reviews for that path and retain
transition/explicit reviews, never to guess.

## Review state is orthogonal, not one class

A checkpoint has independent dimensions:

- **Origin:** `execution`, `explicit`, or `transition`; execution reviews also
  carry turn shape (`ordinary`, `no-op`, `chore`, `unknown`).
- **Outcome:** clean, concerns, insufficient, supports, failed, or unknown,
  with structured finding IDs and severity when available.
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

## Durable finding lifecycle

Blocking and major findings, and explicit requested questions, have durable
records. Minor findings remain report-only and do not hold open actionable
state.

A finding record contains at least:

- stable finding ID, origin checkpoint, observed session, and owner;
- current evidence and severity;
- lifecycle: `open`, `resolved`, or `superseded`;
- delivery state: `undelivered`, `accepted`, `wake_held`, or `wake_sent`;
- resolution evidence or the explicit user close decision.

Delivery acknowledgement proves host acceptance only. It does not resolve the
finding. Prompt admission does not clear it. Re-arm expiry stops an automatic
re-arm attempt; it never resolves or expires the finding.

A later structured review may resolve a finding only by naming the same finding
ID and the evidence that it is fixed. It may resolve some findings and leave
others open; there is no wholesale replacement by the newest review. A finding
is superseded only by newer evidence for the same identity or by an explicit
user close. No time-only expiry is proposed.

## Next-action read model

`nextAction` is a **pure projection** of durable source facts. It is never a
second authority and is not persisted as a record that can go stale. PERSIST
stores source facts, not next-action answers.

```jsonc
{
  "actor": "user | builder | supervisor | none",
  "kind": "wait | fix | grant | review_commit | retry | continue | configure",
  "summary": "one plain-language sentence",
  "reasons": ["stable rule/finding/wait IDs"],
  "checkpointId": "optional",
  "requestId": "optional",
  "userCommand": "optional literal user command",
  "automaticAction": "optional supervisor delivery/wake/retry description"
}
```

### Actor matrix

| Source state | Actor / kind | Required behavior |
| --- | --- | --- |
| Configuration failure | user / configure | Show the exact failure; no automatic review. |
| Observed user-input wait | user / wait | Name the wait; do not render reviewing. |
| Helper/evidence outstanding or quiescence unknown | supervisor / wait | No reviewer launch; show outstanding signals. |
| Quiescence timeout | supervisor / retry | Record wait failure; no hollow review; escalate repeated stalls. |
| Deterministic gate failure | builder / fix | Correct and re-request; no user grant suggestion. |
| Clean declared-approval gate | user / grant | Show results and exact approval command. |
| Permitted reviewer-failure override | user / grant or retry | Name the failing reviewer rule and allowed override only. |
| Review denial / insufficient evidence | owner / fix | Builder correction or supervisor evidence repair; no blind grant. |
| Open builder finding, undelivered | supervisor / wait | Deliver/wake automatically; no user courier prompt. |
| Open builder finding, accepted or wake sent | builder / fix | Finding remains open until same-ID resolution. |
| Wake held for folder activity | supervisor / wait | Show hold reason; release mechanically. |
| Open supervisor evidence gap | supervisor / fix | Capture/repair or escalate; never wake builder for impossible evidence. |
| Reviewer launch/timeout/parse failure | supervisor / retry | Retain prior findings; show failure separately. |
| Stale review | supervisor / retry | Mark stale and re-review the current tree when required. |
| Abandoned checkpoint claim | supervisor / retry | Recover or mark failed exactly once; no duplicate reviewer. |
| Durable stopping point reached | user / review_commit | Show completed unit and evidence; no continuation across it. |
| Collab, mute, or user-driven stage | user / wait | Automatic guidance/continuation stays suppressed. |
| Declared next work, no stopping point | builder / continue | Continue only after granted transition and quiescence. |
| No declared next work | none / wait | Do not invent a batch or prompt for one by default. |

The footer carries a compressed form. The panel leads with this projection,
then open findings, gate details, the latest requested answer, delivery/wait
state, and clearly labeled recent activity.

## Transition, turn review, and continuation ordering

- A turn covered by a granted transition review records
  `covered_by_transition`; an equivalent automatic turn review is suppressed.
- A transition with no review rule may still receive a quiescent turn backstop,
  but it is incidental origin and never changes the gate outcome.
- Pending or denied transitions never trigger next-stage continuation.
- Continuation requires a granted transition, the current execution finished,
  quiescence, no open blocking/major builder finding, no required evidence
  failure, and no reached stopping point.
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
| 3 | `REVIEWER` | Structured envelope/report, finding IDs/severity, typed failures | Supplies reliable review outcomes |
| 4 | `FINDINGS` | Durable open/resolved/superseded lifecycle, ownership, delivery state, same-ID resolution | Supplies actionable state without prose guessing |
| 5 | `TRIGGER` | Host-probed quiescence, no-op policy, honest wait/timeout states, gate-turn suppression | Supplies launch and wait inputs |
| 6 | `GATE-AUTH` | Reconcile deterministic failure, declared approval, and reviewer-only override semantics | Makes the actor matrix true in code |
| 7 | `STATE-VIS` | Pure nextAction projection, open-finding panel, full actor matrix and live UI verification | All required source facts now exist |
| 8 | `CONTAIN` | Named chronology-critical shell operations, fail-closed denial, live before-write proof, accepted residuals | Prevention is proven separately from guidance |
| 9 | `GUIDE` | Mode/episode-bounded deterministic and reviewer nudges with dedupe/wake bounds | Builds on correct triggers and finding lifecycle |
| 10 | `CONTEXT` | Existing change-only reassertion plus stage rules/done criteria | Supplies builder discipline without user restatement |
| 11 | `CONTINUE` | Quiescent continuation inside declared stopping boundaries | Consumes gates, guidance, and context without owning them |

The remaining `EVIDENCE`, `IDENTITY`, `COMMANDS`, `INTERCHANGE`, `PACKAGE`, and
`INSTALLER` items retain their requirement ownership. Dependencies may reorder
them after contract review; unrelated work is never bundled.

## Falsifiable acceptance matrix

Every case asserts durable state, reviewer-launch count, wake count, actor/kind,
and where relevant whether the write occurred. Fixtures are required; the listed
host seams also require live verification.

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
| Deterministic gate failure | Builder/fix; no grant command; correction and fresh request required. |
| Declared approval versus reviewer-failure override | User/grant only for the declared eligible case. |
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
2. Confirm that deterministic failures always require correction and a fresh
   request, or explicitly retain the current below-enforce informed-grant path
   and reconcile its wording with R-GAT-7's no-override rule.
3. Choose the no-op policy:
   - **Recommended:** retain bounded claims-only reviews, with incidental origin
     but outcome-based actionability; no semantic claim detector is required.
   - Eliminate automatic claims-only reviews, explicitly amending the existing
     no-op review requirement and losing that false-claim backstop.
   - Require a mechanically detectable verification/gate claim policy, which
     needs its own design before `TRIGGER` can lock.
4. Define the stopping unit: declared batch with completion record, terminal
   stage/instance only, or another explicit record; decide later whether
   continuation may cross it.
5. Confirm that automatic quiescence timeout always parks without review, and
   whether explicit user-requested incomplete-evidence reviews remain allowed
   with mandatory disclosure.
6. At the `CONTAIN` contract, choose the ordinary shell operations that must be
   contained and accept each residual explicitly.
7. Confirm that findings resolve or supersede only by same-ID evidence or an
   explicit user close, never by delivery or time expiry.
8. Accept the split/reordered sequence, including `VIS-SLICE` as the only
   visibility work permitted before its durable/structured dependencies exist.
