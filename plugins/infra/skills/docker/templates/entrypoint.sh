#!/bin/sh
# Waits for what WAIT_FOR lists ("db:5432 cache:6379"), then becomes the process it was given.
# Leave WAIT_FOR empty for commands that need nothing (a shell, a one-off script).
set -eu

deadline=$(( $(date +%s) + ${WAIT_TIMEOUT:-30} ))
for target in ${WAIT_FOR:-}; do
  host=${target%:*}
  port=${target##*:}
  until nc -z "$host" "$port" 2>/dev/null; do
    if [ "$(date +%s)" -ge "$deadline" ]; then
      echo "entrypoint: $target did not answer within ${WAIT_TIMEOUT:-30}s" >&2
      exit 1
    fi
    sleep 1
  done
done

exec "$@"
