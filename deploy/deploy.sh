#!/usr/bin/env bash
# Deploy de WallpapersLive: build + copia a /var/www + permisos legibles para
# www-data (rsync -a preserva los 700 del proyecto y nginx no podría servir).
set -euo pipefail
cd "$(dirname "$0")/.."

npm run build

sudo rsync -a --delete dist/ /var/www/wallpaperslive/
sudo find /var/www/wallpaperslive -type d -exec chmod 755 {} +
sudo find /var/www/wallpaperslive -type f -exec chmod 644 {} +
echo "Deploy OK -> http://129.213.41.23/wallpaperslive/"
