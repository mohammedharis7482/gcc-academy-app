#!/bin/zsh
# Runs every Phase 0 check against the served web build.
cd "$(dirname "$0")"
node smoke-tabs.mjs
for t in roster identity fees staff-notice training seed clock session-links; do
  out=$(node smoke-$t.mjs)
  pass=$(echo "$out" | grep -cE '^PASS|"ok": true')
  fail=$(echo "$out" | grep -cE '^FAIL|"ok": false')
  echo "$t: $pass pass, $fail fail"
  if [ "$fail" -gt 0 ]; then echo "$out" | grep -E "^FAIL" -A2; failed=1; fi
done
exit ${failed:-0}
