import { useEffect, useRef, useState } from "react";
import { Bell, Timer as TimerIcon } from "lucide-react";
import { timerText } from "./Countdown";
import "./timer.css";

const DEFAULT_FLASH = [60, 10, 0];
type Props = { label?: string; duration?: number; flash_at?: number[]; sound?: boolean; autostart?: boolean };

/** Local countdown: the layout supplies the duration; the viewer can start, pause and resume. */
export function Timer({ label = "Timer", duration = 300, flash_at = DEFAULT_FLASH, sound = true, autostart = false }: Props) {
  const durationMs = (Number.isFinite(duration) ? Math.max(0, Math.min(59_999, Math.floor(duration))) : 300) * 1000;
  const auto = autostart === true && durationMs > 0;
  return <TimerRun key={`${durationMs}:${auto}`} {...{ label, durationMs, flash_at, sound, auto }} />;
}

function TimerRun({ label, durationMs, flash_at, sound, auto }: { label: string; durationMs: number; flash_at: number[]; sound: boolean; auto: boolean }) {
  const [deadline, setDeadline] = useState<number | null>(() => auto ? Date.now() + durationMs : null);
  const [left, setLeft] = useState<number | null>(auto ? durationMs : null);
  const [flash, setFlash] = useState(0);
  const previous = useRef(auto ? durationMs : 0);
  const audio = useRef<AudioContext | null>(null);
  const output = useRef<GainNode | null>(null);
  const finished = left === 0 && deadline === null;
  const running = deadline !== null;
  const paused = left !== null && !finished && !running;

  function silence() {
    output.current?.disconnect();
    output.current = null;
  }

  useEffect(() => () => {
    silence();
    void audio.current?.close().catch(() => {});
    audio.current = null;
  }, []);

  useEffect(() => {
    if (deadline === null) return;
    const due = deadline;
    let timeout: ReturnType<typeof setTimeout>;
    let done = false;
    function tick() {
      clearTimeout(timeout);
      if (done) return;
      const remaining = Math.max(0, due - Date.now());
      if (Array.isArray(flash_at) && flash_at.some((point) =>
        Number.isFinite(point) && point >= 0 && previous.current > point * 1000 && remaining <= point * 1000,
      )) setFlash((n) => n + 1);
      previous.current = remaining;
      setLeft(remaining);
      if (remaining > 0) {
        // Align to the next displayed second and the actual deadline, even after a background tab wakes.
        timeout = setTimeout(tick, remaining % 1000 || 1000);
        return;
      }
      done = true;
      setDeadline(null);
      const ctx = audio.current;
      if (sound && ctx?.state === "running") {
        silence();
        const gain = ctx.createGain();
        gain.connect(ctx.destination);
        output.current = gain;
        [660, 880, 1047].forEach((frequency, i) => {
          const tone = ctx.createOscillator();
          const envelope = ctx.createGain();
          const start = ctx.currentTime + i * 0.16;
          tone.frequency.value = frequency;
          envelope.gain.setValueAtTime(0.001, start);
          envelope.gain.exponentialRampToValueAtTime(0.12, start + 0.025);
          envelope.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
          tone.connect(envelope).connect(gain);
          tone.start(start);
          tone.stop(start + 0.32);
        });
      }
    }
    const remaining = Math.max(0, due - Date.now());
    timeout = setTimeout(tick, remaining === 0 ? 0 : remaining % 1000 || 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline, flash_at, sound]);

  function toggle() {
    if (sound && typeof AudioContext !== "undefined") {
      try {
        audio.current ??= new AudioContext();
        void audio.current.resume().catch(() => {});
      } catch { /* the visual alarm still works without audio */ }
    }
    if (deadline !== null) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) return; // let the scheduled tick finish the alarm
      setLeft(remaining);
      setDeadline(null);
      return;
    }
    const remaining = paused ? left : durationMs;
    if (!(remaining > 0)) return;
    silence();
    if (!paused) {
      previous.current = remaining;
      setFlash(0);
    }
    setLeft(remaining);
    setDeadline(Date.now() + remaining);
  }

  return (
    <div className="relative isolate flex h-full min-w-0 flex-col justify-center gap-3 overflow-hidden rounded-lg p-3">
      {flash > 0 && <div key={flash} aria-hidden="true" className="timer-flash pointer-events-none absolute inset-0 -z-10 rounded-lg bg-warn" />}
      <div className="type-label flex items-center gap-2">
        {finished ? <Bell className="size-4 text-warn" aria-hidden /> : <TimerIcon className="size-4 text-accent" aria-hidden />}
        {label}
      </div>
      <div role="timer" aria-label={`${label} remaining`} className={`type-hero tabular-nums ${finished ? "text-warn" : ""}`}>
        {timerText(left ?? durationMs)}
      </div>
      <span role="status" className={finished ? "type-label text-warn" : "sr-only"}>{finished ? "Time’s up" : ""}</span>
      <button type="button" disabled={durationMs === 0} onClick={toggle} className="self-start rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-canvas disabled:opacity-50">
        {running ? "Pause" : paused ? "Resume" : finished ? "Restart" : "Start"}
      </button>
    </div>
  );
}
