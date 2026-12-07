#!/bin/sh
# Every check of the project, in order; stops at the first failure.
# The page is built before the cross-check so that validation.json records the SHA-256 of the tested file.
set -e
cd "$(dirname "$0")/.."
log=$(mktemp)
run() { "$@" > "$log" 2>&1 || { cat "$log"; echo "run_all: FAILED at: $*"; exit 1; }; tail -1 "$log"; }
run node tests/test_params.js
run node tests/test_thermal.js
run node tests/test_oxygen.js
run node tests/test_prime.js
run node tests/test_model.js
run node tests/golden.js
run python3 build.py
run node tests/crosscheck_cases.js
run python3 tests/crosscheck.py
run python3 tests/e2e.py
rm -f "$log"
echo "run_all: all passed"
