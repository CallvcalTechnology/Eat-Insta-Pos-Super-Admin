#!/bin/bash
set -e
source "$(dirname "$0")/common.sh"

# (Re)start the console on the image already pulled, then wait until it answers /healthz.
#
# .env is optional: everything the console needs is compiled into its image (.env.example says
# why). PORT, HOSTNAME and NODE_OPTIONS come after it, so it cannot override them.
ENV_ARGS=()
if [ -f "$ENV_FILE" ]; then ENV_ARGS=(--env-file "$ENV_FILE"); fi

stop_remove_container "$APP_CONTAINER" 10

docker run -d \
  --name "$APP_CONTAINER" \
  -p "127.0.0.1:$HOST_PORT:$APP_PORT" \
  "${ENV_ARGS[@]}" \
  -e PORT="$APP_PORT" \
  -e HOSTNAME=0.0.0.0 \
  -e NODE_OPTIONS="--max-old-space-size=$HEAP_MB" \
  --memory="$MEMORY" \
  --memory-swap="$MEMORY" \
  --cpus="$CPU" \
  --restart unless-stopped \
  --stop-timeout 10 \
  --log-opt max-size=10m \
  --log-opt max-file=3 \
  "$IMAGE" >/dev/null

wait_ready "$APP_CONTAINER" "$HOST_PORT"
