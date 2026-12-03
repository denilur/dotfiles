import { writeSync } from "node:fs"
import { Plugin } from "@opencode/plugin/tui"

// Ring the tmux bell whenever opencode waits for the user: the agent's turn
// ended (done or failed), a permission prompt appeared, or a form/question
// awaits a reply.
//
// The bell rings only in the TUI instance that currently displays the
// session, so parallel opencode windows stay quiet. Open-tab membership is
// NOT enough: tab sets are shared between TUI instances in the same
// directory, so only the active route identifies the window the user is
// actually working in. tmux's `bell-action other` suppresses the bell while
// the opencode window is focused, so no focus checks are needed here.
export default Plugin.define({
  id: "dotfiles.tmux-bell",
  setup(context) {
    if (!process.env.TMUX || !process.stdout.isTTY) return

    const bell = () => writeSync(process.stdout.fd, "\x07")

    const displayedHere = (sessionID: string) => {
      const route = context.ui.router.current()
      return route?.type === "session" && route.sessionID === sessionID
    }

    // Subagent events (permissions, forms) surface in the root session's view.
    const ringsHere = (sessionID: string) => {
      if (displayedHere(sessionID)) return true
      const root = context.data.session.root(sessionID)
      return root !== undefined && root !== sessionID && displayedHere(root)
    }

    const stops: Array<() => void> = []

    // Turn finished — root sessions only; subagent completions are not user-facing.
    const turnEnded = (sessionID: string) => {
      if (context.data.session.get(sessionID)?.parentID) return
      if (ringsHere(sessionID)) bell()
    }
    stops.push(context.data.on("session.execution.succeeded", (event) => turnEnded(event.data.sessionID)))
    stops.push(context.data.on("session.execution.failed", (event) => turnEnded(event.data.sessionID)))

    // Awaiting a permission decision or a form reply.
    stops.push(
      context.data.on("permission.asked", (event) => {
        if (ringsHere(event.data.sessionID)) bell()
      }),
    )
    stops.push(
      context.data.on("form.created", (event) => {
        if (ringsHere(event.data.form.sessionID)) bell()
      }),
    )

    return () => {
      for (const stop of stops) stop()
    }
  },
})
