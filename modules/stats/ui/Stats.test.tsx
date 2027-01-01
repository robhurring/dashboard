import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";
import type { CustomProps } from "@dashboard/components/registry";
import { Stats, gridFor } from "./index";

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date(1_800_000_300 * 1000)); });
afterEach(() => vi.useRealTimers());

const props = (state: unknown, config: Record<string, unknown> = {}): CustomProps => ({ state: state as never, config: config as never, status: null, send: vi.fn(), title: "Stats", density: "normal" });

describe("Stats panel", () => {
  test("one tile per label, with the number, tone, icon and line; the push time is the panel header's", () => {
    render(<Stats {...props({ pushed_at: 1_800_000_000, items: [
      { label: "Urgent", number: 1, tone: "bad", icon: "bell", sub: "#incident" },
      { label: "Unread", number: 12 },
    ] })} />);
    const tiles = screen.getAllByRole("listitem");
    expect(tiles).toHaveLength(2);
    expect(within(tiles[0]).getByText("1").closest(".tabular-nums")).toHaveClass("text-bad");
    expect(within(tiles[0]).getByText("#incident")).toBeInTheDocument();
    expect(tiles[0].querySelector('[data-icon="bell"]')).not.toBeNull();
    expect(within(tiles[1]).getByText("12")).toBeInTheDocument();
    expect(screen.queryByText(/updated/)).toBeNull();
  });

  test("a number that goes up pops; an urgent one rings its bell; nothing moves on first load or on a drop", () => {
    const at = (items: unknown[]) => props({ pushed_at: 1_800_000_000, items });
    const { rerender } = render(<Stats {...at([
      { label: "Urgent", number: 1, tone: "bad", icon: "bell" },
      { label: "Unread", number: 12 },
      { label: "DMs", number: 4, icon: "message-square", ring: true },
    ])} />);
    const tile = (label: string) => screen.getByText(label).closest("li")!;
    expect(tile("Urgent")).toHaveAttribute("data-motion", "none"); // first load: no history to compare
    rerender(<Stats {...at([
      { label: "Urgent", number: 2, tone: "bad", icon: "bell" },
      { label: "Unread", number: 15 },
      { label: "DMs", number: 3, icon: "message-square", ring: true },
    ])} />);
    expect(tile("Urgent")).toHaveAttribute("data-motion", "ring");
    expect(tile("Unread")).toHaveAttribute("data-motion", "pop");
    expect(tile("DMs")).toHaveAttribute("data-motion", "none"); // went down
    act(() => { vi.advanceTimersByTime(2500); });
    expect(tile("Urgent")).toHaveAttribute("data-motion", "none");
    rerender(<Stats {...at([
      { label: "Urgent", number: 2, tone: "bad", icon: "bell" },
      { label: "Unread", number: 15 },
      { label: "DMs", number: 5, icon: "message-square", ring: true },
    ])} />);
    expect(tile("DMs")).toHaveAttribute("data-motion", "ring"); // ring: true forces the bell
    expect(tile("Urgent")).toHaveAttribute("data-motion", "none"); // unchanged
  });

  test("the same label from two sources is two tiles, with no source caption squeezing the label", () => {
    render(<Stats {...props({ pushed_at: 1_800_000_000, items: [
      { source: "email", label: "Unread", number: 4, icon: "mail" },
      { source: "slack", label: "Unread", number: 12, icon: "inbox" },
    ] })} />);
    const tiles = screen.getAllByRole("listitem");
    expect(tiles).toHaveLength(2);
    expect(screen.queryByText("email")).toBeNull();
    expect(screen.queryByText("slack")).toBeNull();
  });

  test("before the first push it renders nothing: the frame shows the holding pane", () => {
    const { container } = render(<Stats {...props(null)} />);
    expect(container).toBeEmptyDOMElement();
  });

  test("the grid fills the panel: columns and rows chosen from the count and the panel's shape", () => {
    // The Work panel: half the screen wide, nearly full height.
    expect(gridFor(6, 600, 640)).toEqual({ cols: 2, rows: 3 });
    expect(gridFor(9, 600, 640)).toEqual({ cols: 3, rows: 3 });
    expect(gridFor(4, 600, 640)).toEqual({ cols: 2, rows: 2 });
    expect(gridFor(1, 600, 640)).toEqual({ cols: 1, rows: 1 });
    expect(gridFor(5, 600, 640)).toEqual({ cols: 2, rows: 3 });
    // A wide, short panel lays the same six out in rows.
    expect(gridFor(6, 1200, 400)).toEqual({ cols: 3, rows: 2 });
    expect(gridFor(0, 600, 640)).toEqual({ cols: 1, rows: 1 });
    // Before the panel has been measured: a square-ish grid, never one column of slivers.
    expect(gridFor(12, 0, 0)).toEqual({ cols: 4, rows: 3 });
    expect(gridFor(5, 0, 0)).toEqual({ cols: 3, rows: 2 });
  });

  test("layout: fill (the default) stretches a grid over the panel; flow keeps fixed tiles that wrap", () => {
    const items = [{ label: "A", number: 1 }, { label: "B", number: 2 }];
    const { container, unmount } = render(<Stats {...props({ pushed_at: 1_800_000_000, items })} />);
    expect(container.querySelector("ul")).toHaveAttribute("data-layout", "fill");
    unmount();
    const flow = render(<Stats {...props({ pushed_at: 1_800_000_000, items }, { layout: "flow" })} />);
    expect(flow.container.querySelector("ul")).toHaveAttribute("data-layout", "flow");
  });

  test("stats arriving after the waiting message still get a full grid", () => {
    const { rerender, container } = render(<Stats {...props(null)} />);
    const items = Array.from({ length: 9 }, (_, i) => ({ label: `S${i}`, number: i }));
    rerender(<Stats {...props({ pushed_at: 1_800_000_000, items })} />);
    const ul = container.querySelector("ul")!;
    expect(Number(ul.dataset.cols) * Number(ul.dataset.rows)).toBeGreaterThanOrEqual(9);
    expect(Number(ul.dataset.cols)).toBeGreaterThan(1);
  });

  test("every tile is the same size: with 3 in a 2 x 2, the third doesn't stretch", () => {
    const items = Array.from({ length: 3 }, (_, i) => ({ label: `S${i}`, number: i }));
    render(<Stats {...props({ pushed_at: 1_800_000_000, items })} />);
    expect(screen.getAllByRole("listitem").every((t) => t.style.gridColumn === "")).toBe(true);
  });

  test("every number sits in the middle of the same box, sized for the widest number; details pin to the bottom", () => {
    render(<Stats {...props({ pushed_at: 1_800_000_000, items: [
      { label: "A", number: 8, sub: "detail" },
      { label: "B", number: 1284 },
    ] })} />);
    const tiles = screen.getAllByRole("listitem");
    const numbers = tiles.map((t) => t.querySelector<HTMLElement>(".stats-number")!);
    expect(numbers.map((n) => n.style.getPropertyValue("--digits"))).toEqual(["4", "4"]);
    // Room for a detail line is left in every tile when any has one, so the numbers match.
    expect(tiles.map((t) => t.querySelector<HTMLElement>(".stats-box")!.style.getPropertyValue("--detail"))).toEqual(["1.35em", "1.35em"]);
    // The detail is out of the centering: pinned to the bottom of the number's box.
    expect(screen.getByText("detail").closest("[data-sub]")).toHaveClass("absolute");
  });

  test("with no details anywhere, nothing is held back for them", () => {
    render(<Stats {...props({ pushed_at: 1_800_000_000, items: [{ label: "A", number: 1 }, { label: "B", number: 2 }] })} />);
    expect(document.querySelector<HTMLElement>(".stats-box")!.style.getPropertyValue("--detail")).toBe("0px");
  });

  test("align: left (default) or center", () => {
    const items = [{ label: "A", number: 1 }];
    const { container, unmount } = render(<Stats {...props({ pushed_at: 1_800_000_000, items })} />);
    expect(container.querySelector("ul")).toHaveAttribute("data-align", "left");
    unmount();
    const centered = render(<Stats {...props({ pushed_at: 1_800_000_000, items }, { align: "center" })} />);
    expect(centered.container.querySelector("ul")).toHaveAttribute("data-align", "center");
  });

  test("in grids of three or more columns, a lone last tile keeps the others' size", () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    const items = Array.from({ length: 13 }, (_, i) => ({ label: `S${i}`, number: i }));
    render(<Stats {...props({ pushed_at: 1_800_000_000, items })} />);
    const tiles = screen.getAllByRole("listitem");
    expect(Number(tiles[0].closest("ul")!.dataset.cols)).toBeGreaterThanOrEqual(3);
    expect(tiles.every((t) => t.style.gridColumn === "")).toBe(true);
    vi.unstubAllGlobals();
  });

  test("labels and details take light markdown", () => {
    render(<Stats {...props({ pushed_at: 1_800_000_000, items: [{ label: "**VIP**", number: 8, sub: "from `#exec`" }] })} />);
    expect(screen.getByText("VIP").tagName).toBe("STRONG");
    expect(screen.getByText("#exec").tagName).toBe("CODE");
  });

  test("shows at most `max` tiles (9 by default), the first by order", () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ label: `S${i}`, number: i }));
    const { unmount } = render(<Stats {...props({ pushed_at: 1_800_000_000, items })} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(9);
    expect(screen.queryByText("S9")).toBeNull();
    unmount();
    render(<Stats {...props({ pushed_at: 1_800_000_000, items }, { max: 4 })} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  test("numbers are sized for 3 digits, so small numbers don't balloon; 4+ digits shrink them", () => {
    const digits = (items: unknown[]) => {
      const { unmount } = render(<Stats {...props({ pushed_at: 1_800_000_000, items })} />);
      const d = document.querySelector<HTMLElement>(".stats-number")!.style.getPropertyValue("--digits");
      unmount();
      return d;
    };
    expect(digits([{ label: "A", number: 2 }, { label: "B", number: 8 }])).toBe("3");
    expect(digits([{ label: "A", number: 2 }, { label: "B", number: 128 }])).toBe("3");
    expect(digits([{ label: "A", number: 2 }, { label: "B", number: 1284 }])).toBe("4");
  });
});
