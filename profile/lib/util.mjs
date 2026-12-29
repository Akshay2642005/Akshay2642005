import { createHash } from "node:crypto";

export function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function unescapeXml(value) {
  return String(value)
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

export function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(Math.round(Number(value) || 0));
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function textWidth(text, fontSize) {
  return [...String(text)].length * fontSize * 0.6;
}

export function fitText(text, maxChars) {
  const chars = [...String(text)];
  if (chars.length <= maxChars) return chars.join("");
  return `${chars.slice(0, Math.max(0, maxChars - 1)).join("")}…`;
}

export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if ([...candidate].length <= maxChars) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);

  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = fitText(`${kept[maxLines - 1]} ${lines.slice(maxLines).join(" ")}`, maxChars);
    return kept;
  }
  return lines.map((entry) => fitText(entry, maxChars));
}

export function seededRandom(seed) {
  let state = createHash("sha1").update(String(seed)).digest().readUInt32LE(0);
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shortHash(text) {
  return createHash("sha1").update(String(text)).digest("hex").slice(0, 7);
}

export function quantize(value, step = 40) {
  return Math.round(value / step) * step;
}

export function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

export function parseIsoDate(value) {
  const [year, month, day] = String(value).split("-").map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1));
}

export function addDays(date, days) {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatMonth(value) {
  const date = value instanceof Date ? value : parseIsoDate(value);
  return MONTHS_SHORT[date.getUTCMonth()];
}

export function formatDateRange(start, end) {
  if (!start || !end) return "—";
  const a = start instanceof Date ? start : parseIsoDate(start);
  const b = end instanceof Date ? end : parseIsoDate(end);
  const yearA = a.getUTCFullYear();
  const yearB = b.getUTCFullYear();
  const left = `${MONTHS_SHORT[a.getUTCMonth()]} ${String(a.getUTCDate()).padStart(2, "0")}${yearA !== yearB ? `, ${yearA}` : ""}`;
  const right = `${MONTHS_SHORT[b.getUTCMonth()]} ${String(b.getUTCDate()).padStart(2, "0")}, ${yearB}`;
  return `${left} – ${right}`;
}

export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${formatNumber(count)} ${count === 1 ? singular : pluralForm}`;
}

export function levelForCount(count) {
  if (!count || count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}
