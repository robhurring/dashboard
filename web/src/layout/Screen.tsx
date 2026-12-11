import { createContext, type ComponentProps } from "react";
import { Slot } from "./Slot";

type Slots = Record<string, ComponentProps<typeof Slot>>;
export const ScreenMount = createContext<{ name: string; slots: Slots }>({ name: "main", slots: {} });

/** Mount a pushed layout inside a static theme. Named screens use /hooks/screen:<instance>/push. */
export function Screen({ name = "main", instance, slots = {}, size, area }: {
  name?: string;
  instance?: string;
  slots?: Slots;
  size?: ComponentProps<typeof Slot>["size"];
  area?: string;
}) {
  return (
    <ScreenMount.Provider value={{ name, slots }}>
      <Slot module="screen" instance={instance} size={size} area={area} chrome="none" />
    </ScreenMount.Provider>
  );
}
