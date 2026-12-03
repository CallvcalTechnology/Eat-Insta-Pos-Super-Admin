#!/bin/bash
source "$(dirname "$0")/common.sh"

# Stop and remove the console's container; the image stays. Start it again with ./app.sh
stop_remove_container "$APP_CONTAINER" 10
echo "==> $APP_CONTAINER stopped"
