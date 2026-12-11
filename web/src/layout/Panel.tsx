import type { ReactNode } from "react";
import { flexFor, type Size } from "./Containers";

/** Card chrome for a widget or layout that doesn't already come in a Slot. */
export function Panel({ children, size, area, padded = true }: { children?: ReactNode; size?: Size; area?: string; padded?: boolean }) {
  return (
    <div className={`flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl bg-panel ${padded ? "p-4" : ""}`}
      style={{ ...flexFor(size), gridArea: area }}>
      {children}
    </div>
  );
}
