#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addDays, isoDate } from "./lib/util.mjs";
import { computeStreaks, flattenCalendar } from "./lib/streaks.mjs";

const PROFILE_DIR = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(PROFILE_DIR, "config.json");
const OUTPUT_PATH = path.join(PROFILE_DIR, "data", "github.json");
const GRAPHQL_URL = "https://api.github.com/graphql";

const PROFILE_QUERY = `
  query ProfileCards($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      login
      name
      avatarUrl
      location
      followers { totalCount }
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              weekday
            }
          }
        }
      }
      repositories(
        first: 100
        ownerAffiliations: [OWNER]
        privacy: PUBLIC
        isFork: false
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          nameWithOwner
          url
          description
          stargazerCount
          primaryLanguage { name color }
          languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node { name color }
            }
          }
        }
      }
    }
  }
`;

const REPOSITORIES_QUERY = `
  query ProfileCardsRepos($login: String!, $cursor: String) {
    user(login: $login) {
      repositories(
        first: 100
        after: $cursor
        ownerAffiliations: [OWNER]
        privacy: PUBLIC
        isFork: false
        orderBy: { field: PUSHED_AT, direction: DESC }
      ) {
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          nameWithOwner
          url
          description
          stargazerCount
          primaryLanguage { name color }
          languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node { name color }
            }
          }
        }
      }
    }
  }
`;

async function graphql(token, query, variables) {
  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-cards"
    },
    body: JSON.stringify({ query, variables })
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload?.message || payload?.errors?.map((entry) => entry.message).join("; ") || response.statusText;
    throw new Error(`GitHub GraphQL request failed (${response.status}): ${detail}`);
  }
  if (payload?.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${payload.errors.map((entry) => entry.message).join("; ")}`);
  }
  if (!payload?.data) {
    throw new Error("GitHub GraphQL returned no data.");
  }
  return payload.data;
}

function normalizeWeeks(weeks) {
  return (weeks || []).map((week) => ({
    contributionDays: (week.contributionDays || []).map((day) => ({
      date: day.date,
      contributionCount: day.contributionCount,
      weekday: day.weekday
    }))
  }));
}

function aggregateLanguages(repositories) {
  const totals = new Map();
  for (const repository of repositories) {
    for (const edge of repository.languages?.edges || []) {
      const name = edge?.node?.name;
      if (!name) continue;
      const current = totals.get(name) || { name, color: edge.node.color || null, size: 0 };
      current.size += Number(edge?.size) || 0;
      if (!current.color && edge.node.color) current.color = edge.node.color;
      totals.set(name, current);
    }
  }
  return [...totals.values()].sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
}

async function main() {
  const token = String(process.env.GITHUB_TOKEN || "").trim();
  if (!token) {
    console.log("GITHUB_TOKEN is not set. Skipping fetch; no data was changed.");
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = addDays(today, -today.getUTCDay() - 52 * 7);
  const variables = {
    login: config.username,
    from: `${isoDate(start)}T00:00:00Z`,
    to: now.toISOString()
  };

  const first = await graphql(token, PROFILE_QUERY, variables);
  const user = first.user;
  if (!user) throw new Error(`GitHub user "${config.username}" was not found.`);

  const repositories = [...(user.repositories?.nodes || [])];
  let pageInfo = user.repositories?.pageInfo;
  while (pageInfo?.hasNextPage) {
    const page = await graphql(token, REPOSITORIES_QUERY, { login: config.username, cursor: pageInfo.endCursor });
    const next = page.user?.repositories;
    if (!next) break;
    repositories.push(...(next.nodes || []));
    pageInfo = next.pageInfo;
  }

  const weeks = normalizeWeeks(user.contributionsCollection?.contributionCalendar?.weeks);
  const days = flattenCalendar({ weeks });
  if (!days.length) throw new Error("GitHub returned an empty contribution calendar.");
  const streaks = computeStreaks(days);
  const contributions = user.contributionsCollection || {};
  const stars = repositories.reduce((sum, repository) => sum + (Number(repository.stargazerCount) || 0), 0);

  const data = {
    source: "github",
    fetchedAt: now.toISOString(),
    username: user.login,
    range: { from: weeks[0]?.contributionDays?.[0]?.date || isoDate(start), to: isoDate(today) },
    profile: {
      name: user.name || user.login,
      avatarUrl: user.avatarUrl || null,
      location: user.location || null,
      followers: user.followers?.totalCount ?? 0
    },
    calendar: {
      totalContributions: user.contributionsCollection?.contributionCalendar?.totalContributions ?? 0,
      weeks
    },
    stats: {
      commits: contributions.totalCommitContributions ?? 0,
      pullRequests: contributions.totalPullRequestContributions ?? 0,
      issues: contributions.totalIssueContributions ?? 0,
      stars,
      repos: user.repositories?.totalCount ?? repositories.length
    },
    languages: aggregateLanguages(repositories),
    streaks
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  const temporaryPath = `${OUTPUT_PATH}.tmp`;
  await fs.writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await fs.rename(temporaryPath, OUTPUT_PATH);

  console.log(
    `Saved ${OUTPUT_PATH} for @${data.username}: ` +
      `${data.calendar.totalContributions} contributions, ${data.stats.repos} repos, ` +
      `${data.languages.length} languages.`
  );
}

main().catch((error) => {
  console.error(`Could not fetch GitHub data: ${error.message}`);
  process.exitCode = 1;
});
