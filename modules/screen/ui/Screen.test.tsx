import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { ScreenMount } from "@dashboard/layout/Screen";
import { Screen } from "./index";
import { parseTemplate } from "./template";

const props = { config: {}, status: null, send: vi.fn(), title: "", density: "normal" as const };

test("each static hole renders its own nested layout and typed data", () => {
  const state = { sections: {
    main: { template: '<Row gap={8}><Panel><Progress {...data.build} /></Panel><Slot name="weather" /></Row>', data: { build: { label: "Build", value: 2, max: 4 } } },
    sidebar: { template: '<Column><Title text={data.heading} /></Column>', data: { heading: "Handoff" } },
  } };
  render(<>
    <Screen {...props} state={state} />
    <ScreenMount.Provider value={{ name: "sidebar", slots: {} }}><Screen {...props} state={state} /></ScreenMount.Provider>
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
