// Scope exemption for supervisor-owned configuration: policy, plugin
// config, workflow definitions, and supervisor state are harness setup,
// not project work. They must not appear as unassigned stage-scope
// violations, while ordinary unassigned project files still fail.
//
// 4 tests: 1 pattern table, 2 evaluateStageScope integrations (exemption
// and narrowness guard), 1 isPathWritable enforce integration.

import { afterEach, describe, expect, test } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { cleanupTemporaryDirectories, temporaryDirectory } from "./contract-support.ts"

afterEach(async () => {
  await cleanupTemporaryDirectories()
})

async function git(dir: string, ...args: string[]): Promise<void> {
  const proc = Bun.spawnSync(["git", ...args], { cwd: dir })
  if (proc.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${proc.stderr.toString()}`)
}

const GIT_IDENTITY = ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false"]

async function gitWorktree(): Promise<string> {
  const worktree = await temporaryDirectory()
  await writeFile(join(worktree, "a.txt"), "alpha\n")
  await mkdir(join(worktree, "test"), { recursive: true })
  await writeFile(join(worktree, "test", "a.test.ts"), "test one\n")
  await mkdir(join(worktree, "src"), { recursive: true })
  await writeFile(join(worktree, "src", "a.ts"), "export one\n")
  await git(worktree, "init")
  await git(worktree, ...GIT_IDENTITY, "add", "-A")
  await git(worktree, ...GIT_IDENTITY, "commit", "-m", "init")
  return worktree
}

function simpleFlow(name: string): Record<string, any> {
  return {
    format: 1,
    name,
    description: "Scope exemption fixture.",
    roles: { paths: ["tests", "impl"], optional_paths: ["docs"], commands: ["test"] },
    initial: "red",
    stages: {
      red: { description: "Write tests.", next: ["green"] },
      green: { description: "Make them pass.", terminal: true },
    },
    scope: {
      red: { write: ["tests", "docs"] },
      green: { write: ["impl"] },
    },
    transitions: { "red -> green": [{ changed: "tests" }] },
    locks: [],
  }
}

async function startFixture(worktree: string, name: string): Promise<{ instanceId: string; resolved: any }> {
  const { resolveDefinition } = await import("./definition.ts")
  const { startInstance } = await import("./instances.ts")
  const directory = join(worktree, ".opencode", "workflows")
  await mkdir(directory, { recursive: true })
  const flow = simpleFlow(name)
  await writeFile(join(directory, `${name}.jsonc`), JSON.stringify(flow))
  const resolved = await resolveDefinition({ name, worktree, mode: "enforce" })
  const { instanceId } = await startInstance({ worktree, resolved, policySha256: "p", contractPath: null })
  return { instanceId, resolved }
}

const policy = { paths: { tests: ["test/**"], impl: ["src/**"], docs: ["docs/**"] }, commands: { test: "bun test" } }

describe("supervisor-owned scope exemption", () => {
  test("identifies supervisor-owned paths and nothing broader", async () => {
    const { isSupervisorOwnedPath } = await import("./transitions.ts")
    expect(isSupervisorOwnedPath(".opencode/opencode.jsonc")).toBe(true)
    expect(isSupervisorOwnedPath(".opencode/opencode.json")).toBe(true)
    expect(isSupervisorOwnedPath(".opencode/workflow.jsonc")).toBe(true)
    expect(isSupervisorOwnedPath(".opencode/workflows/tdd.jsonc")).toBe(true)
    expect(isSupervisorOwnedPath(".opencode/workflow-state/instances/x/instance.json")).toBe(true)
    expect(isSupervisorOwnedPath(".opencode/workflow-review/evidence.md")).toBe(true)
    expect(isSupervisorOwnedPath("notes.txt")).toBe(false)
    expect(isSupervisorOwnedPath(".opencode/agents/reviewer.md")).toBe(false)
    expect(isSupervisorOwnedPath(".opencode/opencode.jsonc.bak")).toBe(false)
  })

  test("supervisor config changed during a stage is ignored by scope", async () => {
    const { evaluateStageScope } = await import("./transitions.ts")
    const worktree = await gitWorktree()
    const { instanceId, resolved } = await startFixture(worktree, "scope-supervisor")
    await writeFile(join(worktree, ".opencode", "opencode.jsonc"), '{ "plugins": ["x"] }\n')
    await writeFile(join(worktree, ".opencode", "workflow.jsonc"), '{ "enabled": true }\n')
    await writeFile(
      join(worktree, ".opencode", "workflows", "scope-supervisor.jsonc"),
      JSON.stringify({ ...simpleFlow("scope-supervisor"), description: "edited" }),
    )
    const verdict = await evaluateStageScope({
      worktree,
      instanceId,
      stage: "red",
      policy,
      definition: resolved.definition,
    })
    expect(verdict.pass).toBe(true)
    expect(verdict.violations).toEqual([])
    expect(verdict.changed).toBe(0)
  })

  test("ordinary unassigned and non-supervisor .opencode files still fail scope", async () => {
    const { evaluateStageScope } = await import("./transitions.ts")
    const worktree = await gitWorktree()
    const { instanceId, resolved } = await startFixture(worktree, "scope-guard")
    await mkdir(join(worktree, ".opencode", "agents"), { recursive: true })
    await writeFile(join(worktree, ".opencode", "agents", "reviewer.md"), "reviewer\n")
    await writeFile(join(worktree, "notes.txt"), "stray\n")
    const verdict = await evaluateStageScope({
      worktree,
      instanceId,
      stage: "red",
      policy,
      definition: resolved.definition,
    })
    expect(verdict.pass).toBe(false)
    expect(verdict.violations).toEqual(
      expect.arrayContaining([".opencode/agents/reviewer.md: unassigned (no path role)", "notes.txt: unassigned (no path role)"]),
    )
  })

  test("the enforce write fence allows supervisor-owned config and still denies ordinary unassigned files", async () => {
    const { isPathWritable } = await import("./wiring.ts")
    const worktree = await gitWorktree()
    const { instanceId, resolved } = await startFixture(worktree, "scope-fence")
    const base = {
      worktree,
      instanceId,
      definition: resolved.definition,
      policy: { ...policy, effectiveMode: "enforce" },
    }
    expect((await isPathWritable({ ...base, path: ".opencode/opencode.jsonc" })).writable).toBe(true)
    const unassigned = await isPathWritable({ ...base, path: "notes.txt" })
    expect(unassigned.writable).toBe(false)
    expect(unassigned.reason).toMatch(/unassigned/)
  })
})
