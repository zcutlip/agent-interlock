# VIS-SLICE panel and session visibility contract

Status: complete increment contract (RED and implementation gates both
SUPPORTS_TRANSITION; [gate records](../80-records/vis-slice-implementation-gate.md)),
accepted under revision 4 of the
[review interaction model](50-review-interaction-model.md). This was the small
read-only visibility slice permitted before `PERSIST`; it is not the full
`STATE-VIS` increment.

## Outcome

The `/interlock` panel shows the selected session's reports, not the newest
report in the worktree, and displays the existing stage, gate, reviewer, and
wait facts already available from the badge. The user can tell the current
stage/gate state without interpreting unrelated checkpoint activity.

No review scheduling, finding retention, `nextAction`, transition, delivery,
wake, permission, or authority behavior changes in this increment.

## Acceptance

1. `listCheckpoints` accepts an optional observed-session filter. With a filter,
   it returns only checkpoints whose `observedSessionID` matches, preserving
   oldest-first order and applying the limit **after** filtering. Existing
   unfiltered calls keep their current behavior.
2. A `sessionCheckpointView` seam returns the filtered checkpoint list and the
   newest **completed** report for that session. A failed newer checkpoint does
   not hide the last completed report. If the selected session has no completed
   report, `latestReport` is null even when another session has one.
3. The production `supervisionState` handler uses that seam, so both
   `checkpoints` and `latestReport` are scoped to the requested session.
4. A pure panel-status helper renders existing badge facts: stage, gate outcome
   and request ID, reviewer-running state, and blocked/wait reasons. Null stage
   and gate render honestly; empty wait/review states add no noise.
5. The panel uses the selected session's badge for those facts and places them
   before the report. RPC schemas and the existing badge fields are unchanged.
6. Full suite stays green. Live verification confirms the RPC session filter
   and the rendered panel in a real TUI, including a worktree with reports from
   more than one session and an active instance/gate.

## Explicit non-goals

- No `nextAction`, review classes, finding lifecycle, stale-review model, or
  durable-state redesign.
- No suppression of no-op reviews or change to quiescence/subagent handling.
- No change to gate authority, informed parking, or review verdicts.
- No new badge/RPC fields and no off/manual behavior changes.

## Live verification

After implementation, invoke `supervisionState` for two sessions in one
worktree and confirm that each response contains only its own checkpoints and
report. Open `/interlock` in a disposable TUI and capture the panel showing the
selected session's stage/gate/wait lines and report. Record the RPC outputs and
screen capture as implementation-gate evidence; source inspection alone is not
live proof.
