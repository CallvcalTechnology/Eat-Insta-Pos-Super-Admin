#!/usr/bin/env bash
# Proves every analytics file this admin copied from Eatinsta Insights is still
# Insights' own (EATINSTA_M2A_INSIGHTS_PLAN W2, m10; M2a-R36: one analytics UI
# for both sites).
#
#   scripts/check-insights-copies.sh [<path to the eatinsta-insights repo>] [<ref>]
#
# `scripts/copies-from-eatinsta-insights.tsv` names EVERY expected copy, so the
# check cannot be passed by deleting a copy or by dropping its provenance line -
# the two ways it was fooled before (security review, websites, finding 1). The
# comparison is against Insights' CURRENT head, not a pinned commit, so Insights
# moving away from a copy is noticed.
#
# Checks, in order:
#   1. every file the manifest names exists here, and a `line` or `changed` copy
#      starts with "From eatinsta-insights <sha> (<their path>)";
#   2. every file here that starts with such a line is in the manifest;
#   3. with Insights' repo in reach: their file still exists at <ref>, and a
#      `line` copy (after its first line) or a `whole` copy equals it.
#
# Without Insights' repo only 1 and 2 run, and the note printed says so. The
# repo is $1, else $EATINSTA_INSIGHTS_REPO, else a sibling of this one; the ref
# is $2, else $EATINSTA_INSIGHTS_REF, else HEAD.
#
# Prints nothing but that note when every copy is in step; prints each problem
# and exits 1 otherwise.

set -u

them=eatinsta-insights
root="$(cd "$(dirname "$0")/.." && pwd)"
manifest="scripts/copies-from-$them.tsv"
cd "$root" || exit 2

# The first line of a copy: "// From <them> <sha> (<their path>)" and then
# either "; keep in step." or ", changed …". The path may hold brackets of its
# own (a Next route group: src/app/(app)/layout.tsx) but never a comma or a
# semicolon, which is what ends it — the words after it may hold brackets too
# ("react/no-danger is an error (m4)").
line_re="^(//|/\*) From $them [0-9a-f]{7,40} \(([^,;]+)\)[,;]"

# "-" as the path asks for the manifest alone, with no comparison. It is for the
# one case the pair cannot do otherwise: a change that must land in BOTH sites,
# where whichever repo is committed first cannot yet see the other's half. Run
# the check again, with the path, once both commits are in.
repo="${1:-${EATINSTA_INSIGHTS_REPO:-}}"
if [ -z "$repo" ]; then
  for candidate in "$(dirname "$root")/$them" "$(dirname "$root")/$them-build"; do
    if [ -d "$candidate" ] && git -C "$candidate" rev-parse --git-dir >/dev/null 2>&1; then
      repo="$candidate"
      break
    fi
  done
fi
[ "$repo" = - ] && repo=''
if [ -n "$repo" ] && ! git -C "$repo" rev-parse --git-dir >/dev/null 2>&1; then
  echo "not a git repository: $repo" >&2
  exit 2
fi
ref="${2:-${EATINSTA_INSIGHTS_REF:-HEAD}}"

if [ ! -f "$manifest" ]; then
  echo "NO MANIFEST $manifest"
  exit 1
fi

failed=0
expected=0
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

say() {
  echo "$1"
  failed=1
}

# theirs <their path> → writes $tmp/theirs, or says why not.
theirs() {
  if ! git -C "$repo" show "$ref:$1" >"$tmp/theirs" 2>/dev/null; then
    say "GONE THERE $1: $them $ref has no such file"
    return 1
  fi
}

while IFS="$(printf '\t')" read -r mode here there; do
  case "$mode" in '' | '#'*) continue ;; esac
  if [ -z "${there:-}" ]; then
    say "UNREADABLE MANIFEST LINE: $mode ${here:-}"
    continue
  fi
  expected=$((expected + 1))
  echo "$here" >>"$tmp/named"

  if [ ! -f "$here" ]; then
    say "MISSING $here (the manifest expects it, copied from $them:$there)"
    continue
  fi

  if [ "$mode" != whole ]; then
    first="$(head -n 1 "$here")"
    if ! printf '%s\n' "$first" | grep -Eq "$line_re"; then
      say "NO PROVENANCE $here: its first line must say where it came from, and says: $first"
      continue
    fi
    said="$(printf '%s\n' "$first" | sed -nE "s#$line_re.*#\\2#p")"
    if [ "$said" != "$there" ]; then
      say "WRONG SOURCE $here: its line names $them:$said, the manifest $them:$there"
      continue
    fi
  fi

  [ -n "$repo" ] || continue
  theirs "$there" || continue
  case "$mode" in
    changed) continue ;;
    whole) cp "$here" "$tmp/ours" ;;
    *) tail -n +2 "$here" >"$tmp/ours" ;;
  esac
  if ! cmp -s "$tmp/ours" "$tmp/theirs"; then
    say "DIFFERS $here ($them $ref:$there)"
    diff -u "$tmp/theirs" "$tmp/ours" | head -40
  fi
done <"$manifest"

if [ "$expected" -eq 0 ]; then
  say "EMPTY MANIFEST $manifest: it must name every file copied from $them"
fi

# Nothing may carry a provenance line without being in the manifest, or the
# manifest stops being the whole list.
touch "$tmp/named"
while IFS= read -r file; do
  [ -f "$file" ] || continue
  printf '%s\n' "$(head -n 1 "$file")" | grep -Eq "$line_re" || continue
  grep -Fxq "$file" "$tmp/named" || say "UNREGISTERED $file: it says it came from $them but the manifest does not list it"
done < <(git ls-files --cached --others --exclude-standard | sort)

if [ -z "$repo" ]; then
  echo "note: the $expected copies were checked against the manifest but NOT compared: no $them repository" >&2
  echo "      was given or found (or \"-\" was passed)." >&2
  echo "      pass its path, or set EATINSTA_INSIGHTS_REPO, to compare them." >&2
fi

exit "$failed"
