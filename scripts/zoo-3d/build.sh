#!/usr/bin/env bash
# 3Dどうぶつえんの動物アセットを再生成する。
#   scripts/zoo-3d/build.sh                 # 全動物
#   scripts/zoo-3d/build.sh elephant        # 指定した動物だけ
#   QA_DIR=/tmp/zoo3d-qa scripts/zoo-3d/build.sh elephant   # 品質確認用の画像・動画も書き出す
#
# 1. Blender（固定版）で形・骨格・モーションを生成し、GLB・モーション情報 JSON・.blend を書き出す
# 2. glTF Transform でキーフレームを間引き、meshopt 圧縮して public/models/zoo-3d/ へ置く
set -euo pipefail

cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-$(scripts/zoo-3d/setup-blender.sh)}
GLTF_TRANSFORM=(npx --yes @gltf-transform/cli@4.5.1)
ANIMALS=("$@")
if [[ ${#ANIMALS[@]} -eq 0 ]]; then
  for motion in scripts/zoo-3d/zoo3d/animals/*_motion.py; do
    name=${motion##*/}
    ANIMALS+=("${name%_motion.py}")
  done
fi

mkdir -p .cache
stage=$(mktemp -d "$PWD/.cache/zoo-build.XXXXXXXX")
trap 'rm -rf -- "$stage"' EXIT

for animal in "${ANIMALS[@]}"; do
  if [[ ! "$animal" =~ ^[a-z][a-z0-9_]*$ || ! -f scripts/zoo-3d/zoo3d/animals/${animal}_motion.py ]]; then
    echo "対象の動物が見つかりません: $animal" >&2
    exit 1
  fi
  work=$(mktemp -d "$stage/${animal}.XXXXXXXX")
  args=(--animal "$animal" --output-root "$work")
  if [[ -n "${QA_DIR:-}" ]]; then
    args+=(--qa "$QA_DIR/$animal")
  fi
  "$BLENDER" -b --factory-startup --python-exit-code 1 --python scripts/zoo-3d/build_animal.py -- "${args[@]}"

  glb="public/models/zoo-3d/$animal.glb"
  manifest="src/games/zoo-3d/models/$animal.json"
  blend="assets-src/zoo-3d/$animal.blend"
  for output in "$glb" "$manifest" "$blend"; do
    if [[ ! -s "$work/$output" ]]; then
      echo "生成結果がありません: $output" >&2
      exit 1
    fi
  done
  "${GLTF_TRANSFORM[@]}" resample "$work/$glb" "$work/resampled.glb" > /dev/null
  "${GLTF_TRANSFORM[@]}" prune "$work/resampled.glb" "$work/pruned.glb" > /dev/null
  "${GLTF_TRANSFORM[@]}" meshopt --level high "$work/pruned.glb" "$work/optimized.glb" > /dev/null
  test -s "$work/optimized.glb"
  # 同じ動物の並行ビルドでも3つの成果物を同じ世代に揃える。
  (
    flock -x 9
    mv "$work/optimized.glb" "$glb"
    mv "$work/$manifest" "$manifest"
    mv "$work/$blend" "$blend"
  ) 9>".cache/zoo-${animal}.lock"
  echo "[zoo3d] optimized $glb ($(( $(stat -c %s "$glb") / 1024 )) KiB)"
done
