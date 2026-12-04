#!/usr/bin/env bash
# 나눔스퀘어 네오를 이 페이지에 쓰인 글자만 남겨 fonts/ 아래에 만든다.
# 원본 한 벌이 약 740KB라서 그대로 쓰면 무겁다. 문구를 고치면 이 스크립트를 다시 실행한다.
# 필요: fonttools(pyftsubset), curl
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=https://hangeul.pstatic.net/hangeul_static/webfont/NanumSquareNeo
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# 페이지와 스크립트에 들어 있는 모든 글자 + 사용자가 입력할 수 있는 ASCII
{ cat index.html app.js port3d.js; printf '%s' "$(printf '%b' "$(printf '\\x%02x' $(seq 32 126))")"; } > "$TMP/text.txt"

mkdir -p fonts
for pair in 400:bRg 700:cBd 800:dEb; do
  weight=${pair%%:*}; code=${pair##*:}
  curl -fsSL -o "$TMP/$code.ttf" "$SRC/NanumSquareNeoTTF-$code.ttf"
  pyftsubset "$TMP/$code.ttf" --text-file="$TMP/text.txt" --layout-features='*' --flavor=woff \
    --output-file="fonts/nanumsquareneo-$weight.woff"
done
ls -l fonts
