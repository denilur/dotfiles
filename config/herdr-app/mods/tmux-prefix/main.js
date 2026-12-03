import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, closeOverlay, focused, hc, nextCommand, openOverlay, props, run, theme } from "herdr";

const REPEAT_MS = 500;

function newWorktree() {
  const target = focused();
  if (!target?.space) return;
  openOverlay({ mod: "worktree", kind: "dialog", width: 460, height: 280,
    props: { space: target.space, folder: target.cwd, action: "new" } });
}

const bindings = new Map([
  ["c", { command: "tab.new" }],
  ["n", { command: "tab.next" }],
  ["p", { command: "tab.prev" }],
  ["w", { command: "mod.open", args: { name: "space-picker" } }],
  ["s", { command: "mod.open", args: { name: "space-picker" } }],
  ["S", { command: "space.new" }],
  ["a", { command: "mod.open", args: { name: "agents-rts" } }],
  ["A", { command: "mod.open", args: { name: "agent-launch-menu" } }],
  ["N", { action: newWorktree }],
  ["g", { command: "tab.new", args: { name: "Lazygit", argv: ["lazygit"] } }],
  [",", { command: "tab.rename" }],
  ["v", { command: "pane.split", args: { direction: "right" } }],
  ["h", { command: "pane.split", args: { direction: "down" } }],
  ["z", { command: "pane.zoom" }],
  ["/", { command: "terminal.search" }],
  ["?", { command: "terminal.search" }],
  ["[", { command: "mod.open", args: { name: "copy-mode" } }],
  ["]", { command: "terminal.paste" }],
  ["d", { command: "window.minimize" }],
  ...["left", "down", "up", "right"].map(direction => [direction, {
    command: "pane.go", args: { direction }, repeat: true,
  }]),
  ...[["H", "left", 5], ["J", "down", 3], ["K", "up", 3], ["L", "right", 5]].map(
    ([key, direction, px]) => [key, { command: "pane.resize", args: { direction, px }, repeat: true }],
  ),
  ...Array.from({ length: 9 }, (_, i) => [String(i + 1), {
    command: "tab.select", args: { index: i + 1 },
  }]),
]);

const hints = [
  ["v / h", "Split right / down"],
  ["Arrows / H J K L", "Focus / resize pane"],
  ["z / x / X", "Zoom pane / close pane / close tab"],
  ["c / n / p / 1–9", "New, next, previous, select tab"],
  [", / s / S", "Rename tab / pick / new session"],
  ["a / A / N", "Pick / new agent / new worktree"],
  ["g", "Open lazygit in a new tab"],
  ["[  ]  /  ?", "Copy mode, paste, search"],
  ["d", "Minimize window"],
];

export default class TmuxPrefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.repeat = false;
    this.generation = 0;
    if (checking()) return;
    cx.spawn(async (cx) => {
      for (;;) {
        if (await nextCommand() === "send-prefix") this.send("ctrl+a", cx);
      }
    });
  }

  dismiss() {
    closeOverlay(props().overlay);
  }

  send(key, cx) {
    const terminal = focused()?.terminal;
    if (terminal) {
      const pending = hc(["keys", terminal, key]);
      cx.spawn(async () => {
        const result = await pending;
        if (result.code !== 0) console.log(`tmux-prefix: ${result.stderr}`);
      });
    }
    this.dismiss();
  }

  confirmClose(key) {
    const target = focused();
    this.dismiss();
    if (key === "x" && target?.pane) {
      openOverlay({ mod: "confirm-close", kind: "dialog", width: 330, height: 150, props: {
        title: "Close pane?", detail: "This ends the terminal in the pane.",
        command: { name: "pane.close", args: { pane: target.pane } },
      } });
    }
    if (key === "X" && target?.tab) {
      openOverlay({ mod: "confirm-close", kind: "dialog", width: 330, height: 150, props: {
        title: "Close tab?", detail: "This ends the terminals in the tab.",
        command: { name: "tab.close", args: { id: target.tab, confirmed: true } },
      } });
    }
  }

  key(event, cx) {
    cx.stop_propagation();
    const { key, key_char: char, keystroke, modifiers, is_held: held } = event;
    if (key === "escape") return this.dismiss();
    if (keystroke === "ctrl-a") return this.send("ctrl+a", cx);
    if (modifiers.control || modifiers.alt || modifiers.platform || modifiers.function) {
      return this.dismiss();
    }

    const input = modifiers.shift && /^[a-z]$/.test(key) ? key.toUpperCase() : char || key;
    if (!this.repeat && (input === "x" || input === "X") && !held) {
      return this.confirmClose(input);
    }

    const binding = bindings.get(input);
    if (!binding || (this.repeat && !binding.repeat)) {
      if (this.repeat && !modifiers.shift && (/^[a-z0-9]$/.test(input) || ["space", "enter", "tab", "backspace"].includes(key))) {
        return this.send(input === " " ? "space" : key, cx);
      }
      return this.dismiss();
    }

    if (!binding.repeat) this.dismiss();
    if (binding.action) binding.action();
    else run(binding.command, binding.args);
    if (binding.repeat) {
      this.repeat = true;
      const generation = ++this.generation;
      cx.timer.after(REPEAT_MS, () => {
        if (this.generation === generation) this.dismiss();
      });
      cx.notify();
    }
  }

  render() {
    const colors = theme();
    return v_flex().id("tmux-prefix").track_focus(this.handle)
      .on_key_down((event, cx) => this.key(event, cx))
      .size_full().p(14).gap(8).bg(colors.popover).text_color(colors.foreground).text_size(12)
      .child(h_flex().justify_between()
        .child(div().font_semibold().child(this.repeat ? "Repeat" : "Ctrl+A"))
        .child(div().text_color(colors.muted).child("Esc to cancel")))
      .child(v_flex().h(216).min_h(0).overflow_y_scrollbar().children(hints.map(([keys, label]) =>
        h_flex().h(24).flex_none().items_center().gap(8)
          .child(div().w(110).text_color(colors.accent).child(keys))
          .child(div().child(label)))))
      .child(div().text_color(colors.muted).child("Ctrl+A again sends Ctrl+A to the terminal"));
  }
}
