# Packaging and publish plan

Status: paused after doctor pending runtime conformance repairs. Goal: Interlock
installs from a single published package with no companion files the consumer
maintains by hand. Packaging increment 1 (doctor) was implemented and gated on
2026-12-18 ([packaging record](../80-records/workflow-supervisor-packaging.md)).
The approved [requirements alignment sequence](20-requirements-alignment-plan.md)
resumes packaging with package layout and doctor-contract work after the
runtime repairs; the installer follows that, not the earlier installer-next
placement. Interim is machine-local symlinks (plugin dir + reviewer agent into
the live config); see project README.

## Constraints (verified, not assumed)

- The plugin API has no agent registration. `AgentEditor` exposes
  `list/get/default/update/remove` only — no `add` — so
  `agents/workflow-reviewer.md` cannot ship inside the package and
  self-register. It travels as data with a symlink step until the
  upstream API grows one.
- Permission rules are config by platform design. The workflow-state read
  allows ship as a documented snippet, never in code.
- Everything else already ships in the package: server, TUI, RPC, panel,
  commands (`ctx.command.transform` has a verified `editor.add`).

## Plan, modeled on oh-my-openagent

Precedent (their install doc, verified 2026-11-28): installer writes
companion config outside the package, bootstrap copies bundled agent
files into the host agents dir, and a `doctor` command verifies setup
instead of letting a skipped step fail silently.

- **Doctor first.** An `interlock-doctor` server command checking
  reviewer-agent resolution, single plugin registration, and state-dir
  readability. No filesystem mutation, testable here with the existing
  fake-client test pattern. A forgotten install step should fail
  visibly, not as an empty review.
- **Package layout and doctor contract before the installer.** Decide and test
  the actual package contents, then amend the doctor contract for install-time
  checks; the upload/install step follows that contract.
- **Installer last.** Automates the symlink step and prints the permissions
  snippet. Idempotent; safe to re-run.

## Open questions (deferred to publish time)

- Package scope name and whether to flatten `src/plugins/*/` to the
  package root (`prepack` copy vs. restructure).
- Upstream feature request for agent registration, which would collapse
  the companion file to zero.
