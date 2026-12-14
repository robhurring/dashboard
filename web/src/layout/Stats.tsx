import { StatsTiles, type StatItem } from "../../modules/stats/ui";
import { Panel } from "./Panel";
import { Slot } from "./Slot";
import { Title } from "../widgets/Title";
import type { Size } from "./Containers";
import type { Chrome } from "../components/ModuleFrame";

type Props = {
  instance?: string;
  stats?: Record<string, Omit<StatItem, "label" | "source"> & { order?: number }>;
  title?: string;
  size?: Size;
  area?: string;
  chrome?: Chrome;
  max?: number;
  align?: "left" | "center";
  layout?: "fill" | "flow";
};

/** Static stats render directly; an instance opts into the stats module's live feed. */
export function Stats({ instance, stats = {}, title, area, size, chrome, ...config }: Props) {
  if (instance) return <Slot module="stats" id={instance} title={title} area={area} size={size} chrome={chrome} {...config} />;
  const items = Object.entries(stats)
    .map(([label, item]) => ({ ...item, label }))
    .sort((a, b) => (a.order ?? 1000) - (b.order ?? 1000) || (a.label < b.label ? -1 : a.label > b.label ? 1 : 0));
  return (
    <Panel area={area} size={size}>
      {title && <Title text={title} size="caption" />}
      <div className="min-h-0 flex-1"><StatsTiles items={items} config={config} /></div>
    </Panel>
  );
}
