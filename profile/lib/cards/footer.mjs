import { Animator } from "../anim.mjs";
import { cardFrame, renderSvg, rect, text } from "../svg.mjs";
import { textWidth } from "../util.mjs";

const WIDTH = 1280;
const HEIGHT = 200;
const BLOCK_COUNT = 32;

export async function renderFooter(ctx, t, options = {}) {
  const anim = new Animator(options);
  const parts = [cardFrame(t, WIDTH, HEIGHT)];

  const command = "git push origin main";
  const commandSize = 24;
  const commandWidth = textWidth(command, commandSize);
  const promptGap = 22;
  const commandX = (WIDTH - (commandWidth + promptGap)) / 2 + promptGap;
  parts.push(
    rect(commandX - promptGap, 46, 12, 12, {
      fill: t.accent,
      rx: 2.5,
      cls: anim.classFor("pop", { start: 140, delay: 0, step: 40 })
    }),
    `<g class="${anim.classFor("fade", { start: 200, delay: 60, step: 40 })}">`,
    text(commandX, 60, command, { size: commandSize, weight: 700, fill: t.text }),
    `</g>`
  );

  const size = 28;
  const gap = 8;
  const barWidth = BLOCK_COUNT * size + (BLOCK_COUNT - 1) * gap;
  const barX = (WIDTH - barWidth) / 2;
  const barY = 92;
  for (let index = 0; index < BLOCK_COUNT; index += 1) {
    const x = barX + index * (size + gap);
    parts.push(rect(x, barY, size, size, { fill: t.levels[0], rx: 4 }));
    const delay = index * 68;
    parts.push(
      rect(x, barY, size, size, {
        fill: t.accent,
        rx: 4,
        opacity: index === BLOCK_COUNT - 1 ? 1 : 0.92,
        cls: anim.classFor("pop", { start: 340, delay, step: 40 })
      })
    );
  }

  const status = "Everything up-to-date";
  const statusSize = 24;
  const statusWidth = textWidth(status, statusSize);
  const statusMark = 12;
  const statusGap = 14;
  const statusX = (WIDTH - (statusWidth + statusMark + statusGap)) / 2;
  parts.push(
    `<g class="${anim.classFor("fade", { start: 3260, delay: 0, step: 40 })}">`,
    rect(statusX, 150, statusMark, statusMark, { fill: t.accent, rx: 2.5 }),
    text(statusX + statusMark + statusGap, 164, status, { size: statusSize, weight: 700, fill: t.accent }),
    `</g>`
  );

  for (const cornerX of [40, WIDTH - 40 - 3 * 9 + 3]) {
    for (let index = 0; index < 3; index += 1) {
      parts.push(rect(cornerX + index * 9, 26, 4, 4, { fill: index === 2 ? t.accent : t.border, rx: 1 }));
      parts.push(rect(cornerX + index * 9, HEIGHT - 30, 4, 4, { fill: index === 0 ? t.accent : t.border, rx: 1 }));
    }
  }

  return renderSvg({
    width: WIDTH,
    height: HEIGHT,
    title: "git push origin main — Everything up-to-date",
    body: parts.join("\n"),
    css: anim.render()
  });
}
