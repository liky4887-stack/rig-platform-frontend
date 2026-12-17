// rigs-dashboard/showcase/src/data/yard.ts
var YARD_TERMINAL = 747;
var YARD_TILE = 3;
var YARD_WIDTH = 960;
var YARD_HEIGHT = 540;
var YARD_CHAPTERS = [0, 194, 338, 611, YARD_TERMINAL];
var YARD_RANGE = [0, 0.25, 0.45, 0.77, 0.94];
var unit = (n) => Math.min(1, Math.max(0, n));
function yardFrameAt(progress) {
  const p = unit(progress);
  for (let i = 0; i < YARD_CHAPTERS.length - 1; i++) {
    if (p < YARD_RANGE[i + 1]) {
      const t = (p - YARD_RANGE[i]) / (YARD_RANGE[i + 1] - YARD_RANGE[i]);
      return YARD_CHAPTERS[i] + Math.floor(t * (YARD_CHAPTERS[i + 1] - YARD_CHAPTERS[i]));
    }
  }
  return YARD_TERMINAL;
}
var ramp = (frame, from, to) => {
  const t = unit((frame - from) / (to - from));
  return t * t * (3 - 2 * t);
};

// rigs-dashboard/showcase/src/components/YardFrames.ts
var YardFrames = class {
  constructor(directory, ctx, onReady) {
    this.directory = directory;
    this.ctx = ctx;
    this.onReady = onReady;
  }
  resident = /* @__PURE__ */ new Map();
  pending = /* @__PURE__ */ new Set();
  unavailable = /* @__PURE__ */ new Map();
  closed = false;
  controller = new AbortController();
  priority = [];
  lastTarget = 0;
  direction = 1;
  max = Math.ceil(YARD_TERMINAL / YARD_TILE);
  load(id) {
    this.pending.add(id);
    void fetch(`${this.directory}${String(id).padStart(3, "0")}.webp`, { signal: this.controller.signal }).then((res) => {
      if (!res.ok) throw new Error("Frame sheet unavailable");
      return res.blob();
    }).then((blob) => createImageBitmap(blob)).then((bitmap) => {
      if (this.closed) {
        bitmap.close();
        return;
      }
      this.resident.set(id, bitmap);
      if (this.resident.size > 10) {
        const score = (n) => this.priority.includes(n) ? this.priority.indexOf(n) : 10 + Math.abs(n - this.priority[0]);
        const victim = [...this.resident.keys()].sort((a, b) => score(b) - score(a))[0];
        this.resident.get(victim)?.close();
        this.resident.delete(victim);
      }
      this.onReady();
    }).catch(() => {
      if (!this.closed) this.unavailable.set(id, performance.now() + 2e3);
    }).finally(() => {
      this.pending.delete(id);
      this.pump();
    });
  }
  pump() {
    if (this.closed) return;
    for (const id of this.priority) {
      if (this.pending.size >= 3) break;
      if (id < 0 || id >= this.max || this.pending.has(id) || this.resident.has(id) || (this.unavailable.get(id) ?? 0) > performance.now()) continue;
      this.load(id);
    }
  }
  draw(target, last) {
    const id = Math.min(this.max - 1, Math.floor(target / YARD_TILE));
    if (target !== this.lastTarget) this.direction = Math.sign(target - this.lastTarget);
    this.lastTarget = target;
    const d = this.direction;
    this.priority = [id, id + d, id + 2 * d, id - d, id + 3 * d, id + 4 * d, id - 2 * d, id + 5 * d, id + 6 * d];
    this.pump();
    if (target >= YARD_TERMINAL) return YARD_TERMINAL;
    let frame = target, bitmap = this.resident.get(id);
    if (!bitmap) {
      for (const candidate of [id - d, id + d, id - 2 * d, id + 2 * d]) {
        const ready = this.resident.get(candidate);
        if (!ready) continue;
        const closest = Math.max(candidate * YARD_TILE, Math.min(target, candidate * YARD_TILE + YARD_TILE - 1));
        if (closest === last) return null;
        frame = closest;
        bitmap = ready;
        break;
      }
    }
    if (!bitmap || frame === last) return null;
    this.ctx.drawImage(bitmap, 0, frame % YARD_TILE * YARD_HEIGHT, YARD_WIDTH, YARD_HEIGHT, 0, 0, YARD_WIDTH, YARD_HEIGHT);
    return frame;
  }
  close() {
    this.closed = true;
    this.controller.abort();
    this.resident.forEach((b) => b.close());
    this.resident.clear();
  }
};
export {
  YARD_HEIGHT,
  YARD_TERMINAL,
  YARD_WIDTH,
  YardFrames,
  ramp,
  unit,
  yardFrameAt
};
