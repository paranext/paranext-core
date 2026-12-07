#!/usr/bin/env bash
# Pre-commit checks on staged files, run on every branch by .husky/pre-commit.
#
# Only fast checks belong here. Typecheck, the C# build, formatting, ESLint (including the
# .eslintrc.strict.js rules) and the C# analyzers run in CI instead; see
# adr-pre-commit-runs-only-fast-staged-checks in .context/standards/Architecture-Decisions.md.
#
# Both checks read only the lines a commit adds, from the index. Existing files still hold tokens
# and imports these checks would reject, so checking whole files would block any edit to them.
#
# Must run on bash 3.2, the /bin/bash macOS ships: no mapfile, readarray or associative arrays.

# Exit codes
readonly EXIT_LOCALIZATION=9
readonly EXIT_ARCHITECTURE=10

# Prints a `<path><TAB><line>` record for each line the index adds relative to the given commit.
# With no commit given it diffs against HEAD, or against nothing before the first commit, when every
# staged line counts as added.
#
# The diff covers the whole index, never a pathspec: git applies a pathspec before it detects
# renames, so a moved file's old path would drop out and every line of it would look added. A
# rename git does not detect (one under its similarity threshold, or past diff.renameLimit) still
# counts as wholly added. The options pin the output format against user config: an external diff
# or a textconv filter would replace the `+` lines, and a prefix setting would change the
# `+++ b/` header the path comes from.
#
# Two kinds of file yield no records, so their lines go unchecked:
# - A file git treats as binary, by attribute or by content: it has no `+` lines. Not `--text`,
#   which would push the fonts and archives .gitattributes marks binary through the checks.
# - A path git still has to quote (one holding a double quote, a backslash or a control
#   character): it does not match the header.
added_lines_against() {
  git -c core.quotePath=false diff --cached "$@" -U0 -M --no-color --no-ext-diff --no-textconv \
    --src-prefix=a/ --dst-prefix=b/ --diff-filter=ACMR |
    awk '
      /^diff --git / { in_header = 1; path = ""; next }
      # Only a header can start with `+++ `. In a hunk it is an added line that starts with `++ `.
      # Git ends the header with a tab when the path holds a space.
      in_header && /^\+\+\+ b\// { path = substr($0, 7); sub(/\t$/, "", path); next }
      /^@@/ { in_header = 0; next }
      !in_header && path != "" && /^\+/ { print path "\t" substr($0, 2) }
    '
}

# Prints a `<path><TAB><line>` record for each line this commit adds.
#
# While a merge is being concluded, a line counts as added only if it is new against every parent.
# Otherwise every line the merge brings in from the other branch would be checked as if this commit
# had written it.
get_added_lines() {
  local merge_head_file added parent
  merge_head_file=$(git rev-parse --git-path MERGE_HEAD)
  if [[ ! -f "$merge_head_file" ]]; then
    added_lines_against
    return
  fi

  added=$(added_lines_against HEAD)
  while IFS= read -r parent; do
    [[ -z "$parent" || -z "$added" ]] && continue
    # Not `grep -Fxf`: some BSD greps match every line when the pattern file is empty.
    added=$(printf '%s\n' "$added" |
      awk 'FILENAME == ARGV[1] { seen[$0] = 1; next } $0 in seen' <(added_lines_against "$parent") -)
  done < "$merge_head_file"
  [[ -n "$added" ]] && printf '%s\n' "$added"
  return 0
}

# Reads `<path><TAB><line>` records and prints the line part of each, which may itself hold tabs.
record_lines() {
  awk -F'\t' '{ print substr($0, length($1) + 2) }'
}

# ============================================
# Checks
# ============================================

run_localization_check() {
  echo "Checking localization keys..."

  # Extract all %key% patterns from the lines the commit adds to TS/TSX files outside lib/
  local keys_used
  keys_used=$(get_added_lines | awk -F'\t' '$1 ~ /\.tsx?$/ && $1 !~ /^lib\//' | record_lines |
    grep -oE '%[a-zA-Z0-9_.]+%' | sort -u)

  if [[ -z "$keys_used" ]]; then
    echo "No localization keys in the lines added to TS/TSX files (excluding lib/)"
    return 0
  fi

  # Check each key exists in en.json or an extension's localizedStrings.json
  local missing_keys=()
  while IFS= read -r key; do
    # Check base application localization
    if grep -q "\"$key\"" assets/localization/en.json 2>/dev/null; then
      continue
    fi
    # Check extension localizedStrings.json files
    if grep -rq "\"$key\"" extensions/src/*/contributions/localizedStrings.json 2>/dev/null; then
      continue
    fi
    missing_keys+=("$key")
  done <<< "$keys_used"

  if [[ ${#missing_keys[@]} -gt 0 ]]; then
    error_msg "Missing localization keys" \
      "Add these keys to assets/localization/en.json or the extension's contributions/localizedStrings.json: ${missing_keys[*]}"
    return $EXIT_LOCALIZATION
  fi

  echo "All localization keys found"
}

run_architecture_check() {
  echo "Checking architecture boundaries..."

  local violations=() added_lines
  added_lines=$(get_added_lines)

  # Prints each file under the given directory whose added lines match the pattern.
  # Arguments: directory prefix, import pattern (an extended regular expression), and optionally a
  # file to leave out.
  find_boundary_violations() {
    local prefix="$1" pattern="$2" excluded="${3:-}"
    [[ -z "$added_lines" ]] && return 0
    printf '%s\n' "$added_lines" |
      awk -F'\t' -v prefix="$prefix" -v pattern="$pattern" -v excluded="$excluded" '
        index($1, prefix) == 1 && $1 != excluded && substr($0, length($1) + 2) ~ pattern { print $1 }
      ' | sort -u
  }

  # Rule 1: renderer cannot import from main, extension-host, or node
  local renderer_violations
  renderer_violations=$(find_boundary_violations 'src/renderer/' "from '@main/|from '@extension-host/|from '@node/")
  [[ -n "$renderer_violations" ]] && violations+=("renderer→main/extension-host/node: $renderer_violations")

  # Rule 2: shared cannot import from process-specific directories. @node/ counts: it is where fs,
  # path, and os live, so importing it puts Node-only code on the renderer's import graph.
  # Exception: papi-core.service.ts is an intentional type-only re-export aggregator
  local shared_violations
  shared_violations=$(find_boundary_violations 'src/shared/' "from '@main/|from '@renderer/|from '@extension-host/|from '@node/" 'src/shared/services/papi-core.service.ts')
  [[ -n "$shared_violations" ]] && violations+=("shared→process-specific: $shared_violations")

  # Rule 3: main cannot import from renderer
  local main_violations
  main_violations=$(find_boundary_violations 'src/main/' "from '@renderer/")
  [[ -n "$main_violations" ]] && violations+=("main→renderer: $main_violations")

  if [[ ${#violations[@]} -gt 0 ]]; then
    error_msg "Architecture boundary violations" \
      "Fix these imports: ${violations[*]}"
    return $EXIT_ARCHITECTURE
  fi

  echo "Architecture boundaries OK"
}

# ============================================
# Error Handling
# ============================================

error_msg() {
  local message="$1" fix="$2"
  echo ""
  echo "=========================================="
  echo "Pre-commit check failed"
  echo "=========================================="
  echo "ERROR: $message"
  [[ -n "$fix" ]] && echo "TO FIX: $fix"
  echo "=========================================="
}

# ============================================
# Orchestrator (called from pre-commit hook)
# ============================================

run_staged_file_checks() {
  run_localization_check || exit $?
  run_architecture_check || exit $?
}
