# Documentation restructure consistency review

Status: review findings recorded; no design corrections applied in this review.

## Scope and verdict

Reviewed the documentation change sequence beginning at `8735051` and ending at
`642c322`, the current active documents, and the Companion sources behind the
adopted requirements, format, and terminology.

The restructuring achieves the intended layering: portable requirements and
format are separate from engine guidance and OpenCode status; project planning,
historical records, and reference material have distinct roles. The documents
are not yet internally consistent. This review records ten major and six minor
issues for the documentation-update session to resolve.

This is a documentation review, not a Phase 4 gate verdict. Major findings can
mislead an implementation or make a contract unsatisfiable; minor findings are
status, terminology, reference, or rigor defects.

## Major findings

### M1 — The normative format reference imports conflicting authority and default rules

References:

- `docs/20-format/10-format.md:3-9` declares the Companion definition and
  instance-and-ledger documents the normative schema.
- Companion `docs/claude-port/docs/20-format/10-definition.md:500-506` holds
  transitions outside `enforce` for user approval and allows approval to advance
  a transition even after deterministic rules failed.
- `docs/50-engine/10-port-guidance.md:385-387` instead says clean transitions
  advance automatically in every mode when no approval rule is declared.
- `docs/10-requirements.md:530-538` permits an override for reviewer failure
  alone and never for locks or failed deterministic rules.
- `docs/10-requirements.md:178-186` specifies contract-only behavior for an
  absent workflow and visible fallback below `enforce` for an unresolvable one.
  Companion `10-definition.md:114-122` resolves an absent field to the actual
  `scope-guard` definition and makes a present but invalid/unresolved name a
  configuration error.

Issue: the local documents do not say whether “normative schema” adopts only
 data shapes or also the Companion document's loading, mode, approval, and
 override semantics. The two normative sources cannot be followed literally at
 the same time, and the deliberate divergences currently live in advisory port
 guidance rather than the adopted format contract.

Required correction: scope the incorporation by named Companion sections and
enumerate this project's overrides in `docs/20-format/10-format.md`. Cover at
minimum outside-`enforce` grants, failed-rule overrides, absent workflow
behavior, and unresolvable workflow behavior. Do not leave the decisive rules
only in the advisory engine layer.

### M2 — The required evidence and envelope fields do not match the captured schemas

References:

- `docs/10-requirements.md:277-279` requires completeness flags for working
  diff, turn diff, write events, prompt, and assistant text.
- `docs/50-engine/10-port-guidance.md:255-263` defines exact evidence
  completeness keys as `workingDiff`, `writeEvents`, `userPrompt`, and
  `assistantText`; there is no turn-diff flag or turn-diff evidence field.
- `docs/10-requirements.md:293-300` requires review mode, provenance, and
  follow-up/no-op turn markers in the reviewer envelope.
- `docs/50-engine/10-port-guidance.md:180-191` defines exact envelope keys
  without review mode (`checkpoint | full`), provenance, or those markers.
- `docs/60-harnesses/opencode/10-implementation.md:150-155` proposes the
  OpenCode envelope without reconciling those missing fields.

Issue: an implementation using the documented exact schemas would violate
R-EVI-2 and R-EVI-5. The OpenCode translation also does not demonstrate how its
proposed envelope satisfies the new portable requirement.

Required correction: reconcile the required and exact field lists, then update
the OpenCode response to name the required additions. Either specify turn-diff
capture and its completeness semantics or remove that source from R-EVI-2. Add
review mode, provenance, and marker semantics to the active envelope contract,
or explicitly record a deliberate requirement divergence rather than presenting
the external schema as satisfying R-EVI.

### M3 — The atomic-write rule is incompatible with ledger append recovery

References:

- `docs/20-format/10-format.md:102-103` requires every state write to use a
  temporary file, flush, and rename.
- `docs/20-format/10-format.md:104-108` specifies an append-only ledger and
  recovery by truncating a crash-cut final line.

Issue: temporary-file replacement and direct-append crash-cut recovery are
 different persistence models. If every ledger update replaced the whole file by
 rename, a crash-cut final line in the installed ledger would not have the same
 role or expected occurrence. The Companion source avoids this contradiction by
 applying temporary-file replacement to records other than the ledger.

Required correction: exempt ledger appends from the temporary-file/rename rule
and specify their atomicity and crash recovery separately, matching the chosen
append protocol.

### M4 — Checkpoint identity formulas disagree across layers

References:

- `docs/30-glossary.md:108` includes the explicit review question in the
  evidence hash and defines the checkpoint ID only over session, trigger, and
  evidence hash.
- `docs/10-requirements.md:230-242` excludes the question from the evidence
  hash and adds normalized question plus attempt to an explicit checkpoint ID.
- `docs/50-engine/10-port-guidance.md:267-270` agrees with the requirements.
- `docs/60-harnesses/opencode/10-implementation.md:204-206` proposes failed
  capture identity from session, trigger, and last known event sequence “or a
  stable error class.”
- `docs/50-engine/10-port-guidance.md:222-226` instead derives the failed
  capture substitute hash from `afterSeq: <window start>` and
  `kind: "capture-failed"`, then combines it with session and trigger.

Issue: the glossary reverses the adopted explicit-question identity rule. The
OpenCode failed-capture response also permits different identities for the same
persistent capture failure, undermining the deduplication behavior described by
the engine guidance.

Required correction: align the glossary with R-OBS-3, including normalized
question and attempt in explicit IDs and excluding the question from the
evidence hash. Make failed-capture identity use the documented window start;
do not substitute the latest event or error class without a separately adopted
identity design.

### M5 — Steering-budget reset semantics contradict each other

References:

- `docs/30-glossary.md:100` says a review with no blocking or major findings
  resets the budget.
- `docs/10-requirements.md:427-434` says any completed review with no counted
  repeat resets the budget, while new findings always deliver.

Issue: a review containing only new blocking or major findings has no counted
repeat, so the requirements reset the budget while the glossary does not. This
changes when escalation occurs.

Required correction: choose the intended reset condition and use the same
wording in requirements, glossary, and any OpenCode translation.

### M6 — The proposed OpenCode report fallback violates the closed structured-report rule

References:

- `docs/60-harnesses/opencode/10-implementation.md:130-137` proposes tolerant
  prose parsing as a transitional fallback.
- `docs/10-requirements.md:385-388` says the supervisor reads only structured
  fields, never report prose.
- `docs/50-engine/10-port-guidance.md:165-170` classifies absent structured
  output as `no-report` and schema-invalid output as `invalid-report`; prose is
  never read for a verdict.

Issue: a fallback that extracts verdicts or findings from prose preserves the
exact failure mode the new requirement removes and gives a wrong-shaped report
a path to appear successful.

Required correction: remove tolerant prose parsing from the proposed end
state. Missing or invalid structured output must follow the typed failure path.
If a temporary operational fallback is genuinely intended, it needs an explicit
requirement exception and must not be described as satisfying R-REP-4.

### M7 — C6 availability contradicts the unconditional policy-boundary requirement

References:

- `docs/10-requirements.md:110-113` marks C6 policy/state write denial as needed
  for `enforce` and only strongly recommended earlier.
- `docs/10-requirements.md:148-153` permits automatic advisory and steer rows
  before C6 is added.
- `docs/10-requirements.md:169-171` unconditionally requires agents to be denied
  policy and definition edits and says they cannot change their own supervision.

Issue: a harness can satisfy the advisory or steer degradation row without C6
while violating R-ACT-2 through ordinary tool writes to its policy or
workflow definition.

Required correction: either scope R-ACT-2 explicitly to `enforce`, or make C6 a
prerequisite for every enabled mode in the capability and degradation sections.
Clarify the separate state-read/write protections if they have different mode
requirements.

### M8 — Manual review when off conflicts with the universal early return

References:

- `docs/10-requirements.md:65-66` and `:165-168` say absent/off means no
  automatic work and no state files, but manual review remains available.
- `docs/10-requirements.md:223-229` says to return without evidence, reviewer,
  message, state write, or gate before any work when policy is absent or off.
- `docs/10-requirements.md:395-403` requires checkpoint ledger and record
  artifacts.

Issue: R-OBS-2 prevents the manual review that R-ACT-1 and the mode table
promise. Independently, “no state files” is too broad if a manual checkpoint
must leave the records required elsewhere.

Required correction: scope R-OBS-2 to automatic event-driven observation and
specify which checkpoint records an explicit manual review writes while
automatic supervision is off. Distinguish no automatic instance/observer state
from no files of any kind.

### M9 — The OpenCode format summary contradicts itself about definition portability

References:

- `docs/60-harnesses/opencode/10-implementation.md:290` says `parts` and stage
  `driven` are accepted but are not Companion format v1 and make definitions
  nonportable.
- `docs/60-harnesses/opencode/10-implementation.md:300-302` then claims, under
  “Implemented,” that definitions reject unknown fields at every level and are
  portable role-based data.
- `docs/20-format/10-format.md:57-75` forbids harness-specific fields and all
  extension fields in definitions.
- `docs/10-requirements.md:461-466` requires fail-closed unknown-field handling
  and no harness extension fields.

Issue: fields known to the OpenCode parser are still unknown to the adopted v1
portable schema. The blanket “Implemented” sentence hides the conformance gap
that the table immediately above it correctly identifies.

Required correction: qualify the claim so it covers only definitions that use
the portable v1 field set, and classify acceptance of `parts`/`driven` as a
conformance gap or an explicitly scoped adapter feature outside the portable
definition. Do not call definitions containing those fields portable.

### M10 — OpenCode lacks the shared state-mutex semantics required for cooperating harnesses

References:

- `docs/10-requirements.md:475-480` requires cooperating harnesses in one
  worktree to serialize state writes through the shared state mutex.
- `docs/20-format/10-format.md:29-32` repeats that requirement.
- `docs/60-harnesses/opencode/10-implementation.md:294` says the PID-file mutex
  provides advisory mutual exclusion for this harness, “not cross-harness lock
  semantics.”

Issue: the OpenCode row identifies the missing behavior but classifies it only
as a divergence. It does not satisfy the portable cooperating-harness rule and
does not tell a second harness whether concurrent operation is unsupported or
how it should serialize.

Required correction: record an explicit interchange conformance gap and define
the supported boundary. Either specify a shared cross-harness mutex protocol or
limit the claim to sequential takeover with no concurrent cooperating writers;
do not imply the current PID-file protocol satisfies R-FMT-3.

## Minor findings

### m1 — Semantic references point to content that is not there

References:

- `docs/60-harnesses/opencode/10-implementation.md:303-309` says the
  `readInstance` proposed fix, locked-suite amendment, and listed deliberate
  divergences are recorded in `docs/20-format/10-format.md`.
- That format document contains no `readInstance`, locked-suite amendment,
  `.opencode`, `cp-`, PID-file, or blob-copy entry.
- `docs/10-requirements.md:186` points “definition pins” to requirements §7,
  whose data-model examples contain no pin definition.

Required correction: point each statement to the section that actually carries
its content, or move the content into the cited active document. Point the pin
rule to the format's pinning section rather than requirements §7.

### m2 — Authority-guard status and status-line dating are inconsistent

References:

- `docs/60-harnesses/opencode/10-implementation.md:259-270` calls the authority
  guards implemented operational guards.
- `docs/60-harnesses/opencode/20-authority-boundary.md:3-5` calls them candidate
  guards that are not gate-accepted; both harness READMEs repeat “candidate.”
- `docs/80-records/authority-repair-implementation-gate.md:53-65` records
  implementation acceptance and post-gate live-host verification.
- `docs/60-harnesses/opencode/20-authority-boundary.md:3` and
  `docs/70-project/10-packaging-plan.md:4-6` put dates in status text, contrary
  to `docs/README.md:94-95`.

Required correction: reconcile the active status using the acceptance evidence,
then make the implementation, authority document, and indexes use the same
status. Move dates into the body or measurement history rather than status
labels.

### m3 — Chore-turn behavior lacks an active requirement

References:

- `docs/30-glossary.md:106` defines a chore turn and says it is not reviewed
  automatically.
- `docs/10-requirements.md:223-226` requires automatic checkpoints on turn
  completion in enabled projects without a chore-turn exception.
- Detailed skip behavior currently appears in historical Phase 3 material such
  as `docs/80-records/workflow-supervisor-phase-3.md:437-452`, which the new
  documentation map says is not current specification.

Required correction: add the chore-turn exception to the active observation
contract, including how unknown windows are handled and that explicit review
still runs, or remove/qualify the glossary claim. Do not rely on historical
records for current behavior.

### m4 — Prompt-provenance uncertainty is not stated as a four-part accepted limitation

References:

- `docs/10-requirements.md:306-313` declares non-user text in prompt records an
  accepted limitation.
- `docs/10-requirements.md:539-543` requires every accepted design gap to state
  the preserved goal, surrendered guarantee, exposure, and regression boundary.
- `docs/50-engine/10-port-guidance.md:335-340` lists this and other limitations
  only as catalogue entries.

Required correction: write the prompt-provenance limitation in the required
four parts in an active document, including the ordinary-path behavior that
would count as a regression. Apply the same check to the other catalogue gaps
that are adopted rather than merely illustrative Companion observations.

### m5 — Retired “playbook” terminology remains in active guidance

References:

- `AGENTS.md:21` calls the shipped workflows “built-in playbooks.”
- `docs/60-harnesses/opencode/10-implementation.md:40` says “playbook cache.”
- `docs/30-glossary.md:43-44,154` retires “playbook” for a workflow definition.

Required correction: use “built-in workflow definitions” and “definition cache”
unless the latter names a code symbol that must be quoted as such.

### m6 — Review mode is missing from the glossary

References:

- `docs/30-glossary.md:114` defines Mode only as `off | advisory | steer |
  enforce` authority.
- `docs/10-requirements.md:293-296` uses review mode `checkpoint | full` for the
  reviewer envelope, and `:374-376` uses the same distinction in every report.
- `docs/README.md:98-100` requires new terms to go into the glossary.

Required correction: add a distinct **Review mode** entry for `checkpoint` and
`full`, retaining **Mode** for authority. This also makes the R-EVI envelope
correction in M2 use defined vocabulary.

## Mechanical verification

- Inline local-link check: **88 links across 17 active documents, 0 missing
  targets**.
- Fragment-link check: **0 local links with fragments** in those active
  documents.
- Historical records were excluded from link rewriting because
  `docs/README.md:96-97` deliberately preserves their pre-restructure paths.
- The built-in workflow fixtures were checked for `parts` and `driven`; neither
  appears in the four current built-ins. M9 concerns accepted definition syntax
  and the blanket portability claim, not a claim that those four fixtures use
  the extras.
- No design documents were edited during the review.

## Resolution (2026-12-28, documentation-update session)

All ten major and six minor findings were resolved in active documents; the
original findings above are retained as the audit record.

- **M1** — `20-format/10-format.md` now scopes the adopted Companion sections
  and enumerates this project's overrides for absent/unresolvable workflow,
  outside-enforce grants, failed deterministic rules, and overrides.
- **M2** — `10-requirements.md`, `10-port-guidance.md`, and the OpenCode
  implementation response now share the evidence completeness sources
  (`turnDiff` included) and the envelope fields `reviewMode`, `provenance`,
  `followUp`, and `noOp` with marker precedence.
- **M3** — `20-format/10-format.md` exempts ledger appends from the
  temporary-file/rename rule and specifies append crash recovery separately.
- **M4** — The glossary now matches R-OBS-3's identity formula; the OpenCode
  failed-capture response uses the window-start substitute hash.
- **M5** — The glossary's steering-budget reset now matches the requirements:
  a completed review with no counted repeat resets it.
- **M6** — The OpenCode response removes tolerant prose parsing from the end
  state; missing/invalid structured output follows the typed failure path.
- **M7** — C6 is required for every enabled mode and is listed in the
  automatic-advisory degradation row.
- **M8** — R-OBS-2 is scoped to automatic observation; manual review remains
  available when off and writes only its explicit checkpoint files.
- **M9** — The OpenCode format summary qualifies the implemented definition
  claim and records `parts`/`driven` as a definition-schema conformance gap.
- **M10** — The state-mutex row is an explicit interchange conformance gap
  with the supported boundary: sequential takeover only, no concurrent
  cooperating writers.
- **m1** — The pin reference points to format §2; the OpenCode extension gap
  points to its own requirement status notes.
- **m2** — Authority status is consistent as implemented operational guards;
  dates moved out of status labels in the authority and packaging documents.
- **m3** — R-OBS-1 and the glossary now carry the chore-turn exception,
  unknown-window rule, and explicit-review exception.
- **m4** — Four-part accepted limitations were added to the requirements for
  prompt provenance, unobserved shell writes, cooperative same-user inputs,
  and approval without C14; port guidance points to them.
- **m5** — "Playbook" was replaced with "workflow definition" in AGENTS and
  "definition cache" in the OpenCode implementation note.
- **m6** — The glossary now defines **Review mode** separately from **Mode**.
