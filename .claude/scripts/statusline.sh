#!/bin/bash
# Cross-platform status line. Uses Node (universally available; required by
# the project via Volta) for JSON parsing instead of jq, which is not
# reliably installed on Windows. Bash is still the executor — Git Bash on
# Windows handles that too.
input=$(cat)

# Parse JSON via Node (statusline.js explains why it is a separate file),
# emitting one field per line.
node_ok=1
node_output=$(node "$(dirname "$0")/statusline.js" <<< "$input") || node_ok=0

{
  IFS= read -r MODEL
  IFS= read -r PCT
  IFS= read -r TOTAL
  IFS= read -r USED
  IFS= read -r CWD
} <<< "$node_output"

# Node's error goes to stderr, which the status line never shows, so put the
# failure where the model name goes instead of silently showing the defaults.
[ "$node_ok" = 1 ] || MODEL="statusline: node failed"

# Default values for robustness when node output is empty (node absent)
PCT=${PCT:-0}
TOTAL=${TOTAL:-200000}
USED=${USED:-0}

DIR=$(basename "$CWD")

BRANCH=$(git -C "$CWD" rev-parse --abbrev-ref HEAD 2>/dev/null)
if [ -n "$BRANCH" ]; then
  GIT=" | $BRANCH"
else
  GIT=""
fi

# Format token counts with k suffix
fmt_tokens() {
  local n=$1
  n=${n:-0}
  if [ "$n" -ge 1000 ]; then
    echo "$((n / 1000))k"
  else
    echo "$n"
  fi
}

printf "%s | %s%% ctx | %s/%s tokens | %s%s" "$MODEL" "$PCT" "$(fmt_tokens "$USED")" "$(fmt_tokens "$TOTAL")" "$DIR" "$GIT"
