# VIS-SLICE panel and session visibility — RED gate

Contract: [VIS-SLICE panel and session visibility contract](../70-project/60-vis-slice-panel-state.md).
Suite: `src/plugins/workflow-supervisor/vis-slice.test.ts` (8 tests; locked after
round 2 at sha256
`53a2131a8357c7e77edb86d6b25b88adf91667313da5ae715527c09d9bc355ef`).
Reviewer: registered `workflow-reviewer` (read-only). Rounds:
CONCERNS → SUPPORTS_TRANSITION.

## Round 1

Mode: checkpoint — RED suite gate

Verdict: CONCERNS

Summary: Do not lock this suite. The supplied output supports the stated 0 pass / 6 fail focused result, the 490 pass / 6 fail full-run result, and the six-failure decomposition with no accidental greens. Five tests appear satisfiable with valid fixtures, but one panel test conflicts with the contract and the acceptance reverse walk is incomplete.

Findings:

- Severity: blocking
  Requirement: Acceptance item 4; every failing test must be satisfiable by a correct implementation.
  Evidence: `docs/70-project/60-vis-slice-panel-state.md:30-32`; `src/plugins/workflow-supervisor/vis-slice.test.ts:101-106`; `src/plugins/workflow-supervisor/supervision.ts:262-271`; `src/plugins/workflow-supervisor/index.ts:488-505`.
  Deviation: The null-state test’s exact matcher permits only `"- **Stage:** none (contract-only)"`. It therefore rejects an explicit honest null-gate line, despite the contract requiring null stage **and gate** to render honestly. It also infers `contract-only` from `stage: null`, while the implementation defines null stage as no active instance; a configured workflow with no started instance can produce the same badge state. A contract-correct renderer cannot satisfy this assertion without inventing that classification and omitting the gate fact.
  Minimum correction: Change the RED expectation to use a neutral null-stage rendering and include an explicit null-gate rendering, while retaining the quiet reviewer/wait assertions. Rerun both suites and refresh the suite hash and RED evidence before lock.

- Severity: major
  Requirement: Completeness reverse walk of acceptance items 1–5.
  Evidence: `src/plugins/workflow-supervisor/vis-slice.test.ts:33-81,83-107`; `src/plugins/workflow-supervisor/index.ts:140-175`; `src/plugins/workflow-supervisor/tui.tsx:241-306`; `src/plugins/workflow-supervisor/supervision.test.ts:95-116`.
  Deviation:
  - **Acceptance item 3 has no test.** Nothing invokes the production `supervisionState` handler or asserts that it uses `sessionCheckpointView` and scopes both returned fields.
  - **Acceptance item 5 is only indirectly and partially addressed.** The pure-helper tests do not assert use of the selected session’s badge or placement of those facts before the report.
  - Item 2’s “newest completed” clause is not fully pinned: the fixture at `vis-slice.test.ts:48-50` contains only one completed checkpoint for the selected session, so returning an older completed report would pass.
  - Item 1’s direct filtered calls each return one checkpoint (`vis-slice.test.ts:41,79`), so filtered oldest-first order is not directly pinned. Existing unfiltered behavior is covered by `supervision.test.ts:95-116`.

  Minimum correction: Add failing tests for the production handler and panel wiring, use two selected-session completed checkpoints to pin newest-completed selection, and pin filtered ordering with multiple matching checkpoints. Rerun the focused and full suites after those test-only corrections.

- Severity: minor
  Requirement: Evidence claims must be supported by the supplied files.
  Evidence: `.opencode/workflow-review/vis-slice-red-evidence.md:12`; `.opencode/workflow-review/vis-slice-red.txt:162-165`.
  Deviation: The claimed **pre-increment** baseline of 490 passing tests across 27 files is not established by the supplied output. The raw output proves that 490 other tests pass in the current full run; it does not prove the historical baseline run.
  Minimum correction: Reword the claim to describe the current run, or supply the actual pre-increment baseline output.

Not assessed or missing evidence:
- The suite SHA-256 at `.opencode/workflow-review/vis-slice-red-evidence.md:5` could not be recomputed.
- The claims that no implementation or locked files changed, that `git diff --check` was clean, and the recorded git status at `vis-slice-red-evidence.md:31-35` could not be verified without git inspection. Static inspection shows the target seams are still absent, but that does not prove the tree-wide change claims.
- RPC schema preservation likewise lacks baseline/diff evidence.
- Acceptance item 6’s live RPC/TUI verification remains correctly deferred to the implementation gate.

## Round 2

Mode: checkpoint

Verdict: SUPPORTS_TRANSITION

Summary: The evidence supports locking the corrected eight-test RED suite. The round-1 corrections are substantively present: null stage/gate rendering is explicit (`vis-slice.test.ts:214-220`); production handler and panel wiring are covered (`:170-193`); newest-completed selection, filtered ordering, and post-filter limiting are properly distinguished (`:118-166`). Acceptance items 1–5 have satisfiable coverage, the existing unfiltered guard remains at `supervision.test.ts:95-116`, and item 6’s green-suite/live RPC/TUI proof correctly remains implementation-gate work.

The supplied captures agree with the claimed decomposition: **0 pass / 8 fail** focused and **490 pass / 8 fail**, **498 tests across 28 files**, **1,836 expects** full. The eight failures comprise two missing-seam `TypeError`s, two missing `panel.ts` imports, and four assertions against existing behavior/source; no VIS-SLICE test accidentally passes. Static inspection also confirms that the new seam, panel helper, handler filtering, and panel wiring remain unimplemented.

Findings:

No findings.

Not assessed or missing evidence:
- I could not rerun either suite; the verdict uses the supplied focused and full captures.
- I could not recompute suite SHA-256 `53a2131a8357c7e77edb86d6b25b88adf91667313da5ae715527c09d9bc355ef`; it remains a reported provenance value.
- I could not inspect git status/history, verify `git diff --check`, or independently prove that no locked file changed. Those claims are limited to the supplied evidence and static inspection of the current production files.
- Live RPC/session-filter and real-TUI verification were not performed and are not required for this RED lock; they remain required by `60-vis-slice-panel-state.md:47-54` after implementation.
