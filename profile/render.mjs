#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderAbout } from "./lib/cards/about.mjs";
import { renderFooter } from "./lib/cards/footer.mjs";
import { renderHeader } from "./lib/cards/header.mjs";
import { buildSlices, renderLanguages } from "./lib/cards/languages.mjs";
import { linkSlug, renderLink } from "./lib/cards/links.mjs";
import { projectSlug, renderProject, renderProjectsHeading } from "./lib/cards/projects.mjs";
import { renderStack } from "./lib/cards/stack.mjs";
import { renderStats } from "./lib/cards/stats.mjs";
import { renderStreak } from "./lib/cards/streak.mjs";
import { loadConfig, loadProfileData, PROFILE_DIR, ROOT_DIR } from "./lib/data.mjs";
import { analyzePhoto, resolvePhotoPath } from "./lib/photo.mjs";
import { flattenCalendar } from "./lib/streaks.mjs";
import { THEMES } from "./lib/theme.mjs";
import { escapeXml, formatDateRange, formatNumber, plural } from "./lib/util.mjs";

const THEME_NAMES = ["light", "dark"];

function pictureBlock({ name, relCards, relStills, alt, width, href }) {
  const light = `${relCards}/${name}-light.svg`;
  const dark = `${relCards}/${name}-dark.svg`;
  const stillLight = `${relStills}/${name}-light.svg`;
  const stillDark = `${relStills}/${name}-dark.svg`;
  const lines = [
    `<picture>`,
    `  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="${escapeXml(stillDark)}">`,
    `  <source media="(prefers-reduced-motion: reduce)" srcset="${escapeXml(stillLight)}">`,
    `  <source media="(prefers-color-scheme: dark)" srcset="${escapeXml(dark)}">`,
    `  <img src="${escapeXml(light)}" alt="${escapeXml(alt)}" width="${width}">`,
    `</picture>`
  ];
  if (!href) return lines.join("\n");
  return [`<a href="${escapeXml(href)}">`, ...lines.map((line) => `  ${line}`), `</a>`].join("\n");
}

function fullWidth({ name, relCards, relStills, alt, href }) {
  return pictureBlock({ name, relCards, relStills, alt, width: "100%", href });
}

function pair(first, second) {
  return [
    `<p>`,
    pictureBlock(first).replace(/^/gm, "  "),
    pictureBlock(second).replace(/^/gm, "  "),
    `</p>`
  ].join("\n");
}

function row(items) {
  return [
    `<p>`,
    ...items.map((item) => pictureBlock(item).replace(/^/gm, "  ")),
    `</p>`
  ].join("\n");
}

function languageAlt(ctx) {
  const slices = buildSlices(ctx.data.languages);
  const summary = slices.length ? slices.map((slice) => `${slice.name} ${slice.percent}%`).join(", ") : "no language data";
  return `Most used languages as a 10×10 grid where each square is 1%: ${summary}.${ctx.sample ? " Sample data." : ""}`;
}

function streakAlt(ctx) {
  const streaks = ctx.data.streaks;
  const range = formatDateRange(ctx.data.range?.from, ctx.data.range?.to);
  return (
    `Contribution graph for ${range}: ${formatNumber(ctx.data.calendar.totalContributions)} contributions, ` +
    `current streak ${plural(streaks.current?.length || 0, "day")}, longest streak ${plural(streaks.longest?.length || 0, "day")}.` +
    (ctx.sample ? " Sample data." : "")
  );
}

function statsAlt(ctx) {
  const stats = ctx.data.stats;
  return (
    `GitHub stats as towers of stacked blocks on a log scale: ${formatNumber(stats.commits)} commits, ` +
    `${formatNumber(stats.pullRequests)} pull requests, ${formatNumber(stats.issues)} issues, ` +
    `${formatNumber(stats.stars)} stars and ${formatNumber(stats.repos)} repositories.` +
    (ctx.sample ? " Sample data." : "")
  );
}

export function buildReadme({ ctx, relCards, relStills, projectEntries, linkEntries }) {
  const { config, data, sample } = ctx;
  const blocks = [];

  blocks.push(
    fullWidth({
      name: "header",
      relCards,
      relStills,
      alt: `Animated header: a 40×40 square portrait beside "${config.name}" written in 5×7 pixel squares. ${config.role}. ${config.location}.`
    })
  );

  const aboutAlt = `About ${config.name} as a git log: ${config.about
    .map((commit) => `${commit.message} (${commit.date})`)
    .join("; ")}.`;
  blocks.push(fullWidth({ name: "about", relCards, relStills, alt: aboutAlt }));

  blocks.push(fullWidth({ name: "stack", relCards, relStills, alt: `Stack: ${config.stack.join(", ")}.` }));

  blocks.push(
    pair(
      { name: "stats", relCards, relStills, alt: statsAlt(ctx), width: "49%" },
      { name: "languages", relCards, relStills, alt: languageAlt(ctx), width: "49%" }
    )
  );

  blocks.push(fullWidth({ name: "streak", relCards, relStills, alt: streakAlt(ctx) }));

  blocks.push(fullWidth({ name: "projects-heading", relCards, relStills, alt: "Projects — selected repositories" }));

  const projectItems = projectEntries.map(({ project, slug }) => ({
    name: `project-${slug}`,
    relCards,
    relStills,
    alt: `${project.name} — ${project.description} Main language: ${project.language}. Tags: ${(project.tags || []).join(", ")}.`,
    width: "49%",
    href: project.url
  }));
  for (let index = 0; index < projectItems.length; index += 2) {
    blocks.push(pair(projectItems[index], projectItems[index + 1]));
  }

  blocks.push(
    row(
      linkEntries.map(({ link, slug }) => ({
        name: `link-${slug}`,
        relCards,
        relStills,
        alt: `${link.label}: ${link.url}`,
        width: "23%",
        href: link.url
      }))
    )
  );

  blocks.push(
    fullWidth({
      name: "footer",
      relCards,
      relStills,
      alt: "git push origin main, a square progress bar fills up, then Everything up-to-date."
    })
  );

  const calendarDays = flattenCalendar(data.calendar).length;
  const note = sample
    ? "Sample data is shown on the stats, languages and streak cards until profile/data/github.json is fetched."
    : `GitHub data fetched ${data.fetchedAt} across ${calendarDays} contribution days.`;

  return [
    `<!-- Generated by profile/render.mjs. Edit profile/config.json, then run npm run render. -->`,
    `<!-- ${note} -->`,
    `<div align="center">`,
    ``,
    blocks.join("\n\n"),
    ``,
    `</div>`,
    ``
  ].join("\n");
}

export async function renderAll({ profileDir = PROFILE_DIR, rootDir = ROOT_DIR } = {}) {
  const config = await loadConfig(profileDir);
  const { data, sample } = await loadProfileData(profileDir);
  const photoPath = resolvePhotoPath(profileDir, config.photo);
  const photo = await analyzePhoto(photoPath, {
    gridSize: 40,
    position: config.photoPosition || "attention"
  });
  const ctx = { config, data, sample, photo, profileDir };

  const cardsDir = path.join(profileDir, "cards");
  const stillsDir = path.join(profileDir, "stills");
  for (const directory of [cardsDir, stillsDir]) {
    await fs.mkdir(directory, { recursive: true });
    for (const entry of await fs.readdir(directory)) {
      if (entry.endsWith(".svg")) await fs.rm(path.join(directory, entry), { force: true });
    }
  }

  const projectEntries = [];
  const usedProjectSlugs = new Set();
  config.projects.forEach((project, index) => {
    let slug = projectSlug(project, index);
    if (usedProjectSlugs.has(slug)) slug = `${slug}-${index + 1}`;
    usedProjectSlugs.add(slug);
    projectEntries.push({ project, slug });
  });

  const linkEntries = [];
  const usedLinkSlugs = new Set();
  config.links.forEach((link, index) => {
    let slug = linkSlug(link);
    if (usedLinkSlugs.has(slug)) slug = `${slug}-${index + 1}`;
    usedLinkSlugs.add(slug);
    linkEntries.push({ link, slug });
  });

  let animatedCount = 0;
  let stillCount = 0;
  for (const variant of [
    { directory: cardsDir, options: { still: false } },
    { directory: stillsDir, options: { still: true } }
  ]) {
    for (const themeName of THEME_NAMES) {
      const t = THEMES[themeName];
      const options = variant.options;
      const outputs = {
        header: await renderHeader(ctx, t, options),
        about: await renderAbout(ctx, t, options),
        stack: await renderStack(ctx, t, options),
        stats: await renderStats(ctx, t, options),
        languages: await renderLanguages(ctx, t, options),
        streak: await renderStreak(ctx, t, options),
        "projects-heading": await renderProjectsHeading(ctx, t, options)
      };

      for (const { project, slug } of projectEntries) {
        outputs[`project-${slug}`] = await renderProject(t, project, options);
      }
      for (const { link, slug } of linkEntries) {
        const rendered = await renderLink(t, link, options);
        outputs[`link-${slug}`] = rendered.svg;
      }
      outputs.footer = await renderFooter(ctx, t, options);

      for (const [name, svg] of Object.entries(outputs)) {
        await fs.writeFile(path.join(variant.directory, `${name}-${themeName}.svg`), svg, "utf8");
        if (options.still) stillCount += 1;
        else animatedCount += 1;
      }
    }
  }

  const relCards = path.relative(rootDir, cardsDir).split(path.sep).join("/") || ".";
  const relStills = path.relative(rootDir, stillsDir).split(path.sep).join("/") || ".";
  const readme = buildReadme({ ctx, relCards, relStills, projectEntries, linkEntries });
  const readmePath = path.join(rootDir, "README.md");
  await fs.writeFile(readmePath, readme, "utf8");

  return { sample, cards: animatedCount, stills: stillCount, readmePath, cardsDir, stillsDir, data };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  renderAll()
    .then((result) => {
      const mode = result.sample ? "sample data (no valid profile/data/github.json)" : "fetched GitHub data";
      console.log(`Rendered ${result.cards} animated SVG cards into ${path.relative(process.cwd(), result.cardsDir)}/ using ${mode}.`);
      console.log(`Rendered ${result.stills} reduced-motion stills into ${path.relative(process.cwd(), result.stillsDir)}/.`);
      console.log(`Wrote ${path.relative(process.cwd(), result.readmePath)}.`);
      if (result.sample) {
        console.log('Stats, languages and streak cards are marked "Sample data". Run `GITHUB_TOKEN=... node profile/fetch.mjs` to use real data.');
      }
    })
    .catch((error) => {
      console.error(`Render failed: ${error.stack || error.message}`);
      process.exitCode = 1;
    });
}
