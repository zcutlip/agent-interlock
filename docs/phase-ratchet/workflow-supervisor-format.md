# Workflow Supervisor — Workflow Format and Portability

Status: adopted design, 2026-12-28. This document states the portable format
contract and its design philosophy for this project. The normative schema is
the Companion workflow format version 1
(`docs/claude-port/docs/20-format/10-definition.md` and
`20-instance-and-ledger.md`); this document records the principles we adopt,
the rules our OpenCode implementation must obey, and where our implementation
deliberately differs. It is not a build gate record.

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
recorded by the pin (tier/path/hash). Our OpenCode project tier is
`.opencode/workflows/<name>.jsonc`, with built-ins shipped in the plugin's
`workflows/` directory and in code; that path choice is an adapter detail for
this host, while the definition objects themselves remain portable.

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
- Every state write is atomic (temporary file, flush, rename).
- The ledger is append-only; existing lines are never rewritten, including
  unknown kinds and extension fields. Before append, the ledger is verified
  (strict JSON, sequence numbers, previous-line hash, nonempty kind); a corrupt
  ledger fails closed and is only repaired by the user. A crash-cut final line
  is truncated and recorded.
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
  `x-claude-code-model` or `x-opencode-model`. The namespace prevents a
  harness-specific field from colliding with a future format field. Our
  harness short name is `opencode` (`x-opencode-...`).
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
  If only this engine uses it, put it in a harness-private record or file, not
  in a portable record or ledger entry. (3) Only when a value is tied to this
  harness and must travel with a portable record may it use `x-opencode-...`,
  and it must be documented here with why the first two do not fit.

This project writes no `x-opencode-` extension fields today. The reader rule
is mandatory: the current `readInstance` still rejects unknown fields instead
of ignoring and preserving them, so that is a conformance gap recorded for a
later implementation round, not current behavior.

## 5. OpenCode implementation status

What the OpenCode plugin implements now and where it deliberately differs from
the Companion format’s paths/records:

| Area | OpenCode implementation | Status / note |
| --- | --- | --- |
| Policy path | `.opencode/workflow.jsonc` | Adapter path divergence from `.workflow/policy.jsonc`; policy schema rejects unknown fields |
| Definition paths | `.opencode/workflows/<name>.jsonc`; package built-ins | Adapter path divergence; built-in definitions are portable data |
| Definition extras | `parts` (host role bindings) and stage `driven` fields accepted | Not in Companion format v1; definitions using them are not portable to another harness (candidate move to policy/adapter or a future portable field) |
| State root | `.opencode/workflow-state/`, self-ignored | Adapter path divergence; committed artifacts remain policy/definitions/contract only |
| Instance record | `instances/<id>/instance.json` | Required fields validated; unknown extension fields accepted and preserved are a conformance gap (currently rejected) |
| Ledger | `ledger.jsonl` with `seq`/`at`/`kind`/`prevHash` | Chain verified on append; unknown kinds and fields ignored/preserved; line bytes unchanged |
| State mutex | PID-file mutex (A8) | Divergence from the Companion `flock`; advisory mutual exclusion for this harness, not cross-harness lock semantics |
| Snapshots | Content-hash manifest plus blob copies | Divergence from git tree objects; portable record fields are harness-private here |
| Checkpoint IDs | `cp-` prefixed hash (contract §5) | Divergence from bare-hex ID; treated as opaque identifier |
| Reports | `report.md` prose | Structured `report.json` is a required adoption item; current prose parsing is a known gap |
| Extensions | No `x-opencode-` fields written | Ignoring unknown fields in instance records is a conformance gap (currently rejects them); ledger tolerates unknown fields/kinds |

Open implementation items tracked in `workflow-supervisor-opencode-implementation.md`
(extension-aware readers for remaining records, structured reports, git-object
snapshot capture, mutex compatibility, and portable record shapes) do not
invalidate the design rules above; they are the work of bringing this
implementation into fuller conformance.
