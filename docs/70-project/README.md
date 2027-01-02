# Project

Planning for the Interlock build. Planning notes here do not specify runtime
behavior; active increment contracts kept here (C6, OBS-ISO, and VIS-SLICE)
do, and code and tests may trace to them.

| Document | Read it for |
| --- | --- |
| [Packaging plan](10-packaging-plan.md) | The current packaging and publish plan, constraints, and open questions. |
| [Requirements alignment plan](20-requirements-alignment-plan.md) | The complete 68-requirement conformance inventory, statuses, evidence, and ordered increment map. |
| [C6 policy and state write denial contract](30-c6-policy-state-denial.md) | The first runtime repair increment: protected-path denial in every mode and failure path. |
| [OBS-ISO event and hook exception isolation contract](40-obs-iso-event-isolation.md) | The second runtime repair increment: isolate event dispatch, hooks, and fire-and-forget tasks with named incidents. |
| [Review interaction model](50-review-interaction-model.md) | Accepted contract for prevent/guide/decide lanes, quiescent review triggering, actionable-review retention, next-action visibility, and the increment sequence. |
| [VIS-SLICE panel and session visibility contract](60-vis-slice-panel-state.md) | The small read-only increment: session-filtered reports and existing stage/gate/wait display, before full STATE-VIS. |

Historical build plans, contracts, audits, and gate verdicts are preserved
under [Records](../80-records/README.md).
