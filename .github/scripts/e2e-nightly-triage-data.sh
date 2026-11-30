#!/usr/bin/env bash
# Collects what a triage of a red nightly end-to-end run needs, as plain data, with no judgment in
# it: which tests failed, which of them were not failing the night before, and which commits landed
# in between. Writes `data.json` and `summary.md` to $OUT_DIR.
#
# Required environment:
#   REPO      owner/name of this repository
#   RUN_ID    the nightly run to triage
#   OUT_DIR   where to write the result
#   GH_TOKEN  a token that can read Actions runs, artifacts and commits
# Optional, for running it by hand against reports already on disk (each a directory searched for
# `e2e-results.json` files; when set, nothing is downloaded for that run):
#   CURRENT_REPORTS_DIR, PREVIOUS_REPORTS_DIR
#
# The reports are the `<artifact>-json` artifacts `e2e-isolated.yml` uploads: Playwright's JSON
# report alone, without the traces and screenshots that make the full results hundreds of megabytes.

set -euo pipefail

: "${REPO:?}" "${RUN_ID:?}" "${OUT_DIR:?}"
mkdir -p "$OUT_DIR"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Every test of a run that failed or passed only on its retry, one JSON object per line, sorted.
# A test is identified by its spec file, line and title: the same identity on two nights is the
# same test unless the spec was edited above it, which reads as one test fixed and one new.
failures_in() {
  local reports_dir=$1
  find "$reports_dir" -name 'e2e-results.json' -print0 2>/dev/null |
    xargs -0 -r jq -c '
      .. | objects | select(has("tests") and has("file") and has("title")) | . as $spec
      | .tests[] | select(.status == "unexpected" or .status == "flaky")
      | {
          id: "\($spec.file):\($spec.line) \($spec.title)",
          file: $spec.file,
          line: $spec.line,
          title: $spec.title,
          status: (if .status == "flaky" then "passed only on retry" else "failed" end),
          # The error of the first attempt, without terminal colour codes
          error: ((.results[0].error.message // "") | gsub("\u001b\\[[0-9;]*m"; "") | .[0:1500]),
          errorLocation: (.results[0].error.location // null
            | if . then "\(.file):\(.line)" else null end)
        }' |
    jq -sc 'sort_by(.id) | unique_by(.id) | .[]'
}

# Downloads a run's JSON-only report artifacts. Prints the directory; it is empty when the run has
# none (a run from before those artifacts existed, or one whose every job died before the specs).
download_reports() {
  local run_id=$1 target=$2
  mkdir -p "$target"
  gh run download "$run_id" --repo "$REPO" --pattern '*-json' --dir "$target" >/dev/null 2>&1 || true
  echo "$target"
}

run_json=$(gh run view "$RUN_ID" --repo "$REPO" --json headSha,createdAt,event,headBranch,url,workflowDatabaseId,jobs)
head_sha=$(jq -r .headSha <<<"$run_json")
created_at=$(jq -r .createdAt <<<"$run_json")
workflow_id=$(jq -r .workflowDatabaseId <<<"$run_json")
branch=$(jq -r .headBranch <<<"$run_json")

# The run before this one: the latest completed run of the same workflow on the same branch that
# was created earlier. Its result does not matter; a green one simply has no failures.
previous_json=$(gh api "repos/$REPO/actions/workflows/$workflow_id/runs?branch=$branch&status=completed&per_page=20" \
  --jq "[.workflow_runs[] | select(.created_at < \"$created_at\")] | sort_by(.created_at) | last // empty")
previous_run_id=$(jq -r '.id // empty' <<<"${previous_json:-{\}}")
previous_sha=$(jq -r '.head_sha // empty' <<<"${previous_json:-{\}}")
previous_created_at=$(jq -r '.created_at // empty' <<<"${previous_json:-{\}}")

current_reports=${CURRENT_REPORTS_DIR:-$(download_reports "$RUN_ID" "$work/current")}
failures_in "$current_reports" >"$work/current.jsonl"

has_previous_reports=false
: >"$work/previous.jsonl"
if [ -n "${PREVIOUS_REPORTS_DIR:-}" ]; then
  previous_reports=$PREVIOUS_REPORTS_DIR
elif [ -n "$previous_run_id" ]; then
  previous_reports=$(download_reports "$previous_run_id" "$work/previous")
else
  previous_reports=
fi
if [ -n "$previous_reports" ] && [ -n "$(find "$previous_reports" -name 'e2e-results.json' -print -quit 2>/dev/null)" ]; then
  has_previous_reports=true
  failures_in "$previous_reports" >"$work/previous.jsonl"
fi

# The commits between the two runs, oldest first, each with the pull request its squash-merge
# subject names and the GitHub login of its author.
commits='[]'
if [ -n "$previous_sha" ] && [ "$previous_sha" != "$head_sha" ]; then
  commits=$(gh api "repos/$REPO/compare/$previous_sha...$head_sha" --jq '[.commits[] | {
      sha: .sha,
      subject: (.commit.message | split("\n")[0]),
      pullRequest: ((.commit.message | split("\n")[0] | capture("\\(#(?<n>[0-9]+)\\)$").n | tonumber)? // null),
      authorLogin: (.author.login // null),
      authorName: .commit.author.name,
      date: .commit.committer.date
    }]')
fi

# The app is built against packages staged from other repositories at a moving branch
# (`dev-packages.json`), so a commit there can break a test with no commit here. List what landed
# on each such branch between the two runs.
dev_package_commits='[]'
if [ -n "$previous_created_at" ] && [ -f dev-packages.json ]; then
  while IFS=$'\t' read -r clone_url revision; do
    dev_repo=$(sed -E 's#^https://github\.com/##; s#\.git$##' <<<"$clone_url")
    landed=$(gh api "repos/$dev_repo/commits?sha=$revision&since=$previous_created_at&until=$created_at&per_page=50" \
      --jq "[.[] | {repo: \"$dev_repo\", branch: \"$revision\", sha: .sha,
        subject: (.commit.message | split(\"\n\")[0]),
        pullRequest: ((.commit.message | split(\"\n\")[0] | capture(\"\\\\(#(?<n>[0-9]+)\\\\)\$\").n | tonumber)? // null),
        authorLogin: (.author.login // null), authorName: .commit.author.name,
        date: .commit.committer.date}]" 2>/dev/null || echo '[]')
    dev_package_commits=$(jq -c --argjson more "$landed" '. + $more' <<<"$dev_package_commits")
  done < <(jq -r '.repos[] | [.cloneUrl, .revision] | @tsv' dev-packages.json)
fi

jq -n \
  --arg repo "$REPO" --arg runId "$RUN_ID" --arg headSha "$head_sha" --arg createdAt "$created_at" \
  --arg previousRunId "$previous_run_id" --arg previousSha "$previous_sha" \
  --argjson hasPreviousReports "$has_previous_reports" \
  --argjson run "$run_json" --argjson commits "$commits" --argjson devPackageCommits "$dev_package_commits" \
  --slurpfile current "$work/current.jsonl" --slurpfile previous "$work/previous.jsonl" '
  ($previous | map(.id)) as $previousIds
  | ($current | map(.id)) as $currentIds
  | {
      repo: $repo,
      run: {id: $runId, url: $run.url, headSha: $headSha, createdAt: $createdAt, event: $run.event},
      previousRun: (if $previousRunId == "" then null
        else {id: $previousRunId, headSha: $previousSha, hasReports: $hasPreviousReports} end),
      # A job with no report listed its failures nowhere this script can read: say so, so nobody
      # takes an empty list for a green one.
      jobs: [$run.jobs[] | {name, conclusion}],
      # With no report from the night before, nothing can be called new or old.
      newFailures: (if $hasPreviousReports then [$current[] | select(.id as $id | $previousIds | index($id) | not)] else [] end),
      stillFailing: (if $hasPreviousReports then [$current[] | select(.id as $id | $previousIds | index($id))] else [] end),
      unclassifiedFailures: (if $hasPreviousReports then [] else $current end),
      fixedSincePreviousRun: [$previous[] | select(.id as $id | $currentIds | index($id) | not) | {id, file, title}],
      commits: $commits,
      devPackageCommits: $devPackageCommits
    }' >"$OUT_DIR/data.json"

jq -r '
  def rows: map("- `\(.file):\(.line)` \(.title) (\(.status))") | join("\n");
  "# E2E nightly run \(.run.id)\n",
  "Commit `\(.run.headSha[0:11])`; previous run: \(if .previousRun then "`\(.previousRun.headSha[0:11])` (run \(.previousRun.id)\(if .previousRun.hasReports then "" else ", no test reports" end))" else "none found" end).\n",
  "## New failures (\(.newFailures | length))\n", (.newFailures | rows), "",
  "## Still failing (\(.stillFailing | length))\n", (.stillFailing | rows), "",
  (if (.unclassifiedFailures | length) > 0
    then "## Failures, not compared with the previous run (\(.unclassifiedFailures | length))\n", (.unclassifiedFailures | rows), ""
    else empty end),
  "## Fixed since the previous run (\(.fixedSincePreviousRun | length))\n",
  (.fixedSincePreviousRun | map("- `\(.file)` \(.title)") | join("\n")), "",
  "## Commits since the previous run (\(.commits | length) here, \(.devPackageCommits | length) in staged packages)\n",
  ((.commits + .devPackageCommits) | map("- `\(.sha[0:11])` \(.subject) (\(.authorLogin // .authorName)\(if .repo then ", \(.repo)" else "" end))") | join("\n"))
' "$OUT_DIR/data.json" >"$OUT_DIR/summary.md"

echo "Wrote $OUT_DIR/data.json and $OUT_DIR/summary.md"
