import { addDays, isoDate, seededRandom } from "./util.mjs";
import { computeStreaks } from "./streaks.mjs";

export function buildSampleData(today = new Date()) {
  const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const start = addDays(todayUtc, -todayUtc.getUTCDay() - 52 * 7);
  const random = seededRandom(`profile-cards-sample-${isoDate(todayUtc)}`);
  const totalDays = Math.round((todayUtc - start) / 86400000) + 1;

  const entries = [];
  for (let index = 0; index < totalDays; index += 1) {
    const date = addDays(start, index);
    const weekday = date.getUTCDay();
    const weekendPenalty = weekday === 0 || weekday === 6 ? 0.72 : 1;
    const roll = random();
    let count = 0;
    if (roll > 0.42 / weekendPenalty) {
      const burst = random();
      count = burst > 0.9 ? 7 + Math.floor(random() * 9) : 1 + Math.floor(random() * 5);
    }
    entries.push({ date: isoDate(date), count, weekday });
  }

  const injectZero = (index) => {
    if (index >= 0 && index < entries.length) entries[index].count = 0;
  };
  const injectStreak = (endIndex, length) => {
    for (let offset = 0; offset < length; offset += 1) {
      const index = endIndex - offset;
      if (index >= 0) entries[index].count = 2 + Math.floor(random() * 8);
    }
    injectZero(endIndex - length);
    injectZero(endIndex + 1);
  };

  const currentLength = 4;
  injectStreak(entries.length - 1, currentLength);
  const longestLength = 17;
  injectStreak(entries.length - 96, longestLength);

  const weeks = [];
  let currentWeek = null;
  for (const entry of entries) {
    if (!currentWeek || entry.weekday === 0) {
      currentWeek = { contributionDays: [] };
      weeks.push(currentWeek);
    }
    currentWeek.contributionDays.push({
      date: entry.date,
      contributionCount: entry.count,
      weekday: entry.weekday
    });
  }

  const totalContributions = entries.reduce((sum, entry) => sum + entry.count, 0);
  const streaks = computeStreaks(entries);

  const languageSizes = [
    ["Go", 34_200],
    ["TypeScript", 24_800],
    ["Rust", 18_600],
    ["Python", 11_700],
    ["Other", 10_700]
  ];

  return {
    source: "sample",
    fetchedAt: new Date().toISOString(),
    username: "sample",
    range: { from: isoDate(start), to: isoDate(todayUtc) },
    profile: {
      name: "Sample",
      avatarUrl: null,
      location: null,
      followers: 24
    },
    calendar: {
      totalContributions,
      weeks
    },
    stats: {
      commits: 248,
      pullRequests: 21,
      issues: 32,
      stars: 46,
      repos: 18
    },
    languages: languageSizes.map(([name, size]) => ({ name, size, color: null })),
    streaks
  };
}
