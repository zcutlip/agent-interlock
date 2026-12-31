# OBS-ISO event and hook exception isolation — implementation gate

Contract: [OBS-ISO event and hook exception isolation contract](../70-project/40-obs-iso-event-isolation.md).
RED gate: [OBS-ISO RED gate](obs-iso-red-gate.md).
Reviewer: registered `workflow-reviewer` (read-only). One round:
SUPPORTS_TRANSITION.

## Round 1

Mode: checkpoint

Verdict: SUPPORTS_TRANSITION

Summary: The implementation satisfies OBS-ISO contract items 1–3 against the
locked suite: every event-body failure (sync or awaited) is caught per event,
both hooks wrap their full bodies and resolve, every listed fire-and-forget
task class is wrapped, `IncidentLog.record` swallows write failures internally
so incident failure cannot escape, and the permission hook and
`event_stream_failed` path are untouched. Static tracing of all 9 locked tests
shows their asserted incidents and continuity observables come from the real
production seams, and GREEN counts reconcile exactly (1802 → 1813 expects = 12
RED vs 23 green expects in the suite; 486 = 477 + 9; 478 = 477 + 1 guard). One
minor evidence-completeness gap remains, noted below.

Findings:

- Severity: minor — Requirement: contract live-probe evidence clause — "Any
  live probe done is recorded under `.opencode/workflow-review/` and named if
  not run." Evidence: `obs-iso-implementation-evidence.md` and
  `obs-iso-red-evidence.md` list provenance and read-only limits but never state
  whether a live-host probe was run; glob shows no live-probe artifact.
  Deviation: gate evidence silent either way; live-host acceptance is explicitly
  not required, so this does not affect the gate decision. Minimum correction:
  add one line to `obs-iso-implementation-evidence.md` (e.g. "Live probe: not
  run (not required for this failure-path increment)") before commit round.

Supporting verification (no other findings):

- Event loop (`index.ts:1514-1705`): per-event try/catch wraps the whole body
  (`:1519-1693`), records `event_handler_failed` with data.sessionID (empty when
  unreadable), event type (`unknown` fallback) and error message (`:600-621`),
  awaits a best-effort incident write that cannot reject (`incidents.ts:24-31`),
  and continues the `for await`; outer `.catch` for `event_stream_failed` is
  unchanged (`:1695-1705`), matching locked authority stream-throw test
  (`authority.test.ts:215-223,684-694`). Ordering of settle/rearm/observer/
  write-capture unchanged.
- Hooks (`:878-928`): context and prompt wrap their entire bodies; success paths
  execute synchronously before any await; catch reads sessionID defensively,
  resolves directory via `resolveHookDirectory` (`:574-582`) — session directory
  when lookup succeeds, else `ctx.location.directory` — records `hook_failed`
  naming `context`/`prompt`, resolves to `undefined`.
- Fire-and-forget inventory (`:583-599`): `runBackgroundTask` catches sync throws
  and async rejections and records `background_task_failed` with task label,
  session ID, and error. Wrapped call sites: `rearmDeliveries`/`rearmDefers`
  (`:1525-1526`), `trackChild` (`:1536`), `observer.recordEvent` success path
  (`:1606`), `runExecutionCheckpoint` (`:1398,1593,1618`), `clearDefer`
  (`:1389,1590`), `persistDefer` (`:1369`), `emitBadge` (`:624`),
  `releaseHeldWakes` interval (`:1481`) and synthetic catch (`:1468-1475`); the
  `armDeferTimer` setTimeout body is try/caught (`:1372-1409`). Awaited
  event-path calls (`observer.recordEvent` else-branch `:1623`,
  `releaseHeldWakes` `:1602`, `decideWriteLogging` `:1666`) fall under per-event
  catch. Existing named incidents (`write_capture_failed` `:1656-1685`,
  `review_failed` `:1180`, `findings_*`) preserved; permission hook
  (`:938-1095`) and its `denyFailure`/`PROTECTED_FAILURE_MESSAGE`
  (`protected-paths.ts:22`) untouched by diff.
- Locked suites: `obs-iso.test.ts` still contains 23 `expect(` and header's
  pinned line ranges (`:9-11`) refer to pre-implementation line numbers,
  corroborating it was locked before index.ts changed; `c6.test.ts:14` pins
  permission hook at `849-918` while current hook is `:938-1095`, corroborating
  it was not edited. Supplied hashes match assignment; diff touches `index.ts`
  only.
- Satisfiability: each test's expected incident lands in asserted path (tests
  1–2 → `event_handler_failed` details; 3 → `observer.recordEvent: observer
  failure exploded`; 4 → `trackChild: child lookup exploded` plus second session
  lookup from continued awaited observer path; 5–7 → `hook_failed` in server vs
  session directory; 8 → obstructed `incidents.jsonl` cannot reject; 9 → deny +
  `permission_check_failed`).

Not assessed or missing evidence:

- Read-only reviewer: could not rerun `bun test`, recompute sha256, or read git
  state/chronology; hashes, test counts, `git status`, and `git diff --check`
  exit 0 are supplied evidence (internally consistent, not independently
  reproduced).
- Raw `bun test` output is not stored; GREEN counts are a transcription whose
  arithmetic reconciles with suite's expect count (1802 − 12 + 23 = 1813).
- Chronology (suite hash unchanged between RED lock and GREEN) rests on matching
  supplied hashes, not git history.
- No live-host probe exists or is named (see minor finding).
- Hook-failure session-lookup-failure fallback (readable sessionID, lookup
  throws) and sync-throw branch of background tasks are inspection-verified
  only; not directly pinned by acceptance list.

## Implementation record

- Implementation file: `src/plugins/workflow-supervisor/index.ts` (sha256
  `b2f1e9e8dd012e57862882e3e5fde20c8e395ebbe84b9f0bcc84f58fb37bcb45`).
- Locked suite `src/plugins/workflow-supervisor/obs-iso.test.ts` unchanged:
  sha256 `8cd85ddb51a030b8a2c66ef862f785fc578432cb3c58ed829c69132c98b229e5`.
- GREEN: 486 pass, 0 fail, 1813 expect() calls, 26 files, 17.04s (test subagent
  `ses_d35cfc078ffetmTLfbAKYagRsJ`).
- Live probe: not run (not required for this failure-path increment); minor
  finding resolved in evidence file only after gate, no code or suite change.
- Gate rounds: one round (SUPPORTS_TRANSITION); accepted with the listed
  post-gate evidence line.
