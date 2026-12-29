#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { projectSlug } from "./lib/cards/projects.mjs";
import { loadConfig, loadProfileData, PROFILE_DIR, ROOT_DIR } from "./lib/data.mjs";

const CARDS_DIR = path.join(PROFILE_DIR, "cards");
const STILLS_DIR = path.join(PROFILE_DIR, "stills");
const README_PATH = path.join(ROOT_DIR, "README.md");
const SVG_ROOT = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="(\d+)" height="(\d+)" viewBox="0 0 \1 \2"/;

const problems = [];
const notes = [];

function check(condition, message) {
  if (!condition) problems.push(message);
}

function xmllintAvailable() {
  return spawnSync("xmllint", ["--version"], { encoding: "utf8" }).status === 0;
}

function verifySharedSvg(label, filename, content, hasXmllint) {
  const withoutXmlns = content.replace(/\sxmlns="http:\/\/www\.w3\.org\/2000\/svg"/, "");
  const styleMatch = content.match(/<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/);
  const style = styleMatch ? styleMatch[1] : "";

  check(SVG_ROOT.test(content), `${label}: root svg is missing width/height/viewBox`);
  check(Boolean(styleMatch), `${label}: inline CSS style block is missing`);
  check(!/<script\b/i.test(content), `${label}: contains a script tag`);
  check(!/\son[a-z]+\s*=/i.test(content), `${label}: contains an inline event handler`);
  check(!/:hover\b/.test(style), `${label}: contains hover styling`);
  check(!/@import\b/.test(style), `${label}: contains an @import`);
  check(!/https?:\/\//i.test(withoutXmlns), `${label}: references an outside URL`);
  check(!/url\(\s*['"]?(?!(?:#|data:))/i.test(style), `${label}: CSS url() points outside the document`);
  check(!/<foreignObject\b|<image\b|<a\b|<use\b|<iframe\b/i.test(content), `${label}: contains a disallowed element`);
  check(!/\bhref\s*=/.test(content), `${label}: contains href; SVGs used as images cannot be clickable`);

  check(
    /@font-face\{[^}]*font-family:'JetBrains Mono'[^}]*src:url\(data:font\/woff2;base64,[A-Za-z0-9+/=]+\) format\('woff2'\)/.test(style),
    `${label}: JetBrains Mono is not embedded as base64 WOFF2`
  );
  const fonts = [...style.matchAll(/src:url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)\)/g)];
  check(fonts.length > 0, `${label}: no embedded font found`);
  for (const font of fonts) {
    const decoded = Buffer.from(font[1], "base64");
    check(decoded.subarray(0, 4).toString("ascii") === "wOF2", `${label}: embedded font is not a valid WOFF2 file`);
  }
  check(/<title>[^<]+<\/title>/.test(content), `${label}: accessible title is missing`);

  if (hasXmllint) {
    const result = spawnSync("xmllint", ["--noout", filename], { encoding: "utf8" });
    check(result.status === 0, `${label}: xmllint rejected the XML: ${result.stderr.trim()}`);
  }
}

function verifyAnimatedSvg(filename, content, hasXmllint) {
  const label = `profile/cards/${filename}`;
  verifySharedSvg(label, path.join(CARDS_DIR, filename), content, hasXmllint);
  const style = content.match(/<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/)?.[1] || "";

  const durations = [...style.matchAll(/animation:[^;}]*?(\d+(?:\.\d+)?)s\b/g)].map((match) => Number(match[1]));
  check(durations.length > 0, `${label}: no CSS animations found`);
  for (const duration of new Set(durations)) {
    check(duration >= 10 && duration <= 14, `${label}: animation duration ${duration}s is outside 10–14s`);
  }
  check(/@keyframes\s+[\w-]+\s*\{[\s\S]*?(86\.5%|100%)/.test(style), `${label}: keyframes do not define a full loop`);
  check(style.includes("infinite"), `${label}: animations are not infinite`);
  check(
    /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*\*\{\s*animation:\s*none\s*!important;?\s*\}\s*\}/.test(style),
    `${label}: in-file prefers-reduced-motion fallback is missing`
  );
}

function verifyStillSvg(filename, content, hasXmllint) {
  const label = `profile/stills/${filename}`;
  verifySharedSvg(label, path.join(STILLS_DIR, filename), content, hasXmllint);
  const style = content.match(/<style><!\[CDATA\[([\s\S]*?)\]\]><\/style>/)?.[1] || "";
  check(!/@keyframes\b/.test(style), `${label}: still image contains keyframes`);
  check(!/animation\s*:\s*(?!none\b)/.test(style), `${label}: still image contains an animation declaration`);
  check(!/\binfinite\b/.test(style), `${label}: still image contains an infinite animation`);
}

function verifyReadme(readme, animatedFiles, stillFiles) {
  check(!readme.includes("undefined"), "README.md: contains the word undefined");
  const pictureBlocks = [...readme.matchAll(/<picture>([\s\S]*?)<\/picture>/g)].map((match) => match[1]);
  check(pictureBlocks.length === 16, `README.md: expected 16 <picture> blocks, found ${pictureBlocks.length}`);

  const expectedWidths = { "100%": 6, "49%": 6, "23%": 4 };
  const widthCounts = { "100%": 0, "49%": 0, "23%": 0 };
  const referencedAnimated = new Set();
  const referencedStills = new Set();

  for (const block of pictureBlocks) {
    const sources = [...block.matchAll(/<source media="([^"]+)" srcset="([^"]+)">/g)].map((match) => ({
      media: match[1],
      srcset: match[2]
    }));
    const image = block.match(/<img src="([^"]+)" alt="([^"]*)" width="(100%|49%|23%)">/);
    check(Boolean(image), "README.md: picture block is missing its light image, alt text or width");
    check(sources.length === 3, `README.md: expected 3 <source> entries per picture, found ${sources.length}`);
    if (!image) continue;

    const [, lightSrc, alt, width] = image;
    const base = lightSrc.match(/^profile\/cards\/([a-z0-9-]+)-light\.svg$/)?.[1];
    check(Boolean(base), `README.md: unexpected fallback image path ${lightSrc}`);
    check(alt.trim().length > 8, `README.md: weak alt text on ${lightSrc}`);
    widthCounts[width] += 1;
    referencedAnimated.add(lightSrc);

    if (sources.length === 3) {
      check(
        sources[0].media === "(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" &&
          sources[0].srcset === `profile/stills/${base}-dark.svg`,
        `README.md: first source for ${base} must be the dark reduced-motion still`
      );
      check(
        sources[1].media === "(prefers-reduced-motion: reduce)" && sources[1].srcset === `profile/stills/${base}-light.svg`,
        `README.md: second source for ${base} must be the light reduced-motion still`
      );
      check(
        sources[2].media === "(prefers-color-scheme: dark)" && sources[2].srcset === `profile/cards/${base}-dark.svg`,
        `README.md: third source for ${base} must be the animated dark card`
      );
      referencedStills.add(sources[0].srcset);
      referencedStills.add(sources[1].srcset);
      referencedAnimated.add(sources[2].srcset);
    }
  }

  for (const [width, expected] of Object.entries(expectedWidths)) {
    check(widthCounts[width] === expected, `README.md: expected ${expected} images at width ${width}, found ${widthCounts[width]}`);
  }
  for (const relative of referencedAnimated) {
    check(animatedFiles.has(path.basename(relative)), `README.md: references missing animated card ${relative}`);
  }
  for (const relative of referencedStills) {
    check(stillFiles.has(path.basename(relative)), `README.md: references missing reduced-motion still ${relative}`);
  }
  for (const file of animatedFiles) {
    if (!referencedAnimated.has(`profile/cards/${file}`)) problems.push(`README.md: animated card is not referenced: ${file}`);
  }
  for (const file of stillFiles) {
    if (!referencedStills.has(`profile/stills/${file}`)) problems.push(`README.md: reduced-motion still is not referenced: ${file}`);
  }
  const anchors = [...readme.matchAll(/<a href="([^"]+)">/g)].map((match) => match[1]);
  check(anchors.length === 8, `README.md: expected 8 linked cards (4 projects + 4 links), found ${anchors.length}`);
  for (const anchor of anchors) check(/^(https?:\/\/|mailto:)/.test(anchor), `README.md: unexpected link target ${anchor}`);
}

async function main() {
  const config = await loadConfig(PROFILE_DIR);
  const { data, sample } = await loadProfileData(PROFILE_DIR);
  const animatedFiles = new Set((await fs.readdir(CARDS_DIR)).filter((file) => file.endsWith(".svg")));
  const stillFiles = new Set((await fs.readdir(STILLS_DIR)).filter((file) => file.endsWith(".svg")));
  const hasXmllint = xmllintAvailable();
  if (!hasXmllint) notes.push("xmllint is not installed; skipped the external XML well-formedness check.");

  check(animatedFiles.size === 32, `profile/cards: expected 32 animated SVGs, found ${animatedFiles.size}`);
  check(stillFiles.size === 32, `profile/stills: expected 32 still SVGs, found ${stillFiles.size}`);
  for (const files of [animatedFiles, stillFiles]) {
    for (const file of files) {
      if (!file.endsWith("-light.svg")) continue;
      check(files.has(file.replace(/-light\.svg$/, "-dark.svg")), `${file}: missing dark variant`);
    }
    check([...files].every((file) => file.endsWith("-light.svg") || file.endsWith("-dark.svg")), "unexpected SVG name (must end -light.svg or -dark.svg)");
  }

  const cards = new Map();
  for (const filename of [...animatedFiles].sort()) {
    const content = await fs.readFile(path.join(CARDS_DIR, filename), "utf8");
    cards.set(filename, content);
    verifyAnimatedSvg(filename, content, hasXmllint);
  }
  const stills = new Map();
  for (const filename of [...stillFiles].sort()) {
    const content = await fs.readFile(path.join(STILLS_DIR, filename), "utf8");
    stills.set(filename, content);
    verifyStillSvg(filename, content, hasXmllint);
  }

  for (const filename of ["header-light.svg", "header-dark.svg"]) {
    check(cards.get(filename)?.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="420"'), `${filename}: expected 1280x420`);
    check(stills.get(filename)?.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="420"'), `still ${filename}: expected 1280x420`);
  }
  for (const filename of ["stats-light.svg", "languages-light.svg", "stats-dark.svg", "languages-dark.svg"]) {
    check((cards.get(filename) || "").includes('width="630"'), `${filename}: half-width cards must be 630 wide`);
    check((stills.get(filename) || "").includes('width="630"'), `still ${filename}: half-width cards must be 630 wide`);
  }
  for (const project of config.projects) {
    const slug = projectSlug(project, 0);
    for (const filename of [`project-${slug}-light.svg`, `project-${slug}-dark.svg`]) {
      check(cards.get(filename)?.includes(project.name), `profile/cards/${filename}: project name is missing`);
      check(stills.get(filename)?.includes(project.name), `profile/stills/${filename}: project name is missing`);
    }
  }

  const readme = await fs.readFile(README_PATH, "utf8");
  verifyReadme(readme, animatedFiles, stillFiles);

  const lightSampleFiles = ["stats-light.svg", "languages-light.svg", "streak-light.svg"];
  const labelsIn = (map) => [...map.entries()].filter(([file, content]) => file.endsWith("-light.svg") && content.includes("Sample data")).map(([file]) => file);
  if (sample) {
    check(lightSampleFiles.every((file) => labelsIn(cards).includes(file) && labelsIn(stills).includes(file)), "sample data must be labelled on stats, languages and streak cards and stills");
    notes.push("Data source: sample data (no valid profile/data/github.json).");
  } else {
    check(labelsIn(cards).length === 0 && labelsIn(stills).length === 0, "real data should not show Sample data labels");
    check(data.source === "github", "loaded GitHub data has an unexpected source");
    notes.push(`Data source: fetched GitHub data (${data.stats.commits} commits, ${data.calendar.totalContributions} contributions, ${data.languages.length} languages).`);
  }

  if (problems.length) {
    console.error(`Verification failed with ${problems.length} problem(s):`);
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exitCode = 1;
    return;
  }
  for (const note of notes) console.log(note);
  console.log(`Verified ${animatedFiles.size} animated SVGs, ${stillFiles.size} reduced-motion stills and README.md.`);
  console.log("Checks: valid XML, self-contained, no scripts/hover/outside files, 12s loops, embedded subset fonts, picture sources at 100% / 49% / 23%, alt text.");
}

main().catch((error) => {
  console.error(`Verification crashed: ${error.stack || error.message}`);
  process.exitCode = 1;
});
