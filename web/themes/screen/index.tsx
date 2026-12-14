import "../home/tokens.css";
import { Row, Screen } from "@dashboard/layout";
import { isDemo } from "@dashboard/data/demo";
import { screenExample, screenExamples } from "@dashboard/data/screenExamples";
import { Plinko } from "../../examples/widgets/Plinko";

const exampleWidgets = { Plinko };

export default function PushedScreen() {
  const demo = isDemo();
  const example = screenExample();
  const split = demo ? example === "ops" : new URLSearchParams(location.search).get("layout") === "split";
  return (
    <main className="flex h-screen min-h-0 flex-col overflow-hidden bg-canvas p-5 sm:p-8">
      {demo && (
        <nav className="mb-5 flex shrink-0 flex-wrap gap-2" aria-label="Screen examples">
          {Object.entries(screenExamples).map(([id, sample]) => (
            <a key={id} href={`?demo&theme=screen&example=${id}`} aria-current={example === id ? "page" : undefined}
              className="rounded-full bg-panel px-3 py-1.5 text-sm text-ink-muted aria-[current=page]:bg-accent aria-[current=page]:text-canvas">
              {sample.data.title}
            </a>
          ))}
        </nav>
      )}
      {split ? <Row><Screen instance="screen" widgets={exampleWidgets} size={3} /><Screen instance="handoff" /></Row> : <Screen instance="screen" widgets={exampleWidgets} />}
    </main>
  );
}
