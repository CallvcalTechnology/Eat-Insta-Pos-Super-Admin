#!/bin/bash
source "$(dirname "$0")/config.sh"

# ./logs.sh [lines, default 200]   follows the console's log; Ctrl-C to stop
docker logs -f --tail "${1:-200}" "$APP_CONTAINER"
