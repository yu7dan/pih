#!/bin/bash
# Generate Pih brand assets from the Pi π mark: SVG marks, app/dev/classic icons, tray templates, previews.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$(dirname "$SCRIPT_DIR")")"

echo "Generating Pih π brand assets..."
node "$SCRIPT_DIR/generate-brand-assets.mjs"
echo "Done! Updated resources/, tray templates, app icons and doc marks."
