# dashboard — development task runner

set positional-arguments

# Tools installed with `cargo install` live here; Homebrew's cargo does not put it on PATH.

export PATH := env_var('HOME') + "/.cargo/bin:" + env_var('PATH')

# List all available tasks
default:
    @just --list

# ─── Dev Environment ─────────────────────────────────────────────────────────

# Install dependencies and dev tools, create .env and local/, start Redis (safe to re-run)
setup:
    #!/usr/bin/env bash
    set -euo pipefail
    need() { command -v "$1" >/dev/null || { echo "missing: $1 ($2)" >&2; exit 1; }; }
    need cargo "install rustup from https://rustup.rs"
    need node "install Node 22 or newer"
    need docker "install Docker Desktop"

    cargo fetch
    (cd web && npm install)
    [[ -f .env ]] || { cp .env.example .env; echo "created .env from .env.example; add your API keys"; }
    # Private extensions: clone LOCAL_REPO into local/ the first time, else start it from local.example/
    # (see docs/extending.md).
    local_repo="${LOCAL_REPO:-$(grep -E '^LOCAL_REPO=' .env 2>/dev/null | tail -1 | cut -d= -f2- || true)}"
    if [[ ! -e local ]]; then
      if [[ -n "$local_repo" ]]; then
        git clone "$local_repo" local
      else
        cp -R local.example local
        echo "created local/ from local.example/ for your own modules and themes; see local/README.md"
      fi
    fi
    if [[ -f docker-compose.yml ]]; then docker compose up -d redis; fi
    # Development tools, installed with cargo so no other package manager is needed:
    #   ultraman   Procfile runner used by `just dev` for colored per-process logs
    #   watchexec  restarts the Rust server when a .rs file is saved
    ultraman --version >/dev/null 2>&1 || cargo install --locked ultraman
    command -v watchexec >/dev/null || cargo install --locked watchexec-cli
    echo "setup complete"

# `just dev [-o|--open]`: the Rust server is on 4000, Vite on 5173; both reload on save and
# both logs show. -o opens the dashboard in a browser once it's up.
# Run Redis, the Rust server and Vite with live reload
dev *args:
    #!/usr/bin/env bash
    set -euo pipefail
    open_browser=false
    for arg in "$@"; do
      case "$arg" in
        -o|--open) open_browser=true ;;
        *) echo "usage: just dev [-o|--open]" >&2; exit 2 ;;
      esac
    done

    # Redis: skip Docker when something already answers on the dev port (and so a wedged Docker Desktop
    # can't hang startup); otherwise start the compose service, giving up after a minute.
    if nc -z -w 2 127.0.0.1 6380 2>/dev/null; then
      echo "redis: already up on 6380"
    elif ! $(command -v timeout >/dev/null && echo "timeout 60") docker compose up -d redis; then
      echo "just dev: couldn't start Redis with Docker (is Docker Desktop running and responsive?)" >&2
      exit 1
    fi
    [[ -f .env ]] || cp .env.example .env
    # The repo's .env wins over anything already exported in your shell (a key in ~/.zshrc, say): load it
    # here, before the process runner, which would otherwise only fill in what the shell hasn't set.
    set -a; . ./.env; set +a

    # Procfile runners start commands through the login shell, whose init can reorder PATH and pick a
    # different node. Pin the one this shell resolves so the web process uses it too.
    export DASHBOARD_NODE_DIR="$(dirname "$(command -v node)")"

    # --open: wait (in the background, up to two minutes) for Vite to answer, then open it.
    if $open_browser; then
      (
        url="http://localhost:5173"
        for _ in $(seq 1 120); do
          if curl -s -o /dev/null "$url"; then
            if command -v open >/dev/null; then open "$url"; elif command -v xdg-open >/dev/null; then xdg-open "$url" >/dev/null 2>&1; fi
            exit 0
          fi
          sleep 1
        done
      ) &
    fi

    # Procfile.dev runs both processes with prefixed, interleaved logs. foreman/overmind read .env themselves.
    # `command -v` is not enough: rbenv shims exist even when the gem is missing from the active Ruby.
    if overmind --version >/dev/null 2>&1; then
      exec overmind start -f Procfile.dev
    elif ultraman --version >/dev/null 2>&1; then      # cargo install ultraman
      exec ultraman start -f Procfile.dev -e .env
    elif foreman version >/dev/null 2>&1; then
      exec foreman start -f Procfile.dev -e .env
    fi

    # Fallback without a Procfile runner: same processes, prefixed by hand. bash 3.2 compatible.
    set -a; . ./.env; set +a
    export PORT="${PORT:-4000}" REDIS_URL="${REDIS_URL:-redis://127.0.0.1:6380}" REDIS_PREFIX="${REDIS_PREFIX:-dev:}"
    # Everything started here shares this script's process group, so one signal to the group stops it all.
    cleanup() { trap - EXIT INT TERM; kill 0 2>/dev/null; wait 2>/dev/null || true; }
    trap cleanup EXIT INT TERM
    scripts/dev-server.sh 2>&1 | sed -u 's/^/[server] /' &
    (cd web && npm run dev -- --clearScreen false 2>&1 | sed -u 's/^/[web]    /') &
    echo "dashboard: http://localhost:5173"
    wait

# `just hook` lists every hook; `just hook <instance>[/<hook>]` shows a hook's contract;
# `just hook <instance>/<hook> <file|->` posts a JSON payload. `just hook --help` has the settings.
# List, describe and post to the server's hooks
hook *args:
    @scripts/hook.sh "$@"

# Uses the installed Google Chrome; each page in demo mode, plus the banner.
# Regenerate docs/images
screenshots:
    node web/scripts/screenshots.mjs

# ─── Build & Test ────────────────────────────────────────────────────────────

# target/ is held under DASHBOARD_TARGET_CAP gigabytes (default 6, 0 = no cap): over it, the
# debug tree and then the release tree are deleted before cargo runs (see scripts/cap-target.sh).
# Build the frontend and the release binary
build:
    cd web && npm run build
    scripts/cap-target.sh
    cargo build --release -p dashboard
    @echo "built target/release/dashboard and web/dist"

# The next build, dev or test run compiles everything again from scratch (a few minutes).
# Delete target/ (every Rust build tree) and report the space freed
clean:
    #!/usr/bin/env bash
    set -euo pipefail
    [[ -d target ]] || { echo "target/ is already gone"; exit 0; }
    size="$(du -sh target | cut -f1 | tr -d ' ')"
    rm -rf target
    echo "removed target/ ($size freed)"

# Build the Docker image (dashboard:local)
build-docker:
    docker build -t dashboard:local .

# Run the production build locally on $PORT (default 5000)
run: build
    #!/usr/bin/env bash
    set -euo pipefail
    set -a; [[ -f .env ]] && . ./.env; set +a
    export PORT="${PORT:-5000}" STATIC_DIR=web/dist MODULES_DIR=modules APPLICATION_FILE=application.lua
    exec target/release/dashboard

# Build the Docker image and run it on $PORT (default 5000)
run-docker: build-docker
    docker run --rm -p "${PORT:-5000}:5000" --env-file .env -e PORT=5000 -e REDIS_URL="${REDIS_URL:-redis://host.docker.internal:6380}" dashboard:local

# Includes local/'s tests; fails if the generated protocol types drift.
# Run the Rust and frontend tests
test:
    #!/usr/bin/env bash
    set -euo pipefail
    export TEST_REDIS_URL="${TEST_REDIS_URL:-redis://127.0.0.1:6380}"
    # Private extensions can carry Rust tests in local/tests; link them in (gitignored) so cargo runs them too.
    rm -f server/tests/local_*.rs
    if [[ -d local/tests ]]; then
      for t in local/tests/*.rs; do [[ -e "$t" ]] && ln -s "../../$t" "server/tests/local_$(basename "$t")"; done
    fi
    cargo test --workspace
    if [[ -d web/src/protocol ]] && ! git diff --quiet -- web/src/protocol web/src/serde_json; then
      echo "generated protocol types changed; commit web/src/protocol and web/src/serde_json" >&2
      exit 1
    fi
    (cd web && npx vitest run)
    bash pi/display.test.sh

# ─── Deploy ──────────────────────────────────────────────────────────────────

# `just deploy [staging|prod]`: staging by default; prod asks first. Private extensions ship
# too. DEPLOY_DRY_RUN=1 lists what would ship without pushing (`just deploy --help`).
# Deploy the current commit to Dokku
deploy *args:
    @scripts/deploy.sh "$@"

# `just logs [staging|prod]`: LOG_LINES lines first (default 100).
# Tail the deployed app's logs
logs *args:
    @scripts/logs.sh "$@"

# `just pi <setup|push|pull|restart>`; PI_HOST in .env names the Pi (`just pi --help`).
# Manage the kiosk Pi over ssh
pi *args:
    @scripts/pi.sh "$@"
