// Drawing the paparazzi's private jet and its crew (Canvas 2D, side view).
// -----------------------------------------------------------------------------
// The plane flies nose-left. All coordinates are CSS px; (x, y) is the point on
// the ground under the plane's centre / under a persona's feet.

import type { Shirt } from "../miners/shirts";

const OUTLINE = "#1d232c";
const SKIN = "#f1c9a5";
const HAIR = "#3a2a1f";

/** Door position relative to the plane's centre. */
export const DOOR_DX = 8;
/** The paparazzi are drawn at this scale (~48 px tall). */
const PERSONA_SCALE = 1.4;

export interface PlanePose {
  x: number;
  y: number;
  /** Rotation in rad; positive = nose up. */
  pitch: number;
  /** 0 = engines idle, 1 = full thrust (exhaust glow). */
  thrust: number;
  /** Animation clock in ms, for the exhaust shimmer. */
  clock: number;
  /** 0 = door shut, 1 = wide open. */
  door: number;
  /** Colours of the organisation that owns the jet. */
  livery: Shirt;
}

/** A small business jet: pointed nose, swept wings, T-tail, two rear turbines. */
export function drawPlane(ctx: CanvasRenderingContext2D, p: PlanePose): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Nose is on the left: a clockwise (positive) rotation lifts it.
  ctx.rotate(p.pitch);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = OUTLINE;

  // Exhaust behind the engine.
  if (p.thrust > 0.02) {
    const len = 14 + 30 * p.thrust + Math.sin(p.clock * 0.05) * 2;
    const g = ctx.createLinearGradient(60, 0, 60 + len, 0);
    g.addColorStop(0, `rgba(255,190,90,${0.75 * p.thrust})`);
    g.addColorStop(0.35, `rgba(255,140,60,${0.35 * p.thrust})`);
    g.addColorStop(1, "rgba(200,200,210,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(60, -41.5);
    ctx.lineTo(60 + len, -43 + Math.sin(p.clock * 0.04) * 1.5);
    ctx.lineTo(60 + len, -33 + Math.sin(p.clock * 0.04 + 1) * 1.5);
    ctx.lineTo(60, -34.5);
    ctx.closePath();
    ctx.fill();
  }

  // Landing gear (nose and main).
  ctx.lineWidth = 1.8;
  for (const [gx, top] of [[-46, -15], [10, -15]] as const) {
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, -6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, -3.8, 3.8, 0, Math.PI * 2);
    ctx.fillStyle = "#2b2f36";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx, -3.8, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = "#c9ced6";
    ctx.fill();
  }

  // Swept wing on the far side (darker, behind the body).
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-6, -22);
  ctx.lineTo(16, -22);
  ctx.lineTo(30, -30);
  ctx.lineTo(24, -30);
  ctx.closePath();
  ctx.fillStyle = p.livery.body;
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fill();
  ctx.stroke();

  // T-tail: swept fin with the stabiliser on top.
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(42, -34);
  ctx.lineTo(60, -64);
  ctx.lineTo(70, -64);
  ctx.lineTo(68, -31);
  ctx.closePath();
  ctx.fillStyle = p.livery.body;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(56, -66);
  ctx.lineTo(78, -66);
  ctx.lineTo(82, -62.5);
  ctx.lineTo(60, -62.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Badge on the fin.
  ctx.beginPath();
  ctx.arc(60, -47, 5, 0, Math.PI * 2);
  ctx.fillStyle = p.livery.badge;
  ctx.fill();
  ctx.fillStyle = p.livery.ink;
  ctx.font = "700 7px system-ui, -apple-system, 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(p.livery.letter, 60, -46.5);

  // Fuselage: long, slim, pointed nose, tail cone sweeping up.
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-74, -20);
  ctx.quadraticCurveTo(-66, -35, -44, -36);
  ctx.lineTo(40, -36);
  ctx.quadraticCurveTo(62, -36, 72, -33);
  ctx.lineTo(72, -30);
  ctx.quadraticCurveTo(54, -15, 34, -14);
  ctx.lineTo(-46, -14);
  ctx.quadraticCurveTo(-66, -14, -74, -20);
  ctx.closePath();
  const body = ctx.createLinearGradient(0, -36, 0, -14);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(1, "#dfe5ec");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Livery cheatline along the side.
  const stripes = p.livery.stripes ?? [p.livery.body];
  const w = 150 / stripes.length;
  stripes.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(-76 + i * w, -21, w + 0.5, 2.6);
  });
  ctx.restore();
  ctx.stroke();

  // Cockpit windscreen.
  ctx.beginPath();
  ctx.moveTo(-63, -27);
  ctx.lineTo(-55, -32.5);
  ctx.lineTo(-47, -32.5);
  ctx.lineTo(-48, -27);
  ctx.closePath();
  ctx.fillStyle = "#1f2937";
  ctx.fill();

  // Oval cabin windows (none where the door is).
  ctx.fillStyle = "#1f2937";
  for (const wx of [-36, -26, -16, -6, 22, 32]) {
    ctx.beginPath();
    ctx.ellipse(wx, -28, 2.6, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Door with air stair when open.
  const dl = DOOR_DX - 6;
  ctx.lineWidth = 1.2;
  if (p.door > 0.05) {
    ctx.fillStyle = "#2b2f36";
    roundRect(ctx, dl, -33, 12, 19, 2);
    ctx.fill();
    ctx.stroke();
    // Folding stairs down to the ground.
    ctx.strokeStyle = "#9aa3ae";
    ctx.lineWidth = 1.4;
    const foot = -14 + 14 * p.door;
    ctx.beginPath();
    ctx.moveTo(dl + 1, -14);
    ctx.lineTo(dl - 9 * p.door, foot);
    ctx.moveTo(dl + 11, -14);
    ctx.lineTo(dl + 11 - 9 * p.door, foot);
    ctx.stroke();
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      ctx.beginPath();
      ctx.moveTo(dl + 1 - 9 * p.door * t, -14 + (foot + 14) * t);
      ctx.lineTo(dl + 11 - 9 * p.door * t, -14 + (foot + 14) * t);
      ctx.stroke();
    }
    ctx.strokeStyle = OUTLINE;
  } else {
    roundRect(ctx, dl, -33, 12, 19, 2);
    ctx.stroke();
  }

  // Near-side swept wing.
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, -17);
  ctx.lineTo(14, -17);
  ctx.lineTo(30, -7);
  ctx.lineTo(22, -7);
  ctx.closePath();
  ctx.fillStyle = p.livery.body;
  ctx.fill();
  ctx.stroke();
  // Winglet.
  ctx.beginPath();
  ctx.moveTo(26, -7);
  ctx.lineTo(31, -12);
  ctx.stroke();

  // Rear-mounted turbine on a short pylon.
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(44, -36);
  ctx.lineTo(48, -33);
  ctx.stroke();
  roundRect(ctx, 34, -43, 27, 11, 5.5);
  const nac = ctx.createLinearGradient(0, -43, 0, -32);
  nac.addColorStop(0, "#f8fafc");
  nac.addColorStop(1, "#b8c1cc");
  ctx.fillStyle = nac;
  ctx.fill();
  ctx.stroke();
  // Intake (front, with a spinning fan) and exhaust cone.
  ctx.beginPath();
  ctx.ellipse(35.5, -37.5, 2.4, 5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#1f2937";
  ctx.fill();
  ctx.strokeStyle = "#9aa3ae";
  ctx.lineWidth = 0.8;
  const spin = p.clock * (0.01 + 0.04 * p.thrust);
  for (let i = 0; i < 3; i++) {
    const a = spin + (i / 3) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(35.5 + Math.cos(a) * 1.8, -37.5 + Math.sin(a) * 4.2);
    ctx.lineTo(35.5 - Math.cos(a) * 1.8, -37.5 - Math.sin(a) * 4.2);
    ctx.stroke();
  }
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(61, -41);
  ctx.lineTo(64, -37.5);
  ctx.lineTo(61, -34);
  ctx.closePath();
  ctx.fillStyle = "#6b7280";
  ctx.fill();
  ctx.stroke();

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

export interface PersonaPose {
  x: number;
  y: number;
  facing: -1 | 1;
  /** Walking phase; NaN when standing still. */
  stride: number;
  /** 0 = camera down, 1 = raised to the eye and aimed at the field. */
  camera: number;
  /** 0..1 strength of the camera flash. */
  flash: number;
  shirt: Shirt;
}

/** A little paparazzo in the organisation's colours, ~34 px tall. */
export function drawPersona(ctx: CanvasRenderingContext2D, p: PersonaPose): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(PERSONA_SCALE, PERSONA_SCALE);
  if (p.facing === -1) ctx.scale(-1, 1);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const walking = !Number.isNaN(p.stride);
  const swing = walking ? Math.sin(p.stride) * 4 : 0;
  const bob = walking ? -Math.abs(Math.sin(p.stride)) * 1.4 : 0;

  // Legs.
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 2, -11 + bob);
    ctx.lineTo(dir * 2 + dir * swing, -1);
    ctx.lineTo(dir * 2 + dir * swing + 2.5, -1);
    ctx.stroke();
  }
  ctx.translate(0, bob);

  // Suit.
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.lineTo(6, -24);
  ctx.lineTo(7, -10);
  ctx.lineTo(-7, -10);
  ctx.closePath();
  ctx.fillStyle = p.shirt.body;
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Tie in the second livery colour.
  const tie = p.shirt.stripes?.[1] ?? p.shirt.badge;
  ctx.fillStyle = tie;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.lineTo(1.6, -19);
  ctx.lineTo(0, -14);
  ctx.lineTo(-1.6, -19);
  ctx.closePath();
  ctx.fill();

  // Head, hair, sunglasses.
  ctx.beginPath();
  ctx.arc(0.5, -29.5, 5.6, 0, Math.PI * 2);
  ctx.fillStyle = SKIN;
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0.5, -30.5, 5.8, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fillStyle = HAIR;
  ctx.fill();
  ctx.fillStyle = "#111";
  ctx.fillRect(1.5, -31, 5, 2.4);

  // Arms + camera.
  const c = p.camera;
  const camX = 7 + c * 1.5;
  const camY = -18 - c * 11;
  ctx.strokeStyle = p.shirt.body;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(2, -21);
  ctx.lineTo(camX - 1, camY + 2);
  ctx.stroke();
  ctx.save();
  ctx.translate(camX, camY);
  ctx.rotate(0.45 * c); // aim down at the field
  ctx.fillStyle = "#22262d";
  ctx.fillRect(-3, -3.5, 9, 7);
  ctx.fillStyle = "#4b5563";
  ctx.fillRect(-1, -5.2, 3.5, 1.8);
  ctx.beginPath();
  ctx.arc(6.5, 0, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = "#9fb4c8";
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (p.flash > 0) {
    const g = ctx.createRadialGradient(9, 0, 0, 9, 0, 22 * p.flash + 4);
    g.addColorStop(0, `rgba(255,255,255,${p.flash})`);
    g.addColorStop(0.4, `rgba(255,250,210,${0.7 * p.flash})`);
    g.addColorStop(1, "rgba(255,250,210,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(9, 0, 22 * p.flash + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,214,90,${p.flash})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(9 + Math.cos(a) * 6, Math.sin(a) * 6);
      ctx.lineTo(9 + Math.cos(a) * (10 + 10 * p.flash), Math.sin(a) * (10 + 10 * p.flash));
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.restore();

  // Chest badge, unmirrored so the letter reads.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(PERSONA_SCALE, PERSONA_SCALE);
  ctx.translate(0, bob);
  ctx.beginPath();
  ctx.arc(p.facing === 1 ? -2 : 2, -17, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = p.shirt.badge;
  ctx.fill();
  ctx.fillStyle = p.shirt.ink;
  ctx.font = "700 5.5px system-ui, -apple-system, 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(p.shirt.letter, p.facing === 1 ? -2 : 2, -16.6);
  ctx.restore();
}
