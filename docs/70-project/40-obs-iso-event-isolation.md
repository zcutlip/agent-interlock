# OBS-ISO event and hook exception isolation — increment contract

Status: implemented and gated 2026-12-30 (reviewer round 1
SUPPORTS_TRANSITION; see [RED gate](../80-records/obs-iso-red-gate.md) and
[implementation gate](../80-records/obs-iso-implementation-gate.md)). This
contract governs the third item in
[the alignment plan](20-requirements-alignment-plan.md).

Governing requirement: **R-OBS-8** of
[`docs/10-requirements.md`](../10-requirements.md). Related: **R-GAT-9**
(enforcing checks that fail to run deny), **R-OBS-2** (no automatic state for
off/absent policy), and the cooperative-agent limitation in **R-GAT-8**.

Baseline: the plugin event subscription loop in
`src/plugins/workflow-supervisor/index.ts` has one outer promise catch; a
throwing event body ends the subscription loop and later events are lost. The
`context` and `prompt` session hooks have no outer catch; fire-and-forget tasks
started from the event path use silent `.catch(() => {})` handlers or no catch
at all. The C6 permission hook already fails closed and records
`permission_check_failed`; that behavior stays.

## Outcome

A bad event, hook callback, or background task cannot silence later events or
block the builder. Each event dispatch, hook entry point, and fire-and-forget
task catches failures at its outer edge, records a named incident, and lets the
host continue. A failure never converts an enforcing deny into an allow. A
failing incident write is best-effort and never escapes the entry point.

## Entry points and required behavior

### 1. Event stream loop

Every event yielded by `ctx.event.subscribe` is dispatched inside its own
isolation boundary:

- A synchronous throw (for example a throwing event property getter) or an
  awaited rejection while handling one event is caught, and the subscription
  loop continues to the next event.
- The failure records a best-effort incident with kind `event_handler_failed`,
  the event session ID when readable (empty string otherwise), and a detail
  containing the event type when readable and the error message.
- The outer `event_stream_failed` degraded behavior remains for a failure of
  the stream itself (the existing locked authority test stays unchanged).
- The event body's existing ordering and handlers (settle/child tracking,
  rearm, observer recordEvent, write capture) remain otherwise unchanged.

### 2. Fire-and-forget tasks

Tasks started by the event path without waiting for their result must not
leave an unhandled rejection or silently swallow a failure:

- Each fire-and-forget task catches synchronous throws and async rejections;
  a failure records a best-effort incident with kind `background_task_failed`,
  the task's session ID when known, and a detail naming the task and error
  message. Task labels are stable names (for example `observer.recordEvent`,
  `trackChild`, `runExecutionCheckpoint`, `releaseHeldWakes`, `rearmDeliveries`,
  `rearmDefers`, `emitBadge`, `armDeferTimer`).
- Tasks that already record a specific named incident for their failure
  (for example `write_capture_failed`, `review_failed`, or a best-effort
  `findings_*` record) keep that named incident; their catch handlers still
  never throw.
- This applies to event-path tasks including child tracking from
  `session.execution.started`, delivery/defer re-arm, held-wake release,
  automatic checkpoint runs, observer event recording, defer cleanups, and
  timer/interval callbacks. Timer callbacks catch their task failures rather
  than letting a rejection escape.
- Best-effort incident/event writes themselves remain best-effort and do not
  generate secondary incidents on write failure.

### 3. Hook entry points

- The `context` and `prompt` session hook callbacks wrap their entire body:
  any throw or rejection is caught, records a best-effort incident with kind
  `hook_failed`, the hook's session ID, and a detail naming the hook
  (`context` or `prompt`) and the error message, and returns normally without
  blocking the builder.
- The permission hook keeps its C6/R-GAT-9 behavior: failures deny the event
  with `Interlock: protected-path check failed; action denied` and record
  `permission_check_failed`; isolation must never turn that into an allow.
- Hook failures record the incident in the session directory when the session
  ID is readable and its session lookup succeeds, otherwise
  `ctx.location.directory`; incident write failure is best-effort and never
  escapes the hook.

## Out of scope

- RPC handlers, tool execute callbacks, command execute callbacks, and the
  doctor command are not event/hook entry points for this increment; their
  existing error handling stays as-is.
- No change to event shapes, notification semantics, review behavior, lock or
  scope checks, state formats, or the `event_stream_failed` degraded path.
- No change to C6's permission decision or the locked `c6.test.ts` /
  `authority.test.ts` suites except a recorded amendment if required.

## Acceptance and RED test list

The new RED suite lives beside the plugin as `obs-iso.test.ts` and drives the
production setup through a fake host following the existing authority/C6
pattern. It must pin at least:

1. **Sync event throw:** an event whose property getter throws produces
   `event_handler_failed` with the session ID, event type and error detail; a
   later valid event is still processed.
2. **Awaited event handler throw:** an event whose observer recording rejects
   produces `event_handler_failed`; a later valid event is still processed.
3. **Fire-and-forget observer failure:** an `session.execution.succeeded`
   observer record failure produces `background_task_failed` naming the task
   and error; the loop remains alive and a later valid event is processed.
4. **Fire-and-forget child-tracking failure:** a failing `session.execution.started`
   child lookup produces `background_task_failed` and the event continues to
   be processed normally.
5. **Context hook failure:** a throwing `context` hook callback resolves,
   records `hook_failed` naming `context` and the error, and does not throw.
6. **Prompt hook failure:** a throwing `prompt` hook callback resolves,
   records `hook_failed` naming `prompt` and the error, and does not throw.
7. **Hook incident placement:** a context-hook failure with a readable session
   ID writes `hook_failed` in the session's directory when it differs from
   `ctx.location.directory`.
8. **Best-effort incident failure:** with `incidents.jsonl` obstructed, a
   failing event still records best-effort (no escape) and a later valid event
   is processed.
9. **Permission guard:** the C6 permission hook failure still denies with the
   failure message and `permission_check_failed` (preservation; existing C6
   tests remain green).
10. **Headers:** the suite records the baseline test count, RED failure count,
    and the exact files/lines it pins; it must not claim live-host verification
    in unit tests.

Live-host acceptance is not required for this failure-path incident change;
the implementation gate inspects the code seams and runs the full suite. Any
live probe done is recorded under `.opencode/workflow-review/` and named if not
run.
