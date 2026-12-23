#!/usr/bin/env python3
"""Compatibility entry point; the maintained offline suite is qa/browser.cjs."""
import pathlib
import subprocess
import sys

root = pathlib.Path(__file__).resolve().parents[1]
sys.exit(subprocess.call(["npm", "test"], cwd=root))
