import { div, svg } from "gpui-kit";
import { Input, InputState, ScrollHandle, h_flex, v_flex } from "gpui-base";
import { agents, closeOverlay, focused, openOverlay, props, run, theme } from "herdr";
import { agentIcon } from "./agent-icon.js";
import { pixelStatus } from "./pixel-status.js";

const ROW_HEIGHT = 40;
const MAX_LIST_HEIGHT = 228;

export class AgentPicker {
  constructor(cx) {
    this.handle = cx.focus_handle();
    this.scroll = ScrollHandle.new();
    cx.bind_keys([
      ...["h", "j", "k", "l"].map(key => ({
        keystroke: `ctrl-${key}`, context: "AgentPicker",
        action: key === "h" || key === "k" ? "agent_picker_prev" : "agent_picker_next",
      })),
      { keystroke: "ctrl-d", context: "AgentPicker", action: "agent_picker_close_selected" },
    ]);
    this.selected = focused()?.agent ?? null;
    this.input = InputState.new({ placeholder: "Search agents, tabs or spaces…" });
    this.input.on("change", (_event, cx) => {
      this.selected = null;
      if (this.rows().length) this.scroll.scroll_to_item(0);
      cx.notify();
    });
    this.input.on("submit", () => {
      const rows = this.rows();
      this.go(rows[this.index(rows)]);
    });
    this.scroll.scroll_to_item(this.index(this.rows()));
    this.input.focus();
  }

  rows() {
    const words = this.input.value().trim().toLowerCase().split(/\s+/).filter(Boolean);
    return agents().map(agent => {
      const program = agent.program?.name || agent.app || "Agent";
      const tab = /^\d+$/.test(agent.tab_name) ? "" : agent.tab_name;
      const title = agent.pane_name || tab || agent.title || program;
      const detail = [agent.space_name, program].filter(Boolean).join(" · ");
      const search = [title, detail, agent.tab_name, agent.app, agent.address].join(" ").toLowerCase();
      return { agent, title, detail, search };
    }).filter(row => words.every(word => row.search.includes(word)));
  }

  index(rows) {
    return Math.max(0, rows.findIndex(({ agent }) => agent.address === this.selected));
  }

  close() {
    closeOverlay(props().overlay);
  }

  go(row) {
    if (!row) return;
    this.close();
    run("agent.focus", { terminal: row.agent.address });
  }

  confirmClose(row, cx) {
    cx.stop_propagation();
    if (!row) return;
    this.close();
    openOverlay({ mod: "confirm-close", kind: "dialog", width: 330, height: 150, props: {
      title: "Close agent?", detail: `This ends ${row.title} and its dependent sub-agents.`,
      command: { name: "terminal.kill", args: { terminal: row.agent.address } },
    } });
  }

  move(step, rows, cx) {
    cx.stop_propagation();
    if (!rows.length) return;
    const next = (this.index(rows) + step + rows.length) % rows.length;
    this.selected = rows[next].agent.address;
    this.scroll.scroll_to_item(next);
    cx.notify();
  }

  render() {
    const t = theme();
    const rows = this.rows();
    const selected = this.index(rows);

    return v_flex().id("agent-picker").track_focus(this.handle)
      .key_context("AgentPicker")
      .on_action("agent_picker_prev", (_e, cx) => this.move(-1, rows, cx))
      .on_action("agent_picker_next", (_e, cx) => this.move(1, rows, cx))
      .on_action("agent_picker_close_selected", (_e, cx) => this.confirmClose(rows[selected], cx))
      .w_full().min_h(0).p(18).gap(10).bg(t.popover).text_size(13)
      .on_key_down((event, cx) => {
        if (event.key === "escape") {
          cx.stop_propagation();
          this.close();
        } else if (event.key === "up" || event.key === "down") {
          this.move(event.key === "up" ? -1 : 1, rows, cx);
        }
      })
      .child(h_flex().items_center()
        .child(div().flex_1().text_size(15).font_semibold().text_color(t.foreground).child("Switch agent"))
        .when(Boolean(rows.length), el => el.child(div().text_size(11).text_color(t.dim).child("Ctrl+D close agent")))
        .child(div().id("agent-picker-esc").px(6).py(2).rounded(5).text_size(11).text_color(t.dim)
          .cursor_pointer().hover(s => s.bg(t.hover).text_color(t.foreground)).on_click(() => this.close()).child("Esc")))
      .child(h_flex().h(36).flex_none().px(10).gap(8).items_center().rounded(9)
        .border_1().border_color(t.accent).bg(t.background)
        .child(svg("mods/workspace-chrome/search.svg").size(15).text_color(t.dim))
        .child(Input.new(this.input).flex_1().h_full().text_size(12.8).text_color(t.foreground)))
      .child(v_flex().id("agent-picker-list").h(Math.min(MAX_LIST_HEIGHT, ROW_HEIGHT * Math.max(1, rows.length)))
        .min_h(0).overflow_y_scrollbar().track_scroll(this.scroll)
        .when(!rows.length, el => el.child(div().px(10).py(8).text_color(t.muted)
          .child(this.input.value().trim() ? "No matching agents" : "No agents reporting status")))
        .children(rows.map(({ agent, title, detail }, i) =>
          h_flex().id(`pick-${agent.address}`).h(ROW_HEIGHT).flex_none().px(10).gap(12).items_center().rounded(7)
            .cursor_pointer().when(i === selected, el => el.bg(t.selected)).hover(el => el.bg(t.hover))
            .on_click(() => this.go(rows[i]))
            .child(div().w(26).flex_none().flex().items_center().justify_center()
              .child(agentIcon(agent, 16, t.foreground) ?? svg("icons/agent.svg").size(16).text_color(t.muted)))
            .child(v_flex().flex_1().min_w(0).justify_center()
              .child(div().truncate().text_color(t.foreground).when(agent.focused, el => el.font_semibold()).child(title))
              .child(div().truncate().text_size(11).text_color(t.muted).child(detail)))
            .child(pixelStatus(`pick-${agent.address}`, agent.status, true)))));
  }
}
