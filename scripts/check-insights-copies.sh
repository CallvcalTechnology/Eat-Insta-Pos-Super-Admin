#!/usr/bin/env bash
# Proves the analytics files copied from Eatinsta Insights are still verbatim
# (EATINSTA_M2A_INSIGHTS_PLAN W2, m10; M2a-R36: one analytics UI for both sites).
#
#   scripts/check-insights-copies.sh <path to the eatinsta-insights repo>
#
# - Every file under src/ and test/ whose first line starts with
#   "// From eatinsta-insights <sha> (<path>);" (or "/* From eatinsta-insights "
#   in CSS) must equal, after that line, `git show <sha>:<path>` in that repo.
# - JSON files carry no line: each is listed in PROVENANCE.md as
#   "| <file> | eatinsta-insights <sha> (<path>) |" and compared whole.
#
# Prints nothing when every copy is equal. Prints each difference and exits 1
# otherwise.

set -u

if [ $# -ne 1 ] || [ ! -d "$1" ]; then
  echo "usage: $0 <path to eatinsta-insights>" >&2
  exit 2
fi
insights="$1"
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root" || exit 2

failed=0
checked=0
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# compare <local file> <sha> <path in insights> <skip first line: 1|0>
compare() {
  local file="$1" sha="$2" src="$3" skip="$4"
  if ! git -C "$insights" show "$sha:$src" >"$tmp/theirs" 2>/dev/null; then
    echo "MISSING $file: eatinsta-insights has no $sha:$src"
    failed=1
    return
  fi
  if [ "$skip" = 1 ]; then tail -n +2 "$file" >"$tmp/ours"; else cp "$file" "$tmp/ours"; fi
  if ! cmp -s "$tmp/ours" "$tmp/theirs"; then
    echo "DIFFERS $file (eatinsta-insights $sha:$src)"
    diff -u "$tmp/theirs" "$tmp/ours" | head -40
    failed=1
  fi
  checked=$((checked + 1))
}

while IFS= read -r file; do
  first="$(head -n 1 "$file")"
  case "$first" in
    "// From eatinsta-insights "* | "/* From eatinsta-insights "*) ;;
    *) continue ;;
  esac
  sha="$(printf '%s\n' "$first" | sed -nE 's#^(//|/\*) From eatinsta-insights ([0-9a-f]{7,40}) \(([^)]+)\);.*#\2#p')"
  src="$(printf '%s\n' "$first" | sed -nE 's#^(//|/\*) From eatinsta-insights ([0-9a-f]{7,40}) \(([^)]+)\);.*#\3#p')"
  if [ -z "$sha" ] || [ -z "$src" ]; then
    echo "UNREADABLE provenance line in $file: $first"
    failed=1
    continue
  fi
  compare "$file" "$sha" "$src" 1
done < <(git ls-files --cached --others --exclude-standard -- src test | sort)

if [ -f PROVENANCE.md ]; then
  while IFS='|' read -r file sha src; do
    if [ ! -f "$file" ]; then
      echo "MISSING $file (listed in PROVENANCE.md)"
      failed=1
      continue
    fi
    compare "$file" "$sha" "$src" 0
  done < <(sed -nE 's#^\| `?([^ `|]+\.json)`? \| eatinsta-insights ([0-9a-f]{7,40}) \(`?([^)`]+)`?\) \|.*#\1|\2|\3#p' PROVENANCE.md)
fi

if [ "$checked" -eq 0 ]; then
  echo "no copies from eatinsta-insights were found"
  exit 1
fi
exit "$failed"
