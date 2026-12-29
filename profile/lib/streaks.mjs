import { addDays, parseIsoDate, isoDate } from "./util.mjs";

export function flattenCalendar(calendar) {
  const days = [];
  for (const week of calendar?.weeks || []) {
    for (const day of week.contributionDays || week.days || []) {
      if (!day?.date) continue;
      const count = Number(day.contributionCount ?? day.count ?? 0);
      const date = parseIsoDate(day.date);
      days.push({
        date: day.date,
        count,
        weekday: Number.isInteger(day.weekday) ? day.weekday : date.getUTCDay()
      });
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  return days;
}

function span(days, startIndex, endIndex) {
  if (startIndex < 0 || endIndex < startIndex) {
    return { length: 0, start: null, end: null };
  }
  return {
    length: endIndex - startIndex + 1,
    start: days[startIndex].date,
    end: days[endIndex].date
  };
}

export function computeStreaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

  let longest = { length: 0, start: null, end: null, startIndex: -1, endIndex: -1 };
  let runStart = -1;
  for (let index = 0; index < sorted.length; index += 1) {
    const active = sorted[index].count > 0;
    if (active && runStart === -1) runStart = index;
    if ((!active || index === sorted.length - 1) && runStart !== -1) {
      const runEnd = active ? index : index - 1;
      const length = runEnd - runStart + 1;
      if (length > longest.length) {
        longest = { ...span(sorted, runStart, runEnd), startIndex: runStart, endIndex: runEnd };
      }
      runStart = -1;
    }
  }

  let currentEnd = sorted.length - 1;
  if (currentEnd >= 0 && sorted[currentEnd].count === 0) currentEnd -= 1;
  let currentStart = currentEnd;
  while (currentStart > 0 && sorted[currentStart - 1].count > 0) currentStart -= 1;
  const current = currentEnd >= 0 && sorted[currentEnd]?.count > 0
    ? span(sorted, currentStart, currentEnd)
    : { length: 0, start: null, end: null };

  return {
    current,
    longest: { length: longest.length, start: longest.start, end: longest.end }
  };
}

export function longestStreakDates(days, streaks) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  if (!streaks.longest.length || !streaks.longest.start) return [];
  const startIndex = sorted.findIndex((day) => day.date === streaks.longest.start);
  if (startIndex === -1) return [];
  return sorted.slice(startIndex, startIndex + streaks.longest.length).map((day) => day.date);
}

export function dateRangeDays(start, end) {
  const dates = [];
  let cursor = parseIsoDate(start);
  const last = parseIsoDate(end);
  while (cursor <= last) {
    dates.push(isoDate(cursor));
    cursor = addDays(cursor, 1);
  }
  return dates;
}
