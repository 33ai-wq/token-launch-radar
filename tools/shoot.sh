#!/usr/bin/env bash
# Rekam tiga tangkapan layar dashboard untuk entri token-radar-01:
#  1-board.png     papan peringkat penuh (kolom bisa diurutkan, filter terlihat)
#  2-detail.png    satu protokol dibuka: matematika model + rencana farm
#  3-filtered.png  papan tersaring (kategori Dexs, diurutkan TVL)
# Aturan: sisi panjang <= 1440 px, sisi pendek >= 800 px, tiap berkas <= 512 KiB.
set -euo pipefail

REPO="/home/ubuntu/makefun/entry/token-launch-radar"
OUT="$REPO/out"
SHOTS="$REPO/screenshots"
CHROME="${CHROME:-/home/ubuntu/.cache/ms-playwright/chromium-1243/chrome-linux64/chrome}"
PAGE="file://$OUT/dashboard/index.html"

mkdir -p "$SHOTS"
shot() { # $1 = nama berkas, $2 = hash tampilan
  "$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars --force-device-scale-factor=1 \
    --window-size=1440,900 --virtual-time-budget=6000 --screenshot="$SHOTS/$1" "$PAGE#$2" >/dev/null 2>&1
  python3 - "$SHOTS/$1" <<'PY'
import struct, sys, zlib
p = sys.argv[1]
d = open(p, 'rb').read()
w, h = struct.unpack('>II', d[16:24])
print(f"  {p.split('/')[-1]}: {w}x{h}, {len(d)/1024:.0f} KiB")
assert max(w, h) <= 1440 and min(w, h) >= 800, "ukuran tangkapan tidak sesuai aturan"
assert len(d) <= 512 * 1024, "berkas di atas 512 KiB"
PY
}

echo "merekam tangkapan layar:"
shot 1-board.png    "view=board"
shot 2-detail.png   "view=board&sel=steakhouse-financial"
shot 3-filtered.png "view=board&cat=Dexs&sort=tvl_usd&dir=-1"
echo "selesai"
