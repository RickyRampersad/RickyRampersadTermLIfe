#!/bin/bash
# Sets up the morning load on the branch manager's Mac. Run once from this folder:   bash install.sh
# Safe to run again: it rebuilds the Python environment and the schedule, and never touches config.json or queries/.
set -euo pipefail
cd "$(dirname "$0")"
HERE="$(pwd)"
LABEL="com.rrb.morningload"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/rrb-morning-load.log"

echo "1/4  Python"
command -v python3 >/dev/null || { echo "python3 is not installed. Install it from python.org, then run this again."; exit 1; }
python3 -m venv "$HERE/.venv"
"$HERE/.venv/bin/pip" install --quiet --upgrade pip
"$HERE/.venv/bin/pip" install --quiet "snowflake-connector-python[secure-local-storage]" requests

echo "2/4  Your settings and queries"
mkdir -p "$HERE/queries" "$HERE/out"
[ -f "$HERE/config.json" ] || { cp "$HERE/config.example.json" "$HERE/config.json"; echo "     Made config.json: fill it in (README, Step 4)."; }
for q in pendings portfolio opportunities clawbacks; do
  [ -f "$HERE/queries/$q.sql" ] || { printf -- "-- Paste the %s query from Snowsight here, then save.\n" "$q" > "$HERE/queries/$q.sql"; }
done
chmod 600 "$HERE/config.json"

echo "3/4  The 6:30 weekday schedule"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array>
    <string>$HERE/.venv/bin/python</string>
    <string>$HERE/morning_load.py</string>
  </array>
  <key>WorkingDirectory</key><string>$HERE</string>
  <key>StartCalendarInterval</key>
  <array>
$(for d in 1 2 3 4 5; do printf '    <dict><key>Weekday</key><integer>%s</integer><key>Hour</key><integer>6</integer><key>Minute</key><integer>30</integer></dict>\n' "$d"; done)
  </array>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict>
</plist>
EOF
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"

echo "4/4  Done"
echo "     Runs Monday to Friday at 6:30. If the Mac is asleep then, it runs as soon as it wakes."
echo "     Log: $LOG"
echo "     Run it now:   $HERE/.venv/bin/python $HERE/morning_load.py"
