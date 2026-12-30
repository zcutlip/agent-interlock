#!/usr/bin/env bash
# Download the two fonts the asset build outlines text from.
#
# OpenMono and Inter are the OpenCode brand faces. They are fetched rather than
# committed: OpenMono is Anomaly's brand font and is not distributed for reuse,
# Inter is under the SIL Open Font License. Both land in .fonts/, which stays
# out of git along with the rest of docs/assets.
#
# The filenames on opencode.ai carry a build hash, so they are discovered from
# the site index instead of being hardcoded.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
fonts="$here/.fonts"
base="https://opencode.ai"
mkdir -p "$fonts"

index="$(curl -fsS "$base/")"

mono="$(printf '%s' "$index" | grep -oE '_build/assets/openmono-regular-latin-[A-Za-z0-9_-]+\.woff2' | head -1)"
sans="$(printf '%s' "$index" | grep -oE '_build/assets/inter-latin-[A-Za-z0-9_-]+\.woff2' | head -1)"

if [ -z "$mono" ] || [ -z "$sans" ]; then
  printf 'could not find openmono/inter asset links on %s\n' "$base" >&2
  exit 1
fi

curl -fsS "$base/$mono" -o "$fonts/openmono.woff2"
curl -fsS "$base/$sans" -o "$fonts/inter.woff2"
printf 'fonts in %s\n' "$fonts"
