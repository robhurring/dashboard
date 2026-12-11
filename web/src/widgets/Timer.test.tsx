import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Timer } from "./Timer";

afterEach(() => vi.useRealTimers());

test("flashes at configured crossings, pauses without losing time, and expires by the clock", () => {
  vi.useFakeTimers();
  const { container } = render(<Timer duration={12} flash_at={[9, 3, 0]} sound={false} />);
  const flash = () => container.querySelector(".timer-flash");
  const time = screen.getByRole("timer");
  fireEvent.click(screen.getByRole("button", { name: "Start" }));
  act(() => vi.advanceTimersByTime(2000));
  expect(time).toHaveTextContent("0:10");
  expect(flash()).toBeNull();
  act(() => vi.advanceTimersByTime(1000));
  const first = flash();
  expect(first).not.toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Pause" }));
  act(() => vi.advanceTimersByTime(20_000));
  expect(time).toHaveTextContent("0:09");
  expect(flash()).toBe(first);

  fireEvent.click(screen.getByRole("button", { name: "Resume" }));
  act(() => vi.advanceTimersByTime(6000));
  expect(time).toHaveTextContent("0:03");
  const second = flash();
  expect(second).not.toBe(first);
  // A delayed background callback should land on zero rather than counting stale ticks.
  act(() => {
    vi.setSystemTime(Date.now() + 12_000);
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(screen.getByRole("status")).toHaveTextContent("Time’s up");
  expect(time).toHaveTextContent("0:00");
  expect(flash()).not.toBe(second);
  fireEvent.click(screen.getByRole("button", { name: "Restart" }));
  expect(time).toHaveTextContent("0:12");
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

test("autostart runs a preset without inputs and an unrelated prop update does not restart it", () => {
  vi.useFakeTimers();
  const { rerender } = render(<Timer duration={15} sound={false} autostart />);
  expect(screen.queryByRole("spinbutton")).toBeNull();
  expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(5000));
  rerender(<Timer label="Tea" duration={15} sound={false} autostart />);
  expect(screen.getByRole("timer")).toHaveTextContent("0:10");
  rerender(<Timer label="Tea" duration={30} sound={false} autostart />);
  expect(screen.getByRole("timer")).toHaveTextContent("0:30");
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByRole("timer")).toHaveTextContent("0:29");
});
