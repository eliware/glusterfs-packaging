#!/bin/bash
set -Eeuo pipefail
verify_storage
old=$1
next="gen-$REQUEST_ID-$ATTEMPT"
mkdir "/lane/$next"
for tree in checkout ccache; do
  link=()
  if [[ -n "$old" ]]; then link=("--link-dest=/lane/$old/$tree"); fi
  rsync -a --checksum --stats "${link[@]}" "$tree/" "/lane/$next/$tree/"
  changes=$(rsync -naci --delete "$tree/" "/lane/$next/$tree/")
  test -z "$changes"
done
printf '%s\n' "$BUILDER_IMAGE" > "/lane/$next/builder"
printf '%s\n' "$old" > "/lane/$next/previous"
verify_storage
ln -s "$next" "/lane/.$next"
mv -Tf "/lane/.$next" /lane/current
if [[ -n "$old" ]]; then
  prior=$(cat "/lane/$old/previous")
  if [[ "$prior" =~ ^gen-[0-9]+-[0-9]+$ && "$prior" != "$old" && "$prior" != "$next" ]]; then
    rm -rf -- "/lane/$prior"
  fi
fi
