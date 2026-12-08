#!/bin/bash
# 3D model for a board page (Board.astro "3D model" view).
#
#   scripts/kicad/model.sh <board.kicad_pcb> <slug> <dir with the repo's STEP files>
#
# 1. fix_models.py makes every model path resolve (see its header).
# 2. KiCad 10's CLI (docker image kicad/kicad:10.0) exports a GLB with copper,
#    mask and silk, every KICADn_3DMODEL_DIR pointed at the same stock folder.
# 3. pack_glb.mjs compresses it (meshopt), keeping one node per part.
# Then copy $BOARDS/out/<slug>.glb to public/boards/<slug>/board.glb and add the
# slug to src/data/boards/models.json from $BOARDS/<slug>/report.json.
# Stock models: download the ones a board names from
# gitlab.com/kicad/libraries/kicad-packages3D (raw/<tag>/<lib>.3dshapes/<name>.step).
set -e
pcb="$1"; slug="$2"; extra="$3"
BOARDS=${BOARDS:-/home/user/boards}; STOCK=${KICAD_STOCK3D:-/home/user/models3d}
here=$(cd "$(dirname "$0")" && pwd)
python3 -I "$here/fix_models.py" "$pcb" "$slug" "$extra" >/dev/null
E=""; for n in 5 6 7 8 9 10; do E="$E -e KICAD${n}_3DMODEL_DIR=/models"; done
docker run --rm --user root $E -v "$STOCK":/models:ro -v "$BOARDS":/b -w /b/$slug kicad/kicad:10.0 \
  kicad-cli pcb export glb --subst-models --include-tracks --include-pads --include-zones \
  --include-inner-copper --include-silkscreen --include-soldermask -f -o /b/$slug/$slug.glb $slug.kicad_pcb \
  2>&1 | grep -E "not found|Could not" || true
mkdir -p "$BOARDS/out"
node "$here/pack_glb.mjs" "$BOARDS/$slug/$slug.glb" "$BOARDS/out/$slug.glb" >/dev/null
