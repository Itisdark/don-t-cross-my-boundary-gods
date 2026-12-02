#!/bin/sh
set -eu
output=.vercel/output
public=$output/static
function=$output/functions/premium.func
mkdir -p "$public" "$function"
cp -R assets contact episodes index.html robots.txt sitemap.xml "$public/"
mkdir -p "$function/episodes"
for folder in episodes/*; do
  [ -d "$folder" ] || continue
  chapter=${folder##*/}
  case "$chapter" in
    ''|*[!0-9]*) continue ;;
  esac
  if [ "$chapter" -gt 5 ]; then
    cp -R "$folder" "$function/episodes/"
    rm -r "$public/$folder"
  fi
done
test -f "$function/episodes/6/index.html"
cp api/premium.mjs "$function/index.mjs"
cp -R node_modules "$function/node_modules"
cat > "$function/.vc-config.json" <<'CONFIG'
{"runtime":"nodejs22.x","handler":"index.mjs","launcherType":"Nodejs","shouldAddHelpers":true}
CONFIG
cat > "$output/config.json" <<'CONFIG'
{"version":3,"routes":[
  {"src":"/episodes/(6|7|8|9|[1-9][0-9]+)/?(?:/(.*))?$","dest":"/premium?chapter=$1&file=$2"},
  {"src":"/unlock/(order|verify|restore|status)$","dest":"/premium?action=$1"},
  {"handle":"filesystem"},
  {"src":"/(.*)/$","dest":"/$1/index.html"},
  {"src":"/$","dest":"/index.html"}
]}
CONFIG
