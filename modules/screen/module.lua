local array_mt = getmetatable(json.array({}))
local function object(value)
  return type(value) == "table" and getmetatable(value) ~= array_mt
end

local section_schema = {
  type = "object",
  required = { "data" },
  properties = {
    template = { type = "string", description = "JSX-style dashboard layout. Required on first push. Empty clears the section." },
    data = { type = "object", description = "Values referenced by the template as data" },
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
      description = "Update named sections mounted with <Screen name=… />. Omitted sections stay in place. "
        .. "Each section takes a JSX-style component template and its JSON data.",
      auth = { token = "HOOKS_TOKEN" },
      schema = {
        anyOf = {
          { type = "object", required = { "template", "data" }, properties = section_schema.properties },
          { type = "object", propertyNames = { pattern = "^[a-zA-Z][a-zA-Z0-9_-]{0,63}$" }, additionalProperties = section_schema },
        },
      },
      example = {
        main = {
          template = [[<Column><Title text={data.heading} /><Row><Panel><Stat {...data.unread} /></Panel><Panel><Progress {...data.build} /></Panel></Row></Column>]],
          data = {
            heading = "Work at a glance",
            unread = { label = "Unread", value = 12, icon = "inbox" },
            build = { label = "Build", value = 72, text = "72%" },
          },
        },
      },
      handle = function(ctx, req)
        local body = req.body
        if not object(body) then error("expected an object of named screen sections") end
        local updates = type(body.template) == "string" and { main = body } or body
        local sections = (ctx.state and ctx.state.sections) or {}
        for name, section in pairs(updates) do
          if type(name) ~= "string" or #name > 64 or not name:match("^[a-zA-Z][a-zA-Z0-9_-]*$") then
            error("invalid screen section name")
          end
          if not object(section) or not object(section.data) then
            error("each section needs a data object")
          end
          local template = section.template
          if template == nil and sections[name] then template = sections[name].template end
          if type(template) ~= "string" then error("a new section needs a string template") end
          if template == "" then
            sections[name] = nil
          else
            sections[name] = { template = template, data = section.data }
          end
        end
        if #json.encode(sections) > 64 * 1024 then error("combined screen sections exceed 64 KiB") end
        return { sections = sections }
      end,
    },
  },
}
