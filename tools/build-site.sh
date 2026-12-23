#!/bin/bash
# Copies the phone app into docs/demo so the website runs the very same code.
R="$(cd "$(dirname "$0")/.." && pwd)"; rm -rf "$R/docs/demo"; mkdir -p "$R/docs/demo"
cp -R "$R/phone/index.html" "$R/phone/app.js" "$R/phone/demo.js" "$R/phone/sign.js" "$R/phone/img" "$R/docs/demo/"; sed -i '' 's#<script src="config.js"></script>##' "$R/docs/demo/index.html"
