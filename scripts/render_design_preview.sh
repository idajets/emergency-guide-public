#!/bin/bash
# Renders app/design/preview.html at phone size (412x915 CSS px, 2x) to /workspace/ea-design-preview-*.png
SRC=/home/box/shared/emergency-app/app/design/preview.html; OUT=${1:-/workspace}
for s in home guide tool; do for t in light dark; do
  google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size=412,915 \
    --screenshot=$OUT/ea-design-preview-$s-$t.png "file://$SRC?screen=$s&theme=$t&still=1" 2>/dev/null
done; done
google-chrome --headless=new --no-sandbox --disable-gpu --hide-scrollbars --window-size=1400,2050 --screenshot=$OUT/ea-design-preview-gallery.png "file://$SRC" 2>/dev/null
ls -la $OUT/ea-design-preview-*.png
