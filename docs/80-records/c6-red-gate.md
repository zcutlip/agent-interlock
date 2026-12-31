# C6 policy and state write denial — RED gate

Contract: [C6 policy and state write denial contract](../70-project/30-c6-policy-state-denial.md).
Suite: `src/plugins/workflow-supervisor/c6.test.ts` (24 tests; locked after
round 4 at sha256
`78a13694e7836037f201ed76de02acf53b8b0b37fb22aa30d65ce427e1f91ece`).
Reviewer: registered `workflow-reviewer` (read-only). Four rounds:
CONCERNS → CONCERNS → CONCERNS → SUPPORTS_TRANSITION.

## Round 1

Mode: checkpoint

Verdict: CONCERNS

Summary: The RED suite runs, fails for the right reason, and is statically
satisfiable against the production shapes — no test appears impossible to pass.
But three acceptance areas are not pinned as the contract requires, and the
contract contradicts itself (and its own RED test) on two failure-path
decisions, so the suite should not be locked until the contract is corrected
and the missing tests added. The only locked-suite amendment the suite requires
is the one the contract records: `authority.test.ts:459-471` (catch-all test);
all other 28 assertions in that file are compatible with the new rules.

Findings:

- Severity: major — Contract "Protected paths" (:42-43) vs "Failure paths and
  ordering" rule 2 (:89-93) and acceptance item 6 (:141-145). Repository
  resolution failure has two incompatible outcomes; no test exercises
  repository-resolution or path-resolution failure. Minimum correction: decide
  one outcome in the contract (agree :42-43 and rule 2; state whether a
  non-protected edit in a non-git project is denied or allowed), then add RED
  tests for a non-git session directory and a path-resolution failure (e.g.
  symlink loop) asserting the chosen message and incident.
- Severity: major — Contract failure-path rule 5 (:97-99) vs "Actions and
  layers" (:70-77) and acceptance item 7 (:146-149). Shell redirect to protected
  path with no policy is denied by the test but rule 5 says untouched; shell
  failure paths unspecified against locked assertions. Minimum correction:
  reword rule 5 so "untouched" applies to shell actions whose literal targets
  are not protected; state explicitly that shell session-lookup/policy/definition
  failures keep existing silent behavior.
- Severity: major — Acceptance items 1, 3, 5, 7. Helper covers definition edit
  only and state write only; configuration-failure tests cover only two
  categories each and only steer mode; incident detail asserted only for
  policy; shell incident missing; allowed non-protected edit only absent-policy
  test. Minimum correction: extend assertProtectedSetDenied to include
  write+definition and edit+state; assert incident detail for all three
  categories; run at least one config-failure case across all three categories
  in each mode; assert incident for shell denial; assert allowed non-protected
  edit under enabled:false and mode:off.
- Severity: minor — Acceptance item 9: suite header/evidence lacks exact pinned
  production/locked-suite lines. Minimum correction: add pinned file:line list.
- Severity: minor — Evidence/claim integrity: evidence says "Raw output is
  summarized by computed counts and failure blocks below" but no failure blocks
  follow. Minimum correction: paste verbatim failing-assertion blocks or reword.
- Severity: minor — Document layout: contract in docs/70-project/ contradicts
  "Nothing here specifies runtime behavior"; move to docs/80-records/ with
  gate/amendment record, or correct the 70-project disclaimer if intended home.

Not assessed or missing evidence: cannot verify sha256 or rerun tests/read git
state; counts supplied; catch-all amendment not yet applied; all 21 tests
appear reachable; `classify.ts:76-95`, `writes.ts:144-184`, symlink/multi-resource/
incident-failure cases constructible.

## Round 2

Mode: checkpoint

Verdict: CONCERNS

Summary: Round-1's three majors and three minors are resolved against the
files (repository-resolution fallback wording and tests now agree; shell/no-policy
behavior stated and pinned; acceptance coverage extended; pinned seams named;
docs disclaimers fixed), the locked-suite amendment is exactly the catch-all
test at authority.test.ts:459-471, and the RED failure decomposition matches
the suite statically and reconciles with the 453/1,532-test baseline. Two
residual fidelity/completeness gaps block a clean lock: a contract protected-root
clause (main repository root in linked worktrees) has no acceptance item or
test, and new assertions pin non-protected edits as allowed under
policy/definition resolution failure even in enforce, a fail-open behavior the
contract does not agree and that sits against R-GAT-9.

Findings:

- Severity: major — Contract Protected paths (:40-42) main repository root in
  linked worktrees has no acceptance item or test. Minimum correction: add an
  acceptance item and test using a linked git worktree, or narrow contract to
  session worktree root and defer the linked-worktree case.
- Severity: major — Contract rules 1 and 5 / R-GAT-9; tests pin allowed
  non-protected edits under malformed policy/unresolvable workflow/broken
  definition including enforce, unstated decision. Minimum correction: state
  the decision in rule 5 and reflect in acceptance item 5 (with R-GAT-9 residual
  and owning increment), or change tests to require denial in enforce mode.
- Severity: minor — Acceptance item 6 failure-path tests all use action edit.
  Minimum correction: add one write failure-path assertion or narrow item 6.
- Severity: minor — Gate evidence resolution note cites rule 2 as :89-93; rule
  2 is :93-100. Minimum correction: correct citation in gate record.

Not assessed or missing evidence: read-only limits; counts rest on evidence;
static cross-check consistent; round-1 resolutions verified; locked-suite
amendment scope confirmed; satisfiability spot-checks; no gate record under
docs/80-records yet (expected at lock record); live-host post-implementation.

## Round 3

Mode: checkpoint

Verdict: CONCERNS

Summary: Round-2 findings are resolved in revision 3 — linked-worktree coverage
(c6.test.ts:303-315), the rule-5 residual stated at contract :104-115 and
pinned by :337-365, a write failure-path assertion at :420, and the corrected
rule-2 citation (evidence :90). All ten acceptance items have tests, all 24
tests are satisfiable, mechanics and counts cross-check (453+24=477,
1532+51=1583, each of the 20 failures lands on the first `toBe("deny")`
assertion with the evidence's line numbers matching the file), and the
locked-suite amendment remains exactly the `authority.test.ts` catch-all test
(:459-471, still holding the old fail-open expectation; only that one locked
assertion conflicts with the new contract). Only minor gaps remain, but two of
them are literal acceptance/contract coverage shortfalls that are cheapest to
close before the suite is hash-pinned.

Findings:

- Severity: minor — Acceptance item 7 / rule 2: path-resolution, hook-exception,
  and action-getter tests are edit-only, and failed-incident-write variant not
  pinned for failure-path denial. Minimum correction: add write assertions to
  symlink-loop and hook-exception tests and a failed-incident-write variant on a
  failure-path denial; rerun RED and refresh hash/evidence.
- Severity: minor — Contract Protected paths (:60-63) "No instance, observer,
  or automatic-review state is created by the denial itself" has no test or
  acceptance item. Minimum correction: after a protected denial on an
  absent-policy fixture, assert no `instances/` directory, no `ledger.jsonl`,
  and no checkpoint directory is created (only the incident log).
- Severity: minor — Contract Outcome (:26-27) absolute fail-closed sentence vs
  rule 5 residual (:104-115); edit/write vocabulary inconsistent; alignment
  plan assigns R-GAT-9 to C6. Minimum correction: scope Outcome to the
  protected-path check (or point to rule 5 residual), and use consistent
  edit/write vocabulary in rule 5's first sentence and residual.

Not assessed or missing evidence: sha256/git/tests read-only; raw failure
output not stored; static cross-check consistent; formal authority.test.ts
amendment is implementation-stage step; live-host post-implementation; state
read protection explicitly deferred to host static rules.

## Round 4

Mode: checkpoint

Verdict: SUPPORTS_TRANSITION

Summary: Round-3 findings are resolved in the artifacts, every acceptance item
1–11 maps to a test, and the RED suite is consistent with the contract and
satisfiable against the pinned production seams. The locked-suite amendment
remains exactly the `authority.test.ts` catch-all test (:459–471), with no other
existing assertion contradicted by the contract.

Findings:

No findings.

Round-3 resolution verification and locked-suite amendment (checked against
artifacts, not accepted from the evidence prose):

- Failure-path `write` coverage and failed-incident assertion resolved:
  `c6.test.ts:402-419` (symlink loop, edit+write + both
  `permission_check_failed` incidents), `:421-438` (session lookup, edit+write +
  incidents), `:460-482` (throwing `resources` getter, edit+write + incidents),
  `:484-497` (incident-write failure also pins a failure-path denial with
  `FAILURE_MESSAGE`).
- "No instance/observer/auto-review state" resolved: contract `:63-64`,
  acceptance item 11 `:184-186`; assertions at `c6.test.ts:253-257` (state dir
  absent after unrelated edit; `instances/`, `ledger.jsonl`, `checkpoints/`
  absent after protected denials).
- Outcome/vocabulary resolved: contract `:20-28` scopes the absolute sentence
  to protected paths and names the rule 5 residual; rule 5 `:105-117` uses
  "file edits and writes" consistently; acceptance item 6 `:160-165` and
  per-mode `assertUnrelatedAllowed` assertions (`c6.test.ts:241-246`,
  `:274-293`, `:347-368`) agree.
- Locked-suite amendment: contract `:123-132` names only the catch-all test;
  `authority.test.ts:459-471` currently asserts the fail-open behavior with a
  throwing `action` getter; `c6.test.ts:440-458` pins the replacement deny +
  `FAILURE_MESSAGE` + `permission_check_failed` incident. The other 28
  authority tests were walked: shell cases `:405-457` preserved by rule 5,
  no-instance edit `:440-448` non-protected, lock/scope cases `:503-561`
  preserved by rule 6; none other changes. `authority.test.ts` has 29 tests and
  `c6.test.ts` has 24, both matching contract `:15-16` and evidence.
- Contract-to-test reverse walk: all 11 acceptance items covered (items 1–3:
  `:249-293`, `:370-400`; item 4: `:295-304`, `:320-330`; item 5: `:306-318`;
  item 6: `:274-293`, `:340-368`; item 7: `:332-338`, `:402-497`; item 8:
  `:499-553`; item 9: `:566-610`; item 10: header `:10-17`; item 11:
  `:249-258`). No test asserts behavior outside the contract.
- Satisfiability spot-checks: `enabled:false`/`mode:"off"` parse and resolve to
  null (`policy.ts:184-240`, `:336-346`); nearest-ancestor/lexical handling fits
  `writes.ts:160-184` so absent protected paths get category messages while
  `src/loop` (ELOOP) gets failure message (`c6.test.ts:402-419`); shell fixtures
  match `classify.ts:46-95`; incidents land at
  `.opencode/workflow-state/incidents.jsonl` via `incidents.ts:17-31`; hook
  seam is `index.ts:849-918`; linked-worktree/macOS `/var`→`/private/var`
  cases handleable because contract `:47-49` requires lexical+real matching.
- Evidence arithmetic is self-consistent and cited failure lines match the
  file: 14 `assertDenied` sites + 6 direct (`c6.test.ts:228,328,408,425,450,
  471,507`), 4 passing guards (`:555,566,577,598`); 453+24=477 tests,
  1532+51=1583 expects, 24+1=25 files.

Not assessed or missing evidence:

- Cannot rerun tests, hash files, or read git state (read-only). `c6.test.ts`
  SHA-256 `78a13694…` taken from assignment/evidence; `authority.test.ts`
  locked hash `91a2c525…` matched against
  `docs/80-records/interlock-rename.md:31` but not recomputed. 51-expect count
  and raw failure text not recomputed — evidence records aggregates only and
  states raw per-failure blocks were not reproduced.
- `git status --short` and `git diff --check` claims unverifiable here.
- GREEN-after-implementation is not assessed; this is the RED gate.
  Satisfiability judged statically from production seams, not executed.
  Live-host acceptance (`contract:188-194`) is post-implementation and
  correctly not claimed.
- Coverage note (not a finding): rule 1's ordering of protected classification
  ahead of lock/enforce-scope denials with an active instance has no direct
  fixture; pinned indirectly by tested ordering ahead of instance lookup
  (`c6.test.ts:274-293`) and preservation tests (`:577-610`); lock/scope checks
  exist only after instance resolution (`index.ts:886-905`).
- Record note: `c6-red-evidence.md:90-91`'s round-2 claim of write coverage in
  symlink-loop/hook-exception tests was contradicted by round 3; current
  revision contains those assertions (`c6.test.ts:406-410`, `:463-473`).

## Lock record

- Suite `src/plugins/workflow-supervisor/c6.test.ts` — 24 tests; locked
  2026-12-29, sha256
  `78a13694e7836037f201ed76de02acf53b8b0b37fb22aa30d65ce427e1f91ece`.
- RED: 24 tests, 4 pass, 20 fail, 51 expects; full suite 477 tests, 457 pass,
  20 fail, 1583 expects across 25 files. All 20 failures are
  `Expected: "deny" Received: undefined` on the new protected-path checks; four
  passing regression guards named in round 4.
- Gate rounds: four rounds (CONCERNS → CONCERNS → CONCERNS →
  SUPPORTS_TRANSITION); round 4 is the lock verdict.

## Locked-suite amendment A1

- Target: `src/plugins/workflow-supervisor/authority.test.ts` catch-all test
  (original lines 459-471; old suite hash
  `91a2c52513ada72bc865a6877302c0e0d9a1a9797e733f878218d1a45197689b`).
- Original wording: `test("a hook error is swallowed and leaves the event
  untouched (catch-all branch)", ...)` asserting `resolves.toBeUndefined()`,
  `expect(event.effect).toBeUndefined()`, and
  `expect(event.message).toBeUndefined()` for a throwing `action` getter.
- New wording: `test("a hook error fails closed: the event is denied with the
  failure message and incident (catch-all branch)", ...)` asserting
  `event.effect === "deny"`, `event.message === "Interlock: protected-path
  check failed; action denied"`, and a `permission_check_failed` incident for
  the session.
- Reason: contract rule 3 and R-GAT-9 require an unreadable action to fail
  closed; the old fail-open expectation directly contradicts the new contract.
- Verification: the amendment is recorded here before editing; the amended
  `authority.test.ts` hash is
  `f3269b80fb642f4e7351ca3d25a87612feda2326b88c37abacec5471d444ed67`. Fresh RED
  run after the amendment (test subagent, 2026-12-29): 477 tests, 456 pass,
  21 fail, 1582 expects across 25 files; one authority failure at line 469
  (the amended catch-all test) plus the 20 C6 failures, expected before the C6
  implementation.
