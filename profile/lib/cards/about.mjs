import { Animator } from "../anim.mjs";
import { cardFrame, rect, renderSvg, sectionTitle, text } from "../svg.mjs";
import { fitText, shortHash, textWidth } from "../util.mjs";

const WIDTH = 1280;

export async function renderAbout(ctx, t, options = {}) {
  const anim = new Animator(options);
  const commits = ctx.config.about;
  const rowHeight = 74;
  const height = 112 + commits.length * rowHeight + 18;
  const parts = [cardFrame(t, WIDTH, height)];

  parts.push(sectionTitle(t, 44, 58, "git log --graph --oneline"));
  parts.push(
    text(WIDTH - 44, 58, `${commits.length} commits · main`, {
      size: 15,
      weight: 600,
      fill: t.muted,
      anchor: "end"
    })
  );

  const firstCenter = 136;
  const nodeX = 58;
  const nodeSize = 16;
  const step = Math.min(980, Math.max(520, Math.round(3500 / Math.max(1, commits.length))));
  const startAt = 420;

  for (let index = 0; index < commits.length - 1; index += 1) {
    const center = firstCenter + index * rowHeight;
    const fromY = center + nodeSize / 2 + 6;
    const toY = firstCenter + (index + 1) * rowHeight - nodeSize / 2 - 6;
    const samples = 5;
    for (let sample = 0; sample < samples; sample += 1) {
      const fraction = sample / (samples - 1);
      const y = fromY + (toY - fromY - 4) * fraction;
      const delay = index * step + 300 + fraction * (step - 340);
      const cls = anim.classFor("pop", { start: startAt, delay, step: 40 });
      parts.push(rect(nodeX + nodeSize / 2 - 2, y, 4, 4, { fill: t.levels[2], rx: 1, cls }));
    }
  }

  commits.forEach((commit, index) => {
    const center = firstCenter + index * rowHeight;
    const delay = index * step;
    const isHead = index === 0;
    const rowClass = anim.classFor("fade", { start: startAt, delay, step: 40 });

    if (isHead) {
      parts.push(
        rect(40, center - 29, WIDTH - 80, 58, {
          fill: t.levels[0],
          rx: 10,
          cls: rowClass
        })
      );
    }

    parts.push(
      rect(nodeX, center - nodeSize / 2, nodeSize, nodeSize, {
        fill: isHead ? t.accent : t.levels[3],
        rx: 3,
        cls: anim.classFor("pop", { start: startAt, delay, step: 40 })
      })
    );

    const hash = shortHash(`${commit.message}|${commit.date}`);
    const headTag = "(HEAD -> main)";
    const maxMessageChars = isHead ? 54 : 68;
    const message = fitText(commit.message, maxMessageChars);
    const messageSize = 21;
    const messageX = 196;
    const rowDelay = delay + 130;
    const textClass = anim.classFor("fade", { start: startAt, delay: rowDelay, step: 40 });

    parts.push(
      `<g class="${textClass}">`,
      text(96, center + 6, hash, { size: 16, weight: 700, fill: isHead ? t.accent : t.muted }),
      text(messageX, center + 7, message, { size: messageSize, weight: isHead ? 700 : 600, fill: t.text }),
      `</g>`
    );

    if (isHead) {
      const tagX = messageX + textWidth(message, messageSize) + 12;
      parts.push(
        `<g class="${anim.classFor("fade", { start: startAt, delay: rowDelay + 180, step: 40 })}">`,
        text(tagX, center + 7, headTag, { size: 19, weight: 700, fill: t.accent }),
        `</g>`
      );
    }

    parts.push(
      `<g class="${textClass}">`,
      text(WIDTH - 44, center + 5, commit.date, { size: 15, weight: 600, fill: t.muted, anchor: "end" }),
      `</g>`
    );
  });

  for (let index = 0; index < 18; index += 1) {
    parts.push(rect(WIDTH - 44 - 18 * 8 + index * 8, 84, 3, 3, { fill: t.border, rx: 0.8 }));
  }
  parts.push(text(44, height - 18, "newest first", { size: 12, weight: 600, fill: t.muted, opacity: 0.8 }));

  return renderSvg({
    width: WIDTH,
    height,
    title: `About ${ctx.config.name}: git log with ${commits.length} commits`,
    body: parts.join("\n"),
    css: anim.render()
  });
}
