#!/bin/sh
# Runs the experiments with the page's engine (Node) and draws the figures (Python).
set -e
cd "$(dirname "$0")/.."
node experiments/run_all.js
python3 experiments/plot.py
