#!/bin/bash

# Everything the scripts need to know: where things are, which image, how much memory.
#
# The same scripts serve both environments; the folder they are in decides which. They sit
# beside pos-backend's deploy/server in each environment's folder, by the same rule:
#   /var/www/eatinsta_pos/admin      production   https://admin.eatinsta.com
#   /var/www/eatinsta_pos_qa/admin   qa           https://qa.admin.eatinsta.com
SERVER_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BASE_DIR="$(dirname "$SERVER_DIR")"
ENV_FILE="$SERVER_DIR/.env"

case "$(basename "$BASE_DIR")" in
  eatinsta_pos_qa) DEPLOY_ENV="qa" ;;
  *)               DEPLOY_ENV="production" ;;
esac

AWS_REGION="ap-south-1"
ECR_REGISTRY="572638914162.dkr.ecr.ap-south-1.amazonaws.com"
ECR_REPOSITORY="eatinsta-admin"

# Next's standalone server listens on 3000 inside the container. Only the loopback port is
# published; Apache proxies the domain to it. 4120/4121 are pos-backend's.
APP_PORT="3000"

# MEMORY caps the container, swap included, so it cannot push this shared server further into
# swap; HEAP_MB is Node's heap ceiling, kept well under it. The server measured 113 MB resident
# after serving pages (2026-12-03). Raise a limit and its heap together.
if [ "$DEPLOY_ENV" = "qa" ]; then
  DOMAIN="qa.admin.eatinsta.com"
  APP_CONTAINER="eatinsta-pos-qa-admin"
  HOST_PORT="4131"
  TAG_PREFIX="qa"
  DEFAULT_TAG="qa"
  MEMORY="192m"
  HEAP_MB="112"
  CPU="0.5"
else
  DOMAIN="admin.eatinsta.com"
  APP_CONTAINER="eatinsta-pos-admin"
  HOST_PORT="4130"
  TAG_PREFIX="production"
  DEFAULT_TAG="latest"
  MEMORY="256m"
  HEAP_MB="160"
  CPU="0.5"
fi

# The workflow passes the tag it just built (<env>-<git sha>). By hand: ./deploy.sh deploys the
# environment's stream tag (latest / qa); IMAGE_TAG=<env>-<git sha> ./deploy.sh deploys, or
# rolls back to, that build.
IMAGE_TAG="${IMAGE_TAG:-$DEFAULT_TAG}"

# An image belongs to one environment (its API origin is compiled in), so the other one's tag
# would point this console at the other API. Refuse it here, before anything is pulled.
case "$IMAGE_TAG" in
  "$DEFAULT_TAG" | "$TAG_PREFIX"-*) ;;
  *)
    echo "!! IMAGE_TAG=$IMAGE_TAG is not a $DEPLOY_ENV build: use $DEFAULT_TAG or $TAG_PREFIX-<git sha>" >&2
    exit 1
    ;;
esac

IMAGE="${IMAGE:-$ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG}"
