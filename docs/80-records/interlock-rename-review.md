# Interlock rename — independent review

Status: review findings recorded; no corrections applied by the reviewer.

Reviewed the committed rename change set ending at `91bda11`, against the
`ec57a0d` baseline and the renaming assignment. The changes were already
committed when this record was saved; the findings below remain open unless a
later change explicitly resolves them.

## Verdict

**Two major and one minor issue. Not ready for the commit round at the time of
review.** The runtime rename is coherent and the full suite is green, but the
authority evidence was rewritten inaccurately and the locked-suite amendments
lack the required failing-then-passing evidence.

## Major findings

### M1 — Historical authority probes now claim Interlock results that were not measured

References:

- `docs/60-harnesses/opencode/20-authority-boundary.md:10-14` dates the
  measurements to 2026-12-11 on OpenCode 2.5.1.
- `docs/60-harnesses/opencode/20-authority-boundary.md:39-40` now says an
  official-CLI `POST /api/rpc/interlock/supervisionBadge` reached the plugin
  with `rpc.invalid_input`.
- `docs/60-harnesses/opencode/20-authority-boundary.md:85-93` now says an
  authenticated service `POST /api/rpc/interlock/workflowStart` returned HTTP
  200 with the authority refusal.
- `docs/80-records/interlock-rename.md:46-51` records the actual rename-era
  verification: TUI badge/panel RPC worked, but the separate direct Interlock
  CLI probe returned `rpc.unavailable` and no direct-CLI availability claim was
  made.

Issue: the rename replaced the route strings inside old measurements while
retaining their dates, host version, and successful outcomes. Those Interlock
routes were not the routes measured on 2026-12-11, and the documented
rename-era direct probe has a different outcome. This makes the active
authority evidence internally inconsistent and presents an unperformed probe
as performed.

Required correction: either:

1. restore the original `workflow-supervisor` route names in the historical
   measurement sections, explicitly labeling them pre-rename evidence while
   keeping current design references such as `/interlock-transition` renamed;
   or
2. rerun the current Interlock probes and record their actual date, host
   version, route, and raw outcome.

Do not substitute the new names into old evidence merely to make the document
look current.

### M2 — The locked-suite amendments have no recorded failing-then-passing run

References:

- `docs/80-records/interlock-rename.md:17-38` records original wording, new
  wording, reasons, and fresh hashes for `doctor.test.ts`, `authority.test.ts`,
  and `steering.test.ts`.
- `docs/80-records/interlock-rename.md:42-45` records only the fresh full GREEN
  suite and `git diff --check`.
- No RED run or failure decomposition is recorded for the amended locked
  assertions.

Issue: user approval and a hash record are necessary but do not by themselves
close a locked-fixture amendment. The amendment needs evidence that the new
assertions fail against the pre-rename implementation for the intended reason
and pass against the renamed implementation. A post-change GREEN suite alone
cannot establish that sequence.

Required correction: run an explicitly **retrospective** isolated check:

1. use the `ec57a0d` implementation with the amended tests and record the raw
   failures, decomposed to the renamed command, registration, denial, and
   steering assertions;
2. run the current renamed implementation with those tests and record GREEN;
3. add the counts, failure reasons, suite hashes, and evidence pointers to the
   rename record, labeled retrospective rather than pre-edit RED.

Do not fabricate or backdate a pre-edit RED run.

Hash verification by this reviewer matched the amendment record exactly:

- `doctor.test.ts` SHA-256
  `708d83eacd28d6394b426d26f1324b7b8652ad33795948288a23c3e4170a3f87`;
- `authority.test.ts` SHA-256
  `91a2c52513ada72bc865a6877302c0e0d9a1a9797e733f878218d1a45197689b`;
- `steering.test.ts` SHA-256
  `fe1ee0da9264280a7c3403a6829b67dd3e09a98d00137902b59b05c7b34a64b0`.

`supervision.test.ts` also changed but is explicitly unlocked in
`docs/80-records/workflow-supervisor-phase-3.md:3,670`, so it does not require a
locked-suite amendment.

## Minor finding

### m1 — The active challenge log retains the old product-style title

Reference: `docs/90-reference/10-challenges.md:1` remains
`# Workflow supervisor — challenge log`.

Issue: this is an active reference document, not a historical record under
`docs/80-records/`, and the title reads as project identity rather than the
generic role. The rename record does not list it as deliberately retained.

Required correction: rename the title to `# Interlock — challenge log`, or
record an explicit decision that the title uses the generic system role. Do not
rewrite the challenge log's historical content merely to remove generic
workflow-supervisor vocabulary.

## Scope and compliance checks that passed

- The principal old-to-new map is coherent: package/product identity, TUI
  commands, footer prefix, RPC namespace, tool namespace, host registration,
  panel contribution, doctor command/report, debug log, and product-attributed
  messages.
- Searches found no remaining old user-facing `/ws-*`, `workflow.checkpoint` /
  `workflow.transition`, `workflow-doctor`, RPC-route, registration, or debug-log
  names outside historical records, the rename map, and deliberate internal
  storage keys.
- Retained source/runtime paths are explicit: `src/plugins/workflow-supervisor/`,
  `.opencode/workflow.jsonc`, `.opencode/workflow-state/`,
  `.opencode/workflow-review/`, and `.opencode/workflows/`.
- Internal identifiers such as `WorkflowSupervisorRpc`,
  `workflowSupervisor*` metadata, `workflowDoctor` metadata, and
  `local.workflow-supervisor.*` TUI storage keys are explicitly retained.
- Historical record prose under `docs/80-records/` was not rewritten. The only
  tracked change there before this review record was the records index; the
  rename record itself was added as a new document.
- The Companion submodule remained at
  `2faf689af4b592184982eeb4b213a0e7060c74ea`, unchanged.
- External pointers and retained old-name paths are listed in
  `docs/80-records/interlock-rename.md:53-68`.

## Verification

- Independent suite command: `bun test src/plugins/workflow-supervisor`.
- Result: **453 pass / 0 fail / 0 skip; 1,532 expect() calls; 24 files; exit
  status 0**, matching the `ec57a0d` baseline exactly.
- Non-failure output used the new `[interlock]` prefix, including the
  intentional event-stream failure and four reviewer-archive `NOT archived`
  lines.
- `git diff --check`: clean.
- Active-document link check: **92 local links across 17 documents, 0 missing
  targets**.
- The rename record documents live palette, footer, panel, doctor, and explicit
  checkpoint verification. This reviewer did not independently rerun that Rex
  session. Direct-CLI Interlock availability remains unverified, not
  established.
- The working tree was clean at `91bda11` before this report was added. The
  reviewer made no implementation or active-design edits.
