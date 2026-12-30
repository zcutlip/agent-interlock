# Interlock rename and locked-suite amendments

Status: applied 2026-12-29. User approved amendments to the three locked suites before any of them were edited. Existing historical records retain their original wording and hashes.

## Surface map

- Product identity: `Workflow Supervisor` / `workflow-supervisor` → `Interlock` / `interlock`; package metadata name → `interlock`.
- TUI commands: `/ws` → `/interlock`; `/ws-collab` → `/interlock-collab`; `/ws-mute` → `/interlock-mute`; `/ws-review` → `/interlock-review`; `/ws-start` → `/interlock-start`; `/ws-transition` → `/interlock-transition`.
- Footer: `ws:<mode>` / `ws:degraded` → `interlock:<mode>` / `interlock:degraded`.
- RPC namespace: `/api/rpc/workflow-supervisor/*` → `/api/rpc/interlock/*`; generic method and event names are unchanged.
- Tool namespace: `workflow.*` → `interlock.*`, producing `interlock.checkpoint` and `interlock.transition`.
- Host registration and keymap IDs: `local.workflow-supervisor*` → `local.interlock*`; panel contribution `workflow-supervisor.state` → `interlock.state`.
- Doctor: `workflow-doctor` → `interlock-doctor`; report prefix `Workflow supervisor doctor` → `Interlock doctor`.
- Debug log: `workflow-supervisor-debug.log` → `interlock-debug.log`.
- Product-attributed messages: `Workflow supervisor …` / `workflow supervisor: …` → `Interlock …` / `Interlock: …`.

## Locked amendments

### `src/plugins/workflow-supervisor/doctor.test.ts`

- Original wording: command `workflow-doctor`, registration ID `local.workflow-supervisor`, and report/event prefix `Workflow supervisor doctor`.
- New wording: command `interlock-doctor`, registration ID `local.interlock`, and report/event prefix `Interlock doctor`.
- Reason: these are user-facing command, registration, report, and event identities.
- Fresh SHA-256: `708d83eacd28d6394b426d26f1324b7b8652ad33795948288a23c3e4170a3f87`.

### `src/plugins/workflow-supervisor/authority.test.ts`

- Original wording: three CLI denials prefixed `workflow supervisor: the opencode CLI …` and one lock denial `workflow supervisor: locked:red-green-tests`.
- New wording: the same four denial texts prefixed `Interlock: `.
- Reason: permission-denial text is a user-facing product label.
- Fresh SHA-256: `91a2c52513ada72bc865a6877302c0e0d9a1a9797e733f878218d1a45197689b`.

### `src/plugins/workflow-supervisor/steering.test.ts`

- Original wording: checkpoint assertion `Workflow supervisor checkpoint cp-test`.
- New wording: checkpoint assertion `Interlock checkpoint cp-test`.
- Reason: the attributed checkpoint message is visible to the builder and names the product sender.
- Fresh SHA-256: `fe1ee0da9264280a7c3403a6829b67dd3e09a98d00137902b59b05c7b34a64b0`.

`routing.test.ts` was inspected and required no amendment.

## Verification

- Fresh full suite through the test subagent: **453 pass, 0 fail, 1,532 expect() calls, 24 files**, exit 0. This matches the `ec57a0d` baseline exactly.
- `git diff --check`: clean.
- Live host: OpenCode 2.7.0 in the existing disposable `authority-live/healthy-private` fixture, with no fixture edits.
  - Command palette and slash completion expose `/interlock`, `/interlock-collab`, `/interlock-mute`, `/interlock-review`, `/interlock-start`, `/interlock-transition`, and `/interlock-doctor`.
  - Footer renders `interlock:steer red`; the RPC-backed panel renders Interlock context and checkpoints.
  - `/interlock-doctor` reports all three checks passing, including registration as `local.interlock`.
  - Calling `interlock.checkpoint` produced explicit checkpoint `cp-be871d68531a8097222f463eec2ebafc22fac5584ac3be0b967122609948b0de` with `trigger: "explicit"`; it completed with `NOT_REQUESTED` and no findings.
  - A separate direct `opencode --standalone api` probe returned `rpc.unavailable` for the Interlock route; the TUI badge and panel nevertheless exercised that RPC successfully. No direct-CLI availability claim is made.

## Deliberately retained

- Source and test paths: `src/plugins/workflow-supervisor/` and `bun test src/plugins/workflow-supervisor`.
- Runtime paths: `.opencode/workflow.jsonc`, `.opencode/workflow-state/`, `.opencode/workflow-review/`, and `.opencode/workflows/`.
- Generic role vocabulary and functional names: “workflow supervisor”, `workflow-reviewer`, `/workflow-review`, `workflowStart` / `workflowTransition`, and the `workflow` policy field.
- Internal identifiers: `WorkflowSupervisorRpc`, `workflowSupervisor*` metadata, `workflowDoctor` metadata, and `local.workflow-supervisor.*` TUI storage keys.
- Historical records and the Companion submodule are unchanged.

## External pointers after the repository-directory rename (not modified)

- `~/.config/opencode/agents/workflow-reviewer.md` is a symlink to `../../../workflow-supervisor/src/agents/workflow-reviewer.md`; repoint it to `../../../interlock/src/agents/workflow-reviewer.md`. The parent `~/.config/opencode` is itself a symlink to `/Users/zach/Sync/Projects/src/opencode-config/src`.
- `~/.config/opencode/commands/workflow-review.md` is a regular file, byte-identical to the current `src/commands/workflow-review.md`; refresh the copy from the renamed checkout. Its basename is deliberately retained.
- Project-local plugin registrations using `/Users/zach/Sync/Projects/src/workflow-supervisor/src/plugins/workflow-supervisor` must change to `/Users/zach/Sync/Projects/src/interlock/src/plugins/workflow-supervisor`.
- The global `~/.config/opencode/opencode.jsonc` currently has no workflow-supervisor plugin entry, so there is no global plugin pointer to update.
- Scripts, keybindings, and callers using `/ws-*`, `workflow.checkpoint` / `workflow.transition`, `/api/rpc/workflow-supervisor/*`, or `workflow-doctor` must use the new names above.
- Gitignored `docs/assets/workflow-supervisor-*` branding inputs were not modified; rename/regenerate them separately if they are published.

## Independent review corrections (2026-12-29)

- **M1 resolved:** `docs/60-harnesses/opencode/20-authority-boundary.md` now preserves the pre-rename `/api/rpc/workflow-supervisor/*` routes actually measured on 2026-12-11, labels them as pre-rename evidence, and distinguishes the current `/api/rpc/interlock/*` namespace and its rename-era probe outcome. Current design references such as `/interlock-transition` remain renamed.
- **m1 resolved:** `docs/90-reference/10-challenges.md` now opens with `# Interlock — challenge log`; its historical content is unchanged.
- **M2 resolved — retrospective evidence, not pre-edit RED:** an `ec57a0d` source snapshot was materialized with `git archive`, then only the three amended test files were copied over it. Their SHA-256 hashes match the current amended files exactly (hashes above).
  - Pre-rename implementation + amended tests: **42 pass / 19 fail / 199 assertions; 61 tests across 3 files; exit 1**. Failure decomposition: **14 doctor** (one `interlock-doctor` versus `workflow-doctor` command-name mismatch, thirteen missing `interlock-doctor` command lookups returning `undefined`), **4 authority** (three CLI-denial prefix mismatches and one `Interlock: locked:red-green-tests` versus `workflow supervisor: locked:red-green-tests` mismatch), and **1 steering** (`Interlock checkpoint cp-test` versus `Workflow supervisor checkpoint cp-test`).
  - Current renamed implementation + amended tests: **453 pass / 0 fail / 1,532 assertions; 24 files; exit 0**, matching the `ec57a0d` baseline.
  - Raw evidence: `.opencode/workflow-review/interlock-retro-red.xml` and `.opencode/workflow-review/interlock-retro-green.xml`.
