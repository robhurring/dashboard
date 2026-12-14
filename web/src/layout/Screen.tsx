import { createContext, type ComponentProps, type ComponentType, type ReactNode } from "react";
import type { JsonValue } from "../serde_json/JsonValue";
import { flexFor } from "./Containers";
import { Slot } from "./Slot";

type Slots = Record<string, ComponentProps<typeof Slot>>;
type Widgets = Record<string, ComponentType<Record<string, JsonValue>>>;
export const ScreenComponents = createContext<{ slots: Slots; widgets: Widgets }>({ slots: {}, widgets: {} });

/** Mount a pushed layout. Its optional instance is the ID used in the hook URL. */
export function Screen({ instance, slots = {}, widgets = {}, size, area, children }: {
  instance?: string;
  slots?: Slots;
  widgets?: Widgets;
  size?: ComponentProps<typeof Slot>["size"];
  area?: string;
  children?: ReactNode;
}) {
  if (!instance) return <div className="flex min-h-0 min-w-0 flex-col" style={{ ...flexFor(size), gridArea: area }}>{children}</div>;
  return (
    <ScreenComponents.Provider value={{ slots, widgets }}>
      <Slot module="screen" id={instance} size={size} area={area} chrome="none" />
    </ScreenComponents.Provider>
  );
}
