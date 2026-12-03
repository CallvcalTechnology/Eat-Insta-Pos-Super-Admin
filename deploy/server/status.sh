#!/bin/bash
source "$(dirname "$0")/config.sh"

docker ps -a --filter "name=^${APP_CONTAINER}$" --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
echo
docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}' "$APP_CONTAINER" 2>/dev/null
echo
echo -n "/healthz: "
curl -sS --max-time 5 "http://127.0.0.1:$HOST_PORT/healthz" || echo "no answer"
echo
