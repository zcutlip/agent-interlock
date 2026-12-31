# C6 policy and state write denial — implementation gate

Contract: [C6 policy and state write denial contract](../70-project/30-c6-policy-state-denial.md).
RED gate: [C6 RED gate](c6-red-gate.md).
Reviewer: registered `workflow-reviewer` (read-only). Two rounds:
CONCERNS → SUPPORTS_TRANSITION.

## Round 1

Mode: checkpoint

Verdict: CONCERNS

Summary: The implementation matches the contract's acceptance items and
locked suite (statically satisfiable; supplied GREEN counts reconcile exactly
with the baseline and locked suite), and amendment A1 is limited to the
`authority.test.ts` catch-all test. One contract rule is violated: edit/write
relative resources are resolved against the repository worktree root rather
than the session directory, so a subdirectory session can avoid protected-path
classification (an off/manual-boundary escape). One minor failure-path mismatch
remains.

Findings:

- Severity: major — Requirement: C6 contract "Protected paths" (:47-51) and
  off/manual boundary (:18-28), R-ACT-5. Evidence: `index.ts:946-956` takes
  `directory` from the session but classifies edit/write resources with
  `baseDirectory: roots.worktree`; `protected-paths.ts:39-48` sets worktree to
  git top-level, not session directory. Contrast shell branch
  `index.ts:904-908` and `permissionResourcePath` `writes.ts:144-147`. The
  locked suite only tests sessions whose directory equals worktree root
  (`c6.test.ts:128,157`). Deviation: a subdirectory session relative path
  `../.opencode/workflow.jsonc` resolves to protected policy but hook against
  `/repo` classifies none and allows; inverse also occurs; session directory
  runtime state not protected. Minimum correction: pass session directory
  (`directory`) as `baseDirectory`; add session directory to
  `resolveProtectedRoots` if state stays per directory; recapture live-host
  evidence after change.
- Severity: minor — Requirement: C6 contract `:47-51` and rule 2 `:94-101`.
  Evidence: `protected-paths.ts:129-133` returns lexical protected before
  `resolveRealPath`, so symlink loop/dangling/unreadable entry at lexically
  protected path gets category denial instead of failure-path rule 2. Locked
  symlink-loop test uses `src/loop` outside protected prefix. Minimum
  correction: attempt `resolveRealPath` before returning lexical match and
  return failure classification on failure.

Not assessed or missing evidence: read-only limits (no test/hash/git/live
host); GREEN raw output supplied as aggregates; live policy/state attempts were
preempted by global static host rule, disclosed; amendment A1 limited to
catch-all test; live-host acceptance run before gate, recapture after code
changes.

## Round 2

Mode: checkpoint

Verdict: SUPPORTS_TRANSITION

Summary: Both round-1 findings are fixed in the code and consistent with the
locked suite; amendment A1 remains confined to the `authority.test.ts`
catch-all test. Every contract rule (Protected paths, rules 1–7) and acceptance
item 1–11 maps to implementation plus a locked test, and the supplied GREEN
aggregate reconciles arithmetically with the locked suite (1790 expects = 1582
post-amendment RED + 208 previously-skipped assertions), which independently
corroborates a genuine full run. The live-host artifacts and raw JSON agree and
their limits are disclosed.

Findings:

- No findings.

Round-1 resolution and A1 verification (checked against artifacts, not accepted
from the evidence prose):

- Major (session-directory relative resolution / protected roots):
  `index.ts:945-965` resolves `baseDirectory` from `session.location?.directory`
  (not repository worktree), `protected-paths.ts:39-61` includes the session
  directory in lexical roots, and the shell branch (`index.ts:894-918`) uses
  the same session directory. Static behaviour matches the claimed probe
  (`../.opencode/workflow.jsonc` → policy via worktree root,
  `.opencode/workflow-state/x` → state via session root, `a.txt` → none).
- Minor (real path before lexical match): `protected-paths.ts:132-137` calls
  `resolveRealPath` first and returns failure status on `ELOOP`/dangling/
  unreadable before any lexical category match, so a loop at a protected
  lexical path yields the failure-path message, not the category message.
- Amendment A1 scope: `.opencode/workflow-review/c6-implementation.diff:1-28`
  shows exactly one hunk in `authority.test.ts` — the catch-all test (name,
  `effect`/`message`, incident poll). Current `authority.test.ts:459-477`
  matches recorded new wording in `docs/80-records/c6-red-gate.md:240-262`; no
  other authority assertion is touched. `c6.test.ts` line references match the
  round-4 lock record (`:402-419`, `:421-438`, `:440-458`, `:460-482`,
  `:484-497`, `:499-553`, `:555-610`), and its header still pins the
  pre-implementation `index.ts:849-918` seam while the current hook is
  `index.ts:855-1012` — consistent with the suite being unchanged since lock.
- Contract-to-code walk: rules 1–7 in `index.ts:885-1011` (classification before
  policy/playbook/instance; session-lookup/classification/exception fail-closed
  with `permission_check_failed`; unreadable action fail-closed; best-effort
  incidents; rule-5 residual returns at `:969-980`; lock/scope preserved at
  `:991-1007`; read silent at `:887`). Exact messages at
  `protected-paths.ts:16-22`; incident detail `<relative-path>: <category>` at
  `index.ts:870-874`; no-instance/ledger/checkpoint side effects pinned at
  `c6.test.ts:249-257`.
- Evidence arithmetic (claim integrity): locked `c6.test.ts` executes 51
  expects in RED (`docs/80-records/c6-red-gate.md:233`) and 257 in GREEN on
  reviewer's per-test count (+206); amended catch-all test adds +2 (2 RED → 4
  GREEN); 1582 + 208 = 1790, exactly the GREEN total in
  `.opencode/workflow-review/c6-implementation-evidence.md:47-54`. 477 tests /
  25 files match lock + 24 new tests.
- Live-host raw evidence: `c6-live-results.json` shows exact definition message
  with `.opencode/workflows/c6-live.jsonc: definition` incident in all five
  states (`:21,42,63,84,105`), policy/state rejected, unrelated write created,
  protected files absent/unchanged, no `instances/` or `ledger.jsonl`;
  `checkpoints/` true only in steer/enforce, disclosed at
  `c6-live-verification.md:55-60`.

Not assessed or missing evidence:

- Read-only: could not rerun `bun test`, recompute any SHA-256, run
  `git status`/`git diff --check`, or confirm "no files committed". Hashes,
  test counts and git checks accepted as supplied; the 1790-expect
  reconciliation above is the independent cross-check.
- The round-1 "scratch probe" raw output is not stored under
  `.opencode/workflow-review/`; the subdirectory and ELOOP claims were
  verified statically from `protected-paths.ts:39-61,132-137` and
  `index.ts:945-965`, not from a captured run.
- Live host: policy/state denials were intercepted by the global static host
  rule (`Permission denied: edit`) before the plugin hook, so the plugin's
  policy/state category denial was not independently observed in the real host
  (disclosed, `c6-live-verification.md:62-67`); only the `write` tool action was
  exercised (no `edit` action live); all live sessions were repository-root
  sessions, so the subdirectory-session fix was not live-observed. These are
  consistent with the contract's live requirement (raw results, denial text,
  absence of changes recorded; live check is stated as post-gate) and do not
  block this gate.
- Notes, not findings: (1) implementation protects a superset of contract's
  listed roots — session directory added (`protected-paths.ts:48`) because
  plugin state/incidents are rooted at session directory (`index.ts:571,594`;
  `incidents.ts:20-22`), so nested `.opencode/` under a subdirectory session is
  also denied; (2) a shell literal target whose real path cannot be resolved is
  denied with the failure message (`index.ts:913-916`), an edge the contract
  leaves unspecified and consistent with R-GAT-9, with no effect on locked
  shell assertions; (3) shell classification uses event's first string
  resource as command (`index.ts:895`), matching shell clause; "all string
  resources" sentence enforced for edit/write (`index.ts:955`); (4)
  `docs/60-harnesses/opencode/10-implementation.md:346,389` still lists
  R-ACT-2/R-GAT-9 as gap with old hook line ranges — not a contract acceptance
  item for this gate; a docs/commit-round follow-up.

## Implementation record

- Implementation files: `src/plugins/workflow-supervisor/protected-paths.ts`
  (new; sha256
  `c75c20e6d0b661252316a5ffd6f847be11573af4247b2d8b1f02aaaf58fdd5d0`),
  `src/plugins/workflow-supervisor/index.ts` (sha256
  `bcaca675160d95daabf788615ee37b0aa26d557df5a43f2543c1266ebc493ff1`).
- Locked suite `src/plugins/workflow-supervisor/c6.test.ts` unchanged:
  sha256 `78a13694e7836037f201ed76de02acf53b8b0b37fb22aa30d65ce427e1f91ece`.
- Amended `authority.test.ts`: sha256
  `f3269b80fb642f4e7351ca3d25a87612feda2326b88c37abacec5471d444ed67`.
- GREEN: 477 pass, 0 fail, 1790 expect() calls, 25 files, 16.72s (test subagent
  `ses_d3a395485ffeNCYseVaVpy9pIH`).
- Live evidence: `.opencode/workflow-review/c6-live-verification.md` and
  `.opencode/workflow-review/c6-live-results.json` (recaptured after round-1
  fixes; OpenCode v2.7.0, scratch projects only).
- Gate rounds: two rounds (CONCERNS → SUPPORTS_TRANSITION); round 2 accepted.
