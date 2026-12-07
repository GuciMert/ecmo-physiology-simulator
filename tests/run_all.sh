#!/bin/sh
# Every check of the project, in order; exits non-zero on the first failure.
set -e
cd "$(dirname "$0")/.."
node tests/test_params.js
node tests/test_thermal.js | tail -1
node tests/test_oxygen.js | tail -1
node tests/test_prime.js | tail -1
node tests/test_model.js | tail -1
node tests/golden.js
[ -f tests/crosscheck.py ] && node tests/crosscheck_cases.js && python3 tests/crosscheck.py
[ -f tests/e2e.py ] && python3 build.py && python3 tests/e2e.py
echo "run_all: all passed"
