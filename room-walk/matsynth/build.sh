#!/bin/sh
# Matsynth の WGSL(upstream/)に包みを足し、naga で WebGL2 用の GLSL ES 3.00 に変換して gen/ へ出す。
# 使い方: NAGA=/path/to/naga sh build.sh     (naga は `cargo install naga-cli`)
set -e
cd "$(dirname "$0")"
NAGA=${NAGA:-naga}
mk() { # 出力名 包み 置き換え(sed 式)...
  out=$1; wrap=$2; shift 2
  cat upstream/tools.wgsl upstream/solid.wgsl "$wrap" > "gen/$out.wgsl"
  for e in "$@"; do sed -i '' -e "$e" "gen/$out.wgsl"; done
  "$NAGA" "gen/$out.wgsl" "gen/$out.frag" --entry-point fs --profile es300 --compact
  rm "gen/$out.wgsl"
  echo "gen/$out.frag $(wc -c < gen/$out.frag) bytes"
}
# 材料の番号は upstream/solid.wgsl の SOLID_* と同じ
num() { grep -E "^const SOLID_$1 = " upstream/solid.wgsl | sed -E 's/.*= *([0-9]+)u.*/\1u/'; }
mk pine       wrap_solid.wgsl   "s/%MATTER%/$(num PINE)/"       "s/%TINT%/0.7, 0.7, 0.7/"    "s/%WEAR%/0.0/"  "s/%GAIN%/${PINE_GAIN:-1.10, 1.35, 1.80}/"
mk floorboard wrap_solid.wgsl   "s/%MATTER%/$(num FLOORBOARD)/" "s/%TINT%/${FLOOR_TINT:-0.60, 0.50, 0.40}/" "s/%WEAR%/0.35/" "s/%GAIN%/1.0, 1.0, 1.0/"
mk plaster    wrap_overlay.wgsl "s/%MATTER%/$(num ${PLASTER:-MORTAR})/" "s/%TINT%/1.0, 1.0, 1.0/" "s/%STRENGTH%/${PLASTER_STRENGTH:-1.0}/"
