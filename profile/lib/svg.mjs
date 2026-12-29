import { buildFontCss } from "./fonts.mjs";
import { escapeXml, round } from "./util.mjs";

const BASE_CSS = `
text{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}
`;

export function n(value) {
  return round(value, 2);
}

export function rect(x, y, width, height, { fill, rx = 0, opacity, cls, stroke, strokeWidth, extra = "" } = {}) {
  const attributes = [
    `x="${n(x)}"`,
    `y="${n(y)}"`,
    `width="${n(width)}"`,
    `height="${n(height)}"`,
    rx ? `rx="${n(rx)}"` : "",
    fill ? `fill="${fill}"` : "",
    opacity !== undefined ? `opacity="${opacity}"` : "",
    stroke ? `stroke="${stroke}"` : "",
    strokeWidth !== undefined ? `stroke-width="${strokeWidth}"` : "",
    cls ? `class="${cls}"` : "",
    extra
  ].filter(Boolean);
  return `<rect ${attributes.join(" ")}/>`;
}

export function text(x, y, content, { size = 16, weight = 600, fill, anchor = "start", spacing, opacity, cls, extra = "" } = {}) {
  const attributes = [
    `x="${n(x)}"`,
    `y="${n(y)}"`,
    `font-size="${n(size)}"`,
    `font-weight="${weight}"`,
    fill ? `fill="${fill}"` : "",
    anchor !== "start" ? `text-anchor="${anchor}"` : "",
    spacing !== undefined ? `letter-spacing="${n(spacing)}"` : "",
    opacity !== undefined ? `fill-opacity="${opacity}"` : "",
    cls ? `class="${cls}"` : "",
    extra
  ].filter(Boolean);
  return `<text ${attributes.join(" ")}>${escapeXml(content)}</text>`;
}

export function cardFrame(t, width, height, rx = 18) {
  return rect(0.75, 0.75, width - 1.5, height - 1.5, {
    fill: t.card,
    rx,
    stroke: t.border,
    strokeWidth: 1.5
  });
}

export function sampleBadge(t, x, y) {
  const label = "Sample data";
  const width = 122;
  const height = 28;
  return [
    `<g>`,
    rect(x, y, width, height, { fill: t.badge, rx: 6 }),
    rect(x + 10, y + 10, 8, 8, { fill: t.accent, rx: 1.5 }),
    text(x + 26, y + 19, label, { size: 13, weight: 600, fill: t.muted }),
    `</g>`
  ].join("");
}

export function sectionTitle(t, x, y, title, { size = 22, weight = 700, fill = t.text } = {}) {
  return [
    rect(x, y - 15, 10, 10, { fill: t.accent, rx: 2 }),
    text(x + 20, y, title, { size, weight, fill })
  ].join("");
}

export async function renderSvg({ width, height, title, body, defs = "", css = "" }) {
  const fontCss = await buildFontCss(body);
  const style = [fontCss, BASE_CSS, css].filter(Boolean).join("\n");
  const safeStyle = style.replaceAll("]]>", "]]]]><![CDATA[>");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">`,
    `<title>${escapeXml(title)}</title>`,
    defs ? `<defs>${defs}</defs>` : "",
    `<style><![CDATA[${safeStyle}]]></style>`,
    body,
    `</svg>`,
    ``
  ]
    .filter((line) => line !== "")
    .join("\n");
}
