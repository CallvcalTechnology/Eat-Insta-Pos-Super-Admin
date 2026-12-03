#!/bin/bash
set -e
source "$(dirname "$0")/common.sh"

# Fetch the image without restarting anything. IMAGE_TAG=<env>-<sha> ./pull.sh for one build.
login_ecr
docker pull "$IMAGE"
