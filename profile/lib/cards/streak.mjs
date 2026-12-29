import { Animator } from "../anim.mjs";
import { dateRangeDays, flattenCalendar } from "../streaks.mjs";
import { cardFrame, renderSvg, rect, sampleBadge, sectionTitle, text } from "../svg.mjs";
import { clamp, formatDateRange, formatMonth, formatNumber, levelForCount, parseIsoDate, plural } from "../util.mjs";

const WIDTH = 1280;
const HEIGHT = 430;

function monthLabels(days, weekColumns) {
  const labels = [];
  const seen = new Set();
  let firstWeekHasLabel = false;
  for (const day of days) {
    const date = parseIsoDate(day.date);
    if (date.getUTCDate() !== 1) continue;
    const key = day.date.slice(0, 7);
    if (seen.has(key)) continue;
    seen.add(key);
    const column = weekColumns.get(day.date);
    if (column === undefined) continue;
    if (column === 0) firstWeekHasLabel = true;
    labels.push({ column, label: formatMonth(date) });
  }
  if (!firstWeekHasLabel && days.length) {
    const firstColumn = weekColumns.get(days[0].date);
    const secondLabelColumn = labels.length ? labels[0].column : Infinity;
    if (firstColumn === 0 && secondLabelColumn >= 2) {
      labels.unshift({ column: 0, label: formatMonth(parseIsoDate(days[0].date)) });
    }
  }
  return labels;
}

export async function renderStreak(ctx, t, options = {}) {
  const anim = new Animator(options);
  const weeks = ctx.data.calendar.weeks || [];
  const days = flattenCalendar(ctx.data.calendar);
  const streaks = ctx.data.streaks;
  const parts = [cardFrame(t, WIDTH, HEIGHT)];

  parts.push(sectionTitle(t, 40, 54, "Contributions"));
  const rangeText = `${formatDateRange(ctx.data.range?.from, ctx.data.range?.to)}`;
  parts.push(text(252, 54, rangeText, { size: 14, weight: 600, fill: t.muted }));
  if (ctx.sample) parts.push(sampleBadge(t, WIDTH - 40 - 122, 27));

  const graphX = 68;
  const graphRight = 886;
  const gap = 3.2;
  const pitch = Math.min(16, (graphRight - graphX + gap) / Math.max(1, weeks.length));
  const cell = pitch - gap;
  const graphTop = 104;
  const graphBottom = graphTop + 7 * pitch - gap;

  const weekColumns = new Map();
  const positions = new Map();
  const rects = [];
  weeks.forEach((week, weekIndex) => {
    const weekDays = week.contributionDays || week.days || [];
    for (const day of weekDays) {
      const row = Number.isInteger(day.weekday) ? day.weekday : parseIsoDate(day.date).getUTCDay();
      weekColumns.set(day.date, weekIndex);
      positions.set(day.date, {
        x: graphX + weekIndex * pitch,
        y: graphTop + row * pitch,
        row
      });
      const count = Number(day.contributionCount ?? day.count ?? 0);
      const level = levelForCount(count);
      const delay = clamp(weekIndex * 18 + row * 4, 0, 1100);
      rects.push(
        rect(graphX + weekIndex * pitch, graphTop + row * pitch, cell, cell, {
          fill: t.levels[level],
          rx: 2.2,
          cls: anim.classFor("pop", { start: 200, delay, step: 40 })
        })
      );
    }
  });
  parts.push(...rects);

  const labels = monthLabels(days, weekColumns);
  labels.forEach((entry, index) => {
    const x = graphX + entry.column * pitch;
    parts.push(
      text(x, 92, entry.label, {
        size: 11.5,
        weight: 600,
        fill: t.muted,
        cls: anim.classFor("fade", { start: 120, delay: index * 50, step: 40 })
      })
    );
  });

  [[1, "Mon"], [3, "Wed"], [5, "Fri"]].forEach(([row, label]) => {
    parts.push(
      text(graphX - 10, graphTop + row * pitch + cell / 2 + 4, label, {
        size: 11,
        weight: 600,
        fill: t.muted,
        anchor: "end"
      })
    );
  });

  parts.push(text(graphX, 246, "Less", { size: 12, weight: 600, fill: t.muted }));
  for (let level = 0; level < 5; level += 1) {
    parts.push(
      rect(graphX + 44 + level * (12 + 4), 234, 12, 12, {
        fill: t.levels[level],
        rx: 2.2,
        stroke: level === 0 ? t.border : undefined,
        strokeWidth: level === 0 ? 1 : undefined
      })
    );
  }
  parts.push(text(graphX + 44 + 5 * 16 + 6, 246, "More", { size: 12, weight: 600, fill: t.muted }));

  const calloutX = graphX;
  const calloutY = 266;
  const calloutW = graphRight - graphX;
  const calloutH = 112;
  parts.push(rect(calloutX, calloutY, calloutW, calloutH, { fill: t.levels[0], rx: 10 }));
  parts.push(
    text(calloutX + 20, calloutY + 26, "Longest streak", { size: 13, weight: 600, fill: t.muted }),
    text(calloutX + 20, calloutY + 64, plural(streaks.longest?.length || 0, "day"), {
      size: 28,
      weight: 800,
      fill: t.text
    }),
    text(
      calloutX + 20,
      calloutY + 90,
      (streaks.longest?.length || 0) > 0
        ? formatDateRange(streaks.longest.start, streaks.longest.end)
        : "No contributions yet",
      { size: 14, weight: 600, fill: t.muted }
    )
  );
  const longestDays = Math.min(48, streaks.longest?.length || 0);
  if (longestDays > 0) {
    const perRow = 24;
    const mini = 8;
    const miniGap = 4;
    const rows = Math.ceil(longestDays / perRow);
    const stripRight = calloutX + calloutW - 22;
    const stripX = stripRight - perRow * (mini + miniGap) + miniGap;
    const stripY = calloutY + (calloutH - (rows * (mini + miniGap) - miniGap)) / 2;
    for (let index = 0; index < longestDays; index += 1) {
      const row = Math.floor(index / perRow);
      const column = index % perRow;
      const rowCount = row === rows - 1 ? longestDays - row * perRow : perRow;
      const rowOffset = (perRow - rowCount) * (mini + miniGap);
      parts.push(
        rect(stripX + rowOffset + column * (mini + miniGap), stripY + row * (mini + miniGap), mini, mini, {
          fill: (index + row) % 3 === 0 ? t.deep : t.accent,
          rx: 2,
          opacity: row === 0 ? 1 : 0.78
        })
      );
    }
  } else {
    parts.push(rect(calloutX + calloutW - 30, calloutY + 18, 8, 8, { fill: t.border, rx: 1.5 }));
  }

  const streakDates = streaks.longest?.length
    ? dateRangeDays(streaks.longest.start, streaks.longest.end)
    : [];
  const streakStep = clamp(Math.floor(3400 / Math.max(1, streakDates.length) / 10) * 10, 10, 220);
  streakDates.forEach((date, index) => {
    const position = positions.get(date);
    if (!position) return;
    const cls = anim.classFor("light", { start: 1900, delay: index * streakStep, step: 10 });
    parts.push(
      rect(position.x, position.y, cell, cell, {
        fill: t.accent,
        rx: 2.2,
        stroke: "#FFFFFF",
        strokeWidth: 1.1,
        extra: 'stroke-opacity="0.6"',
        cls
      })
    );
  });

  const panelX = 920;
  const panelTop = 88;
  const panelWidth = 320;
  const blockHeight = 94;
  const blockGap = 13;
  const statsBlocks = [
    {
      label: "Total contributions",
      value: formatNumber(ctx.data.calendar.totalContributions),
      dates: rangeText
    },
    {
      label: "Current streak",
      value: plural(streaks.current?.length || 0, "day"),
      dates: (streaks.current?.length || 0) > 0 ? formatDateRange(streaks.current.start, streaks.current.end) : "No active streak"
    },
    {
      label: "Longest streak",
      value: plural(streaks.longest?.length || 0, "day"),
      dates: (streaks.longest?.length || 0) > 0 ? formatDateRange(streaks.longest.start, streaks.longest.end) : "No contributions yet"
    }
  ];

  statsBlocks.forEach((block, index) => {
    const y = panelTop + index * (blockHeight + blockGap);
    const cls = anim.classFor("fade", { start: 320, delay: index * 150, step: 40 });
    parts.push(
      `<g class="${cls}">`,
      rect(panelX, y, panelWidth, blockHeight, { fill: t.levels[0], rx: 10 }),
      rect(panelX + panelWidth - 24, y + 16, 8, 8, { fill: index === 2 ? t.accent : t.levels[2], rx: 1.5 }),
      text(panelX + 18, y + 25, block.label, { size: 12, weight: 600, fill: t.muted }),
      text(panelX + 18, y + 58, block.value, { size: 30, weight: 800, fill: t.text }),
      text(panelX + 18, y + 80, block.dates, { size: 12.5, weight: 600, fill: t.muted }),
      `</g>`
    );
  });

  const title =
    `Contribution graph, ${rangeText}: ${formatNumber(ctx.data.calendar.totalContributions)} contributions, ` +
    `current streak ${plural(streaks.current?.length || 0, "day")}, longest streak ${plural(streaks.longest?.length || 0, "day")}` +
    (ctx.sample ? " — sample data" : "");

  return renderSvg({
    width: WIDTH,
    height: HEIGHT,
    title,
    body: parts.join("\n"),
    defs: "",
    css: anim.render()
  });
}
