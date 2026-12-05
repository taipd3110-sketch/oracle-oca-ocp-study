#!/usr/bin/env bash
# Rebuild every question bank end-to-end from the original (read-only) Oracle folder.
# Usage: scripts/parse-dumps/build_banks.sh [/mnt/project-files/Oracle]
# Intermediates: raw/text/   Final JSON: public/dump/<exam>.json
set -euo pipefail

SRC="${1:-/mnt/project-files/Oracle}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
TXT="$ROOT/raw/text"
OUT="$ROOT/public/dump"
PY="python3 -I"
mkdir -p "$TXT" "$OUT"

# soffice <src.rtf> <dst.txt>
rtf2txt() {
  local tmp; tmp="$(mktemp -d)"
  cp "$1" "$tmp/in.rtf"
  soffice --headless --convert-to txt:Text --outdir "$tmp" "$tmp/in.rtf" >/dev/null 2>&1
  mv "$tmp/in.txt" "$2"
  rm -rf "$tmp"
}

# parse <exam> <source[!]> <txt>  -> raw/text/<exam>.<source>.json
parse() {
  local id="${2%!}"
  $PY "$HERE/parse.py" "$1" "$2" "$3" > "$TXT/$1.$id.json"
  echo "$TXT/$1.$id.json"
}

# ---- 1z0-082 ----
rtf2txt "$SRC/OCA 2019/1.1.1z0-082_June2021_85q.rtf" "$TXT/1z0-082.oca-85q.txt"
pdftotext -layout "$SRC/OCA 2019/1.2.1Z0-082 V13.25_145q.pdf" "$TXT/1z0-082.oca-145q.txt"
$PY "$HERE/merge.py" "$OUT/1z0-082.json" \
  "$(parse 1z0-082 'oca-85q!' "$TXT/1z0-082.oca-85q.txt")" \
  "$(parse 1z0-082 'oca-145q!' "$TXT/1z0-082.oca-145q.txt")"

# ---- 1z0-083 ----
rtf2txt "$SRC/OCP 2019/2.1.1z0-083_Oct_edited_v2.2_89q.rtf" "$TXT/1z0-083.ocp-89q.txt"
pdftotext "$SRC/OCP 2019/2.2.1Z0-083 V13.75_98q.pdf" "$TXT/1z0-083.ocp-98q.txt"
pdftotext "$SRC/OCP 2019/2.4.1z0-083 08_23q moi_2023.08.10_TungAnh-OAZ18.pdf" "$TXT/1z0-083.ocp-23q.txt"
$PY "$HERE/merge.py" "$OUT/1z0-083.json" \
  "$(parse 1z0-083 'ocp-89q!' "$TXT/1z0-083.ocp-89q.txt")" \
  "$(parse 1z0-083 'ocp-98q!' "$TXT/1z0-083.ocp-98q.txt")" \
  "$(parse 1z0-083 'ocp-23q' "$TXT/1z0-083.ocp-23q.txt")"

# ---- legacy 12c / 11g ----
legacy() {  # legacy <num> <relative pdf path>
  local exam="1z0-$1" t="$TXT/1z0-$1.legacy-$1.txt"
  pdftotext -layout "$SRC/$2" "$t"
  $PY "$HERE/merge.py" "$OUT/$exam.json" "$(parse "$exam" "legacy-$1!" "$t")"
}
legacy 061 "OCA12C/1z0-061.pdf"
legacy 062 "OCA12C/1z0-062_Admin1_20200707_400q.pdf"
legacy 071 "OCA12C/1z0-071_SQL Fund_Dump_20200804_v1.pdf"
legacy 053 "OCP12C/1.OCP 11g_1z0-053/_1z0-053_698q_v12.pdf"
