# Requirements alignment and packaging review — implementation handoff

Status: accepted implementation sequence (project posture). This record remains
review evidence and the handoff that established the sequence; the active
alignment plan and first increment contract live under
[`docs/70-project/`](../../70-project/20-requirements-alignment-plan.md).

Reviewed at `5691cc0` on 2026-12-29. The working tree was clean before this
record was written.

## Verdict

Do not start packaging increment 2 under its current installer-only scope.
First produce an active requirements-alignment plan, then make C6 the first
runtime repair increment. Resume packaging with a package-layout and doctor
contract before automating installation.

The documentation restructure is internally consistent after its review rounds.
The mismatch is between the newly adopted requirements and an implementation
whose completed baseline is Phase 4 plus packaging increment 1 (doctor).

## Verified baseline

- `bun test src/plugins/workflow-supervisor` passed **453/453 tests**, with
  **1,532 assertions across 24 files**, 0 failed, 0 skipped, exit status 0.
  Known harmless output included the intentional event-stream failure test and
  four reviewer-archive `NOT archived` lines.
- Phase 4's deterministic gates have a completed live-pass record in
  `docs/80-records/increment-11-gate.md`. That record does not establish
  conformance with requirements adopted later.
- Packaging increment 1 is implemented and gated according to
  `docs/80-records/workflow-supervisor-packaging.md`. The production command is
  registered at `src/plugins/workflow-supervisor/index.ts:774-808`, and its three
  checks are implemented at `src/plugins/workflow-supervisor/doctor.ts:106-133`.
- No installer implementation was found. The active packaging plan still says
  “installer next” at `docs/70-project/10-packaging-plan.md:29-35`.
- The implementation-status document distinguishes implemented, partial, gap,
  and probe items. Proposed responses in that document are not delivered
  behavior.

## Findings

### F1 — C6 makes every current mode nonconforming

Evidence:

- C6 is required for every enabled mode and the off/manual boundary at
  `docs/10-requirements.md:112-120`.
- The permission hook catches every error without setting a denial at
  `src/plugins/workflow-supervisor/index.ts:914-917`.
- `docs/60-harnesses/opencode/10-implementation.md:344` records C6 as
  unsatisfied in every mode, including automatic `advisory`/`steer` and
  C6-dependent manual review.

Consequence: the requirements say automatic supervision is not offered without
C6. An installer that only automates the current symlink/snippet flow would
package a known-nonconforming baseline without closing or checking the relevant
permission paths.

Required response: make C6 the first runtime repair increment. Define and test
which layer denies policy, workflow-definition, and runtime-state writes in
`off`/manual, `advisory`, `steer`, and `enforce`, including every hook failure
path. Verify the actual host behavior live in a disposable scratch project.
Do not claim a security boundary beyond the documented cooperative-agent limit.

### F2 — Checkpoint persistence does not satisfy the adopted R-LED contract

Evidence:

- R-LED-2 requires every checkpoint and transition in a hash-chained JSONL
  ledger; R-LED-4 requires abandoned-claim recovery; R-LED-6 requires atomic,
  mutex-serialized writes and `evidence.json` last
  (`docs/10-requirements.md:426-448`).
- `FileLedger` writes the separate `index.jsonl` checkpoint log without hash or
  sequence fields and has no mutex/atomic-write path
  (`src/plugins/workflow-supervisor/ledger.ts:37-89`).
- `WorkflowObserver.process` claims and writes checkpoint files outside the
  state mutex, writes evidence before events, and has no abandoned-claim
  recovery path (`src/plugins/workflow-supervisor/observer.ts:186-245`).
- The OpenCode requirement-status table has no R-LED rows
  (`docs/60-harnesses/opencode/10-implementation.md:342-358`).

Consequence: the green Phase 4 suite does not prove the new persistence
contract. Checkpoint durability, recovery, and cross-writer behavior need their
own contract and tests rather than assumptions based on the instance ledger.

Required response: add R-LED-2/3/4/5/6 to the conformance inventory with direct
code evidence, then schedule a checkpoint-persistence increment. Preserve the
one-increment-at-a-time ritual and use recorded amendments for any locked
fixture changes.

### F3 — Observer isolation and the reviewer protocol remain older implementations

Evidence:

- The event subscription has a single outer `.catch` at
  `src/plugins/workflow-supervisor/index.ts:1485-1495`; per-event dispatch and
  its fire-and-forget promises are not isolated as R-OBS-8 requires.
- The reviewer still builds an inline prose envelope
  (`src/plugins/workflow-supervisor/reviewer.ts:29-155`), extracts prose from
  assistant messages (`:18-27`), and treats unsuccessful outcomes or an empty
  report as generic failure (`:206-212`).
- The structured envelope/report and typed failure responses are proposals in
  `docs/60-harnesses/opencode/10-implementation.md:122-175`, not current
  behavior.

Consequence: one event-handler failure can end observation, and prose drift can
still affect verdict/finding extraction. These are baseline conformance gaps,
not packaging polish.

Required response: schedule separate increments for per-event exception
isolation and the structured reviewer protocol. The reviewer protocol work
includes the durable structured envelope, closed `report.json` plus human
rendering, and typed failure classification. Do not bundle it with C6 or the
persistence repair.

### F4 — The status table is not yet a complete conformance inventory

Computed evidence:

- The active requirements contain **68** distinct bold R-* requirement IDs.
- The OpenCode requirement-status table names **15** of them.
- **53** requirement IDs are not classified in that table.

The 53 unclassified IDs are not thereby 53 confirmed defects. They are
unclassified: each needs an implemented/partial/gap/probe decision backed by
code, tests, or live evidence. F2 is an example of a concrete gap currently
absent from the table.

Required response: create an active requirements-alignment plan under
`docs/70-project/` and classify all 68 IDs. Include the requirement, current
status, direct evidence, and proposed owning increment. Do not infer
conformance from a green suite or silence in the existing table.

### F5 — The current package artifact cannot support the planned installer unchanged

Evidence:

- `src/plugins/workflow-supervisor/package.json:10-15` includes only root
  `*.ts`, `*.tsx`, `README.md`, and `package.json`.
- `npm pack --dry-run --json` produced **58 entries**. It omitted all four
  `workflows/*.jsonc` fixtures and
  `skills/definition-authoring/SKILL.md`.
- The reviewer agent is at `src/agents/workflow-reviewer.md`, outside this
  package root, while the packaging plan expects it to travel as data with an
  install step (`docs/70-project/10-packaging-plan.md:12-16`).
- Built-in runtime definitions are currently inline in
  `src/plugins/workflow-supervisor/definition.ts:39` and read from that inline
  catalogue at `:651-655`; omission of the JSONC fixtures is therefore not, by
  itself, proof that built-in resolution fails in the tarball.

Consequence: package layout and source-of-truth decisions are prerequisites for
the installer, not publish-time cleanup. The implementation agent must not
assume the runtime loads the fixture files or blindly duplicate the inline and
fixture catalogues.

Required response: make package layout/content a packaging increment before the
symlink installer. Decide which runtime data, reviewer instructions, authoring
skill, and definition fixtures ship and how prepack/copy preserves one source of
truth. Add package-content tests against the actual tarball, not only the
repository tree.

### F6 — Doctor is an installation check, not a conformance check

Evidence:

- Doctor checks only `reviewer-agent`, `plugin-registration`, and `state-dir`
  (`src/plugins/workflow-supervisor/doctor.ts:106-111`).
- It does not check C6 coverage, required package data, structured reviewer
  support, or any other new requirement.

Consequence: `Workflow supervisor doctor: PASS` does not mean the installation
is conforming or usable under the adopted requirements.

Required response: preserve the existing doctor contract until a recorded
packaging amendment/new increment changes it. Before the installer, decide
which install-time permission and package-data checks doctor must gain. Do not
silently redefine PASS as runtime conformance.

## Recommended sequence

Each implementation item is a separate increment with its own contract, RED
suite, independent RED review, lock, implementation, and implementation review.
Nothing in this sequence authorizes bundling increments or editing locked suites
without a recorded amendment and fresh run.

1. **Alignment inventory and plan.** Create the active plan under
   `docs/70-project/`; classify all 68 requirement IDs and assign the confirmed
   gaps to ordered increments. Update the OpenCode requirement-status notes in
   the same documentation round.
2. **C6 repair.** Cover every mode, off/manual, and failure path, with live
   scratch-project verification of the actual permission surfaces.
3. **Observer failure isolation.** Isolate each event and fire-and-forget path,
   record named incidents, and keep later events alive.
4. **Checkpoint persistence.** Bring checkpoint ledger chaining, atomic/mutex
   writes, evidence ordering, and abandoned-claim recovery into conformance.
5. **Reviewer protocol.** Add the durable structured envelope, closed structured
   report plus human rendering, and typed failure taxonomy; probe host seams
   before relying on them.
6. **Remaining adopted requirements.** Sequence observation windows, prompt and
   child-write attribution, stale reviews, checkpoint identity/attempts, reload
   and user commands, reassertion cadence, and format-interchange gaps by their
   dependencies. Do not describe any as delivered before its own verification.
7. **Package layout and doctor.** Decide and test the actual package contents;
   then amend the doctor contract for the required install-time checks.
8. **Installer.** Implement the idempotent installer against that package and
   doctor contract. Keep the root usability warning until the selected live
   conformance and installation acceptance criteria pass.

If the user chooses packaging first instead, limit it to package layout and
artifact work with no release, conformance, or usability claim. C6 and
persistence remain the first runtime repairs.

## Immediate handoff to the implementation agent

Start with item 1, not installer code. Read:

- `docs/10-requirements.md`
- `docs/20-format/10-format.md`
- `docs/60-harnesses/opencode/10-implementation.md`
- `docs/70-project/10-packaging-plan.md`
- this review

Produce the active alignment plan and the proposed C6 increment contract. Keep
the plan distinct from historical records and do not mark this proposed
sequence accepted without the user's decision.

Verification commands and boundaries:

- Suite gate: `bun test src/plugins/workflow-supervisor`.
- Whitespace gate after edits: `git diff --check`.
- Live host verification belongs in disposable scratch projects under
  `~/.cache/opencode/tmp/opencode/`, driven through Rex, never in the real
  project tree or downstream evidence projects.
- Host entrypoint/RPC/hook/tool seams require live invocation; unit tests alone
  do not prove them.
- The user performs commits. Leave code and documentation for the requested
  commit round.

## Review verification record

- Repository state before this handoff: clean at `5691cc0`.
- Suite: 453 pass / 0 fail / 0 skip, 24 files, 1,532 assertions.
- Requirement inventory count: 68 total / 15 named in the OpenCode status table
  / 53 unclassified.
- Package dry run: 58 entries; no workflow JSONC fixtures and no
  definition-authoring skill in the tarball.
- No implementation or active design files were changed by the reviewer.
