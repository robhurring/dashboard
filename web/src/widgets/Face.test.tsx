import { describe, expect, test, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { WidgetTree } from "./WidgetTree";

const face = (props: Record<string, unknown>) => render(<WidgetTree node={{ type: "face", props, children: [] } as never} send={vi.fn()} />);

afterEach(() => vi.useRealTimers());

describe("ui.face", () => {
  test("the mood and the line it says are in its label, for anyone not looking at it", () => {
    face({ mood: "wink", say: "Deploy is out", label: "Work agent" });
    expect(screen.getByRole("img", { name: "Work agent: wink, Deploy is out" })).toBeInTheDocument();
    expect(screen.getByText("Deploy is out")).toBeInTheDocument();
  });

  test("a wink closes one eye; a happy face closes both", () => {
    const eyes = (props: Record<string, unknown>) => {
      const { container, unmount } = face(props);
      const shape = { circles: container.querySelectorAll("circle").length, arcs: container.querySelectorAll("path").length };
      unmount();
      return shape;
    };
    // Each face also has the antenna's circle and its mouth path.
    expect(eyes({ mood: "idle" })).toEqual({ circles: 3, arcs: 1 });
    expect(eyes({ mood: "wink" })).toEqual({ circles: 2, arcs: 2 });
    expect(eyes({ mood: "happy" })).toEqual({ circles: 1, arcs: 3 });
  });

  test("a script plays its steps in order, each for its hold", () => {
    vi.useFakeTimers();
    face({ script: [{ mood: "thinking", say: "Checking the build", hold: 2 }, { mood: "alert", say: "It broke", hold: 3 }] });
    expect(screen.getByText("Checking the build")).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.getByText("It broke")).toBeInTheDocument();
    // The last step stays without loop.
    act(() => void vi.advanceTimersByTime(9000));
    expect(screen.getByText("It broke")).toBeInTheDocument();
  });

  test("loop starts the script over", () => {
    vi.useFakeTimers();
    face({ loop: true, script: [{ say: "one", hold: 1 }, { say: "two", hold: 1 }] });
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByText("two")).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByText("one")).toBeInTheDocument();
  });

  test("attention bobs the face and lights its antenna", () => {
    const { container } = face({ mood: "alert", attention: true });
    expect(container.querySelector("svg")!.className.baseVal).toContain("face-attention");
    expect(container.querySelector(".face-glow")).toBeInTheDocument();
  });
});
