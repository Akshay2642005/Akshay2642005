import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSampleData } from "./sample.mjs";

export const PROFILE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const ROOT_DIR = path.resolve(PROFILE_DIR, "..");

export async function loadConfig(profileDir = PROFILE_DIR) {
  const raw = await fs.readFile(path.join(profileDir, "config.json"), "utf8");
  const config = JSON.parse(raw);

  const required = ["username", "name", "role", "location", "photo", "about", "stack", "projects", "links"];
  for (const key of required) {
    if (config[key] === undefined || config[key] === null) {
      throw new Error(`profile/config.json is missing "${key}"`);
    }
  }
  if ([...config.name].length > 8) {
    throw new Error('config.name must be 8 characters or fewer');
  }
  if (config.stack.length > 16) {
    throw new Error("config.stack can hold at most 16 tools");
  }
  if (config.projects.length !== 4) {
    throw new Error("config.projects needs exactly 4 projects");
  }
  if (config.links.length !== 4) {
    throw new Error("config.links needs exactly 4 links");
  }
  return config;
}

function isValidGithubData(data) {
  return Boolean(
    data &&
      data.source === "github" &&
      data.calendar &&
      Array.isArray(data.calendar.weeks) &&
      data.stats &&
      Array.isArray(data.languages) &&
      data.streaks
  );
}

export async function loadProfileData(profileDir = PROFILE_DIR) {
  const dataPath = path.join(profileDir, "data", "github.json");
  try {
    const raw = await fs.readFile(dataPath, "utf8");
    const parsed = JSON.parse(raw);
    if (isValidGithubData(parsed)) {
      return { data: parsed, sample: false, path: dataPath };
    }
    console.warn("profile/data/github.json is not valid fetched data; using sample data.");
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.warn(`Could not read profile/data/github.json (${error.message}); using sample data.`);
    }
  }
  return { data: buildSampleData(new Date()), sample: true, path: null };
}
