import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { currentDeclarations } from "../data/slots";
import { Screen, Stats } from "./index";

test("only panels with an instance subscribe to a module feed", () => {
  render(<>
    <Stats stats={{ Unread: { number: 3 } }} />
    <Screen><h2>Static content</h2></Screen>
    <Stats instance="work" />
    <Screen instance="brief" />
  </>);
  expect(screen.getByText("Unread")).toBeInTheDocument();
  expect(screen.getByText("3")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Static content" })).toBeInTheDocument();
  expect(currentDeclarations().map(({ id, module }) => ({ id, module }))).toEqual([
    { id: "work", module: "stats" }, { id: "brief", module: "screen" },
  ]);
});
