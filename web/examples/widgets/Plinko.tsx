import { useEffect, useRef, useState, type PointerEvent } from "react";

const POINTS = [12, 8, 5, 2, 2, 5, 8, 12];
const RADIUS = 5;
const PEG_RADIUS = 4;
const LAUNCH = 34;
const STEP = 1 / 240;
const MAX_BALLS = 12;
type Ball = { x: number; y: number; vx: number; vy: number; age: number };
type Peg = { x: number; y: number; lit: number };
type Game = { width: number; height: number; scale: number; aim: number; pegs: Peg[]; balls: Ball[]; score: number; landed?: number };

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const binTop = (game: Game) => game.height - 38;

function resize(game: Game, canvas: HTMLCanvasElement) {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  // Use the whole surface at any aspect ratio, without stretching the round pegs and balls.
  const scale = Math.min(width / 320, height / 275);
  const w = width / scale;
  const h = height / scale;
  game.aim = clamp(game.aim * w / game.width, RADIUS + 3, w - RADIUS - 3);
  for (const ball of game.balls) {
    ball.x *= w / game.width;
    ball.y *= h / game.height;
  }
  Object.assign(game, { width: w, height: h, scale: scale * dpr });
  const cols = clamp(Math.round(w / 34), 8, 64);
  const rows = clamp(Math.round((binTop(game) - LAUNCH) / 28), 6, 10);
  const spacing = w / cols;
  game.pegs = Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols - (row % 2) }, (_, col) => ({
      x: (col + (row % 2 ? 1 : 0.5)) * spacing,
      y: LAUNCH + 34 + (binTop(game) - LAUNCH - 55) * row / (rows - 1),
      lit: 0,
    })),
  ).flat();
}

function advance(game: Game, ball: Ball) {
  ball.age += STEP;
  ball.vy += 570 * STEP;
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;
  if (ball.x < RADIUS || ball.x > game.width - RADIUS) {
    ball.x = clamp(ball.x, RADIUS, game.width - RADIUS);
    ball.vx *= -0.65;
  }
  const contact = RADIUS + PEG_RADIUS;
  for (const peg of game.pegs) {
    const dx = ball.x - peg.x;
    const dy = ball.y - peg.y;
    if (Math.abs(dx) >= contact || Math.abs(dy) >= contact) continue;
    const distance = Math.hypot(dx, dy);
    if (distance >= contact || distance === 0) continue;
    const nx = dx / distance;
    const ny = dy / distance;
    ball.x = peg.x + nx * contact;
    ball.y = peg.y + ny * contact;
    const inward = ball.vx * nx + ball.vy * ny;
    if (inward < 0) {
      ball.vx -= 1.65 * inward * nx;
      ball.vy -= 1.65 * inward * ny;
      // A near head-on hit needs a little sideways kick so it doesn't balance on a peg.
      if (Math.abs(ball.vx) < 12) ball.vx += ball.vx < 0 ? -22 : 22;
      peg.lit = 1;
    }
  }
  return ball.y >= binTop(game) + 12 || ball.age >= 7;
}

function draw(canvas: HTMLCanvasElement, game: Game) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height, scale, aim, pegs, balls, landed } = game;
  const colors = getComputedStyle(canvas);
  const ink = colors.getPropertyValue("--t-ink-muted").trim() || "#8490a2";
  const accent = colors.getPropertyValue("--t-accent").trim() || "#638cff";
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);

  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = accent;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(aim, LAUNCH + 8);
  ctx.lineTo(aim, LAUNCH + 27);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = accent;
  ctx.beginPath();
  ctx.arc(aim, LAUNCH, RADIUS + 2, 0, 2 * Math.PI);
  ctx.stroke();

  for (const peg of pegs) {
    ctx.fillStyle = peg.lit > 0 ? accent : ink;
    ctx.globalAlpha = 0.45 + 0.55 * peg.lit;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, PEG_RADIUS + peg.lit, 0, Math.PI * 2);
    ctx.fill();
  }
  const binWidth = width / POINTS.length;
  ctx.font = "600 13px system-ui";
  ctx.textAlign = "center";
  const top = binTop(game);
  POINTS.forEach((points, bin) => {
    ctx.fillStyle = bin === landed ? accent : ink;
    ctx.globalAlpha = bin === landed ? 0.30 : 0.12;
    ctx.fillRect(bin * binWidth + 2, top, binWidth - 4, 34);
    ctx.globalAlpha = 1;
    ctx.fillText(String(points), (bin + 0.5) * binWidth, top + 22);
  });
  ctx.fillStyle = accent;
  for (const ball of balls) {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Leaf's Lanternfall-style pointer aim, with local gravity, peg collisions and bin scoring. */
export function Plinko() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game>({ width: 320, height: 275, scale: 1, aim: 160, pegs: [], balls: [], score: 0 });
  const frame = useRef<number | null>(null);
  const [result, setResult] = useState({ score: 0, points: 0 });

  useEffect(() => {
    const board = canvas.current;
    if (!board) return;
    const fit = () => { resize(game.current, board); draw(board, game.current); };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(board);
    return () => {
      observer.disconnect();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, []);

  function aimAt(clientX: number) {
    const board = canvas.current;
    if (!board) return;
    const { left, width } = board.getBoundingClientRect();
    if (!width) return;
    moveAim(((clientX - left) / width) * game.current.width);
  }

  function moveAim(x: number) {
    const current = game.current;
    current.aim = clamp(x, RADIUS + 3, current.width - RADIUS - 3);
    if (canvas.current && frame.current === null) draw(canvas.current, current);
  }

  function drop() {
    const board = canvas.current;
    const current = game.current;
    if (!board || current.balls.length >= MAX_BALLS) return;
    const ball = { x: current.aim, y: LAUNCH, vx: (Math.random() - 0.5) * 28, vy: 20, age: 0 };
    const land = (b: Ball) => {
      const bin = clamp(Math.floor(b.x / current.width * POINTS.length), 0, POINTS.length - 1);
      current.landed = bin;
      current.score += POINTS[bin];
      setResult({ score: current.score, points: POINTS[bin] });
    };
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      while (!advance(current, ball)) { /* resolve the drop immediately */ }
      land(ball);
      for (const peg of current.pegs) peg.lit = 0;
      draw(board, current);
      return;
    }
    current.balls.push(ball);
    draw(board, current);
    if (frame.current !== null) return;
    let previous = performance.now();
    let remainder = 0;
    const tick = (now: number) => {
      const dt = clamp((now - previous) / 1000, 0, 0.045);
      previous = now;
      remainder += dt;
      for (const peg of current.pegs) peg.lit = Math.max(0, peg.lit - 3 * dt);
      while (remainder >= STEP) {
        current.balls = current.balls.filter((b) => {
          if (!advance(current, b)) return true;
          land(b);
          return false;
        });
        remainder -= STEP;
      }
      draw(board, current);
      frame.current = current.balls.length || current.pegs.some((peg) => peg.lit > 0) ? requestAnimationFrame(tick) : null;
    };
    frame.current = requestAnimationFrame(tick);
  }

  function followPointer(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== "touch") aimAt(event.clientX);
  }

  return (
    <div data-swipe="off" className="relative h-full min-h-0 w-full">
      <button type="button" aria-label="Plinko: aim with left and right arrows, drop with Enter or Space"
        className="absolute inset-0 block size-full cursor-crosshair touch-manipulation overflow-hidden rounded-xl bg-canvas focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        onPointerMove={followPointer}
        onClick={(event) => { if (event.detail > 0) aimAt(event.clientX); drop(); }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          event.stopPropagation();
          moveAim(game.current.aim + (event.key === "ArrowLeft" ? -18 : 18));
        }}>
        <canvas ref={canvas} className="block size-full" aria-hidden="true" />
      </button>
      <span role="status" className="type-sub pointer-events-none absolute top-2 right-3 tabular-nums">
        {result.points > 0 && `+${result.points} · `}Score {result.score}
      </span>
    </div>
  );
}
