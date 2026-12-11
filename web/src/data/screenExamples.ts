import arcade from "../../examples/screens/arcade.json";
import clocks from "../../examples/screens/clocks.json";
import ops from "../../examples/screens/ops.json";
import timer from "../../examples/screens/timer.json";

export const screenExamples = { arcade, ops, clocks, timer };

export function screenExample(search = location.search): keyof typeof screenExamples {
  const example = new URLSearchParams(search).get("example");
  return example && Object.hasOwn(screenExamples, example) ? example as keyof typeof screenExamples : "arcade";
}
