#!/bin/sh
# "XASSP: tuzatilgan reja" — Whiteboard Explainer. Rebuilds the film from this folder (voices are already in voices/).
set -e
LIB=${LIB:-/root/lemo-opuscar}
export LIB
HERE=$(cd "$(dirname "$0")" && pwd)
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the lemo-opuscar library folder"; exit 1; }
sh "$HERE/tools/fonts.sh"
"$LIB/.venv/bin/python" "$LIB/core/audio/sampler.py" --need "$HERE/music.py"
cd "$LIB"
node core/render/events.mjs "$HERE"
"$LIB/.venv/bin/python" "$HERE/music.py"
"$LIB/.venv/bin/python" "$HERE/mix.py"
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --out "$HERE/out/video.mp4"
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/haccp-tuzatilgan-kirill.mp4" 24 1
LIB="$LIB" node "$HERE/tools/subs.mjs" && "$LIB/.venv/bin/python" core/render/srt.py "$HERE/out/subs.json" "$HERE/subtitles_uz_kirill.srt"
node core/render/still.mjs "$HERE" 79 --q 'nosubs=1&nopens=1&poster=1' --prefix po_ --out "$HERE/out" && cp "$HERE/out/po_79.jpg" "$HERE/tuzatilgan-reja-kirill.jpg"
echo "built $HERE/haccp-tuzatilgan-kirill.mp4"
