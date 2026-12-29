import { clamp, quantize, round } from "./util.mjs";

export const DURATION = 12;
export const CLEAR_START = 86.5;
export const CLEAR_END = 92.5;

const KINDS = {
  pop: {
    build: 480,
    hidden: "opacity:0;transform:scale(.45)",
    states: [
      [0.55, "opacity:1;transform:scale(1.1)"],
      [0.82, "opacity:1;transform:scale(.97)"],
      [1, "opacity:1;transform:scale(1)"]
    ]
  },
  light: {
    build: 400,
    hidden: "opacity:0;transform:scale(.2)",
    states: [
      [0.55, "opacity:1;transform:scale(1.24)"],
      [0.8, "opacity:1;transform:scale(.94)"],
      [1, "opacity:1;transform:scale(1)"]
    ]
  },
  drop: {
    build: 520,
    hidden: "opacity:0;transform:translateY(-34px)",
    states: [
      [0.62, "opacity:1;transform:translateY(4px)"],
      [0.84, "opacity:1;transform:translateY(-1px)"],
      [1, "opacity:1;transform:translateY(0px)"]
    ]
  },
  flip: {
    build: 540,
    hidden: "opacity:0;transform:scaleX(0)",
    states: [
      [0.5, "opacity:1;transform:scaleX(1.08)"],
      [0.72, "opacity:1;transform:scaleX(.96)"],
      [0.88, "opacity:1;transform:scaleX(1.02)"],
      [1, "opacity:1;transform:scaleX(1)"]
    ]
  },
  fade: {
    build: 440,
    hidden: "opacity:0;transform:translateY(10px)",
    states: [
      [0.65, "opacity:1;transform:translateY(-1px)"],
      [1, "opacity:1;transform:translateY(0px)"]
    ]
  },
  grow: {
    build: 500,
    hidden: "opacity:0;transform:scaleY(0)",
    states: [
      [0.6, "opacity:1;transform:scaleY(1.06)"],
      [1, "opacity:1;transform:scaleY(1)"]
    ]
  }
};

function pct(timeMs, durationMs) {
  return round((timeMs / durationMs) * 100, 2);
}

export class Animator {
  constructor({ duration = DURATION, clearStart = CLEAR_START, clearEnd = CLEAR_END, step = 40, still = false } = {}) {
    this.duration = duration;
    this.clearStart = clearStart;
    this.clearEnd = clearEnd;
    this.step = step;
    this.still = still;
    this.keyframes = new Map();
    this.rawBlocks = [];
  }

  classFor(kindName, { delay = 0, start = 240, step = this.step, clearStart = this.clearStart, clearEnd = this.clearEnd } = {}) {
    if (this.still) return "";
    const kind = KINDS[kindName];
    if (!kind) throw new Error(`Unknown animation kind "${kindName}"`);
    const startMs = quantize(start + delay, step);
    const key = `a-${kindName}-${startMs}`;
    if (!this.keyframes.has(key)) {
      const durationMs = this.duration * 1000;
      const startPct = pct(startMs, durationMs);
      const finishPct = pct(startMs + kind.build, durationMs);
      if (startPct < 0 || finishPct >= clearStart - 1) {
        throw new Error(`Animation ${key} finishes too late (${finishPct}%)`);
      }
      const lines = ["0%{" + kind.hidden + "}"];
      if (startPct > 0.01) lines.push(`${startPct}%{${kind.hidden}}`);
      for (const [fraction, style] of kind.states) {
        lines.push(`${pct(startMs + kind.build * fraction, durationMs)}%{${style}}`);
      }
      lines.push(`${clearStart}%{${kind.states[kind.states.length - 1][1]}}`);
      lines.push(`${clearEnd}%{${kind.hidden}}`);
      lines.push(`100%{${kind.hidden}}`);
      this.keyframes.set(
        key,
        `@keyframes ${key}{${lines.join("")}}\n.${key}{animation:${key} ${this.duration}s cubic-bezier(.22,.82,.24,1) infinite both;transform-box:fill-box;transform-origin:center}`
      );
    }
    return key;
  }

  custom(keyframesCss, ruleCss) {
    if (this.still) return;
    this.rawBlocks.push({ keyframesCss, ruleCss });
  }

  rule(selector, declarations) {
    if (this.still) return;
    this.rawBlocks.push({ keyframesCss: "", ruleCss: `${selector}{${declarations}}` });
  }

  render() {
    if (this.still) return "";
    const blocks = [...this.keyframes.values(), ...this.rawBlocks.map((entry) => `${entry.keyframesCss}${entry.ruleCss ? `\n${entry.ruleCss}` : ""}`)];
    return blocks.join("\n");
  }
}
