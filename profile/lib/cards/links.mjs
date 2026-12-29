import { Animator } from "../anim.mjs";
import { iconMarkup, resolveIcon } from "../icons.mjs";
import { cardFrame, renderSvg, rect, text } from "../svg.mjs";
import { fitText } from "../util.mjs";

const WIDTH = 300;
const HEIGHT = 96;

export function linkSlug(link) {
  const base = String(link.icon || link.label || "link")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "link";
}

export async function renderLink(t, link, options = {}) {
  const anim = new Animator(options);
  const parts = [cardFrame(t, WIDTH, HEIGHT, 16)];
  const icon = resolveIcon(link.label, link.icon);

  parts.push(
    `<g class="${anim.classFor("flip", { start: 200, delay: 0, step: 40 })}">`,
    rect(16, 22, 52, 52, { fill: t.levels[0], rx: 10, stroke: t.border, strokeWidth: 1 }),
    iconMarkup(icon, { x: 28, y: 34, size: 28, color: t.accent }),
    `</g>`,
    `<g class="${anim.classFor("fade", { start: 300, delay: 80, step: 40 })}">`,
    text(82, 55, fitText(link.label, 14), { size: 20, weight: 700, fill: t.text }),
    `</g>`,
    rect(270, 44, 8, 8, {
      fill: t.accent,
      rx: 1.5,
      cls: anim.classFor("pop", { start: 340, delay: 200, step: 40 })
    })
  );

  return {
    slug: linkSlug(link),
    label: link.label,
    url: link.url,
    svg: await renderSvg({
      width: WIDTH,
      height: HEIGHT,
      title: `${link.label} link`,
      body: parts.join("\n"),
      css: anim.render()
    }),
    width: WIDTH,
    height: HEIGHT
  };
}
