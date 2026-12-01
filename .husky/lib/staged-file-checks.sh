#!/usr/bin/env bash
# Pre-commit checks on staged files, run on every branch by .husky/pre-commit.
#
# Only fast checks belong here. Typecheck, the C# build, formatting, ESLint (including the
# .eslintrc.strict.js rules) and the C# analyzers run in CI instead; see
# adr-pre-commit-runs-only-fast-staged-checks in .context/standards/Architecture-Decisions.md.
#
# Both checks read only the lines a commit adds, from the index. Existing files still hold tokens
# and imports these checks would reject, so checking whole files would block any edit to them.

# Exit codes
readonly EXIT_LOCALIZATION=9
readonly EXIT_ARCHITECTURE=10

get_staged_files() {
  git diff --cached --name-only --diff-filter=ACMR
}

# Prints the lines the staged diff adds to the given files, without the leading `+`.
get_added_lines() {
  [[ $# -eq 0 ]] && return 0
  git diff --cached -U0 --no-color --diff-filter=ACMR -- "$@" | grep -E '^\+' | grep -vE '^\+\+\+ ' | cut -c2-
}

# ============================================
# Checks
# ============================================

run_localization_check() {
  echo "Checking localization keys..."

  local staged_files=()
  mapfile -t staged_files < <(get_staged_files | grep -E '\.(ts|tsx)$' | grep -v '^lib/')

  if [[ ${#staged_files[@]} -eq 0 ]]; then
    echo "No TS/TSX files staged (excluding lib/), skipping localization check"
    return 0
  fi

  # Extract all %key% patterns from the lines the commit adds
  local keys_used
  keys_used=$(get_added_lines "${staged_files[@]}" | grep -oE '%[a-zA-Z0-9_.]+%' | sort -u)

  if [[ -z "$keys_used" ]]; then
    echo "No localization keys in the added lines"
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

  local violations=()

  # Prints each staged file under the given directory whose added lines match the pattern.
  # Arguments: directory prefix, import pattern, and optionally a file to leave out.
  find_boundary_violations() {
    local prefix="$1" pattern="$2" excluded="${3:-}" file
    while IFS= read -r file; do
      [[ -z "$file" || "$file" == "$excluded" ]] && continue
      if get_added_lines "$file" | grep -qE "$pattern"; then
        echo "$file"
      fi
    done < <(get_staged_files | grep -E "^$prefix" || true)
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
