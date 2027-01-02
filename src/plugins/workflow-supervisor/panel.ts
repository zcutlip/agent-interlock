export interface PanelGate {
  outcome: string
  requestId: string
}

/** Existing badge facts rendered for the session panel, before its report. */
export function panelStatusLines(input: {
  stage?: string | null
  gate?: PanelGate | null
  reviewing?: boolean
  blockedOn?: string[]
}): string[] {
  const stage = typeof input.stage === "string" && input.stage !== "" ? input.stage : "none (no active instance)"
  const lines = [
    `- **Stage:** ${stage}`,
    input.gate ? `- **Gate:** ${input.gate.outcome} · ${input.gate.requestId}` : "- **Gate:** none",
  ]
  if (input.reviewing === true) lines.push("- **Reviewer:** running")
  const waits = Array.isArray(input.blockedOn)
    ? input.blockedOn.filter((line) => typeof line === "string" && line.trim() !== "")
    : []
  if (waits.length > 0) lines.push(`- **Waiting:** ${waits.join("; ")}`)
  return lines
}
