# OpenCode Implementation Translation

Status: working implementation spec. This is the OpenCode-specific translation
of the problems and mitigations in the [port guidance](../../50-engine/10-port-guidance.md).
It is not a portable requirement (see [requirements](../../10-requirements.md))
and not a Phase 4 gate contract. It records likely OpenCode manifestations, the
OpenCode-specific response, and what the plugin does today. Status tags:
**implemented**, **partial**, **gap** (proposed here), **probe** (host behaviour
must be verified before relying on it). Code changes still go through the
normal increment/gate ritual.

## Mapping

### 1. A throw at an event entry point kills the observer — gap

The Claude port wraps every hook entry point at its outer edge, records an
incident, and keeps later events alive. The OpenCode plugin's event loop in
`src/plugins/workflow-supervisor/index.ts` has a single `.catch` around the
whole subscription (`:1485-1495`): a throw inside one event body exits the
loop and marks the directory degraded. This is the exact class of failure
that previously happened when a `HeldWakes` field shadowed a method. Per-event
handling is not individually wrapped.

**OpenCode response:** isolate each event dispatch (and its fire-and-forget
promises) in a `try/catch`, append an incident (`event_handler_failed` with
event type and message), and continue the `for await` loop. Keep the stream
failure/degraded path only for the subscription itself ending unexpectedly.
Treat an unhandled observer failure as a bug in the handler, not as a stream
outage.

### 2. Long-lived plugin memory vs. fresh hook processes — partial

The Claude port has a fresh process per event, so it cannot keep coordination
in memory; ours is a long-lived server plugin whose hot-reload or restart drops
all in-memory maps. Already made durable: deferred runs (`defer-store.ts`),
steering acknowledgements and re-arm (`supervision.ts`, `steering-acks.jsonl`),
and the append-only ledgers. Still memory-only in `index.ts`: `activeSessions`,
`supervisedSessions`, `waitingFindings`, `reviewing`, `mutes`, `heldWakes`,
`heldWakeTexts`, `sessionDirs`, observer event buffers and per-session queues,
the definition cache, and configuration-error dedupe sets.

**OpenCode response:** keep correctness-critical coordination on disk or
rebuild it from disk on first activity, as `rearmDeliveries` and `rearmDefers`
already do. At minimum, rebuild pending review state and held-wake/queue state
from `steering.jsonl` / `steering-acks.jsonl` and the instance ledger. Any
remaining in-memory map must be documented as a best-effort speedup or
reconciled after reload.

### 3. In-memory turn event buffer is the evidence window — gap

`WorkflowObserver.recordEvent` buffers events in `this.events` in memory
(`observer.ts:325-334`); turn evidence and `turnChangedFiles` read that buffer,
whose window starts at the last `session.execution.started` event. A hot
reload or restart erases the buffer, even while the durable write log lives on
disk for installed instances. The external port persists the window boundary
(`windowEnd`) in the closing ledger entry and derives the next window from it.

**OpenCode response:** persist a per-session event journal (or enough durable
endpoints in the ledger) for turn evidence, and record a `windowEnd` on each
completed execution review. Derive the next window from the greatest
`windowEnd`, not from process memory; replay the durable events for a session
if a reload happens mid-turn. This also supplies a real basis for the
whole-log `unobserved` rule, which the current durable log cannot cover for
non-instance projects.

### 4. Prompt capture and what counts as the user request — gap

`latestUserRequest` (`index.ts:72-82`) scans `ctx.session.context()` messages
for the last `type: "user"` message (`index.ts:593-595`). That path can include
synthetic supervisor messages (the follow-up review deliberately detects the
wake marker through this value), and it inherits transcript lag / truncation.
The OpenCode prompt hook already fires on prompt admission
(`index.ts:825-838` — the comment notes synthetic messages never run it) but
it is used only for steering admission, not to record text.

**OpenCode response:** record the genuine user request from the prompt hook
when its payload exposes text (probe the event shape), storing the original
prompt in session state or the event journal; distinguish "user typed" from
"supervisor wake" explicitly rather than inferring the latter from the latest
transcript text. Exclude slash-command lines if the host reports them. Keep
the wake marker as a structured provenance flag so A13 follow-up detection
survives the split.

### 5. Subagent write attribution — partial/gap

The Claude port tags subagent writes with `agent_id`, and refuses to record a
malformed tag rather than blaming the parent. Our write capture handles
`session.step.ended` files and `session.tool.called` shells for any session
(`index.ts:1428-1483`), passes `sessionId` from the event, but does not pass
an `agentId` to `recordWrite`, although the recorder declares that field
(`writes.ts:187-209`). Subagents in OpenCode are child sessions tracked by
`parentID` (`index.ts:1331-1338`).

**OpenCode response:** probe a subagent's `session.step.ended` / tool event
payload for child identity. If events carry the child session ID, persist the
parent/child relation in the write record rather than conflating it; if a
subagent write can appear only under the parent event with no child marker,
add an explicit unknown/unattributed handling instead of treating it as a
main-session write. Never default a malformed child tag to the parent.

### 6. Reviewer isolation and cleanup — partial; host probes

The Claude port isolates a subprocess and kills its process group on timeout
or cancellation. OpenCode has no local reviewer process: `runReviewer` creates
a separate `workflow-reviewer` session (`reviewer.ts:177-181`), waits with a
5-minute timeout, calls `ctx.session.interrupt({sessionID, resume: false})` on
timeout (`:189-201`), and archives in `finally` (`:223-225`). Event observation
ignores `agent === "workflow-reviewer"` sessions and review metadata
(`observer.ts:176-184`); the agent's read-only permission fence is configured
outside this plugin. The archive path already verifies host state and records
`archive_unverified` / `archive_failed` incidents (`reviewer.ts:240-266`).

**OpenCode responses/probes:** verify that `session.interrupt` stops every
descendant tool activity and that the session is terminal before archiving
(poll outcome if the host does not confirm). Confirm whether the reviewer
session loads project instructions, plugins, or global hooks; if it can
inherit builder-scoped context, add an explicit metadata/agent guard and
document the residual. Test whether the reviewer can create child sessions;
the permission fence should deny delegation. Do not claim a process-group kill
that the host does not have.

### 7. Structured reviewer report vs. prose parsing — gap

The external port makes a structured report the contract and validates it in
the engine; prose is never parsed for a verdict. Our reviewer returns text and
the plugin extracts the verdict/findings with regexes (`steering.ts:24-84`,
`reportFrom` in `reviewer.ts:18-27`). Two real dead-letter incidents came from
format drift (bold `Findings`, heading `## Findings`).

**OpenCode response:** probe whether the host supports a structured output
mode on `session.prompt` / agent final output. If not, the OpenCode
equivalent is a dedicated report channel: write the reviewer instructions to
emit a fixed JSON object (or call a review-report tool if the host can expose
one to the reviewer only) and validate the exact schema server-side before
storing it. Persist `report.json` plus the human `report.md`, not prose as the
machine record. Missing or schema-invalid structured output is a typed failure
(`no-report` / `invalid-report`); parsing prose for verdicts or findings is
prohibited during migration and in the end state.

### 7a. Envelope file, delivered findings, and verified-rule entries — gap

The external port writes a structured `envelope.json` before launch and sends
the reviewer only its path, puts delivered findings in the envelope as
`{id, text}`, and gives `verifiedRules` as `{id, result, evidence}` entries.
Our envelope is rendered inline into the prompt (`reviewer.ts:184-187`) and
is not stored for audit; `steeringHistory` carries only `{count, latest}`
(`reviewer.ts:39`, `:111-113`), and `verifiedRules` is a string list passed
from evidence (`reviewer.ts:41`, `:124-127`, `observer.ts:281-285`). Inline
prompt content also grows with no-op claims and rubrics.

**OpenCode response:** write `envelope.json` into the checkpoint directory
(reviewer access to state is allowed by the read fence) and prompt the
reviewer with its evidence/envelope paths; include delivered finding IDs and
text so repeat marking can be checked; give verified rules their rule ID,
result, and evidence path rather than a display string. Include the required
`reviewMode` (`checkpoint` | `full`), `provenance`, and follow-up/no-op turn
markers (`followUp`, `noOp`, with typed-question > follow-up > no-op
precedence; unknown evidence is never a no-op). Keep the envelope built by a
pure function from structured inputs, written once before launch.

### 8. Reviewer failure classification — partial

`runReviewer` treats any `record.outcome !== "succeeded"` and an empty report
as generic failure (`reviewer.ts:206-212`); timeouts raise a distinct class
and are followed by interrupt. There is no failure-kind taxonomy, and a host
error (quota, auth, turn limit, malformed output) is not preserved as a typed
record.

**OpenCode response:** inspect the session record/error fields for structured
host error codes and map them to `launch`, `timeout`, `unreadable`, `auth`,
`turns`, `error`, `no-report`, or `invalid-report` where the host gives
evidence; record `failure` on the checkpoint/ledger closing entry and an
incident. An exit outcome of "success" with an empty or malformed report must
still be `no-report`/`invalid-report`, never a clean review. Keep timeout and
cancellation as explicit kinds.

### 9. Checkpoint identity: question and attempts — gap

The external port puts the normalized typed question and attempt in an
explicit checkpoint ID and excludes the question from the evidence hash; a
failed explicit review retries under a new attempt. Our `evidenceHash`
includes the raw `question` (`evidence.ts:125-143`) and `checkpointID` is
`cp-` plus SHA-256 of session, trigger, and evidence hash
(`observer.ts:90-92`); `ledger.claim` returns a duplicate immediately, and the
explicit retry path has no attempt handling (`observer.ts:228-240`). `cp-`
prefix continuity is pinned by the Phase 4 contract.

**OpenCode response:** keep the `cp-` prefix; compute explicit IDs from
session, trigger, evidence hash (question excluded), normalized question, and
attempt; look up an existing claim's closing entry in the checkpoint ledger
and advance attempts only for failed/interrupted explicit claims. Store the
typed question in the claim/envelope, not in the evidence identity; add the
`earlier` link for a different question on the same evidence. This is a
contract-affecting change and needs its own RED/lock cycle against the locked
suites.

### 10. Stale reviews and failed-capture identity — gap

No post-review tree check exists: `observer.process` completes the ledger
after `runReviewer` (`observer.ts:287-306`). Evidence capture errors are
caught and claimed under an ID seeded by `error:<message>`
(`observer.ts:197-211`), so different error strings create different failed
checkpoints every turn instead of a stable failed-capture identity.

**OpenCode response:** capture a tree fingerprint (`ctx.vcs.status`/diff or
`git write-tree` equivalent) before and after a completed review; record
`stale` on the checkpoint and show it in the report/badge, without discarding
the verdict. For failed capture, use the documented substitute identity: the
SHA-256 of the ledger-line encoding of
`{"afterSeq": <window start>, "kind": "capture-failed"}`, combined with
session and trigger. Never derive it from the latest event sequence or an
error class. Record failure kind `capture`, and let explicit attempts retry
it. Do not move the window on failure.

### 11. User commands, pin checks, reload, cancellation — partial/gap

OpenCode already exposes TUI slash commands (`tui.tsx:300-430`:
`/interlock-review`, `/interlock-start`, `/interlock-transition`, `/interlock-collab`, `/interlock-mute`) and no
model-facing user-command expansion path; the actual plugin tools are separate
(`interlock.checkpoint`, `interlock.transition`). Missing: `/interlock-reload`, an
active-instance pin check before an explicit review, and a cancellation path
for a review running from the command. `reloadPins` exists as a tested
primitive (`definition.ts:822-834`) but has no RPC/TUI caller.

**OpenCode response:** add `workflowReload` RPC plus `/interlock-reload`: re-resolve
policy and definition, refuse while no instance is active, write nothing on
unchanged pins, reject a definition missing the current stage, end the
instance on an inert policy, otherwise update pins/policy hash and append an
`instance-reloaded` ledger entry. Have `/interlock-review` check active pins first
and name mismatch with the reload instruction. Probe whether a TUI command
invocation can be cancelled/interrupted and ensure the reviewer session is
interrupted with no leftover session state.

### 12. Reviewer/user settings outside the worktree — partial

The external port has a user-scoped `settings.jsonc` with `reviewerProfile`
and never per-project override. In OpenCode the reviewer's model/agent
configuration lives in the user-scoped `workflow-reviewer` agent definition,
outside the worktree; the project policy has no reviewer-model field. There
is no dedicated supervisor settings schema or explicit auth/profile error
message.

**OpenCode response:** keep reviewer identity/profile in user-scoped agent
configuration, never in `.opencode/workflow.jsonc`. If a supervisor settings
file is needed, make it user-scoped, strict-schema, defaulting, and fail
closed; never let a project config select a reviewer model/profile. Probe
whether the host exposes the reviewer model/auth/limits in session records so
an auth/quota failure can name the agent/profile.

### 13. Delivery/context reassertion cadence — gap

The external requirement reasserts active contract/stage/findings only when
state changes. Our context hook (`index.ts:810-823`) pushes a supervisor
paragraph for every supervised session on every context event, plus the
steering context while present. That can accumulate unchanged text in long
sessions.

**OpenCode response:** maintain a per-session state fingerprint (stage,
contract hash/path, unresolved-finding IDs/text digest) and inject only when
it changes; keep the standing one-line review contract available without
re-emitting unchanged content. Clear on session end/transition as appropriate.
This needs tests for first injection, unchanged suppression, and change
re-injection.

### 14. Approval surface and sandbox — implemented operational guards; C14 limit remains

OpenCode has no C14 user-only authenticated input. Our implementation uses a
TUI command (`/interlock-transition`) plus `server-mode.ts` (authority RPCs refuse
outside a private `--standalone` server argument shape) and `cli-guard.ts`
(lexical denial of agent shell invocations of the opencode CLI, with recorded
incident), while same-user-writable config, code, state and service.json
remain the cooperative-agent limitation documented in
`20-authority-boundary.md`. This is the OpenCode translation
of the external layering; nono-style signing, command policies, rollback and
audit-integrity remain optional host upgrades only, not adopted as plugin
requirements.

### 15. Unattended behaviour — not adopted; OpenCode pieces that exist

OpenCode already has `session.synthetic` with queue/steer delivery and
`resume: true` wakes, folder-quiet held wakes, and escalation events; these
are the mechanism a later unattended design could use. The formal
`supervision: attended | unattended` setting and `R-UNA` behaviour are not
adopted; don't describe the current plugin as unattended-capable.

## 16. Workflow-format interchange and extensions

The adopted portable format rules are in
[Format and portability](../../20-format/10-format.md). The OpenCode
implementation's conformance status:

| Area | OpenCode implementation | Status / note |
| --- | --- | --- |
| Policy path | `.opencode/workflow.jsonc` | Adapter path divergence from `.workflow/policy.jsonc`; policy schema rejects unknown fields |
| Definition paths | `.opencode/workflows/<name>.jsonc`; package built-ins | Adapter path divergence; built-in definitions are portable data |
| Definition extras | `parts` (host role bindings) and stage `driven` fields accepted | **Conformance gap:** not in Companion format v1; definitions using them are not portable to another harness (candidate move to policy/adapter or a future portable field) |
| State root | `.opencode/workflow-state/`, self-ignored | Adapter path divergence; committed artifacts remain policy/definitions/contract only |
| Instance record | `instances/<id>/instance.json` | Required fields validated; **conformance gap:** unknown extension fields are rejected instead of ignored and preserved |
| Ledger | `ledger.jsonl` with `seq`/`at`/`kind`/`prevHash` | Chain verified on append; unknown kinds and fields ignored/preserved; line bytes unchanged |
| State mutex | PID-file mutex (A8) | **Interchange conformance gap:** does not interoperate with the Companion's shared `flock`; concurrent cooperating writers are unsupported, and sequential takeover is not yet supported until the other conformance gaps close |
| Snapshots | Content-hash manifest plus blob copies | Divergence from git tree objects; portable record fields are harness-private here |
| Checkpoint IDs | `cp-` prefixed hash (contract §5) | Opaque identifier; format allows any derivation, so the prefix is not an incompatibility |
| Reports | `report.md` prose | **Conformance gap:** structured `report.json` and the closed report schema are required; current prose parsing is not satisfying R-REP-4 |
| Extensions | No `x-opencode-` fields written | Ignoring unknown fields in instance records is a conformance gap (currently rejects them); ledger tolerates unknown fields/kinds |

- **Implemented:** definitions that use only the portable v1 field set reject
  unknown fields at every level and are portable role-based data; policy
  unknown fields reject; ledger entries are append-only and preserve unknown
  kinds and fields.
- **Definition-schema conformance gap:** acceptance of `parts` and stage
  `driven` is outside Companion format v1; do not call definitions using them
  portable. Remove them from definitions (moving host routing/bindings to an
  adapter-private layer) or propose them as portable fields.
- **Extension-reader conformance gap:** `readInstance` rejects unknown fields
  instead of ignoring and preserving them. The proposed fix and locked-suite
  amendment belong to this harness pass and need their own implementation
  round.
- **Interchange conformance gap:** the PID-file mutex is local to this
  harness. Concurrent cooperating writers are unsupported. Sequential takeover
  is **not yet supported** while the other conformance gaps above remain
  (extension-preserving readers, structured reports, snapshots, portable record
  shapes); claim it only once those are closed. A shared mutex protocol (the
  Companion `flock` or an equivalent) is required for either.
- **Path divergences:** `.opencode/...` storage paths are adapter choices that
  change discovery location, not data portability. A harness using Companion
  roots can be configured to discover the files there; conformant definition
  and record contents remain portable. The actual portability limitations are
  the `parts`/`driven` definition fields, the record-shape gaps, and
  extension-preservation gaps.
- **Gaps:** structured `report.json` and closed report schema, git-tree-object
  snapshots, and fully portable checkpoint/state record shapes remain future
  work; structured records and evidence records are still harness-private
  formats today.

## Requirement status notes

These notes record where the OpenCode implementation currently falls short of
the portable [requirements](../../10-requirements.md). The requirements
document stays harness-agnostic; these are the OpenCode gaps corresponding to
requirements adopted in the 2026-12-26 revision.

| Requirement | Current OpenCode status |
| --- | --- |
| R-ACT-2 / C6 — policy and definition write denial | Plugin permission hook fails open on error, and static host permission rules do not establish policy, definition, and state write denial across all modes, off/manual, and failure paths ([authority boundary](20-authority-boundary.md)). C6 is unsatisfied in every mode; automatic `advisory`/`steer` and C6-dependent manual review are nonconforming as well as `enforce` until every path denies. |
| R-ACT-8 — user-scoped settings | No dedicated settings file; reviewer identity/profile comes from user-scoped agent configuration. |
| R-ACT-9 — re-pinning without restart | Not yet wired: the re-pin primitive exists, but no user reload command calls it. |
| R-ACT-10 — supervisor user commands | No reload command; command registration and testing have not been audited against these clauses. |
| R-OBS-3 — checkpoint identity and attempts | Still includes the raw question in evidence identity and has no attempt field. |
| R-OBS-7 — stale reviews | Not yet in the implementation. |
| R-OBS-9 — write-event window | Still derives the turn window from execution-start events and has no `windowEnd` ledger field. |
| R-EVI-3 — whole-log observation | Observation is currently computed from the cycle-scoped window. |
| R-EVI-6 — snapshot storage | Snapshot content is currently materialized under the state directory. |
| R-EVI-7 — prompt capture and write attribution | Still reads the latest request from session context messages and has no separate prompt-event record. |
| R-REV-6 — failure kinds | Does not yet classify failure kinds or use structured reports. |
| R-REP-4 — structured report | Still parses reviewer prose for verdicts and findings. |
| R-STG-4 — reassertion cadence | Currently emits the reminder on every context call. |
| R-FMT-3 — shared state mutex | PID-file mutex does not interoperate with Companion `flock`; concurrent cooperating writers unsupported and sequential takeover not yet supported until other gaps close. |
| R-FMT-4 — extension fields | `readInstance` rejects unknown extension fields instead of ignoring and preserving them. |

## Verification and status rules

- A **probe** item is not a design assumption: capture the host event/session
  shape in the scratch environment first, then promote it to an implementation
  item.
- A **gap** item is a proposed OpenCode change, not current behaviour; do not
  describe it as working until code and tests exist.
- An **implemented** item still carries its `git diff --check` and suite status
  from the normal workflow; this document does not run tests by itself.
- The portable rule each translation serves is in
  [Requirements](../../10-requirements.md); the external mechanics are in
  [Port guidance](../../50-engine/10-port-guidance.md).
