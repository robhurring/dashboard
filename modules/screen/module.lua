local array_mt = getmetatable(json.array({}))
local function object(value)
  return type(value) == "table" and getmetatable(value) ~= array_mt
end

local schema = {
  type = "object",
  anyOf = { { required = { "template" } }, { required = { "data" } } },
  additionalProperties = false,
  properties = {
    template = {
      type = "string",
      description = "Nested dashboard layout using tags like Row, Column, Grid, Flow, Tile, Panel, and Title. "
        .. "Bind props with {data.path} or {...data.props}. Required on the first push; omit to reuse it. An empty template clears the panel.",
    },
    data = { type = "object", description = "Replaces the panel's data object. Omit to keep the existing data, or use an empty object to clear it." },
  },
  ["x-dashboard-template"] = {
    syntax = "Nested JSX-style tags with JSON literals, {data.path}, and {...data.props}. No JavaScript execution. Use key for stable sibling identity.",
    reference = "https://github.com/robhurring/dashboard/blob/main/docs/hooks.md#pushed-screens",
    layout = {
      Row = "Horizontal layout: gap, size", Column = "Vertical layout: gap, size",
      Grid = "Named grid: areas, columns, rows, gap", Flow = "Wrapping grid: width, unit, gap",
      Tile = "Flow item: size (small, medium, large), cols, rows", Panel = "Card: size, area, padded",
      Tabs = "Wrap Tab children", Tab = "One tab: title",
    },
    widgets = {
      Agenda = "events ({ title, at, end, sub }), count, tz, seconds, empty",
      Badge = "text, tone (good, bad, warn, muted)", Bar = "items ({ label, value }), label, unit",
      Clock = "label, tz, style (digital, analog, flip), seconds, format, date",
      Countdown = "at, end, label, sub, style (countdown, timer, event), seconds, tz, warn_at, bad_at",
      Donut = "items ({ label, value }), center, label",
      Face = "an agent face: mood (idle, happy, wink, thinking, alert, sleepy), say, label, tone, attention, script ({ mood, say, hold } steps), loop",
      Gauge = "value, max, label, unit, tone (accent, good, warn, bad), warn_at, bad_at, big",
      Icon = "name (a Lucide name), size",
      Line = "points, min, max, unit, height, tone (accent, good, warn, bad)",
      List = "items ({ title, meta, badge }), empty",
      Markdown = "text, links, font_size: a multiple of the panel's text from 0.5 to 4 (1 = unchanged, 2 = twice as tall), or the steps small (0.85), normal (1), large (1.3), huge (1.7)",
      Progress = "value, max, label, text, tone (accent, good, warn, bad)",
      Stat = "label, value, sub, icon",
      Table = "columns ({ key, label, align (left, center, right), width, bar, max, unit, tone }), rows (objects keyed by column, or arrays in column order), cells (a scalar, or { text, value, tone (good, bad, warn, muted, accent), badge, icon }), empty, compact, zebra",
      Ticker = "items ({ label, value, delta, change })",
      Timer = "label, duration (seconds), flash_at (seconds remaining), autostart, sound",
      Title = "text, sub, icon, size (caption, small, medium, large), align (left, center, right), details (below, beside, end)",
    },
    extensions = "Only use custom widgets or named Slots if the screen's theme owner explicitly provides their names and props.",
  },
}

---@type Module
return {
  name = "screen",
  title = "Pushed screen",
  icon = "panels-top-left",
  component = "Screen",

  hooks = {
    push = {
      description = "Publish a layout, update its data, or send both. Any omitted field is kept; the first push needs a template.",
      auth = { token = "HOOKS_TOKEN" },
      schema = schema,
      example = {
        template = [[<Column><Title text={data.heading} /><Row><Panel><Stat {...data.unread} /></Panel><Panel><Progress {...data.build} /></Panel></Row></Column>]],
        data = {
          heading = "Work at a glance",
          unread = { label = "Unread", value = 12, icon = "inbox" },
          build = { label = "Build", value = 72, text = "72%" },
        },
      },
      handle = function(ctx, req)
        local body = req.body
        if not object(body) or (body.template == nil and body.data == nil) then error("expected a template or data") end
        if body.data ~= nil and not object(body.data) then error("expected a data object") end
        for field in pairs(body) do
          if field ~= "template" and field ~= "data" then error("unknown field in screen push") end
        end
        local template = body.template
        if template == nil and ctx.state then template = ctx.state.template end
        if type(template) ~= "string" then error("expected a string template on the first push") end
        local state = { template = template, data = body.data or (ctx.state and ctx.state.data) or {} }
        if #json.encode(state) > 64 * 1024 then error("screen state exceeds 64 KiB") end
        return state
      end,
    },
  },
}
