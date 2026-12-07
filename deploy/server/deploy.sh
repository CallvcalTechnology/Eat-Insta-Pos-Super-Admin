#!/bin/bash
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
source "$DIR/common.sh"

# Every Eatinsta deploy on this server (pos-backend and the console, QA and production) waits for
# the one before it: a deploy's prune.sh would otherwise delete image layers that another deploy
# is still unpacking ("failed to Lchown ... no such file or directory", QA 2026-12-07).
exec 9>/tmp/eatinsta-deploy.lock
flock -w 600 9 || { echo "!! another Eatinsta deploy has held /tmp/eatinsta-deploy.lock for 10 minutes" >&2; exit 1; }

# ./deploy.sh                          pull latest|qa -> restart the console -> /healthz -> prune
# IMAGE_TAG=<env>-<sha> ./deploy.sh    the same for one build (the workflow does this; also how
#                                      to roll back)
#
# If the new console does not answer /healthz, the one that was running before is put back and
# this exits non-zero, so a bad build never stays live.

echo "==> Deploying $IMAGE ($DEPLOY_ENV, https://$DOMAIN)"
"$DIR/pull.sh"

PREVIOUS_IMAGE="$(docker inspect -f '{{.Image}}' "$APP_CONTAINER" 2>/dev/null || true)"

if ! "$DIR/app.sh"; then
  if [ -n "$PREVIOUS_IMAGE" ]; then
    echo "!! New console is not healthy: putting the previous image back ($PREVIOUS_IMAGE)" >&2
    IMAGE="$PREVIOUS_IMAGE" "$DIR/app.sh" || true
  else
    # First deploy: nothing to go back to. Stop it rather than let it crash-loop on a shared box.
    echo "!! New console is not healthy and there is no previous one: stopping it. See ./logs.sh" >&2
    docker update --restart=no "$APP_CONTAINER" >/dev/null 2>&1 || true
    docker stop "$APP_CONTAINER" >/dev/null 2>&1 || true
  fi
  exit 1
fi

"$DIR/prune.sh"
echo "==> Deployed $IMAGE"
