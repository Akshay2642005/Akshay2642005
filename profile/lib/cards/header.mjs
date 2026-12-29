import { Animator } from "../anim.mjs";
import { nameLayout } from "../pixel-font.mjs";
import { cardFrame, n, rect, renderSvg, text } from "../svg.mjs";
import { fitText, seededRandom } from "../util.mjs";

const WIDTH = 1280;
const HEIGHT = 420;

export async function renderHeader(ctx, t, options = {}) {
  const anim = new Animator(options);
  const parts = [cardFrame(t, WIDTH, HEIGHT)];

  const photoX = 28;
  const photoY = 20.7;
  const photoPitch = 9.5;
  const photoSize = 8.2;
  const gridSize = ctx.photo.gridSize;

  parts.push(
    rect(photoX - 5.5, photoY - 5.5, gridSize * photoPitch + 2.2, gridSize * photoPitch + 2.2, {
      rx: 11,
      fill: "none",
      stroke: t.border,
      strokeWidth: 1.2
    })
  );

  const photoCells = [...ctx.photo.cells].sort((a, b) => Number(a.empty) - Number(b.empty) || a.row - b.row || a.column - b.column);
  for (const cell of photoCells) {
    const delay = ((cell.column + cell.row) / (2 * (gridSize - 1))) * 780;
    const cls = anim.classFor("pop", { start: 180, delay, step: 40 });
    const fill = cell.empty ? t.levels[0] : t.photoShades[cell.shade];
    parts.push(
      rect(photoX + cell.column * photoPitch, photoY + cell.row * photoPitch, photoSize, photoSize, {
        fill,
        rx: 1.8,
        cls
      })
    );
  }

  for (let y = 42; y <= 378; y += 14) {
    parts.push(rect(432, y, 4, 4, { fill: t.border, rx: 1 }));
  }

  const layout = nameLayout(ctx.config.name);
  const columns = layout.glyphColumns + 2;
  const rows = 9;
  const rightX = 462;
  const rightWidth = 780;
  const gridTop = 52;
  const gap = 3;
  const pitch = Math.min(22, rightWidth / columns);
  const cell = pitch - gap;
  const gridWidth = columns * pitch - gap;
  const gridHeight = rows * pitch - gap;
  const gridX = rightX + (rightWidth - gridWidth) / 2;
  const nameCellSet = new Set(layout.cells.map((entry) => `${entry.column + 1},${entry.row + 1}`));
  const random = seededRandom(`${ctx.config.username}:${ctx.config.name}:header`);

  const gridRects = [];
  const nameRects = [];
  const nameCellRects = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = gridX + column * pitch;
      const y = gridTop + row * pitch;
      const roll = random();
      let level = 0;
      if (roll > 0.92) level = 3;
      else if (roll > 0.66) level = 2;
      else if (roll > 0.28) level = 1;
      const gridDelay = (column / (columns - 1)) * 260 + (row / (rows - 1)) * 180;
      const gridClass = anim.classFor("pop", { start: 120, delay: gridDelay, step: 40 });
      gridRects.push(rect(x, y, cell, cell, { fill: t.levels[level], rx: 2.2, cls: gridClass }));
      if (nameCellSet.has(`${column},${row}`)) {
        const nameDelay = (column / (columns - 1)) * 1150;
        const nameClass = anim.classFor("light", { start: 980, delay: nameDelay, step: 40 });
        nameRects.push(rect(x, y, cell, cell, { fill: t.deep, rx: 2.2, cls: nameClass }));
        nameCellRects.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(cell)}" height="${n(cell)}" rx="2.2"/>`);
      }
    }
  }

  const bandWidth = Math.max(150, gridWidth * 0.28);
  const sweepDistance = gridWidth + bandWidth + 16;
  const sweepClass = "name-sweep";
  anim.custom(
    `@keyframes sweep{0%,26%{opacity:0;transform:translateX(0px)}29%{opacity:.65}42%{opacity:.65;transform:translateX(${n(sweepDistance)}px)}45%,100%{opacity:0;transform:translateX(${n(sweepDistance)}px)}}`,
    `.${sweepClass}{transform-box:view-box;transform-origin:0 0;animation:sweep ${anim.duration}s cubic-bezier(.3,.1,.3,1) infinite both}`
  );

  parts.push(rect(gridX - 5, gridTop - 5, gridWidth + 10, gridHeight + 10, { rx: 10, fill: "none", stroke: t.border, strokeWidth: 1.2 }));
  parts.push(...gridRects, ...nameRects);

  const sweepGradient = `
    <linearGradient id="nameSweep" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset=".48" stop-color="#FFFFFF" stop-opacity=".85"/>
      <stop offset=".52" stop-color="#FFE1DB" stop-opacity=".85"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="nameLitClip">
      ${nameCellRects.join("")}
    </clipPath>
  `;
  parts.push(
    `<g clip-path="url(#nameLitClip)">`,
    `<rect class="${sweepClass}" x="${n(gridX - bandWidth)}" y="${n(gridTop - 2)}" width="${n(bandWidth)}" height="${n(gridHeight + 4)}" fill="url(#nameSweep)" opacity="0"/>`,
    `</g>`
  );

  const roleMax = Math.floor(rightWidth / (23 * 0.6));
  const role = fitText(ctx.config.role, roleMax);
  parts.push(
    `<g class="${anim.classFor("fade", { start: 2650, delay: 0, step: 40 })}">`,
    text(rightX, 302, role, { size: 23, weight: 700, fill: t.text }),
    `</g>`,
    `<g class="${anim.classFor("fade", { start: 2850, delay: 0, step: 40 })}">`,
    rect(rightX + 1, 326, 10, 10, { fill: t.accent, rx: 2 }),
    text(rightX + 23, 340, ctx.config.location, { size: 19, weight: 600, fill: t.muted }),
    `</g>`
  );

  const title = `${ctx.config.name} — ${ctx.config.role}, ${ctx.config.location}`;
  return renderSvg({
    width: WIDTH,
    height: HEIGHT,
    title,
    body: parts.join("\n"),
    defs: sweepGradient,
    css: anim.render()
  });
}
