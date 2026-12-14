import { Parser } from "acorn";
import jsx from "acorn-jsx";
import type { JsonValue } from "@dashboard/serde_json/JsonValue";

const parser = Parser.extend(jsx());

// Only the handful of Acorn fields this interpreter reads. Parsing validates JSX syntax first.
type Ast = {
  type: string;
  [field: string]: any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

type Data = Record<string, JsonValue>;
export type Node = { name: string; key?: string; props: Data; children: Node[] };
export const isRecord = (value: unknown): value is Data =>
  value !== null && typeof value === "object" && !Array.isArray(value);

function own(value: JsonValue | undefined, key: string | number): JsonValue | undefined {
  if (Array.isArray(value)) return Number.isSafeInteger(Number(key)) && Object.hasOwn(value, key) ? value[Number(key)] : undefined;
  return isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined;
}

function fail(message: string): never { throw new Error(message); }

// Interpret data paths and JSON literals only. No code generation, function calls, or JS globals.
function value(node: Ast, data: Data, depth: number): JsonValue | undefined {
  if (depth > 48) fail("Props are nested too deeply");
  const child = (ast: Ast) => value(ast, data, depth + 1);
  switch (node.type) {
    case "Literal":
      if (node.value === null || ["string", "boolean"].includes(typeof node.value) || Number.isFinite(node.value)) return node.value;
      break;
    case "Identifier":
      if (node.name === "data") return data;
      break;
    case "MemberExpression": {
      const key = node.computed && node.property.type === "Literal" ? node.property.value
        : !node.computed && node.property.type === "Identifier" ? node.property.name : undefined;
      if (typeof key !== "string" && typeof key !== "number") break;
      return own(child(node.object), key);
    }
    case "ArrayExpression":
      return node.elements.map((item: Ast | null) => item === null ? fail("Array props cannot contain holes") : child(item) ?? null);
    case "ObjectExpression":
      return Object.fromEntries(node.properties.map((prop: Ast) => {
        if (prop.type !== "Property" || prop.kind !== "init" || prop.method || prop.computed) fail("Use plain JSON object props");
        const key = prop.key.type === "Identifier" ? prop.key.name : prop.key.value;
        if (typeof key !== "string" && typeof key !== "number") fail("Invalid object key");
        return [key, child(prop.value) ?? null];
      }));
    case "UnaryExpression":
      if (node.operator === "-" && node.argument.type === "Literal" && Number.isFinite(node.argument.value)) return -node.argument.value;
      break;
  }
  fail("Props support JSON literals and data paths only");
}

/** Parse a JSX fragment as data; multiple top-level components are allowed. */
export function parseTemplate(source: string, data: Data): Node[] {
  const wrapped = `<>${source}\n</>`;
  const program = parser.parse(wrapped, { ecmaVersion: "latest" });
  const root = program.body[0];
  if (program.body.length !== 1 || root.type !== "ExpressionStatement") fail("Expected a component layout");
  const fragment = root.expression as unknown as Ast;
  if (fragment.type !== "JSXFragment" || fragment.start !== 0 || fragment.end !== wrapped.length) fail("Expected a component layout");
  let count = 0;
  function read(nodes: Ast[], depth: number): Node[] {
    if (depth > 32) fail("Layout is nested too deeply");
    return nodes.flatMap((node) => {
      if (node.type === "JSXText" && !node.value.trim()) return [];
      if (node.type === "JSXExpressionContainer" && node.expression.type === "JSXEmptyExpression") return [];
      if (node.type === "JSXFragment") return read(node.children, depth + 1);
      if (node.type !== "JSXElement" || node.openingElement.name.type !== "JSXIdentifier") fail("Use named dashboard components for layout content");
      if (++count > 250) fail("The layout has too many components");
      const props: Data = Object.create(null);
      for (const attr of node.openingElement.attributes as Ast[]) {
        if (attr.type === "JSXSpreadAttribute") {
          const spread = value(attr.argument, data, 0);
          if (!isRecord(spread)) fail("Spread props must be an object");
          Object.assign(props, spread);
        } else {
          if (attr.name.type !== "JSXIdentifier") fail("Invalid prop name");
          const content: Ast | null = attr.value;
          if (!content) props[attr.name.name] = true;
          else if (content.type === "Literal") props[attr.name.name] = content.value;
          else if (content.type === "JSXExpressionContainer") {
            const bound = value(content.expression, data, 0);
            if (bound === undefined) delete props[attr.name.name];
            else props[attr.name.name] = bound;
          } else fail("Invalid prop value");
        }
      }
      const identity = typeof props.key === "string" || typeof props.key === "number" ? String(props.key) : undefined;
      for (const key of Object.keys(props)) {
        if (/^on/i.test(key) || ["key", "ref", "children", "__proto__", "constructor", "prototype", "dangerouslySetInnerHTML"].includes(key)) delete props[key];
      }
      return [{ name: node.openingElement.name.name, key: identity, props, children: read(node.children, depth + 1) }];
    });
  }
  return read(fragment.children, 0);
}
