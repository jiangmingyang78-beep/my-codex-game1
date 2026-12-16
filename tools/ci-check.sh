#!/usr/bin/env bash
set -o pipefail

case "$#:${1:-}" in
  0:) mode='Full Health Diagnostics' ;;
  1:--fast) mode='Fast Health' ;;
  *)
    printf 'Usage: %s [--fast]\n' "$0" >&2
    exit 2
    ;;
esac

logs=.cache/ci-logs
mkdir -p "$logs" || exit 1
summary="$logs/summary.md"
if [[ -n "$GITHUB_STEP_SUMMARY" ]]; then summary="$GITHUB_STEP_SUMMARY"; fi
commit="$(git rev-parse --short HEAD)" || exit 1
export VITE_COMMIT_SHA="$commit"
failed=0
browser_failed=false

printf '# %s\n\nBuild commit \x60%s\x60\n\n' "$mode" "$commit" >> "$summary" || exit 1
if [[ "$mode" == 'Fast Health' ]]; then
  export CI=true  # Always start a fresh preview of the production build.
  gate='Quality Gate'
  if [[ -n "$GITHUB_SERVER_URL" && -n "$GITHUB_REPOSITORY" ]]; then
    gate="[Quality Gate]($GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/workflows/ci.yml)"
  fi
  printf 'Full Quality runs separately in %s for pull requests, merge queues, and Pages release verification.\n\n' "$gate" >> "$summary"
fi

check() {
  local id="$1" label="$2" status
  shift 2
  printf '\n=== %s ===\n' "$label"
  "$@" 2>&1 | tee "$logs/$id.log"
  status=$?  # pipefail propagates command failures through tee.
  if (( status == 0 )); then
    printf -- '- ✅ %s\n' "$label" >> "$summary"
  else
    if (( failed == 0 )); then failed="$status"; fi
    {
      printf -- '- ❌ %s (exit %s)\n\n  <details><summary>Failure log (last 35 lines)</summary>\n\n  <pre>\n' "$label" "$status"
      tail -n 35 "$logs/$id.log" | sed -E $'s/\\x1b\\[[0-9;]*[[:alpha:]]//g' \
        | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' -e 's/^/  /'
      printf '  </pre>\n  </details>\n\n'
    } >> "$summary"
    return "$status"
  fi
}

skip() {
  printf -- '- ⏭️ %s (skipped because %s)\n' "$1" "$2" >> "$summary"
}

build_game() {
  pnpm --dir src/frontend build && pnpm check:production
}

production_build='Vite production build and entry-point validation'
startup_browser='Install headless Chromium'
startup_smoke='Start production preview and check all three desktop and touch entries'

run_fast_health() {
  if ! check build "$production_build" build_game; then
    skip "$startup_browser" "the production build failed"
    skip "$startup_smoke" "the production build failed"
  elif ! check browser-install "$startup_browser" pnpm exec playwright install --only-shell chromium; then
    browser_failed=true
    skip "$startup_smoke" "Chromium installation failed"
  else
    check browser-startup "$startup_smoke" pnpm test:gate --forbid-only --retries=0 || browser_failed=true
  fi
}

run_full_health() {
  local browser_ready=false
  check biome "Biome static checks" pnpm check
  check types "TypeScript type checking" pnpm typecheck
  check unit "Game logic unit tests" node tests/run-unit-tests.mjs
  check ldtk "LDtk map validation" node tests/run-ldtk-test.mjs
  if check browser-install "Install Chromium and system dependencies" pnpm exec playwright install --with-deps chromium; then
    browser_ready=true
    check browser-adventure "Full Adventure regression" env E2E_TARGET=development pnpm test:e2e || browser_failed=true
  else
    browser_failed=true
    skip "Full Adventure regression" "Chromium installation failed"
  fi
  check balance "Balance report" node tools/balance-report.mjs --summary
  if check build "$production_build" build_game; then
    if "$browser_ready"; then
      check browser-smoke "Production browser smoke tests" pnpm test:e2e || browser_failed=true
    else
      skip "Production browser smoke tests" "Chromium installation failed"
    fi
  else
    skip "Production browser smoke tests" "the production build failed"
  fi
}

if check install "Install locked dependencies" pnpm install --frozen-lockfile; then
  if [[ "$mode" == 'Fast Health' ]]; then
    run_fast_health
  else
    run_full_health
  fi
elif [[ "$mode" == 'Fast Health' ]]; then
  for label in "$production_build" "$startup_browser" "$startup_smoke"; do
    skip "$label" "dependency installation failed"
  done
else
  for label in "Biome static checks" "TypeScript type checking" "Game logic unit tests" "LDtk map validation" \
    "Install Chromium and system dependencies" "Full Adventure regression" "Balance report" \
    "$production_build" "Production browser smoke tests"; do
    skip "$label" "dependency installation failed"
  done
fi

if [[ -n "$GITHUB_OUTPUT" ]]; then
  printf 'browser_failed=%s\n' "$browser_failed" >> "$GITHUB_OUTPUT"
fi
exit "$failed"
