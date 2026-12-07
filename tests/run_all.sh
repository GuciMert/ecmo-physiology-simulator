#!/bin/sh
# Every check of the project, in order; exits non-zero on the first failure.
# The page is built before the cross-check so that validation.json records the SHA-256 of the tested file.
set -e
cd "$(dirname "$0")/.."
node tests/test_params.js
node tests/test_thermal.js | tail -1
node tests/test_oxygen.js | tail -1
node tests/test_prime.js | tail -1
node tests/test_model.js | tail -1
node tests/golden.js
python3 build.py
node tests/crosscheck_cases.js && python3 tests/crosscheck.py
python3 tests/e2e.py | tail -1
echo "run_all: all passed"
