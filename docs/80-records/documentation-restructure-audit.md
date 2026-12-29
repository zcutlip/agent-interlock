# Documentation restructure consistency review

Status: initial findings, claimed resolutions, and three follow-up reviews
recorded; no design corrections applied by the reviewer.

## Scope and verdict

The initial review covered the documentation change sequence beginning at
`8735051` and ending at `642c322`, the then-current active documents, and the
Companion sources behind the adopted requirements, format, and terminology.

The restructuring achieves the intended layering: portable requirements and
format are separate from engine guidance and OpenCode status; project planning,
historical records, and reference material have distinct roles. The initial
review recorded ten major and six minor issues for the documentation-update
session to resolve.

This is a documentation review, not a Phase 4 gate verdict. Major findings can
mislead an implementation or make a contract unsatisfiable; minor findings are
status, terminology, reference, or rigor defects.

The first follow-up review covered the correction set through `642dbe1`. It
found most initial corrections addressed, but did not accept the resolution:
nine major and two minor issues remained or were introduced. Findings F1–F9 and
f1–f2 below are the first follow-up verdict; the documentation-update session's
resolution claims are retained separately as claims, not as review outcomes.

The second follow-up review covered the correction set through `6652fae`. It
found two major and one minor issue remaining. Findings G1–G2 and g1 below are
the second follow-up verdict; the other first-follow-up findings appear
resolved.

The third follow-up review covered the correction set through `ecc1ce9`. It
found one major interoperability issue remaining. Finding H1 below is the
latest review verdict and explicitly disagrees with the documentation-update
session's independent no-findings claim.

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

## Claimed resolution (2026-12-28, documentation-update session)

The documentation-update session reported all ten major and six minor findings
resolved in active documents. The original findings and the session's
resolution claims are retained as the audit record; the follow-up review below
found the resolution incomplete.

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

## Follow-up review (2026-12-28, reviewer)

Verdict: **not ready to accept**. Most initial findings were addressed, but the
correction set through `642dbe1` leaves or introduces nine major and two minor
issues. References below describe the corrected documents, not the original
versions above.

### F1 — The named-section adoption includes the unadopted supervision axis

References:

- `docs/20-format/10-format.md:7-12` adopts Companion definition §§2–6 and
  instance-and-ledger §1.1–1.7.
- Companion `docs/claude-port/docs/20-format/10-definition.md:222-232`, inside
  adopted §3, defines the `supervision: attended | unattended` policy field and
  its validation.
- `docs/10-requirements.md:619-622` says the supervision setting and unattended
  behavior are not adopted or implemented.

Issue: adopting §§2–6 includes the exact policy field and validation rule that
the requirements exclude. The listed overrides do not mention §3.1, so a reader
cannot tell whether `supervision` is accepted or an unknown field.

Required correction: exclude §3.1 from the adopted sections, or add an explicit
override rejecting `supervision` until that axis is adopted. Keep the policy
schema and R-UNA status in agreement.

### F2 — C6 still does not cover the self-enable boundary or OpenCode's documented failure path

References:

- `docs/10-requirements.md:112-117` requires C6 for every enabled mode
  (`advisory` and above).
- `docs/10-requirements.md:174-176` says agents cannot enable, disable,
  upgrade, or downgrade their own supervision.
- The manual/on-demand degradation row at `docs/10-requirements.md:148-156`
  does not require C6.
- `docs/60-harnesses/opencode/20-authority-boundary.md:146-150` says the
  permission hook fails open on error.
- The requirement status table at
  `docs/60-harnesses/opencode/10-implementation.md:337-352` has no R-ACT-2/C6
  entry.

Issue: an off or policy-less project has no required C6 protection against an
agent writing the policy that enables its own supervision, despite R-ACT-2's
unqualified prohibition. The broadened requirement also makes the existing
OpenCode fail-open behavior relevant below `enforce`, but the harness document
does not record the resulting conformance or effective-mode consequence.

Required correction: either scope R-ACT-2 explicitly to enabled automatic
supervision, or require policy-write denial at the off/manual boundary too.
Then document whether OpenCode's fail-open path is permitted below `enforce`
or is a C6 gap, including what effective mode may be claimed.

### F3 — The off-mode manual-review file rule omits the required ledger entry

References:

- `docs/10-requirements.md:65-68`, `:169-173`, and `:236-241` say an explicit
  manual checkpoint records only its own checkpoint files.
- `docs/10-requirements.md:410-415` requires the append-only ledger to record
  every checkpoint.

Issue: `ledger.jsonl` is not a file inside the individual checkpoint directory.
The new wording can therefore be read as permitting a manual checkpoint while
forbidding the ledger entry R-LED-2 requires. Incidents for failed manual
checkpoints have the same ambiguity.

Required correction: state that manual review writes its checkpoint directory,
its ledger entry, and any applicable incident, but no automatic observer or
instance state. If off-mode manual checkpoints are intentionally exempt from
the ledger, state that exception in R-LED-2 instead.

### F4 — The chore-turn correction is imprecise and leaves its policy switch outside the active schema

References:

- `docs/10-requirements.md:231-235` and `docs/30-glossary.md:106` define a
  chore turn as writing no files and running only git-family commands.
- `docs/30-glossary.md:107` defines a no-op turn as one that changed no files
  and is reviewed claims-only.
- The actual classifier at
  `src/plugins/workflow-supervisor/routing.ts:62-69` requires at least one
  git-family shell command, with every other tool read-only; no shell commands
  is the no-op path.
- `src/plugins/workflow-supervisor/policy.ts:264-266` names the switch
  `reviewChoreTurns`; active documents do not name it. It appears only in the
  historical Phase 3 record.

Issue: “only git-family commands” does not exclude the zero-command case and
does not say whether read-only non-shell tools are allowed, so the chore and
no-op definitions overlap. The policy can re-enable chore review only through
a field that the active policy/schema documentation never defines, despite
strict unknown-field validation.

Required correction: use the classifier's full rule: no writes, at least one
git-family shell command, and every other tool read-only; no shell commands is
a no-op. Document `reviewChoreTurns` in the active policy schema with its type,
default, and harness/portable ownership, or choose and document a different
configuration mechanism.

### F5 — Local schema additions are presented as Companion mechanics and as a contract in an advisory document

References:

- `docs/50-engine/10-port-guidance.md:3-16` says the document captures
  Companion mechanics and is advisory, not a contract.
- `docs/50-engine/10-port-guidance.md:180-194` adds `reviewMode`, `provenance`,
  `followUp`, and `noOp` to the exact envelope keys.
- `docs/50-engine/10-port-guidance.md:258-267` adds `turnDiff` to the evidence
  record and says “Exact keys are contract.”
- Those four envelope field names and `turnDiff` do not appear in the vendored
  Companion engine documents.

Issue: the corrections satisfy R-EVI by changing the schema, but the document
does not distinguish Companion-source fields from this project's additions.
It also retains a direct status contradiction: an advisory, non-contract
document declares exact keys to be contract.

Required correction: list the Companion's original schema separately from the
project's R-EVI additions, cite the requirements as the additions' normative
source, and either move the resulting exact schema into a normative document
or describe it as an advisory example rather than “contract.”

### F6 — Turn diff still lacks artifact and truncation semantics

References:

- `docs/50-engine/10-port-guidance.md:258-267` adds “turn diff (optional;
  absent when turn evidence is unavailable)” without an artifact path,
  encoding, hash/byte metadata, or a truncation field.
- `docs/50-engine/10-port-guidance.md:268-270` gives limits only for working
  diff, prompt, and assistant text.
- R-OBS-5 in `docs/10-requirements.md` blocks review on truncated evidence;
  R-EVI-6 says limits are explicit but likewise names no turn-diff bound.

Issue: an implementation cannot determine how to store or hash the turn diff,
when `turnDiff` is false for unavailability versus truncation, or when a large
turn diff blocks review.

Required correction: specify the turn-diff artifact, record metadata,
completeness semantics, and size/truncation rule, including how it enters the
evidence hash. Otherwise remove turn diff from the required evidence sources
rather than leaving an exact-key contract with undefined behavior.

### F7 — OpenCode-specific guards leak into the portable accepted-limitation contract

References:

- `docs/10-requirements.md:600-608` names a private-server argument shape and
  a lexical CLI deny rule as the operational guards for C14 absence.
- `docs/10-requirements.md:3-6` declares the requirements harness-agnostic.
- The concrete mechanisms are OpenCode's `server-mode.ts` and `cli-guard.ts`,
  documented under `docs/60-harnesses/opencode/`.

Issue: the new four-part limitation correctly records the general C14 gap but
uses one harness's mitigations as if they were portable requirements. Other
harnesses need not have a private-server mode or an OpenCode CLI.

Required correction: keep the portable limitation mechanism-neutral and move
these concrete guards to the OpenCode authority/format notes. Alternatively,
mark them explicitly as non-normative OpenCode examples rather than part of
the portable rule.

### F8 — “Sequential takeover is supported” overstates the remaining conformance status

References:

- `docs/60-harnesses/opencode/10-implementation.md:318-321` calls sequential
  takeover the supported boundary.
- `docs/60-harnesses/opencode/10-implementation.md:351` repeats that OpenCode
  supports sequential takeover only.
- The same section at `:314-328` records unresolved instance-reader,
  structured-report, snapshot, and portable-record gaps.

Issue: the shared-mutex finding justifies ruling out concurrent cooperating
writers; it does not establish that sequential takeover works. Calling it
supported presents pending interoperability work as delivered behavior.

Required correction: state that concurrent cooperating writers are
unsupported, and that any sequential takeover remains subject to the other
listed conformance gaps. Claim sequential takeover only when the required
records and reader behavior actually support it.

### F9 — The path-divergence wording conflates location with data portability

References:

- `docs/60-harnesses/opencode/10-implementation.md:322-324` says the
  `.opencode/...` paths “do not make definitions or records portable” to a
  harness using Companion paths.
- The same document's table and implemented summary at `:288-309` describe
  built-in definitions and conformant v1 definitions as portable data.
- `docs/20-format/10-format.md` §2 leaves lookup roots to each harness while
  requiring the definition objects themselves to remain portable.

Issue: a definition's storage root controls discovery, not whether its data
shape is portable. The new sentence contradicts the format rule and the
nearby conformance qualification.

Required correction: say that a harness using different roots must be
configured to discover the files, while conformant definition and record
contents remain portable. Keep the separate `parts`/`driven` and record-shape
gaps as the actual portability limitations.

### f1 — The prose-parsing sentence still implies a permitted transitional fallback

References:

- `docs/60-harnesses/opencode/10-implementation.md:136-138` says missing or
  invalid structured output is never a prose verdict, then says tolerant
  prose parsing is “not an end-state fallback.”

Issue: the trailing qualifier implies that a transitional prose fallback may
remain, despite the absolute requirement and this project's clean-break
stance.

Required correction: delete the trailing clause or state explicitly that
prose parsing is prohibited during migration as well as in the end state.

### f2 — Review mode is defined too narrowly for explicit and contract-only reviews

References:

- `docs/30-glossary.md:115` defines `checkpoint` as the current turn's changes
  against the stage rubric.
- R-EVI-5 in `docs/10-requirements.md` defines `checkpoint` as current changes
  and permits an explicit review with no builder turn or stage rubric.

Issue: the glossary excludes an explicit current-tree review with no builder
turn and contract-only review with no active definition, both supported by
the requirements.

Required correction: define `checkpoint` as current changes against the
contract and the applicable stage rubric, rather than requiring a current
turn and a stage rubric in every case.

## Follow-up mechanical verification

- Inline local-link check: **89 links across 17 active documents, 0 missing
  targets**.
- The new `#2-definition-rules` link has a matching heading in
  `docs/20-format/10-format.md`.
- `git diff --check` passed for the correction set.
- The correction review covered ten modified files and made no design-document
  edits. This existing audit report is the only file changed for the follow-up
  record; no new report was created.

## Follow-up resolution (2026-12-28, documentation-update session)

The follow-up findings were addressed in the active documents; this section
records the resolution claim and does not change the reviewer's findings above.

- **F1** — `20-format/10-format.md` excludes Companion §3.1 from adoption and
  records `supervision` as a rejected unknown policy field until that axis is
  adopted.
- **F2** — C6 now covers the off/manual boundary and requires denial on a
  failed enforcing check; the manual degradation row includes C6; the OpenCode
  requirement-status table and authority-boundary note record the permission
  hook's fail-open path as a C6 conformance gap that cannot claim `enforce`.
- **F3** — Off-mode manual review now explicitly writes its checkpoint
  directory, ledger entry, and any applicable incident, with no automatic
  observer or instance state.
- **F4** — The chore-turn definition names the full classifier rule (no file
  writes, at least one git-family shell command, every other tool read-only;
  no shell commands is the no-op path), and `reviewChoreTurns` is documented in
  the active policy schema with its boolean type, false default, and
  adapter-level ownership.
- **F5** — `50-engine/10-port-guidance.md` separates the Companion-source
  envelope/evidence shapes from the project's R-EVI additions, cites the
  requirements as normative, and no longer calls exact keys a contract.
- **F6** — Turn diff was removed from the required evidence completeness
  sources (R-EVI-2) and from the port-guidance schema, eliminating the
  undefined artifact/truncation semantics.
- **F7** — The portable C14 accepted limitation is mechanism-neutral; concrete
  guards remain in the OpenCode harness documents.
- **F8** — OpenCode now states that concurrent cooperating writers are
  unsupported and sequential takeover is not yet supported while the other
  conformance gaps remain.
- **F9** — The path note states that `.opencode` roots change discovery, not
  data portability; conformant contents remain portable while gaps are the
  `parts`/`driven` fields, record shapes, and extension preservation.
- **f1** — Prose parsing for verdicts or findings is prohibited during
  migration and in the end state.
- **f2** — Review mode `checkpoint` now covers current working-tree changes
  against the contract and applicable rubric, including explicit and
  contract-only reviews.

## Second follow-up review (2026-12-29, reviewer)

Verdict: **2 major and 1 minor issue remain**. The other first-follow-up
findings appear resolved. References below describe the correction set through
`6652fae`.

### G1 — The new policy options are not registered in the adopted policy schema

References:

- `docs/10-requirements.md:183-192` defines `reviewChoreTurns` and `muteTitles`
  as adapter-level fields in the project policy.
- `docs/20-format/10-format.md:7-44` adopts the Companion policy bindings and
  enumerates local overrides without registering either option.
- R-FMT-5 requires an adapter's path or record-shape divergence not to make the
  shared policy unreadable to another format implementation; the extension
  mechanism in `docs/20-format/10-format.md` §4 covers state records and ledger
  entries, not policy fields.

Issue: the requirements place the options in the policy that teammates share,
but call them adapter-level and do not say how a reader following the adopted
strict policy schema should treat them. A reader that rejects unknown policy
fields can reject the shared policy. This is especially problematic for
`reviewChoreTurns`, whose behavior is specified by portable R-OBS-1 rather than
being OpenCode-only.

Required correction: either register the options as portable optional policy
fields in the adopted schema, including types and defaults, or move
harness-private options out of the shared policy and document that boundary.
Do not leave their interoperability to an unrecorded adapter convention.

### G2 — The C6 correction still withholds only `enforce` despite requiring C6 for every mode

References:

- `docs/10-requirements.md:112-120` requires C6 for `advisory` and above and at
  the off/manual boundary, and says a fail-open hook does not satisfy C6.
- `docs/10-requirements.md:247-252` makes C6 a prerequisite for explicit manual
  review as well.
- `docs/60-harnesses/opencode/20-authority-boundary.md:146-152` records a C6
  gap below `enforce` but withholds only C6 protection and the `enforce` mode.
- `docs/60-harnesses/opencode/10-implementation.md:344` likewise limits the
  stated consequence to `enforce`.

Issue: if the fail-open hook leaves C6 unsatisfied, the requirements rule out
automatic `advisory` and `steer`, and the manual-review path that now requires
C6, not only `enforce`. The OpenCode documents mention static host permission
rules as the primary guard but do not establish their coverage or failure
behavior, so they do not resolve the apparent contradiction.

Required correction: document how static host rules independently satisfy C6
for every mode and boundary, including off/manual and error paths. Otherwise,
mark automatic `advisory`/`steer` and C6-dependent manual review unavailable or
nonconforming as well as `enforce`.

### g1 — No-op classification still admits non-read-only non-shell tools by implication

References:

- `docs/10-requirements.md:244` says a turn with no shell commands takes the
  no-op path.
- `docs/30-glossary.md:107` says read-only non-shell tools may accompany a
  no-op, without requiring every such tool to be read-only.
- `src/plugins/workflow-supervisor/routing.ts:89-96` returns `work` for any
  non-read-only non-shell tool.

Issue: absence of shell commands is not sufficient for the actual no-op class.
The documents can classify a turn with non-read-only non-shell activity as
claims-only when the implementation correctly classifies it as work.

Required correction: require no file writes, no shell commands, and every
non-shell tool to be read-only for a no-op. Keep the separate unknown-window
rule unchanged.

## Second follow-up mechanical verification

- Inline local-link check: **92 links across 17 active documents, 0 missing
  targets**.
- `git diff --check` passed for the six-file correction set.
- The second follow-up made no design-document edits. This existing audit
  report is the only file changed for the new review record; no new report was
  created.

## Second follow-up resolution (2026-12-29, documentation-update session)

- **G1** — `20-format/10-format.md:45-51` registers `reviewChoreTurns` and `muteTitles` as optional portable policy fields with types and defaults; `10-requirements.md:183-192` matches and no longer calls them adapter-level.
- **G2** — `60-harnesses/opencode/20-authority-boundary.md:146-153` and `10-implementation.md:344` record C6 as unsatisfied in every mode, with automatic `advisory`/`steer` and C6-dependent manual review nonconforming as well as `enforce`.
- **g1** — `10-requirements.md:244-247` and `30-glossary.md:107` require no file writes, no shell commands, and all other tools read-only for a no-op; non-read-only non-shell tools are work.

Independent verification: `workflow-reviewer` returned `SUPPORTS_TRANSITION` with no findings; it matched the documents to the parser and classifier code and checked for new contradictions.

## Third follow-up review (2026-12-29, reviewer)

Verdict: **1 major issue remains**. G1's schema registration, G2's C6 status,
and g1's no-op classification are resolved. This review disagrees with the
independent no-findings claim above because the newly portable `muteTitles`
field still lacks portable matching semantics.

### H1 — `muteTitles` is portable in name but has no portable pattern semantics

References:

- `docs/10-requirements.md:187-190` and
  `docs/20-format/10-format.md:45-51` define `muteTitles` only as an array of
  nonempty session-title patterns that mutes matching sessions.
- Those are the only active-document definitions of the field's pattern
  language.
- `src/plugins/workflow-supervisor/policy.ts:273-289` implements
  case-sensitive, whole-title matching: `*` matches any run of characters,
  everything else is literal, and a missing or non-string title does not
  match.

Issue: “pattern” does not tell another harness whether matching is literal,
substring, regular-expression, or glob-based; whether it is anchored or
case-sensitive; or which wildcard syntax applies. Two conforming readers can
therefore mute different sessions from the same shared policy. Registering the
field in the schema solves acceptance, not interoperability of its behavior.

Required correction: specify the matching semantics in the requirements and
format. To match the current implementation, state that matching is
case-sensitive against the whole title, `*` matches any run of characters,
all other characters are literal, and a missing or non-string title does not
match. If those semantics are not intended to be portable, keep the field
harness-specific rather than declaring it a portable policy field.

## Third follow-up mechanical verification

- Inline local-link check: **92 links across 17 active documents, 0 missing
  targets**.
- `git diff --check` passed for the five-file correction set.
- The third follow-up made no design-document edits. This existing audit
  report is the only file changed for the new review record; no new report was
  created.

## Third follow-up resolution (2026-12-29, documentation-update session)

- **H1** — `10-requirements.md:187-194` and `20-format/10-format.md:45-55` now specify portable `muteTitles` matching: case-sensitive whole-title match, `*` matches any run of characters, all other characters literal, missing/non-string title does not match, any pattern mutes, empty list mutes nothing. This matches `titleMuted` in `src/plugins/workflow-supervisor/policy.ts:278-290`.

Independent verification: `workflow-reviewer` returned `SUPPORTS_TRANSITION` with no findings and matched the documented semantics to the implementation.
