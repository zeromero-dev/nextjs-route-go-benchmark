#!/bin/sh
# Go wrapper for TURBOPACK_GO. Turbopack compiles route.go with a fixed
# environment and silently drops GOEXPERIMENT, so inject it here.
#   TURBOPACK_GO=$PWD/bench/go-jsonv2.sh next build
GOEXPERIMENT=jsonv2 exec "${REAL_GO:-/opt/homebrew/bin/go}" "$@"
