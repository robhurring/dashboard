import type { ReactNode } from "react";
import { gaugeColor } from "./Charts";
import { Icon } from "./icons";
import { Inline } from "./Inline";
import { Badge } from "./Text";

type Tone = "good" | "bad" | "warn" | "muted" | "accent";
type Cell = string | number | boolean | null | { text?: string | number; tone?: Tone; value?: number; badge?: boolean; icon?: string };
type Column = string | {
  /** The field read from an object row; for array rows the column's position is used. A plain string column is both. */
  key?: string;
  label?: string;
  align?: "left" | "center" | "right";
  /** A CSS width for the column, e.g. "8em" or "25%"; the rest share what's left. */
  width?: string;
  /** Draw each number as a bar behind its value, scaled to `max` (default: the largest in the column). */
  bar?: boolean;
  max?: number;
  /** Appended to every value in the column, small and muted. */
  unit?: string;
  tone?: Tone;
};
type Props = {
  columns?: Column[];
  /** One object per row (keyed by column), or one array per row (in column order). */
  rows?: (Cell[] | Record<string, Cell>)[];
  empty?: string;
  /** Tighter rows, for fitting more of them in a panel. */
  compact?: boolean;
  /** Shade every other row. */
  zebra?: boolean;
};

const TONE: Record<string, string> = { good: "text-good", bad: "text-bad", warn: "text-warn", muted: "text-ink-muted", accent: "text-accent" };
const ALIGN = { left: "text-left", center: "text-center", right: "text-right" };

const isCellObject = (cell: Cell): cell is Exclude<Cell, string | number | boolean | null> =>
  typeof cell === "object" && cell !== null;

/** What a cell shows and what it's worth: the text to print, its tone, and the number a bar column draws. */
function readCell(cell: Cell): { text: string; tone?: Tone; value?: number; badge: boolean; icon?: string } {
  if (isCellObject(cell)) {
    const text = cell.text ?? cell.value ?? "";
    return { text: String(text), tone: cell.tone, value: typeof cell.value === "number" ? cell.value : undefined, badge: cell.badge === true, icon: cell.icon };
  }
  if (cell === null || cell === undefined || cell === false) return { text: "", badge: false };
  return { text: String(cell), value: typeof cell === "number" ? cell : undefined, badge: false };
}

/**
 * Rows of values under their column headings. Columns name the fields and how to draw them; a column
 * with `bar` puts each number behind its value as a filled bar, the way a Grafana gauge cell does.
 * Numeric columns line up on the right by themselves. Without `columns`, the first row's keys are used.
 */
export function Table({ columns = [], rows = [], empty, compact = false, zebra = false }: Props) {
  // Without columns: an object row's keys become the headings, an array row just its places.
  const derived: Column[] = columns.length ? columns
    : rows.length === 0 ? []
    : Array.isArray(rows[0]) ? Array.from({ length: Math.max(...rows.map((row) => (Array.isArray(row) ? row.length : 0))) }, () => ({}))
    : Object.keys(rows[0] as Record<string, Cell>).map((key) => ({ key, label: key }));
  const cols = derived.map((column) =>
    typeof column === "string" ? { key: column, label: column } : { ...column, key: column.key ?? column.label },
    // A bar needs room to read as one, so a bar column takes a width unless it was given one.
  ).map((column) => ({ ...column, width: column.width ?? (column.bar ? "9em" : undefined) }));
  if (rows.length === 0 || cols.length === 0) return <p className="type-sub text-ink-muted">{empty ?? "Nothing here"}</p>;

  const cells = cols.map((_, i) => rows.map((row) => readCell(Array.isArray(row) ? row[i] : row[cols[i].key ?? ""])));
  const pad = compact ? "py-[0.3em]" : "py-[0.55em]";
  return (
    <div className="min-h-0 flex-1 scroll">
      <table className="w-full border-collapse">
        {cols.some((column) => column.label) && (
          <thead>
            <tr className="border-b border-white/10">
              {cols.map((column, i) => (
                <th key={i} scope="col" style={{ width: column.width }}
                  className={`type-label px-[0.5em] pb-[0.4em] font-normal first:pl-0 last:pr-0 ${ALIGN[column.align ?? (cells[i].every((cell) => cell.value !== undefined) ? "right" : "left")]}`}>
                  {column.label ?? ""}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody className="type-row">
          {rows.map((_, r) => (
            <tr key={r} className={`border-b border-white/5 last:border-0 ${zebra && r % 2 === 1 ? "bg-ink/[0.03]" : ""}`}>
              {cols.map((column, i) => {
                const cell = cells[i][r];
                const numeric = cells[i].every((c) => c.value !== undefined);
                const align = column.align ?? (numeric ? "right" : "left");
                const tone = cell.tone ?? column.tone;
                const body = (
                  <span className={`inline-flex items-baseline gap-[0.35em] ${numeric || cell.value !== undefined ? "tabular-nums" : ""}`}>
                    {cell.icon && <Icon name={cell.icon} className="size-[1em] shrink-0 translate-y-[0.1em] text-accent" />}
                    {cell.badge ? <Badge text={cell.text} tone={tone === "accent" ? undefined : tone} /> : <Inline text={cell.text} />}
                    {column.unit && cell.text !== "" && <span className="type-sub text-ink-muted">{column.unit}</span>}
                  </span>
                );
                return (
                  <td key={i} style={{ width: column.width }}
                    className={`${pad} px-[0.5em] first:pl-0 last:pr-0 ${ALIGN[align]} ${!cell.badge && tone ? TONE[tone] : ""} ${i === 0 ? "font-semibold" : ""}`}>
                    {column.bar ? <Bar cell={cell} max={column.max ?? Math.max(...cells[i].map((c) => Math.abs(c.value ?? 0)), 1)} tone={tone}>{body}</Bar> : body}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A gauge cell: the value printed over a bar filled to its share of the column's largest value. */
function Bar({ cell, max, tone, children }: { cell: { value?: number }; max: number; tone?: Tone; children: ReactNode }) {
  const pct = Math.min(100, Math.max(0, (Math.abs(cell.value ?? 0) / max) * 100));
  return (
    <span className="relative flex w-full items-center justify-end overflow-hidden rounded-[0.25em] px-[0.4em] py-[0.1em]">
      <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded-[0.25em] opacity-25 transition-[width] duration-700"
        style={{ width: `${pct}%`, background: gaugeColor(pct, { tone }) }} />
      <span className="relative">{children}</span>
    </span>
  );
}
