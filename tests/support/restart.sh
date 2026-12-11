#!/bin/sh
# Rebuilds the app and (re)starts the test environment in the background, waiting until it serves.
# Logs go to tests/.tmp/server.log
cd "$(dirname "$0")/../.." || exit 1
tests/support/stop-server.sh
sleep 2
bun run build > /dev/null 2>&1 || { echo "build failed"; exit 1; }
mkdir -p tests/.tmp
nohup nice bun tests/support/server.ts > tests/.tmp/server.log 2>&1 &
for _ in $(seq 1 60); do
	curl -s -o /dev/null http://127.0.0.1:4173/auth && exit 0
	sleep 1
done
echo "server did not start"; exit 1
