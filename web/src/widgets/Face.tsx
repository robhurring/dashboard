import { useEffect, useMemo, useState } from "react";
import { colorOf } from "./Charts";
import { Inline } from "./Inline";
import "./face.css";

export type Mood = "idle" | "happy" | "wink" | "thinking" | "alert" | "sleepy";
/** One beat of a script: a face, a line to say, and how long to hold it. */
type Step = { mood?: Mood; say?: string; hold?: number; tone?: string; attention?: boolean };
type Props = {
  mood?: Mood;
  /** A line under the face. */
  say?: string;
  /** Whose face it is, smaller and muted under the line. */
  label?: string;
  tone?: string;
  /** Bob and glow until someone looks. */
  attention?: boolean;
  /** Steps played in order, each for `hold` seconds (default 2.5). */
  script?: Step[];
  /** Start the script again at the end; without it the last step stays. */
  loop?: boolean;
};

const MOODS: Record<Mood, { eyes: "open" | "happy" | "wink" | "look" | "wide" | "closed"; mouth: "line" | "smile" | "grin" | "open" | "small" | "wave"; tone?: string; blink?: boolean }> = {
  idle: { eyes: "open", mouth: "line", blink: true },
  happy: { eyes: "happy", mouth: "grin" },
  wink: { eyes: "wink", mouth: "smile" },
  thinking: { eyes: "look", mouth: "wave", blink: true },
  alert: { eyes: "wide", mouth: "open", tone: "warn" },
  sleepy: { eyes: "closed", mouth: "small" },
};

const EYE = { left: 46, right: 74, y: 56 };
const MOUTH = {
  line: "M 50 78 h 20", smile: "M 47 74 q 13 13 26 0", grin: "M 45 73 q 15 17 30 0",
  small: "M 55 78 h 10", wave: "M 47 78 q 6 -7 13 0 q 7 7 13 0", open: "",
};

/** Eyes drawn for a mood; `blink` lets the open ones close now and then. */
function Eyes({ shape, blink }: { shape: ReturnType<() => (typeof MOODS)[Mood]["eyes"]>; blink?: boolean }) {
  const arc = (cx: number, up: boolean) => <path d={`M ${cx - 9} ${EYE.y + (up ? 4 : -2)} q 9 ${up ? -13 : 13} 18 0`} fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />;
  const open = (cx: number, r = 7) => <circle cx={cx} cy={EYE.y} r={r} fill="currentColor" />;
  const inner = () => {
    switch (shape) {
      case "happy": return <>{arc(EYE.left, true)}{arc(EYE.right, true)}</>;
      case "closed": return <>{arc(EYE.left, false)}{arc(EYE.right, false)}</>;
      case "wink": return <>{open(EYE.left)}{arc(EYE.right, true)}</>;
      case "wide": return <>{open(EYE.left, 9.5)}{open(EYE.right, 9.5)}</>;
      case "look": return <g transform="translate(0 -4)">{open(EYE.left, 6)}{open(EYE.right, 6)}</g>;
      default: return <>{open(EYE.left)}{open(EYE.right)}</>;
    }
  };
  return <g className={blink ? "face-blink" : undefined}>{inner()}</g>;
}

/**
 * A little agent face: idle, happy, winking, thinking, alert or asleep, with a line to say. Give it a
 * `script` and it plays the steps in order, so one push can wink, then deliver the news. `attention`
 * bobs and glows until someone looks.
 */
export function Face({ mood = "idle", say, label, tone, attention = false, script, loop = false }: Props) {
  const steps = useMemo(() => (Array.isArray(script) ? script.filter((step) => step && typeof step === "object") : []), [script]);
  const [at, setAt] = useState(0);
  const plan = steps.map((step) => step.hold).join("|");
  useEffect(() => setAt(0), [plan, steps.length]);
  useEffect(() => {
    if (steps.length < 2 && !loop) return;
    const hold = Math.max(0.2, steps[Math.min(at, steps.length - 1)]?.hold ?? 2.5) * 1000;
    const timer = setTimeout(() => setAt((n) => (n + 1 < steps.length ? n + 1 : loop ? 0 : n)), hold);
    return () => clearTimeout(timer);
  }, [steps, at, loop]);

  const step = steps.length ? steps[Math.min(at, steps.length - 1)] : {};
  const face = MOODS[step.mood ?? mood] ?? MOODS.idle;
  const line = step.say ?? say;
  const color = colorOf(step.tone ?? tone ?? face.tone ?? "accent");
  const calling = step.attention ?? attention;
  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-[0.4em] text-center">
      <svg role="img" aria-label={`${label ? `${label}: ` : ""}${step.mood ?? mood}${line ? `, ${line}` : ""}`}
        viewBox="0 0 120 120" preserveAspectRatio="xMidYMid meet" className={`min-h-0 w-full flex-1 ${calling ? "face-attention" : ""}`}>
        <g style={{ color }}>
          {/* Antenna, lit while it wants attention. */}
          <line x1="60" y1="24" x2="60" y2="12" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
          <circle cx="60" cy="8" r="5" fill="currentColor" className={calling ? "face-glow" : undefined} />
          <rect x="16" y="24" width="88" height="74" rx="24" fill="color-mix(in srgb, currentColor 9%, var(--color-panel))" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.5" />
          <Eyes shape={face.eyes} blink={face.blink} />
          {face.mouth === "open"
            ? <ellipse cx="60" cy="79" rx="8" ry="10" fill="currentColor" />
            : <path d={MOUTH[face.mouth]} fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />}
        </g>
      </svg>
      {line && <p className="type-row"><Inline text={line} /></p>}
      {label && <p className="type-sub text-ink-muted">{label}</p>}
    </div>
  );
}
