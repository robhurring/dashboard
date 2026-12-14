# Raspberry Pi kiosk

How to turn a Raspberry Pi and a touch display into a wall screen that boots straight into the
dashboard, full-screen, with no keyboard or mouse. Everything the Pi needs lives in `pi/`, and
`just pi` applies it over ssh from your computer. Setup is idempotent: run it again any time and it
only changes what has drifted.

The dashboard itself runs elsewhere (a server, a homelab box, a Dokku host); the Pi only shows it.

## What you need

| Part | Tested with | Notes |
|---|---|---|
| Board | Raspberry Pi 5 (and earlier, a 3 Model B+) | Any Pi that runs the desktop image works; a 4 or 5 is snappier. |
| Display | Raspberry Pi Touch Display 2, 7" | A portrait panel (720x1280 on `DSI-1`) turned landscape. Other displays: see [Other displays](#other-displays). |
| Power | the official supply for the board (27 W USB-C for a Pi 5) | A weak supply or long cable throttles the CPU and makes touch laggy. |
| Sound | optional: a USB or Bluetooth speaker, or a USB speakerphone | Only for announcements (`ui.audio` with `autoplay`). A Pi 5 has no headphone jack; earlier models do. |
| SD card | 16 GB or more | |

No keyboard or mouse is needed once it's set up.

## 1. Flash the SD card

Use Raspberry Pi Imager and pick **Raspberry Pi OS (64-bit) with desktop**, Bookworm or newer. The
desktop image matters: the kiosk runs inside the labwc Wayland session it ships with.

In the imager's settings, before writing:

- **Hostname**, for example `dashboard-kiosk`
- **User and password**, for example `admin`
- **Wi-Fi**, unless the Pi is on Ethernet
- **SSH** on, with public-key authentication and your public key pasted in

Put the card in, power on, and give it a few minutes for the first boot.

## 2. Reach it over ssh

`just pi` connects to whatever ssh host `PI_HOST` names: `admin@dashboard-kiosk.local` works, or an
alias in `~/.ssh/config` on your computer. The examples here use an alias called `pi`:

```
Host pi
  HostName dashboard-kiosk.local
  User admin
  IdentityFile ~/.ssh/id_ed25519
```

Check it with `ssh pi hostname`. If `.local` names are unreliable on your network, put the Pi's IP
address in `HostName` instead (a DHCP reservation keeps it stable).

## 3. Tell it what to open

In the repo's `.env`:

```sh
DASHBOARD_HOST=dashboard.example.com   # the address the kiosk opens, as http://<host>
DASHBOARD_IP=192.168.1.10              # optional: pin that name to this IP in the Pi's /etc/hosts
PI_HOST=pi                             # the Pi's ssh host: an alias, or user@host
```

To open something other than the front page, set `DASHBOARD_URL` to the whole address, for example
`DASHBOARD_URL=http://dashboard.example.com/?page=work-screen` to start on one page of the theme.

Display power settings (dimming and sleeping on a schedule) also go in `.env`: see
[Display power](#display-power).

`DASHBOARD_IP` is for when your local DNS doesn't know the dashboard's name, or knows only its
public address. With it set, the Pi always reaches the dashboard directly on your network.

## 4. Run setup

```sh
just pi setup
ssh pi sudo reboot
```

Setup copies `pi/` to the Pi and runs `pi/setup.sh` there. It:

1. installs Chromium and the few packages the kiosk uses, if missing;
2. pins `DASHBOARD_HOST` to `DASHBOARD_IP`, when set, in `/etc/hosts` and in cloud-init's template
   for it (cloud-init rewrites `/etc/hosts` on every boot, so the template is what makes it stick);
3. turns on desktop autologin for the Pi's user;
4. turns off screen blanking;
5. writes `~/.config/dashboard-kiosk.env` with the URL to open, and installs the kiosk files below.

After the reboot, Chromium should come up full-screen on the dashboard. If the picture is sideways or
touches land in the wrong place, see [Other displays](#other-displays).

## Display power

The kiosk can dim its backlight or switch the panel off when nobody is using it. There are two states,
each active during cron ranges you choose. A touch always brings the screen back to full brightness.

| Setting | Example | |
|---|---|---|
| `KIOSK_DIM_WHEN` | `"* 8-18 * * 1-5"` | when idle means dim: here Monday to Friday, 08:00 to 18:59 |
| `KIOSK_DIM_AFTER` | `10` | idle minutes before dimming |
| `KIOSK_DIM_LEVEL` | `15` | the dimmed backlight, as a percent of full |
| `KIOSK_SLEEP_WHEN` | `"* 0-7,19-23 * * 1-5; * * * * 0,6"` | when idle means the panel turns off: here nights, plus all weekend |
| `KIOSK_SLEEP_AFTER` | `5` | idle minutes before the panel turns off |

Ranges are cron expressions (`minute hour day-of-month month day-of-week`, with `*`, `,`, `-` and `/`;
Sunday is 0 or 7). Separate several with `;`. Where both states' ranges match, sleep wins; outside both,
the screen stays bright. Put the settings in `.env` and run `just pi push && just pi restart`.

Only the display changes. The browser keeps running and stays connected, so the dashboard is current
the moment the screen wakes. Turning the panel off with its backlight at zero is the Pi's low-power
state for a display; the Pi itself has no suspend.

Under the hood, `swayidle` tracks idle time in the desktop session and `pi/display.sh` sets the
backlight (`/sys/class/backlight`) and the panel (`wlopm`).

## Day to day

| Command | Does |
|---|---|
| `just pi setup` | the full setup above; safe to re-run |
| `just pi push` | copies the kiosk files to the Pi without restarting anything |
| `just pi restart` | relaunches the kiosk browser, no reboot |
| `just pi pull` | copies the files from the Pi back into `pi/`, after tweaking them on the Pi |

New dashboard builds need nothing on the Pi: every open screen reloads itself when a new version
ships.

## The kiosk files

The files in `pi/` are the source of truth. Edit them in the repo, then `just pi push`.

| Repo file | Installed at | Purpose |
|---|---|---|
| `pi/kiosk.sh` | `~/kiosk.sh` | launches Chromium in kiosk mode on `DASHBOARD_URL`, plus display power |
| `pi/display.sh` | `~/display.sh` | dims the backlight or turns the panel off, per the display power settings |
| `pi/kiosk.desktop` | `~/.config/autostart/kiosk.desktop` | runs `kiosk.sh` when the desktop session starts |
| `pi/kanshi.config` | `~/.config/kanshi/config` | display layout: which output, its mode and its rotation |
| `pi/labwc-rc.xml` | `~/.config/labwc/rc.xml` | maps the touchscreen to the display, so touch follows the rotation |

Chromium flags in `kiosk.sh` worth knowing:

- `--kiosk --incognito --noerrdialogs --disable-infobars`: full-screen, no prompts or restore bars.
- `--touch-events=enabled`: treat the display as a touch device.
- `--unsafely-treat-insecure-origin-as-secure=<url>`: the dashboard is usually plain HTTP on the
  LAN, and this keeps browser features working that would otherwise need HTTPS.
- `--password-store=basic`: no keyring prompt on first launch.
- `--autoplay-policy=no-user-gesture-required`: panels can play announcements (`ui.audio` with
  `autoplay`) without a tap first. The Pi needs a speaker for them: a USB or Bluetooth one, or HDMI audio.

## Other displays

The shipped `kanshi.config` and `labwc-rc.xml` are for the Touch Display 2: a portrait panel on
`DSI-1`, rotated 270 degrees, with its Goodix touch controller mapped to it. For another display,
find its output name, mode and touch device on the Pi:

```sh
ssh pi 'WAYLAND_DISPLAY=wayland-0 XDG_RUNTIME_DIR=/run/user/$(id -u) wlr-randr'
ssh pi 'libinput list-devices | grep -A1 -i touch'
```

Then set the output, mode and `transform` (0, 90, 180 or 270) in `pi/kanshi.config`, and the touch
device's name and output in `pi/labwc-rc.xml`. Change rotation in both files together, or touches land
in the wrong place. `just pi push && just pi restart` applies them; a reboot makes sure.

An HDMI monitor in landscape usually needs neither file: delete the profile from `kanshi.config` and
the touch mapping from `labwc-rc.xml`.

## Troubleshooting

**No mouse pointer.** Expected: labwc hides the pointer when input comes from a touchscreen.

**Touch feels laggy.** Check for power throttling first:

```sh
ssh pi 'vcgencmd get_throttled; vcgencmd measure_clock arm'
```

Anything other than `throttled=0x0` means the supply or cable can't keep up, and the CPU slows down to
compensate. A better supply fixes it; no software change will.

**The dashboard's name stops resolving after a reboot.** The hosts entry was only in `/etc/hosts`.
Re-run `just pi setup`, which also writes it to cloud-init's template.

**Chromium doesn't start after login.**

```sh
ssh pi 'cat ~/.config/autostart/kiosk.desktop; cat ~/.config/dashboard-kiosk.env; tail -20 ~/.xsession-errors'
```

A missing `dashboard-kiosk.env` means setup hasn't run since the kiosk files changed: run `just pi setup`.

**The screen goes black after a while.** If it's inside `KIOSK_SLEEP_WHEN`, that's display power doing
its job: touch it. Otherwise blanking got switched back on, and `just pi setup` turns it off again.

**`just pi` can't connect, but the Pi is up.** `.local` name lookups can come and go. Use the Pi's IP in
your ssh config's `HostName`.

## What setup doesn't manage

The OS, Wi-Fi, hostname, user and ssh key are set when you flash the card. `/boot/firmware/config.txt`
stays as the imager wrote it; the Touch Display 2 is detected without extra overlays.
