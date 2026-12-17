import { describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { WidgetTree } from "./WidgetTree";

const md = (props: Record<string, unknown>) => render(<WidgetTree node={{ type: "markdown", props, children: [] } as never} send={vi.fn()} />);

const SAMPLE = `# Release 1.8

Shipped **today** with _care_ and ~~drama~~. See [the notes](https://example.com/notes) or https://example.com.

## Checklist

- [x] migrate
- [ ] announce

| Service | Status |
|---|---|
| api | up |

\`\`\`sh
just deploy prod
\`\`\`

> Quoted.

![chart](https://example.com/chart.png)
`;

describe("ui.markdown", () => {
  test("renders full markdown: headings, emphasis, links, task lists, tables, code blocks, quotes, images", () => {
    const { container } = md({ text: SAMPLE });
    expect(screen.getByRole("heading", { level: 1, name: "Release 1.8" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Checklist" })).toBeInTheDocument();
    expect(container.querySelector("strong")?.textContent).toBe("today");
    expect(container.querySelector("del")?.textContent).toBe("drama");
    const link = screen.getByRole("link", { name: "the notes" });
    expect(link).toHaveAttribute("href", "https://example.com/notes");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByRole("link", { name: "https://example.com" })).toBeInTheDocument();
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes.map((b) => b.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    expect(screen.getByRole("table")).toHaveTextContent("api");
    expect(container.querySelector("pre code")?.textContent).toContain("just deploy prod");
    expect(container.querySelector("blockquote")).toHaveTextContent("Quoted.");
    expect(screen.getByRole("img", { name: "chart" })).toHaveAttribute("src", "https://example.com/chart.png");
  });

  test("links = false renders links as plain text, for kiosks that must never navigate", () => {
    md({ text: "See [the notes](https://example.com/notes).", links: false });
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("the notes")).toBeInTheDocument();
  });

  test("raw HTML is never rendered", () => {
    const { container } = md({ text: 'Hi <script>alert(1)</script><b onclick="x()">bold</b>' });
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
  });
});

describe("ui.markdown font_size", () => {
  const block = (props: Record<string, unknown>) => md(props).container.firstElementChild as HTMLElement;

  test("a multiple scales the whole block, headings and code with it", () => {
    expect(block({ text: "# Hi", font_size: 1.4 }).style.fontSize).toBe("1.4em");
  });

  test("named steps", () => {
    expect(block({ text: "# Hi", font_size: "large" }).style.fontSize).toBe("1.3em");
    expect(block({ text: "# Hi", font_size: "huge" }).style.fontSize).toBe("1.7em");
  });

  test("fontSize spells the same prop, for layouts written in camelCase", () => {
    expect(block({ text: "# Hi", fontSize: 2 }).style.fontSize).toBe("2em");
  });

  test("silly sizes are clamped, and nonsense leaves the panel's own size alone", () => {
    expect(block({ text: "# Hi", font_size: 40 }).style.fontSize).toBe("4em");
    expect(block({ text: "# Hi", font_size: 0.01 }).style.fontSize).toBe("0.5em");
    expect(block({ text: "# Hi", font_size: "enormous" }).style.fontSize).toBe("");
    expect(block({ text: "# Hi" }).style.fontSize).toBe("");
  });
});
