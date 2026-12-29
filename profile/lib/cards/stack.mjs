import { Animator } from "../anim.mjs";
import { iconMarkup, resolveIcon } from "../icons.mjs";
import { cardFrame, renderSvg, rect, sectionTitle, text } from "../svg.mjs";
import { fitText } from "../util.mjs";

const WIDTH = 1280;
const TILE = 136;
const GAP = 16;
const COLUMNS = 8;

export async function renderStack(ctx, t, options = {}) {
  const anim = new Animator(options);
  const tools = ctx.config.stack;
  const rows = Math.max(1, Math.ceil(tools.length / COLUMNS));
  const height = 132 + rows * TILE + (rows - 1) * GAP;
  const parts = [cardFrame(t, WIDTH, height)];

  parts.push(sectionTitle(t, 44, 58, "Stack"));
  parts.push(
    text(WIDTH - 44, 58, `${tools.length} tools`, {
      size: 15,
      weight: 600,
      fill: t.muted,
      anchor: "end"
    })
  );

  tools.forEach((tool, index) => {
    const row = Math.floor(index / COLUMNS);
    const column = index % COLUMNS;
    const x = 40 + column * (TILE + GAP);
    const y = 92 + row * (TILE + GAP);
    const delay = index * 95;
    const flipClass = anim.classFor("flip", { start: 360, delay, step: 40 });
    const icon = resolveIcon(tool);

    parts.push(
      `<g class="${flipClass}">`,
      rect(x, y, TILE, TILE, {
        fill: t.levels[0],
        rx: 10,
        stroke: t.border,
        strokeWidth: 1
      }),
      text(x + 12, y + 21, String(index + 1).padStart(2, "0"), {
        size: 11,
        weight: 600,
        fill: t.muted,
        opacity: 0.8
      }),
      rect(x + TILE - 18, y + 12, 6, 6, { fill: t.accent, rx: 1.2 }),
      iconMarkup(icon, { x: x + (TILE - 46) / 2, y: y + 23, size: 46, color: t.accent }),
      text(x + TILE / 2, y + TILE - 22, fitText(tool, 12), {
        size: 16,
        weight: 700,
        fill: t.text,
        anchor: "middle"
      }),
      `</g>`
    );
  });

  return renderSvg({
    width: WIDTH,
    height,
    title: `Stack: ${tools.join(", ")}`,
    body: parts.join("\n"),
    css: anim.render()
  });
}
