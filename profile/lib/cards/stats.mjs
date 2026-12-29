import { Animator } from "../anim.mjs";
import { cardFrame, renderSvg, rect, sampleBadge, sectionTitle, text } from "../svg.mjs";
import { clamp, formatNumber } from "../util.mjs";

const WIDTH = 630;
const HEIGHT = 430;
const BLOCK_HEIGHT = 16;
const BLOCK_GAP = 4;
const BLOCK_PITCH = BLOCK_HEIGHT + BLOCK_GAP;
const MAX_BLOCKS = 12;

export async function renderStats(ctx, t, options = {}) {
  const anim = new Animator(options);
  const parts = [cardFrame(t, WIDTH, HEIGHT)];
  const stats = ctx.data.stats;

  parts.push(sectionTitle(t, 36, 58, "Stats"));
  parts.push(text(142, 57, "log scale", { size: 12, weight: 600, fill: t.muted, opacity: 0.85 }));
  if (ctx.sample) parts.push(sampleBadge(t, WIDTH - 36 - 122, 32));

  const entries = [
    { label: "Commits", value: Number(stats.commits) || 0 },
    { label: "PRs", value: Number(stats.pullRequests) || 0 },
    { label: "Issues", value: Number(stats.issues) || 0 },
    { label: "Stars", value: Number(stats.stars) || 0 },
    { label: "Repos", value: Number(stats.repos) || 0 }
  ];

  const maxValue = Math.max(1, ...entries.map((entry) => entry.value));
  const maxLog = Math.log10(maxValue + 1);
  const baselineY = 368;
  const centers = [66, 190.5, 315, 439.5, 564];
  const towerWidth = 64;

  for (let x = 30; x <= 598; x += 8) {
    parts.push(rect(x, baselineY + 3, 4, 4, { fill: t.border, rx: 1 }));
  }

  entries.forEach((entry, towerIndex) => {
    const center = centers[towerIndex];
    const ratio = maxLog > 0 ? Math.log10(entry.value + 1) / maxLog : 0;
    const blocks = entry.value <= 0 ? 0 : clamp(Math.round(2 + ratio * 10), 2, MAX_BLOCKS);
    const towerDelay = towerIndex * 65;
    const topY = baselineY - (blocks * BLOCK_PITCH - BLOCK_GAP);
    const x = center - towerWidth / 2;

    for (let block = 0; block < blocks; block += 1) {
      const y = baselineY - (block + 1) * BLOCK_HEIGHT - block * BLOCK_GAP;
      const delay = towerDelay + block * 72;
      parts.push(
        rect(x, y, towerWidth, BLOCK_HEIGHT, {
          fill: t.accent,
          rx: 3,
          opacity: block === blocks - 1 ? 1 : 0.86,
          cls: anim.classFor("drop", { start: 420, delay, step: 40 })
        })
      );
    }

    const numberDelay = towerDelay + blocks * 72 + 90;
    parts.push(
      `<g class="${anim.classFor("fade", { start: 420, delay: numberDelay, step: 40 })}">`,
      text(center, topY - 14, formatNumber(entry.value), {
        size: 30,
        weight: 800,
        fill: t.text,
        anchor: "middle"
      }),
      `</g>`,
      `<g class="${anim.classFor("fade", { start: 420, delay: towerDelay + 140, step: 40 })}">`,
      text(center, 398, entry.label, { size: 15, weight: 600, fill: t.muted, anchor: "middle" }),
      `</g>`
    );
  });

  const title =
    `GitHub stats (log scale): ${formatNumber(stats.commits)} commits, ` +
    `${formatNumber(stats.pullRequests)} pull requests, ${formatNumber(stats.issues)} issues, ` +
    `${formatNumber(stats.stars)} stars, ${formatNumber(stats.repos)} repos` +
    (ctx.sample ? " — sample data" : "");

  return renderSvg({
    width: WIDTH,
    height: HEIGHT,
    title,
    body: parts.join("\n"),
    css: anim.render()
  });
}
