# Harnesses

How the [requirements](../10-requirements.md) are met on a specific agent
harness. Each harness has a folder of its own. OpenCode is the current
implementation.

| Harness | Documents |
| --- | --- |
| [OpenCode](opencode/README.md) | Implementation translation and status, authority-boundary measurements and candidate operational guards. |

The OpenCode documents, in reading order:

| Document | Read it for |
| --- | --- |
| [Implementation](opencode/10-implementation.md) | OpenCode-specific mapping of the requirements, current statuses and gaps, and workflow-format conformance status. |
| [Authority boundary](opencode/20-authority-boundary.md) | Measured authority limits, candidate operational guards, and remaining exposure in the OpenCode host. |

## Adding a harness

A new harness gets a folder beside `opencode/`, and no existing file or number
changes. Its documents should cover at least the places where the portable
format leaves a choice to the harness:

- **Roots.** The user config root and the built-in root.
- **User settings.** The fields of the settings file the harness reads.
- **Write interception.** How a write is checked before it takes effect, and
  what it cannot see.
- **Approval.** The surface the user's approval comes through, its guards, and
  its limits.
- **Unattended operation,** if the harness offers it.
- **Starting and reloading.** How the user starts and reloads an instance.
- **Records.** Any extension fields it adds, and where it falls short of
  reading another harness's records.
