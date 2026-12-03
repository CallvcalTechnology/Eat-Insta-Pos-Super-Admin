#!/bin/bash
source "$(dirname "${BASH_SOURCE[0]}")/config.sh"

# stop_remove_container <name> [seconds to wait before killing, default 10]
stop_remove_container () {
  docker stop -t "${2:-10}" "$1" >/dev/null 2>&1 || true
  docker rm "$1" >/dev/null 2>&1 || true
}

login_ecr () {
  aws ecr get-login-password --region "$AWS_REGION" |
    docker login --username AWS --password-stdin "$ECR_REGISTRY" >/dev/null
}

# wait_ready <container> <host port> [seconds, default 60]
# /healthz is answered by the running Next server itself (src/app/healthz/route.ts), never by a
# file written at build time.
wait_ready () {
  local name="$1" port="$2" limit="${3:-60}"
  for _ in $(seq 1 "$limit"); do
    if curl -fsS --max-time 3 "http://127.0.0.1:$port/healthz" >/dev/null 2>&1; then
      echo "==> $name is ready on 127.0.0.1:$port"
      return 0
    fi
    if [ "$(docker inspect -f '{{.State.Running}}' "$name" 2>/dev/null)" != "true" ] &&
       [ "$(docker inspect -f '{{.State.Restarting}}' "$name" 2>/dev/null)" != "true" ]; then
      break
    fi
    sleep 1
  done
  echo "!! $name did not become ready within ${limit}s. Last log lines:" >&2
  docker logs --tail 40 "$name" >&2 2>&1 || true
  return 1
}
