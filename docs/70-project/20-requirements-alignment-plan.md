# Requirements alignment plan

Status: accepted implementation plan (2026-12-29). The requirements-alignment
review's sequence is approved project posture: build the alignment inventory,
repair C6 first, then close the remaining conformance gaps in separate gated
increments. This document is active planning, not a gate contract.

Baseline: the review's recorded baseline at `5691cc0` was 453 passing tests,
1,532 assertions across 24 files, clean tree, with no installer implementation.
The documentation restructure and Interlock rename are complete before this
plan; the implementation path `src/plugins/workflow-supervisor/` is retained.

Sequencing note (2027-01-01): revision 4 of the [review interaction model](50-review-interaction-model.md)
is accepted. **Priority: reach the first dogfooding-capable milestone in filament
as soon as possible.** That milestone is complete `STATE-VIS`, reached through
`PERSIST` → `REVIEWER` → `FINDINGS` → `IDENTITY` → `EVIDENCE-WINDOW` →
`TRIGGER` → `STOP-UNIT` → `STATE-VIS`. `VIS-SLICE` is complete (RED gate and
implementation gate both SUPPORTS_TRANSITION); `PERSIST` is next. Until the
milestone, defer remaining `EVIDENCE` work, `COMMANDS`, `INTERCHANGE`, `PACKAGE`,
and `INSTALLER`; `CONTAIN` waits until `enforce` is actually used. `GUIDE`,
`CONTEXT`, and `CONTINUE` follow the dogfooding milestone before unrelated work.
There is no `GATE-AUTH` while current informed-parking semantics remain, so
R-GAT-7 ownership stays with `COMMANDS`. Stage context stays in `CONTEXT`,
separate from `CONTINUE`; `STATE-VIS` claims enabled sessions only.

## Status vocabulary

- **Implemented** — current OpenCode code and tests satisfy the requirement's
  observable behavior. Evidence is a code seam or an active test.
- **Partial** — some clauses are present, but a named clause is missing or is
  only proposal-level.
- **Gap** — absent or contradicted in the current implementation.
- **Probe** — host behavior must be verified before relying on it.

## Ordered increments

Every implementation item is its own increment: contract → RED suite →
registered `workflow-reviewer` RED gate → lock → implementation →
implementation gate. Locked suites move only by recorded amendment and a fresh
run.

| Order | Increment | Scope | Requirements owned |
| --- | --- | --- | --- |
| 1 | `ALIGN` (this document) | Complete inventory and OpenCode status notes; no runtime change. | Documentation only |
| 2 | `C6` | Policy, workflow-definition, and runtime-state write denial in every mode, off/manual, and every hook-failure path. | R-ACT-2, R-GAT-9 |
| 3 | `OBS-ISO` | Isolate each event dispatch and fire-and-forget task; record named incidents; keep later events alive. | R-OBS-8 |
| 4 | `PERSIST` | Hash-chained checkpoint ledger, atomic/mutex-serialized checkpoint files, evidence-last ordering, abandoned-claim recovery, durable incident references, record-before-grant. | R-LED-2, R-LED-3, R-LED-4, R-LED-5, R-LED-6, R-GAT-10 |
| 5 | `REVIEWER` | Durable structured envelope, closed structured `report.json` plus human rendering, typed failure classification, repeat IDs, reviewer isolation/bounds, report mode validation. | R-REV-1, R-REV-5, R-REV-6, R-REV-8, R-REP-1, R-REP-2, R-REP-3, R-REP-4, R-EVI-5, R-STG-3, R-GAT-2 |
| 6 | `EVIDENCE` | Durable write-event window, whole-log observation, prompt-event capture and child-write attribution, source completeness flags, explicit size limits and truncation blocking. | R-OBS-5, R-OBS-9, R-EVI-1, R-EVI-2, R-EVI-3, R-EVI-4, R-EVI-7 |
| 6 | `IDENTITY` | Explicit question normalization and attempts, `earlier` pointers, failed-capture identity, post-review staleness. | R-OBS-3, R-OBS-7 |
| 6 | `COMMANDS` | Off/manual review, reload command and pin checks, user-scoped settings, command cancellation and validation, configuration fail-closed and error surfaces, approval-surface residuals. | R-ACT-1, R-ACT-6, R-ACT-8, R-ACT-9, R-ACT-10, R-ERR-1, R-GAT-7 |
| 6 | `CONTEXT` | Reassert context only when state changes, not on every model call. | R-STG-4 |
| 6 | `INTERCHANGE` | Portable definition/record shapes, git-object snapshots, extension-preserving readers, shared-mutex and takeover gaps, adoption baseline. | R-ACT-4, R-ACT-7, R-EVI-6, R-FMT-1, R-FMT-2, R-FMT-3, R-FMT-4, R-FMT-5 |
| 7 | `PACKAGE` | Package layout and actual-tarball contents; decide fixture/skill/reviewer sources of truth; amend the doctor contract for install-time checks. | Packaging; no R-* runtime requirement owned |
| 8 | `INSTALLER` | Idempotent installer against the settled package and doctor contract; retain the root usability warning. | Packaging; no R-* runtime requirement owned |

## Requirement inventory

### Activation and policy (R-ACT)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-ACT-1 | Partial | `policy.ts:324-346` treats absent/off as null; `observer.ts:192-195,316-322` and `index.ts:752-756` return `disabled` for explicit review too, blocking the required off/manual path. | COMMANDS |
| R-ACT-2 | Implemented | C6 implementation: `protected-paths.ts:39-137` classifies policy/definition/state roots and real paths; `index.ts:855-1012` denies protected edit/write in every mode and failure path; `c6.test.ts` locked 24 tests; `docs/80-records/c6-implementation-gate.md` SUPPORTS_TRANSITION. | — |
| R-ACT-3 | Implemented | `policy.ts:184-270` validates required fields, optional portable `reviewChoreTurns`/`muteTitles`, unknown fields, contract path; `resolveWorkflowPolicy` checks containment. | — |
| R-ACT-4 | Partial | `definition.ts:709-782` resolves project/builtin tiers and records pins; `index.ts:416-418` does not pass a user root, so production resolution has no user tier. | INTERCHANGE |
| R-ACT-5 | Implemented | `policy.ts:292-371` resolves the policy from the main repository while keeping the worktree for contract/state; `observer.ts:40-53,176-184` scopes observers by canonical location. | — |
| R-ACT-6 | Partial | Policy parse errors surface via `index.ts:118-130,502-537` and `observer.ts:55-88,159-173`; `index.ts:953-972,1051-1053` swallow definition-resolution errors and can continue an automatic review instead of failing closed. | COMMANDS |
| R-ACT-7 | Partial | `instances.ts:236-266` records commit and contract hash at start; it does not record the full adoption baseline (test manifest once locks exist). | INTERCHANGE |
| R-ACT-8 | Gap | No user-scoped settings schema; reviewer identity/profile is only user-scoped agent configuration (`docs/60-harnesses/opencode/10-implementation.md:345`). | COMMANDS |
| R-ACT-9 | Gap | `definition.ts:804-834` has reload-pin functions, but no RPC/TUI reload caller exists (`docs/60-harnesses/opencode/10-implementation.md:346`). | COMMANDS |
| R-ACT-10 | Partial | Interactive commands exist in `tui.tsx`; there is no reload command, and registration, pin checks, cancellation, and validation clauses are not audited or implemented. | COMMANDS |

### Observation and checkpoints (R-OBS)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-OBS-1 | Implemented | `index.ts` event path calls `observer.handleExecutionSucceeded`; `observer.ts:219-227` chore skip; `routing.ts:79-97` classifies chore/no-op/unknown; no per-token/per-tool review path. | — |
| R-OBS-2 | Partial | `observer.ts:192-195` returns `disabled` before the manual call in `observer.ts:316-322`; off/absent policy also disables explicit review, contrary to the manual-review clause. | COMMANDS |
| R-OBS-3 | Gap | `evidence.ts:125-143` hashes the raw question; `observer.ts:90-92,229-240` uses only session/trigger/evidence hash, with no attempt or `earlier` pointer. | IDENTITY |
| R-OBS-4 | Implemented | `observer.ts:176-184` ignores reviewer sessions, review metadata, and automatic child sessions; permission hooks apply to every session. | — |
| R-OBS-5 | Partial | `evidence.ts:158-161,211-214` blocks only a truncated working diff; prompt/assistant text have no explicit 2 MiB/512 KiB cut or recorded truncation flag. | EVIDENCE |
| R-OBS-6 | Implemented | `observer.ts:40-53,176-184` canonicalizes and compares locations; `index.ts:582-668` keeps one observer per directory. | — |
| R-OBS-7 | Gap | `observer.ts:247-306` completes the review without a post-review tree comparison or `stale` mark (`docs/60-harnesses/opencode/10-implementation.md:349`). | IDENTITY |
| R-OBS-8 | Implemented | `index.ts:1514-1705` wraps each event body with `event_handler_failed`, context/prompt hook catches record `hook_failed`, `runBackgroundTask` (`:583-599`) records `background_task_failed` for event-path fire-and-forget tasks; locked `obs-iso.test.ts` 9 tests; `docs/80-records/obs-iso-implementation-gate.md` SUPPORTS_TRANSITION. | — |
| R-OBS-9 | Gap | `observer.ts:325-334` buffers events in memory; `evidence.ts:49-69` derives the turn window from `session.execution.started`; no `windowEnd` ledger field. | EVIDENCE |

### Evidence (R-EVI)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-EVI-1 | Partial | `index.ts:591-653` captures diff/status, request/assistant text, contract, modes, provenance; provenance has no captured-at time field and uses transcript-derived request text. | EVIDENCE |
| R-EVI-2 | Gap | `evidence.ts:10-15,180-185,223-227` records completeness for workingDiff/turnDiff/events/steeringLog; required prompt and assistant-text flags are absent. | EVIDENCE |
| R-EVI-3 | Gap | `transitions.ts:373-418` evaluates the cycle-scoped write log; whole-log `unobserved` is not computed; `docs/60-harnesses/opencode/10-implementation.md:351`. | EVIDENCE |
| R-EVI-4 | Partial | `chronology.ts:50-...` and `transitions.ts:373-427` implement observed-order verdicts with enforce/unknown split; the cycle-scoped observation and missing whole-log unobserved set leave the rule incomplete. | EVIDENCE |
| R-EVI-5 | Partial | `reviewer.ts:29-155` includes question precedence, changed files, rubric, verified rules (display strings), provenance, follow-up/no-op markers; `Mode: checkpoint` is hardcoded and there is no structured `full` mode or envelope file. | REVIEWER |
| R-EVI-6 | Gap | `instances.ts:139-158` copies snapshot blobs under the state directory; required VCS-tree-object capture and explicit evidence limits are absent (`docs/60-harnesses/opencode/10-implementation.md:352`). | INTERCHANGE |
| R-EVI-7 | Gap | `index.ts:72-94,591-595` derives the request from session context messages; the prompt hook at `:829-838` is used only for steering admission; no child `agentId` write attribution (`docs/60-harnesses/opencode/10-implementation.md:353`). | EVIDENCE |

### Reviewer (R-REV)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-REV-1 | Partial | `reviewer.ts:177-225` creates one fresh `workflow-reviewer` session per checkpoint with a read-only agent; host isolation from builder plugins/instructions/MCP is recorded as unprobed (`docs/60-harnesses/opencode/10-implementation.md:101-120`). | REVIEWER |
| R-REV-2 | Implemented | `src/agents/workflow-reviewer.md:13-19,52-55` binds the reviewer to evidence, forbids trusting summaries, and requires unknown over guessing; envelope supplies paths and provenance. | — |
| R-REV-3 | Implemented | `src/agents/workflow-reviewer.md:26-55,73-95` scopes the review, groups symptoms, and defines stopping conditions without a finding cap. | — |
| R-REV-4 | Implemented | `src/agents/workflow-reviewer.md:18-20` and the read-only agent fence prohibit edits, test runs, delegation, and stage advancement. | — |
| R-REV-5 | Partial | `reviewer.ts:189-204` enforces a 5-minute deadline and interrupts the reviewer; no configurable deadline, turn/spend limits, or command cancellation path (`docs/60-harnesses/opencode/10-implementation.md:215-232`). | REVIEWER |
| R-REV-6 | Gap | `reviewer.ts:206-212` collapses unsuccessful/empty outcomes into generic failure; `review.ts:51-56` exposes only error/timeout/unparseable; no schema-based classification (`docs/60-harnesses/opencode/10-implementation.md:354`). | REVIEWER |
| R-REV-7 | Implemented | `reviewer.ts:223-225,240-265` archives and verifies reviewer sessions, logs failed archives, and leaves sessions retrievable by ID; agent is hidden (`src/agents/workflow-reviewer.md:4`). | — |
| R-REV-8 | Partial | `src/agents/workflow-reviewer.md` states most invariants, including rules as written and environment scope; `verifiedRules` is a display string and the machinery-gap/structured-evidence clauses are not fully represented. | REVIEWER |

### Report and verdicts (R-REP)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-REP-1 | Partial | `reviewer.ts:134` always emits `Mode: checkpoint`; the prose report contract in `src/agents/workflow-reviewer.md:100-116` is not schema-validated and has no `full` path. | REVIEWER |
| R-REP-2 | Partial | `src/agents/workflow-reviewer.md:106-112` asks for finding fields, but `steering.ts:53-84` discovers severity/repeats with prose heuristics; no structured finding identity or validation. | REVIEWER |
| R-REP-3 | Partial | `src/agents/workflow-reviewer.md:113-114` requests missing-evidence notes, but they are prose and are not validated or surfaced as structured unknowns. | REVIEWER |
| R-REP-4 | Gap | `steering.ts:24-84` and `reviewer.ts:18-27` regex-extract prose; no `report.json`, closed schema validation, or structured report artifact (`docs/60-harnesses/opencode/10-implementation.md:355`). | REVIEWER |

### Ledger and state (R-LED)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-LED-1 | Implemented | `state.ts:19,94-108` defines the per-worktree `.opencode/workflow-state/` root and rewrites its self-ignore; `policy.ts:336` reads committed policy separately. | — |
| R-LED-2 | Partial | `state.ts:295-340` hash-chains the instance/transition ledger, but `ledger.ts:37-89` writes the checkpoint `index.jsonl` without sequence or hash fields; checkpoint entries are not in the chained ledger. | PERSIST |
| R-LED-3 | Partial | `ledger.ts:46-63` writes checkpoint/evidence/events/report.md; it lacks the durable reviewer envelope and structured `report.json` (`docs/60-harnesses/opencode/10-implementation.md:303`). | PERSIST |
| R-LED-4 | Partial | `ledger.ts:37-47` uses a persistent directory claim; no abandoned-claim recovery or closing-entry lookup exists (`observer.ts:229-306`). | PERSIST |
| R-LED-5 | Partial | `incidents.ts:10-30` records diagnostics without `ledgerSeq`; `ledger.ts:87-90` uses a separate `errors.jsonl`; incident entries do not reference related ledger entries. | PERSIST |
| R-LED-6 | Gap | `ledger.ts:37-68` writes checkpoint files without atomic replacement or the state mutex, and writes evidence before events; `observer.ts:229-245` claims/writes outside the mutex. | PERSIST |

### Steering (R-STG)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-STG-1 | Implemented | `steering.ts:162-196` delivers blocking/major reports; `index.ts:1072-1142` sends one attributed synthetic message with checkpoint metadata; minor-only reports do not deliver. | — |
| R-STG-2 | Implemented | `steering.ts:152-168` returns no delivery for no-findings and minor-only reports; `index.ts:1162-1168` records minor-only as report-only. | — |
| R-STG-3 | Partial | `steering.ts:175-196` checks prose `hasRepeats` and uses checkpoint identity; there are no structured finding IDs, delivered-finding IDs, or reviewer repeat references (`steering.ts:53-80`). | REVIEWER |
| R-STG-4 | Gap | `index.ts:810-823` appends the supervisor paragraph on every context event; no state fingerprint or unchanged-state suppression (`docs/60-harnesses/opencode/10-implementation.md:356`). | CONTEXT |
| R-STG-5 | Implemented | `observer.ts:288-290` returns explicit checkpoints to the caller as report-only; `index.ts:752-770` does not route explicit results through `steering.consider`. | — |
| R-STG-6 | Implemented | `observer.ts:303-305` turns reviewer failure into a failed checkpoint; `index.ts:1001-1007` records the failure without a steering send. | — |

### Configuration errors (R-ERR)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-ERR-1 | Partial | `observer.ts:55-88,159-173` and `index.ts:118-130,502-537` surface policy/configuration errors and write `errors.jsonl`; malformed definition paths are still caught and discarded in `index.ts:953-972,1051-1053`. | COMMANDS |
| R-ERR-2 | Implemented | `observer.ts:55-88` and `policy.ts:60-64` dedupe by content fingerprint; `index.ts:430-435` dedupes emitted degradation. | — |
| R-ERR-3 | Implemented | `observer.ts:192-195` and `index.ts:118-130` return/report configuration failures before capture or reviewer launch; no injection path runs. | — |

### Workflow format and interchange (R-FMT)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-FMT-1 | Partial | `definition.ts:217-218,397-445` accepts host-specific `parts` and stage `driven`, outside Companion format v1; other fields reject unknown values (`docs/60-harnesses/opencode/10-implementation.md:296,310-313`). | INTERCHANGE |
| R-FMT-2 | Partial | `instances.ts` records basic fields, `state.ts` chains the ledger, but record shapes/shapshot blob storage/report prose remain harness-private or incomplete (`docs/60-harnesses/opencode/10-implementation.md:297-304,330-333`). | INTERCHANGE |
| R-FMT-3 | Gap | `state.ts:124-170` implements a PID-file mutex, not the shared `flock`; concurrent cooperating writers are unsupported and sequential takeover is not yet supported (`docs/60-harnesses/opencode/10-implementation.md:300,318-323`). | INTERCHANGE |
| R-FMT-4 | Partial | `instances.ts:100-108` rejects unknown instance fields instead of ignoring and preserving; `state.ts` ledger handling tolerates unknown entries but no extension-field preservation path exists. | INTERCHANGE |
| R-FMT-5 | Partial | `.opencode` roots are documented adapter choices (`docs/60-harnesses/opencode/10-implementation.md:294-329`); host values still enter definitions via `parts`/`driven`, and user settings/records have conformance gaps. | INTERCHANGE |

### Enforcement gates (R-GAT)

| ID | Status | Evidence | Owning increment |
| --- | --- | --- | --- |
| R-GAT-1 | Implemented | `index.ts:676-745` exposes `interlock.transition`; `wiring.ts:189-402` evaluates requests and only `wiring.ts:414-459` advances a stage after a grant. | — |
| R-GAT-2 | Partial | `transitions.ts:246-596` evaluates scope, locks, deterministic rules, run output, and rule evidence; review/approval are consumed in `wiring.ts:322-398`, but review verdicts still come from prose (`review.ts:29-44`). | REVIEWER |
| R-GAT-3 | Implemented | `transitions.ts:241-264` checks changed scope and locks against stage entry; `wiring.ts:535-565` and `index.ts:849-918` deny scope/lock violations through the permission hook. `isSupervisorOwnedPath` (`transitions.ts:95`) exempts only harness-owned config/state, with narrowness pinned by `scope-exemption.test.ts`. | — |
| R-GAT-4 | Implemented | `locks.ts:105-339` implements hash manifests, active locks, re-verification, and sanctioned reopen; `wiring.ts:427-459` runs lock lifecycle on stage advance; `index.ts` hook checks `isPathWritable`. | — |
| R-GAT-5 | Implemented | `docs/60-harnesses/opencode/20-authority-boundary.md` and requirements §6 state the cooperative same-user limit, command-write exposure, and accepted limitations. | — |
| R-GAT-6 | Implemented | `index.ts:849-918` evaluates the permission hook without a primary/child filter; `observer.ts:181` excludes automatic review for children while enforcement applies to all sessions. | — |
| R-GAT-7 | Partial | `grants.ts:20,40-154` and `index.ts` user command path enforce the `user-command` source; C14 is absent and the operational guards do not authenticate callers (`20-authority-boundary.md:152-167`). | COMMANDS |
| R-GAT-8 | Implemented | Four-part accepted limitations are stated in `docs/10-requirements.md:585-624` and mirrored in `docs/60-harnesses/opencode/20-authority-boundary.md:181-197`. | — |
| R-GAT-9 | Partial | C6 closes the protected-path permission-check failure: `index.ts:855-1012` denies with `permission_check_failed` on session/path resolution and hook errors, and `protected-paths.ts:92-117` returns path-resolution failure; locked `c6.test.ts` covers failure paths. The ordinary enforce-mode config-failure edit/write denial remains the C6 contract rule 5 residual under COMMANDS/R-ACT-6. | COMMANDS |
| R-GAT-10 | Partial | `wiring.ts:398-401,414-459` writes transition/instance records on the advance path, but the sequence is not an atomic transaction and grant recording precedes all stage/ledger writes (`wiring.ts:507-512`). | PERSIST |

## Coverage and gaps

- **Implemented:** 24 requirements (C6 closes R-ACT-2; OBS-ISO closes R-OBS-8;
  evidence is listed above).
- **Partial:** 30 requirements; each is assigned to one owning increment
  (R-GAT-9 moved from gap to partial with its ordinary-enforce residual under
  COMMANDS/R-ACT-6).
- **Gap:** 14 requirements; C6 and OBS-ISO are complete, followed by checkpoint
  persistence.
- The 53 requirements outside the previous OpenCode status table are no longer
  unclassified; every R-* ID above has a status, evidence, and owning
  increment.

## Increment contracts and boundaries

- `VIS-SLICE` is defined in [the VIS-SLICE contract](60-vis-slice-panel-state.md).
  It is a read-only session-filter/panel slice and may not absorb retention,
  `nextAction`, scheduling, or durability work.
- `C6` is defined in [the C6 contract](30-c6-policy-state-denial.md). It is the
  only implementation increment that may begin before a new contract is
  written; `ALIGN` is documentation-only.
- `OBS-ISO` and `PERSIST` are separate because event-loop survival and durable
  checkpoint state are separate failure classes; neither may bundle the other.
- `REVIEWER` owns the structured report/envelope and typed failure taxonomy; it
  must not absorb `PERSIST` or `OBS-ISO`.
- `EVIDENCE`, `IDENTITY`, `COMMANDS`, `CONTEXT`, and `INTERCHANGE` are separate
  gated items under the approved “remaining adopted requirements” bucket. If
  dependency evidence shows one item must split further, split it; do not
  bundle unrelated requirements.
- `PACKAGE` begins only after the runtime conformance items that affect
  installed behavior are settled; `INSTALLER` begins after the package layout
  and doctor contract are updated.
- The root usability warning stays until the live conformance and install
  acceptance criteria pass.
