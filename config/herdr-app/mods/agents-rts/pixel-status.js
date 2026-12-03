import { div } from "gpui-kit";
import { h_flex } from "gpui-base";

const CELL = 2;
const SPRITE_SIZE = 8 * CELL;
const STATUS = {
  working: {
    label: "Working", ink: "#FFD37D", shade: "#C88C40", well: "#352815", rim: "#A47B3F",
    pixels: ["......##", ".....#+#", "....#+#.", "...#+#..", ".##+#...", "..##....", ".#.##...", "+#......"],
  },
  blocked: {
    label: "Needs you", ink: "#FFAF9B", shade: "#D66854", well: "#3B201B", rim: "#B26452",
    pixels: [".++++++.", "+..##..+", "+..##..+", "+..##..+", ".+....+.", ".+.##+..", "..+..+..", "...++..."],
  },
  done: {
    label: "Done", ink: "#C9ED97", shade: "#83B651", well: "#263118", rim: "#789450",
    pixels: ["........", "......#+", ".....###", "##..###.", "+#####+.", ".####+..", "..##+...", "........"],
  },
  idle: {
    label: "Idle", ink: "#CBDDF8", shade: "#7EA2CB", well: "#202A39", rim: "#708BAE",
    pixels: [".######.", "..+..+..", "..+##+..", "...++...", "...++...", "..+..+..", "..+##+..", ".######."],
  },
  unknown: {
    label: "Unknown", ink: "#E2D6B9", shade: "#A79878", well: "#2D2820", rim: "#8C7C60",
    pixels: ["..++++..", ".+....+.", "+..##..+", "+..##..+", "+..##..+", "+......+", ".+....+.", "..++++.."],
  },
};

export function pixelStatus(id, state, showLabel = false) {
  const { label, ink, shade, well, rim, pixels } = STATUS[state] ?? STATUS.unknown;
  const sprite = div().relative().size(SPRITE_SIZE).flex_none().children(
    pixels.flatMap((line, y) => Array.from(line).flatMap((pixel, x) => pixel === "." ? [] : [
      div().absolute().left(x * CELL).top(y * CELL).size(CELL).bg(pixel === "#" ? ink : shade),
    ])),
  );
  return h_flex().id(`status-${id}`).h(showLabel ? 22 : 18).w(showLabel ? 83 : 18)
    .flex_none().items_center().justify_center().gap(4).border_1().border_color(rim).bg(well)
    .text_color(ink).text_size(10.5).font_semibold().accessibility_label(label)
    .when(!showLabel, el => el.tooltip(label))
    .child(sprite)
    .when(showLabel, el => el.child(div().whitespace_nowrap().child(label)));
}
