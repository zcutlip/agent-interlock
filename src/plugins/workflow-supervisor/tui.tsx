import { Plugin } from "@opencode/plugin/tui"
import { SyntaxStyle } from "@opentui/core"
import { appendFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { WorkflowSupervisorRpc } from "./rpc.ts"
import { panelStatusLines } from "./panel.ts"

// TUI visibility for Interlock.
//
// - prompt.footer.status badge: `interlock:<mode>` plus steering attempts when the
//   session has unresolved findings; hidden when the project is not enabled.
//   The footer slot render is reactive over the badge store, and stateUpdated
//   events keep it live. While a review is in flight the badge pulses
//   base <-> amber on a ~1.2s toggle; the pulse store is a second store read
//   in the same render and proved reactive too (verified live 2026-11-22).
//   The latest completed verdict and checkpoint ID remain on the badge after
//   the review settles, loaded from disk so a clean result is checkable.
// - session.panel contribution "interlock.state": mode, contract,
//   steering texts delivered verbatim, the context-hook reassertion, recent
//   checkpoints with verdicts, and the latest report.
//
// The session.panel slot render proved NOT reactive over store updates
// (verified live 2026-11-19: the badge updated, the panel sat at "Loading…"
// while the server-side RPC returned correct state over HTTP). The panel
// therefore opens only after its data is prefetched, so the first render is
// final; the in-render fetch remains only as a backstop.
//
// Escape (and q) close the panel — bound inside the panel contribution,
// which is the documented pattern for panel-owned keys.
//
// Every fetch and failure lands in the debug sink below; read it before
// assuming this part broke after an OpenCode upgrade.

interface BadgeState {
  sessionID: string
  active: boolean
  mode: string
  hasUnresolved: boolean
  attempts: number
  limit: number
  episodeMode?: "collab" | "delegate"
  reviewing?: boolean
  findingsWaiting?: boolean
  blocked?: boolean
  blockedOn?: string[]
  muted?: boolean
  review?: { checkpointID: string; verdict: string; hasFindings: boolean } | null
  stage?: string | null
  stageEntrySnapshot?: string | null
  gate?: { outcome: string; requestId: string } | null
  degraded?: { code: string; message: string } | null
}

interface SupervisionDetail {
  active: boolean
  mode?: string
  episodeMode?: "collab" | "delegate"
  blocked?: boolean
  blockedOn?: string[]
  muted?: boolean
  contractPath?: string
  hasUnresolved?: boolean
  attempts?: number
  limit?: number
  reassertion?: string | null
  latestReport?: { path: string; text: string; truncated: boolean } | null
  steering?: { sessionID: string; checkpointID: string; text: string; attempts: number; time: number }[]
  checkpoints?: {
    id: string
    status: string
    verdict: string | null
    trigger: string | null
    requestedMode: string | null
    effectiveMode: string | null
    time: number | null
  }[]
}

interface DetailEntry {
  at: number
  state: SupervisionDetail
  error?: string
}

const PANEL_NAME = "interlock.state"
const DEBUG_LOG = join(homedir(), ".local", "share", "opencode", "interlock-debug.log")

function debug(message: string): void {
  try {
    appendFileSync(DEBUG_LOG, `${new Date().toISOString()} ${message}\n`)
  } catch {
    // Debug sink is best-effort.
  }
}

function directoryOf(value: any): string | undefined {
  return typeof value === "string" ? value : value?.directory
}

function timeLabel(time: number | null | undefined): string {
  return typeof time === "number" ? new Date(time).toLocaleTimeString() : "—"
}

function trimReviewerPreamble(text: string): string {
  const lines = text.split("\n")
  const start = lines.findIndex((line) => /^\s*(?:#{1,6}\s+Review\b|\*{0,2}(?:Mode|Verdict)\*{0,2}:)/i.test(line))
  return start > 0 ? lines.slice(start).join("\n") : text
}

function reviewOutcome(review: NonNullable<BadgeState["review"]>): string {
  if (review.verdict === "REVIEW_FAILED") return "failed"
  if (review.verdict === "UNKNOWN") return "unknown"
  if (review.verdict === "INSUFFICIENT_EVIDENCE") return "insufficient"
  if (review.verdict === "CONCERNS" || review.hasFindings) return "concerns"
  if (review.verdict === "SUPPORTS_TRANSITION") return "supports"
  if (review.verdict === "NOT_REQUESTED") return "clean"
  return "unknown"
}

export default Plugin.define({
  id: "local.interlock.tui",
  setup(context) {
    const rpc = context.client.rpc(WorkflowSupervisorRpc)
    const own = directoryOf(context.location ?? context.data.location.default())
    const request = own === undefined ? {} : { location: { directory: own } }
    const base = context.theme.text.base
    const markdownStyle = SyntaxStyle.fromStyles(
      {
        default: { fg: base },
        "markup.heading": { fg: base, bold: true },
        "markup.strong": { fg: base, bold: true },
        "markup.italic": { fg: base, italic: true },
        "markup.raw": { fg: base },
        "markup.link": { fg: base, underline: true },
        "markup.link.label": { fg: base, underline: true },
        "markup.link.url": { fg: base, underline: true },
      },
      context.renderer.nativeScene,
    )

    const [badges, updateBadges] = context.storage.memory("local.workflow-supervisor.badges", {
      initial: {} as Record<string, BadgeState>,
    })
    const [details, updateDetails] = context.storage.memory("local.workflow-supervisor.details", {
      initial: {} as Record<string, DetailEntry>,
    })
    // Pulse while a review is in flight: a slow (~1.2s) toggle the footer
    // render reads, so the reviewing badge alternates base <-> amber.
    // Writes happen only while some badge is reviewing — no re-renders,
    // no timer cost, when nothing is under review.
    const PULSE_COLOR = "#fbbf24"
    const [pulse, updatePulse] = context.storage.memory("local.workflow-supervisor.pulse", {
      initial: { on: false },
    })
    const pulseTimer = setInterval(() => {
      const anyReviewing = Object.values(badges).some((badge: any) => badge?.reviewing)
      if (!anyReviewing) return
      updatePulse((draft) => {
        draft.on = !draft.on
      })
    }, 1200)
    const badgeInflight = new Set<string>()
    const detailInflight = new Set<string>()

    async function refreshBadge(sessionID: string): Promise<void> {
      if (sessionID === "" || badgeInflight.has(sessionID)) return
      badgeInflight.add(sessionID)
      try {
        const badge = (await rpc.supervisionBadge({ sessionID }, request)) as BadgeState
        debug(`badge ${sessionID}: active=${badge?.active} mode=${badge?.mode}`)
        updateBadges((draft) => {
          draft[sessionID] = badge
        })
      } catch (error) {
        debug(`badge ${sessionID} failed: ${String(error)}`)
      } finally {
        badgeInflight.delete(sessionID)
      }
    }

    async function refreshDetail(sessionID: string): Promise<void> {
      if (sessionID === "" || detailInflight.has(sessionID)) return
      detailInflight.add(sessionID)
      try {
        const state = (await rpc.supervisionState({ sessionID }, request)) as SupervisionDetail
        debug(`state ${sessionID}: active=${state?.active} checkpoints=${state?.checkpoints?.length ?? 0}`)
        updateDetails((draft) => {
          draft[sessionID] = { at: Date.now(), state }
        })
      } catch (error) {
        debug(`state ${sessionID} failed: ${String(error)}`)
        updateDetails((draft) => {
          draft[sessionID] = {
            at: Date.now(),
            state: { active: false },
            error: String((error as any)?.message ?? error),
          }
        })
      } finally {
        detailInflight.delete(sessionID)
      }
    }

    async function openPanel(sessionID: string): Promise<void> {
      // The panel slot render is not reliably reactive, so the data (or a
      // stored error) must already be in the store before the first render.
      await Promise.race([refreshDetail(sessionID), new Promise((resolve) => setTimeout(resolve, 3_000))])
      context.ui.panel.open(PANEL_NAME)
    }

    const stopConfig = rpc.events.on("configurationError", (event: any) => {
      if (own === undefined || directoryOf(event.location) !== own) return
      context.ui.toast.show({
        title: "Interlock configuration",
        message: event.data.message,
        variant: "error",
      })
    })

    const stopUpdated = rpc.events.on("stateUpdated", (event: any) => {
      const badge = event?.data
      if (typeof badge?.sessionID !== "string") return
      debug(`stateUpdated ${badge.sessionID}: active=${badge.active} mode=${badge.mode ?? "?"}`)
      updateBadges((draft) => {
        draft[badge.sessionID] = badge
      })
    })

    // A5 — user-facing escalation toast; the badge alone does not interrupt.
    const stopEscalation = rpc.events.on("escalationRaised", (event: any) => {
      const data = event?.data
      if (typeof data?.sessionID !== "string") return
      debug(`escalationRaised ${data.sessionID}: attempts=${data.attempts} checkpoint=${String(data.checkpointID).slice(0, 12)}`)
      context.ui.toast.show({
        title: "Interlock escalation",
        message: `Steering limit reached (${data.attempts} distinct unresolved reports). Latest checkpoint ${String(data.checkpointID).slice(0, 12)} — open /interlock to review and decide.`,
        variant: "error",
      })
    })

    const SupervisorPanel = (props: { sessionID?: string; close?: () => void }) => {
      const sessionID = props.sessionID
      // Panel-owned keys: active only while the panel owns input.
      context.keymap.layer(() => ({
        commands: [
          {
            id: "local.interlock.panel.close",
            bind: "escape",
            run: () => props.close?.(),
          },
          {
            id: "local.interlock.panel.close.alt",
            bind: "q",
            run: () => props.close?.(),
          },
        ],
      }))
      if (!sessionID) return <text fg={base}>No session selected.</text>
      const badge = badges[sessionID]
      const entry = details[sessionID]
      if (entry === undefined) {
        void refreshDetail(sessionID)
        return <text fg={base}>Loading Interlock state…</text>
      }
      if (entry.error !== undefined) {
        return <text fg={base}>Interlock state unavailable: {entry.error}</text>
      }
      const state = entry.state
      if (!state.active) {
        return <text fg={base}>Interlock is not enabled for this project.</text>
      }

      // One <markdown> element keeps one scroll region while rendering the
      // review as prose instead of raw `**` markers. The latest report leads;
      // checkpoints, steering and the reasserted context stay below it.
      const sections: string[] = [
        [
          `- **Mode:** ${state.mode ?? "advisory"} · **Episode:** ${state.episodeMode ?? "delegate"}`,
          `- **Contract:** ${state.contractPath ?? "unavailable"}`,
          `- **Steering:** ${state.attempts ?? 0}/${state.limit ?? 3}${state.hasUnresolved ? " · unresolved findings" : " · no unresolved findings"}`,
          ...panelStatusLines({
            stage: badge?.stage,
            gate: badge?.gate,
            reviewing: badge?.reviewing,
            blockedOn: badge?.blockedOn,
          }),
          "- **Keys:** esc/q closes",
        ].join("\n"),
      ]
      if (state.latestReport) {
        sections.push(
          `## Latest report\n\n*${state.latestReport.path}*\n\n${trimReviewerPreamble(state.latestReport.text)}${state.latestReport.truncated ? "\n\n*[report truncated for display]*" : ""}`,
        )
      }
      if ((state.checkpoints ?? []).length > 0) {
        sections.push(
          `## Recent checkpoints\n\n${(state.checkpoints ?? [])
            .map(
              (checkpoint) =>
                `- \`${checkpoint.id.slice(0, 12)}\` ${checkpoint.status}${checkpoint.verdict ? ` · ${checkpoint.verdict}` : ""}${checkpoint.effectiveMode ? ` · ${checkpoint.effectiveMode}` : ""} · ${timeLabel(checkpoint.time)}`,
            )
            .join("\n")}`,
        )
      }
      for (const delivery of (state.steering ?? []).slice(-3)) {
        sections.push(
          `## Delivered to builder · ${delivery.checkpointID.slice(0, 12)}\n\n*Attempt ${delivery.attempts} · ${timeLabel(delivery.time)}*\n\n${delivery.text}`,
        )
      }
      if (state.reassertion && !(state.hasUnresolved && state.latestReport)) {
        sections.push(`## Current builder context\n\n${state.reassertion}`)
      }
      return <markdown content={sections.join("\n\n---\n\n")} syntaxStyle={markdownStyle} />
    }

    context.ui.slot({
      append: "session.panel",
      render: (panel: any) => {
        if (panel?.name !== PANEL_NAME) return null
        return <SupervisorPanel sessionID={panel.sessionID} close={() => panel.close?.()} />
      },
    })

    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "local.interlock.open",
          title: "Open Interlock panel",
          group: "Workflow",
          palette: true,
          slash: { name: "interlock" },
          run: () => {
            const sessionID = context.ui.router.current()?.sessionID
            if (!sessionID) return
            void openPanel(sessionID)
          },
        },
        {
          id: "local.interlock.toggle-collab",
          title: "Toggle Interlock collab mode",
          group: "Workflow",
          palette: true,
          slash: { name: "interlock-collab" },
          run: () => {
            const sessionID = context.ui.router.current()?.sessionID
            if (!sessionID) return
            // User-held episode override (A8): collab routes findings to the
            // user channel and suspends the per-turn automatic review; the
            // server disarms any armed reassertion ride on the flip.
            const next = badges[sessionID]?.episodeMode === "collab" ? "delegate" : "collab"
            void rpc
              .supervisionEpisode({ sessionID, mode: next }, request)
              .then((result: any) => {
                debug(`episode ${sessionID}: ${result?.mode ?? next}`)
                void refreshBadge(sessionID)
              })
              .catch((error) => debug(`episode ${sessionID} failed: ${String(error)}`))
          },
        },
        {
          id: "local.interlock.mute",
          title: "Toggle Interlock mute for this session",
          group: "Workflow",
          palette: true,
          slash: { name: "interlock-mute" },
          run: () => {
            const sessionID = context.ui.router.current()?.sessionID
            if (!sessionID) return
            // A16 — user-held lever for utility sessions that were not
            // declared in policy. In-memory; the footer shows ·muted.
            const muted = badges[sessionID]?.muted !== true
            void rpc
              .supervisionMute({ sessionID, muted }, request)
              .then((result: any) => {
                debug(`mute ${sessionID}: ${result?.muted ?? muted}`)
                void refreshBadge(sessionID)
              })
              .catch((error) => debug(`mute ${sessionID} failed: ${String(error)}`))
          },
        },
        {
          id: "local.interlock.review-now",
          title: "Request Interlock review now",
          group: "Workflow",
          palette: true,
          slash: { name: "interlock-review", arguments: true },
          run: (input?: string) => {
            const sessionID = context.ui.router.current()?.sessionID
            if (!sessionID) return
            // User-held review trigger: same checkpoint machinery, no prompt
            // spent, no agent in the loop. Fire-and-forget — the badge shows
            // the reviewing state and the verdict lands on disk.
            // Trailing text is a question for the reviewer only
            // (/interlock-review okay to transition?): it rides the envelope as
            // the assignment and the builder never sees it.
            const question =
              typeof input === "string" && input.trim() !== "" ? input.trim() : undefined
            void rpc
              .supervisionCheckpoint({ sessionID, ...(question === undefined ? {} : { question }) }, request)
              .then((result: any) => debug(`checkpoint requested ${sessionID}: accepted=${result?.accepted}`))
              .catch((error) => debug(`checkpoint request ${sessionID} failed: ${String(error)}`))
          },
        },
        {
          id: "local.interlock.start",
          title: "Start the workflow instance for this project (user start)",
          group: "Workflow",
          palette: true,
          slash: { name: "interlock-start" },
          run: () => {
            const sessionID = context.ui.router.current()?.sessionID
            if (!sessionID) return
            // Increment 11 (A31) — the user-only instance start:
            // pins the playbook and policy, records the adoption
            // baseline, begins cycle 1. Refused while an instance is
            // active; the builder can never mint one.
            void rpc
              .workflowStart({ sessionID }, request)
              .then((result: any) => {
                debug(`start ${sessionID}: started=${result?.started} ${result?.reason ?? ""}`)
                if (result?.started === false && result?.reason) {
                  void context.ui.toast.show({ title: "Start refused", message: result.reason })
                }
                void refreshBadge(sessionID)
              })
              .catch((error) => {
                // A31 follow-up: a rejected call must never be silent —
                // the live pass showed a stale server swallowing the
                // start command into invisible debug output.
                debug(`start ${sessionID} failed: ${String(error)}`)
                void context.ui.toast.show({ title: "Start failed", message: String(error?.message ?? error) })
              })
          },
        },
        {
          id: "local.interlock.transition",
          title: "Approve the pending workflow transition (user grant)",
          group: "Workflow",
          palette: true,
          slash: { name: "interlock-transition", arguments: true },
          run: (input?: string) => {
            const sessionID = context.ui.router.current()?.sessionID
            if (!sessionID) return
            // Increment 10 — the user-only grant surface (§10). Blank target
            // means the pending transition's own target. The server pins
            // source: USER_GRANT_SOURCE; the builder can never forge it.
            const to = typeof input === "string" && input.trim() !== "" ? input.trim() : undefined
            void rpc
              .workflowTransition({ sessionID, ...(to === undefined ? {} : { to }) }, request)
              .then((result: any) => {
                debug(`transition ${sessionID}: advanced=${result?.advanced} ${result?.reason ?? ""}`)
                if (result?.advanced === false && result?.reason) {
                  void context.ui.toast.show({
                    title: "Transition blocked",
                    message: result.reason,
                  })
                }
                void refreshBadge(sessionID)
              })
              .catch((error) => {
                debug(`transition ${sessionID} failed: ${String(error)}`)
                void context.ui.toast.show({ title: "Transition failed", message: String(error?.message ?? error) })
              })
          },
        },
      ],
    }))

    context.ui.slot({
      append: "prompt.footer.status",
      render: (props: { sessionID?: string }) => {
        const sessionID = props?.sessionID ?? context.ui.router.current()?.sessionID
        if (!sessionID) return null
        const badge = badges[sessionID]
        if (badge === undefined) {
          void refreshBadge(sessionID)
          return null
        }
        if (!badge.active && !badge.degraded) return null
        const parts = [badge.degraded ? "interlock:degraded" : `interlock:${badge.mode}`]
        if (badge.stage) parts.push(badge.stage)
        // Increment 11 — the last gate judgment beside the stage: the
        // decision-relevant fact at a gate, distinct from the per-turn
        // review verdict below (a just-granted stage next to a stale
        // turn concern read as a contradiction live).
        if (badge.gate) parts.push(`gate:${badge.gate.outcome}`)
        if (badge.hasUnresolved) parts.push(`${badge.attempts}/${badge.limit}`)
        if (badge.episodeMode === "collab") parts.push("collab")
        if (badge.muted) parts.push("muted")
        if (badge.blocked) parts.push("waiting-on-you")
        if (badge.reviewing) parts.push("reviewing")
        if (badge.findingsWaiting) parts.push("findings")
        if (badge.review) {
          parts.push(`review:${reviewOutcome(badge.review)}`)
          parts.push(badge.review.checkpointID.slice(0, 12))
        }
        const label = parts.join(" ")
        const glow = badge.reviewing && pulse.on ? PULSE_COLOR : base
        return (
          <box onMouseDown={() => void openPanel(sessionID)}>
            <text fg={glow}>{label}</text>
          </box>
        )
      },
    })

    return () => {
      stopConfig()
      stopUpdated()
      stopEscalation()
      clearInterval(pulseTimer)
      void context.renderer.idle().then(() => markdownStyle.destroy())
    }
  },
})
