// C6 policy and state write denial — protected-path classification.
// Contract: docs/70-project/30-c6-policy-state-denial.md
//
// Pure path classification for the permission hook. It reads the
// target session's repository roots, checks normalized lexical paths and
// resolved real paths, and reports a category match, no match, or a
// path-resolution failure. It never writes state and never resolves the
// workflow policy or definition.

import { lstat, realpath } from "node:fs/promises"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import { resolveRepository } from "./policy.ts"

export type ProtectedCategory = "policy" | "definition" | "state"

export const PROTECTED_MESSAGES: Record<ProtectedCategory, string> = {
  policy: "Interlock: policy file is protected from agent edits",
  definition: "Interlock: workflow definitions are protected from agent edits",
  state: "Interlock: runtime state is protected from agent edits",
}

export const PROTECTED_FAILURE_MESSAGE = "Interlock: protected-path check failed; action denied"

export interface ProtectedRoots {
  worktree: string
  lexical: string[]
  real: string[]
}

export type ProtectedClassification =
  | { status: "protected"; category: ProtectedCategory; relativePath: string }
  | { status: "none" }
  | { status: "failure"; reason: string }

function unique(values: string[]): string[] {
  return [...new Set(values)]
}

export async function resolveProtectedRoots(directory: string): Promise<ProtectedRoots> {
  const sessionRoot = resolve(directory)
  let worktree = sessionRoot
  let lexical = [sessionRoot]
  try {
    const repository = await resolveRepository(directory)
    worktree = resolve(repository.worktree)
    // The session directory can be a subdirectory of the git worktree while
    // plugin state (statePath) stays rooted there, so it is a protected root too.
    lexical = unique([sessionRoot, worktree, resolve(repository.mainRepository)])
  } catch {
    // Non-git session directory: the session directory is the lexical root.
  }
  const real: string[] = []
  for (const root of lexical) {
    try {
      real.push(await realpath(root))
    } catch {
      real.push(root)
    }
  }
  return { worktree, lexical, real: unique(real) }
}

function categoryOf(relativePath: string): ProtectedCategory | undefined {
  const normalized = relativePath.split(sep).join("/")
  if (normalized === ".opencode/workflow.jsonc") return "policy"
  if (normalized.startsWith(".opencode/workflows/")) return "definition"
  if (normalized.startsWith(".opencode/workflow-state/")) return "state"
  return undefined
}

function relativeInside(root: string, path: string): string | null {
  const rel = relative(root, path)
  if (rel === "" || isAbsolute(rel) || rel === ".." || rel.startsWith(`..${sep}`)) return null
  return rel
}

function matchRoots(
  roots: string[],
  path: string,
): { category: ProtectedCategory; relativePath: string } | undefined {
  const matches: Array<{ category: ProtectedCategory; relativePath: string }> = []
  for (const root of roots) {
    const rel = relativeInside(root, path)
    if (rel === null) continue
    const category = categoryOf(rel)
    if (category !== undefined) matches.push({ category, relativePath: rel.split(sep).join("/") })
  }
  for (const category of ["policy", "definition", "state"] as const) {
    const found = matches.find((match) => match.category === category)
    if (found !== undefined) return found
  }
  return undefined
}

async function resolveRealPath(candidate: string): Promise<{ path: string } | { failure: string }> {
  let current = candidate
  const tail: string[] = []
  for (let depth = 0; depth < 32; depth++) {
    try {
      const real = await realpath(current)
      return { path: join(real, ...tail) }
    } catch (error: any) {
      try {
        await lstat(current)
        // The entry exists but its real path cannot be resolved (ELOOP,
        // EACCES, broken symlink, ...): a path-resolution failure.
        return { failure: `cannot resolve ${candidate}: ${String(error?.code ?? error?.message ?? error)}` }
      } catch (statError: any) {
        if (statError?.code !== "ENOENT") {
          return { failure: `cannot inspect ${candidate}: ${String(statError?.code ?? statError?.message ?? statError)}` }
        }
      }
      const slash = current.lastIndexOf("/")
      if (slash <= 0) return { failure: `cannot resolve ${candidate}` }
      tail.unshift(current.slice(slash + 1))
      current = current.slice(0, slash)
    }
  }
  return { failure: `cannot resolve ${candidate}: too many ancestors` }
}

export async function classifyProtectedPath(input: {
  roots: ProtectedRoots
  baseDirectory: string
  resource: string
}): Promise<ProtectedClassification> {
  if (input.resource.trim() === "") return { status: "none" }
  const candidate = isAbsolute(input.resource)
    ? resolve(input.resource)
    : resolve(input.baseDirectory, input.resource)

  const real = await resolveRealPath(candidate)
  if ("failure" in real) return { status: "failure", reason: real.failure }
  const lexicalMatch = matchRoots(input.roots.lexical, candidate)
  if (lexicalMatch !== undefined) return { status: "protected", ...lexicalMatch }
  const realMatch = matchRoots(input.roots.real, real.path)
  if (realMatch !== undefined) return { status: "protected", ...realMatch }
  return { status: "none" }
}
