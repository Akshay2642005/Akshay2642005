import { Animator } from "../anim.mjs";
import { cardFrame, renderSvg, rect, sampleBadge, sectionTitle, text } from "../svg.mjs";
import { fitText } from "../util.mjs";

const WIDTH = 630;
const HEIGHT = 430;

export function buildSlices(languages) {
  const sorted = [...(languages || [])]
    .filter((entry) => entry && Number(entry.size) > 0)
    .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
  if (!sorted.length) return [];

  const top = sorted.slice(0, 4);
  const rest = sorted.slice(4);
  const slices = top.map((entry) => ({ name: entry.name, size: entry.size, other: false }));
  if (rest.length) {
    slices.push({
      name: "Other",
      size: rest.reduce((sum, entry) => sum + entry.size, 0),
      other: true
    });
  }

  const total = slices.reduce((sum, slice) => sum + slice.size, 0);
  const raw = slices.map((slice) => (slice.size / total) * 100);
  const floors = raw.map((value) => Math.floor(value));
  let remaining = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (let cursor = 0; remaining > 0; cursor = (cursor + 1) % order.length) {
    floors[order[cursor].index] += 1;
    remaining -= 1;
  }

  return slices.map((slice, index) => ({ ...slice, percent: floors[index] }));
}

function sliceColor(slice, index, t) {
  if (slice.other) return t.muted;
  return t.levels[4 - Math.min(index, 3)];
}

export async function renderLanguages(ctx, t, options = {}) {
  const anim = new Animator(options);
  const parts = [cardFrame(t, WIDTH, HEIGHT)];
  const slices = buildSlices(ctx.data.languages);

  parts.push(sectionTitle(t, 36, 58, "Languages"));
  if (ctx.sample) parts.push(sampleBadge(t, WIDTH - 36 - 122, 32));

  const gridX = 40;
  const gridY = 84;
  const cell = 28;
  const gap = 5.2;
  const pitch = cell + gap;
  const colors = [];
  slices.forEach((slice, index) => {
    for (let count = 0; count < slice.percent; count += 1) colors.push(sliceColor(slice, index, t));
  });

  for (let index = 0; index < 100; index += 1) {
    const column = index % 10;
    const row = Math.floor(index / 10);
    const x = gridX + column * pitch;
    const y = gridY + row * pitch;
    parts.push(rect(x, y, cell, cell, { fill: t.levels[0], rx: 4 }));
    if (index < colors.length) {
      const delay = index * 18;
      parts.push(
        rect(x, y, cell, cell, {
          fill: colors[index],
          rx: 4,
          cls: anim.classFor("pop", { start: 380, delay, step: 40 })
        })
      );
    }
  }

  const legendX = 402;
  const legendRight = 604;
  const rowHeight = 38;
  if (!slices.length) {
    parts.push(text(legendX, 244, "No language data yet", { size: 15, weight: 600, fill: t.muted }));
  } else {
    const legendTop = gridY + (10 * pitch - gap) / 2 - (slices.length * rowHeight) / 2;
    slices.forEach((slice, index) => {
      const y = legendTop + index * rowHeight;
      parts.push(
        rect(legendX, y + 3, 14, 14, { fill: sliceColor(slice, index, t), rx: 3 }),
        text(legendX + 24, y + 16, fitText(slice.name, 13), { size: 15, weight: 600, fill: t.text }),
        text(legendRight, y + 16, `${slice.percent}%`, { size: 15, weight: 700, fill: t.text, anchor: "end" })
      );
    });
    parts.push(
      text(legendRight, Math.max(398, legendTop + slices.length * rowHeight + 12), "1 square = 1%", {
        size: 12,
        weight: 600,
        fill: t.muted,
        anchor: "end"
      })
    );
  }

  const summary = slices.length
    ? slices.map((slice) => `${slice.name} ${slice.percent}%`).join(", ")
    : "no language data";
  const title = `Most used languages: ${summary}${ctx.sample ? " — sample data" : ""}`;

  return renderSvg({
    width: WIDTH,
    height: HEIGHT,
    title,
    body: parts.join("\n"),
    css: anim.render()
  });
}
