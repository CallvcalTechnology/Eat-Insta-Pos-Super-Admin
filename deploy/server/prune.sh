#!/bin/bash
source "$(dirname "$0")/config.sh"

# Remove this console's old image versions. docker refuses to remove an image a container is
# using, so the running ones (production's and qa's) stay. Other projects' images are not
# touched. Any build can still be brought back from ECR: IMAGE_TAG=<env>-<sha> ./deploy.sh
docker images --format '{{.Repository}}:{{.Tag}}' | grep "/$ECR_REPOSITORY:" | xargs -r docker rmi >/dev/null 2>&1 || true
docker image prune -f >/dev/null
docker images --format '{{.Repository}}:{{.Tag}}\t{{.Size}}' | grep "/$ECR_REPOSITORY" || true

# This server is shared with other products. A deploy that leaves the disk nearly full is the
# deploy before the one that fails, so say so while there is still room to act.
read -r USED FREE PCT < <(df -h / | tail -1 | awk '{print $3, $4, $5}')
echo "==> disk: $USED used, $FREE free ($PCT)"
if [ "${PCT%\%}" -ge 90 ]; then
  echo "!! disk is at $PCT on the root filesystem. Builds and pulls will start failing." >&2
  echo "!! Largest consumers:" >&2
  du -xhd1 /var/lib /home 2>/dev/null | sort -rh | head -5 | sed 's/^/!!   /' >&2
fi
