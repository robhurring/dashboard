---@type Module
return {
  name = "timer",
  title = "Timer",
  icon = "timer",
  config = { duration = 300, flash_at = { 60, 10, 0 }, sound = true, label = "Timer", autostart = false },
  -- A slot fetches this once; the countdown itself runs in the browser.
  fetch = function() return {} end,
  view = function(_, config)
    return ui.timer {
      duration = config.duration,
      flash_at = config.flash_at,
      sound = config.sound,
      label = config.label,
      autostart = config.autostart,
    }
  end,
}
