import { afterEach, describe, expect, mock, test } from "bun:test"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { cleanupTemporaryDirectories, temporaryDirectory } from "./contract-support.ts"

// VIS-SLICE RED — panel/session visibility only. No scheduling, retention, or
// nextAction behavior is pinned here. Production handler coverage imports the
// real index.ts with host modules mocked to identity, as in authority.test.ts.

mock.module("@opencode/plugin", () => ({ Plugin: { define: (definition: any) => definition } }))
mock.module("@opencode/plugin/rpc", () => ({ Rpc: { define: (definition: any) => definition } }))

const hosts: Array<{ dispose: () => unknown }> = []

afterEach(async () => {
  for (const host of hosts.splice(0)) {
    try {
      await host.dispose()
    } catch {}
  }
  await cleanupTemporaryDirectories()
})

const reportA = "Mode: checkpoint\n\nVerdict: CONCERNS\n\nFindings:\n- Severity: major\n  Requirement: old\n"
const reportANew = "Mode: checkpoint\n\nVerdict: NOT_REQUESTED\n\nFindings:\n- No findings\n"
const reportB = "Mode: checkpoint\n\nVerdict: SUPPORTS_TRANSITION\n\nFindings:\n- No findings\n"

async function writeCheckpoint(
  worktree: string,
  id: string,
  fields: Record<string, any>,
  report?: string,
): Promise<void> {
  const directory = join(worktree, ".opencode", "workflow-state", "checkpoints", id)
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, "checkpoint.json"), JSON.stringify({ id, ...fields }))
  if (report !== undefined) await writeFile(join(directory, "report.md"), report)
  await writeFile(
    join(worktree, ".opencode", "workflow-state", "index.jsonl"),
    `${JSON.stringify({ id, status: fields.status ?? "completed" })}\n`,
    { flag: "a" },
  )
}

async function makeProject(): Promise<string> {
  const worktree = await temporaryDirectory()
  await writeFile(join(worktree, "AGENTS.md"), "# contract\n")
  await mkdir(join(worktree, ".opencode"), { recursive: true })
  await writeFile(
    join(worktree, ".opencode", "workflow.jsonc"),
    JSON.stringify({
      enabled: true,
      mode: "steer",
      workflow: "tdd",
      version: 1,
      contract: "AGENTS.md",
      paths: { tests: ["test/**"], impl: ["src/**"], docs: ["docs/**"], config: ["*.json"] },
      commands: { test: "bun test" },
    }),
  )
  const initialized = Bun.spawnSync(["git", "init"], { cwd: worktree })
  if (initialized.exitCode !== 0) throw new Error(`git init failed: ${initialized.stderr.toString()}`)
  return worktree
}

async function startHost(worktree: string): Promise<{ handlers: Record<string, any>; dispose: () => unknown }> {
  const handlers: Record<string, any> = {}
  const tools: Record<string, any> = {}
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
          add: (tool: any) => {
            tools[tool.name] = tool
          },
        }),
    },
    permission: { hook: async () => ({ dispose: async () => {} }) },
    session: {
      get: async ({ sessionID }: any) => ({
        id: sessionID,
        parentID: undefined,
        agent: "build",
        title: "VIS-SLICE fixture",
        metadata: {},
        location: { directory: worktree },
      }),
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
  const host = { handlers, dispose }
  hosts.push(host)
  return host
}

describe("VIS-SLICE session checkpoint view", () => {
  test("listCheckpoints filters by observed session in oldest-first order", async () => {
    const { listCheckpoints } = await import("./supervision.ts")
    const worktree = await temporaryDirectory()
    await writeCheckpoint(worktree, "cp-a-older", { status: "completed", observedSessionID: "ses_a" }, reportA)
    await writeCheckpoint(worktree, "cp-a", { status: "completed", observedSessionID: "ses_a" }, reportANew)
    await writeCheckpoint(worktree, "cp-b", { status: "completed", observedSessionID: "ses_b" }, reportB)

    const selected = await listCheckpoints(worktree, 10, "ses_a")
    expect(selected.map((checkpoint) => checkpoint.id)).toEqual(["cp-a-older", "cp-a"])
    expect(selected[1].verdict).toBe("NOT_REQUESTED")
  })

  test("sessionCheckpointView returns the newest completed report for the session, skipping a newer failure", async () => {
    const { sessionCheckpointView } = await import("./supervision.ts")
    const worktree = await temporaryDirectory()
    await writeCheckpoint(worktree, "cp-a-old", { status: "completed", observedSessionID: "ses_a" }, reportA)
    await writeCheckpoint(worktree, "cp-a-new", { status: "completed", observedSessionID: "ses_a" }, reportANew)
    await writeCheckpoint(worktree, "cp-a-failed", { status: "failed", observedSessionID: "ses_a" })
    await writeCheckpoint(worktree, "cp-b-complete", { status: "completed", observedSessionID: "ses_b" }, reportB)

    const view = await sessionCheckpointView({ worktree, sessionID: "ses_a", limit: 10 })
    expect(view.checkpoints.map((checkpoint: any) => checkpoint.id)).toEqual(["cp-a-old", "cp-a-new", "cp-a-failed"])
    expect(view.latestReport?.path).toBe(join(worktree, ".opencode", "workflow-state", "checkpoints", "cp-a-new", "report.md"))
    expect(view.latestReport?.text).toBe(reportANew)
    expect(view.latestReport?.truncated).toBe(false)
  })

  test("sessionCheckpointView does not borrow another session's report when none completed here", async () => {
    const { sessionCheckpointView } = await import("./supervision.ts")
    const worktree = await temporaryDirectory()
    await writeCheckpoint(worktree, "cp-a-failed", { status: "failed", observedSessionID: "ses_a" })
    await writeCheckpoint(worktree, "cp-b-complete", { status: "completed", observedSessionID: "ses_b" }, reportB)

    const view = await sessionCheckpointView({ worktree, sessionID: "ses_a", limit: 10 })
    expect(view.checkpoints.map((checkpoint: any) => checkpoint.id)).toEqual(["cp-a-failed"])
    expect(view.latestReport).toBeNull()
  })

  test("the session limit applies after filtering, not before", async () => {
    const { listCheckpoints } = await import("./supervision.ts")
    const worktree = await temporaryDirectory()
    await writeCheckpoint(worktree, "cp-a-old", { status: "completed", observedSessionID: "ses_a" }, reportA)
    for (let index = 0; index < 12; index += 1) {
      await writeCheckpoint(worktree, `cp-b-${index}`, { status: "completed", observedSessionID: "ses_b" }, reportB)
    }

    const selected = await listCheckpoints(worktree, 1, "ses_a")
    expect(selected.map((checkpoint) => checkpoint.id)).toEqual(["cp-a-old"])
  })
})

describe("VIS-SLICE production panel wiring", () => {
  test("the production supervisionState handler scopes checkpoints and latestReport to the requested session", async () => {
    const worktree = await makeProject()
    await writeCheckpoint(worktree, "cp-a", { status: "completed", observedSessionID: "ses_a" }, reportA)
    await writeCheckpoint(worktree, "cp-b", { status: "completed", observedSessionID: "ses_b" }, reportB)
    const host = await startHost(worktree)

    const state = await host.handlers.supervisionState({ sessionID: "ses_a" })
    expect(state.active).toBe(true)
    expect(state.checkpoints.map((checkpoint: any) => checkpoint.id)).toEqual(["cp-a"])
    expect(state.latestReport?.path).toBe(join(worktree, ".opencode", "workflow-state", "checkpoints", "cp-a", "report.md"))
    expect(state.latestReport?.text).toBe(reportA)
  })

  test("the panel uses the selected session badge and places its status before the report", async () => {
    const source = await readFile(new URL("./tui.tsx", import.meta.url), "utf8")
    expect(source).toContain("const badge = badges[sessionID]")
    for (const field of ["stage: badge?.stage", "gate: badge?.gate", "reviewing: badge?.reviewing", "blockedOn: badge?.blockedOn"]) {
      expect(source).toContain(field)
    }
    const statusAt = source.indexOf("...panelStatusLines({")
    const reportAt = source.indexOf("if (state.latestReport)")
    expect(statusAt).toBeGreaterThan(-1)
    expect(reportAt).toBeGreaterThan(statusAt)
  })
})

describe("VIS-SLICE panel status lines", () => {
  test("renders stage, gate, reviewer, and wait facts from the existing badge", async () => {
    const { panelStatusLines } = await import("./panel.ts")
    expect(
      panelStatusLines({
        stage: "red",
        gate: { outcome: "pending", requestId: "rt-example" },
        reviewing: true,
        blockedOn: ["child session ses_child"],
      }),
    ).toEqual([
      "- **Stage:** red",
      "- **Gate:** pending · rt-example",
      "- **Reviewer:** running",
      "- **Waiting:** child session ses_child",
    ])
  })

  test("renders explicit null stage and gate lines and omits quiet reviewer/wait lines", async () => {
    const { panelStatusLines } = await import("./panel.ts")
    expect(panelStatusLines({ stage: null, gate: null, reviewing: false, blockedOn: [] })).toEqual([
      "- **Stage:** none (no active instance)",
      "- **Gate:** none",
    ])
  })
})
