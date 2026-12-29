import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
import { unescapeXml } from "./util.mjs";

const LIB_DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT_DIR = path.resolve(LIB_DIR, "../../node_modules/@fontsource/jetbrains-mono/files");
const WEIGHT_FILES = {
  400: "jetbrains-mono-latin-400-normal.woff2",
  600: "jetbrains-mono-latin-600-normal.woff2",
  700: "jetbrains-mono-latin-700-normal.woff2",
  800: "jetbrains-mono-latin-800-normal.woff2"
};

const sourceCache = new Map();
const subsetCache = new Map();

export function collectFontText(body) {
  const byWeight = new Map();
  const textPattern = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
  let match;
  while ((match = textPattern.exec(body)) !== null) {
    const weightMatch = match[1].match(/font-weight="(\d+)"/);
    const weight = weightMatch ? Number(weightMatch[1]) : 400;
    const text = unescapeXml(match[2].replace(/<[^>]+>/g, ""));
    if (!byWeight.has(weight)) byWeight.set(weight, new Set());
    for (const character of text) byWeight.get(weight).add(character);
  }
  return byWeight;
}

async function loadSource(weight) {
  if (!sourceCache.has(weight)) {
    const file = WEIGHT_FILES[weight];
    if (!file) throw new Error(`No JetBrains Mono source is configured for weight ${weight}`);
    sourceCache.set(weight, await fs.readFile(path.join(FONT_DIR, file)));
  }
  return sourceCache.get(weight);
}

async function subsetBase64(weight, text) {
  const key = `${weight}:${text}`;
  if (!subsetCache.has(key)) {
    const source = await loadSource(weight);
    const output = await subsetFont(source, text, { targetFormat: "woff2" });
    subsetCache.set(key, Buffer.from(output).toString("base64"));
  }
  return subsetCache.get(key);
}

export async function buildFontCss(body) {
  const byWeight = collectFontText(body);
  const blocks = [];
  for (const weight of [...byWeight.keys()].sort((a, b) => a - b)) {
    const characters = byWeight.get(weight);
    characters.add(" ");
    const text = [...characters].sort().join("");
    const base64 = await subsetBase64(weight, text);
    blocks.push(
      `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:${weight};src:url(data:font/woff2;base64,${base64}) format('woff2');}`
    );
  }
  return blocks.join("\n");
}
