#!/bin/sh
# Stops a test environment started with `bun tests/support/server.ts`. The pid file lists the
# server process and its children (the app and the Redis stand-in)
pidfile="$(dirname "$0")/../.tmp/server.pid"
[ -f "$pidfile" ] || exit 0
# shellcheck disable=SC2046 # one pid per line
kill $(cat "$pidfile") 2>/dev/null
rm -f "$pidfile"
