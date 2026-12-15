#!/usr/bin/env bash
# Installs the snap a Linux packaging run left in release/build, starts it under a virtual display,
# and fails unless the data provider logs that it is ready within five minutes.
#
# The other snap checks (assert-generated-snap-metadata) read what is IN the snap. This one starts
# it. The data provider takes ICU from the GNOME platform snap rather than from the package (see
# adr-snap-excludes-build-machine-icu in .context/standards/Architecture-Decisions.md), so a platform
# snap that stopped supplying one would leave every other check green and the data provider dead at
# startup.
#
# For a GitHub Actions Linux runner: it uses sudo, installs the snap system-wide, and enables
# lingering for the runner's user. Not meant for a developer machine.
set -euo pipefail

# The snap store CDN intermittently answers a download with a 502 and snapd gives up on the first
# try. A copy of the helper in each workflow's "Install snap tools on Linux" step, which runs before
# checkout and so cannot source this file.
retry() {
  local attempt
  for attempt in 1 2 3; do
    if "$@"; then return 0; fi
    echo "WARNING: '$*' failed (attempt $attempt of 3); retrying in 30s"
    sleep 30
  done
  echo "ERROR: '$*' failed after 3 attempts"
  return 1
}

shopt -s nullglob
snaps=(./release/build/*.snap)
if [ ${#snaps[@]} -ne 1 ]; then
  echo "::error::Expected exactly one snap in release/build to start, found ${#snaps[@]}."
  exit 1
fi

timeout 10m sudo apt-get install -y xvfb
# Installing pulls the snap's base and its GNOME platform snap from the store, hence the retry. No
# `timeout`: killing snapd mid-download leaves the change running.
retry sudo snap install --dangerous "${snaps[0]}"
# A sideloaded snap does not get this plug connected for it; the data provider keeps its settings
# behind it.
sudo snap connect platform-bible:dot-platform-bible

# `snap run` asks the user's systemd for a scope to run in, so it needs the user's session bus,
# which a runner job does not have until lingering starts the user's systemd.
sudo loginctl enable-linger "$(id -un)"
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
export DBUS_SESSION_BUS_ADDRESS="unix:path=$XDG_RUNTIME_DIR/bus"
for _ in $(seq 1 30); do
  [ -S "$XDG_RUNTIME_DIR/bus" ] && break
  sleep 1
done
if [ ! -S "$XDG_RUNTIME_DIR/bus" ]; then
  echo "::error::The runner user's session bus ($XDG_RUNTIME_DIR/bus) did not appear within 30 seconds after enabling lingering, so the snap cannot be started."
  exit 1
fi

log="$HOME/snap/platform-bible/current/.config/platform-bible/logs/main.log"
# A log left by an earlier start would satisfy the wait below before this start logged anything.
rm -f "$log"

# Started in a session of its own so the trap can end the app, Xvfb and the data provider together
# on every way out of this script.
# --no-sandbox: the runner's AppArmor policy denies the user namespaces Chromium's sandbox needs. It
# concerns the browser processes only; the data provider is what is under test.
setsid xvfb-run -a snap run platform-bible --no-sandbox > /tmp/snap-app.log 2>&1 &
app_group=$!
trap 'kill -TERM -- "-$app_group" 2>/dev/null || true' EXIT

app_exited=false
for attempt in $(seq 1 60); do
  # Checked before reading the log, so an app that logs the line and then exits is still a pass.
  # The leader, not the group: the group exists only once the child has called setsid(), which the
  # first pass can beat by microseconds. The leader is xvfb-run, which lives as long as the app.
  app_alive=true
  kill -0 "$app_group" 2>/dev/null || app_alive=false
  if grep -qF "Paranext data provider ready!" "$log" 2>/dev/null; then
    echo "The data provider came up inside the snap (after about $(((attempt - 1) * 5)) seconds)."
    exit 0
  fi
  # An app that already quit will never log the line; say so now rather than after five minutes.
  if [ "$app_alive" = false ]; then
    app_exited=true
    break
  fi
  sleep 5
done

if [ "$app_exited" = true ]; then
  echo "::error::The snap's app exited without the data provider logging 'Paranext data provider ready!'."
elif [ -e "$log" ]; then
  echo "::error::The installed snap did not log 'Paranext data provider ready!' within 5 minutes."
else
  echo "::error::The installed snap wrote no log at $log within 5 minutes, so the data provider could not be checked."
fi
echo "=== app logs found under $HOME/snap/platform-bible ==="
find "$HOME/snap/platform-bible" -name main.log 2>/dev/null || true
echo "=== app log ==="
tail -150 "$log" || echo "(no app log at $log)"
echo "=== app output ==="
tail -60 /tmp/snap-app.log || true
snap connections platform-bible || true
exit 1
