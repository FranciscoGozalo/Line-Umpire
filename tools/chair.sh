#!/bin/bash
# The app's first screen's photographs (assets/welcome), from the two they are cut from: bash tools/chair.sh <upright> <on its side>
# Each sharp, as it comes up, and a little out of focus, as it stays under the words: 2.4 points on an iPhone, and on an open Duo (src/screens/Welcome.js).
set -e
cd "$(dirname "$0")/../assets/welcome"
cut() { # picture, name, how wide, how far out of focus once two thirds of that
  convert "$1" -resize "$3x" -quality 85 -define webp:method=6 "$2.webp"
  convert "$1" -resize "$(($3 * 2 / 3))x" -virtual-pixel edge -blur "0x$4" -quality 82 -define webp:method=6 "$2-soft.webp"
  identify -format "%f %wx%h %b\n" "$2.webp" "$2-soft.webp"
}
cut "$1" chair 1449 4.2
cut "$2" chair-wide "$(identify -format '%w' "$2")" 3.5
