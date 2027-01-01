# Glossary

Status: draft. One meaning per term. Where a word carries more
than one sense in this project, the entry says which sense the documents
use and which words to use for the others. The Companion design keeps the
same discipline ([`docs/claude-port/docs/30-glossary.md`](claude-port/docs/30-glossary.md)); terms shared with it
are marked *(shared)* and **follow the Companion's wording — it is
authoritative for concepts common to any harness**. A term only this
project uses is marked *(project-specific)* with the reason it exists.

Specified in: [requirements](10-requirements.md), the
[phase contracts](80-records/README.md), the [port guidance](50-engine/10-port-guidance.md), the [format](20-format/10-format.md),
the [OpenCode implementation](60-harnesses/opencode/10-implementation.md), the Companion definition
[`docs/claude-port/docs/20-format/10-definition.md`](claude-port/docs/20-format/10-definition.md), the plugin
`src/plugins/workflow-supervisor/`.

Entries state the adopted design vocabulary. Where the current OpenCode
implementation lags, its gaps are tracked in
[the OpenCode implementation](60-harnesses/opencode/10-implementation.md) rather
than repeated on every row.

## Actors

| Term | Meaning |
| --- | --- |
| **User** | The person who owns the policy, grants approvals and overrides, and receives escalations. Owns the authority over a gate's outcome; where the contract permits, a clean gate may also advance automatically on recorded results (see Grant). |
| **Builder** | The agent session doing the project work. One builder throughout; the stage rules, not a different agent, constrain it. |
| **Reviewer** | A fresh, evidence-bound, read-only agent session started for one checkpoint or one transition review. Its verdict is input to a gate's decision, never a grant or a state change. |
| **Interlock** *(project-specific)* | The name of this project and its OpenCode plugin. "Workflow supervisor" remains the generic kind of system; retained source and runtime paths are implementation names, not the product name. |
| **Workflow supervisor** *(shared)* | The whole deterministic extension: the plugin server half, the TUI half, the reviewer agent, the state on disk. Never a model itself except through the reviewer it launches. "Supervisor" alone is avoided — see Words to avoid. |
| **Plugin** *(project-specific)* | The OpenCode implementation of Interlock: `src/plugins/workflow-supervisor/` (retained pre-rename path). The Companion's equivalent is its "engine plus adapters" package; the word plugin is the host's packaging term. |
| **Engine** *(shared)* | The part of the supervisor that holds all logic: here, the server-side modules of the plugin (`index.ts` and the `*.ts` logic beside it). Everything host-facing is an adapter. |
| **Adapter** *(shared)* | A thin program that connects a host mechanism — a hook, an RPC method, a TUI command — to the engine, holding no logic. Here: the event subscription glue, the RPC channel, the TUI command shims. |
| **Host** | OpenCode — the process that loads the plugin and delivers events (sessions, executions, tool calls). |
| **Harness** | An agent host generally (OpenCode, Claude Code). Used when a statement must hold for any implementation. |
| **Test subagent** | The fenced agent that runs test commands (read- and edit-denied; shell only). Delegated suite runs go to it, never to general. |
| **Commit agent** | The dedicated git-commit session. It reports mechanics; it does not decide or perform supervisor work. |

## Workflow structure

| Term | Meaning |
| --- | --- |
| **Workflow** *(shared)* | A named discipline for doing the work, such as `tdd`. The policy's `workflow` field names one; a workflow definition gives its stages, scope, transitions, and locks. |
| **Workflow definition** *(shared)* | The data file describing a workflow: stages, scope, transitions, locks, and rule primitives. A definition never contains globs or command lines; it names roles. Selected by the policy's `workflow` field. Also called a definition; not a "playbook". |
| **Playbook** | Retired word. It was the policy field naming the definition; renamed to `workflow` on 2026-12-07 and the old field is now rejected as an unknown field. Never the name of the definition file. |
| **Policy** *(shared)* | `.opencode/workflow.jsonc` — the user-owned file that activates supervision for a project and binds path and command roles. Malformed policy fails closed. |
| **Contract** *(shared)* | The file the policy names as the baseline the reviewer judges against. It states what is being built. Changing it during a stage is a scope event, not administration. |
| **Stage** *(shared)* | One named step of a workflow definition (`red`, `green`, `refactor`). Exactly one is current. Never "phase" — see Words to avoid. |
| **Cycle** *(shared)* | One pass through the repeating part of a workflow, begun by entry into a `starts_cycle` stage. |
| **Instance** *(shared)* | One run of a workflow in one worktree, from its start to a terminal stage or an end. Starting is an authorized operation, subject to the workflow's supervision mode. State: `instances/<id>/`. |
| **Terminal stage** *(shared)* | A stage that ends the instance when entered. Supervision ends with the work; no turn checkpoint fires for an ended instance. |
| **Tier** *(shared)* | Where a definition comes from: project, user, or built-in, searched in that order. A qualified name selects one tier and skips the search. |
| **Pins** *(shared)* | The resolved definition's tier, path, and hash, plus the policy's hash, recorded when an instance starts. A later difference is a mismatch that fails closed until an explicit reload. |
| **Adoption baseline** *(shared)* | What the worktree looked like when the instance started — the HEAD commit and the contract hash — so historical tests-first evidence is never claimed for a project that adopted supervision mid-life. |
| **Implicit checks** *(shared)* | The scope and lock checks the engine runs on every transition without the definition listing them. |
| **Transition** *(shared)* | A move from one stage to another, `<from> -> <to>`. A builder may request one; a request is not a grant. A **pending** transition has been requested and awaits its grant — the user's, or gate code's automatic grant when the declared rules are clean. |
| **Rule / primitive** *(shared)* | A check attached to a transition. Every rule uses one primitive: `run`, `changed`, `written_before`, `diff_budget`, `artifact`, `committed`, `review`, `approval`. |
| **Scope** *(shared)* | The path roles a stage may write. Not the `scope-guard` workflow. |
| **Path role / command role** *(shared)* | A name for a file set or a command that the policy binds to globs or a shell line. A file matching no path role is an **unassigned file**. |
| **Unassigned file** *(shared)* | A file matching no path role in the policy. |
| **Lock** *(shared)* | A formal freeze on the files of one or more roles: a hash manifest, denied tool writes, re-verification at every transition. Always this mechanism, never "a commit that fixes something". |
| **State mutex** *(shared concept)* | The serializer for the plugin's own state writes. This project uses a PID-file mutex (amendment A8) in place of the Companion's `flock`. Never called a "lock". |
| **Snapshot** | The working-tree state recorded at stage entry, used by scope and budget checks. |
| **Start rule** *(shared)* | A rule checked once when an instance starts, because no transition leads into the initial stage. Plural: start rules. Parsed and validated here; not yet evaluated (open parity item). |

## Evidence and state

| Term | Meaning |
| --- | --- |
| **Checkpoint** *(shared)* | One review of the work at a moment: evidence captured, a reviewer run, a durable report and ledger entry. A checkpoint is never a transition. |
| **Checkpoint trigger** *(shared)* | What started a checkpoint: `execution` (turn end), `explicit` (user command), or `transition` (a `review` rule inside a transition request). |
| **User command** *(shared)* | A slash command the user types in the TUI, not a prompt sent through the builder (for example `/interlock-review`, `/interlock-start`, `/interlock-transition`, `/interlock-collab`, `/interlock-mute`). |
| **Turn review** *(shared concept)* | A checkpoint with trigger `execution`: the automatic review fired when a session's turn ends. It judges the turn's claims and work; its verdict is the one retained on the badge's `review:` field. |
| **Transition review** *(shared concept)* | The reviewer run for a transition's `review` rules. Its judgment is recorded in the transition record and ledger; the badge's separate `gate:` field carries the latest transition outcome, never the turn-review verdict. |
| **Increment review** | The build-process gate over one Phase 4 increment's RED suite or implementation. Not a transition gate — see Words to avoid. |
| **Gate** *(shared)* | The whole mechanism deciding whether a transition may proceed: its rules, the implicit scope and lock checks, and the approval requirement together. Never one hook or one check. |
| **Verdict** *(shared)* | The reviewer's one-word result: `SUPPORTS_TRANSITION`, `CONCERNS`, `INSUFFICIENT_EVIDENCE`, or `NOT_REQUESTED` (and the stored outcomes `clean`, `concerns`, `insufficient`, `supports`, `failed`, `unknown`). Input to a gate's judgment; never a grant or state change. |
| **Authority** *(project term)* | The separation of requesting from granting: the builder may request an instance start or a transition; a separate authority grants it — the user interactively, or gate code automatically when the declared rules are clean. Grant authority is distinct from deterministic rules, reviewer advice, and host authentication (the API password). Operational guards narrow the host paths that carry the grant lever — `workflowStart`/`workflowTransition` refuse outside a private `--standalone` argument shape (`server-mode.ts`), and agents are denied the opencode CLI (`cli-guard.ts`) — but they do not authenticate the caller. Evidence and residuals: `60-harnesses/opencode/20-authority-boundary.md`. |
| **Finding** *(shared)* | One deviation in a report: severity, requirement, evidence, deviation, minimum correction. Severity is keyed to consequence: **blocking** (a wrongly granted transition or violated lock), **major** (could mislead a gate decision or force rework), **minor** (everything else). |
| **Severity** *(shared)* | How much a finding matters, keyed to consequence: **blocking**, **major**, or **minor** (see Finding). Only blocking and major findings are delivered to the builder; minor findings live in the report. |
| **Machinery gap** | A finding whose minimum correction the machinery cannot deliver; named a machinery gap, never a builder failure. |
| **Extension field** *(shared)* | A harness-specific field in a portable state record or ledger entry, named `x-<harness>-...`; readers ignore and preserve it, it is never load-bearing, and it is not permitted in workflow definitions or the closed report. |
| **Portable record** *(shared)* | A runtime record another harness needs to take over a worktree: the instance record, lock manifests and transition records, start-rule results, the ledger, and the reviewer report. Evidence, diffs, write events, envelopes, claims, and logs are harness-private. |
| **Report** | The reviewer's output for a checkpoint, stored under the checkpoint directory. This project currently writes `report.md`; the structured `report.json` with a closed schema is required (R-REP-4) but not yet built. |
| **Evidence** *(shared)* | What a checkpoint captures: working diff, changed paths, the user's request, the builder's last text, the contract, modes, completeness flags, provenance. |
| **Envelope** *(shared)* | What the reviewer is handed: assignment, request, mode, evidence paths, provenance, and the rules already verified. |
| **Ledger** *(shared)* | The append-only, hash-chained record of state changes and judgments (`ledger.jsonl`), written through the state mutex. |
| **Corrupt ledger** *(shared)* | A ledger with a line that fails verification: unparseable, or a `seq` or `prevHash` that does not match. The engine fails closed and names the line until the user repairs the state; a final line cut short by a crash is truncated instead. |
| **Claim** *(shared)* | The exclusive creation of a checkpoint's identity record. The first claim wins; a duplicate starts no reviewer. Claims survive restarts. |
| **Write event** *(shared)* | One entry in the hash-chained log of file writes the harness reported, with a sequence number and session/child attribution. The record of ordering for `written_before`. |
| **Window** *(shared)* | The write events after a starting sequence attributed to one checkpoint's turn (starts after the greatest `windowEnd` of completed `execution` reviews, or 0). The window decides turn attribution only; observation is whole-log. |
| **Unobserved path** *(shared)* | A changed path with no write event anywhere in the write log, from any session and at any sequence — such as a file changed through a shell. The checkpoint window never decides observation. Any unobserved changed path sets chronology unavailable (`chronologyAllowed: false`). Not to be confused with git's "untracked". |
| **Checkpoint attempt** *(shared)* | `1` for `execution`/`transition`; `1` or more for `explicit`. A failed or interrupted explicit claim advances to a new attempt and new ID; a completed claim is a duplicate. |
| **Failed capture** *(shared)* | A checkpoint whose evidence could not be produced. Uses a stable substitute identity, records failure kind `capture`, starts no reviewer, and leaves the window start unchanged; explicit retries follow attempt rules. |
| **Stale review** *(shared)* | A completed review whose post-review tree ID differs from the captured tree ID. Marked `stale: true` and reported; the report and verdict stand unchanged. |
| **User settings** *(shared)* | User-owned configuration outside the worktree (e.g. `reviewerProfile`), strict versioned schema, defaults when missing, no per-project override. |
| **State root** *(shared)* | The per-worktree runtime directory `.opencode/workflow-state/`, self-ignored, holding instances, checkpoints, ledger, incidents, write log and other supervisor state. |
| **Manifest** *(shared)* | A record of files and hashes: a lock manifest maps each locked file to its SHA-256 hash; a stage-entry snapshot manifest does the same for the working tree at stage entry. |
| **Incident** *(shared)* | A failure or skip the supervisor itself records, in `incidents.jsonl` with a kind (for example `write_fence_denied`, `cli_fence_denied`, `findings_wake`, `review_failed`, `archive_failed`, `write_capture_failed`). A kind names the condition; the ledger remains authoritative where both carry an entry. |
| **Steering** *(shared)* | Delivering a reviewer's findings, or a pending-transition notice, to the builder. |
| **Steering budget** *(shared)* | The bounded count of repeat-carrying deliveries before escalation (default 3 per session). A completed review with no counted repeat resets it; new findings always deliver. |
| **Repeat** *(shared)* | A finding whose `repeats` field names a previously delivered finding ID; only a repeat the reviewer marks counts against the steering budget. |
| **Delivery record** *(shared)* | The record of findings sent toward a builder. The Companion's word for the concept; here it is stored as `steering.jsonl` (one entry per delivery attempt) plus `steering-acks.jsonl` (proof a send actually carried the wake). "Steering log" in code and docs names the file, not a different concept. |
| **Wake** *(project-specific)* | A synthetic message with `resume: true` that starts an idle builder's turn to act on delivered findings. Delegate episodes only; collab never wakes. The Companion describes the act (and its host mechanism) without a single term. |
| **Held wake** | A wake withheld because another session in the same folder is active; released when the folder is quiet. |
| **Defer / deferred run** | A checkpoint held because a background helper is still running the command a gate depends on, with a deadline and a durable record that survives reloads. |
| **Chore turn** *(shared)* | A turn with no file writes, at least one git-family shell command, and every other tool read-only. Not reviewed automatically unless the policy sets `reviewChoreTurns: true`; an unknown window is not a chore turn, and explicit review still runs (Companion lesson 23 uses the same word). |
| **No-op turn** *(project-specific)* | A turn with no file writes, no shell commands, and every non-shell tool read-only; reviewed claims-only. An unknown window is not a no-op. |
| **Evidence hash / checkpoint ID** *(shared)* | The **evidence hash** is the SHA-256 over the evidence fields excluding provenance and the explicit review question. The **checkpoint ID** for `execution` or `transition` hashes session, trigger, and evidence hash; for `explicit` it additionally includes the normalized typed question and attempt number. Prefixed `cp-` in this implementation, so identical inputs deduplicate while distinct questions or attempts do not. |

## Modes and authority

| Term | Meaning |
| --- | --- |
| **Mode** *(shared)* | How much authority the supervisor has: `off`, `advisory`, `steer`, `enforce`. |
| **Review mode** *(shared)* | What the reviewer is asked to judge: `checkpoint` for current working-tree changes against the contract and the applicable stage rubric when a definition provides one (including explicit and contract-only reviews), or `full` for an explicit base-to-HEAD audit. Distinct from Mode, which governs authority. |
| **Requested vs effective mode** *(shared)* | What the policy asks for and what the implementation actually delivers. A mode is never claimed beyond what is implemented. |
| **Informed advisory** *(project-specific)* | Our name for advisory with a definition present: the same evaluation code behind an `enforced` flag, results recorded `enforced: false`, stage rubrics and rule results in the envelope, transitions requestable with results attached. The Companion specifies the same behavior in its modes table without naming it. |
| **Episode / collab / delegate** *(project-specific)* | Our names for the per-session authority switch. **Delegate** (default): per-turn review, findings deliver and may wake. **Collab**: review paused, findings route to the user. Manual-on, reset at stage boundaries. The Companion describes the same switch as the user-held "I'm driving" control (lessons row 1) without naming a vocabulary. |
| **Mute** | A per-session "do not supervise" flag, independent of episode mode, for utility sessions. |
| **Request** *(shared)* | The builder asking for an instance start or a stage transition. A request never grants anything. |
| **Grant** *(shared)* | The supervisor letting a transition proceed once its gate passes, recorded in the ledger. Two paths here: an **automatic grant** by gate code when the declared rules are clean and the contract permits advancing, or a **user grant** through a user command. A clean automatic grant is not an override. |
| **Approval** *(shared)* | The user's explicit consent to a transition through a surface the builder cannot reach; also the `approval` rule primitive requiring it. Recorded as a grant with source `user-command`. A user grant overrides only the specifically permitted reviewer-failure cases (see Override). |
| **Escalation** *(shared)* | A stop that hands a decision to the user: the steering limit reached, a gate repeatedly denied, a reviewer repeatedly failing, or an approval nobody can satisfy. |
| **Declared vs enforced** *(shared)* | A rule is declared when the definition contains it and enforced when the engine actually checks it. The ledger and reviewer envelope record which. A rule that is declared but not enforced must never present as a guarantee (our start rules are currently in this state). |
| **Supervision** *(shared)* | Whether a user is present: `attended` or `unattended`. Independent of mode, though the Companion requires `unattended` to be `enforce`. The formal policy axis is not adopted here; the autonomous-continuation goal is adopted but not yet implemented (requirements §6a). Reserved here for that axis — the project's activity is "workflow supervision". |
| **Override** *(shared)* | An approval that grants a transition a gate denied for reviewer failure alone, recorded as an override in the ledger with the failing rule IDs. Locks and failed deterministic rules are never overridable from inside the gate. |
| **Reopening (sanctioned)** | The priced way to amend a locked test set: a recorded user grant, the RED-entry reset performed by the API, fresh failing-test evidence, and a replaced manifest; side doors refuse while a reopening is open. |
| **Fail closed** *(shared)* | When configuration is malformed or evidence is missing, deny and report rather than proceed. |
| **Permission hook** *(project-specific)* | The OpenCode hook through which the supervisor denies tool actions: the role lock and, in enforce, scope write fence, the CLI guard, and the state-directory read fence. One adapter guard, not "the gate". |
| **`unknown`** | The third rule result, beside pass and fail: the condition is unprovable (e.g. an unobserved write). Below enforcement it is recorded and denies nothing; in enforcement it denies. Never a guessed verdict. |
| **Accepted limitation** *(shared)* | A gap the design leaves open, stated in four parts: the goal that still holds, the guarantee given up, the exposure, and the regression boundary. |
| **Operational guard** *(shared)* | A protection that narrows a gap without closing it, such as a lexical CLI deny rule. Described as an operational guard, never as a security boundary. |
| **Cooperative-agent limit** *(shared)* | What the supervisor does and does not guarantee. **Preserved:** operational workflow enforcement — ordinary supported actions cannot bypass the declared workflow, and missing evidence or supervisor failure prevents advancement. **Not promised:** resistance to deliberate arbitrary-code evasion — a same-user process can rewrite loaded code, policy, definitions, static permission rules or state. **Exposure:** the builder executing code outside supported tools (tests, scripts, interpreters) or a same-user process with filesystem access. **Still a defect:** any ordinary-path bypass of the declared workflow (a supported RPC, `edit`/`write`, a normal shell command, a documented CLI form). Every limitation stated in these docs carries these four parts. |
| **Amendment (A*n*)** | A recorded change to a locked contract or test baseline: original wording, new wording, reason, and a fresh run before implementation resumes. |

## Build process (this repository)

| Term | Meaning |
| --- | --- |
| **Phase 1–5** | This project's development phases (on-demand review, observation, steering, deterministic gates, reliability). "Phase" is only for these — never for a workflow stage. |
| **Increment** | One gated unit of a Phase build (Phase 4: eleven). Own RED suite, independent review, lock, implementation, implementation review. |
| **Step** | Where an increment currently stands in the build ritual: `contract` → `RED` → `RED review` → `lock` → `implementation` → `implementation review` → `commit round`. Status answers use it (e.g. "RED for phase 4, increment 8"). Not a workflow stage. |
| **RED / GREEN / REFACTOR** | Both the tdd workflow stages and the build-increment gates borrowing the names. Context says which; in build docs say "increment RED" or "increment implementation". |
| **Lock (build)** | The recorded SHA-256 of a suite accepted as a fixed baseline. Distinct from the file-freeze lock inside a workflow; context says "locked suite" vs "role lock". |
| **Gate file** | The durable record of one increment's or repair increment's review rounds (`docs/80-records/*gate*.md`). |
| **Evidence file** | Transient reviewer input (`.opencode/workflow-review/`, gitignored), never a verdict record. |

## Words to avoid

| Avoid | Why | Use |
| --- | --- | --- |
| "phase" for a workflow stage | The Companion and this project both had "phase" floating between senses. | "stage" |
| "gate" for one hook or check | A gate is the whole transition mechanism. | "permission hook", "scope check", "lock check", "rule" |
| "gate" for build reviews | Same word, different mechanism. | "increment review" |
| "playbook" for a workflow definition | The policy field was renamed `workflow` on 2026-12-07 and the old name is rejected; "workflow definition" is the term for the file. | "workflow definition" (or "definition"); policy field `workflow` |
| "lock" for the state mutex | "Lock" always means the file-freeze mechanism. | "state mutex" |
| "supervisor" alone | The host's sandboxing parent process (nono's supervisor) shares the name. | "workflow supervisor" for the generic role; "Interlock" for this project |
| "supervision" alone | Reserved for the attended/unattended axis; the project's activity is workflow supervision. | "supervision mode" or "workflow supervision" |
| "waiver" | Same concept as an override; the Companion's word and our ledger's word are "override". | "override" |
| "steering log" as a concept name | It is a file name; the concept is the delivery record. | "delivery record" (file: `steering.jsonl`) |
| "trigger" for a lock start | "Trigger" already means what starts a checkpoint. | "the lock's `at`" |
| "checkpoint" for a stage change | A checkpoint is a review; a stage change is a transition. | "transition" |
| "step" for a workflow stage | "Step" is reserved for where an increment stands in the build ritual; a workflow's named unit is a stage. | "stage" (workflow) / "step" (build) |
| "role" alone | It means path role, command role, or an actor. | "path role", "command role", or the actor's name |
| "approval" for a clean automatic grant | Approval is the user's explicit consent; a clean gate advances by automatic grant. | "grant" (automatic grant / user grant) |
| "engine" and "supervisor" as two names for one thing | The supervisor is the whole; the engine is the logic inside it. | "engine" for logic, "adapter" for host-facing glue, "workflow supervisor" for the generic whole, "Interlock" for this project |
