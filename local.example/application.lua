-- Instances that run whether or not any screen shows them. Screens declare everything else with <Slot>.
-- Declare a push instance here if it should accept updates before a viewer mounts it.
return {
  instances = {
    -- { id = "calendar:everyone", module = "calendar", feeds = "home", poll = "always" },
  },
}
