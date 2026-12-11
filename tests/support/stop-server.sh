#!/bin/sh
# Stops a test environment started with `bun tests/support/server.ts`
pidfile="$(dirname "$0")/../.tmp/server.pid"
[ -f "$pidfile" ] && kill "$(cat "$pidfile")" 2>/dev/null
rm -f "$pidfile"
