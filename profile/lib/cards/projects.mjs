import { Animator } from "../anim.mjs";
import { cardFrame, renderSvg, rect, text } from "../svg.mjs";
import { fitText, textWidth, wrapText } from "../util.mjs";

const HEADING_WIDTH = 1280;
const HEADING_HEIGHT = 128;
const CARD_WIDTH = 630;
const CARD_HEIGHT = 258;

export async function renderProjectsHeading(ctx, t, options = {}) {
  const anim = new Animator(options);
  const parts = [cardFrame(t, HEADING_WIDTH, HEADING_HEIGHT)];

  const motif = [2, 1, 0, 3, 2, 1, 4, 3, 2];
  motif.forEach((level, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    parts.push(
      rect(42 + column * 15, 40 + row * 15, 11, 11, {
        fill: t.levels[level],
        rx: 2.5,
        cls: anim.classFor("pop", { start: 180, delay: index * 40, step: 40 })
      })
    );
  });

  parts.push(
    `<g class="${anim.classFor("fade", { start: 220, delay: 60, step: 40 })}">`,
    text(104, 64, "Projects", { size: 30, weight: 800, fill: t.text }),
    `</g>`,
    `<g class="${anim.classFor("fade", { start: 260, delay: 160, step: 40 })}">`,
    text(104, 94, "Selected repositories", { size: 15, weight: 600, fill: t.muted }),
    `</g>`
  );

  const countLabel = `${String(ctx.config.projects.length).padStart(2, "0")} repositories`;
  parts.push(
    `<g class="${anim.classFor("fade", { start: 280, delay: 240, step: 40 })}">`,
    text(HEADING_WIDTH - 44, 64, countLabel, { size: 15, weight: 600, fill: t.muted, anchor: "end" }),
    `</g>`
  );
  for (let index = 0; index < 8; index += 1) {
    parts.push(
      rect(HEADING_WIDTH - 44 - (8 - index) * 10 + 2, 78, 4, 4, {
        fill: index === 7 ? t.accent : t.border,
        rx: 1,
        cls: anim.classFor("pop", { start: 320, delay: 180 + index * 35, step: 40 })
      })
    );
  }

  return renderSvg({
    width: HEADING_WIDTH,
    height: HEADING_HEIGHT,
    title: "Projects — selected repositories",
    body: parts.join("\n"),
    css: anim.render()
  });
}

export async function renderProject(t, project, options = {}) {
  const anim = new Animator(options);
  const parts = [cardFrame(t, CARD_WIDTH, CARD_HEIGHT)];

  parts.push(
    rect(36, 34, 10, 10, { fill: t.accent, rx: 2, cls: anim.classFor("pop", { start: 180, delay: 0, step: 40 }) }),
    `<g class="${anim.classFor("fade", { start: 220, delay: 30, step: 40 })}">`,
    text(56, 50, fitText(project.name, 24), { size: 26, weight: 800, fill: t.text }),
    `</g>`,
    `<g class="${anim.classFor("fade", { start: 260, delay: 120, step: 40 })}">`,
    `<g transform="translate(566 30) scale(1.2)" fill="none" stroke="${t.muted}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 24L24 6M10 6h14v14"/></g>`,
    `</g>`
  );

  const description = wrapText(project.description, 52, 2);
  description.forEach((line, lineIndex) => {
    parts.push(
      `<g class="${anim.classFor("fade", { start: 280, delay: 130 + lineIndex * 80, step: 40 })}">`,
      text(36, 102 + lineIndex * 27, line, { size: 18, weight: 400, fill: t.text }),
      `</g>`
    );
  });

  for (let x = 36; x <= 594; x += 8) {
    parts.push(rect(x, 170, 4, 4, { fill: t.border, rx: 1, opacity: 0.9 }));
  }

  const lang = fitText(project.language || "Text", 14);
  const footerClass = anim.classFor("fade", { start: 420, delay: 240, step: 40 });
  parts.push(
    `<g class="${footerClass}">`,
    rect(36, 202, 12, 12, { fill: t.accent, rx: 2.5 }),
    text(58, 215, lang, { size: 16, weight: 700, fill: t.text }),
    `</g>`
  );

  const langWidth = textWidth(lang, 16);
  const tags = (project.tags || []).slice(0, 3).map((tag) => String(tag));
  const tagStartMin = 36 + 12 + 10 + langWidth + 26;
  const tagSize = 12.5;
  const tagGap = 8;
  const chipPadding = 18;
  const maxTagWidth = 594 - tagStartMin;

  const measure = (list) =>
    list.reduce((sum, tag) => sum + textWidth(tag, tagSize) + chipPadding, 0) + Math.max(0, list.length - 1) * tagGap;

  while (tags.length > 1 && measure(tags) > maxTagWidth) {
    tags.pop();
  }
  if (tags.length === 1 && measure(tags) > maxTagWidth) {
    const maxChars = Math.max(3, Math.floor((maxTagWidth - chipPadding) / (tagSize * 0.6)));
    tags[0] = fitText(tags[0], maxChars);
  }

  const totalTagWidth = measure(tags);
  let tagX = 594 - totalTagWidth;
  tags.forEach((tag, tagIndex) => {
    const width = textWidth(tag, tagSize) + chipPadding;
    const cls = anim.classFor("fade", { start: 440, delay: 290 + tagIndex * 60, step: 40 });
    parts.push(
      `<g class="${cls}">`,
      rect(tagX, 196, width, 28, { fill: t.levels[0], rx: 5, stroke: t.border, strokeWidth: 1 }),
      text(tagX + chipPadding / 2, 214.5, tag, { size: tagSize, weight: 600, fill: t.muted }),
      `</g>`
    );
    tagX += width + tagGap;
  });

  const tagText = tags.join(", ");
  const title =
    `${project.name} — ${project.description} Main language ${project.language || "unknown"}` +
    (tagText ? `. Tags: ${tagText}` : "");

  return renderSvg({
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    title,
    body: parts.join("\n"),
    css: anim.render()
  });
}

export function projectSlug(project, index) {
  const slug = String(project.name || `project-${index + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || `project-${index + 1}`;
}
