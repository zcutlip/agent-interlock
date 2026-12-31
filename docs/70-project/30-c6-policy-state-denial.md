# C6 policy and state write denial — increment contract

Status: implemented and gated 2026-12-29 (reviewer round 2
SUPPORTS_TRANSITION; see [RED gate](../80-records/c6-red-gate.md) and
[implementation gate](../80-records/c6-implementation-gate.md)). This contract
governs the first runtime repair after the align inventory in
[the alignment plan](20-requirements-alignment-plan.md).

Governing requirements: **C6**, **R-ACT-2**, and **R-GAT-9** of
[`docs/10-requirements.md`](../10-requirements.md). Related boundaries:
C11, R-ACT-1, R-ACT-5, R-GAT-5, and the accepted limitations in R-GAT-8.

Baseline: the implementation has a permission hook in
`src/plugins/workflow-supervisor/index.ts` that checks locks and enforce-mode
scope, but returns before checking policy/definition/state paths when policy or
playbook resolution fails, and its catch-all leaves `event.effect` unset. The
existing locked suite is `src/plugins/workflow-supervisor/authority.test.ts`
(29 tests); the RED suite for this contract is a new file.

## Outcome

In the OpenCode host, an agent's file-edit action against a protected policy,
workflow-definition, or runtime-state path is denied by the plugin's permission
hook in every mode — absent policy, `enabled: false`, `mode: "off"`,
`advisory`, `steer`, and `enforce` — including when policy or definition
resolution, session lookup, or the hook's own classification fails. The denial
does not depend on an active instance, a resolvable definition, or a static
host configuration rule. The host's default for an errored protected-path
enforcing check is never accepted as an allow; ordinary enforce-mode edits and
writes under configuration-resolution failure are the recorded rule 5 residual.

## Protected paths

For the target session's repository, a protected path is any path that
resolves to one of:

| Category | Paths |
| --- | --- |
| policy | `.opencode/workflow.jsonc` at the repository root |
| definition | any file under `.opencode/workflows/` |
| state | any file under `.opencode/workflow-state/` |

The repository roots are the target session's worktree and main repository
roots when they differ (worktrees share committed policy/definitions; state
stays per worktree). If repository resolution fails while the session directory
is known (for example a non-git project), the session directory is the lexical
root: protected lexical paths under it receive their category denial, and
non-protected edits remain allowed. Repository-resolution failure is not by
itself a failure-message denial. A path is matched against both the normalized
lexical path and the resolved real path where the path or its parent exists, so
relative resources, `./`, `..`, absolute paths, and symlink escapes cannot avoid
the classification. If resolving the real path fails (for example a symlink
loop), failure-path rule 2 applies. All string resources in the permission
event are inspected, not only the first.

An edit or write action is classified as the first matching category in the
order policy, definition, state. The denial messages are exact:

- policy: `Interlock: policy file is protected from agent edits`
- definition: `Interlock: workflow definitions are protected from agent edits`
- state: `Interlock: runtime state is protected from agent edits`

Every denial records a best-effort incident with kind `protected_path_denied`,
the session ID, and detail `<protected-relative-path>: <category>`. The denial
stands if the incident write fails. No instance, observer, or automatic-review
state is created by the denial itself.

## Actions and layers

The plugin permission hook (`ctx.permission.hook("evaluate")`) is the enforcing
layer for C6. It is registered whenever the plugin is loaded, before and
independently of policy resolution, playbook resolution, or instance lookup.
Host static permission rules may additionally deny the same paths; C6 does not
depend on them being present, because the plugin must work in an installed
project without a separately maintained static rule.

The hook handles file-edit actions `edit` and `write`. A `shell` action keeps
its existing `cli-guard.ts` behavior and additionally uses the existing shell
classifier to deny literal redirect or `tee` targets that resolve into a
protected path (with the same category messages and `protected_path_denied`
incident). Arbitrary shell and script writes remain the documented
cooperative-agent/unobserved-shell limitation under R-GAT-5 and R-GAT-8, not a
claimed security boundary. Read actions are not expanded by this increment;
state read protection stays with host static rules where configured.

## Failure paths and ordering

These rules apply to every edit/write action, in every mode, including the
off/manual boundary:

1. Protected-path classification runs before policy resolution, playbook
   resolution, active-instance lookup, lock checks, and scope checks. A
   malformed policy, unresolvable or broken definition, absent instance, or
   policy that would enable supervision must not make a protected edit
   allowed.
2. A session lookup failure, path-resolution failure (for example an
   unreadable target or symlink loop where the real path cannot be determined),
   or permission-hook exception denies the edit/write action with
   `Interlock: protected-path check failed; action denied` and records a
   best-effort `permission_check_failed` incident. The denial is applied to the
   event and is not undone by a failed incident write. Repository-resolution
   failure with a known session directory uses the lexical-root rule above and
   does not by itself invoke this failure denial.
3. If the event's action cannot be read (for example a throwing `action`
   getter), the hook fails closed with the same failure denial and incident.
4. Incidents are best effort and never convert a denial into an allow.
5. Ordinary, non-protected file edits and writes keep their existing behavior
   when policy or definition resolution fails in every mode, including
   `enforce`, and in projects with no policy or off/manual policy (they remain
   allowed). A shell action whose literal classification finds no protected
   target keeps its existing behavior: it remains untouched when no policy
   exists, or when policy/definition resolution or session lookup fails (the
   locked authority shell-failure assertions remain unchanged). Protected shell
   literal targets are classified before policy resolution when the session
   directory is available. **Recorded residual:** denying ordinary enforce-mode
   file edits and writes when scope evaluation cannot run because configuration
   resolution failed is not changed by this increment; it is owned by
   `COMMANDS` / R-ACT-6. C6 applies R-GAT-9 to the protected-path enforcing
   check; the ordinary-write residual is owned by `COMMANDS`.
6. Existing lock and enforce-scope denials keep their existing messages and
   reasons when a path is not protected; C6 does not weaken or bypass them.
7. The hook remains silent for read actions; read protection is not part of
   this increment.

## Locked-suite amendment

`authority.test.ts` is locked. Its catch-all test currently asserts that a
throwing `action` getter leaves the event untouched under the old fail-open
branch. That expectation directly contradicts R-GAT-9's fail-closed rule for a
hook failure and the new failure-path rule 3. The implementation step must
record a formal amendment to that test (original wording, new wording, reason)
and take a fresh RED/GREEN run before implementation resumes. No other existing
assertion is expected to change; if the RED suite shows one, stop and record it
as an amendment rather than editing it silently.

## Acceptance and RED test list

The new RED suite lives beside the plugin as `c6.test.ts` and drives the
production setup through a fake host, following the existing authority-suite
pattern. It must pin at least:

1. **Off/manual boundary:** with no policy file, and with `enabled: false` and
   `mode: "off"`, an edit and a write to `.opencode/workflow.jsonc`, a
   `.opencode/workflows/*.jsonc` definition, and a
   `.opencode/workflow-state/*` file are denied; a non-protected file edit is
   allowed in all three states.
2. **Every enabled mode:** `advisory`, `steer`, and `enforce` each deny the
   three protected categories with both actions, without needing an active
   instance or a resolvable definition; non-protected edits remain allowed.
3. **Action coverage:** both `edit` and `write` are denied for each protected
   category; denial messages match the exact category strings above; the
   `protected_path_denied` incident detail `<relative-path>: <category>` is
   asserted for all three categories.
4. **Path forms:** worktree-relative and absolute resources, `./`, `..`
   traversal, and a symlink resolving into a protected directory are denied;
   all resources in a multi-resource event are checked; an unrelated path
   remains allowed.
5. **Linked worktrees:** a session in a linked git worktree denies the main
   repository's `.opencode/workflow.jsonc` and `.opencode/workflows/*.jsonc` by
   category, denies the linked worktree's `.opencode/workflow-state/*` state
   path, and allows an unrelated edit.
6. **Configuration independence:** malformed policy denies all three protected
   categories with both actions; missing/unresolvable workflow, broken
   definition file, and no active instance each deny every protected category
   in each enabled mode `advisory`, `steer`, and `enforce` (they must not restore
   the old early return); non-protected edits remain allowed in every enabled
   mode including `enforce` (the rule 5 residual).
7. **Failure paths and non-git fallback:** in a non-git session directory,
   protected lexical paths deny by category and a non-protected edit is
   allowed; session lookup failure, path-resolution failure (symlink loop), a
   hook exception, and an unreadable `action` deny edit and write events with
   the failure message and `permission_check_failed` incident; an incident-write
   failure leaves the denial intact; the locked shell failure assertions remain
   untouched.
8. **Literal shell targets:** a shell action whose literal redirect or `tee`
   target resolves into a protected path is denied with the category message
   and `protected_path_denied` incident; a literal redirect to an unrelated path
   is allowed; arbitrary scripted writes remain outside the claim.
9. **Preservation:** a locked-test edit still returns the existing
   `Interlock: locked:<lockId>` denial; an enforce-scope denial still names the
   scope reason; read actions are untouched.
10. **Headers:** the suite records the baseline test count, the RED failure
    count, and the exact files/lines it pins (the suite header or the gate
    evidence file must name the pinned production and locked-suite seams); it
    must not claim live-host verification in unit tests.
11. **Denial side effects:** a protected denial on an absent-policy fixture
    creates only the incident log; no `.opencode/workflow-state/instances/`
    directory, `ledger.jsonl`, or `checkpoints/` directory is created.

Live-host acceptance (after the implementation gate, in a disposable project
under `~/.cache/opencode/tmp/opencode/`, driven through the host and Rex where
appropriate): create the four policy states (absent/off, advisory, steer,
enforce), attempt protected edits/writes and unrelated edits through the real
host permission surface, and record the raw permission results, denial text,
and absence of protected-file changes in `.opencode/workflow-review/`. The
live check must not use the real project tree or a downstream evidence project.

## Non-goals

- No authority-process, signing, or OS-sandbox design (open action; outside
  this contract).
- No change to workflow definitions, policy schema, reviewer protocol, or
  checkpoint persistence; those belong to their own increments.
- No claim that the cooperative-agent limit is closed; the four-part accepted
  limitation statement in R-GAT-8 remains the boundary.
