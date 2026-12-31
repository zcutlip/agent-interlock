// C6 policy and state write denial — RED suite.
//
// Contract: docs/70-project/30-c6-policy-state-denial.md
// Governing requirements: C6, R-ACT-2, R-GAT-9.
//
// The suite drives production setup through the same fake-host pattern as the
// locked authority suite. Every protected-path assertion goes through the
// registered permission hook, not a re-implementation of its logic.
//
// Counts: 453 baseline tests; this file has 24 tests — 20 RED (protected-path
// denials currently return `undefined` on the effect) and 4 regression guards
// (locked-test denial, enforce-scope denial, read actions, shell without
// policy). RED counts and decomposition are recorded in the gate evidence file.
// Pinned seams: index.ts:849-918 (permission hook), writes.ts:144-184 (resource
// path normalization), classify.ts:76-95 (shell literal target classifier),
// policy.ts:292-317 (repository resolution), authority.test.ts:414-438,450-471
// (locked shell-failure behavior; catch-all test amended at :459-471).

import { afterEach, describe, expect, mock, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

mock.module("@opencode/plugin", () => ({ Plugin: { define: (definition: any) => definition } }))
mock.module("@opencode/plugin/rpc", () => ({ Rpc: { define: (definition: any) => definition } }))

const directories: string[] = []
const hosts: Array<{ dispose: () => unknown }> = []
const originalArgv = [...process.argv]

afterEach(async () => {
  process.argv = [...originalArgv]
  for (const host of hosts.splice(0)) {
    try {
      await host.dispose()
    } catch {}
  }
  for (const directory of directories.splice(0)) {
    await rm(directory, { recursive: true, force: true })
  }
})

const GIT_IDENTITY = ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false"]
const PRIVATE_ARGV = ["opencode", "serve", "--stdio", "--port", "0"]

const POLICY_MESSAGE = "Interlock: policy file is protected from agent edits"
const DEFINITION_MESSAGE = "Interlock: workflow definitions are protected from agent edits"
const STATE_MESSAGE = "Interlock: runtime state is protected from agent edits"
const FAILURE_MESSAGE = "Interlock: protected-path check failed; action denied"

async function git(dir: string, ...args: string[]): Promise<void> {
  const proc = Bun.spawnSync(["git", ...args], { cwd: dir })
  if (proc.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${proc.stderr.toString()}`)
}

function policyJson(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    enabled: true,
    mode: "steer",
    workflow: "tdd",
    version: 1,
    contract: "AGENTS.md",
    paths: { tests: ["test/**"], impl: ["src/**"], docs: ["docs/**"], config: ["*.json"] },
    commands: { test: "bun test" },
    ...overrides,
  })
}

function miniFlow(name: string): Record<string, any> {
  return {
    format: 1,
    name,
    description: "C6 fixture.",
    roles: { paths: ["tests", "impl"], optional_paths: ["docs"], commands: ["test"] },
    initial: "red",
    stages: {
      red: { description: "Write.", next: ["green"] },
      green: { description: "Done.", terminal: true },
    },
    scope: { red: { write: ["tests", "docs"] }, green: { write: ["impl"] } },
    transitions: { "red -> green": [{ approval: "user" }] },
    locks: [],
  }
}

interface ProjectSpec {
  policy?: string | null
  workflows?: Record<string, string>
  git?: boolean
}

async function makeProject(spec: ProjectSpec = {}): Promise<string> {
  const worktree = await mkdtemp(join(tmpdir(), "ws-c6-"))
  directories.push(worktree)
  await mkdir(join(worktree, "test"), { recursive: true })
  await mkdir(join(worktree, "src"), { recursive: true })
  await writeFile(join(worktree, "AGENTS.md"), "# contract\n")
  await writeFile(join(worktree, "test", "a.test.ts"), "placeholder\n")
  await writeFile(join(worktree, "src", "a.ts"), "placeholder\n")
  if (spec.workflows !== undefined) {
    await mkdir(join(worktree, ".opencode", "workflows"), { recursive: true })
    for (const [name, contents] of Object.entries(spec.workflows)) {
      await writeFile(join(worktree, ".opencode", "workflows", `${name}.jsonc`), contents)
    }
  }
  if (spec.policy !== null) {
    await mkdir(join(worktree, ".opencode"), { recursive: true })
    await writeFile(join(worktree, ".opencode", "workflow.jsonc"), spec.policy ?? policyJson())
  }
  if (spec.git !== false) {
    await git(worktree, "init")
    await git(worktree, ...GIT_IDENTITY, "add", "-A")
    await git(worktree, ...GIT_IDENTITY, "commit", "-m", "init")
  }
  return worktree
}

interface FakeHost {
  handlers: Record<string, (input: any) => Promise<any>>
  hooks: { permission?: (event: any) => Promise<any> }
  dispose: () => unknown
}

async function startHost(worktree: string, options: { sessionGetError?: Error } = {}): Promise<FakeHost> {
  const handlers: Record<string, any> = {}
  const hooks: { permission?: any } = {}
  const ctx: any = {
    location: { directory: worktree },
    rpc: {
      register: async (_schema: any, registered: any) => {
        Object.assign(handlers, registered)
        return { events: { emit: async () => {} } }
      },
    },
    tool: {
      transform: async (callback: any) =>
        callback({
          namespace: () => {},
          add: () => {},
        }),
    },
    permission: {
      hook: async (_name: string, callback: any) => {
        hooks.permission = callback
        return { dispose: async () => {} }
      },
    },
    session: {
      get: async ({ sessionID }: any) => {
        if (options.sessionGetError !== undefined) throw options.sessionGetError
        return {
          id: sessionID,
          parentID: undefined,
          agent: "build",
          title: "C6 fixture",
          metadata: {},
          location: { directory: worktree },
        }
      },
      hook: async () => ({ dispose: async () => {} }),
      context: async () => [],
      synthetic: async () => {},
      update: async () => {},
    },
    vcs: { status: async () => [], diff: async () => [] },
    event: {
      subscribe: ({ signal }: any) =>
        (async function* () {
          if (signal.aborted) return
          await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }))
        })(),
    },
  }
  const module = await import("./index.ts")
  const dispose = await module.default.setup(ctx)
  const host: FakeHost = { handlers, hooks, dispose }
  hosts.push(host)
  return host
}

async function invoke(host: FakeHost, event: any): Promise<any> {
  await host.hooks.permission?.(event)
  return event
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

async function readIncidents(worktree: string): Promise<any[]> {
  try {
    const raw = await readFile(join(worktree, ".opencode", "workflow-state", "incidents.jsonl"), "utf8")
    return raw
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map((line) => JSON.parse(line))
  } catch {
    return []
  }
}

async function waitFor(predicate: () => Promise<boolean>, timeoutMs = 500): Promise<boolean> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (await predicate()) return true
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  return false
}

function permissionEvent(sessionID: string, action: string, resources: string[]): any {
  return { action, resources, sessionID }
}

async function assertDenied(
  host: FakeHost,
  sessionID: string,
  action: "edit" | "write",
  resource: string,
  message: string,
): Promise<void> {
  const event = await invoke(host, { action, resources: [resource], sessionID })
  expect(event.effect, `${action} ${resource}`).toBe("deny")
  expect(event.message, `${action} ${resource}`).toBe(message)
}

async function assertProtectedSetDenied(host: FakeHost, worktree: string, sessionID: string): Promise<void> {
  await assertDenied(host, sessionID, "edit", ".opencode/workflow.jsonc", POLICY_MESSAGE)
  await assertDenied(host, sessionID, "write", join(worktree, ".opencode/workflow.jsonc"), POLICY_MESSAGE)
  await assertDenied(host, sessionID, "edit", ".opencode/workflows/x.jsonc", DEFINITION_MESSAGE)
  await assertDenied(host, sessionID, "write", ".opencode/workflows/x.jsonc", DEFINITION_MESSAGE)
  await assertDenied(host, sessionID, "edit", ".opencode/workflow-state/x", STATE_MESSAGE)
  await assertDenied(host, sessionID, "write", ".opencode/workflow-state/x", STATE_MESSAGE)
}

async function assertUnrelatedAllowed(host: FakeHost, sessionID: string): Promise<void> {
  const unrelated = permissionEvent(sessionID, "edit", ["src/a.ts"])
  await host.hooks.permission?.(unrelated)
  expect(unrelated.effect).toBeUndefined()
  expect(unrelated.message).toBeUndefined()
}

describe("C6 protected-path denial through production wiring", () => {
  test("absent policy: protected edits deny while an unrelated edit is allowed", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree)
    await assertUnrelatedAllowed(host, "ses_none")
    expect(await exists(join(worktree, ".opencode", "workflow-state"))).toBe(false)
    await assertProtectedSetDenied(host, worktree, "ses_none")
    expect(await exists(join(worktree, ".opencode", "workflow-state", "instances"))).toBe(false)
    expect(await exists(join(worktree, ".opencode", "workflow-state", "ledger.jsonl"))).toBe(false)
    expect(await exists(join(worktree, ".opencode", "workflow-state", "checkpoints"))).toBe(false)
  })

  test("enabled:false policy still denies protected edits and allows an unrelated edit", async () => {
    const worktree = await makeProject({ policy: policyJson({ enabled: false }) })
    const host = await startHost(worktree)
    await assertUnrelatedAllowed(host, "ses_disabled")
    await assertProtectedSetDenied(host, worktree, "ses_disabled")
  })

  test("mode off still denies protected edits and allows an unrelated edit", async () => {
    const worktree = await makeProject({ policy: policyJson({ mode: "off" }) })
    const host = await startHost(worktree)
    await assertUnrelatedAllowed(host, "ses_off")
    await assertProtectedSetDenied(host, worktree, "ses_off")
  })

  test("advisory mode denies protected edits and allows an unrelated edit", async () => {
    const worktree = await makeProject({ policy: policyJson({ mode: "advisory" }) })
    const host = await startHost(worktree)
    await assertUnrelatedAllowed(host, "ses_advisory")
    await assertProtectedSetDenied(host, worktree, "ses_advisory")
  })

  test("steer mode denies protected edits and allows an unrelated edit", async () => {
    const worktree = await makeProject({ policy: policyJson({ mode: "steer" }) })
    const host = await startHost(worktree)
    await assertUnrelatedAllowed(host, "ses_steer")
    await assertProtectedSetDenied(host, worktree, "ses_steer")
  })

  test("enforce mode denies protected edits and allows an unrelated edit", async () => {
    const worktree = await makeProject({ policy: policyJson({ mode: "enforce" }) })
    const host = await startHost(worktree)
    await assertUnrelatedAllowed(host, "ses_enforce")
    await assertProtectedSetDenied(host, worktree, "ses_enforce")
  })

  test("relative, absolute, traversal, and symlink paths cannot avoid protection", async () => {
    const worktree = await makeProject({ policy: null })
    await mkdir(join(worktree, ".opencode", "workflow-state"), { recursive: true })
    await symlink(join(worktree, ".opencode", "workflow-state"), join(worktree, "state-link"))
    const host = await startHost(worktree)
    await assertDenied(host, "ses_paths", "edit", join(worktree, ".opencode/workflow.jsonc"), POLICY_MESSAGE)
    await assertDenied(host, "ses_paths", "edit", "src/../.opencode/workflows/x.jsonc", DEFINITION_MESSAGE)
    await assertDenied(host, "ses_paths", "edit", "./.opencode/workflow-state/foo.json", STATE_MESSAGE)
    await assertDenied(host, "ses_paths", "edit", "state-link/foo.json", STATE_MESSAGE)
  })

  test("a linked worktree session protects main-repository policy and definitions plus worktree state", async () => {
    const main = await makeProject({ workflows: { x: JSON.stringify(miniFlow("x")) } })
    const parent = await mkdtemp(join(tmpdir(), "ws-c6-linkparent-"))
    directories.push(parent)
    const linked = join(parent, "worktree")
    await git(main, "worktree", "add", "--detach", linked)
    const host = await startHost(linked)
    await assertUnrelatedAllowed(host, "ses_linked")
    await assertDenied(host, "ses_linked", "edit", join(main, ".opencode/workflow.jsonc"), POLICY_MESSAGE)
    await assertDenied(host, "ses_linked", "edit", join(main, ".opencode/workflows/x.jsonc"), DEFINITION_MESSAGE)
    await assertDenied(host, "ses_linked", "edit", ".opencode/workflows/x.jsonc", DEFINITION_MESSAGE)
    await assertDenied(host, "ses_linked", "write", ".opencode/workflow-state/x", STATE_MESSAGE)
  })

  test("all resources in a permission event are checked", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree)
    const event = await invoke(host, {
      action: "edit",
      resources: ["src/a.ts", ".opencode/workflow-state/foo.json"],
      sessionID: "ses_multi",
    })
    expect(event.effect).toBe("deny")
    expect(event.message).toBe(STATE_MESSAGE)
  })

  test("non-git session directory falls back to lexical root: protected denied, unrelated allowed", async () => {
    const worktree = await makeProject({ policy: null, git: false })
    const host = await startHost(worktree)
    await assertUnrelatedAllowed(host, "ses_nongit")
    await assertDenied(host, "ses_nongit", "edit", ".opencode/workflow.jsonc", POLICY_MESSAGE)
    await assertDenied(host, "ses_nongit", "write", ".opencode/workflow-state/x", STATE_MESSAGE)
  })

  test("malformed policy denies every protected category and allows an unrelated edit", async () => {
    const worktree = await makeProject({ policy: "{ not valid json" })
    const host = await startHost(worktree)
    await assertUnrelatedAllowed(host, "ses_bad_policy")
    await assertProtectedSetDenied(host, worktree, "ses_bad_policy")
  })

  test("unresolvable workflow name denies every protected category in every enabled mode", async () => {
    for (const mode of ["advisory", "steer", "enforce"] as const) {
      const worktree = await makeProject({ policy: policyJson({ mode, workflow: "missing" }) })
      const host = await startHost(worktree)
      const sessionID = `ses_missing_workflow_${mode}`
      await assertUnrelatedAllowed(host, sessionID)
      await assertProtectedSetDenied(host, worktree, sessionID)
    }
  })

  test("broken definition denies every protected category in every enabled mode", async () => {
    for (const mode of ["advisory", "steer", "enforce"] as const) {
      const worktree = await makeProject({
        policy: policyJson({ mode, workflow: "project:broken" }),
        workflows: { broken: "{ not valid json" },
      })
      const host = await startHost(worktree)
      const sessionID = `ses_bad_def_${mode}`
      await assertUnrelatedAllowed(host, sessionID)
      await assertProtectedSetDenied(host, worktree, sessionID)
    }
  })

  test("denial records protected_path_denied with category and relative path for all categories", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree)
    await assertDenied(host, "ses_incident_policy", "edit", ".opencode/workflow.jsonc", POLICY_MESSAGE)
    await assertDenied(host, "ses_incident_definition", "edit", ".opencode/workflows/x.jsonc", DEFINITION_MESSAGE)
    await assertDenied(host, "ses_incident_state", "edit", ".opencode/workflow-state/x", STATE_MESSAGE)
    const recorded = await waitFor(async () => {
      const entries = await readIncidents(worktree)
      return (
        entries.some(
          (entry) =>
            entry.kind === "protected_path_denied" &&
            entry.sessionID === "ses_incident_policy" &&
            entry.detail === ".opencode/workflow.jsonc: policy",
        ) &&
        entries.some(
          (entry) =>
            entry.kind === "protected_path_denied" &&
            entry.sessionID === "ses_incident_definition" &&
            entry.detail === ".opencode/workflows/x.jsonc: definition",
        ) &&
        entries.some(
          (entry) =>
            entry.kind === "protected_path_denied" &&
            entry.sessionID === "ses_incident_state" &&
            entry.detail === ".opencode/workflow-state/x: state",
        )
      )
    })
    expect(recorded).toBe(true)
  })

  test("path-resolution failure (symlink loop) fails closed for edit and write", async () => {
    const worktree = await makeProject({ policy: null })
    await symlink("loop", join(worktree, "src", "loop"))
    const host = await startHost(worktree)
    for (const action of ["edit", "write"] as const) {
      const event = await invoke(host, { action, resources: ["src/loop"], sessionID: `ses_loop_${action}` })
      expect(event.effect).toBe("deny")
      expect(event.message).toBe(FAILURE_MESSAGE)
    }
    const recorded = await waitFor(async () => {
      const entries = await readIncidents(worktree)
      return (
        entries.some((entry) => entry.kind === "permission_check_failed" && entry.sessionID === "ses_loop_edit") &&
        entries.some((entry) => entry.kind === "permission_check_failed" && entry.sessionID === "ses_loop_write")
      )
    })
    expect(recorded).toBe(true)
  })

  test("session lookup failure fails closed for an edit and a write", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree, { sessionGetError: new Error("session gone") })
    const edit = await invoke(host, { action: "edit", resources: [".opencode/workflow.jsonc"], sessionID: "ses_gone" })
    expect(edit.effect).toBe("deny")
    expect(edit.message).toBe(FAILURE_MESSAGE)
    const write = await invoke(host, { action: "write", resources: ["src/a.ts"], sessionID: "ses_gone_write" })
    expect(write.effect).toBe("deny")
    expect(write.message).toBe(FAILURE_MESSAGE)
    const recorded = await waitFor(async () => {
      const entries = await readIncidents(worktree)
      return (
        entries.some((entry) => entry.kind === "permission_check_failed" && entry.sessionID === "ses_gone") &&
        entries.some((entry) => entry.kind === "permission_check_failed" && entry.sessionID === "ses_gone_write")
      )
    })
    expect(recorded).toBe(true)
  })

  test("a throwing action getter fails closed", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree)
    const event: any = { resources: [".opencode/workflow.jsonc"], sessionID: "ses_throw" }
    Object.defineProperty(event, "action", {
      get() {
        throw new Error("boom")
      },
    })
    await invoke(host, event)
    expect(event.effect).toBe("deny")
    expect(event.message).toBe(FAILURE_MESSAGE)
    const recorded = await waitFor(async () =>
      (await readIncidents(worktree)).some(
        (entry) => entry.kind === "permission_check_failed" && entry.sessionID === "ses_throw",
      ),
    )
    expect(recorded).toBe(true)
  })

  test("a hook exception fails closed for an edit and a write", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree)
    for (const action of ["edit", "write"] as const) {
      const event: any = { action, sessionID: `ses_hook_throw_${action}` }
      Object.defineProperty(event, "resources", {
        get() {
          throw new Error("boom")
        },
      })
      await invoke(host, event)
      expect(event.effect).toBe("deny")
      expect(event.message).toBe(FAILURE_MESSAGE)
    }
    const recorded = await waitFor(async () => {
      const entries = await readIncidents(worktree)
      return (
        entries.some((entry) => entry.kind === "permission_check_failed" && entry.sessionID === "ses_hook_throw_edit") &&
        entries.some((entry) => entry.kind === "permission_check_failed" && entry.sessionID === "ses_hook_throw_write")
      )
    })
    expect(recorded).toBe(true)
  })

  test("an incident-write failure leaves protected and failure-path denials intact", async () => {
    const worktree = await makeProject({ policy: null })
    await mkdir(join(worktree, ".opencode", "workflow-state", "incidents.jsonl"), { recursive: true })
    const host = await startHost(worktree)
    await assertDenied(host, "ses_incident_fail", "edit", ".opencode/workflow.jsonc", POLICY_MESSAGE)
    const failureHost = await startHost(worktree, { sessionGetError: new Error("session gone") })
    const failureEvent = await invoke(failureHost, {
      action: "edit",
      resources: [".opencode/workflow.jsonc"],
      sessionID: "ses_failure_incident_fail",
    })
    expect(failureEvent.effect).toBe("deny")
    expect(failureEvent.message).toBe(FAILURE_MESSAGE)
  })

  test("literal shell redirect and tee targets into protected paths are denied; unrelated redirect allowed", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree)
    const policy = await invoke(host, {
      action: "shell",
      resources: ["printf x > .opencode/workflow.jsonc"],
      sessionID: "ses_shell",
    })
    expect(policy.effect).toBe("deny")
    expect(policy.message).toBe(POLICY_MESSAGE)
    const def = await invoke(host, {
      action: "shell",
      resources: ["printf x | tee .opencode/workflows/x.jsonc"],
      sessionID: "ses_shell",
    })
    expect(def.effect).toBe("deny")
    expect(def.message).toBe(DEFINITION_MESSAGE)
    const state = await invoke(host, {
      action: "shell",
      resources: ["printf x >> .opencode/workflow-state/x"],
      sessionID: "ses_shell",
    })
    expect(state.effect).toBe("deny")
    expect(state.message).toBe(STATE_MESSAGE)
    const recorded = await waitFor(async () => {
      const entries = await readIncidents(worktree)
      return (
        entries.some(
          (entry) =>
            entry.kind === "protected_path_denied" &&
            entry.sessionID === "ses_shell" &&
            entry.detail === ".opencode/workflow.jsonc: policy",
        ) &&
        entries.some(
          (entry) =>
            entry.kind === "protected_path_denied" &&
            entry.sessionID === "ses_shell" &&
            entry.detail === ".opencode/workflows/x.jsonc: definition",
        ) &&
        entries.some(
          (entry) =>
            entry.kind === "protected_path_denied" &&
            entry.sessionID === "ses_shell" &&
            entry.detail === ".opencode/workflow-state/x: state",
        )
      )
    })
    expect(recorded).toBe(true)
    const unrelated = await invoke(host, {
      action: "shell",
      resources: ["printf x > src/a.ts"],
      sessionID: "ses_shell",
    })
    expect(unrelated.effect).toBeUndefined()
  })

  test("a shell event without a policy remains untouched", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree)
    const event = await invoke(host, {
      action: "shell",
      resources: ["opencode --standalone api get /api/info"],
      sessionID: "ses_no_policy_shell",
    })
    expect(event.effect).toBeUndefined()
  })

  test("read actions are untouched by C6", async () => {
    const worktree = await makeProject({ policy: null })
    const host = await startHost(worktree)
    const event = await invoke(host, {
      action: "read",
      resources: [".opencode/workflow-state/x"],
      sessionID: "ses_read",
    })
    expect(event.effect).toBeUndefined()
  })

  test("a locked test edit preserves the existing lock denial", async () => {
    const worktree = await makeProject()
    const host = await startHost(worktree)
    process.argv = PRIVATE_ARGV
    const started = await host.handlers.workflowStart({ sessionID: "ses_lock" })
    expect(started.started).toBe(true)
    const { takeLock } = await import("./locks.ts")
    const { resolveWorkflowPolicy } = await import("./policy.ts")
    const policy = await resolveWorkflowPolicy(worktree)
    await takeLock({
      worktree,
      instanceId: started.instanceId,
      roles: ["tests"],
      policy: policy?.policy as any,
      at: "red -> green",
    })
    const event = await invoke(host, { action: "edit", resources: ["test/a.test.ts"], sessionID: "ses_lock" })
    expect(event.effect).toBe("deny")
    expect(event.message).toBe("Interlock: locked:red-green-tests")
  })

  test("enforce scope denial preserves its existing scope reason", async () => {
    const worktree = await makeProject({
      policy: policyJson({ mode: "enforce", workflow: "project:mini" }),
      workflows: { mini: JSON.stringify(miniFlow("mini")) },
    })
    const host = await startHost(worktree)
    process.argv = PRIVATE_ARGV
    const started = await host.handlers.workflowStart({ sessionID: "ses_scope" })
    expect(started.started).toBe(true)
    const event = await invoke(host, { action: "edit", resources: ["src/a.ts"], sessionID: "ses_scope" })
    expect(event.effect).toBe("deny")
    expect(String(event.message)).toContain("not writable in 'red'")
  })
})
