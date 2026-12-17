/*
 * The widget gallery: every built-in widget, several ways each. Each example is a widget tree (what a
 * module's view returns) plus the page it's shown on; its Lua is generated from the tree, so the docs,
 * the images and the code can't disagree. `just screenshots` photographs them and writes docs/widgets.md
 * from this file.
 */
import type { WidgetNode } from "../../src/data/reduce";
import { SAMPLE_PNG, SAMPLE_WAV } from "./media.ts";

export const PAGES = [
  { id: "figures", title: "Figures" },
  { id: "meters", title: "Meters" },
  { id: "trends", title: "Trends" },
  { id: "charts", title: "Charts" },
  { id: "text", title: "Text and markdown" },
  { id: "titles", title: "Titles, lists and icons" },
  { id: "toggles", title: "Toggles" },
  { id: "sliders", title: "Sliders and choices" },
  { id: "buttons", title: "Buttons and media" },
  { id: "time", title: "Time and groups" },
  { id: "countdowns", title: "Countdowns and agendas" },
] as const;
export type PageId = (typeof PAGES)[number]["id"];

export type Example = {
  name: string;
  /** What this example shows, when it's one of several for the same widget. */
  variant?: string;
  page: PageId;
  node: WidgetNode;
  /** Hand-written Lua, when the example is about where the data comes from; otherwise generated. */
  lua?: string;
  /** Its tile in the gallery's Flow, for widgets that fill the space they're given (gauges, charts). Others size to their content. */
  size?: "small" | "medium" | "large";
  rows?: number;
};

export const exampleId = (ex: Example) => (ex.variant ? `${ex.name}-${ex.variant.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : ex.name);

type Props = Record<string, unknown>;
const w = (type: string, props: Props = {}, children: WidgetNode[] = []): WidgetNode => ({ type, props, children }) as WidgetNode;
const act = (command: string, args: Props = {}) => ({ command, args });

// ─── Lua from a widget tree ───────────────────────────────────────────────

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;
const isAction = (v: unknown): v is { command: string; args: Props } => typeof v === "object" && v !== null && "command" in v && "args" in v;

function luaValue(v: unknown): string {
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v === null || v === undefined) return "nil";
  if (isAction(v)) return Object.keys(v.args).length ? `cmd(${JSON.stringify(v.command)}, ${luaValue(v.args)})` : `cmd(${JSON.stringify(v.command)})`;
  if (Array.isArray(v)) return `{ ${v.map(luaValue).join(", ")} }`;
  const entries = Object.entries(v as Props).map(([k, x]) => `${/^-?\d+(\.\d+)?$/.test(k) ? `[${k}]` : IDENT.test(k) ? k : `[${JSON.stringify(k)}]`} = ${luaValue(x)}`);
  return entries.length ? `{ ${entries.join(", ")} }` : "{}";
}

/** A widget tree as the Lua that builds it: `ui.stat { value = "1", label = "x" }`. */
export function toLua(node: WidgetNode, indent = ""): string {
  const props = Object.entries((node.props ?? {}) as Props).map(([k, v]) => `${k} = ${luaValue(v)}`);
  const kids = (node.children ?? []).map((c) => toLua(c, indent + "  "));
  const flat = `ui.${node.type} { ${[...props, ...kids].join(", ")} }`;
  if (kids.length === 0 && flat.length + indent.length <= 96) return flat;
  const inner = indent + "  ";
  const lines = [...props.map((p) => `${inner}${p},`), ...kids.map((k) => `${inner}${k},`)];
  return `ui.${node.type} {\n${lines.join("\n")}\n${indent}}`;
}

export const luaFor = (ex: Example) => ex.lua ?? toLua(ex.node);

// ─── Sample data ──────────────────────────────────────────────────────────

const cpu = [22, 25, 31, 28, 35, 41, 38, 33, 29, 34, 46, 52, 48, 41, 37, 33, 30, 36, 39, 35];
const temps = [61, 60, 59, 58, 58, 60, 63, 66, 69, 71, 72, 72, 70, 67, 64, 62];
const DEPLETION = { "0": "red", "10": "yellow", "25": "green" };
const releaseNotes = [
  "## Release 1.8",
  "",
  "Shipped **today**. Notes at [example.com](https://example.com).",
  "",
  "- [x] migrate the database",
  "- [ ] announce it",
  "",
  "| Service | Status |",
  "|---|---|",
  "| api | up |",
  "| worker | ~~down~~ up |",
  "",
  "```sh",
  "just deploy prod",
  "```",
].join("\n");
const kitchenNotes = [
  "### Kitchen",
  "",
  "> Dishwasher runs at **10 pm**.",
  "",
  "1. Empty the compost",
  "2. Water the basil",
  "",
  "Recipe: [shakshuka](https://example.com/shakshuka)",
].join("\n");

// ─── The examples ─────────────────────────────────────────────────────────

/** Now, when the gallery loads: countdown examples are relative to it. */
const SOON = Math.floor(Date.now() / 1000);

export const EXAMPLES: Example[] = [
  // Figures
  { name: "stat", page: "figures", node: w("stat", { value: "63°", label: "Portland", sub: "feels like 62°", icon: "cloud-sun" }) },
  { name: "stat", variant: "Without an icon", page: "figures", node: w("stat", { value: "1,284", label: "Steps today", sub: "goal 8,000" }) },
  { name: "gauge", page: "figures", node: w("gauge", { value: 82, unit: "%", label: "Memory", sub: "13.1 / 16 GB", icon: "memory-stick", stops: { "75": "yellow", "90": "red" }, big: true }), rows: 2 },
  { name: "gauge", variant: "Low and green", page: "figures", node: w("gauge", { value: 23, unit: "%", label: "CPU", sub: "of all cores", icon: "cpu", stops: { "70": "yellow", "90": "red" }, big: true }), rows: 2 },
  { name: "gauge", variant: "Past the red stop", page: "meters", node: w("gauge", { value: 96, unit: "%", label: "Disk", sub: "1.9 / 2 TB", icon: "hard-drive", stops: { "75": "yellow", "90": "red" }, big: true }), rows: 2 },
  { name: "gauge", variant: "A fixed tone", page: "meters", node: w("gauge", { value: 41, unit: "%", label: "Redis", icon: "redis", tone: "purple", big: true }), rows: 2 },
  { name: "gauge", variant: "Compact, in a row", page: "figures", node: w("group", { direction: "row", gap: 4 }, [w("gauge", { value: 64, unit: "%", label: "Humidity" }), w("gauge", { value: 12, max: 20, unit: " mph", label: "Wind" })]) },
  { name: "face", page: "figures", node: w("face", { mood: "happy", say: "All green", label: "Work agent" }), rows: 2 },
  { name: "face", variant: "Asking for attention", page: "figures", node: w("face", { mood: "alert", say: "Prod errors are climbing", label: "Work agent", attention: true }), rows: 2 },
  { name: "face", variant: "A script it plays", page: "figures", node: w("face", { loop: true, label: "Work agent", script: [
    { mood: "thinking", say: "Checking the build", hold: 3 },
    { mood: "wink", say: "Shipped it", hold: 3 },
  ] }), rows: 2 },

  // Trends
  { name: "progress", page: "meters", node: w("progress", { value: 9.96, max: 10, label: "Balance", text: "$9.96 left of $10.00", stops: DEPLETION }) },
  { name: "progress", variant: "Running low", page: "meters", node: w("progress", { value: 1.8, max: 10, label: "Balance", text: "$1.80 left of $10.00", stops: DEPLETION }) },
  { name: "progress", variant: "Nearly out", page: "meters", node: w("progress", { value: 0.6, max: 10, label: "Balance", text: "$0.60 left of $10.00", stops: DEPLETION }) },
  { name: "progress", variant: "Plain, in the accent", page: "meters", node: w("progress", { value: 40, label: "Backup", text: "40%" }) },
  { name: "ticker", page: "trends", node: w("ticker", { items: [{ label: "AAPL", value: "231.40", delta: 2.18, change: "+$2.18" }, { label: "MSFT", value: "428.92", delta: -1.07, change: "-$1.07" }, { label: "SPY", value: "584.12", delta: 0.59 }] }) },
  { name: "ticker", variant: "Percent changes", page: "trends", node: w("ticker", { items: [{ label: "BTC", value: "67,410", delta: 3.2 }, { label: "ETH", value: "3,120", delta: -0.8 }, { label: "Gold", value: "2,340", delta: 0.1 }] }) },
  { name: "line", page: "trends", node: w("line", { points: cpu, label: "CPU", unit: "%", min: 0, max: 100 }) },
  { name: "line", variant: "A tone and its own range", page: "trends", node: w("line", { points: temps, label: "Outside", unit: "°", tone: "good", height: 5 }) },
  { name: "bar", page: "charts", node: w("bar", { label: "Steps", unit: "k", items: [{ label: "M", value: 8.2 }, { label: "T", value: 11.4 }, { label: "W", value: 6.1 }, { label: "T", value: 9.8 }, { label: "F", value: 12.3 }] }), rows: 2 },
  { name: "donut", page: "charts", node: w("donut", { center: 48, label: "Disk (GB)", items: [{ label: "Media", value: 28 }, { label: "Backups", value: 12 }, { label: "Other", value: 8 }] }), rows: 2 },
  { name: "table", page: "charts", node: w("table", {
    columns: [{ key: "service", label: "Service" }, { key: "p99", label: "p99", unit: "ms" }, { key: "errors", label: "Errors", bar: true }, { key: "state", label: "" }],
    rows: [
      { service: "api", p99: 182, errors: 4, state: { text: "ok", tone: "good", badge: true } },
      { service: "web", p99: 94, errors: 0, state: { text: "ok", tone: "good", badge: true } },
      { service: "worker", p99: 410, errors: 23, state: { text: "degraded", tone: "warn", badge: true } },
    ],
  }), rows: 2 },
  { name: "table", variant: "Rows as arrays, shaded", page: "charts", node: w("table", {
    compact: true, zebra: true,
    columns: ["Region", { label: "Pods", unit: "%", bar: true, max: 100 }],
    rows: [["us-east", 100], ["us-west", 82], ["eu-central", 46], ["ap-south", 12]],
  }), rows: 2 },
  { name: "donut", variant: "A budget", page: "charts", node: w("donut", { center: "$620", label: "October", items: [{ label: "Groceries", value: 310 }, { label: "Dining", value: 140 }, { label: "Fuel", value: 90 }, { label: "Other", value: 80 }] }), rows: 2 },

  // Text
  { name: "text", page: "text", node: w("text", { text: "**Bins** go out *tonight*.\n\nRecycling is `blue` this week." }) },
  { name: "text", variant: "A digest", page: "text", node: w("text", { text: "### Today\n- **Standup** moved to 10:00\n- Dentist at 4\n- Package arriving" }) },
  { name: "markdown", page: "text", node: w("markdown", { text: releaseNotes }), lua: `ui.markdown { text = [[\n${releaseNotes}\n]] }` },
  { name: "markdown", variant: "Links as plain text", page: "text", node: w("markdown", { text: kitchenNotes, links: false }), lua: `ui.markdown { links = false, text = [[\n${kitchenNotes}\n]] }` },
  { name: "markdown", variant: "Bigger, for across the room", page: "text", node: w("markdown", { text: kitchenNotes, links: false, font_size: "large" }), lua: `ui.markdown { links = false, font_size = "large", text = [[\n${kitchenNotes}\n]] }` },

  // Lists and badges

  // Toggles
  { name: "toggle", page: "toggles", node: w("group", { direction: "column", gap: 4 }, [
    w("toggle", { label: "Kitchen lights", icon: "lightbulb", icon_off: "lightbulb-off", on: true, on_change: act("light", { id: "kitchen" }) }),
    w("toggle", { label: "Hallway", sub: "motion sensor", icon: "lightbulb", icon_off: "lightbulb-off", on: false, on_change: act("light", { id: "hall" }) }),
    w("toggle", { label: "Do not disturb", icon: "moon", on: true, tone: "purple", on_change: act("dnd") }),
  ]) },
  { name: "toggle", variant: "Slide", page: "toggles", node: w("toggle", { label: "Slide to unlock", style: "slide", icon: "lock-open", on: false, on_change: act("door") }) },
  { name: "toggle", variant: "Upright slides", page: "toggles", node: w("group", { direction: "row", gap: 6 }, [
    w("toggle", { label: "Porch", style: "slide", orientation: "vertical", icon: "lamp", on: false, on_change: act("porch") }),
    w("toggle", { label: "Garage", style: "slide", orientation: "vertical", icon: "warehouse", on: true, on_change: act("garage") }),
  ]) },
  { name: "toggle", variant: "Tiles", page: "toggles", node: w("group", { direction: "row", gap: 4 }, [
    w("toggle", { label: "Fan", style: "tile", icon: "fan", sub: "Bedroom", on: true, on_change: act("fan") }),
    w("toggle", { label: "Front door", style: "tile", icon: "lock", sub: "Locked", on: false, on_change: act("lock") }),
    w("toggle", { label: "Sprinklers", style: "tile", icon: "droplets", sub: "Zone 2", on: true, tone: "accent", on_change: act("zone", { id: 2 }) }),
  ]) },

  // Sliders and choices
  { name: "slider", page: "sliders", node: w("group", { direction: "row", gap: 6 }, [
    w("slider", { label: "Brightness", icon: "sun", value: 60, unit: "%", orientation: "vertical", on_change: act("dim", { id: "kitchen" }) }),
    w("slider", { label: "Volume", icon: "volume-2", value: 35, orientation: "vertical", on_change: act("volume") }),
  ]) },
  { name: "slider", variant: "Horizontal", page: "sliders", node: w("slider", { label: "Thermostat", icon: "thermometer", min: 60, max: 80, value: 68, unit: "°", on_change: act("thermostat") }) },
  { name: "slider", variant: "Stepped", page: "sliders", node: w("slider", { label: "Fan speed", icon: "fan", min: 0, max: 5, step: 1, value: 2, on_change: act("fan_speed") }) },
  { name: "choice", page: "sliders", node: w("choice", { label: "Scene", value: "Day", options: ["Day", { value: "movie", label: "Movie night" }, "Off"], on_change: act("scene") }) },
  { name: "choice", variant: "Modes", page: "sliders", node: w("choice", { label: "Heat pump", value: "auto", options: [{ value: "heat", label: "Heat" }, { value: "cool", label: "Cool" }, { value: "auto", label: "Auto" }, { value: "off", label: "Off" }], on_change: act("hvac_mode") }) },

  // Buttons
  { name: "button", page: "buttons", node: w("button", { label: "Movie night", icon: "clapperboard", on_tap: act("scene", { name: "movie" }) }) },
  { name: "button", variant: "A row of actions", page: "buttons", node: w("group", { direction: "row", gap: 3 }, [
    w("button", { label: "Refresh", icon: "refresh-cw", on_tap: act("refresh") }),
    w("button", { label: "Snooze", icon: "alarm-clock-off", on_tap: act("snooze", { minutes: 10 }) }),
    w("button", { label: "All off", icon: "power", on_tap: act("all_off") }),
  ]) },

  // Media
  { name: "image", page: "buttons", node: w("image", { data: SAMPLE_PNG, type: "image/png", alt: "The garden at dawn", fit: "cover" }), height: 260,
    lua: `local picture = openrouter.image(ctx, "A watercolor of the garden at dawn")  -- in fetch\n\nui.image { data = state.picture.data, type = state.picture.type, alt = "The garden at dawn" }\n-- or: ui.image { src = "https://example.com/garden.jpg", alt = "The garden" }` },
  { name: "audio", page: "buttons", node: w("audio", { data: SAMPLE_WAV, type: "audio/wav", label: "Next meeting" }), height: 140,
    lua: `local clip = openrouter.speak(ctx, "Your 3pm is in ten minutes")  -- in fetch\n\nui.audio { data = state.clip.data, type = state.clip.type, label = "Next meeting", autoplay = true }` },

  // Titles
  { name: "title", page: "titles", node: w("title", { text: "Charts", sub: "2 of 10" }) },
  { name: "title", variant: "Centered, with an icon", page: "titles", node: w("title", { text: "Garden", sub: "3 zones · next run 6:00", icon: "sprout", align: "center" }) },
  { name: "title", variant: "Details beside", page: "titles", node: w("title", { text: "Status", sub: "all systems normal", details: "beside", size: "medium" }) },
  { name: "title", variant: "Right-aligned, details beside", page: "titles", node: w("title", { text: "Today", sub: "Saturday", align: "right", details: "beside", size: "medium" }) },
  { name: "list", page: "titles", node: w("list", { empty: "Nothing waiting" }, [
    w("row", { title: "#incident-412", meta: "3 new", badge: 3, on_tap: act("open", { channel: "incident-412" }) }),
    w("row", { title: "#deploys", meta: "build 1.8.2 is out", badge: 1 }),
    w("row", { title: "#random", meta: "quiet" }),
  ]) },
  { name: "list", variant: "Empty", page: "titles", node: w("list", { empty: "Inbox zero" }) },
  { name: "badge", page: "titles", node: w("group", { direction: "row", gap: 2 }, [w("badge", { text: "live", tone: "good" }), w("badge", { text: 3, tone: "warn" }), w("badge", { text: "down", tone: "bad" }), w("badge", { text: "idle", tone: "muted" })]) },
  { name: "icon", page: "titles", node: w("group", { direction: "row", gap: 4 }, [w("icon", { name: "sun", size: 28 }), w("icon", { name: "cloud-rain", size: 28 }), w("icon", { name: "bell", size: 28 }), w("icon", { name: "lightbulb", size: 28 }), w("icon", { name: "thermometer", size: 28 }), w("icon", { name: "door-open", size: 28 }), w("icon", { name: "lock", size: 28 }), w("icon", { name: "fan", size: 28 })]) },

  // Time and layout
  { name: "clock", page: "time", node: w("clock", { tz: "Europe/London", label: "London", date: "ddd, MMM D" }) },
  { name: "clock", variant: "Analog", page: "time", node: w("clock", { tz: "Asia/Tokyo", label: "Tokyo", style: "analog" }), rows: 2 },
  { name: "clock", variant: "Seconds and 12-hour time", page: "time", node: w("clock", { tz: "America/Los_Angeles", label: "Los Angeles", seconds: true, format: "h:mm:ss a" }) },
  { name: "clock", variant: "Flip digits", page: "time", node: w("clock", { tz: "America/New_York", label: "New York", seconds: true, style: "flip" }) },
  { name: "group", page: "time", node: w("group", { direction: "column", gap: 3 }, [
    w("group", { direction: "row", gap: 6 }, [w("stat", { value: "1.12", label: "Load", icon: "activity" }), w("stat", { value: "23d", label: "Uptime", icon: "timer" })]),
    w("line", { points: cpu, unit: "%", min: 0, max: 100 }),
  ]) },

  // Countdowns and agendas (times are relative to when the page loads, so they always count down)
  { name: "timer", page: "countdowns", node: w("timer", { label: "Quick timer", duration: 15, flash_at: [10, 5, 0] }), rows: 2 },
  { name: "countdown", page: "countdowns", node: w("countdown", { at: SOON + 10 * 60, label: "Standup", icon: "users", sub: "Zoom" }),
    lua: `ui.countdown { at = "2026-10-19T17:00:00-04:00", label = "Standup", icon = "users", sub = "Zoom" }` },
  { name: "countdown", variant: "Happening now", page: "countdowns", node: w("countdown", { at: SOON - 5 * 60, end: SOON + 25 * 60, label: "Design review", icon: "presentation" }),
    lua: `ui.countdown { at = meeting.start, ["end"] = meeting["end"], label = "Design review", icon = "presentation" }` },
  { name: "countdown", variant: "Timer", page: "countdowns", node: w("countdown", { at: SOON + 9 * 60 + 5, style: "timer", label: "Tea", icon: "coffee", time: false }),
    lua: `ui.countdown { at = ctx.now() + 545, style = "timer", label = "Tea", icon = "coffee", time = false }` },
  { name: "countdown", variant: "As a calendar row", page: "countdowns", node: w("countdown", { at: SOON + 45 * 60, end: SOON + 75 * 60, label: "1:1 with Sam", style: "event" }),
    lua: `ui.countdown { at = start, ["end"] = finish, label = "1:1 with Sam", style = "event" }` },
  { name: "agenda", page: "countdowns", node: w("agenda", { events: [
    { title: "Standup", at: SOON + 12 * 60, end: SOON + 27 * 60, icon: "users" },
    { title: "Design review", at: SOON + 90 * 60, end: SOON + 150 * 60 },
    { title: "1:1 with Sam", at: SOON + 210 * 60, end: SOON + 240 * 60 },
    { title: "Deploy window", at: SOON + 300 * 60 },
  ] }), rows: 3,
    lua: `ui.agenda { events = state.events, count = 4 }  -- { title, at, end?, icon?, sub? }, any order` },
];

// What each widget is and its options, shown with its first example.
export const META: Record<string, { summary: string; options: [string, string][] }> = {
  "title": {
    "summary": "A heading for a page or a group of panels, with no panel behind it. Themes can use the same thing as <Title> from @dashboard/layout.",
    "options": [
      ["text, sub", "the title, and details"],
      ["align", "`left` (default), `center` or `right`"],
      ["details", "`below` (default), or `beside`: to the right of a left-aligned title, to the left of a right-aligned one"],
      ["icon", "a Lucide icon before the title"],
      ["size", "`small`, `medium` or `large` (default)"]
    ]
  },
  "stat": {
    "summary": "One figure with a label, a smaller line under it and an optional icon.",
    "options": [
      [
        "value",
        "the figure, as text"
      ],
      [
        "label",
        "what it is"
      ],
      [
        "sub",
        "a smaller line underneath"
      ],
      [
        "icon",
        "a Lucide icon name"
      ]
    ]
  },
  "gauge": {
    "summary": "A half-circle meter. Its color changes as the value passes each stop.",
    "options": [
      [
        "value, max",
        "the reading and the full scale (default 100)"
      ],
      [
        "unit, label, sub, icon",
        "text around the figure"
      ],
      [
        "stops",
        "`{ [75] = \"yellow\", [90] = \"red\" }`: the color from each threshold up; names map to theme tones, anything else is a CSS color"
      ],
      [
        "tone",
        "the color below the first stop (default the theme accent)"
      ],
      [
        "big",
        "`true` to fill the whole panel; without it the gauge is a compact inline meter"
      ]
    ]
  },
  "face": {
    "summary": "A little agent face that can look pleased, puzzled or alarmed, with a line under it. Push it a script and it plays the steps in order.",
    "options": [
      ["mood", "`idle`, `happy`, `wink`, `thinking`, `alert` or `sleepy`"],
      ["say, label", "a line under the face, and whose face it is"],
      ["tone", "its color (default the accent; `alert` turns yellow by itself)"],
      ["attention", "bob and light the antenna until someone looks"],
      ["script, loop", "`{ mood, say, hold }` steps, each held for `hold` seconds (default 2.5); `loop` starts over at the end"]
    ]
  },
  "table": {
    "summary": "Rows of values under their column headings. Numeric columns line up on the right by themselves, and a column can draw each number as a bar behind its value.",
    "options": [
      ["columns", "`{ key, label, align, width, unit, tone }` per column, or a plain string for a heading that is also the field name"],
      ["rows", "one object per row (keyed by column), or one array per row in column order; without `columns`, an object row's keys become the headings"],
      ["(cells)", "a string or number, or `{ text, value, tone, badge, icon }` for a colored cell, a pill or an icon"],
      ["bar, max", "on a column: fill each cell behind its number, out of `max` (default the column's largest)"],
      ["compact, zebra", "tighter rows; shade every other row"],
      ["empty", "what to show when there are no rows"]
    ]
  },
  "ticker": {
    "summary": "Rows of label, value and change, colored up or down.",
    "options": [
      [
        "items",
        "`{ label, value, delta?, change? }`; `delta` picks the color, `change` is the text shown (else `delta` as a percent)"
      ]
    ]
  },
  "progress": {
    "summary": "A horizontal bar of value out of max. Stops color it by how full it is, so a balance can turn yellow, then red, as it runs down.",
    "options": [
      [
        "value, max",
        "how full (max defaults to 100)"
      ],
      [
        "label, text",
        "a label, and text on the right"
      ],
      [
        "stops",
        "`{ [0] = \"red\", [10] = \"yellow\", [25] = \"green\" }`: the color from each percent up"
      ],
      [
        "tone",
        "the color without stops (default the theme accent)"
      ]
    ]
  },
  "line": {
    "summary": "A sparkline over a list of numbers, oldest first, with the latest value as text.",
    "options": [
      [
        "points",
        "numbers, oldest first"
      ],
      [
        "label, unit",
        "text for the latest value"
      ],
      [
        "min, max",
        "fix the scale (default: fit the data)"
      ],
      [
        "tone",
        "`accent`, `good`, `warn` or `bad`"
      ],
      [
        "height",
        "in em (default 3.5), or `\"fill\"` for the whole panel"
      ]
    ]
  },
  "bar": {
    "summary": "Vertical bars with labels and values underneath.",
    "options": [
      [
        "items",
        "`{ label, value }`"
      ],
      [
        "label, unit",
        "a caption and the unit after each value"
      ]
    ]
  },
  "donut": {
    "summary": "Parts of a whole, with a legend and a figure in the middle.",
    "options": [
      [
        "items",
        "`{ label, value }`"
      ],
      [
        "center",
        "text in the hole"
      ],
      [
        "label",
        "a caption"
      ]
    ]
  },
  "list": {
    "summary": "Tappable rows. A row's `on_tap` runs one of the module's commands.",
    "options": [
      [
        "(children)",
        "`ui.row`s, as array entries or `children`"
      ],
      [
        "items",
        "`{ title, meta, badge }` rows, for callers that can't nest widgets (a pushed screen's `<List items={…} />`)"
      ],
      [
        "empty",
        "shown when there are no rows"
      ],
      [
        "row: title, meta, badge",
        "the row's text and a count"
      ],
      [
        "row: on_tap",
        "`cmd(\"name\", args)`: runs that command when tapped"
      ]
    ]
  },
  "text": {
    "summary": "Short markdown for digests: bold, italics, inline code, lists and small headings. For anything richer, use ui.markdown.",
    "options": [
      [
        "text",
        "markdown"
      ]
    ]
  },
  "markdown": {
    "summary": "Full markdown for a rich tile: headings, links, task lists, tables, code blocks, quotes and images. Raw HTML is never rendered.",
    "options": [
      [
        "text",
        "markdown, GitHub-flavoured"
      ],
      [
        "links",
        "`false` renders links as plain text, for screens that must never navigate away (default: links open in a new tab)"
      ],
      [
        "font_size",
        "scales the whole block, headings and code with it: a multiple of the panel's text (0.5 to 4), or `small`, `normal`, `large`, `huge`"
      ]
    ]
  },
  "button": {
    "summary": "Runs one of the module's commands when tapped: refresh, run a scene, snooze. Shows the command's error if it fails.",
    "options": [
      [
        "label, icon",
        "text and a Lucide icon"
      ],
      [
        "on_tap",
        "`cmd(\"name\", args)`: the command it runs"
      ]
    ]
  },
  "toggle": {
    "summary": "On or off, iOS style: a switch in a row, a pill to slide (upright like a wall switch), or a Control Center tile. Flips at once; goes back and says why if the command fails.",
    "options": [
      [
        "on",
        "the current state, from the module"
      ],
      [
        "on_change",
        "`cmd(\"name\", args)`: runs with `value = true` or `false` added to args"
      ],
      [
        "label, sub",
        "text"
      ],
      [
        "icon, icon_off",
        "a Lucide icon, and one for while it's off"
      ],
      [
        "style",
        "`switch` (default), `slide` or `tile`"
      ],
      [
        "orientation",
        "for `slide`: `horizontal` (default) or `vertical`"
      ],
      [
        "tone",
        "the on color (default `good`, green)"
      ]
    ]
  },
  "slider": {
    "summary": "A Control Center slider: a fat track that fills as you drag, horizontal or upright. Sends the value once, when let go.",
    "options": [
      [
        "value, min, max, step",
        "the current value (from the module) and its range (default 0 to 100, step 1)"
      ],
      [
        "on_change",
        "`cmd(\"name\", args)`: runs with `value` added, once you let go"
      ],
      [
        "label, unit, icon",
        "text, a unit after the value, and a Lucide icon on the track"
      ],
      [
        "orientation",
        "`horizontal` (default) or `vertical`"
      ]
    ]
  },
  "choice": {
    "summary": "Pick one of a few options: a scene, a mode. The current one is highlighted; tapping another runs the command.",
    "options": [
      [
        "options",
        "strings, or `{ value, label }`"
      ],
      [
        "value",
        "the current option, from the module"
      ],
      [
        "on_change",
        "`cmd(\"name\", args)`: runs with `value` added"
      ],
      [
        "label",
        "a caption"
      ]
    ]
  },
  "image": {
    "summary": "An image, inline as base64 (`data`) or from a URL (`src`). Pairs with openrouter.image() for generated pictures.",
    "options": [
      [
        "data, type",
        "base64 image data and its type (default image/png); a full data: URL works too"
      ],
      [
        "src",
        "an image URL, instead of data"
      ],
      [
        "alt",
        "what the image shows"
      ],
      [
        "fit",
        "`contain` (default) or `cover`"
      ]
    ]
  },
  "audio": {
    "summary": "A clip with a play button, inline as base64 or from a URL. With autoplay, each new clip plays as it arrives: an announcement.",
    "options": [
      [
        "data, type",
        "base64 audio and its type (default audio/mpeg); a full data: URL works too"
      ],
      [
        "src",
        "an audio URL, instead of data"
      ],
      [
        "label",
        "shown beside the button"
      ],
      [
        "autoplay",
        "`true` plays each new clip as it arrives (not the one already there when the page loads)"
      ]
    ]
  },
  "badge": {
    "summary": "A small count or label in a tone.",
    "options": [
      [
        "text",
        "a string or number"
      ],
      [
        "tone",
        "`good`, `warn`, `bad` or `muted`"
      ]
    ]
  },
  "icon": {
    "summary": "A Lucide icon by name, sized in pixels and colored like the text around it.",
    "options": [
      [
        "name",
        "any Lucide icon name (lucide.dev/icons), such as \"cloud-rain\" or \"door-open\""
      ],
      [
        "size",
        "in px (default 20)"
      ]
    ]
  },
  "countdown": {
    "summary": "Time until something, counting down in the browser: \"in 10m\", then \"now · 20m left\" (with an end), then \"ended\". Yellow inside 10 minutes, red inside 2.",
    "options": [
      ["at", "when it starts: ISO 8601 or unix seconds"],
      ["end", "when it ends (optional)"],
      ["label", "what it is"],
      ["sub", "a line under the time"],
      ["icon", "a Lucide icon beside the label"],
      ["style", "`countdown` (large, default), `timer` (\"9:59\") or `event` (a calendar row)"],
      ["seconds", "include seconds (always shown under a minute)"],
      ["time", "show the clock time it starts (default true)"],
      ["tz", "time zone for the clock time (default the screen's)"],
      ["warn_at, bad_at", "minutes left when it turns yellow, then red (10, 2)"]
    ]
  },
  "agenda": {
    "summary": "What's next from a list of events: the next one counting down large, the following ones as calendar rows. Rolls on by itself as each ends.",
    "options": [
      ["events", "`{ title, at, end?, icon?, sub? }`, in any order"],
      ["count", "how many to show (default 4)"],
      ["tz", "time zone for clock times"],
      ["seconds", "include seconds in the countdown"],
      ["empty", "what to say when nothing is coming up"]
    ]
  },
  "timer": {
    "summary": "A local countdown with a configured duration, start and pause, timed flashes, and an optional finish chime.",
    "options": [
      ["label", "timer caption"],
      ["duration", "initial duration in seconds (default 300)"],
      ["autostart", "start without pressing the button (default false)"],
      ["flash_at", "seconds remaining at which to flash (default 60, 10, 0); an empty list turns off flashes"],
      ["sound", "play a chime at zero (default true)"]
    ]
  },
  "clock": {
    "summary": "A clock that ticks in the browser, with digital, analog or flip digits, in any time zone.",
    "options": [
      [
        "tz",
        "an IANA time zone"
      ],
      [
        "label",
        "a caption"
      ],
      [
        "style",
        "`digital`, `analog` or `flip`"
      ],
      [
        "seconds",
        "`true` to show seconds"
      ],
      [
        "format",
        "e.g. `h:mm a`"
      ],
      [
        "date",
        "`true`, or a format like `dddd, MMMM D`"
      ]
    ]
  },
  "group": {
    "summary": "Stacks other widgets in a row or a column. Most views are a group at the top.",
    "options": [
      [
        "direction",
        "`column` (default) or `row`"
      ],
      [
        "gap",
        "space between children, in quarter-rem steps"
      ],
      [
        "(children)",
        "any widgets, as array entries or `children`"
      ]
    ]
  }
};
