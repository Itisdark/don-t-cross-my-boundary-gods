#!/bin/sh
set -eu
mkdir -p .site-output
cp -R assets contact episodes index.html robots.txt sitemap.xml .site-output/
for folder in .site-output/episodes/*; do
  [ -d "$folder" ] || continue
  chapter=${folder##*/}
  case "$chapter" in
    ''|*[!0-9]*) continue ;;
  esac
  if [ "$chapter" -gt 5 ]; then
    test -f "sealed-chapters/$chapter/index.html.bin"
    rm -r "$folder"
  fi
done
test -f sealed-chapters/6/index.html.bin
