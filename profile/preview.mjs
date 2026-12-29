#!/usr/bin/env node
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderAll } from "./render.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_PORT = 4173;
const DEFAULT_HOST = "127.0.0.1";

const MIME = {
  ".svg": "image/svg+xml; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function readmeForTheme(markdown, theme) {
  return markdown.replace(/<picture>([\s\S]*?)<\/picture>/g, (match, inner) => {
    const image = inner.match(/<img([^>]*)>/);
    if (!image) return match;
    const srcsets = [...inner.matchAll(/srcset="([^"]+)"/g)].map((entry) => entry[1]);
    const still = theme === "dark" ? srcsets[0] : srcsets[1];
    const themed = image[1].replace(/\bsrc="([^"]+)"/, (_srcMatch, src) =>
      `src="${src.replace(/-light\.svg$/, `-${theme}.svg`)}"`
    );
    return `<picture><source media="(prefers-reduced-motion: reduce)" srcset="${still}"><img${themed}></picture>`;
  });
}

export function previewHtml(markdown) {
  const lightBody = readmeForTheme(markdown, "light");
  const darkBody = readmeForTheme(markdown, "dark");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile cards preview</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' rx='3' fill='%23140A0B'/%3E%3Crect x='4' y='4' width='8' height='8' rx='2' fill='%23FF5A5E'/%3E%3C/svg%3E">
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif; background: #d8d4cf; color: #1f2328; }
  .toolbar { position: sticky; top: 0; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; gap: 16px; padding: 12px 24px; background: #1f2328; color: #fff; font-size: 13px; }
  .toolbar strong { font-size: 14px; }
  .toolbar label { cursor: pointer; padding: 6px 10px; border-radius: 6px; background: #30363d; }
  .toolbar input { position: absolute; opacity: 0; pointer-events: none; }
  .toolbar span.hint { opacity: .7; }
  .view-toggle input:focus-visible + label { outline: 2px solid #58a6ff; }
  .stage { display: grid; gap: 28px; padding: 28px; width: max-content; grid-template-columns: 1012px 1012px; align-items: start; }
  #view-light:checked ~ .stage { grid-template-columns: 1012px; }
  #view-dark:checked ~ .stage { grid-template-columns: 1012px; }
  #view-light:checked ~ .stage .panel.dark { display: none; }
  #view-dark:checked ~ .stage .panel.light { display: none; }
  .panel { width: 1012px; }
  .panel-label { display: flex; justify-content: space-between; padding: 0 4px 8px; font-size: 13px; font-weight: 600; color: #2b2a28; }
  .panel-label span { font-weight: 400; opacity: .75; }
  .readme { width: 1012px; padding: 32px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0, 0, 0, .12); overflow: hidden; }
  .panel.light .readme { background: #ffffff; }
  .panel.dark .readme { background: #0d1117; }
  .gh-body { font-size: 16px; line-height: 1.5; overflow-wrap: break-word; }
  .panel.light .gh-body { color: #1f2328; }
  .panel.dark .gh-body { color: #e6edf3; }
  .gh-body div[align="center"] { text-align: center; }
  .gh-body p { margin: 0 0 16px; }
  .gh-body picture, .gh-body img { max-width: 100%; }
  .gh-body img { border-style: none; vertical-align: middle; height: auto; }
  .gh-body a { text-decoration: none; }
  .gh-body a:focus-visible { outline: 2px solid #58a6ff; outline-offset: 3px; border-radius: 8px; }
  @media (max-width: 1100px) {
    .stage { grid-template-columns: 1012px; }
  }
</style>
</head>
<body>
  <input class="view-toggle" type="radio" name="view" id="view-side" checked>
  <input class="view-toggle" type="radio" name="view" id="view-light">
  <input class="view-toggle" type="radio" name="view" id="view-dark">
  <header class="toolbar">
    <strong>Profile cards preview</strong>
    <label for="view-side">Side by side</label>
    <label for="view-light">Light only</label>
    <label for="view-dark">Dark only</label>
    <span class="hint">Each panel is 1012px wide: GitHub README column (32px padding, 948px content).</span>
  </header>
  <main class="stage">
    <section class="panel light">
      <div class="panel-label">Light <span>1012px README column</span></div>
      <div class="readme"><article class="gh-body">${lightBody}</article></div>
    </section>
    <section class="panel dark">
      <div class="panel-label">Dark <span>1012px README column</span></div>
      <div class="readme"><article class="gh-body">${darkBody}</article></div>
    </section>
  </main>
</body>
</html>
`;
}

async function serveFile(res, filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const data = await fs.readFile(filePath);
  res.writeHead(200, {
    "Content-Type": MIME[extension] || "application/octet-stream",
    "Cache-Control": "no-store"
  });
  res.end(data);
}

export function createPreviewServer() {
  return http.createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url, "http://localhost");
      let pathname;
      try {
        pathname = decodeURIComponent(requestUrl.pathname);
      } catch {
        response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Bad request");
        return;
      }

      if (pathname === "/" || pathname === "/index.html") {
        const markdown = await fs.readFile(path.join(ROOT_DIR, "README.md"), "utf8");
        response.writeHead(200, {
          "Content-Type": MIME[".html"],
          "Cache-Control": "no-store"
        });
        response.end(previewHtml(markdown));
        return;
      }

      if (pathname === "/health") {
        response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("ok");
        return;
      }

      const resolved = path.resolve(ROOT_DIR, `.${pathname}`);
      if (resolved !== ROOT_DIR && !resolved.startsWith(`${ROOT_DIR}${path.sep}`)) {
        response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("Forbidden");
        return;
      }
      await serveFile(response, resolved);
    } catch (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500, { "Content-Type": "text/plain; charset=utf-8" });
      response.end(error.code === "ENOENT" ? "Not found" : `Preview error: ${escapeHtml(error.message)}`);
    }
  });
}

export async function startPreview({ port = DEFAULT_PORT, host = DEFAULT_HOST, render = true } = {}) {
  if (render) {
    const result = await renderAll({ rootDir: ROOT_DIR });
    console.log(`Rendered ${result.cards} animated cards + ${result.stills} reduced-motion stills${result.sample ? " (sample data)" : ""}.`);
  }
  const server = createPreviewServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  return { server, url: `http://${host}:${port}` };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const portIndex = args.indexOf("--port");
  const port = portIndex >= 0 && args[portIndex + 1] ? Number(args[portIndex + 1]) : Number(process.env.PORT) || DEFAULT_PORT;
  const host = process.env.HOST || DEFAULT_HOST;
  startPreview({ port, host, render: !args.includes("--no-render") })
    .then(({ server, url }) => {
      console.log(`Preview running at ${url}`);
      console.log("Press Ctrl+C to stop.");
      const stop = () => server.close(() => process.exit(0));
      process.on("SIGINT", stop);
      process.on("SIGTERM", stop);
    })
    .catch((error) => {
      console.error(`Preview failed: ${error.message}`);
      process.exitCode = 1;
    });
}
