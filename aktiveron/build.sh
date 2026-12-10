#!/bin/sh
# Rebuild the film from scratch: sh build.sh   (needs the Lemo-Opuscar library with the core and voice tiers)
set -e
LIB=${LIB:-/root/lemo-opuscar}
HERE=$(cd "$(dirname "$0")" && pwd)
export LIB
[ -f "$LIB/core/render/video.mjs" ] || { echo "set LIB to the library folder"; exit 1; }
PY="$LIB/.venv/bin/python"
cd "$LIB"
"$PY" "$HERE/tools/tts.py" "$HERE/lines.json" "$HERE/voices" --voice uz-UZ-MadinaNeural    # 1. voice (edge-tts, online; behind a TLS proxy set SSL_CERT_FILE)
THR=0.75 "$PY" "$HERE/tools/asr_uz.py"                                                    # 2. Whisper check of every line + word timings
"$PY" "$HERE/tools/words.py"                                                              # 3. word timings → Cyrillic caption words
node core/render/events.mjs "$HERE"                                                       # 4. picture events → events.json
"$PY" "$HERE/tools/subs.py" && "$PY" core/render/srt.py "$HERE/out/subs.json" "$HERE/subtitles_uz.srt"   # 5. subtitles
node core/render/readcheck.mjs "$HERE"                                                    # 6. on-screen text reading time
"$PY" "$HERE/mix.py"                                                                      # 7. score + foley + room + voice → out/mix.wav
node core/render/video.mjs "$HERE" --fps 24 --workers 4 --out "$HERE/out/video.mp4"       # 8. frames → video
sh core/render/mux.sh "$HERE/out/video.mp4" "$HERE/out/mix.wav" "$HERE/aktiveron.mp4" 24 0  # 9. mux, −14 LUFS, no grain
node core/render/still.mjs "$HERE" 26 --q nosub=1 --out "$HERE/out/still" --prefix p_ && cp "$HERE/out/still/p_26.jpg" "$HERE/poster.jpg"
