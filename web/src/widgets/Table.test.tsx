import { describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { WidgetTree } from "./WidgetTree";

const table = (props: Record<string, unknown>) => render(<WidgetTree node={{ type: "table", props, children: [] } as never} send={vi.fn()} />);
const cells = (row: HTMLElement) => within(row).getAllByRole("cell").map((cell) => cell.textContent);

describe("ui.table", () => {
  test("object rows land under the columns that name their fields", () => {
    table({
      columns: [{ key: "service", label: "Service" }, { key: "p99", label: "p99", unit: "ms" }],
      rows: [{ service: "api", p99: 182 }, { service: "web", p99: 94 }],
    });
    expect(screen.getByRole("columnheader", { name: "Service" })).toBeInTheDocument();
    expect(cells(screen.getAllByRole("row")[1])).toEqual(["api", "182ms"]);
    expect(cells(screen.getAllByRole("row")[2])).toEqual(["web", "94ms"]);
  });

  test("array rows fill the columns in order, and a plain string column is both heading and field", () => {
    table({ columns: ["Region", "Pods"], rows: [["us-east", 24], ["eu-central", 11]] });
    expect(cells(screen.getAllByRole("row")[1])).toEqual(["us-east", "24"]);
  });

  test("without columns, an object row's keys become the headings", () => {
    table({ rows: [{ Host: "pi", Up: "23d" }] });
    expect(screen.getByRole("columnheader", { name: "Host" })).toBeInTheDocument();
    expect(cells(screen.getAllByRole("row")[1])).toEqual(["pi", "23d"]);
  });

  test("a column of numbers lines up on the right; text stays left", () => {
    table({ columns: [{ key: "name", label: "Name" }, { key: "n", label: "N" }], rows: [{ name: "api", n: 1 }, { name: "web", n: 2 }] });
    const [name, n] = screen.getAllByRole("cell");
    expect(name.className).toContain("text-left");
    expect(n.className).toContain("text-right");
  });

  test("a bar column fills behind each value, out of the largest in the column", () => {
    const { container } = table({ columns: [{ key: "pods", label: "Pods", bar: true }], rows: [{ pods: 25 }, { pods: 100 }] });
    const fills = container.querySelectorAll<HTMLElement>("td span[aria-hidden='true']");
    expect(fills).toHaveLength(2);
    expect(fills[0].style.width).toBe("25%");
    expect(fills[1].style.width).toBe("100%");
  });

  test("max sets the bar's full scale", () => {
    const { container } = table({ columns: [{ key: "pods", label: "Pods", bar: true, max: 200 }], rows: [{ pods: 100 }] });
    expect(container.querySelector<HTMLElement>("td span[aria-hidden='true']")!.style.width).toBe("50%");
  });

  test("a cell can carry its own tone, and a badge draws it as a pill", () => {
    table({
      columns: [{ key: "state", label: "State" }, { key: "note", label: "Note" }],
      rows: [{ state: { text: "degraded", tone: "warn", badge: true }, note: { text: "retrying", tone: "bad" } }],
    });
    expect(screen.getByText("degraded")).toHaveAttribute("data-tone", "warn");
    expect(screen.getByRole("cell", { name: "retrying" }).className).toContain("text-bad");
  });

  test("no rows shows the empty text", () => {
    table({ columns: ["Service"], rows: [], empty: "Nothing deployed" });
    expect(screen.getByText("Nothing deployed")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
