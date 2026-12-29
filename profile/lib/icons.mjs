import * as simpleIcons from "simple-icons";

const ALIASES = {
  "node.js": "nodedotjs",
  nodejs: "nodedotjs",
  node: "nodedotjs",
  "c++": "cplusplus",
  cpp: "cplusplus",
  "c#": "csharp",
  csharp: "csharp",
  postgres: "postgresql",
  postgresql: "postgresql",
  mongo: "mongodb",
  mongodb: "mongodb",
  "express.js": "express",
  express: "express",
  k8s: "kubernetes",
  kubernetes: "kubernetes",
  gcp: "googlecloud",
  "google cloud": "googlecloud",
  "next.js": "nextdotjs",
  nextjs: "nextdotjs",
  bash: "gnubash",
  shell: "gnubash",
  "amazon web services": "aws",
  aws: "aws",
  email: "email",
  mail: "email",
  linkedin: "linkedin",
  instagram: "instagram",
  github: "github"
};

const LINE_ICONS = {
  linkedin: `
    <rect x="3.5" y="3.5" width="17" height="17" rx="3"/>
    <circle cx="8.2" cy="8.4" r="1.15" fill="currentColor" stroke="none"/>
    <path d="M8.2 11.4v5.2"/>
    <path d="M12.2 16.6v-3.1a2.25 2.25 0 014.5 0v3.1M12.2 11.4v1.2"/>
  `,
  email: `
    <rect x="3" y="5" width="18" height="14" rx="2.5"/>
    <path d="M3.8 7.2L12 13l8.2-5.8"/>
  `,
  cloud: `
    <path d="M7.2 17.6h9.9a4 4 0 00.6-7.95A6 6 0 006.2 8.8a4.5 4.5 0 001 8.8z"/>
  `,
  generic: `
    <rect x="4" y="4" width="16" height="16" rx="3"/>
    <path d="M8.5 12h7M12 8.5v7"/>
  `
};

const bySlug = new Map();
const byTitle = new Map();
for (const [key, value] of Object.entries(simpleIcons)) {
  if (!key.startsWith("si") || !value || typeof value !== "object" || !value.path) continue;
  bySlug.set(value.slug, value);
  if (value.title) byTitle.set(value.title.toLowerCase(), value);
}

function normalize(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function slugify(value) {
  return normalize(value).replace(/[^a-z0-9]/g, "");
}

export function resolveIcon(name, iconKey) {
  const raw = iconKey || name;
  const lower = normalize(raw);
  const alias = ALIASES[lower] || slugify(lower);
  const simple = bySlug.get(alias) || byTitle.get(lower) || bySlug.get(slugify(lower));
  if (simple) {
    return { kind: "simple", slug: simple.slug, title: simple.title, path: simple.path };
  }

  let shape = "generic";
  if (alias === "linkedin") shape = "linkedin";
  else if (alias === "email" || alias === "mail") shape = "email";
  else if (alias === "aws" || alias === "cloud" || alias === "amazonwebservices") shape = "cloud";

  return { kind: "line", slug: alias || "generic", title: String(raw), shape };
}

export function iconMarkup(icon, { x, y, size, color }) {
  const scale = size / 24;
  const transform = `translate(${x} ${y}) scale(${scale})`;
  if (icon.kind === "simple") {
    return `<g transform="${transform}" fill="${color}"><path d="${icon.path}"/></g>`;
  }
  return `<g transform="${transform}" color="${color}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${LINE_ICONS[icon.shape] || LINE_ICONS.generic}</g>`;
}
