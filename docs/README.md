# Documentation

The design documents for Interlock, a deterministic supervision
layer for coding-agent workflows. The implementation is in progress; the root
[README](../README.md) carries the current usability warning.

## How the documents fit

- **Requirements** ([`10-requirements.md`](10-requirements.md)) say what must
  exist, whatever agent harness runs it.
- **The format** ([`20-format/`](20-format/README.md)) states the portable
  workflow definition and runtime-record rules this project adopts and the
  limits of its interoperability.
- **Glossary** ([`30-glossary.md`](30-glossary.md)) is the vocabulary. Several
  terms have narrow meanings; skim it first and return to it as needed.
- **Engine** ([`50-engine/`](50-engine/README.md)) carries implementation
  mechanics and harness-port guidance that do not belong in the portable
  requirements. It is advisory, not a contract.
- **Harnesses** ([`60-harnesses/`](60-harnesses/README.md)) document how the
  requirements are met on a specific host. OpenCode is the current
  implementation.
- **Project** ([`70-project/`](70-project/README.md)) holds planning,
  requirements alignment, the C6, OBS-ISO, and VIS-SLICE increment contracts,
  the accepted review interaction model, and the packaging plan. Planning notes do not
  specify runtime behavior; active increment contracts do.
- **Records** ([`80-records/`](80-records/README.md)) preserve historical
  contracts, audits, gate verdicts, and decision records. They are evidence of
  how the project got here, not current specification.
- **Reference** ([`90-reference/`](90-reference/README.md)) holds transferable
  lessons and background material. Nothing there is a specification.

The numbers set reading and sort order and leave gaps for later additions.
Documents cite each other by name and section, not by number.

## Companion documents

`docs/claude-port/docs/` is the Companion project's complete document set,
vendored as a submodule for design input. Keep the whole collection and sync it
every few days or weekly; when the submodule moves, diff the old..new range and
triage changes:

1. portable requirements, format, or glossary changes that affect our
   [requirements](10-requirements.md), [format](20-format/README.md), or
   [glossary](30-glossary.md);
2. engine or host mechanics that inform our [port guidance](50-engine/10-port-guidance.md)
   or [OpenCode implementation](60-harnesses/opencode/10-implementation.md);
3. their project history or reference material that needs no action here.

Their harness-specific Claude Code documents are valuable reference even though
they are not our specification. Their statuses describe their implementation;
they do not describe ours. `90-reference/external-lessons.md` mirrors our
challenge log, so our [challenge log](90-reference/10-challenges.md) is the
source.

## Where to start

| If you are | Read, in this order |
| --- | --- |
| Implementing or porting a harness | [Requirements](10-requirements.md), the [format](20-format/README.md), the [glossary](30-glossary.md), then the [harness documents](60-harnesses/README.md) |
| Working on the OpenCode plugin | [Glossary](30-glossary.md), [requirements](10-requirements.md), the [OpenCode implementation](60-harnesses/opencode/10-implementation.md), the [authority boundary](60-harnesses/opencode/20-authority-boundary.md), and the [project plan](70-project/README.md) |
| Checking why a decision was made | The [glossary](30-glossary.md), the [challenge log](90-reference/10-challenges.md), and the relevant record under [records](80-records/README.md) |

## Contents

| Document | Read it for |
| --- | --- |
| [Requirements](10-requirements.md) | What must exist, independent of any harness: capabilities and requirements R-*. |
| [Format](20-format/README.md) | Portable workflow definitions, runtime records, extension rules, and compatibility limits. |
| [Glossary](30-glossary.md) | The project vocabulary and words to avoid. |
| [Engine](50-engine/README.md) | Implementation mechanics and harness-port guidance that are not contract requirements. |
| [Harnesses](60-harnesses/README.md) | Host-specific implementations, starting with OpenCode. |
| [Project](70-project/README.md) | Current planning: requirements alignment, C6, OBS-ISO, and VIS-SLICE contracts, accepted review interaction model, and packaging plan. |
| [Records](80-records/README.md) | Phase contracts, build plans, audits, gate verdicts, repair records, and superseded suites. |
| [Reference](90-reference/README.md) | The challenge log and transferable lessons. |

## Find it by question

| Question | Where |
| --- | --- |
| What does a term mean? | [Glossary](30-glossary.md) |
| What is the supervisor required to do? | [Requirements](10-requirements.md) |
| What is portable between harnesses? | [Format](20-format/README.md) |
| What are the shared vocabulary and wording rules? | [Glossary](30-glossary.md) |
| How does the OpenCode implementation map onto the requirements? | [OpenCode implementation](60-harnesses/opencode/10-implementation.md) |
| What limits does the OpenCode authority model have? | [Authority boundary](60-harnesses/opencode/20-authority-boundary.md) |
| What is the current packaging plan? | [Packaging plan](70-project/10-packaging-plan.md) |
| What lessons came from the build and live runs? | [Challenge log](90-reference/10-challenges.md) |
| What verdicts were recorded for an increment or repair? | [Records index](80-records/README.md) |
| What did an earlier phase specify? | [Records index](80-records/README.md) |

## Conventions

- Code and tests trace to R-* IDs from the requirements and to documents by
  name and section. When an implementation decision changes the design, update
  the affected document in the same change.
- Active documents open with a status line where they have one. Dates belong in
  the document text or history, not in the status label.
- Historical records preserve their original wording, including citations to
  paths from before the 2026-12-28 documentation restructure.
- New documents are listed in the README of their folder, and in the contents
  table above when they are new top-level documents. New terms go in the
  glossary.
- Answering a question should point at one of these documents; if no document
  answers it, that is a documentation gap.
