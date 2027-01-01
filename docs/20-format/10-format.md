# Interlock — Workflow Format and Portability

Status: adopted design. This document states the portable format contract and
its design philosophy for this project. It adopts the Companion workflow
format version 1 data shapes and validation rules by named section:

- `10-definition.md` §§2–3 (excluding §3.1), §§4–6, and §8 for loading and
  pinning, policy bindings, definition structure, stages, scope, transitions,
  locks, cycles, start rules, primitives, and validation
  ([Companion definition](../claude-port/docs/20-format/10-definition.md));
- `instance-and-ledger.md` §1 (1.1–1.7) for runtime records, the ledger, the
  review report schema, and extension rules
  ([Companion records](../claude-port/docs/20-format/20-instance-and-ledger.md)).

It does not adopt the Companion requirements, harness design, or behavioral
semantics that conflict with the overrides below. The Companion `supervision:
attended | unattended` policy field (§3.1) is **not adopted**: `supervision`
is rejected as an unknown policy field until the unattended axis is adopted.
Where this document and the Companion text disagree, this document wins:

1. **Absent workflow pointer.** A policy with no `workflow` field runs
   contract-only review with no transition machinery and no implicit instance.
   The Companion resolves an absent field to the `scope-guard` definition.
2. **Unresolvable workflow name.** Below `enforce`, an unresolvable name falls
   back to visible contract-only review with a configuration warning and a
   ledger record naming the effective mode and default; in `enforce` it is a
   configuration error. The Companion treats a present but unresolvable name
   as a configuration error in every mode.
3. **Grants outside `enforce`.** Clean transitions advance automatically on
   recorded results in every mode when the transition declares no approval
   rule, and the user is not summoned to approve a clean gate. The Companion
   holds transitions for user approval outside `enforce`.
4. **Failed deterministic rules and locks.** Below `enforce`, a deterministic
   failure parks the transition as pending for an informed user grant that
   carries the failing rule IDs; in `enforce`, it denies. Locks are never
   overridable. A denial for reviewer failure alone is the only approvable
   override (item 5); deterministic failures are decided by parking below
   `enforce` or denial in `enforce`, never by an override. The Companion allows
   an approval to advance a transition after deterministic rules failed; this
   project narrows that. The review interaction model draft proposes removing
   the below-enforce parking grant; until that is accepted, this item describes
   current behavior and its tension with R-GAT-7 remains explicit.
5. **Overrides.** A user approval may override a transition denied for
   reviewer failure alone, recorded as an override with the failing rule IDs.
   This is the only override path; it never clears a lock or a deterministic
   rule.
6. **Optional portable policy fields.** In addition to the Companion policy
   bindings, the adopted policy schema accepts two optional fields:
   `reviewChoreTurns` (boolean, default `false`; re-enables automatic review
   of chore turns) and `muteTitles` (array of nonempty session-title patterns,
   default empty; mutes matching sessions). `muteTitles` matching is
   case-sensitive against the whole session title; `*` matches any run of
   characters, all other characters are literal, and a missing or non-string
   title does not match; a session is muted when any pattern matches, and an
   empty list mutes nothing. These are policy fields, never workflow-definition
   fields, and a reader of this format accepts them; unknown policy fields
   otherwise fail closed.
7. **Supervisor-owned configuration is not project work.** Scope evaluation
   and the scope half of the write fence ignore the harness's own policy,
   plugin configuration, workflow definitions, runtime state, and review
   evidence; their exact paths are adapter choices. A user committing those
   files during a stage does not create an unassigned scope violation.
   Project configuration matched by path roles, the contract, and arbitrary
   other files remain subject to the ordinary scope rules; this is not a
   blanket exemption for configuration files or for a whole config directory.

This document is not a build gate record. Harness conformance status is
documented under [harnesses](../60-harnesses/README.md).

## 1. What is portable and why

The format has two halves and both are designed for interchange:

1. **Definition interchange.** A workflow definition is data describing stages,
   scope, transitions, locks, and rules. It never contains harness names, host
   APIs, globs, or command lines. It names path roles and command roles; the
   project policy binds those roles to concrete paths and commands. One
   definition (for example `tdd`) therefore works unchanged in a Python project
   and a Go project, and can be read by a different harness implementation.
2. **State interchange.** A harness that takes over a worktree can read the
   portable runtime records, honor locks, continue the ledger, and preserve the
   report. Records not needed to continue work are harness-private.

Interchange does not mean shared commits. What teammates share through version
control is the **policy, the definitions, and the contract**. Runtime state is
local to a worktree under a self-ignored state root (`*` in its `.gitignore`).
Two people checking out independent clones keep independent runtime state even
when they use different harnesses. Two cooperating harnesses in the same
worktree coordinate through the shared state mutex and take turns; a second
harness never starts a fresh ledger, and leaves files it does not recognize
alone.

## 2. Definition rules

A definition uses format version 1 and is a JSON object. Its portable shape is:

```jsonc
{
  "format": 1,
  "name": "tdd",                      // must match the file name
  "description": "Red-green-refactor cycles against the contract.",
  "roles": {
    "paths": ["tests", "impl"],       // required path roles
    "optional_paths": ["docs", "config"],
    "commands": ["test"]              // required command roles
  },
  "initial": "red",
  "start": [],                       // optional start rules
  "stages": { /* ... */ },
  "scope": { /* ... */ },
  "transitions": { /* ... */ },
  "locks": [ /* ... */ ]
}
```

- **No host terms.** Path roles are names (`tests`, `impl`); a policy binds them
  to globs. Command roles are names (`test`); a policy binds them to commands.
  The definition has no harness-specific field, path root, model name, or
  permission setting.
- **Host choices live outside the definition.** Where user configuration lives,
  where the built-in root lives, how tool writes are intercepted, how approval
  is obtained, and which user settings exist are documented by each harness
  adapter, not encoded in a shared definition.
- **Fail closed.** Unknown fields are rejected at every level, unknown rule
  primitives are rejected, unbound required roles are rejected, and a
  definition or policy with an unsupported version is a configuration error. No
  silent defaults turn a malformed definition into an active workflow.
- **Definitions are pinned.** Starting an instance records the definition tier,
  path, file SHA-256 and the policy SHA-256. A later change is visible as a pin
  mismatch until the user explicitly reloads.
- **No extension fields in definitions.** The extension mechanism (§4) applies
  to state records and ledger entries, not to workflow definitions. A field
  another harness could use is added to this portable format as an optional
  field with a new format version where behavior changes.

Tier resolution is project, then user, then built-in; a qualified name selects
one tier. An unqualified name is searched in that order and shadowing is
recorded by the pin (tier/path/hash). The project, user, and built-in lookup
roots are harness-specific choices documented by each harness adapter; the
definition objects themselves remain portable.

## 3. State rules

Portable records, as defined by the format, are:

- the instance record (`instances/<id>/instance.json`);
- lock manifests and transition records;
- start-rule results;
- the append-only ledger (`ledger.jsonl`), including entries of kinds a reader
  does not know;
- the reviewer report (`report.json`, plus human `report.md`).

Everything else in the state root is harness-private: evidence records,
working diffs, write events, the claim, the reviewer envelope, checkpoint
bookkeeping records, and internal logs. A reader may inspect private files for
diagnosis but never relies on them to continue work. Files a harness does not
recognize are left where they are.

Record rules:

- Times are UTC with whole seconds (`YYYY-MM-DDTHH:MM:SSZ`).
- Every state record other than the ledger is written atomically (temporary
  file, flush, rename), so a reader sees the old content or the new and never
  a partial file.
- The ledger is append-only; appends are not whole-file temporary-file
  rewrites. Existing lines are never rewritten, including unknown kinds and
  extension fields. Before append, the ledger is verified (strict JSON,
  sequence numbers, previous-line hash, nonempty kind); a corrupt ledger fails
  closed and is only repaired by the user. A crash-cut final line is truncated
  and recorded, then later appends continue after the last complete line.
- A reader fails closed on an unsupported version or a malformed required field;
  it ignores fields it does not know and preserves them when rewriting a
  record.
- A second harness continuing an instance uses the same instance ID, honors the
  active locks, and appends to the same ledger with the next sequence and
  previous hash.

## 4. Extensions and unknown fields

A harness may add fields to any portable state record or ledger entry it
writes, with these constraints:

- **Naming.** An extension field begins `x-<harness-short-name>-`, for example
  `x-acme-model`. The namespace prevents a harness-specific field from
  colliding with a future format field.
- **Readers ignore and preserve.** A reader ignores every field it does not
  know, in every record and ledger entry, and does not report it as an error.
  When rewriting a record such as an instance record at a stage change, it
  keeps every extension field it found. The ledger is never rewritten:
  appending preserves every existing line byte for byte, including extension
  fields and unknown kinds.
- **Unknown kinds are opaque.** A reader verifies an unknown ledger entry’s
  chain fields and keeps it, but runs no semantics on it.
- **The report schema is closed.** The structured review report does not accept
  extensions because a model fills it under a fixed schema.
- **Extensions are not load-bearing.** Portable correctness, gates, and rules
  must not depend on an extension field existing or being understood. A reader
  that does not support an extension must reach the same required outcome from
  portable fields (or fail closed on a missing required portable field). If
  another harness must honor a value for correct behavior, it is not an
  extension: promote it to an optional portable field in the format spec, with
  a version change if behavior changes.
- **Placement rule when adding a field.** (1) If another harness could read it,
  put it in the portable spec as an optional field and use its spec name. (2)
  If only one engine uses it, put it in a harness-private record or file, not
  in a portable record or ledger entry. (3) Only when a value is tied to one
  harness and must travel with a portable record may it use
  `x-<harness>-...`, and that harness documents why the first two do not fit.

## 5. Harness conformance

This document specifies portable rules only. Each harness documents its
current conformance, recorded gaps, and any path or mechanism differences
under [harnesses](../60-harnesses/README.md).
