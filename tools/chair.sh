#!/bin/bash
# The app's first screen's photographs (assets/welcome), from the two they are cut from: bash tools/chair.sh <upright> <on its side>
# Each as it is shown, and the same one out of focus, small, which lies behind the panel exactly where the sharp one does (src/screens/Welcome.js).
set -e
cd "$(dirname "$0")/../assets/welcome"
cut() { # picture, name, how wide, how far out of focus once a sixth of that
  convert "$1" -resize "$3x" -quality 85 -define webp:method=6 "$2.webp"
  convert "$1" -resize "$(($3 / 6))x" -modulate 100,62 -virtual-pixel edge -blur "0x$4" -quality 84 "$2-soft.webp"
  identify -format "%f %wx%h %b\n" "$2.webp" "$2-soft.webp"
}
cut "$1" chair 1449 4.4
cut "$2" chair-wide "$(identify -format '%w' "$2")" 3.6
