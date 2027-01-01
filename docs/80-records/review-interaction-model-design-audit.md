# Review interaction model — independent design audit

Status: final audit of revision 4; discussion input, not a gate verdict and
not an acceptance decision. Audited date: 2027-01-01.

Target: [review interaction model](../70-project/50-review-interaction-model.md)
and its staged companion edit in
`docs/70-project/20-requirements-alignment-plan.md`. Earlier companion edits
are recorded in the closure record below. Claims were checked against the
working tree, not the proposal's assertions. No runtime tests or live-host
probes were run.

Founding purpose tested:

- The user sets agents building and trusts them to follow the agreed workflow.
- The user must not remain in the critical path monitoring reviews, pumping
  delivery, or prompting every next stage/batch.
- The user still owns genuine judgment, failures, and the agreed review/commit
  stopping point.

## Verdict

**READY.** Revision 4 closes every item in the fixed checklist:
**R3-C1–C4** and **R3-N1–N3**. There are no open audit findings. This design
review ends here; the choices listed under decisions remain with the user, and
implementation details belong to the owning increment contracts.

No runtime behavior was verified; this verdict covers the documentation audit
only.

# Historical findings — revision 3 (verbatim)

These findings were written against revision 3 of
`docs/70-project/50-review-interaction-model.md`; line numbers refer to that
revision. All seven items were closed in revision 4, as recorded in the closure
record below.

### Contract-lock corrections

1. **R3-C1 — Successful correction execution is misclassified as an
   interrupted wake.** `docs/70-project/50-review-interaction-model.md:201-208`
   says an execution that ends without same-ID resolution becomes
   `wake_interrupted`. Ordinary corrections cannot meet that condition at
   execution end: `session.execution.succeeded` only schedules the asynchronous
   review afterward (`src/plugins/workflow-supervisor/index.ts:1605-1620`). The
   actor matrix then orders supervisor redelivery at
   `docs/70-project/50-review-interaction-model.md:261`, recreating the
   correction loop this design is meant to end.
   *Minimum correction:* add an `awaiting_review` execution state with
   `supervisor / wait` and no delivery/wake/retry. Reserve `wake_interrupted`
   for failed or interrupted execution; reviewer failure follows reviewer
   recovery. *Acceptance check:* a wake-triggered successful correction ending
   before review causes zero redeliveries, wakes, or retries; one review
   determines same-ID resolution; failed execution still enters
   `wake_interrupted`. Owning increment: `FINDINGS`, consumed by `TRIGGER`.

2. **R3-C2 — Finding IDs are undefined for contract-only sessions and
   instance restarts.** `docs/70-project/50-review-interaction-model.md:173-177`
   allocates IDs from a durable per-instance sequence, but contract-only review
   has no instance (`docs/20-format/10-format.md:21-22`), and a restarted
   instance can reuse `f-0001` while findings remain open across sessions.
   *Minimum correction:* use a worktree-scoped sequence or instance-namespaced
   IDs and define identity continuity across instance end/restart.
   *Acceptance check:* a blocking finding in a contract-only session receives a
   stable ID, and restart produces no collision with an open finding. Owning
   increment: `FINDINGS`.

3. **R3-C3 — The stopping-point record has no implementation owner.**
   `docs/70-project/50-review-interaction-model.md:312-318` requires an explicit
   terminal, declared-batch, or pause/stop record, but the sequence at
   `:337-350` assigns no increment to create, persist, or complete it.
   `STATE-VIS` only projects such records; `CONTINUE` only consumes them.
   *Minimum correction:* assign stopping-point declaration, completion, and
   pause records to a named increment before `STATE-VIS` and `CONTINUE`, or add
   a separately gated `STOP-UNIT` increment. *Acceptance check:* the owning
   RED contract names the record schema, persistence, completion path, and
   consumers. Owning increment: sequence assignment before `STATE-VIS`.

4. **R3-C4 — Incomplete-evidence reviews can indirectly authorize
   continuation.** An explicit incomplete-evidence review "cannot automatically
   advance a gate"
   (`docs/70-project/50-review-interaction-model.md:128-131`), but its
   structured resolutions (`:181-189`) can close findings, satisfying the
   continuation precondition at `:301-303` without a gate approval.
   *Minimum correction:* incomplete-evidence reviews emit proposed resolutions
   only; they never automatically close actionable findings or release
   continuation. Explicit user close or a complete review is required.
   *Acceptance check:* an incomplete review leaves the finding open and causes
   zero continuation wakes. Owning increments: `FINDINGS`, `TRIGGER`,
   `CONTINUE`.

### Non-blocking edits for the owning contracts

- **R3-N1 — Acceptance wording ambiguity.**
  `docs/70-project/50-review-interaction-model.md:383` says "independently of
  reviewer failure," which can imply an ordinary approval grant despite a
  failed review; current code denies before creating the pending record
  (`src/plugins/workflow-supervisor/wiring.ts:360-369`). Say "clean declared
  approval after all declared reviews pass"; a reviewer-failure denial uses
  only the separately eligible override path with failing rule IDs.
- **R3-N2 — REVIEWER scope grammar.**
  `docs/70-project/50-review-interaction-model.md:341` says "supervisor-issued
  finding IDs/severity." Write "supervisor-issued finding IDs, structured
  reviewer severity."
- **R3-N3 — Undefined `superseded` transition.** The state appears at
  `docs/70-project/50-review-interaction-model.md:193-194`, but `:187-189`
  specifies only resolution or explicit user close. Define valid same-ID
  supersession evidence or remove the state.

"Accept findings" at
`docs/70-project/50-review-interaction-model.md:275-280,387` is not classified
as a defect: it is an unresolved user decision, recorded below.

# Historical findings — revision 2 (verbatim)

These findings were written against revision 2 of
`docs/70-project/50-review-interaction-model.md`; line numbers refer to that
revision and are retained for traceability, not as the current verdict.

### Major findings

1. **`nextAction` has no precedence when several matrix rows match.**
   `docs/70-project/50-review-interaction-model.md:205-227` can simultaneously
   describe an open finding, a reached stopping point, a gate wait, and
   collab/mute. The matrix also uses values outside the stated actor/kind schema:
   `owner / fix` and `grant or retry` (`:215-216`). Multiple legitimate actors
   can act concurrently, but the contract promises one projection without a
   conflict rule.
   *Minimum correction:* define a deterministic selection order, one primary
   actor/kind, and how secondary actionable states stay visible in `reasons` or
   an explicit secondary-actions list. One conflict is a genuine user decision:
   when a stopping point is reached with major findings still open, does the
   builder fix first or does the user review/commit with findings disclosed?

2. **Mute is mapped to user action.** `docs/70-project/50-review-interaction-model.md:225`
   puts collab, mute, and user-driven stages under `user / wait`. Mute alone
   suppresses automatic guidance; it does not summon the user.
   *Minimum correction:* separate suppression reason from actor. A muted ordinary
   idle is normally `none / wait`, and suppression must not mask a higher-priority
   gate or failure state.

3. **Stable finding identity lacks an allocation and matching protocol.**
   `docs/70-project/50-review-interaction-model.md:168-184` requires same-ID
   resolution, and `:70-72` relies on identity to stop reworded findings from
   creating a new loop, but no rule assigns IDs or tells a fresh reviewer about
   open IDs. Structured IDs alone do not establish cross-review identity.
   *Minimum correction:* specify supervisor-issued IDs, open findings with IDs in
   the reviewer envelope, same-ID resolution evidence, and conservative handling
   of ambiguous matches: leave the old finding open rather than resolve or merge
   by prose similarity.

4. **The reordered sequence leaves required dependencies unordered.**
   `STATE-VIS` includes stale-review handling
   (`docs/70-project/50-review-interaction-model.md:222,284`), but stale marking
   is owned by unordered `IDENTITY`
   (`docs/70-project/20-requirements-alignment-plan.md:79`). `TRIGGER` requires
   a complete evidence window, while turn-window and completeness gaps remain in
   unordered `EVIDENCE` (`docs/70-project/20-requirements-alignment-plan.md:81,87-90`).
   Explicit review in off/manual remains `COMMANDS` work (`:74`), and
   `:290-292` leaves that order open.
   *Minimum correction:* place `IDENTITY` before full `STATE-VIS`, place the
   required `EVIDENCE` slice before `TRIGGER`/`CONTAIN`, and either order
   `COMMANDS` before promising explicit review everywhere or narrow that claim.

5. **`GATE-AUTH` treats a settled split as an ambiguity and proposes removing
   it without a rationale.** `docs/70-project/50-review-interaction-model.md:90-95`
   calls below-enforce parking contradictory and proposes removal, but
   `docs/20-format/10-format.md:33-46` explicitly distinguishes informed parking
   below `enforce` from an override. A32/A33 settled and live-tested that split:
   deterministic failure below `enforce` parks with the failing rule IDs,
   `enforce` denies, and reviewer failure alone is the only override
   (`docs/80-records/workflow-supervisor-phase-4.md:545-576`). There is no
   contradiction to reconcile unless the user deliberately changes policy.
   *Minimum correction:* preserve current semantics unless the user chooses an
   amendment; add the below-enforce informed-grant case to the actor matrix. If
   removal is chosen, name it as an A32/A33 amendment with the locked
   `wiring.test.ts` reopening and fresh gate run, not as a correctness repair.

6. **`GATE-AUTH` duplicates `COMMANDS` requirement ownership.**
   `docs/70-project/50-review-interaction-model.md:283` assigns deterministic
   failure, declared approval, and reviewer-override semantics to `GATE-AUTH`,
   while R-GAT-7 remains owned by `COMMANDS`
   (`docs/70-project/20-requirements-alignment-plan.md:164`) and
   `docs/70-project/50-review-interaction-model.md:290-292` says remaining
   ownership is unchanged.
   *Minimum correction:* remove `GATE-AUTH` if current semantics remain, or split
   semantic amendment ownership from C14/user-command authentication ownership
   explicitly.

7. **Accepted delivery can still strand a finding.** The lifecycle ends at
   `accepted`/`wake_sent`
   (`docs/70-project/50-review-interaction-model.md:172-178`), and the matrix
   then says `builder / fix` (`:217-218`). Host acceptance does not prove the
   builder started or finished a correction turn; an execution failure,
   interruption, or vanished wake leaves no named next action. Supervisor retry
   rows (`:212,221-223`) also have no bound or terminal escalation.
   *Minimum correction:* add delivery/execution failure and interrupted-wake
   states with bounded redelivery and terminal escalation; define retry budgets
   so automatic reviewer/capture retry cannot loop indefinitely.

8. **The outcome model omits `NOT_REQUESTED`.**
   `docs/70-project/50-review-interaction-model.md:140-149` defines a new outcome
   set, but R-REP-1 requires `NOT_REQUESTED` for clean no-transition checkpoints
   (`docs/10-requirements.md:405-407`), and current parsing distinguishes it
   (`src/plugins/workflow-supervisor/steering.ts:24-28`).
   *Minimum correction:* retain the raw R-REP verdict and define its projection
   into the outcome set. `NOT_REQUESTED` must not count as gate evidence or
   resolve an open finding.

### Minor findings

1. **The approval acceptance row is ambiguous.**
   `docs/70-project/50-review-interaction-model.md:311` groups declared approval
   and reviewer-failure override into "User/grant only for the declared eligible
   case." *Minimum correction:* split them into separate rows and keep
   deterministic failure as a distinct no-grant row.

2. **C6 wording still hedges an implemented status.**
   `docs/60-harnesses/opencode/20-authority-boundary.md:152-159` says C6 is "no
   longer wholly unsatisfied." *Minimum correction:* state that C6
   protected-path denial is implemented and the remaining R-GAT-9
   configuration-resolution residual belongs to `COMMANDS`.

### What changed since revision 1

- Authority and quiescence: explicit builder correction for deterministic
  failure; host probes before `TRIGGER` locking; `quiescence unknown` fallback;
  no-hollow-review timeout.
- Review state: orthogonal origin/outcome/scope/ownership; incidental origin no
  longer suppresses consequential findings; failed reviews change no resolution;
  supervisor evidence gaps never wake the builder.
- Read model and sequence: durable finding lifecycle; `nextAction` explicitly a
  pure projection; small `VIS-SLICE`, then `PERSIST`/`REVIEWER`/`FINDINGS`/
  `TRIGGER`/`STATE-VIS` instead of full `STATE-VIS` first.
- Scope and documentation: draft status; typed explicit question; mode-bounded
  Guide; machinery-gap ownership; transition/turn/continuation ordering;
  explicit stopping-unit choices; `CONTEXT` separated from `CONTINUE`; corrected
  current-state claims, containment acceptance, acceptance matrix, OBS-ISO,
  unattended-goal, and C6 residual wording.

## Closure record for prior findings

- **Revision 1 — six blockers and twelve major / four minor findings:**
  substantively corrected across revisions 2 and 3; original wording retained
  verbatim below for traceability, not as current blockers.
- **R2-M1 — `nextAction` precedence:** closed at revision 3
  `:223-249,275-288`; boundary conflict is a user decision.
- **R2-M2 — mute mapped to user action:** closed at `:282-288`.
- **R2-M3 — finding identity protocol:** core closed at `:173-189`;
  scope/restart gap **R3-C2** closed in revision 4.
- **R2-M4 — dependency order:** `IDENTITY` and `EVIDENCE-WINDOW` added at
  `:343-345`, `COMMANDS` scoped at `:131-132,357-362`; stopping-record
  ownership **R3-C3** closed in revision 4.
- **R2-M5 — false `GATE-AUTH` ambiguity:** closed at `:87-95,352-355` and in
  `docs/20-format/10-format.md:33-46`,
  `docs/50-engine/10-port-guidance.md:403-408`.
- **R2-M6 — `GATE-AUTH` ownership overlap:** closed by removing `GATE-AUTH`;
  R-GAT-7 remains with `COMMANDS`.
- **R2-M7 — delivery recovery:** core closed at `:191-215`; successful
  correction regression **R3-C1** closed in revision 4.
- **R2-M8 — `NOT_REQUESTED` omitted:** closed at `:146-150,389`.
- **R2 minor 1 — approval acceptance wording:** split at `:381-384`; residual
  wording **R3-N1** closed in revision 4.
- **R2 minor 2 — C6 hedging:** closed in
  `docs/60-harnesses/opencode/20-authority-boundary.md:152-156`.

## Revision 4 closure (fixed checklist)

Line numbers refer to `docs/70-project/50-review-interaction-model.md`
revision 4.

- **R3-C1 — closed:** `awaiting_review` state and zero redelivery/wake/retry
  rules (`:209-220`), matrix row (`:278`), acceptance case (`:410`).
- **R3-C2 — closed:** durable worktree-scoped sequence used by contract-only
  sessions and never reset on instance end/restart (`:175-179`), acceptance
  case (`:411`).
- **R3-C3 — closed:** `STOP-UNIT` owns the record schema, declaration,
  completion, and pause/stop paths (`:342-344`), precedes `STATE-VIS` and
  `CONTINUE` (`:366-371`), and is reflected in
  `docs/70-project/20-requirements-alignment-plan.md`.
- **R3-C4 — closed:** incomplete-evidence reviews emit proposed resolutions
  only (`:188-190`), cannot satisfy continuation preconditions (`:315-319`),
  and have an acceptance case (`:412`).
- **R3-N1 — closed:** clean declared approval requires all declared reviews to
  pass; reviewer denial uses only the separate eligible override (`:270,404`).
- **R3-N2 — closed:** REVIEWER scope separates supervisor-issued finding IDs
  from structured reviewer severity (`:361`).
- **R3-N3 — closed:** complete-review same-ID evidence can mark a finding
  superseded; rewording alone is never evidence (`:183-187`).

## Audit closure rule

This audit is closed. All seven fixed-checklist IDs are closed; no further
audit loop or new finding class is scheduled from this report. Remaining user
choices are listed below, and implementation details belong to the owning
increments' RED contracts.

## Decisions that must remain with the user

The audit found no open defects. These choices remain with the user:

- Whether the three-lane model becomes the governing contract.
- Whether no-op turns always receive claims-only review, receive it only under
  a mechanically detectable claim policy, or receive none.
- The exact review/commit stopping unit and whether continuation may cross it
  later; at that boundary with major findings open, whether fixes come first or
  the user reviews with findings disclosed.
- What "accept findings" authorizes: an explicit user close, or review/commit
  while findings remain open and disclosed. This was previously misclassified
  as an audit finding and must not be inferred from row order or prose.
- Whether quiescence timeout always parks without review, and who may
  explicitly authorize any incomplete-evidence review.
- Which ordinary shell operations must be contained and which residuals are
  accepted.
- When an actionable or requested review may be superseded, expired, or
  considered resolved; delivery alone must not settle that decision.
- Whether to retain the settled below-enforce informed-grant behavior or
  explicitly amend A32/A33 through a recorded, gated change.
- Whether to accept the split/reordered sequence, including `VIS-SLICE` as the
  only visibility work before durable/structured dependencies.

## Claims verified against code/docs

- **Recency problem:** verified. `latestSessionReview` selects the newest
  completed/failed review for the session
  (`src/plugins/workflow-supervisor/supervision.ts:184-227`); the panel selects
  the newest completed report from the last ten worktree checkpoints
  (`src/plugins/workflow-supervisor/index.ts:147-161`). Unrelated-session
  displacement applies to the panel, not the session-filtered badge.
- **Existing settlement/delivery:** verified as partial mechanisms, not
  blank-slate gaps.
- **Request/grant separation:** verified. Clean no-approval requests advance
  through supervisor code; review denial returns without advancement
  (`src/plugins/workflow-supervisor/wiring.ts:322-401`). Record-before-grant
  durability remains incomplete
  (`src/plugins/workflow-supervisor/wiring.ts:507-512`).
- **Current review protocol:** prose verdict/severity parsing is still in use;
  reliable finding identity is not already implemented.
- **Current continuation:** no automatic next-stage/batch builder continuation
  was found after `stage-advanced`; existing wakes concern findings delivery.
- **Prevention:** enforce-mode edit/write scope and lock denial exists;
  general stage-scoped shell containment does not. The proposal appropriately
  preserves the cooperative-agent rather than security-boundary model.
- **No current `nextAction`, review-class model, or full quiescence
  implementation** was found.
- **OBS-ISO corrected status:** verified. Per-event dispatch and
  `runBackgroundTask` name failures while preserving the subscription degraded
  path (`src/plugins/workflow-supervisor/index.ts:583-599,600-621,1513-1520`),
  matching the implemented status in
  `docs/70-project/20-requirements-alignment-plan.md:77`.
- **Below-enforce informed parking:** verified as current code and settled
  contract (`src/plugins/workflow-supervisor/wiring.ts:239-254`;
  `docs/20-format/10-format.md:33-46`;
  `docs/80-records/workflow-supervisor-phase-4.md:545-576`).
- **R-REP-1 verdict vocabulary:** verified. `NOT_REQUESTED` is required for
  clean no-transition checkpoints (`docs/10-requirements.md:405-407`) and
  recognized by current parsing (`src/plugins/workflow-supervisor/steering.ts:24-28`).
- **Revision 3 factual basis:** successful execution schedules the
  post-turn review (`src/plugins/workflow-supervisor/index.ts:1605-1620`);
  contract-only sessions have no instance (`docs/20-format/10-format.md:21-22`);
  a review denial returns without creating a pending approval
  (`src/plugins/workflow-supervisor/wiring.ts:360-369`). These ground R3-C1,
  R3-C2, and R3-N1.
- **Working-tree scope:** revision 4 stages two documentation files —
  `docs/70-project/50-review-interaction-model.md` and
  `docs/70-project/20-requirements-alignment-plan.md`. The earlier five-file
  companion set is clean in the current working tree; only this report is
  modified. No runtime source or test file was changed by the implementor.

## Claims not assessed

- No tests or fresh live-host probes were run; prior host observations quoted
  in code were not independently reproduced.
- Actual rendered UI behavior and the real-world frequency of displacement,
  premature review, or user pumping were not measured.
- The claimed verbal acceptances were not verifiable from the supplied
  repository state or available history.
- The complete 68-requirement status counts and historical test totals were not
  recomputed.
- Companion internals and downstream-project behavior were outside this audit.
- Whether common turns can be proven quiescent on this host remains unproven.

## Evidence that would disprove or make this direction unnecessary

- Representative live traces showing no premature reviews, no actionable
  displacement, and no user-pumped delivery/stage continuation under the
  current implementation.
- A completed host probe showing that the required quiescence state is
  unavailable, with conservative unknown-wait handling producing persistent
  stalls; that would favor explicit-transition-only review over this trigger
  design.
- A before/after run showing unchanged or increased user interventions,
  duplicate gate/turn reviews, correction wakes, or minor/noise findings after
  the new model lands.
- Any state-matrix case where two true rows yield different `nextAction`, where
  mute maps to a user action, or where `nextAction` names a different
  actor/action from the actual transition, delivery, or permission authority;
  that would falsify the read-model architecture rather than merely its
  presentation.

# Original findings — revision 1 (retained verbatim)

These findings were written against revision 1 of
`docs/70-project/50-review-interaction-model.md`; line numbers refer to that
revision and are retained for audit traceability, not as the current verdict.

## Blocking findings

1. **A failed deterministic gate is incorrectly presented as user-grantable.**
   `docs/70-project/50-review-interaction-model.md:155-161` suggests
   `/interlock-transition` after a RED scope failure. Failed deterministic rules
   are not overridable inside the gate (`docs/10-requirements.md:561-569`);
   enforce denial returns before creating a pending request
   (`src/plugins/workflow-supervisor/wiring.ts:220-222`), and the grant path
   requires that pending record
   (`src/plugins/workflow-supervisor/wiring.ts:482-488`).
   *Minimum correction:* make scope failure `BUILDER — fix and re-request`;
   reserve `grant` for declared approvals and the specifically permitted
   reviewer-failure override. Label any below-enforce exception explicitly.

2. **The blocked-on-user guarantee assumes events the implementation says the
   host does not deliver.** The contract requires permission waits to suppress
   review and render as user waits
   (`docs/70-project/50-review-interaction-model.md:88-102`). The event handler
   records that `permission.v2.*` events were not delivered in the prior live
   probe (`src/plugins/workflow-supervisor/index.ts:1540-1546`). Current
   settlement tracks child sessions, not general evidence/tool quiescence
   (`src/plugins/workflow-supervisor/settle.ts:22-75`).
   *Minimum correction:* define the host-observable quiescence state machine and
   probe every required event before accepting the contract. Until permission
   waits are observable, report `quiescence unknown`, not `blocked on user`.

3. **Timeout behavior contradicts the acceptance criterion.** A deadline may
   end a non-quiescent wait
   (`docs/70-project/50-review-interaction-model.md:97-99`), but the acceptance
   criteria say no automatic review starts while required evidence is
   outstanding (`docs/70-project/50-review-interaction-model.md:221-223`).
   *Minimum correction:* choose one rule. The safe rule is: quiescence timeout
   records a supervisor/evidence wait failure and launches no hollow review;
   reviewer timeout remains a separate failure after launch.

4. **One review class cannot represent real reviews.** A transition-request
   review is both `gate` and, by the table's wording, a builder-readiness
   `requested` review; an explicit requested review can be `failed`; a no-op
   claims review can produce a major finding, conflicting with its mandatory
   `incidental` classification
   (`docs/70-project/50-review-interaction-model.md:104-123`). That makes the
   no-op displacement guarantee ambiguous
   (`docs/70-project/50-review-interaction-model.md:219-220`).
   *Minimum correction:* separate trigger/origin, outcome, and session scope.
   Allow multiple retained actionable findings rather than one review
   superseding another wholesale.

5. **`nextAction` is not yet a complete deterministic read model.** The
   precedence list covers only *undelivered* actionable findings, omitting
   delivered-but-unresolved findings, and groups pending with denied gates
   although they require different actors
   (`docs/70-project/50-review-interaction-model.md:131-153`). A delivery
   acknowledgement proves host acceptance, not resolution, and unacknowledged
   deliveries expire from re-arm after twelve hours
   (`src/plugins/workflow-supervisor/supervision.ts:51-101`). Current
   unresolved-review state is memory-backed and can be cleared by prompt
   admission (`src/plugins/workflow-supervisor/steering.ts:199-252`).
   *Minimum correction:* specify a durable finding lifecycle and an actor
   matrix for every gate outcome, delivery state, wait, failure, stale/unknown
   record, and abandoned claim.

6. **`STATE-VIS` cannot satisfy its stated scope first.** It depends on reliable
   severity/finding identity and durable lifecycle state, yet `REVIEWER` is
   fourth and `PERSIST` third
   (`docs/70-project/50-review-interaction-model.md:200-208`). Current severity
   detection is prose matching
   (`src/plugins/workflow-supervisor/steering.ts:53-84`), while
   active/reviewing/held-wake state is in memory
   (`src/plugins/workflow-supervisor/index.ts:377-392`).
   *Minimum correction:* retain `PERSIST` as the next durability-only
   increment, put `REVIEWER` before actionable retention, and supply durable
   trigger/wait inputs before claiming the full `nextAction` contract. Split
   `STATE-VIS` if a smaller presentation-only slice is desired.

## Major findings

1. **Discussion is written as acceptance while the same document requests
   acceptance.** `docs/70-project/50-review-interaction-model.md:3-6` calls the
   three-lane model accepted, but `:233-241` asks the user to accept it and
   confirm the stopping point; `:183-188` also asserts an accepted batch
   boundary.
   *Minimum correction:* mark all four decisions proposed until explicit
   acceptance, or cite an actual decision record.

2. **The bounded no-op option lacks a mechanical claim detector.** “Only when a
   turn makes a verification/gate claim” requires classification before launch
   (`docs/70-project/50-review-interaction-model.md:104-111`), while the current
   mechanical classifier examines tool activity, not claim semantics
   (`src/plugins/workflow-supervisor/routing.ts:57-97`). Eliminating
   claims-only reviews also changes the adopted requirement that no-op turns are
   reviewed claims-only (`docs/10-requirements.md:242-251`).
   *Minimum correction:* explicitly amend that requirement if desired. The
   simpler safe default is retaining claims-only reviews with incidental
   *origin* but outcome-based actionability; eliminating them removes the
   automatic false-completion/false-verification backstop.

3. **“Explicit user question” is too broad.**
   `docs/70-project/50-review-interaction-model.md:110` can mean every
   conversational question launches review, contradicting the settled rule that
   review-process meta-questions are not review assignments
   (`docs/90-reference/10-challenges.md:98-104`).
   *Minimum correction:* say an explicit checkpoint's typed question, such as
   `/interlock-review <question>`.

4. **Guidance is not bounded by existing mode and episode authority.** Below-
   enforce nudges are introduced inside Prevent
   (`docs/70-project/50-review-interaction-model.md:42-69`), although advisory
   mode sends no builder messages (`docs/10-requirements.md:63-74`). The
   proposal also omits existing collab/mute/user-driven-stage suppression.
   *Minimum correction:* keep Prevent limited to deterministic prevention; put
   below-enforce guidance in Guide, only where steering is authorized,
   preserving collab, mute, and user-driven-stage behavior. Routine correction
   must use automatic delivery/wake, not `suggestedPrompt` courier work.

5. **Evidence corrections can recreate the unwinnable correction loop.** The
   `actionable` class includes “required evidence correction” and may wake the
   builder (`docs/70-project/50-review-interaction-model.md:121`). The challenge
   log explicitly requires evidence the machinery cannot collect to be
   classified as a machinery gap, never a builder failure
   (`docs/90-reference/10-challenges.md:332-342,418-432`).
   *Minimum correction:* distinguish builder-actionable findings from
   supervisor evidence/capture gaps; the latter must park or escalate without
   waking the builder to attempt an impossible correction.

6. **Transition review, turn review, and continuation have no ordering rule.**
   Transition review and advancement run inside the builder's transition tool
   (`src/plugins/workflow-supervisor/index.ts:770-808`), after which turn-end
   automatically schedules another review
   (`src/plugins/workflow-supervisor/index.ts:1605-1620`). The proposal does not
   say when that backstop is redundant or when a next-stage wake may fire
   (`docs/70-project/50-review-interaction-model.md:71-86,177-192`).
   *Minimum correction:* define correlation/suppression for gate-covered turns
   and require the current execution to finish and become quiescent before
   next-stage continuation. Failed or pending transitions must never trigger
   continuation.

7. **The batch stopping point has no durable definition.** The contract derives
   `review_commit` from a completed batch
   (`docs/70-project/50-review-interaction-model.md:147-149,177-188`), but
   “batch” is absent from the workflow vocabulary and records
   (`docs/30-glossary.md:39-64`).
   *Minimum correction:* define the user's stopping unit and its completion
   record, or use an existing instance/terminal-stage boundary. Otherwise the
   UI cannot deterministically know that review/commit is next.

8. **`CONTINUE` overlaps the existing `CONTEXT` increment.** Stage-context
   injection is bundled with autonomous continuation
   (`docs/70-project/50-review-interaction-model.md:208`), while `CONTEXT`
   already owns change-only context reassertion
   (`docs/70-project/20-requirements-alignment-plan.md:44`;
   `docs/10-requirements.md:466-470`).
   *Minimum correction:* split stage context from continuation or explicitly
   amend ownership; do not implement the same requirement under two increments.

9. **The current-state diagnosis overstates two gaps.** Child-helper defer,
   durable re-arm, and forced-capture provenance already exist
   (`src/plugins/workflow-supervisor/settle.ts:1-9,107-118`;
   `src/plugins/workflow-supervisor/index.ts:1350-1433`), and delegate findings
   already wake automatically (`src/plugins/workflow-supervisor/index.ts:1278-1304`).
   *Minimum correction:* narrow “turn end is treated as settled” and “the user
   is the delivery pump” to the remaining uncovered tool/evidence states,
   host-failure paths, and next-stage/batch continuation.

10. **Review and gate are already separate in the footer.** The badge carries
    distinct `gate` and `review` fields
    (`src/plugins/workflow-supervisor/supervision.ts:261-271`), rendered
    separately (`src/plugins/workflow-supervisor/tui.tsx:476-488`). The panel
    instead leads with the newest worktree report and has no gate/next-action
    section (`src/plugins/workflow-supervisor/tui.tsx:272-305`).
    *Minimum correction:* target the panel and actionable read model rather
    than describing the whole UI as conflated.

11. **Containment acceptance is too elastic.** The proposal correctly
    distinguishes detection from prevention and avoids claiming a security
    boundary (`docs/70-project/50-review-interaction-model.md:42-55`), but
    “contained or explicitly reported as unclosed” can pass without containing
    any required ordinary path (`:226-227`).
    *Minimum correction:* name the chronology-critical shell operations that
    must be contained, their fail-closed behavior, live before-write evidence,
    and four-part accepted limitations for every residual, following
    `docs/90-reference/10-challenges.md:463-475,517`.

12. **Acceptance criteria are not yet falsifiable.**
    `docs/70-project/50-review-interaction-model.md:215-231` lists invariant
    prose without a state matrix, launch/wake counts, reload cases, or live-host
    probes.
    *Minimum correction:* require fixtures plus live verification for
    outstanding child/tool/permission waits, quiescence and reviewer timeouts,
    no-op major findings, unrelated sessions, denied versus pending gates,
    reload during waits, clean transition continuation, batch stopping, and
    shell writes. Assert reviewer-launch count, wake count, durable state,
    actor/kind, and whether the write occurred.

## Minor findings

1. **Derived state is ambiguously scheduled for persistence.** `nextAction` is
   derived from durable state
   (`docs/70-project/50-review-interaction-model.md:131-132`), but `PERSIST`
   later mentions “next-action records” (`:204`).
   *Minimum correction:* persist source facts only; keep `nextAction` a pure
   projection so it cannot become a stale second authority.

2. **Unattended-status wording is stale.** The goal is now adopted
   (`docs/10-requirements.md:626-645`), while `docs/30-glossary.md:126`,
   `docs/60-harnesses/opencode/10-implementation.md:278-284`, and
   `docs/50-engine/10-port-guidance.md:324-330` still say unattended
   behavior/mechanics are not adopted.
   *Minimum correction:* distinguish the adopted continuation goal from the
   still-unadopted formal `supervision` policy axis;
   `docs/20-format/10-format.md:15-18` can retain the latter distinction.

3. **OBS-ISO's harness status is stale.**
   `docs/60-harnesses/opencode/10-implementation.md:14-22` still describes
   per-event isolation as a gap, contradicting the accepted implemented status
   in `docs/70-project/20-requirements-alignment-plan.md:77`.
   *Minimum correction:* update the active harness status and retain the
   historical incident in records.

4. **C6's authority-boundary residual is stale.**
   `docs/60-harnesses/opencode/20-authority-boundary.md:152-159` says C6
   remains unsatisfied, while the alignment inventory records it implemented
   with a narrower ordinary-enforce residual
   (`docs/70-project/20-requirements-alignment-plan.md:56,166`).
   *Minimum correction:* narrow the residual to the remaining
   configuration-resolution path.
