// Data vault — your data is money in somebody else's safe.
// -----------------------------------------------------------------------------
// The miners show that something is *taken*; the vault shows that it is
// *worth something*. When the participant types into a field on a tracked
// page, a little safe appears beside it, connected to the field by a hose.
// What is typed is sucked out of the field as generic data chips, travels
// through the hose (which bulges and wobbles as if cash were pumped through it)
// and drops into the safe, and green "+$" signs rise above it. The more
// valuable the kind of data (see values.ts), the more "+$" signs per chip.
//
// A small counter in the bottom-left corner adds up what this page has
// collected, and opens a short "Why $? / What can I do?" panel with sources.
//
// PRIVACY INVARIANT: the chips are generic blocks. This module only ever sees
// the field's kind, its geometry, the caret position and a character *count* —
// never what was typed.

import type { InspectionGeometry, InspectionTarget } from "../eye/eye";
import { ACTION_LINES, CENTS, VALUE_TIER, WHY_LINES, formatCents } from "./values";

const ROOT_ID = "tracker-eye-vault";
/**
 * The total is kept for the whole visit to a site (e.g. all four sign-up steps
 * of Nimbus Market), in the extension's own storage, keyed by the page's
 * origin. A visit ends after this long without a deposit.
 */
const VISIT_KEY = `trackerEyeVault:${location.origin}`;
const VISIT_TIMEOUT_MS = 30 * 60 * 1000;

interface StoredVisit {
  cents: number;
  /** Fields already counted during this visit ("kind|label"). */
  counted: string[];
  /** Wall-clock time of the last deposit (ms). */
  t: number;
}

const SAFE_W = 60;
const SAFE_H = 68;
/** How deep the box looks (top and side faces). */
const SAFE_DEPTH = 9;
/** Horizontal distance between the field and the safe (hose length). */
const GAP = 82;
/** One chip per this many characters typed … */
const CHARS_PER_CHIP = 4;
/** … but never more than this many per field. */
const MAX_CHIPS_PER_FIELD = 6;
/** Minimum time between two chips leaving the same field. */
const CHIP_SPACING_MS = 220;
/** Caret → nozzle → through the hose → into the safe. */
const CHIP_MS = 1500;
/** Share of CHIP_MS spent being sucked from the caret to the nozzle. */
const SUCK_SHARE = 0.22;
const SIGN_MS = 1500;
const SIGN_STAGGER_MS = 170;
/** How long the safe stays after the participant leaves the field. */
const LINGER_MS = 1800;

type Rect = InspectionGeometry["rect"];
type Side = "left" | "right" | "below";

interface Vec {
  x: number;
  y: number;
}

interface Chip {
  /** Where it was sucked from, relative to the field's top-left corner. */
  dx: number;
  dy: number;
  t: number;
  tier: number;
  cents: number;
  key: string;
}

interface Sign {
  x: number;
  y: number;
  /** ms since it started rising; negative while waiting its turn. */
  age: number;
  size: number;
  drift: number;
  rise: number;
}

interface Job {
  target: InspectionTarget;
  key: string;
  tier: number;
  cents: number;
  initialInput: number | null;
  chips: number;
  sinceLastChip: number;
}

export class DataVault {
  private root: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private pill: HTMLElement | null = null;
  private pillValue: HTMLElement | null = null;
  private dpr = 1;
  private cw = 0;
  private ch = 0;

  private job: Job | null = null;
  private rect: Rect | null = null;
  private pos: Vec | null = null;
  private side: Side = "left";
  private alpha = 0;
  private idleFor = LINGER_MS;
  private gulp = 0;
  private dial = 0;
  private clock = 0;
  private pumping = 0;
  private chips: Chip[] = [];
  private signs: Sign[] = [];

  /** Estimated cents collected on this page, and the value the counter shows. */
  private pageCents = 0;
  private shownCents = 0;
  private readonly counted = new Set<string>();
  private restored = false;

  private raf = 0;
  private lastT = 0;

  /** Point the vault at a field (or null when the participant leaves it). */
  inspect(target: InspectionTarget | null): void {
    const tier = target?.kind ? VALUE_TIER[target.kind] : 0;
    if (!target || tier <= 0) {
      // Passwords (tier 0) are not traded by advertisers: no safe for them.
      this.job = null;
      return;
    }
    this.job = {
      target,
      key: `${target.kind}|${target.label ?? ""}`,
      tier,
      cents: target.kind ? CENTS[target.kind] : 0,
      initialInput: null,
      chips: 0,
      sinceLastChip: CHIP_SPACING_MS,
    };
    this.ensureRunning();
  }

  /**
   * Load what this visit has already collected on earlier pages of the site,
   * and show the running total straight away. Safe to call repeatedly.
   */
  restore(): void {
    if (this.restored) {
      if (this.pageCents > 0) this.ensureLayer();
      return;
    }
    this.restored = true;
    void browser.storage.local
      .get(VISIT_KEY)
      .then((stored) => {
        const visit = stored[VISIT_KEY] as StoredVisit | undefined;
        if (!visit || Date.now() - visit.t > VISIT_TIMEOUT_MS) return;
        for (const key of visit.counted) this.counted.add(key);
        // Anything deposited on this page before the load finished is kept.
        this.pageCents += visit.cents;
        this.shownCents += visit.cents;
        if (this.pageCents > 0) {
          this.ensureLayer();
          this.renderPill();
        }
      })
      .catch(() => {});
  }

  /** Remember the visit's total (only a number and field kinds, never values). */
  private save(): void {
    const visit: StoredVisit = { cents: this.pageCents, counted: [...this.counted], t: Date.now() };
    void browser.storage.local.set({ [VISIT_KEY]: visit }).catch(() => {});
  }

  /** Remove everything immediately (feature switched off). */
  destroy(): void {
    this.restored = false;
    this.job = null;
    this.chips = [];
    this.signs = [];
    this.pos = null;
    this.alpha = 0;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.root?.remove();
    this.root = null;
    this.canvas = null;
    this.ctx = null;
    this.pill = null;
    this.pillValue = null;
  }

  // --- loop ------------------------------------------------------------------
  private ensureRunning(): void {
    if (this.raf) return;
    this.ensureLayer();
    this.lastT = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(64, t - this.lastT);
      this.lastT = t;
      const busy = this.update(dt);
      this.raf = busy ? requestAnimationFrame(tick) : 0;
      if (!busy) this.clear();
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Advance and draw one frame. Returns false once there is nothing to show. */
  private update(dt: number): boolean {
    this.clock += dt;
    const job = this.job;
    const geom = job ? job.target.read() : null;
    if (job && geom) {
      this.rect = geom.rect;
      this.idleFor = 0;
      this.maybeSuck(job, geom, dt);
    } else {
      this.idleFor += dt;
    }

    const wanted = geom !== null || this.chips.length > 0 || this.idleFor < LINGER_MS;
    this.alpha += ((wanted ? 1 : 0) - this.alpha) * (1 - Math.pow(0.85, dt / 16.7));

    const rect = this.rect;
    if (!rect) return wanted;
    const layout = layoutFor(rect, this.viewW(), this.viewH());
    this.side = layout.side;
    if (!this.pos) this.pos = { ...layout.safe };
    const k = 1 - Math.pow(0.8, dt / 16.7);
    this.pos.x += (layout.safe.x - this.pos.x) * k;
    this.pos.y += (layout.safe.y - this.pos.y) * k;

    // Chips travel; arriving ones are deposited.
    for (const c of this.chips) c.t += dt / CHIP_MS;
    const arrived = this.chips.filter((c) => c.t >= 1);
    this.chips = this.chips.filter((c) => c.t < 1);
    for (const c of arrived) this.deposit(c);

    for (const s of this.signs) s.age += dt;
    this.signs = this.signs.filter((s) => s.age < SIGN_MS);

    this.gulp = Math.max(0, this.gulp - dt / 260);
    // The counter on the safe ticks up towards the page total.
    if (this.shownCents < this.pageCents) {
      const step = Math.max(0.5, this.pageCents - this.shownCents) * (dt / 220);
      this.shownCents = Math.min(this.pageCents, this.shownCents + step);
    }
    const target = this.chips.some((c) => c.t > SUCK_SHARE) ? 1 : 0;
    this.pumping += (target - this.pumping) * (1 - Math.pow(0.9, dt / 16.7));

    this.draw(rect, layout.mouth);
    return wanted || this.alpha > 0.02 || this.signs.length > 0;
  }

  /** Suck a chip out of the field every few characters typed. */
  private maybeSuck(job: Job, geom: InspectionGeometry, dt: number): void {
    job.sinceLastChip += dt;
    if (job.initialInput === null) job.initialInput = geom.lastInput;
    if (geom.lastInput === job.initialInput || geom.chars <= 0) return;
    const due = Math.min(MAX_CHIPS_PER_FIELD, 1 + Math.floor((geom.chars - 1) / CHARS_PER_CHIP));
    if (job.chips >= due || job.sinceLastChip < CHIP_SPACING_MS) return;
    job.chips += 1;
    job.sinceLastChip = 0;
    this.chips.push({
      dx: geom.point.x - geom.rect.left,
      dy: geom.point.y - geom.rect.top,
      t: 0,
      tier: job.tier,
      cents: job.cents,
      key: job.key,
    });
  }

  /** A chip lands in the safe: it gulps, the dial spins, "+$" signs rise. */
  private deposit(chip: Chip): void {
    this.gulp = 1;
    this.dial += 0.9 + Math.random() * 0.8;
    const pos = this.pos;
    if (pos) {
      for (let i = 0; i < chip.tier; i++) {
        this.signs.push({
          x: pos.x + SAFE_W * (-0.1 + Math.random() * 1.2),
          y: pos.y - SAFE_DEPTH - 26,
          age: -i * SIGN_STAGGER_MS,
          size: 13 + chip.tier * 1.6,
          drift: (Math.random() - 0.5) * 34,
          rise: 50 + Math.random() * 40,
        });
      }
    }
    if (!this.counted.has(chip.key)) {
      this.counted.add(chip.key);
      this.pageCents += chip.cents;
      this.renderPill();
      this.save();
    }
  }

  // --- drawing ---------------------------------------------------------------
  private draw(rect: Rect, mouth: Vec): void {
    const ctx = this.ctx;
    const pos = this.pos;
    if (!ctx || !pos) return;
    this.fitCanvas();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cw, this.ch);
    ctx.globalAlpha = this.alpha;

    const inlet = inletOf(pos, this.side);
    const curve = hoseCurve(mouth, inlet, this.side, this.clock, this.pumping);

    drawHose(ctx, curve);
    drawNozzle(ctx, mouth, this.side);

    // Chips: sucked from the caret to the nozzle, then a bulge in the hose.
    for (const c of this.chips) {
      if (c.t < SUCK_SHARE) {
        const u = easeIn(c.t / SUCK_SHARE);
        const from = { x: rect.left + c.dx, y: rect.top + c.dy };
        const x = lerp(from.x, mouth.x, u);
        const y = lerp(from.y, mouth.y, u);
        drawChip(ctx, x, y, lerp(6, 4, u), c.t * 18);
      } else {
        const u = easeInOut((c.t - SUCK_SHARE) / (1 - SUCK_SHARE));
        const p = bezier(curve, u);
        drawBulge(ctx, p.x, p.y);
      }
    }

    drawSafe(ctx, pos, this.side, this.gulp, this.dial);
    drawCounter(ctx, pos, this.shownCents, this.gulp);

    // "+$" signs rising above the safe.
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const s of this.signs) {
      if (s.age < 0) continue;
      const u = s.age / SIGN_MS;
      const pop = u < 0.15 ? 0.6 + (u / 0.15) * 0.4 : 1;
      const fade = u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1;
      ctx.globalAlpha = this.alpha * fade;
      ctx.font = `800 ${(s.size * pop).toFixed(1)}px system-ui, -apple-system, "Segoe UI", Arial, sans-serif`;
      const x = s.x + s.drift * u;
      const y = s.y - easeOut(u) * s.rise;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.strokeText("+$", x, y);
      ctx.fillStyle = "#16a34a";
      ctx.fillText("+$", x, y);
    }
    ctx.globalAlpha = 1;
  }

  private clear(): void {
    if (this.ctx) {
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.clearRect(0, 0, this.canvas?.width ?? 0, this.canvas?.height ?? 0);
    }
    this.pos = null;
  }

  // --- DOM -------------------------------------------------------------------
  private viewW(): number {
    return document.documentElement?.clientWidth || window.innerWidth;
  }

  private viewH(): number {
    return document.documentElement?.clientHeight || window.innerHeight;
  }

  private fitCanvas(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = this.viewW();
    const h = this.viewH();
    if (w === this.cw && h === this.ch && dpr === this.dpr) return;
    this.cw = w;
    this.ch = h;
    this.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }

  private ensureLayer(): void {
    if (this.root?.isConnected) return;
    this.root?.remove();

    const root = document.createElement("div");
    root.id = ROOT_ID;
    Object.assign(root.style, {
      position: "fixed",
      left: "0",
      top: "0",
      width: "0",
      height: "0",
      zIndex: "2147483645", // under the miners and the eye
      pointerEvents: "none",
    });
    const shadow = root.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = CSS;
    shadow.appendChild(style);

    const canvas = document.createElement("canvas");
    canvas.className = "stage";
    shadow.appendChild(canvas);

    // The running total for this page, with the "Why $? / What can I do?" panel.
    const pill = document.createElement("div");
    pill.className = "pill";
    pill.hidden = true;
    const label = document.createElement("span");
    label.textContent = "Your data in their safe:";
    const value = document.createElement("b");
    const more = document.createElement("button");
    more.type = "button";
    more.textContent = "Why $? · What can I do?";
    pill.append(label, value, more);

    const panel = document.createElement("div");
    panel.className = "panel";
    panel.hidden = true;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "close";
    close.textContent = "×";
    close.addEventListener("click", () => (panel.hidden = true));
    const h1 = document.createElement("h4");
    h1.textContent = "Why $?";
    const why = document.createElement("ul");
    for (const line of WHY_LINES) {
      const li = document.createElement("li");
      li.textContent = line;
      why.appendChild(li);
    }
    const h2 = document.createElement("h4");
    h2.textContent = "What can I do?";
    const act = document.createElement("ul");
    for (const line of ACTION_LINES) {
      const li = document.createElement("li");
      li.textContent = line;
      act.appendChild(li);
    }
    panel.append(close, h1, why, h2, act);
    more.addEventListener("click", () => (panel.hidden = !panel.hidden));

    shadow.append(panel, pill);
    (document.documentElement || document.body).appendChild(root);

    this.root = root;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.pill = pill;
    this.pillValue = value;
    this.cw = 0;
    this.renderPill();
  }

  private renderPill(): void {
    if (!this.pill || !this.pillValue) return;
    this.pill.hidden = this.pageCents <= 0;
    this.pillValue.textContent = `≈ ${formatCents(this.pageCents)}`;
  }
}

// --- geometry ----------------------------------------------------------------
interface Layout {
  side: Side;
  safe: Vec;
  mouth: Vec;
}

/**
 * Put the safe to the left of the field (the eye parks on the right), or to the
 * right, or below it when there is no room.
 */
function layoutFor(rect: Rect, vw: number, vh: number): Layout {
  const midY = rect.top + rect.height / 2;
  const sy = clamp(midY - SAFE_H / 2 + 10, 6, vh - SAFE_H - 6);
  const leftX = rect.left - GAP - SAFE_W;
  if (leftX >= 6) {
    return { side: "left", safe: { x: leftX, y: sy }, mouth: { x: rect.left - 2, y: midY } };
  }
  const rightX = rect.left + rect.width + GAP;
  if (rightX + SAFE_W <= vw - 6) {
    return { side: "right", safe: { x: rightX, y: sy }, mouth: { x: rect.left + rect.width + 2, y: midY } };
  }
  return {
    side: "below",
    safe: { x: clamp(rect.left + 12, 6, vw - SAFE_W - 6), y: rect.top + rect.height + 34 },
    mouth: { x: rect.left + 28, y: rect.top + rect.height + 2 },
  };
}

function inletOf(pos: Vec, side: Side): Vec {
  const bodyH = SAFE_H - 5;
  if (side === "left") return { x: pos.x + SAFE_W + SAFE_DEPTH + 7, y: pos.y + bodyH * 0.42 };
  if (side === "right") return { x: pos.x - 8, y: pos.y + bodyH * 0.42 };
  return { x: pos.x + SAFE_W * 0.7, y: pos.y - SAFE_DEPTH - 7 };
}

type Curve = [Vec, Vec, Vec, Vec];

/** A slack rubber hose that wobbles while something is pumped through it. */
function hoseCurve(mouth: Vec, inlet: Vec, side: Side, clock: number, pumping: number): Curve {
  const wob = Math.sin(clock * 0.018) * 4 * pumping;
  const wob2 = Math.sin(clock * 0.018 + 1.7) * 4 * pumping;
  const sag = side === "below" ? { x: 22, y: 0 } : { x: 0, y: 26 };
  return [
    mouth,
    { x: lerp(mouth.x, inlet.x, 0.33) + sag.x + wob, y: lerp(mouth.y, inlet.y, 0.33) + sag.y + wob },
    { x: lerp(mouth.x, inlet.x, 0.66) + sag.x - wob2, y: lerp(mouth.y, inlet.y, 0.66) + sag.y + wob2 },
    inlet,
  ];
}

function bezier(c: Curve, t: number): Vec {
  const m = 1 - t;
  const a = m * m * m;
  const b = 3 * m * m * t;
  const d = 3 * m * t * t;
  const e = t * t * t;
  return {
    x: a * c[0].x + b * c[1].x + d * c[2].x + e * c[3].x,
    y: a * c[0].y + b * c[1].y + d * c[2].y + e * c[3].y,
  };
}

// --- painting ----------------------------------------------------------------
const OUTLINE = "#1d232c";
const HOSE = "#3b4350";
const HOSE_LIGHT = "#6b7686";
const BRASS = "#c9a227";
const BRASS_DARK = "#8a6d12";
const SAFE_LIGHT = "#3d5a4a";
const SAFE_DARK = "#22362c";
const SAFE_DOOR = "#2e4739";
const SAFE_TOP = "#4f6f5c";
const SAFE_SIDE = "#1a2a22";
const CHIP = "#8fd6ff";
const CHIP_EDGE = "#2f7fb5";

function drawHose(ctx: CanvasRenderingContext2D, c: Curve): void {
  ctx.lineCap = "round";
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(c[0].x, c[0].y);
    ctx.bezierCurveTo(c[1].x, c[1].y, c[2].x, c[2].y, c[3].x, c[3].y);
  };
  path();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 9;
  ctx.stroke();
  path();
  ctx.strokeStyle = HOSE;
  ctx.lineWidth = 6.5;
  ctx.stroke();
  path();
  ctx.strokeStyle = HOSE_LIGHT;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([3, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** A bulge in the hose where a chip is being pumped through. */
function drawBulge(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.beginPath();
  ctx.arc(x, y, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = HOSE;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 2, y - 2.5, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(143,214,255,0.85)";
  ctx.fill();
}

/** The brass suction nozzle pressed against the field. */
function drawNozzle(ctx: CanvasRenderingContext2D, m: Vec, side: Side): void {
  ctx.save();
  ctx.translate(m.x, m.y);
  // Open end faces the field.
  const angle = side === "left" ? 0 : side === "right" ? Math.PI : -Math.PI / 2;
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(-10, -4.5);
  ctx.lineTo(-10, 4.5);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fillStyle = BRASS;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = BRASS_DARK;
  ctx.stroke();
  ctx.restore();
}

function drawSafe(ctx: CanvasRenderingContext2D, pos: Vec, side: Side, gulp: number, dial: number): void {
  const shake = Math.sin(gulp * 22) * gulp * 2;
  const s = 1 + 0.06 * Math.sin(gulp * Math.PI);
  const W = SAFE_W;
  const H = SAFE_H - 5; // body height; the feet take the rest
  const D = SAFE_DEPTH;
  ctx.save();
  ctx.translate(pos.x + W / 2 + shake, pos.y + SAFE_H);
  ctx.scale(s, s);
  ctx.translate(-W / 2, -SAFE_H);
  ctx.lineJoin = "round";

  // Shadow and feet.
  ctx.fillStyle = "rgba(0,0,0,0.2)";
  ctx.beginPath();
  ctx.ellipse(W / 2 + D / 2, SAFE_H + 1, W * 0.55, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#11181f";
  for (const fx of [3, W - 12]) ctx.fillRect(fx, H, 9, 5);

  // Top and side faces give the box its depth.
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(D, -D);
  ctx.lineTo(W + D, -D);
  ctx.lineTo(W, 0);
  ctx.closePath();
  ctx.fillStyle = SAFE_TOP;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W, 0);
  ctx.lineTo(W + D, -D);
  ctx.lineTo(W + D, H - D);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = SAFE_SIDE;
  ctx.fill();
  ctx.stroke();

  // Inlet pipe where the hose plugs in.
  ctx.fillStyle = BRASS;
  ctx.strokeStyle = BRASS_DARK;
  ctx.lineWidth = 1.3;
  if (side === "left") {
    ctx.fillRect(W + D / 2 - 1, H * 0.42 - 5, D / 2 + 8, 10);
    ctx.strokeRect(W + D / 2 - 1, H * 0.42 - 5, D / 2 + 8, 10);
  } else if (side === "right") {
    ctx.fillRect(-8, H * 0.42 - 5, 9, 10);
    ctx.strokeRect(-8, H * 0.42 - 5, 9, 10);
  } else {
    ctx.fillRect(W * 0.7 - 5, -D - 7, 10, 9);
    ctx.strokeRect(W * 0.7 - 5, -D - 7, 10, 9);
  }

  // Front: heavy steel with a gold trim line.
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, SAFE_LIGHT);
  grad.addColorStop(1, SAFE_DARK);
  roundRect(ctx, 0, 0, W, H, 3);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  roundRect(ctx, 2.5, 2.5, W - 5, H - 5, 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = BRASS;
  ctx.stroke();

  // Door, slightly raised, with a highlight on its top-left edge.
  roundRect(ctx, 7, 6, W - 13, H - 12, 3);
  ctx.fillStyle = SAFE_DOOR;
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.beginPath();
  ctx.moveTo(9, H - 8);
  ctx.lineTo(9, 8);
  ctx.lineTo(W - 8, 8);
  ctx.stroke();

  // Hinges on the left of the door.
  for (const hy of [10, H - 20]) {
    roundRect(ctx, 3, hy, 6, 10, 2);
    ctx.fillStyle = "#0f151b";
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(4.5, hy + 1.5, 1.2, 7);
  }

  // Rivets in the door corners.
  ctx.fillStyle = BRASS;
  for (const [rx, ry] of [[11, 10], [W - 10, 10], [11, H - 10], [W - 10, H - 10]] as const) {
    ctx.beginPath();
    ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Combination dial: brass ring, numbered face, turning with each deposit.
  const dx = W * 0.42;
  const dy = H * 0.46;
  ctx.beginPath();
  ctx.arc(dx, dy, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = BRASS;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = BRASS_DARK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(dx, dy, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#efe9d8";
  ctx.fill();
  ctx.strokeStyle = "#3b4350";
  for (let i = 0; i < 24; i++) {
    const a = dial + (i / 24) * Math.PI * 2;
    const inner = i % 4 === 0 ? 5.8 : 7.6;
    ctx.lineWidth = i % 4 === 0 ? 1.2 : 0.7;
    ctx.beginPath();
    ctx.moveTo(dx + Math.cos(a) * inner, dy + Math.sin(a) * inner);
    ctx.lineTo(dx + Math.cos(a) * 9.4, dy + Math.sin(a) * 9.4);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(dx, dy, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = "#2b2f36";
  ctx.fill();
  // Fixed index mark above the dial.
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.moveTo(dx - 2.2, dy - 15);
  ctx.lineTo(dx + 2.2, dy - 15);
  ctx.lineTo(dx, dy - 12);
  ctx.closePath();
  ctx.fill();

  // Spoked handle wheel.
  const hx = W * 0.79;
  const hy = H * 0.62;
  const turn = dial * 0.6;
  ctx.strokeStyle = "#cfd6de";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(a) * 7, hy + Math.sin(a) * 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(hx + Math.cos(a) * 7.5, hy + Math.sin(a) * 7.5, 1.8, 0, Math.PI * 2);
    ctx.fillStyle = "#cfd6de";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(hx, hy, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = "#9aa3ae";
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = OUTLINE;
  ctx.stroke();

  ctx.restore();
}

/** A little LED counter on top of the safe: what is inside, in cents. */
function drawCounter(ctx: CanvasRenderingContext2D, pos: Vec, cents: number, gulp: number): void {
  const w = 54;
  const h = 19;
  const x = pos.x + (SAFE_W + SAFE_DEPTH) / 2 - w / 2 + Math.sin(gulp * 22) * gulp * 2;
  const y = pos.y - SAFE_DEPTH - h - 3;
  roundRect(ctx, x, y, w, h, 4);
  ctx.fillStyle = "#0d1712";
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = BRASS;
  ctx.stroke();
  ctx.font = `700 12px ui-monospace, "Cascadia Mono", Consolas, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = gulp > 0.3 ? "#bbf7d0" : "#4ade80";
  ctx.fillText(formatCents(cents), x + w / 2, y + h / 2 + 0.5);
}

/** A chip of data being sucked out: deliberately generic, never a character. */
function drawChip(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, spin: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = CHIP;
  ctx.strokeStyle = CHIP_EDGE;
  ctx.lineWidth = 1;
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.strokeRect(-size / 2, -size / 2, size, size);
  ctx.restore();
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function easeIn(t: number): number {
  return t * t;
}
function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}
function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

const CSS = `
.stage { position: fixed; left: 0; top: 0; pointer-events: none; }
.pill {
  position: fixed; left: 16px; bottom: 16px;
  display: flex; align-items: center; gap: 8px;
  padding: 7px 8px 7px 12px; border-radius: 999px;
  background: #ffffff; color: #1d232c; border: 2px solid #16a34a;
  box-shadow: 0 4px 16px rgba(0,0,0,0.16);
  font: 13px/1.3 system-ui, -apple-system, "Segoe UI", Arial, sans-serif;
  pointer-events: auto;
}
.pill b { color: #16a34a; letter-spacing: 0.5px; }
.pill button, .panel .close {
  border: 1px solid #16a34a; border-radius: 999px; background: #f0fbf4;
  color: #14532d; font: inherit; font-size: 12px; padding: 3px 10px; cursor: pointer;
}
.pill button:hover { background: #dcf5e5; }
.panel {
  position: fixed; left: 16px; bottom: 62px; width: 330px; box-sizing: border-box;
  padding: 12px 14px; border-radius: 12px;
  background: #ffffff; color: #1d232c; border: 2px solid #16a34a;
  box-shadow: 0 6px 22px rgba(0,0,0,0.18);
  font: 12.5px/1.45 system-ui, -apple-system, "Segoe UI", Arial, sans-serif;
  pointer-events: auto;
}
.panel h4 { margin: 0 0 4px; font-size: 13px; }
.panel ul { margin: 0 0 10px; padding-left: 18px; }
.panel li + li { margin-top: 4px; }
.panel .close { position: absolute; top: 8px; right: 8px; padding: 0 7px; font-size: 15px; }
[hidden] { display: none !important; }
`;
