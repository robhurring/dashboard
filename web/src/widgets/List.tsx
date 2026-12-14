import { Children, type ReactNode } from "react";
import { Row } from "./Row";

type Item = { title?: string; meta?: string; badge?: number | string };

/** Rows from nested widgets (Lua views nest `ui.row`), or from `items` where there are no children. */
export function List({ items, empty, children }: { items?: Item[]; empty?: string; children?: ReactNode }) {
  const nested = Children.count(children) > 0;
  if (!nested && !items?.length) return <p className="text-sm text-ink-muted">{empty ?? "Nothing here"}</p>;
  return (
    <ul className="flex flex-col divide-y divide-white/5">
      {nested ? children : items?.map((item, i) => <Row key={i} title={item.title} meta={item.meta} badge={item.badge} />)}
    </ul>
  );
}
