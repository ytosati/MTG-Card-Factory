#!/usr/bin/env bash
# spekko-lint: checks the rules of a Spekko project - spec IDs, their citations
# in code and tests, active rules that nothing tests, and metric criteria. In
# projects that used the earlier flow, also open decisions in approved slices
# and the milestones slices name. Needs bash, git and awk.
#
# Usage: bash spekko-lint.sh [project root]
# Exit: 0 clean or warnings only, 1 errors, 2 not a Spekko project.
#
# spekko-lint-version: 0.4.0

root=${1:-.}
cd "$root" 2> /dev/null || { echo "spekko-lint: cannot open $root" >&2; exit 2; }
[[ -f spekko/config.yaml ]] || { echo "spekko-lint: no spekko/config.yaml in $root" >&2; exit 2; }
git rev-parse --is-inside-work-tree > /dev/null 2>&1 || { echo "spekko-lint: $root is not a Git repository" >&2; exit 2; }

specs=()
slices=()
while IFS= read -r file; do
  case $file in
    spekko/specs/*.md) specs+=("$file") ;;
    spekko/slices/*.md) slices+=("$file") ;;
  esac
done < <(git ls-files --cached --others --exclude-standard -- spekko/specs spekko/slices | sort -u)
roadmap=()
[[ -f spekko/roadmap.md ]] && roadmap=(spekko/roadmap.md)

# Every uppercase ID-like token in tracked and new files; awk keeps only the
# prefixes the specs declare, so unrelated tokens are never reported.
citations=$(mktemp)
covered=$(mktemp)
trap 'rm -f "$citations" "$covered"' EXIT
git grep --untracked -nIoE '[A-Z][A-Z]+-(R|AC)[0-9]+' -- . ':(exclude)spekko/bin' > "$citations" 2> /dev/null

# IDs that tests and evaluations cite, also as part of a name (auth_ac7):
# anything outside spekko/ and the documents.
git grep --untracked -hIoiE '[a-z][a-z]+[-_](r|ac)[0-9]+' -- . ':(exclude)spekko' ':(exclude,glob)**/*.md' 2> /dev/null |
  sort -u > "$covered"

awk -v cfg=spekko/config.yaml -v cites="$citations" -v covered="$covered" '
  function err(loc, msg) { print "error: " loc ": " msg; errors++ }
  function warn(loc, msg) { print "warning: " loc ": " msg; warnings++ }

  FNR == 1 {
    if (FILENAME == cfg) kind = "config"
    else if (FILENAME == cites) kind = "cites"
    else if (FILENAME == covered) kind = "covered"
    else if (FILENAME == "spekko/roadmap.md") { kind = "roadmap"; has_roadmap = 1; msect = 0 }
    else if (FILENAME ~ /^spekko\/slices\//) { kind = "slice"; status = "" }
    else {
      kind = "spec"; fileprefix = ""; active = 0
      cap = FILENAME; sub(/^spekko\/specs\//, "", cap); sub(/[\/.].*$/, "", cap)
    }
  }

  kind == "config" {
    if ($0 ~ /^[^[:space:]#]/) { section = $0; sub(/:.*/, "", section); key = "" }
    else if (section == "tracked" && $0 ~ /^  [a-z_]+:/) { key = $0; sub(/^  /, "", key); sub(/:.*/, "", key) }
    if (section == "tracked" && key == "datasets" && $0 ~ /^[[:space:]]*-?[[:space:]]*id:/) {
      v = $0; sub(/^[^:]*id:[[:space:]]*/, "", v); sub(/[[:space:]]+#.*$/, "", v)
      gsub(/["\047]/, "", v); sub(/[[:space:]]+$/, "", v)
      datasets[v] = 1
    }
    if ($0 ~ /^[[:space:]]+spec_max_lines:/) { v = $0; sub(/^[^:]*:[[:space:]]*/, "", v); max_lines = v + 0 }
    next
  }

  kind == "spec" {
    speclines[FILENAME] = FNR
    if ($0 ~ /Status:[[:space:]]*active/) active = 1
    if ($0 ~ /^Prefix:[[:space:]]*[A-Z]/) {
      p = $0; sub(/^Prefix:[[:space:]]*/, "", p); sub(/[^A-Z].*$/, "", p)
      if ((p in prefix_cap) && prefix_cap[p] != cap)
        err(FILENAME ":" FNR, "prefix " p " is also used by the capability \"" prefix_cap[p] "\"")
      prefix_cap[p] = cap; known[p] = 1; fileprefix = p
    }
    if (match($0, /^- [A-Z][A-Z]+-(R|AC)[0-9]+/)) {
      id = substr($0, 3, RLENGTH - 2); rest = substr($0, RLENGTH + 1)
      if (rest ~ /^[0-9A-Za-z]/) next
      pre = id; sub(/-.*/, "", pre); known[pre] = 1
      loc = FILENAME ":" FNR
      if (id in defined) err(loc, id " is already defined at " defined[id])
      else defined[id] = loc
      if (fileprefix != "" && pre != fileprefix) err(loc, id " does not use the file prefix " fileprefix)
      if (rest ~ /^[^:]*:[[:space:]]*Removed\./) removed[id] = 1
      else if (active) must_test[++rules] = id
      if (id ~ /-AC[0-9]+$/ && !(id in removed)) {
        about = rest; sub(/:.*/, "", about)
        while (match(about, /[A-Z][A-Z]+-R[0-9]+/)) {
          has_criterion[substr(about, RSTART, RLENGTH)] = 1
          about = substr(about, RSTART + RLENGTH)
        }
      }
      if (id ~ /-AC[0-9]+$/ && rest ~ /:[[:space:]]*metric[[:space:]]/) {
        if (rest !~ /:[[:space:]]*metric[[:space:]]+[A-Za-z0-9_@.]+[[:space:]]+(>=|<=|==|>|<)[[:space:]]+-?[0-9]+(\.[0-9]+)?[[:space:]]+on[[:space:]]+eval[[:space:]]+"[^"]+"/)
          err(loc, id ": a metric criterion reads: metric <name> <op> <threshold> on eval \"<dataset id>\"")
        else {
          match(rest, /on[[:space:]]+eval[[:space:]]+"[^"]+"/)
          ds = substr(rest, RSTART, RLENGTH); sub(/^on[[:space:]]+eval[[:space:]]+"/, "", ds); sub(/"$/, "", ds)
          if (!(ds in datasets)) err(loc, id ": the evaluation set \"" ds "\" is not declared under tracked.datasets")
        }
      }
    }
    next
  }

  kind == "roadmap" {
    if ($0 ~ /^## /) msect = ($0 ~ /^## Milestones/)
    else if (msect && match($0, /^- M[0-9]+/)) milestones[substr($0, 3, RLENGTH - 2)] = 1
    next
  }

  kind == "slice" {
    if (match($0, /Milestone:[[:space:]]*M[0-9]+/)) {
      m = substr($0, RSTART, RLENGTH); sub(/^Milestone:[[:space:]]*/, "", m)
      named[FILENAME ":" FNR] = m
    }
    if ($0 ~ /^Status:[[:space:]]*[a-z]/) { s = $0; sub(/^Status:[[:space:]]*/, "", s); sub(/[^a-z].*$/, "", s); status = s }
    if (index($0, "[DECIDE]") > 0 && status ~ /^(approved|building|proving|closed|done)$/)
      err(FILENAME ":" FNR, "open [DECIDE] in a slice whose status is " status)
    next
  }

  kind == "cites" {
    n = split($0, part, ":"); id = part[n]; loc = part[1] ":" part[2]
    pre = id; sub(/-.*/, "", pre)
    if (!(pre in known)) next
    if (!(id in defined)) { err(loc, id " is not defined in spekko/specs"); next }
    if (loc == defined[id]) next
    if (id in removed) warn(loc, id " was removed")
    next
  }

  kind == "covered" { id = toupper($0); gsub(/_/, "-", id); tested[id] = 1; next }

  END {
    for (i = 1; i <= rules; i++) {
      id = must_test[i]
      if (id in tested) continue
      if (id ~ /-AC[0-9]+$/) warn(defined[id], id ": no test or evaluation cites it")
      else if (!(id in has_criterion)) warn(defined[id], id ": no criterion, test or evaluation cites it")
    }
    if (has_roadmap)
      for (loc in named)
        if (!(named[loc] in milestones)) err(loc, "milestone " named[loc] " is not listed under \"Milestones\" in spekko/roadmap.md")
    if (max_lines == 0) max_lines = 300
    for (f in speclines)
      if (speclines[f] > max_lines) warn(f, speclines[f] " lines, over limits.spec_max_lines (" max_lines "): split it into a folder")
    printf "spekko-lint: %d error(s), %d warning(s)\n", errors, warnings
    exit (errors > 0) ? 1 : 0
  }
' spekko/config.yaml "${roadmap[@]}" "${specs[@]}" "${slices[@]}" "$citations" "$covered"
