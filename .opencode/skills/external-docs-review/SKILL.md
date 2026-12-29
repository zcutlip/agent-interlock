---
name: external-docs-review
description: "Use when the Companion documentation submodule (docs/claude-port) changes, or when asked to review external/Companion doc updates. Diffs the old..new submodule range, triages changes into portable rules, engine/harness mechanics, or project/reference material, and updates the mapped project docs."
---

# External docs review

The Companion's complete document set is vendored at `docs/claude-port/docs/`.
It is design input, not our specification or implementation status. Keep the
whole collection; its harness-specific Claude Code docs are useful reference
even when they are not our choices.

## Procedure

1. **Find the range.** Compare the previous and current submodule commits
   (`git -C docs/claude-port log --oneline <old>..<new>`; for an uncommitted
   bump use `git diff --submodule=log -- docs/claude-port`, and for a committed
   bump inspect the submodule pointer in the parent commit). Read the changed
   files themselves — do not rely on a summary or diffstat alone.
2. **Triage every meaningful change:**
   - **Portable rules** → update `docs/10-requirements.md`,
     `docs/20-format/10-format.md`, or `docs/30-glossary.md` when the change
     alters what must hold across harnesses or adopted vocabulary.
   - **Engine or harness mechanics** → update
     `docs/50-engine/10-port-guidance.md`, or the OpenCode docs under
     `docs/60-harnesses/opencode/` when it changes the OpenCode response or
     proposed/current status. Do not copy their status as ours.
   - **Their project/history** (build order, open questions, name decisions,
     their Claude Code status) → normally no action; only record it if it
     reveals a transferable design input or correction.
   - **Their `90-reference/external-lessons.md`** mirrors our challenge log;
     our `docs/90-reference/10-challenges.md` is the source. Check for a
     missed mirror update rather than treating it as new authority.
3. **Apply doc-only edits.** Keep the layers honest: portable rules stay in
   10/20/30, mechanics in 50, OpenCode specifics in 60, planning in 70.
   Do not rewrite historical files under `docs/80-records/`. New terms adopted
   into our vocabulary go in the glossary; new documents register in the
   folder README and `docs/README.md`.
4. **Verify and report.** Run `git diff --check`; report what changed on our
   side, what was triaged as no-action, and any open question that needs the
   user. Do not change code in this skill; implementation gaps are recorded in
   the affected doc for a normal gated change.
