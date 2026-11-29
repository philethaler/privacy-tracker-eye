// Paparazzi plane — the trackers fly in and take a photo of what you entered.
// -----------------------------------------------------------------------------
// When the participant LEAVES a field they filled in on a tracked page, a
// little plane flies in and lands on top of that field. Out climbs one
// paparazzo per tracking company actually detected on the page (in its
// colours), they walk along the field, raise their cameras and — flash — take
// a photo of it. Then they hop back on and the plane takes off and flies away.
//
// The snapshot stays behind as a small Polaroid next to the field: the
// picture, the field's title ("E-mail address") and the firms ("Google, Amazon"). Clicking it explains what those companies could
// do with that kind of data and what the participant can do about it. It fades
// after a few seconds unless it is hovered or opened.
//
// Calm by design: once per field per page, only after leaving the field, one
// flight at a time; the shutter sound is off unless switched on in the panel.
//
// PRIVACY INVARIANT: this module only sees the field's kind, its visible label,
// its geometry and a character count — never what was typed. The "photo" on
// the Polaroid is a generic drawing of a field, not a capture of the page.

import type { InspectionGeometry, InspectionTarget } from "../eye/eye";
import type { DisclosureKind } from "../../shared/types";
import { shirtFor, type Shirt } from "../miners/shirts";
import { DOOR_DX, drawPersona, drawPlane } from "./drawing";
import { GENERAL_TIP, pickLine, tipFor } from "./lines";

const ROOT_ID = "tracker-eye-paparazzi";
const SAMPLE_MS = 150;
const MAX_CREW = 4;
const MAX_QUEUE = 2;

const FLY_IN_MS = 1700;
const EXIT_GAP_MS = 330;
const WALK_SPEED = 130; // px / s
const FLASH_MS = 320;
const TAKEOFF_MS = 1800;
const POLAROID_MS = 7000;

type Rect = InspectionGeometry["rect"];

interface Watched {
  target: InspectionTarget;
  /** Last known rect, in PAGE coordinates (so the plane scrolls with it). */
  rect: Rect | null;
  chars: number;
}

interface CrewMember {
  shirt: Shirt;
  slotX: number;
  outAt: number;
  arriveAt: number;
  backAt: number;
  homeAt: number;
}

interface Flight {
  kind: DisclosureKind;
  label: string;
  orgs: string[];
  rect: Rect;
  livery: Shirt;
  groundY: number;
  stopX: number;
  startX: number;
  exitX: number;
  crew: CrewMember[];
  photoAt: number;
  flashAt: number;
  takeoffAt: number;
  endAt: number;
  t: number;
  flashed: boolean;
  dropped: boolean;
}

export class PaparazziPlane {
  private root: HTMLElement | null = null;
  private shadow: ShadowRoot | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private cw = 0;
  private ch = 0;
  private dpr = 1;

  private current: Watched | null = null;
  private sampler = 0;
  private organizations: string[] = [];
  private flight: Flight | null = null;
  private queue: Flight[] = [];
  private raf = 0;
  private lastT = 0;
  private sound = false;
  private audio: AudioContext | null = null;
  private polaroidTimer = 0;
  /** Fields already photographed on this page ("kind|label"). */
  private readonly shot = new Set<string>();

  /** The tracker organisations on this page, heaviest first. */
  setOrganizations(organizations: readonly string[]): void {
    this.organizations = [...organizations];
  }

  setSound(on: boolean): void {
    this.sound = on;
  }

  /** Called with each field the participant enters, and null when they leave. */
  inspect(target: InspectionTarget | null): void {
    if (this.current && this.current.target !== target) this.finish(this.current);
    this.current = target ? { target, rect: null, chars: 0 } : null;
    window.clearInterval(this.sampler);
    this.sampler = 0;
    if (this.current) {
      this.sample();
      this.sampler = window.setInterval(() => this.sample(), SAMPLE_MS);
    }
  }

  /** Remove everything immediately (feature switched off). */
  destroy(): void {
    window.clearInterval(this.sampler);
    window.clearTimeout(this.polaroidTimer);
    this.sampler = 0;
    this.current = null;
    this.flight = null;
    this.queue = [];
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.root?.remove();
    this.root = null;
    this.shadow = null;
    this.canvas = null;
    this.ctx = null;
  }

  // --- triggering ------------------------------------------------------------
  private sample(): void {
    const c = this.current;
    if (!c) return;
    const g = c.target.read();
    if (!g) return;
    c.rect = {
      left: g.rect.left + window.scrollX,
      top: g.rect.top + window.scrollY,
      width: g.rect.width,
      height: g.rect.height,
    };
    c.chars = g.chars;
  }

  private finish(w: Watched): void {
    const kind = w.target.kind;
    if (!kind || !w.rect || w.chars <= 0) return;
    if (this.organizations.length === 0) return; // nobody is tracking: no flight
    const key = `${kind}|${w.target.label ?? ""}`;
    if (this.shot.has(key)) return;
    this.shot.add(key);
    const flight = this.plan(kind, w.target.label ?? kind, w.rect);
    if (this.flight) {
      if (this.queue.length < MAX_QUEUE) this.queue.push(flight);
    } else {
      this.flight = flight;
    }
    this.ensureRunning();
  }

  /** Work out the whole choreography up front. */
  private plan(kind: DisclosureKind, label: string, rect: Rect): Flight {
    const orgs = this.organizations.slice(0, MAX_CREW);
    const vw = document.documentElement?.clientWidth || window.innerWidth;
    const groundY = rect.top;
    const stopX = clamp(rect.left + rect.width * 0.7, rect.left + 70, rect.left + rect.width - 30);
    const doorX = stopX + DOOR_DX;

    const n = orgs.length;
    // They spread out over the left part of the field, away from the plane.
    const near = doorX - 60;
    const far = Math.max(rect.left + 30, near - 60 - 70 * n);
    const room = Math.max(40, near - far);
    const spacing = Math.min(70, room / Math.max(1, n));
    const offset = Math.max(0, room - spacing * n) * 0.5;
    const crew: CrewMember[] = [];
    for (let i = 0; i < n; i++) {
      // The first one out walks furthest, so nobody has to squeeze past.
      const slotX = near - offset - (n - 1 - i) * spacing;
      const outAt = FLY_IN_MS + 350 + i * EXIT_GAP_MS;
      const walk = (Math.abs(doorX - slotX) / WALK_SPEED) * 1000;
      crew.push({ shirt: shirtFor(orgs[i] as string), slotX, outAt, arriveAt: outAt + walk, backAt: 0, homeAt: 0 });
    }
    const photoAt = Math.max(...crew.map((c) => c.arriveAt)) + 250;
    const flashAt = photoAt + 450;
    crew.forEach((c, i) => {
      // The one nearest the door boards first.
      c.backAt = flashAt + 750 + (n - 1 - i) * 160;
      c.homeAt = c.backAt + (Math.abs(doorX - c.slotX) / WALK_SPEED) * 1000;
    });
    const takeoffAt = Math.max(...crew.map((c) => c.homeAt)) + 350;

    return {
      kind,
      label,
      orgs,
      rect,
      livery: shirtFor(orgs[0] as string),
      groundY,
      stopX,
      startX: window.scrollX + vw + 170,
      exitX: window.scrollX - 220,
      crew,
      photoAt,
      flashAt,
      takeoffAt,
      endAt: takeoffAt + TAKEOFF_MS,
      t: 0,
      flashed: false,
      dropped: false,
    };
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
    };
    this.raf = requestAnimationFrame(tick);
  }

  private update(dt: number): boolean {
    const f = this.flight;
    this.fitCanvas();
    const ctx = this.ctx;
    if (!ctx) return false;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.cw, this.ch);
    if (!f) return false;

    f.t += dt;
    if (!f.flashed && f.t >= f.flashAt) {
      f.flashed = true;
      if (this.sound) this.shutter();
    }
    // They leave a copy of the photo behind as they take off.
    if (!f.dropped && f.t >= f.takeoffAt) {
      f.dropped = true;
      this.dropPolaroid(f);
    }
    this.drawFlight(ctx, f);

    if (f.t >= f.endAt) {
      this.flight = this.queue.shift() ?? null;
      if (this.flight) {
        // Re-anchor a queued flight's entry/exit to the current scroll.
        const vw = document.documentElement?.clientWidth || window.innerWidth;
        this.flight.startX = window.scrollX + vw + 170;
        this.flight.exitX = window.scrollX - 220;
      }
      return this.flight !== null;
    }
    return true;
  }

  private drawFlight(ctx: CanvasRenderingContext2D, f: Flight): void {
    ctx.save();
    ctx.translate(-window.scrollX, -window.scrollY);
    const t = f.t;

    // Flash over the field itself: "your data, photographed".
    const sinceFlash = t - f.flashAt;
    if (sinceFlash >= 0 && sinceFlash < FLASH_MS * 1.6) {
      const a = 0.8 * (1 - sinceFlash / (FLASH_MS * 1.6));
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      roundRect(ctx, f.rect.left - 4, f.rect.top - 4, f.rect.width + 8, f.rect.height + 8, 8);
      ctx.fill();
    }

    // Plane.
    let x = f.stopX;
    let alt = 0;
    let pitch = 0;
    let thrust = 0.06; // idling on the field
    if (t < FLY_IN_MS) {
      thrust = 0.45;
      const u = t / FLY_IN_MS;
      x = lerp(f.startX, f.stopX, easeOut(u));
      alt = 170 * Math.pow(1 - smoothstep(0, 0.85, u), 1.3);
      pitch = -0.12 * (1 - smoothstep(0.55, 0.85, u)) + 0.06 * bump(u, 0.78, 0.95);
    } else if (t >= f.takeoffAt) {
      const u = Math.min(1, (t - f.takeoffAt) / TAKEOFF_MS);
      x = f.stopX - (f.stopX - f.exitX) * u * u;
      thrust = 0.4 + 0.6 * smoothstep(0, 0.2, u);
      alt = 240 * Math.pow(smoothstep(0.3, 1, u), 1.4);
      pitch = 0.2 * smoothstep(0.22, 0.45, u);
    }
    const doorOpen = clamp01((t - FLY_IN_MS - 100) / 250) * clamp01((f.takeoffAt - 120 - t) / 250);

    // Shadow on the field while low.
    if (alt < 120) {
      ctx.fillStyle = `rgba(0,0,0,${0.16 * (1 - alt / 120)})`;
      ctx.beginPath();
      ctx.ellipse(x, f.groundY + 1, 52 * (1 - alt / 300), 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crew behind the plane while boarding/leaving the door, in front otherwise.
    const doorX = f.stopX + DOOR_DX;
    const poses = f.crew
      .map((c, i) => this.crewPose(f, c, i, t, doorX))
      .filter((p): p is NonNullable<typeof p> => p !== null);

    drawPlane(ctx, { x, y: f.groundY - alt, pitch, thrust, clock: t, door: doorOpen, livery: f.livery });
    for (const p of poses) drawPersona(ctx, p);
    ctx.restore();
  }

  private crewPose(f: Flight, c: CrewMember, i: number, t: number, doorX: number) {
    if (t < c.outAt || t >= c.homeAt) return null;
    let x: number;
    let facing: -1 | 1 = -1;
    let stride = Number.NaN;
    if (t < c.arriveAt) {
      x = lerp(doorX, c.slotX, (t - c.outAt) / (c.arriveAt - c.outAt));
      stride = (t - c.outAt) * 0.022 + i;
    } else if (t < c.backAt) {
      x = c.slotX;
      // Alternate which way they look, so it reads as a crowd of photographers.
      facing = i % 2 === 0 ? -1 : 1;
    } else {
      x = lerp(c.slotX, doorX, (t - c.backAt) / (c.homeAt - c.backAt));
      facing = 1;
      stride = (t - c.backAt) * 0.026 + i;
    }
    const camera =
      t < f.photoAt ? 0 : t < c.backAt ? clamp01((t - f.photoAt) / 300) * clamp01((c.backAt - t) / 200) : 0;
    // Each camera fires a beat after the previous one.
    const myFlash = f.flashAt + i * 90;
    const flash = t >= myFlash && t < myFlash + FLASH_MS ? 1 - (t - myFlash) / FLASH_MS : 0;
    return { x, y: f.groundY, facing, stride, camera, flash, shirt: c.shirt };
  }

  // --- the Polaroid -----------------------------------------------------------
  private dropPolaroid(f: Flight): void {
    const shadow = this.shadow;
    if (!shadow) return;
    window.clearTimeout(this.polaroidTimer);
    shadow.querySelectorAll(".snap").forEach((el) => el.remove());

    const wrap = document.createElement("div");
    wrap.className = "snap";
    // Pinned onto the right end of the field it shows, like a photo on a board.
    wrap.style.left = `${f.rect.left + f.rect.width - 104}px`;
    wrap.style.top = `${f.rect.top - 52}px`;

    const card = document.createElement("button");
    card.type = "button";
    card.className = "polaroid";
    card.title = "Who took this photo, and what can I do?";
    const pic = document.createElement("div");
    pic.className = "pic";
    pic.appendChild(cameraIcon());
    const cap = document.createElement("div");
    cap.className = "cap";
    const what = document.createElement("b");
    what.textContent = f.label;
    const who = document.createElement("span");
    who.className = "firms";
    f.orgs.forEach((org, i) => {
      const firm = document.createElement("span");
      firm.textContent = org;
      firm.style.color = shirtFor(org).body;
      who.append(...(i > 0 ? [", ", firm] : [firm]));
    });
    cap.append(what, who);
    card.append(pic, cap);

    const panel = document.createElement("div");
    panel.className = "panel";
    panel.hidden = true;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "close";
    close.textContent = "×";
    const h1 = document.createElement("h4");
    h1.textContent = `Snapped: ${f.label}`;
    const p1 = document.createElement("p");
    p1.textContent = `By ${f.orgs.join(", ")}: their trackers were detected on this page.`;
    const quote = document.createElement("p");
    quote.className = "quote";
    quote.textContent = `${f.orgs[0]}: “${pickLine(f.kind)}”`;
    const note = document.createElement("p");
    note.className = "note";
    note.textContent = "(The quote is illustrative: it describes common ad-tech practice, not something seen on this page.)";
    const h2 = document.createElement("h4");
    h2.textContent = "What can I do?";
    const tips = document.createElement("ul");
    for (const line of [tipFor(f.kind), GENERAL_TIP]) {
      if (!line) continue;
      const li = document.createElement("li");
      li.textContent = line;
      tips.appendChild(li);
    }
    panel.append(close, h1, p1, quote, note, h2, tips);

    wrap.append(card, panel);
    shadow.appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add("in"));

    const remove = () => {
      wrap.classList.remove("in");
      window.setTimeout(() => wrap.remove(), 450);
    };
    const schedule = (ms: number) => {
      window.clearTimeout(this.polaroidTimer);
      this.polaroidTimer = window.setTimeout(remove, ms);
    };
    card.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      if (panel.hidden) schedule(POLAROID_MS / 2);
      else window.clearTimeout(this.polaroidTimer);
    });
    close.addEventListener("click", remove);
    wrap.addEventListener("mouseenter", () => window.clearTimeout(this.polaroidTimer));
    wrap.addEventListener("mouseleave", () => {
      if (panel.hidden) schedule(POLAROID_MS / 2);
    });
    schedule(POLAROID_MS);
  }

  /** A camera shutter: two short clicks of filtered noise. */
  private shutter(): void {
    try {
      this.audio ??= new AudioContext();
      const ctx = this.audio;
      void ctx.resume();
      for (const at of [0, 0.09]) {
        const len = Math.floor(ctx.sampleRate * 0.05);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 2500;
        const gain = ctx.createGain();
        gain.gain.value = 0.25;
        src.connect(hp).connect(gain).connect(ctx.destination);
        src.start(ctx.currentTime + at);
      }
    } catch {
      /* no audio — the flash still shows */
    }
  }

  // --- DOM -------------------------------------------------------------------
  private fitCanvas(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = document.documentElement?.clientWidth || window.innerWidth;
    const h = document.documentElement?.clientHeight || window.innerHeight;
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
    // Absolute at the page origin: the Polaroid scrolls with its field. The
    // canvas inside is fixed to the viewport and subtracts the scroll itself.
    const root = document.createElement("div");
    root.id = ROOT_ID;
    Object.assign(root.style, {
      position: "absolute",
      left: "0",
      top: "0",
      width: "0",
      height: "0",
      zIndex: "2147483645",
      pointerEvents: "none",
    });
    const shadow = root.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = CSS;
    const canvas = document.createElement("canvas");
    canvas.className = "stage";
    shadow.append(style, canvas);
    (document.documentElement || document.body).appendChild(root);
    this.root = root;
    this.shadow = shadow;
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cw = 0;
  }
}

// --- helpers -----------------------------------------------------------------
/** A camera icon for the Polaroid, built as SVG nodes (no innerHTML). */
function cameraIcon(): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const parts: Array<[string, Record<string, string>]> = [
    ["path", { d: "M8.5 5.5 9.8 3.5h4.4l1.3 2H20a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7.5a2 2 0 0 1 2-2z", fill: "#f8fafc", stroke: "#1d232c", "stroke-width": "1.2", "stroke-linejoin": "round" }],
    ["circle", { cx: "12", cy: "12.6", r: "4.6", fill: "#1f2937" }],
    ["circle", { cx: "12", cy: "12.6", r: "2.6", fill: "#60a5fa" }],
    ["circle", { cx: "11", cy: "11.6", r: "0.9", fill: "#ffffff" }],
    ["rect", { x: "17", y: "7.6", width: "2.6", height: "1.6", rx: "0.5", fill: "#facc15" }],
  ];
  for (const [tag, attrs] of parts) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.appendChild(el);
  }
  return svg;
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}
function clamp01(x: number): number {
  return clamp(x, 0, 1);
}
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}
function easeOut(t: number): number {
  return 1 - Math.pow(1 - t, 2.2);
}
function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
/** 0 → 1 → 0 between a and b. */
function bump(x: number, a: number, b: number): number {
  return x < a || x > b ? 0 : Math.sin(((x - a) / (b - a)) * Math.PI);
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

const CSS = `
.stage { position: fixed; left: 0; top: 0; pointer-events: none; }
.snap {
  position: absolute; pointer-events: auto;
  opacity: 0; transform: translateY(-26px) rotate(-14deg);
  transition: opacity 0.4s ease, transform 0.55s cubic-bezier(.2,1.4,.4,1);
  font: 12px/1.4 system-ui, -apple-system, "Segoe UI", Arial, sans-serif;
  color: #1d232c;
}
.snap.in { opacity: 1; transform: rotate(-6deg); }
.polaroid {
  display: block; width: 100px; padding: 6px 6px 5px; cursor: pointer;
  background: #fffdf8; border: 1px solid #d8d4c8; border-radius: 3px;
  box-shadow: 0 6px 16px rgba(0,0,0,0.22); text-align: left; font: inherit; color: inherit;
}
.polaroid:hover { box-shadow: 0 8px 22px rgba(0,0,0,0.3); }
.pic {
  height: 52px; border-radius: 2px; overflow: hidden;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(160deg, #5b6b7d, #2f3a48);
}
.pic svg { width: 40px; height: 40px; }
.cap { margin-top: 5px; display: flex; flex-direction: column; }
.cap b { font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cap .firms { font-size: 10.5px; font-weight: 600; color: #4b5563; }
.panel {
  position: absolute; top: 96px; right: 0; width: 290px; box-sizing: border-box;
  padding: 12px 14px; border-radius: 12px; background: #fff;
  border: 2px solid #1d232c; box-shadow: 0 6px 22px rgba(0,0,0,0.2); transform: rotate(6deg);
}
.panel h4 { margin: 0 0 4px; font-size: 13px; }
.panel p { margin: 0 0 6px; }
.panel .quote { font-style: italic; }
.panel .note { font-size: 10.5px; color: #6b7385; }
.panel ul { margin: 0; padding-left: 18px; }
.panel li + li { margin-top: 4px; }
.panel .close {
  position: absolute; top: 6px; right: 8px; border: none; background: none;
  font-size: 17px; cursor: pointer; color: #6b7385;
}
[hidden] { display: none !important; }
`;
