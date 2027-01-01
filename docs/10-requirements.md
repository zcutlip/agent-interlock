# Interlock — Portable Requirements

Status: draft. These requirements are harness-agnostic: they
describe what must exist and what must happen, not which host APIs provide it.
Harness implementations and their requirement status are documented under
[harnesses](60-harnesses/README.md).

They were first written 2026-11-19 and revised against the current design and
the Companion project's 2026-12-16/20 requirement update. The projects remain
independent; deliberate divergences are stated where they occur. Implementation
mechanics and host-port observations that are not requirements live in the
[port guidance](50-engine/10-port-guidance.md); the adopted format philosophy
and portability rules are in the [format](20-format/10-format.md).

## 1. Purpose

Move routine stage-transition review out of the user's critical path. A
deterministic supervisor observes an agent's work at meaningful checkpoints,
preserves evidence, obtains an independent read-only review, and — in stronger
modes — delivers attributed corrections to the working agent and gates its
stage transitions. Clean transitions advance on recorded results; the user is
summoned for judgment calls, failures, and overrides, never to approve a clean
transition with nothing to judge.

Threat model: mistakes and over-eager goal pursuit — scope creep, design drift,
tests written after implementation, edits to locked tests, and stage skipping.
A builder's behavior spans mistaken to over-eager to set on getting around the
controls, with no sharp line where the threat model stops. The supervisor
therefore makes convenient paths around its controls fail or leave a trace and
states every remaining gap as an accepted limitation (R-GAT-8). Every file the
supervisor trusts is writable by the same user who runs the builder, so most
protections are operational guards; a security boundary needs external
authority or OS-level isolation (R-GAT-5).

## 2. Roles and authority

- **Builder** — the agent session doing project work.
- **Supervisor** — deterministic extension code (plugin, daemon, or external
  client) owned by the host harness. Never a model. It observes events,
  collects evidence, creates reviewers, records state, delivers steering, and
  grants transitions.
- **Reviewer** — a fresh, read-only agent session created per checkpoint. It
  judges semantic compliance only: it cannot edit, run commands, approve
  transitions, or advance a stage.
- **User** — owns the policy, approves transitions where the workflow requires
  it, and receives escalations.

Separation of judgment and authority is mandatory: the reviewer judges *whether
the work matches the agreement*; only deterministic supervisor code decides
*whether a transition is mechanically legal*. Reviewer prose never directly
changes recorded state. The one exception is the steering count (R-STG-3),
which deterministic code moves from the reviewer's structured output; an
exhausted count escalates to the user and never grants a transition. Any other
model use, such as a hint that two typed questions look alike, is advisory,
optional, and never decides what the supervisor runs, records, or grants.

Request and grant are separate. The builder may request an instance start or a
transition; it never grants one. Only the supervisor grants: automatically when
the declared rules are clean and the transition allows it, or through a user
approval recorded in the ledger. Who called and whether the call may grant are
separate questions.

## 3. Modes

- `off` (or absent policy): no automatic work, and no automatic instance or
  observer state. Manual review remains available everywhere; an explicit
  manual checkpoint writes its checkpoint directory, its ledger entry, and any
  applicable incident, but no automatic observer or instance state.
- `advisory`: automatic checkpoints and a review ledger; no messages to the
  builder, no gates.
- `steer`: advisory plus attributed findings delivered to the builder and
  reasserted as context on later model calls.
- `enforce`: steer plus deterministic stage gates (§6) and permission-hook
  write denials.

Every ledger entry records both the requested and the effective mode; a mode or
rule whose capabilities are not implemented must never be claimed as active.
The same holds per rule and per protection: declared but inactive is recorded
as declared and not enforced, never reported as enforced.

**Informed advisory.** Below `enforce`, a present workflow definition upgrades
automatic review without changing the mode's authority: the same evaluation
code runs with `enforced: false`, results are recorded, and stage rubrics and
verified-rule results reach the reviewer envelope. An absent definition pointer
means contract-only review with no transition machinery. An unresolvable name
below `enforce` also falls back to contract-only review, but visibly — a
user-facing configuration warning plus a ledger record naming the effective
mode and that the default applied — never silently. In `enforce`, an absent or
unresolvable definition for a requested start is a hard configuration error.

## 4. Host-harness capability requirements

For each capability: what it is, which mode needs it, and the fallback when
absent.

- **C1 — Turn-completion signal.** The harness exposes when a builder turn
  finishes. Needed for: automatic checkpoints (`advisory` and above). Fallback:
  explicit checkpoint only, or manual review.
- **C2 — Independent session creation.** The supervisor can create a reviewer
  session that (a) runs under a specified read-only fence, (b) starts with
  fresh context, (c) is *not* a child that reports back to or wakes the
  builder, and (d) carries metadata the supervisor can recognize. Needed for:
  all automatic review. Fallback: a child subagent reviewer costs independence
  and is acceptable only for manual on-demand review.
- **C3 — Transcript access.** Read the observed session's messages: at minimum
  the latest user request and latest assistant text. Needed for: evidence.
- **C4 — VCS access.** Working-tree status and diff for the project root
  (harness API or subprocess). Needed for: evidence and scope checks.
- **C5 — Reviewer permission fence.** The reviewer denies file writes, command
  execution, network, and delegation; it allows read and search only. Needed
  for: review integrity in every mode.
- **C6 — Policy and state write denial.** Agents cannot edit the policy,
  workflow definitions, or runtime state through the harness's tools. Needed
  for: every enabled mode (`advisory` and above) and at the off/manual
  boundary so an agent cannot write the policy that would enable or upgrade
  its own supervision; without it automatic supervision is not offered. A
  denial MUST hold when an enforcing check errors (R-GAT-9); a hook that fails
  open does not satisfy C6. State read protection follows the same mode
  boundary where the host can enforce it; enforce gates and locks additionally
  require C11.
- **C7 — Attributed message injection.** The supervisor can deliver a message
  into the builder session, labeled as supervisor-originated, never presented
  as user input. In attended supervision it is queued without waking an idle
  builder. Needed for: `steer`. Fallback: report-only advisory.
- **C8 — System-context hook.** The supervisor can append persistent context
  (active contract path, current stage, unresolved findings) to model calls in
  the builder session, including tool-driven continuations. Needed for:
  `steer` to remain effective beyond the first message. Fallback:
  single-message steering.
- **C9 — Session visibility control.** Reviewer sessions are hidden from
  pickers/lists and remain retrievable for audit (for example archived).
  Optional but strongly recommended.
- **C10 — Tool or command registration.** A checkpoint command/tool the
  builder or user can invoke, and a transition-request tool for the builder.
  Optional for checkpoints; required for `enforce`.
- **C11 — Permission evaluation hook.** The harness evaluates an action against
  rules and returns allow/deny without performing it, including per-path write
  denial. Needed for: `enforce` gates and locks.
- **C12 — Session interruption.** Stop an active session. Needed for: reviewer
  deadlines and escalation. Must be bounded and never triggered by reviewer
  prose alone.
- **C13 — Session tagging.** Supervisor-created sessions are marked so their
  own events are ignored (recursion prevention).
- **C14 — User-only input surface.** A way for the user to give an approval
  that input the builder can generate (tool calls, scheduled prompts, messages
  from other sessions, subagent reports, child sessions it starts) cannot
  produce or imitate. Needed for: the `approval` rule. Where the harness cannot
  provide it, the routes that reach the approval surface are documented as
  accepted limitations (R-GAT-8).

### Degradation matrix

| Capabilities present | Achievable behavior |
| --- | --- |
| C2 (child-only) + C5 + C6 + C10 | Manual on-demand review command |
| + C1, C13, C2 (independent), C3, C4 | Automatic advisory checkpoints and ledger |
| + C7 | Steer (single-message delivery) |
| + C8 | Steer (full: reasserted on later model calls) |
| + C11, C14 | Enforce (deterministic gates, locks, approvals) |
| + C12, and C7 that may wake the builder | Unattended supervision |
| + C9 | Session-list hygiene (independent of mode) |

C6 covers every row, including off/manual: an agent must not be able to write
the policy that would enable or upgrade its own supervision.

A harness without independent sessions (C2) cannot support passive automatic
review without waking builders; document that limitation rather than hiding it.

## 5. Functional requirements

Numbered for traceability. `MUST` and `SHOULD` per RFC 2119.

### Activation and policy (R-ACT)

- **R-ACT-1** — Activation is per project, decided by a user-owned policy file
  at a documented project-root-relative path. Absent, `enabled: false`, or
  `mode: "off"` means no automatic work and no automatic instance or observer
  state; manual review remains available and writes its checkpoint directory,
  ledger entry, and any applicable incident.
- **R-ACT-2** — The policy is an enforcement boundary, not an agent setting:
  agents MUST be denied edits to it and to workflow definitions (C6), and
  cannot enable, disable, upgrade, or downgrade their own supervision.
- **R-ACT-3** — An enabled, non-off policy has `enabled` (boolean), `mode`
  (`advisory`, `steer`, or `enforce`), an integer `version`, and `contract` (a
  path relative to and contained in the worktree). It may name a `workflow`
  definition, role bindings for paths and commands, and optional portable
  policy fields: `reviewChoreTurns` (boolean, default false; re-enables
  automatic review of chore turns) and `muteTitles` (array of nonempty
  session-title patterns, default empty; mutes matching sessions). For
  `muteTitles`, matching is case-sensitive against the whole session title;
  `*` matches any run of characters, all other characters are literal, and a
  missing or non-string title does not match. A session is muted when any
  pattern matches; an empty list mutes nothing. These are policy fields, never
  workflow-definition fields, and the adopted format schema accepts them.
  Reject unknown fields, invalid types, absolute or escaping contract paths,
  and unsupported versions. No compatibility aliases.
- **R-ACT-4** — `workflow` names a workflow definition, which is data the
  supervisor interprets with no workflow-specific code. An absent pointer
  gives the `scope-guard` default behavior — contract-only review with no
  transition machinery — without silently loading an instance. Below
  `enforce`, an unresolvable name falls back visibly to contract-only review
  with a warning and a ledger record naming the effective mode and default;
  in `enforce` it is a configuration error. Definition resolution searches
  project, user, then built-in tiers with deterministic rules and records the
  definition pins ([format §2](20-format/10-format.md#2-definition-rules)).
- **R-ACT-5** — Resolve the policy per *target session's* project, not the
  supervisor's installation location. Subdirectory sessions inherit their
  repository's policy; nested repositories are separate boundaries; worktrees
  share committed policy but keep independent runtime state.
- **R-ACT-6** — Malformed policy or workflow definitions MUST fail closed:
  surface a visible configuration error, suppress automatic reviews and
  injection, and block gated transitions. Malformed is not `off`.
- **R-ACT-7** — Enabling a project records an adoption baseline (current
  commit, contract hash, starting stage, and test manifest once locks exist)
  and never claims retroactive tests-first evidence.
- **R-ACT-8 — User-scoped settings.** Choices that vary by person,
  authentication, or harness (for example the reviewer launch profile) live in
  user-owned configuration outside the worktree, with a strict versioned
  schema. An unknown field, wrong type, or bad version is a configuration
  error naming the file and field; a missing file uses defaults. There is no
  per-project override. Profile selection is explicit and never silently falls
  back to a costlier or different profile; an authentication failure names the
  settings file and the profile choice.
- **R-ACT-9 — Re-pinning without restart.** An active instance can be
  re-resolved against a changed policy or definition by an explicit user
  reload action, without a host restart. Unchanged pins write nothing. A new
  definition that lacks the instance's current stage is rejected naming the
  stage. A policy that has become inert (`enabled: false` or `mode: "off"`)
  ends the instance. An accepted reload rewrites the pins and policy hash and
  records old and new pins in the ledger.
- **R-ACT-10 — Supervisor user commands.** Where the host exposes user
  commands for review, start, and reload, they MUST NOT be invocable by the
  model and their expansion MUST be intercepted before reaching the builder.
  A command refuses invalid payloads visibly; a review command checks the
  active instance's pins before running and names a mismatch (telling the user
  to reload); a start refuses while an instance is active; command output
  names the outcome in one line. Cancelling a running command stops the
  reviewer and leaves no orphan process.

### Observation and checkpoints (R-OBS)

- **R-OBS-1** — Automatic checkpoints trigger on turn completion (C1) in
  enabled projects. Explicit checkpoints run through a user command or tool
  (C10). A transition gate may run its own review rule when the transition
  requires it. Never per-token or per-tool-call review. A **chore turn** — a
  turn with no file writes, at least one git-family shell command, and every
  other tool read-only — is skipped automatically unless the policy sets
  `reviewChoreTurns: true`. A **no-op turn** has no file writes, no shell
  commands, and every non-shell tool read-only; it is reviewed claims-only. An
  unknown or incomplete write-event window is neither a chore turn nor a no-op,
  and an explicit review still runs.
- **R-OBS-2** — For automatic event-driven observation: resolve the target
  project's policy; if absent or off, return without evidence, reviewer,
  message, state write, or gate. This early return does not block an explicit
  manual review; that review runs under C2/C5/C6/C10 and writes its checkpoint
  directory, its ledger entry, and any applicable incident, with no automatic
  observer or instance state.
- **R-OBS-3** — Checkpoint identity is deterministic and deduplicated. An
  `execution` or `transition` checkpoint identity hashes session, trigger, and
  evidence hash. An `explicit` checkpoint additionally includes its normalized
  typed question and an attempt number, while the question is excluded from
  the evidence hash. A duplicate completed checkpoint starts no reviewer; a
  failed or interrupted explicit review retries under the next attempt ID and
  leaves earlier attempts on disk. A different question on the same tree is a
  new checkpoint with an `earlier` pointer when one was already asked. Question
  normalization performs Unicode NFKC, case-folding, whitespace collapsing, and
  trimming of trailing punctuation, without stemming or reordering words; a
  question that normalizes to empty is `null`. A persistent failed evidence
  capture gets a stable failure identity so it deduplicates, except explicit
  retries follow the attempt rule.
- **R-OBS-4** — Recursion prevention MUST hold: reviewer sessions,
  supervisor-tagged sessions, and builder child/subagent sessions are excluded
  from automatic review. Child sessions remain subject to scope and lock
  enforcement (R-GAT-6).
- **R-OBS-5** — Evidence above its size limit is cut, the cut is recorded, and
  a cut blocks review (record `failed: evidence truncated`) rather than
  reviewing a partial packet silently.
- **R-OBS-6** — Observers are scoped per project/location so one project's
  events never produce reviews in another.
- **R-OBS-7** — A review completed while the working tree changed is marked
  stale in the checkpoint record and reported as such to the user. The report
  still exists; staleness is disclosed, not prevented.
- **R-OBS-8** — Every event/hook entry point catches all exceptions at its
  outer edge and records an incident, so one bad event neither blocks the
  builder nor silences later events. Enforcing checks that fail to run deny
  (R-GAT-9).
- **R-OBS-9 — Write-event window.** A checkpoint's write-event window begins
  after the greatest `windowEnd` among the session's completed `execution`
  review entries (or 0 when none). Only a completed execution review moves
  it. Explicit and transition checkpoints read the same window the next
  turn-end checkpoint will read, and a failed execution review leaves its
  events in the window so the next review still attributes them to the
  session. Each closing review entry records `windowEnd` as the greatest
  event sequence in its window (0 when none, null for a failed capture).
  The window selects only which events are attributed to the turn under
  review; path observation is whole-log (R-EVI-3).

### Evidence (R-EVI)

- **R-EVI-1** — Each checkpoint captures, at minimum: the working-tree diff and
  status, including untracked files version control does not ignore (the
  authoritative change set), the observed session's latest user request and
  latest assistant text, the contract content and hash, requested and effective
  mode, and provenance (trigger, session ID, time).
- **R-EVI-2** — Evidence records completeness flags per source (working diff,
  write events, prompt, assistant text). An unavailable or truncated source
  sets its flag false and is recorded as such — never silently dropped.
- **R-EVI-3** — Write-order evidence comes from the durable write-event log,
  never from a final diff. A path is **unobserved** when no write event anywhere
  in the whole log names it; the checkpoint window determines only which events
  are attributed to the turn under review (`turnChanges`) and never turns an
  earlier-observed path into an unobserved one. When any changed path is
  unobserved, record `chronologyAllowed: false`; unobserved paths are recorded
  and the reviewer must not infer chronology from a diff. A chronology rule
  proves only the first *observed* write in its cycle window, never first
  contact. Below `enforce`, an unprovable condition records `unknown` and denies
  nothing; in `enforce`, it denies.
- **R-EVI-4** — Tests-first ordering cannot be inferred from a final diff;
  chronological evidence is required wherever a gate depends on it. A gate
  depending on an unobserved path fails closed where enforcement applies.
- **R-EVI-5** — The reviewer envelope carries: the typed question when one is
  the assignment (it takes precedence), the user request verbatim or an
  explicit unavailable marker, review mode (`checkpoint` for current changes,
  `full` for an explicit base-to-HEAD audit), changed files split into the
  session's turn changes and the wider working-tree context, evidence and event
  paths, provenance, the stage and rubric when a definition provides them, and
  the rules the supervisor itself verified (first-hand evidence, never builder
  claims). Follow-up and no-op turn markers retain their documented order: a
  typed question takes precedence, then follow-up, then no-op; an unknown
  evidence window is never a no-op.
- **R-EVI-6** — Evidence snapshots use the version-control object store or an
  equivalent deduplicated store rather than file copies inside the worktree, so
  project tooling cannot scan snapshot contents. Limits are explicit: reference
  bounds are 2 MiB for the diff and 512 KiB each for prompt and assistant text,
  with all cuts recorded in completeness flags.
- **R-EVI-7 — Prompt capture and write attribution.** The user's request is
  recorded when the prompt event arrives, not reconstructed later from a
  transcript that may lag. Supervisor command lines and messages wrapped as
  originating from another session are excluded from the user-request record.
  Where the host cannot distinguish scheduled tasks, loop iterations, or
  background subagent reports from typed prompts, the prompt record may hold
  non-user text; that accepted limitation is stated in four parts under
  Accepted limitations below, and the reviewer is told the request is an
  observation rather than proof of intent.
  Write events carry the session and, when applicable, the child/subagent
  identity; a malformed or missing required child identity records no write
  event rather than attributing a subagent's write to the parent. Writes
  outside the worktree record nothing.

### Reviewer (R-REV)

- **R-REV-1** — One fresh reviewer per checkpoint (C2): fresh context,
  read-only fence (C5), separate evidence; optionally a distinct model. The
  reviewer starts with none of the builder's hooks, plugins, MCP servers,
  skills, instructions, or memory loaded. The independence properties that
  matter are fresh context, separate evidence, no write authority, and
  inability to advance its own verdict.
- **R-REV-2** — The reviewer MUST be evidence-bound: review only what is
  supplied or readable in the project; never treat the builder's summary as
  proof; never infer chronological behavior from a final diff; report missing
  evidence as unknown rather than guessing.
- **R-REV-3** — The reviewer MUST be scoped: identify the stage, transition,
  and contract first; investigate only evidence that can support or contradict
  the applicable requirements; group related symptoms into one finding; stop
  once each applicable requirement is classified supported, contradicted, or
  unknown. No hard finding-count cap.
- **R-REV-4** — The reviewer MUST NOT implement fixes, invent alternative
  designs, run tests, edit files, or advance stages.
- **R-REV-5** — Reviewer runs are bounded by a configurable deadline (reference
  default: 5 minutes) and, where supported, turn and spend limits. On timeout
  or user cancellation, stop the reviewer and its child process group only
  (never the builder), leave no orphan process, and record a failed review
  with kind `timeout` or the cancellation outcome. The deadline is a backstop;
  the scope rules above are the primary cost control. An interrupted explicit
  claim with no closing entry is treated as a failed attempt by R-OBS-3.
- **R-REV-6** — Reviewer failure never fabricates a verdict and never steers.
  It records a failed checkpoint naming the failure kind — `launch`, `timeout`,
  `unreadable`, `auth`, `turns`, `error`, `no-report`, or `invalid-report` —
  and diagnostic detail. Classification reads structured error codes and
  output shape, never process exit code, `subtype: "success"`, or prose text:
  a schema failure, missing credential, or wrong-shaped output can exit zero.
  An output with zero or multiple result elements is `unreadable`; usage fields
  missing or wrong-typed become null rather than failing a completed review;
  a missing or schema-invalid structured report is a failure. The supervisor
  validates the report itself and never trusts host-side validation alone.
- **R-REV-7** — Reviewer sessions remain retrievable for audit by ID after
  completion, failure, or timeout, and are kept out of session pickers (C9).
- **R-REV-8 — Reviewer instruction invariants.** The reviewer instructions
  state that the reviewer judges against the contract and nothing else; a
  typed question is its assignment and the verdict answers it directly;
  chronology is investigated only when the envelope allows it and a rule
  depends on it; only turn changes are attributed to the builder; findings
  repeat delivered IDs where applicable; severity follows consequence;
  environment facts are observations from inside the session (what the user
  changed elsewhere is unknown); rules apply as written, including that a
  builder proposing an exception for itself is a finding and exceptions come
  only from the rule's owner through configuration; `verifiedRules` are
  first-hand supervisor evidence, a passing rule proves only that rule, and a
  correction the machinery cannot deliver is a machinery gap, never a builder
  failure; the reviewer edits nothing, runs nothing, and cannot advance a
  stage.

### Report and verdicts (R-REP)

- **R-REP-1** — Every report states `Mode: checkpoint | full` and one verdict:
  `SUPPORTS_TRANSITION`, `CONCERNS`, `INSUFFICIENT_EVIDENCE`, or
  `NOT_REQUESTED` (for clean no-transition checkpoints).
- **R-REP-2** — Each finding carries severity, requirement (contract rule),
  evidence (`path:line` or specific output), deviation, minimum correction, and
  a `repeats` reference to a previously delivered finding when applicable.
  Severity follows consequence: **blocking** is a wrongly granted transition or
  a violated lock; **major** could mislead a gate decision or force rework;
  **minor** is everything else. Reports with no findings say so explicitly
  rather than manufacturing issues.
- **R-REP-3** — Every report lists unknown or unverifiable items separately.
- **R-REP-4** — The report is structured data validated by the supervisor
  against a schema; the supervisor reads only structured fields, never report
  prose. A structured report is stored as machine-readable JSON alongside a
  human rendering. Prose parsing is not a contract.

### Ledger and state (R-LED)

- **R-LED-1** — Per-worktree runtime state lives under a documented
  project-local directory, self-ignored by version control via a generated
  ignore file. Policy may be committed; state never.
- **R-LED-2** — An append-only ledger (JSONL) records every checkpoint and
  transition: ID, session, trigger, requested/effective mode, status, reviewer
  session ID, usage (cost/duration/turns where available), and paths. Entries
  are hash-chained; the chain is a consistency check that catches damage and
  hand edits, not tamper resistance against a same-user process that recomputes
  it (R-GAT-8).
- **R-LED-3** — Each checkpoint directory holds the checkpoint record, evidence
  record, ordered write events for its window, reviewer envelope, and for a
  completed review the structured report (R-REP-4) plus a human rendering.
- **R-LED-4** — State and ledger survive supervisor reloads and host restarts;
  a restarted supervisor resumes from disk without duplicating in-flight
  checkpoints (dedup by claim), and an abandoned claim is marked failed.
- **R-LED-5** — The supervisor's own failures (corrupt or cut log, failed
  capture, failed checkpoint, forced or re-armed deferral, failed archive,
  write capture failure) are recorded in a separate incident log referencing
  the related ledger entry. Incidents are diagnostic and best effort.
- **R-LED-6 — State-write concurrency.** State writes are atomic and
  serialized by the state mutex. The mutex is held only for short state reads
  and writes (claims, evidence files, a reviewer's own writes, closing entries
  and their incidents), never across a reviewer launch; other writers wait a
  bounded time and fail closed loudly. When evidence files are written,
  `evidence.json` is written last so its presence implies the other files
  exist; a checkpoint record that already exists for a claim writes nothing.

### Steering (R-STG) — `steer` mode and above

- **R-STG-1** — A completed checkpoint with a blocking or major finding sends
  exactly one attributed message to the builder (C7), referencing the checkpoint
  ID and report. Minor findings are recorded for the transition decision and
  never delivered, so a loop over minor issues cannot keep the builder busy.
- **R-STG-2** — Reports with no blocking or major findings send nothing.
  `NOT_REQUESTED` clean checkpoints send nothing.
- **R-STG-3** — Steering is bounded by repeats, not distinct reports. The
  supervisor gives each delivered finding an ID and tells the reviewer the
  delivered IDs; the reviewer marks a finding that repeats one. The supervisor
  counts a repeated delivered ID only for an ID it actually delivered in that
  session, using a bounded budget (reference default: 3 per session). New
  findings always deliver. A completed review with no counted repeat resets
  the budget. On exhaustion, repeated findings stop delivering and the
  supervisor records an escalation for the user; new findings still deliver.
- **R-STG-4** — When C8 exists, a system-context hook reasserts the active
  contract path, current stage, and unresolved findings on later model calls
  in the steered session, including tool-driven continuations. It MUST NOT
  repeat unchanged state on every call; injection is triggered only when the
  state changes.
- **R-STG-5** — Explicit/manual checkpoints never steer; they are report-only.
- **R-STG-6** — Reviewer failure or timeout never produces a steering message.

### Configuration errors (R-ERR)

- **R-ERR-1** — Malformed policy or definitions, an invalid contract path, and
  repository-resolution failures surface through every available channel: a
  user-visible notification, a host log, and an error ledger entry when the
  state root resolves.
- **R-ERR-2** — Errors dedupe by content fingerprint until the input changes.
- **R-ERR-3** — Configuration errors never invoke a reviewer and never inject
  messages.

### Workflow format and interchange (R-FMT)

The format has two portable halves: workflow definitions and runtime records.
Both are interchange surfaces across projects and harness implementations; the
policy, definitions, and contract are the artifacts teammates share through
version control, while runtime state is local to a worktree and never
committed.

- **R-FMT-1 — Portable definitions.** A workflow definition is data in the
  shared format, not harness code. It names path roles and command roles and
  never contains harness names, host API details, globs, or command lines; the
  project policy binds the roles. Definitions use stable format versioning,
  fail closed on unknown fields or versions at every level, and carry no
  harness extension fields.
- **R-FMT-2 — Portable runtime records.** The records a second harness needs
  to take over a worktree are defined by the format: the instance record,
  lock manifests and transition records, start-rule results, the append-only
  ledger, and the reviewer report. Evidence, diffs, write events, envelopes,
  claims, and internal logs are harness-private; a reader never relies on them
  to continue work and leaves unrecognized files alone. Portable records have
  UTC whole-second times, atomic writes, append-only chained ledgers, and
  fail-closed validation of required fields and versions.
- **R-FMT-3 — Taking over work.** A harness taking over a worktree appends to
  the existing ledger rather than starting a new one, uses the same instance
  identity, honors active locks, and keeps unknown ledger kinds opaque.
  Cooperating harnesses in one worktree serialize state writes through the
  shared state mutex; a ledger line is never rewritten, including unknown kinds
  and extension fields.
- **R-FMT-4 — Extensions.** A harness may add fields to a state record or
  ledger entry it writes using the `x-<harness>-` namespace. A reader ignores
  every unknown field in a record and every
  unknown ledger kind without treating either as an error, and preserves
  unknown fields when it rewrites a record. The structured review report is
  closed and allows no extensions. An extension must never be load-bearing:
  portable rules and gates must not depend on another harness understanding
  it. If another harness needs the value, it becomes an optional portable
  field; if only this engine uses it, it belongs in a harness-private record;
  the `x-` namespace is the last resort for harness-tied data that must travel
  with a portable record.
- **R-FMT-5 — Host choices stay at the adapter boundary.** Roots, policy path
  conventions, user settings, write interception, approval surface, reviewer
  launch, and similar host mechanisms are documented by each harness adapter,
  not placed in definitions. An adapter's path or record-shape divergence must
  be recorded in its format notes and must not make its definitions or shared
  policy unreadable to another implementation that follows the format.

## 6. Enforcement gates (R-GAT)

Requires C6, C11, and C14.

- **R-GAT-1** — A transition-request tool lets the builder request a stage
  change (C10). The request never grants: only deterministic supervisor code
  evaluates the gate, grants the transition, and updates the recorded stage.
- **R-GAT-2** — A gate evaluates the transition's rules from the workflow
  definition: per-stage scope, chronological evidence that tests were written
  and failing before implementation, contract and lock hashes, command results,
  and the reviewer verdict. Fail closed on missing evidence, hash mismatch,
  reviewer failure, or ambiguity; the denial names each failing item.
- **R-GAT-3** — Gates check *which files changed under the current stage*, not
  only the recorded stage, both as tool writes happen and against version
  control at every transition; otherwise an agent implements early while
  leaving the stage untouched.
- **R-GAT-4** — At a lock: hash the contract and the locked files into a
  manifest, deny tool writes to locked paths for every participating session,
  and re-verify the full file set at later transitions. Where four-stage work
  requires reopening a bad lock, it is sanctioned only by a recorded user
  grant, an engine-performed reset to RED entry, fresh failing-test evidence on
  the amended set, and a replacement manifest; side doors refuse while a
  reopening is open.
- **R-GAT-5** — A write denial does not stop command execution, and every file
  the supervisor trusts is writable by the same user. Combine narrow command
  rules with manifest verification at transitions. A security boundary needs an
  external authority or OS-level isolation; without one, open gaps are accepted
  limitations (R-GAT-8).
- **R-GAT-6** — All participating primary and child sessions in an enabled
  project face the same scope and lock enforcement; gates belong to the
  project, stage state to the worktree.
- **R-GAT-7** — An approval comes only from the user-only input surface (C14).
  No builder tool call, scheduled prompt, message from another session, subagent
  report, or session the builder starts may produce one. Every approval is
  recorded in the ledger with its source. A transition denied for reviewer
  failure alone may be overridden by an approval, recorded as an override with
  the failing rule IDs; locks and failed deterministic rules are never
  overridden from inside the gate. Where the host cannot provide a true C14,
  the surface is an operational guard and the routes that reach it are
  documented as accepted limitations.
- **R-GAT-8** — Every gap the design leaves open is stated as an accepted
  limitation in four parts: the goal that still holds, the guarantee given up,
  the exposure, and the regression boundary (a change that crosses it is a bug).
  A protection that narrows a gap without closing it is described as an
  operational guard and never as a security boundary.
- **R-GAT-9** — An enforcing check that fails to run denies. A crash, timeout,
  unreadable output, or a supervisor that cannot start blocks the action it
  guards in `enforce` mode, and the failure is recorded where the state root
  allows. The host's default for a failed check is never taken as a decision.
- **R-GAT-10** — A grant lands only after every record the gate depends on is
  written. A failure to write the transition record, rule results, or approval
  leaves the recorded stage and protected state unchanged and the transition
  denied. Records the gate does not depend on, such as incidents, are best
  effort and never turn a denial into a grant.

### Accepted limitations (R-GAT-8)

Each limitation below names the goal that still holds, the guarantee given up,
the exposure, and the regression boundary that would be a bug.

- **Prompt provenance uncertainty.** **Goal preserved:** the reviewer receives
  the user's request recorded at prompt admission, excluding supervisor
  command lines and cross-session messages. **Guarantee given up:** every
  captured request is proven to be user-typed; where the host cannot
  distinguish scheduled tasks, loop iterations, or background subagent reports
  from typed prompts, the record may hold non-user text. **Exposure:** the
  reviewer may treat automated text as user intent. **Regression boundary:**
  recording a host-marked typed prompt as something else, or allowing a
  supervisor command line or cross-session message into the request record.
- **Unobserved shell writes.** **Goal preserved:** chronology rules rely on the
  durable write-event log, never on a final diff. **Guarantee given up:** every
  file change is observed; shell commands can change files without a write
  event. **Exposure:** chronology is unavailable for those paths — recorded as
  `unknown` below `enforce` and denied where an enforcing rule depends on it.
  **Regression boundary:** treating an unobserved path as passing chronology
  or inferring order from a diff.
- **Cooperative same-user inputs.** **Goal preserved:** ordinary supported
  actions cannot bypass the declared workflow, and missing evidence or
  supervisor failure prevents advancement. **Guarantee given up:** resistance
  to deliberate arbitrary-code evasion; loaded code, policy, definitions,
  permission rules, state, and the ledger are same-user writable. **Exposure:**
  a builder executing code outside supported tools, or any same-user process
  with filesystem access, can rewrite state or append a grant. **Regression
  boundary:** any ordinary supported path (an RPC, a tool write, a normal
  shell command, a documented CLI form) bypassing the workflow, or missing
  evidence failing to block an enforcing gate.
- **Approval without a user-only surface (C14 absent).** **Goal preserved:**
  requesting and granting are separate, approvals come from the user's surface
  where C14 exists, and every grant records its source. **Guarantee given up:**
  a true user-only authenticated input; operational guards narrow ordinary
  paths without authenticating the caller. **Exposure:** a same-user process or
  agent using an unguarded ordinary path or filesystem access can forge or
  append a grant. **Regression boundary:** any ordinary supported route lets
  the builder grant its own request, or a grant lands without its recorded
  source. Concrete host mechanisms are documented by each harness.

## 6a. Continuous and unattended supervision (R-UNA)

Autonomous continuation through declared stages and batches is a founding
requirement of Interlock, not an optional future add-on. The user sets the work
and the stopping point; the system must not need a fresh prompt merely to
continue clean work, deliver findings, finish a review, or release a wake. An
interactive collaboration mode is a deliberate exception, not the default
operating posture.

The Companion defines a separate `supervision: attended | unattended` axis
(`unattended` requires `enforce`) with transitions as the primary checkpoint,
turn-end reviews as backstop, bounded builder continuation, denials that never
ask the user, and clean escalation. Those mechanics are useful design input;
this project does not treat attended-only operation as an acceptable end state.

**Status here:** the goal is adopted, but the current implementation does not
yet satisfy it. Next-stage and next-batch prompting remains a gap. The active
design for closing it is the [review interaction model](70-project/50-review-interaction-model.md),
currently draft for user review; its proposed mechanics are not yet runtime
requirements until accepted.

## 7. Data model (recommended concrete shapes)

Policy (at the harness-documented policy path):

```jsonc
{
  "enabled": true,
  "mode": "advisory", // off | advisory | steer | enforce
  "workflow": "tdd", // optional definition pointer; absent = contract-only review
  "version": 1, // policy schema version
  "contract": "docs/contract.md", // relative to worktree root
  "paths": { "tests": ["test/**"], "impl": ["src/**"] },
  "commands": { "test": "bun test" }
}
```

Checkpoint directory (under the harness-documented state root):

```
checkpoints/<checkpoint-id>/
  checkpoint.json   // status, verdict, failure kind, usage, reviewer session, modes
  evidence.json     // captured evidence + completeness flags
  events.json       // ordered write events in the window
  report.md         // human rendering
  report.json       // structured report (R-REP-4)
```

Ledger entry example (one JSONL line):

```jsonc
{
  "seq": 1,
  "at": "2026-12-26T00:00:00Z",
  "kind": "checkpoint",
  "checkpointId": "<checkpoint-id>",
  "sessionId": "ses_builder",
  "trigger": "execution",
  "attempt": 1,
  "requestedMode": "steer",
  "effectiveMode": "steer",
  "status": "claimed"
}
```

## 8. Non-goals

- No per-token or per-tool-call review.
- No model evaluation inside permission checks.
- No automatic remediation of findings.
- No interruption based solely on reviewer prose.
- No scheduled self-review inside the builder's session as a substitute for
  event-driven review.
- No retroactive tests-first claims for pre-existing work.
- The reviewer never implements fixes.
- No capability is emulated with prompts.

## 9. Acceptance criteria

Validate each mode before adding authority to the next.

- **Manual review** — reports conform to R-REP; the reviewer performs no
  writes; every finding cites evidence.
- **Advisory** — run 10–20 real checkpoints in an enabled project; every
  completed checkpoint has a verdict, evidence, and ledger entry; record
  actionable findings, false positives, duplicates, and missed deviations;
  implementation proceeds only when the user judges the findings reliable.
  Missing/unresolvable definitions below `enforce` show the visible
  contract-only fallback rather than silence.
- **Steer** — a checkpoint with a blocking or major finding delivers one
  attributed message; clean and minor-only checkpoints send nothing; repeats
  count against the budget and exhaustion escalates; new findings still
  deliver; with C8, later model calls carry reasserted state without repeating
  unchanged context every call.
- **Hygiene** — reviewer sessions are absent from the session picker after use
  and retrievable by ID.
- **Enforce** — a legal transition passes; an illegal one is denied naming the
  missing evidence; an unobserved path cannot satisfy a chronology rule; a hash
  mismatch is denied; reviewer failure blocks; the builder's tools cannot edit
  policy, definitions, or state; locked-file edits are denied for every
  session; no route in R-GAT-7 produces an approval; a crashed or timed-out
  enforcing check denies (R-GAT-9); a failed write of a required record leaves
  the stage unchanged (R-GAT-10); each accepted limitation is written down.
- **Unattended** — only after adopted: a run completes with no user input when
  its gates pass; an escalation stops the builder and notifies the user; no
  permission prompt stalls the run.

## 10. Porting guidance

- Start at the highest achievable row of the degradation matrix; do not
  emulate missing capabilities with prompts. Document what a harness lacks.
- The supervisor is deterministic code; keep it that way. Judgment goes
  through the reviewer, authority through the supervisor, and the policy
  belongs to the user.
- Keep evidence on disk inside the project, never in host-private caches;
  reviewer fences commonly deny out-of-project reads.
- Work with and without an OS sandbox. A sandbox may upgrade protections from
  detection to prevention, and a protection is recorded as enforced only when
  verified active.
- Reload changed policy and definitions without a host restart where the host
  supports it, and record each reload.
- Keep coordination durable on disk, not in plugin memory, so a reload or
  restart cannot drop a pending review, wake, or deadline.
