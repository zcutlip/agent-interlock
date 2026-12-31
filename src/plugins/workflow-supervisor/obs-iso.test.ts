// OBS-ISO event and hook exception isolation — RED suite.
//
// Contract: docs/70-project/40-obs-iso-event-isolation.md
// Governing requirement: R-OBS-8.
//
// Drives production setup through the fake-host pattern used by the
// authority and C6 suites. Counts: baseline 477 tests; this file has 9 tests
// — 8 RED and 1 regression guard (permission failure remains fail-closed).
// Pinned seams: index.ts:817-845 (context/prompt hooks), 855-1012
// (permission hook), 1406-1589 (event subscription loop), incidents.ts:24-31
// (best-effort incident log).

import { afterEach, describe, expect, mock, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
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

async function makeProject(): Promise<string> {
  const worktree = await mkdtemp(join(tmpdir(), "ws-obsiso-"))
  directories.push(worktree)
  await mkdir(join(worktree, "src"), { recursive: true })
  await writeFile(join(worktree, "AGENTS.md"), "# contract\n")
  await writeFile(join(worktree, "src", "a.ts"), "export const a = 1\n")
  Bun.spawnSync(["git", "init"], { cwd: worktree, stdout: "pipe", stderr: "pipe" })
  return worktree
}

interface HostOptions {
  events?: any[]
  sessionGetError?: (sessionID: string, callCount: number) => Error | undefined
  sessionDirectories?: Record<string, string>
}

interface FakeHost {
  handlers: Record<string, (input: any) => Promise<any>>
  hooks: {
    context?: (event: any) => any
    prompt?: (event: any) => any
    permission?: (event: any) => Promise<any>
  }
  sessionGetCalls: string[]
  configEvents: Array<{ type: string; payload: any }>
  dispose: () => unknown
}

async function startHost(worktree: string, options: HostOptions = {}): Promise<FakeHost> {
  const handlers: Record<string, any> = {}
  const hooks: FakeHost["hooks"] = {}
  const sessionGetCalls: string[] = []
  const sessionGetCounts = new Map<string, number>()
  const configEvents: Array<{ type: string; payload: any }> = []
  const eventQueue = [...(options.events ?? [])]
  const ctx: any = {
    location: { directory: worktree },
    rpc: {
      register: async (_schema: any, registered: any) => {
        Object.assign(handlers, registered)
        return {
          events: {
            emit: async (type: string, payload: any) => {
              configEvents.push({ type, payload })
            },
          },
        }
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
        sessionGetCalls.push(sessionID)
        const count = (sessionGetCounts.get(sessionID) ?? 0) + 1
        sessionGetCounts.set(sessionID, count)
        const error = options.sessionGetError?.(sessionID, count)
        if (error !== undefined) throw error
        return {
          id: sessionID,
          parentID: undefined,
          agent: "build",
          title: "OBS-ISO fixture",
          metadata: {},
          location: { directory: options.sessionDirectories?.[sessionID] ?? worktree },
        }
      },
      hook: async (name: string, callback: any) => {
        if (name === "context" || name === "prompt") {
          hooks[name] = callback
        }
        return { dispose: async () => {} }
      },
      context: async () => [],
      synthetic: async () => {},
      update: async () => {},
    },
    vcs: { status: async () => [], diff: async () => [] },
    event: {
      subscribe: ({ signal }: any) =>
        (async function* () {
          if (signal.aborted) return
          while (!signal.aborted) {
            if (eventQueue.length > 0) {
              const next = eventQueue.shift()
              yield next
              continue
            }
            await new Promise<void>((resolve) => {
              const timer = setTimeout(resolve, 10)
              signal.addEventListener(
                "abort",
                () => {
                  clearTimeout(timer)
                  resolve()
                },
                { once: true },
              )
            })
          }
        })(),
    },
  }
  const module = await import("./index.ts")
  const dispose = await module.default.setup(ctx)
  const host: FakeHost = { handlers, hooks, sessionGetCalls, configEvents, dispose }
  hosts.push(host)
  return host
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

async function waitFor(predicate: () => Promise<boolean>, timeoutMs = 1_000): Promise<boolean> {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    if (await predicate()) return true
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  return false
}

function event(type: string, sessionID: string): any {
  return { type, data: { sessionID }, location: { directory: "" } }
}

describe("OBS-ISO event and hook exception isolation", () => {
  test("a synchronous event throw records event_handler_failed and later events still run", async () => {
    const worktree = await makeProject()
    const bad: any = { type: "session.execution.started", data: { sessionID: "ses_bad_event" } }
    Object.defineProperty(bad, "location", {
      get() {
        throw new Error("event location exploded")
      },
    })
    const good = event("session.execution.started", "ses_good_after_sync")
    good.location = { directory: worktree }
    const host = await startHost(worktree, { events: [bad, good] })
    const badRecorded = await waitFor(async () =>
      (await readIncidents(worktree)).some(
        (entry) =>
          entry.kind === "event_handler_failed" &&
          entry.sessionID === "ses_bad_event" &&
          String(entry.detail).includes("session.execution.started") &&
          String(entry.detail).includes("event location exploded"),
      ),
    )
    expect(badRecorded).toBe(true)
    const goodProcessed = await waitFor(async () => host.sessionGetCalls.includes("ses_good_after_sync"))
    expect(goodProcessed).toBe(true)
  })

  test("an awaited event handler throw records event_handler_failed and later events still run", async () => {
    const worktree = await makeProject()
    const bad = event("session.step.ended", "ses_awaited_bad")
    bad.location = { directory: worktree }
    const good = event("session.execution.started", "ses_good_after_await")
    good.location = { directory: worktree }
    const host = await startHost(worktree, {
      events: [bad, good],
      sessionGetError: (sessionID) =>
        sessionID === "ses_awaited_bad" ? new Error("observer resolve exploded") : undefined,
    })
    const recorded = await waitFor(async () =>
      (await readIncidents(worktree)).some(
        (entry) =>
          entry.kind === "event_handler_failed" &&
          entry.sessionID === "ses_awaited_bad" &&
          String(entry.detail).includes("session.step.ended") &&
          String(entry.detail).includes("observer resolve exploded"),
      ),
    )
    expect(recorded).toBe(true)
    const goodProcessed = await waitFor(async () => host.sessionGetCalls.includes("ses_good_after_await"))
    expect(goodProcessed).toBe(true)
  })

  test("a fire-and-forget observer failure records background_task_failed and loop stays alive", async () => {
    const worktree = await makeProject()
    const bad = event("session.execution.succeeded", "ses_bg_bad")
    bad.location = { directory: worktree }
    const good = event("session.execution.started", "ses_good_after_bg")
    good.location = { directory: worktree }
    const host = await startHost(worktree, {
      events: [bad, good],
      sessionGetError: (sessionID) =>
        sessionID === "ses_bg_bad" ? new Error("observer failure exploded") : undefined,
    })
    const recorded = await waitFor(async () =>
      (await readIncidents(worktree)).some(
        (entry) =>
          entry.kind === "background_task_failed" &&
          entry.sessionID === "ses_bg_bad" &&
          String(entry.detail).includes("recordEvent") &&
          String(entry.detail).includes("observer failure exploded"),
      ),
    )
    expect(recorded).toBe(true)
    const goodProcessed = await waitFor(async () => host.sessionGetCalls.includes("ses_good_after_bg"))
    expect(goodProcessed).toBe(true)
  })

  test("a fire-and-forget child-tracking failure records background_task_failed", async () => {
    const worktree = await makeProject()
    const started = event("session.execution.started", "ses_bg_child")
    started.location = { directory: worktree }
    const host = await startHost(worktree, {
      events: [started],
      sessionGetError: (sessionID, callCount) =>
        sessionID === "ses_bg_child" && callCount === 1 ? new Error("child lookup exploded") : undefined,
    })
    const recorded = await waitFor(async () =>
      (await readIncidents(worktree)).some(
        (entry) =>
          entry.kind === "background_task_failed" &&
          entry.sessionID === "ses_bg_child" &&
          String(entry.detail).includes("trackChild") &&
          String(entry.detail).includes("child lookup exploded"),
      ),
    )
    expect(recorded).toBe(true)
    expect(host.sessionGetCalls.filter((id) => id === "ses_bg_child").length).toBeGreaterThanOrEqual(2)
  })

  test("a throwing context hook resolves and records hook_failed", async () => {
    const worktree = await makeProject()
    const host = await startHost(worktree)
    expect(host.hooks.context).toBeDefined()
    const event: any = {}
    Object.defineProperty(event, "sessionID", {
      get() {
        throw new Error("hook body exploded")
      },
    })
    await expect(host.hooks.context?.(event)).resolves.toBeUndefined()
    const recorded = await waitFor(async () =>
      (await readIncidents(worktree)).some(
        (entry) =>
          entry.kind === "hook_failed" &&
          String(entry.detail).includes("context") &&
          String(entry.detail).includes("hook body exploded"),
      ),
    )
    expect(recorded).toBe(true)
  })

  test("a throwing prompt hook resolves and records hook_failed", async () => {
    const worktree = await makeProject()
    const host = await startHost(worktree)
    expect(host.hooks.prompt).toBeDefined()
    const event: any = {}
    Object.defineProperty(event, "sessionID", {
      get() {
        throw new Error("hook body exploded")
      },
    })
    await expect(host.hooks.prompt?.(event)).resolves.toBeUndefined()
    const recorded = await waitFor(async () =>
      (await readIncidents(worktree)).some(
        (entry) =>
          entry.kind === "hook_failed" &&
          String(entry.detail).includes("prompt") &&
          String(entry.detail).includes("hook body exploded"),
      ),
    )
    expect(recorded).toBe(true)
  })

  test("a hook failure with a readable session ID records in the session directory", async () => {
    const worktree = await makeProject()
    const sessionDirectory = join(worktree, "session-dir")
    await mkdir(sessionDirectory, { recursive: true })
    const host = await startHost(worktree, {
      sessionDirectories: { ses_hook_known: sessionDirectory },
    })
    await host.handlers.supervisionCheckpoint({ sessionID: "ses_hook_known" })
    expect(host.hooks.context).toBeDefined()
    const event: any = { sessionID: "ses_hook_known" }
    Object.defineProperty(event, "system", {
      get() {
        throw new Error("known directory hook exploded")
      },
    })
    await expect(host.hooks.context?.(event)).resolves.toBeUndefined()
    const recordedInSession = await waitFor(async () =>
      (await readIncidents(sessionDirectory)).some(
        (entry) =>
          entry.kind === "hook_failed" &&
          entry.sessionID === "ses_hook_known" &&
          String(entry.detail).includes("context") &&
          String(entry.detail).includes("known directory hook exploded"),
      ),
    )
    expect(recordedInSession).toBe(true)
    expect(await readIncidents(worktree)).toHaveLength(0)
  })

  test("an obstructed incident log does not escape a failing event or stop later events", async () => {
    const worktree = await makeProject()
    await mkdir(join(worktree, ".opencode", "workflow-state", "incidents.jsonl"), { recursive: true })
    const bad: any = { type: "session.execution.started", data: { sessionID: "ses_obstructed_bad" } }
    Object.defineProperty(bad, "location", {
      get() {
        throw new Error("obstructed incident exploded")
      },
    })
    const good = event("session.execution.started", "ses_good_after_obstructed")
    good.location = { directory: worktree }
    const host = await startHost(worktree, { events: [bad, good] })
    const goodProcessed = await waitFor(async () => host.sessionGetCalls.includes("ses_good_after_obstructed"))
    expect(goodProcessed).toBe(true)
  })

  test("permission hook failure still denies with the failure message and incident", async () => {
    const worktree = await makeProject()
    const host = await startHost(worktree)
    expect(host.hooks.permission).toBeDefined()
    const event: any = { resources: ["src/a.ts"], sessionID: "ses_perm_guard" }
    Object.defineProperty(event, "action", {
      get() {
        throw new Error("permission action exploded")
      },
    })
    await host.hooks.permission?.(event)
    expect(event.effect).toBe("deny")
    expect(event.message).toBe("Interlock: protected-path check failed; action denied")
    const recorded = await waitFor(async () =>
      (await readIncidents(worktree)).some(
        (entry) => entry.kind === "permission_check_failed" && entry.sessionID === "ses_perm_guard",
      ),
    )
    expect(recorded).toBe(true)
  })
})
