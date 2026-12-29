import path from "node:path";
import sharp from "sharp";
import { clamp } from "./util.mjs";

const WORK_SIZE = 80;

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function resolvePosition(position) {
  if (position === "attention") return sharp.strategy.attention;
  if (position === "entropy") return sharp.strategy.entropy;
  return position || "attention";
}

export async function analyzePhoto(photoPath, { gridSize = 40, position = "attention" } = {}) {
  const { data, info } = await sharp(photoPath)
    .rotate()
    .resize(WORK_SIZE, WORK_SIZE, { fit: "cover", position: resolvePosition(position) })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (info.channels !== 3) {
    throw new Error(`Expected an RGB photo buffer, received ${info.channels} channels.`);
  }

  const borderPixels = [];
  for (let index = 0; index < WORK_SIZE; index += 1) {
    borderPixels.push(index, (WORK_SIZE - 1) * WORK_SIZE + index);
    if (index > 0 && index < WORK_SIZE - 1) {
      borderPixels.push(index * WORK_SIZE, index * WORK_SIZE + WORK_SIZE - 1);
    }
  }

  const buckets = new Map();
  for (const pixelIndex of borderPixels) {
    const offset = pixelIndex * 3;
    const key = `${data[offset] >> 5}:${data[offset + 1] >> 5}:${data[offset + 2] >> 5}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push([data[offset], data[offset + 1], data[offset + 2]]);
  }
  const dominantPixels = [...buckets.values()].sort((a, b) => b.length - a.length)[0] || [[0, 0, 0]];
  const background = [0, 1, 2].map(
    (channel) => dominantPixels.reduce((sum, pixel) => sum + pixel[channel], 0) / dominantPixels.length
  );
  const nearBackground = borderPixels.filter((pixelIndex) => {
    const offset = pixelIndex * 3;
    return distance([data[offset], data[offset + 1], data[offset + 2]], background) < 42;
  }).length;
  const plainBackground = nearBackground / borderPixels.length >= 0.22;
  const threshold = 52;

  const cellPixels = [];
  const step = WORK_SIZE / gridSize;
  for (let row = 0; row < gridSize; row += 1) {
    for (let column = 0; column < gridSize; column += 1) {
      const x0 = Math.round(column * step);
      const y0 = Math.round(row * step);
      const x1 = Math.max(x0 + 1, Math.round((column + 1) * step));
      const y1 = Math.max(y0 + 1, Math.round((row + 1) * step));
      let red = 0;
      let green = 0;
      let blue = 0;
      let count = 0;
      for (let y = y0; y < y1; y += 1) {
        for (let x = x0; x < x1; x += 1) {
          const offset = (y * WORK_SIZE + x) * 3;
          red += data[offset];
          green += data[offset + 1];
          blue += data[offset + 2];
          count += 1;
        }
      }
      const rgb = [red / count, green / count, blue / count];
      cellPixels.push({ row, column, rgb, backgroundLike: plainBackground && distance(rgb, background) < threshold });
    }
  }

  const backgroundMask = new Set();
  if (plainBackground) {
    const queue = [];
    const enqueue = (index) => {
      if (backgroundMask.has(index) || !cellPixels[index].backgroundLike) return;
      backgroundMask.add(index);
      queue.push(index);
    };
    for (let row = 0; row < gridSize; row += 1) {
      for (let column = 0; column < gridSize; column += 1) {
        if (row === 0 || column === 0 || row === gridSize - 1 || column === gridSize - 1) {
          enqueue(row * gridSize + column);
        }
      }
    }
    while (queue.length) {
      const index = queue.shift();
      const row = Math.floor(index / gridSize);
      const column = index % gridSize;
      if (row > 0) enqueue(index - gridSize);
      if (row < gridSize - 1) enqueue(index + gridSize);
      if (column > 0) enqueue(index - 1);
      if (column < gridSize - 1) enqueue(index + 1);
    }
  }

  const cells = cellPixels.map((cell, index) => {
    const empty = backgroundMask.has(index);
    const [red, green, blue] = cell.rgb;
    const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
    return { row: cell.row, column: cell.column, empty, luminance };
  });

  const visibleLuminances = cells.filter((cell) => !cell.empty).map((cell) => cell.luminance).sort((a, b) => a - b);
  let low = 0;
  let high = 1;
  if (visibleLuminances.length) {
    low = visibleLuminances[Math.floor(visibleLuminances.length * 0.04)];
    high = visibleLuminances[Math.min(visibleLuminances.length - 1, Math.floor(visibleLuminances.length * 0.96))];
    if (high - low < 0.06) {
      low = visibleLuminances[0];
      high = visibleLuminances[visibleLuminances.length - 1];
    }
    if (high - low < 0.001) high = low + 0.001;
  }

  const shaded = cells.map((cell) => {
    if (cell.empty) return { row: cell.row, column: cell.column, empty: true, shade: -1 };
    const normalized = clamp((cell.luminance - low) / (high - low), 0, 1);
    return { row: cell.row, column: cell.column, empty: false, shade: Math.round(normalized * 6) };
  });

  return {
    gridSize,
    cells: shaded,
    plainBackground,
    emptyCount: shaded.filter((cell) => cell.empty).length,
    background: background.map((channel) => Math.round(channel))
  };
}

export function resolvePhotoPath(profileDir, photo) {
  return path.isAbsolute(photo) ? photo : path.resolve(profileDir, photo);
}
