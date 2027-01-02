# Records

Historical build records: phase contracts, build plans, audits, gate verdicts,
repair and packaging records, and superseded suites. Nothing here specifies
current behavior. The files preserve their original wording and verdicts;
some cite paths from before the 2026-12-28 documentation restructure, and those
files now live in this folder.

## Phase contracts and plans

| Document | Read it for |
| --- | --- |
| [Background overview](workflow-supervisor.md) | The original project framing and early phase status. |
| [Phase 2 contract](workflow-supervisor-phase-2.md) | Observation contract, locked test baseline, and amendments A1–A3. |
| [Phase 3 contract](workflow-supervisor-phase-3.md) | Steering, routing model, and amendments. |
| [Phase 4 contract](workflow-supervisor-phase-4.md) | Deterministic gates, all amendments, and the completed increment record. |
| [Phase 4 plan](workflow-supervisor-phase-4-plan.md) | The accepted eleven-increment build plan and review ritual. |

## Audits and decision records

| Document | Read it for |
| --- | --- |
| [Gap audit](workflow-supervisor-gap-audit.md) | Comparison against the Companion design and settled positions. |
| [Phase 4 plan audit](workflow-supervisor-phase-4-plan-audit.md) | Independent review of the Phase 4 increment plan. |
| [Phase 4 independent audit](workflow-supervisor-phase-4-independent-audit.md) | Independent audit of the Phase 4 contract and settled positions. |
| [Phase 4 implementation audit](workflow-supervisor-phase-4-implementation-audit.md) | Post-implementation audit of the first bundled Phase 4 attempt. |
| [Documentation restructure audit](documentation-restructure-audit.md) | Consistency review of the portable requirements, format, glossary, engine, and harness documentation update. |
| [Requirements alignment review](workflow-supervisor-requirements-alignment-review.md) | Implementation handoff: verified requirement gaps, packaging readiness, and proposed increment sequence. |
| [Interlock rename](interlock-rename.md) | Product rename map, retained identifiers, locked-suite amendments, and live verification. |
| [Interlock rename review](interlock-rename-review.md) | Independent review of the rename, including authority-evidence and locked-amendment findings. |
| [Authority repair capture](workflow-supervisor-authority-repair-capture.md) | Authority review, repair decision, and acceptance criteria. |

## Increment gates

| Increment | Gate records |
| --- | --- |
| 1 — Definitions core | [RED](increment-1-red-gate.md) · [implementation](increment-1-implementation-gate.md) |
| 2 — Authoring and catalogue | [RED](increment-2-red-gate.md) · [implementation](increment-2-implementation-gate.md) |
| 3 — Instances, snapshots, ledger | [RED](increment-3-red-gate.md) · [implementation](increment-3-implementation-gate.md) |
| 4 — Transitions and deterministic rules | [RED](increment-4-red-gate.md) · [implementation](increment-4-implementation-gate.md) |
| 5 — Rule execution | [RED](increment-5-red-gate.md) · [implementation](increment-5-implementation-gate.md) |
| 6 — Informed advisory | [RED](increment-6-red-gate.md) · [implementation](increment-6-implementation-gate.md) |
| 7 — Review and approval primitives | [RED](increment-7-red-gate.md) · [implementation](increment-7-implementation-gate.md) |
| 8 — Locks | [RED](increment-8-red-gate.md) · [amendment](increment-8-amendment-gate.md) · [implementation](increment-8-implementation-gate.md) |
| 9 — Write log and chronology | [RED](increment-9-red-gate.md) · [amendment](increment-9-amendment-gate.md) · [implementation](increment-9-implementation-gate.md) |
| 10 — Core runtime wiring | [RED](increment-10-red-gate.md) · [implementation](increment-10-implementation-gate.md) |
| 11 — End-to-end live pass | [closing gate](increment-11-gate.md) |

## Repair, authority, and packaging records

| Document | Read it for |
| --- | --- |
| [Authority repair RED gate](authority-repair-red-gate.md) | RED suite review and resolutions for the authority repair increment. |
| [Authority repair implementation gate](authority-repair-implementation-gate.md) | Implementation gate verdict and minor findings. |
| [Authority repair live verification](authority-repair-live-verification.md) | Live-host verification of the authority repair surfaces. |
| [A35 fence gate](a35-fence-gate.md) | Live probe and correction of the write fence. |
| [Packaging Doctor contract](workflow-supervisor-packaging.md) | Packaging increment 1 specification, status, and verified host facts. |
| [Packaging Doctor RED gate](packaging-doctor-red-gate.md) | RED gate verdict for the Doctor command. |
| [Packaging Doctor implementation gate](packaging-doctor-implementation-gate.md) | Implementation gate verdict and resolution for the Doctor command. |
| [C6 RED gate](c6-red-gate.md) | Four-round RED gate verdicts, lock record, and amendment A1 for C6. |
| [C6 implementation gate](c6-implementation-gate.md) | Two-round implementation gate verdict and C6 delivery record. |
| [OBS-ISO RED gate](obs-iso-red-gate.md) | Three-round RED gate verdicts and lock record for OBS-ISO. |
| [OBS-ISO implementation gate](obs-iso-implementation-gate.md) | Implementation gate verdict and OBS-ISO delivery record. |
| [VIS-SLICE RED gate](vis-slice-red-gate.md) | Two-round RED gate verdicts and locked-suite hash for session/panel visibility. |
| [VIS-SLICE implementation gate](vis-slice-implementation-gate.md) | SUPPORTS_TRANSITION implementation verdict and live RPC/TUI evidence for VIS-SLICE. |

## Superseded suites

The retired first-attempt scaffold suites remain for reference only and are
outside the test runner:

- [definition.test.ts](superseded/definition.test.ts)
- [transition.test.ts](superseded/transition.test.ts)
