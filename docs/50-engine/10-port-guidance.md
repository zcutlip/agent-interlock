# Harness Port Guidance

Status: working reference. This document captures the
implementation mechanics, host observations, spike results, and open questions
from the Companion's updated Claude Code documents that do not belong in the
portable requirements. It is advisory reference for a harness port, not a
contract, not gate-reviewed, and not a statement of what the OpenCode plugin
already implements. Claude Code flags and hook names below are illustrations of
one harness; a different host provides equivalent mechanisms or documents the
gap.

Sources: `docs/claude-port/docs/60-harnesses/claude-code/`,
`docs/claude-port/docs/50-engine/`, and `docs/claude-port/docs/70-project/` at
the vendored submodule revision. Portable requirements are in
[Requirements](../10-requirements.md); the adopted format and extension
policy are in [Format](../20-format/10-format.md). The OpenCode-specific
translation of these notes is in the
[OpenCode implementation](../60-harnesses/opencode/10-implementation.md).

## 1. Entry points and host adapters

- **Observing hooks are inert.** Prompt-capture and write-capture hooks never
  block, deny, or add context, and never write stdout. Bad stdin shape writes
  one error line to stderr and exits nonzero; a missing policy, absent
  worktree, or inert policy exits 0 with no side effects, not even creating
  the state root. Otherwise the state root is opened, the state mutex held,
  and the event recorded in that one call.
- **A reviewer-role environment guard** (`WORKFLOW_SUPERVISOR_ROLE=reviewer`)
  exits every hook before stdin is read, as a second recursion guard behind
  the reviewer's isolated launch.
- **Do not assume a universal nonzero-exit meaning.** On the inspected host,
  exit 2 blocks a prompt from `UserPromptSubmit`, feeds stderr to the builder
  from `PostToolUse`, and is reported as non-blocking elsewhere. Know each
  event's contract instead of using exit codes as generic errors.
- **Every entry point catches all exceptions at its outer edge**, appends an
  incident (`hook-failed`, detail `<event>: <exception class>: <message>`) in
  a fresh mutex hold when possible, and returns cleanly. If the incident
  cannot be written, one stderr line plus clean exit. A failing observer never
  blocks the builder and never silences later events. An invalid policy is an
  incident, not a broken prompt.
- **Command expansion is intercepted user input.** A user-command hook
  answers a slash command expansion and blocks it so the command text never
  reaches the model or the builder; command files carry only a description
  and argument hint. Command registration must mark commands
  non-model-invocable where supported. One inspected host tests matchers with
  unanchored regex search, so anchored names are needed (`^...$`) to avoid
  matching a longer command prefix.
- **Enforcing adapters fail closed.** Unlike observer hooks, an enforcing hook
  that crashes, times out, or has malformed stdin blocks the guarded action
  through the host's failure setting (or equivalent). Timeouts are chosen above
  the mutex wait and below the host's hook timeout.
- **Command cancellation is real work.** On the inspected host, `Esc` during
  a command hook sends `SIGTERM` (not `SIGINT`/`SIGHUP` in the spike); the
  handler must kill the reviewer process group before the host's unknown
  escalation to `SIGKILL`, then exit with the signal convention
  (`128 + signal`). The interrupted claim stays on disk with no closing entry;
  the next explicit attempt treats it as failed. Handler speed matters because
  escalation timing was not measured. `SIGKILL` cannot be handled; an orphan
  reviewer then ends by its turn/budget limits.
- **Health requires a real loop.** Unit tests against a fake adapter do not
  prove hook delivery. The port's health check runs the real launcher/host
  with real payloads: every event, a reviewer-role environment, no policy,
  broken policy, forced failure, and the command paths. A fake reviewer
  executable must never shadow the real binary on the test path.

## 2. Prompt recording and write attribution

- **Capture prompts at prompt-event time**, not by reading the transcript
  later: the transcript can lag its session. Transcript reads are acceptable
  for a best-effort assistant message, not as the authoritative timing source
  for a user request.
- **Prompts to exclude from the user-request record.** A prompt beginning
  (after leading whitespace) with the cross-session wrapper marker (on the
  inspected host, `<cross-session-message`) or with the supervisor's command
  namespace is not the user's request for the work. The prompt audit also
  records why prompt IDs are informational: a missing or non-string ID must
  not lose the prompt.
- **The host may not tell scheduled from typed text.** `UserPromptSubmit`
  also fires for scheduled tasks, loop iterations, and background subagent
  reports, with no origin field in the payload. The prompt record can
  therefore hold text the user did not type; captured for the reviewer as an
  observation, and the routes are an accepted limitation unless the host
  distinguishes them.
- **Prompt size limit** in the inspected port is 512 KiB, cut with the cut
  recorded. The full contract is included in evidence because an unchanged
  contract does not appear in a diff.
- **Write events.** Observe write-tool calls only (`Edit`, `Write`,
  `NotebookEdit` on the inspected host); reject unknown tools, malformed
  paths, and missing path fields visibly. Record the session ID, the tool, and
  the child/subagent `agent_id`. A present but malformed `agent_id` records no
  write event instead of nulling it and blaming the parent session; the path
  then shows as unobserved, which is the safe direction. Subagent writes are
  recorded and remain subject to scope and lock enforcement. Writes outside
  the worktree record nothing and are not a failure.
- **Bash writes leave no write event.** Shell redirects and interpreter writes
  are outside observation. A host beta field reporting Bash-changed files
  (`tool_response.bashEditDiff` on the inspected host) was explicitly judged
  unsuitable for enforcement and is not recorded in that port. The shell-write
  classifier remains a best-effort narrowing, never a closed gap.

## 3. Reviewer launch and isolation

- **The reviewer must not inherit the builder's configuration.** Launches
  disable hooks, plugins, MCP servers, skills, instructions files, and memory
  from the builder's environment. On the inspected host, `-p` alone still
  fired a user hook; both `--bare` and `--safe-mode` suppressed them. Without
  that suppression an unisolated reviewer recurses into the supervisor. A
  `WORKFLOW_SUPERVISOR_ROLE=reviewer` environment guard backs it up.
- **Profile choice is explicit and never silently falls back.** On the
  inspected host, `--bare` (API key/gateway auth; no OAuth, keychain, or
  subscription login) cost $0.0041 on a one-line prompt and `--safe-mode`
  (normal login but full default system prompt) cost $0.0313, roughly eight
  times more. The engine used `bare` where auth allowed and `safe` only when
  the user chose it; auth failure names the settings file and profile field.
- **Launch shape from the spike.** `--bare`/`--safe-mode` plus a read-only
  tool allowlist (`Read,Grep,Glob`), `--permission-mode dontAsk`,
  `--output-format json`, `--json-schema <schema>`, turn and spend bounds
  (`--max-turns 20 --max-budget-usd 1.00` default), system prompt from a data
  file, and a prompt argument naming only the envelope path. Keeping evidence
  out of the argument avoids command-line size limits.
- **Process control.** The reviewer runs in a new session/process group so
  timeout or cancellation can signal only it, never the engine's group. Close
  standard input: a real reviewer was observed waiting about three seconds on
  an open silent stdin. Pass an explicit environment, not the engine's
  inherited environment. On deadline send `SIGTERM` to the group, wait up to
  five seconds, then `SIGKILL`; after the reviewer exits, `SIGKILL` any
  remaining group children so nothing outlives the review. A process-group
  cleanup exception must still kill the group before re-raising. The reviewer
  deadline in that port was 300 seconds on the whole process.
- **Report-shaped output spikes.**
  - `--json-schema` worked with `--bare`.
  - A schema-validation failure was a quiet success: exit 0, `subtype`
    `success`, `is_error` false, and `structured_output: null`. Treat absent
    structured output as a failed review regardless of the rest.
  - A missing credential was also a quiet success with exit 1, `subtype`
    `success`, `is_error` true, and an assistant `error` code
    `authentication_failed`; classify by the structured code, never message
    text, and keep the code in diagnostic detail.
  - The structured answer takes a turn of its own; a one-turn limit with a
    tool call first produced `error_max_turns`. Give the reviewer room for the
    answer.
  - `init.apiKeySource` read `"none"` for both failing and authenticated runs
    using a gateway token; a field needs comparison across passing and failing
    runs before a rule rests on it.
  - The inspected port did not verify expired/revoked credentials, API keys,
    helper auth, cloud credentials, or subscription login beyond these runs.
  - Usage fields (`cost`, `duration`, `turns`) of the wrong type (including
    booleans) record as null instead of failing a completed answer.
- **Testability.** Launch functions accept an explicit executable override for
  a recorded-output stand-in that can hang, run slowly, or leak an orphan.
  No setting or environment variable supplies that override in production.
  One live run of the real command is part of green, because the stand-in
  proves the timeout/kill code, not the real host launch.

## 4. Report schema, classification, and files

- **The schema** has required fields `mode` (`checkpoint` | `full`),
  `verdict` (`SUPPORTS_TRANSITION`, `CONCERNS`, `INSUFFICIENT_EVIDENCE`,
  `NOT_REQUESTED`), `summary` (string), `findings` (list; empty list is the
  explicit "no findings"), and `unknowns` (list of strings), with no extra
  fields. Each finding has `severity` (`blocking`, `major`, `minor`),
  `requirement`, `evidence`, `deviation`, `correction`, and `repeats` (a
  delivered finding ID or null). The supervisor validates the returned object
  itself; host-side schema validation is not trusted.
- **Classification order**, first match wins: launch failure; timeout;
  unreadable (output not JSON or not exactly one result element); auth
  (structured error code); turns exhausted; generic error (`is_error` true or
  non-success subtype); no-report (structured output null/absent — prose is
  never read for a verdict); invalid-report (fails supervisor validation).
  Exit status and `subtype: success` do not decide the outcome.
- **Files after launch:** `report.json` (returned structured output),
  `report.md` (human rendering; engine never reads it), then `checkpoint.json`
  last with status, failure kind, reviewed time, reviewer session ID, cost,
  duration, turns, and profile (each null when unavailable). If
  `checkpoint.json` already exists for the claim, write nothing and raise a
  state error. A `truncated` or failed-capture checkpoint has no reviewer
  output and writes a null-filled checkpoint record itself.
- **Reviewer prompt invariant details** are in R-REV-8 of the requirements;
  keep the prompt instructions in a shipped data file, not TypeScript.
- **Envelope record (advisory example):** `envelope.json` is built from
  structured inputs by a pure function (no disk and no process started),
  written under the state mutex before launch; a missing claim or an existing
  envelope is a state error writing nothing. The inspected Companion port's
  keys are: `trigger`, `question` (null unless explicit), `request` (prompt
  text or null), `modeRequested`, `modeEffective`, `evidencePath`, `diffPath`,
  `eventsPath` (absolute), `unobserved`, `chronologyAllowed`, `turnChanges`
  (paths named by window events for the checkpoint session, in first-appearance
  order; null when events incomplete), `workingTree` (all changed paths not in
  `turnChanges`, including context from other sessions), `delivered` (delivered
  findings as `{id, text}`), `verifiedRules` (`{id, result, evidence}` entries;
  evidence path or null), and `stage` (`{name, description}` or null). Project
  R-EVI-5 additions on top of that shape are `reviewMode` (`checkpoint` |
  `full`), `provenance` (trigger, session ID, capture time), and the turn
  markers `followUp` and `noOp` (booleans); marker precedence is typed
  question, then follow-up, then no-op, and an unknown evidence window is never
  a no-op. The normative requirements are in
  [Requirements](../10-requirements.md); this document is advisory, not the
  contract.

## 5. Checkpoint engine flow details

- **Window start:** after the greatest `windowEnd` among the session's
  completed `execution` review entries (0 when none). Explicit and transition
  reviews read the next turn-end window; failed execution reviews do not move
  it. `windowEnd` is the greatest event seq in the window, 0 when none, null
  for failed capture.
- **Order:** validate inputs and find window start; capture evidence without
  the mutex; under one mutex hold claim the checkpoint and write evidence if
  new; a duplicate ends with only the claim entry; truncated evidence fails
  without a reviewer; build envelope and run review; recapture tree ID after
  a completed review for staleness; under one mutex hold append the closing
  review entry and, on failure, the corresponding incident.
- **Claim/attempt:** a claim creates `claim.json` with exclusive create under
  the checkpoint directory. Explicit checkpoints start at attempt 1; if that
  claim exists and has no closing entry or a failed closing entry, move to
  attempt 2, etc. A completed claim is a duplicate. Non-explicit triggers are
  always attempt 1, so persistent failures deduplicate rather than repeating
  every turn. A skipped attempt writes nothing. Question normalization for
  the ID: NFKC, case-fold, collapse all whitespace to one space, trim trailing
  whitespace and `.?!,:;`; never stem, reorder, or drop words; a question
  normalizing to empty is null. Words like `is red done?` and `Is RED  done`
  share an ID; a negation or reworded question does not.
- **Staleness:** after a completed review, recapture only the tree ID and
  compare with the capture's tree ID. Change -> `stale: true`, unchanged ->
  false; no review or recapture error -> null and an incident
  (`checkpoint-stale-unchecked`). Staleness changes no verdict/status. Compare
  the tree ID only: same-content rewrite is not stale; ignored-file change is
  not stale.
- **Failed capture:** with no evidence hash, checkpoint identity uses the
  SHA-256 of the ledger-line encoding of
  `{"afterSeq": <window start>, "kind": "capture-failed"}`. Same session,
  trigger, and window dedupe; explicit retries still advance attempts. It
  never moves the window start.
- **Duplicate/earlier results:** duplicate returns the prior claim's closing
  status/verdict (or null if still running). A new explicit checkpoint on the
  same `evidenceSha256` under a different normalized question returns an
  `earlier` pointer (ID and original typed question) to the latest other
  explicit claim. Another attempt at the same question is a retry, not
  another ask.
- **Closing entry fields:** checkpoint ID, session ID, trigger, status
  (completed/failed), failure kind or null, verdict or null, severity counts
  or null, reviewer session ID/cost/duration/turns (nullable), profile
  (including failed launch; null when no reviewer ran), windowEnd, attempt,
  stale. Failures also append `checkpoint-failed` with detail `<kind>:
  <detail>` and `ledgerSeq` of the closing entry in the same mutex hold.
- **Mutex discipline:** capture and launch run without the mutex. Hold it for
  the ledger read/window lookup, claim + evidence writes, reviewer envelope
  and review-file writes, and closing entry + incident. Other writers wait at
  most 10 seconds and fail closed loudly.

## 6. Evidence capture mechanics

- **Snapshot with a temporary git index, not copies.** Create a unique
  temporary index (per capture, never shared because concurrent captures can
  run), point `GIT_INDEX_FILE` at it, read the base tree into it, `git add -A`
  to include tracked and untracked non-ignored files, write the tree, and
  remove the index in a `finally`. Read-only commands (`status`, `diff
  --no-renames`) come from this snapshot. This is why project tooling that
  ignores git cannot see snapshot content; only plain evidence files remain in
  the state tree and may still be scanned by a tool ignoring `.gitignore`
  (mitigations: store diff as a blob or document a per-tool ignore).
- **Evidence record fields (advisory example from the inspected port):** base
  commit (null before first commit), tree ID, changed paths with status A/M/D/T
  in byte order, diff metadata (sha256/bytes/truncated), write-event IDs for
  the window, unobserved paths from the whole log, chronologyAllowed,
  userPrompt (at/promptId/text/truncated), assistantText (text/truncated),
  contract (path/sha256/text), requested/effective mode, completeness flags
  (`workingDiff`, `writeEvents`, `userPrompt`, `assistantText`), overall
  truncated flag, provenance (sessionId, trigger, capturedAt). The normative
  evidence requirements are R-EVI in [Requirements](../10-requirements.md);
  this shape is advisory, not a contract. In the inspected port an unknown
  path/status encoding is a state error.
- **Limits in the inspected port:** working diff 2 MiB, prompt 512 KiB,
  assistant text 512 KiB; cut bytes are what files hold, with hashes/byte
  counts describing the cut. Truncation blocks review (failed checkpoint kind
  `truncated`, no reviewer). The evidence hash is SHA-256 of the record in
  ledger-line encoding with provenance removed; checkpoint ID additionally
  includes session and trigger (plus normalized question and attempt for
  explicit) and excludes question from the evidence hash. Write-event list is
  part of the hash — open question whether that causes duplicate turn-end
  reviews after the window moves.

## 7. User command behaviour in the inspected port

- **`review [question]`**: explicit checkpoint run synchronously before the
  hook answers; checks active instance pins first and refuses on mismatch with
  a reload instruction; question trimmed, blank -> null; output line names
  verdict/severity counts/report path, `(attempt n)` if retried, `stale` note
  if tree changed; failure line names failure kind/detail and suggests retry;
  duplicate names prior verdict/report; when another explicit question on same
  tree exists, second line says tree unchanged since `<earlier-id>`.
- **`start`**: refuses when current names an active instance (naming its ID);
  resolves policy workflow, validates against definition, reads contract,
  computes pins; a missing/unresolvable name is a configuration error in every
  mode in that port (our project chose visible contract-only fallback below
  enforce — divergence); collects declared-but-unevaluated `start` rules and
  `at: "start"` locks as `unenforced` (enforce refuses start and names them);
  records adoption baseline; calls start; reason includes started ID, workflow
  and tier, initial stage, `defaulted` note when no workflow named, and
  `declared and not enforced` list.
- **`reload`**: re-resolves/re-reads everything like start for the active
  instance; unchanged pins write nothing (`pins unchanged`); inert policy ends
  the instance; new definition missing current stage rejects naming stage;
  otherwise rewrites pins/policy hash and appends `instance-reloaded` with old
  and new `{tier, path, definitionSha256, policySha256}`; names what changed.
  This is the only command that acts on an inert policy.
- **Ignored prompt forms:** the prompt recorder skips the supervisor command
  line so a command is never the user request; command hook still handles
  `command_name` validation.

## 8. Optional sandbox, approval, and unattended options

- **Approval surface layering from the Claude Code port (illustrative, not
  our OpenCode design):** (1) command files marked
  `disable-model-invocation: true` so model/scheduled/loop text cannot expand
  them; (2) hook checks environment variables proving an attended interactive
  session (a headless child sets different values and can override them, so an
  attended check refuses unknown values); (3) a recommended project deny rule
  against direct CLI invocations, documented as lexical and bypassable. The
  accepted limitation: a builder driving a pty-attached interactive session can
  type the command. Every approval records hook event, session, permission
  mode, and env evidence. `UserPromptSubmit` is not an approval surface because
  it also fires for scheduled/loop/cross-session text.
- **Unattended mechanics from that port (continuation goal adopted; these
  specific mechanics are proposed, not implemented):**
  transitions are the primary checkpoint since one turn can cross stages;
  builder wakes use synchronous block-while-incomplete or async-rewake with
  bounded continuations; denials never ask the user (`deny` with actionable
  reason, no `ask` prompt); escalation stops cleanly (`continue: false` with
  stop reason) and notifies through notification hook; context reassertion
  only on state change, not every model call.
- **nono/sandbox upgrade ideas from that port:** signed trust files make
  policy/definitions/settings/locked tests immutable for the session (macOS
  Seatbelt denies writes; Linux verify on open; startup-only verification
  means mid-session locks take effect next session); a session policy with
  state read-only plus a command policy granting only a dedicated engine
  executable write access could harden state against same-user scripts (needs
  dedicated executable and CLI ops deriving content from collected evidence);
  reviewer could get a read-only OS sandbox behind the tool fence; rollback
  snapshots undo bad unattended runs; audit-integrity gives independent
  Merkle-rooted logs. All optional; project works without a sandbox. Note:
  nono's own unsandboxed parent is called supervisor; keep "workflow
  supervisor" distinct, and a host diagnostic hook may trigger on permission
  denial text printed through Bash.
- **Accepted limitations checklist** for a port: subprocess
  state writes can forge grants; pty approval; lexical Bash fences; same-user
  configuration/plugin writes; untyped prompts in evidence; shell-write blind
  slice; state root plain evidence files reachable by same-user tools; memory
  coordination lost on reload; review stuck on a user-held permission prompt
  looks like silence without instrumentation. Adopted project limitations and
  their required four-part statements live in the
  [requirements](../10-requirements.md); this list is a porting checklist, not
  a substitute for those statements.

## 9. Open questions and ideas worth tracking

- **Per-project reviewer-profile override:** a project-local override file is
  reachable by the builder and needs protections; the user-settings file
  outside worktree has no override. Decide only if a project needs its own
  model/limits/profile.
- **Nested report schema and real `--max-turns`:** measure whether a findings
  list schema validates like the flat spike, and tune turn/budget defaults
  from a live run.
- **Permission prompt notification types:** confirm host event types so a
  checkpoint can name "waiting on user" rather than appearing stuck; timed
  resume option for a wait if adopted.
- **`bashEditDiff` beta:** watch for leaving beta before deciding whether it
  feeds write events, advisory evidence, or neither; today unsuitable for
  enforcement.
- **`written_before` first-contact proof candidates:** record each file's blob
  hash at write events and require first observed write to start from base
  content, or fail closed when content changed before its first event. Until
  then the rule proves only observed order, never first contact.
- **Mid-rollout suspend/journal mode:** block stops and journal would-be
  denials between advisory and enforce; consider for permissive rollout.
- **Question equivalence:** embedding probe on local model scored
  "is red not done?" 0.97 vs "is red done?" (above reworded
  "is RED done yet" 0.93) — cutoffs catch negations too, so embeddings cannot
  decide duplicate. Normalization only is specified; optional chat-model hint
  is allowed but advisory and optional. Cheap improvement: list earlier
  questions asked on same tree in reviewer envelope so reviewer can say the
  report repeats one.
- **Record interoperability gaps seen in that port:** strict reader rejects
  unknown extension fields in instance records and unknown kinds/fields in
  ledger; absolute definition path in instance/ledger pins is machine-specific.
  Fixing either changes tested records; treat as its own pass if adopted.
- **Health norm:** real-launcher end-to-end tests with real hook payloads and
  one live reviewer run in green, because stand-ins prove only local code.

## 10. Deliberate divergences to remember when reading external docs

The adopted format document records the authoritative divergence list in its
opening section; the porting notes here are reminders, not the contract.

- Our policy is `.opencode/workflow.jsonc`, state `.opencode/workflow-state/`,
  definitions `.opencode/workflows/`; external docs use `.workflow/...` and
  `.claude/...`.
- We allow a visible contract-only fallback below `enforce` for absent or
  unresolvable workflow names; that port keeps a hard configuration error in
  every mode.
- We advance clean transitions automatically on recorded results in every
  mode when no approval rule is declared; that port holds transitions for user
  approval outside `enforce`.
- Current behavior: deterministic failure below `enforce` parks for an
  informed user grant with the failing rule IDs; `enforce` denies. Locks are
  never overridable, and R-GAT-7 calls reviewer-failure the only override. The
  review interaction draft proposes removing the below-enforce parking grant;
  until accepted, this note describes current behavior, not a settled target.
- Our `workflow` policy field names the workflow definition directly; the old
  `playbook` field is rejected, not aliased.
- Our authority guards (`server-mode.ts`, `cli-guard.ts`) are implemented
  operational guards, not a caller-authentication boundary; same-user-writable
  inputs remain the limit.
