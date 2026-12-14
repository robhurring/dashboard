import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ScreenComponents } from "@dashboard/layout/Screen";
import { Screen } from "./index";
import { parseTemplate } from "./template";

const props = { config: {}, status: null, send: vi.fn(), title: "", density: "normal" as const };

test("each panel renders its own nested layout and typed data", () => {
  const main = { template: '<Row gap={8}><Panel><Progress {...data.build} /></Panel><Slot name="weather" /></Row>', data: { build: { label: "Build", value: 2, max: 4 } } };
  const handoff = { template: '<Column><Title text={data.heading} /></Column>', data: { heading: "Handoff" } };
  render(<>
    <Screen {...props} state={main} />
    <Screen {...props} state={handoff} />
  </>);
  const bar = screen.getByRole("progressbar", { name: "Build" });
  expect(bar).toHaveAttribute("aria-valuenow", "50");
  expect(bar.closest(".flex-row")).toHaveStyle({ gap: "2rem" });
  expect(screen.getByRole("heading", { name: "Handoff" })).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Unknown screen slot");
});

test("JSX can bind data but cannot call functions, reach globals, or set event handlers", () => {
  expect(() => parseTemplate('<Title text={data.name.toUpperCase()} />', { name: "hello" })).toThrow(/JSON literals and data paths/);
  expect(() => parseTemplate('<Title text={window.location} />', {})).toThrow(/JSON literals and data paths/);
  expect(parseTemplate('<Timer {...data.config} duration={data.presets[0]} />', {
    config: { on_done: { command: "x" }, sound: false, duration: 30 }, presets: [15],
  })[0].props).toEqual({ sound: false, duration: 15 });
});

test("a keyed timer keeps running when the layout moves it among siblings", () => {
  const timer = '<Timer key="tea" duration={60} sound={false} />';
  const title = '<Title text="Break room" />';
  const state = (body: string) => ({ template: `<Row>${body}</Row>`, data: {} });
  const { rerender } = render(<Screen {...props} state={state(timer + title)} />);
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  rerender(<Screen {...props} state={state(title + timer)} />);
  expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
});

test("custom widgets are available only when the theme registers them for this screen", () => {
  const state = { template: "<Game message={data.message} />", data: { message: "Ready to play" } };
  const { rerender } = render(<Screen {...props} state={state} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Unknown screen component: Game");
  rerender(
    <ScreenComponents.Provider value={{ slots: {}, widgets: { Game: ({ message }) => <p>{String(message)}</p> } }}>
      <Screen {...props} state={state} />
    </ScreenComponents.Provider>,
  );
  expect(screen.getByText("Ready to play")).toBeInTheDocument();
});
