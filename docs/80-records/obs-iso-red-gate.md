# OBS-ISO event and hook exception isolation — RED gate

Contract: [OBS-ISO event and hook exception isolation contract](../70-project/40-obs-iso-event-isolation.md).
Suite: `src/plugins/workflow-supervisor/obs-iso.test.ts` (9 tests; locked after
round 3 at sha256
`8cd85ddb51a030b8a2c66ef862f785fc578432cb3c58ed829c69132c98b229e5`).
Reviewer: registered `workflow-reviewer` (read-only). Three rounds:
CONCERNS → CONCERNS → SUPPORTS_TRANSITION.

## Round 1

Mode: checkpoint

Verdict: CONCERNS

Summary: Stated plainly, nothing blocking was found: all seven tests in
`src/plugins/workflow-supervisor/obs-iso.test.ts` are statically satisfiable
against the pinned seams, the six failures match the baseline code's actual
behaviour (`index.ts:1406-1589`, `:817-845`), the one pass is the declared C6
guard, the counts reconcile with the recorded 477-test baseline, and no locked
suite needs amendment. The CONCERNS verdict rests only on two minor
pin-strength/coverage gaps that are cheapest to close before the suite is
hash-pinned.

Findings:

- Severity: minor — Contract acceptance item 3: fire-and-forget failure detail
  naming the task is not falsifiably pinned; fixture error texts contain task
  labels (`recordEvent exploded`, `child lookup exploded`), and test 4 asserts
  no task label. Minimum correction: change fixture errors so they do not
  contain the task label, keep task-label assertions, add a task label in test
  4; refresh suite hash/evidence.
- Severity: minor — Contract required-behavior clauses for incident directory
  placement, best-effort incident failure, and event-type-in-detail for awaited
  path are unpinned. Minimum correction: add one hook-failure fixture with a
  readable session ID whose incident lands in the session directory (distinct
  from ctx.location.directory), and one obstructed-incident-log case on a hook
  or event failure asserting the entry point still resolves/continues; or
  narrow contract clauses.

Locked-suite determination: no amendment required for `c6.test.ts` or
`authority.test.ts`.

Not assessed or missing evidence: read-only limits (no rerun/hash/git/raw
output); counts and tree claims rest on supplied evidence; satisfiability
judged statically; Bun `.resolves` semantics on synchronous return unverified;
remaining fire-and-forget task classes delegated to implementation-gate
inspection; live probe not run and not required.

## Round 2

Mode: checkpoint

Verdict: CONCERNS

Summary: Round-1's two minors are resolved in the artifacts (task-label pins no
longer overlap their error text; tests 7 and 8 and test 2's type pin exist; the
contract has 10 acceptance items), all 10 acceptance items map to tests, the
fresh-RED counts reconcile arithmetically with the recorded baseline
(477+9=486, 477+1=478, 1790+12=1802, 25+1=26 files), every test is statically
satisfiable against the production seams, and the locked-suite determination
(no amendment) is confirmed. Two minor defects remain before the suite is
hash-pinned: prompt-hook naming is not actually pinned by test 6 (the fixture
error text contains the hook name); and the new active contract is not listed
in its folder README. Nothing blocking or major was found.

Findings:

- Severity: minor — Completeness acceptance item 6 and requirement 3: prompt
  hook fixture error `"prompt hook exploded"` contains `prompt`, and test 5's
  `"context hook exploded"` overlaps `context`. Minimum correction: use fixture
  error text in tests 5 and 6 that does not contain the hook name (e.g.
  `"hook body exploded"`), keeping detail assertions naming the hook; refresh
  sha256/evidence and rerun RED.
- Severity: minor — Process/documentation convention: `docs/70-project/README.md`
  lists only C6 contract and `docs/README.md` Project row mentions only C6.
  Minimum correction: add OBS-ISO row to `docs/70-project/README.md`, update
  its intro sentence and `docs/README.md` row.

Round-1 verification: both minors resolved; locked-suite determination
confirmed; no other findings.

Not assessed or missing evidence: read-only limits (cannot recompute hashes/run
git/tests); raw per-failure output not stored; satisfiability static from
production seams; test 4 `>= 2` lookup assertion is continuity guard; contract
notes on incident directory for event/background failures and unreadable
session-ID value are non-blocking; no OBS-ISO gate record yet (expected at
lock).

## Round 3

Mode: checkpoint

Verdict: SUPPORTS_TRANSITION

Summary: The revised OBS-ISO RED suite pins all ten contract acceptance items
against the real production seams, the eight intended failures are consistent
with the current fixtures and baseline counts, and both round-2 minor findings
are substantively resolved. No locked-suite amendment is required:
`authority.test.ts`'s stream-failure test throws synchronously from `subscribe`
(`authority.test.ts:216-217`), not from a per-event body, and `c6.test.ts`
exercises only the permission hook, so per-event/hook isolation preserves both.

Findings:

- Severity: minor — Claim integrity: evidence file still quotes `context hook
  exploded`/`prompt hook exploded` for tests 5/6 and labels file revision 2
  while containing round-2 resolutions. Minimum correction: re-quote current
  fixture error text for tests 5/6 and relabel heading when round-3 run is
  recorded.
- Severity: minor — Claim integrity: docs/README Project row still says C6
  contract only; Project bullet names both. Minimum correction: add OBS-ISO to
  row or phrase evidence claim as Project bullet.

Round-2 findings status: minor 1 resolved (tests 5/6 throw `hook body
exploded` with no hook name; detail assertions require context/prompt; test 7
pins context separately); minor 2 resolved substantively (`docs/70-project/
README.md` and `docs/README.md` bullet mention C6 and OBS-ISO), with wording
imprecision recorded.

Satisfiability spot-checks: tests 1–4 and 7 and 9 traced against production
seams (`index.ts:1412-1414,1428,1495-1496,1510,240,818-829,569-570`,
`protected-paths.ts:22`, `index.ts:876-883,1008-1011`); all satisfiable.

Not assessed or missing evidence: sha256 values and git status/chronology not
independently verified (read-only); raw `bun test` output not stored; raw
attribution of the single `1 error` (test 3 unhandled rejection) not confirmed
against raw log; 12 expect count consistent.

## Lock record

- Suite `src/plugins/workflow-supervisor/obs-iso.test.ts` — 9 tests; locked
  2026-12-30, sha256
  `8cd85ddb51a030b8a2c66ef862f785fc578432cb3c58ed829c69132c98b229e5`.
- RED: 9 tests, 1 pass, 8 fail, 1 error, 12 expects; full suite 486 tests, 478
  pass, 8 fail, 1 error, 1802 expects across 26 files. 1 pass is the declared
  C6 permission fail-closed regression guard; 8 fails are the intended
  OBS-ISO missing-isolation failures.
- Gate rounds: three rounds (CONCERNS → CONCERNS → SUPPORTS_TRANSITION);
  round 3 is the lock verdict.
- No locked-suite amendment required (`authority.test.ts` and `c6.test.ts`
  unchanged).
- Post-gate minor claim-integrity notes fixed in evidence/docs only; suite
  unchanged.
