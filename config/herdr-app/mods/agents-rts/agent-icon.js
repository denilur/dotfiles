import { div, image, svg } from "gpui-kit";

const LOGOS = new Map([
  ["opencode", "opencode"],
  ["codex", "codex"],
  ["codexcli", "codex"],
  ["claude", "claude"],
  ["claudecode", "claude"],
]);

export function agentIcon(agent, size, color) {
  const program = agent.program;
  const logo = [agent.app, program?.key, program?.name]
    .map(value => LOGOS.get(value?.toLowerCase().replace(/[^a-z]/g, "")))
    .find(Boolean);
  if (logo) {
    const logoSize = size === 16 ? 24 : 20;
    return div().id(`logo-${agent.address}`).size(logoSize + 2).flex_none().flex().items_center().justify_center()
      .tooltip(program?.name ?? agent.app ?? logo)
      .child(image(`mods/agents-rts/logos/${logo}.png`).size(logoSize));
  }
  if (!program?.icon) return null;
  return program.tint ? svg(program.icon).size(size).flex_none().text_color(color) : image(program.icon).size(size).flex_none();
}
