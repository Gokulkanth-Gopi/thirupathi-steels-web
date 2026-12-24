#!/bin/sh
# Re-light the 3D yard after editing components/home/yardModel.mjs. Needs Blender 5.3 and a GPU.
# usage: sh scripts/yard/bake.sh [samples]
set -e
T=$(mktemp -d); T=$(cygpath -m "$T" 2>/dev/null || echo "$T")
node scripts/yard/export.mjs "$T"
"${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}" -b --factory-startup -P scripts/yard/bake.py -- "$T" "$(pwd -W 2>/dev/null || pwd)/public/images/hero/yard" "$(pwd -W 2>/dev/null || pwd)/public/images/hero/yard/light.bin" "${1:-512}" | grep -E "BAKED|Error|error|line"
# half the size on the wire; yardScene.js unpacks it
gzip -9 -n -c public/images/hero/yard/light.bin > public/images/hero/yard/light.gz.bin && rm public/images/hero/yard/light.bin
