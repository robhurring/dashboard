import { useContext, useMemo, type ContextType, type ReactNode } from "react";
import type { CustomProps } from "@dashboard/components/registry";
import { ErrorBoundary } from "@dashboard/components/ErrorBoundary";
import { Column, Flow, Grid, Panel, Row, Slot, Tab, Tabs, Tile } from "@dashboard/layout";
import { ScreenMount } from "@dashboard/layout/Screen";
import { WidgetTree } from "@dashboard/widgets/WidgetTree";
import { isRecord, parseTemplate, type Node } from "./template";

const widgets = {
  Agenda: "agenda", Badge: "badge", Bar: "bar", Clock: "clock", Countdown: "countdown",
  Donut: "donut", Gauge: "gauge", Icon: "icon", Line: "line", List: "list", Markdown: "markdown",
  Plinko: "plinko", Progress: "progress", Stat: "stat", Ticker: "ticker", Timer: "timer", Title: "title",
} as const;
const noCommand = async () => { throw new Error("Pushed widgets have no module commands"); };
const string = (value: unknown) => typeof value === "string" ? value : undefined;
const number = (value: unknown, min = 0, max = 100) => typeof value === "number" && value >= min && value <= max ? value : undefined;

function renderNodes(nodes: Node[], slots: ContextType<typeof ScreenMount>["slots"]): ReactNode[] {
  return nodes.map(({ name, props, children }, i) => {
    const key = `${i}:${name}`;
    const size = string(props.size) ?? number(props.size);
    const gap = number(props.gap);
    const body = () => renderNodes(children, slots);
    const issue = (message: string) => <p key={key} role="alert" className="type-sub text-warn">{message}</p>;
    switch (name) {
      case "Row": return <Row key={key} gap={gap} size={size}>{body()}</Row>;
      case "Column": return <Column key={key} gap={gap} size={size}>{body()}</Column>;
      case "Panel": return <Panel key={key} size={size} area={string(props.area)} padded={props.padded !== false}>{body()}</Panel>;
      case "Flow": return <Flow key={key} gap={gap} unit={number(props.unit, 1)} width={number(props.width, 1)}>{body()}</Flow>;
      case "Tile": return <Tile key={key} size={size === "small" || size === "medium" || size === "large" ? size : undefined}
        cols={number(props.cols, 1, 24)} rows={number(props.rows, 1, 24)}>{body()}</Tile>;
      case "Grid": return <Grid key={key} areas={Array.isArray(props.areas) ? props.areas.filter((a): a is string => typeof a === "string") : []}
        columns={string(props.columns)} rows={string(props.rows)} gap={gap}>{body()}</Grid>;
      case "Tabs": return <Tabs key={`${key}:${children.map((c) => string(c.props.title) ?? c.name).join("|")}`}>{body()}</Tabs>;
      case "Tab": return <Tab key={key} title={string(props.title) ?? `Tab ${i + 1}`}>{body()}</Tab>;
      case "Slot": {
        const slot = string(props.name);
        if (!slot || !Object.hasOwn(slots, slot)) return issue("Unknown screen slot");
        return <Slot key={`${key}:${slot}`} {...slots[slot]} size={size ?? slots[slot].size} area={string(props.area) ?? slots[slot].area} />;
      }
      default: {
        if (!Object.hasOwn(widgets, name)) return issue(`Unknown screen component: ${name}`);
        if (children.length) return issue(`${name} does not take nested components`);
        const type = widgets[name as keyof typeof widgets];
        const widgetProps = type === "markdown" ? { ...props, links: false } : props;
        return (
          <ErrorBoundary key={key} label={name} resetKey={JSON.stringify(widgetProps)}>
            <WidgetTree node={{ type, props: widgetProps, children: [] }} send={noCommand} />
          </ErrorBoundary>
        );
      }
    }
  });
}

/** Custom UI for the push-only screen module. Layout wires existing components to the pushed values. */
export function Screen({ state }: CustomProps) {
  const { name, slots } = useContext(ScreenMount);
  const section = isRecord(state) && isRecord(state.sections) && Object.hasOwn(state.sections, name) ? state.sections[name] : undefined;
  const parsed = useMemo(() => {
    if (!isRecord(section) || typeof section.template !== "string") return null;
    try { return { nodes: parseTemplate(section.template, isRecord(section.data) ? section.data : {}) }; }
    catch (error) {
      // Parser errors are for the viewer; do not log the pushed template or its data.
      return { error: error instanceof Error ? error.message : "Invalid layout" };
    }
  }, [section]);
  if (parsed === null) return isRecord(state) ? null : <p className="type-sub">Waiting for the first push</p>;
  if ("error" in parsed) return <p role="alert" className="type-sub text-warn">Invalid screen layout: {parsed.error}</p>;
  return <div className="flex h-full min-h-0 min-w-0 flex-col">{renderNodes(parsed.nodes, slots)}</div>;
}
