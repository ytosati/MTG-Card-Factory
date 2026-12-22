#!/usr/bin/env bash
# spekko-lint: checks the rules of a Spekko project - spec IDs, their citations
# in code and tests, active rules that nothing tests, and metric criteria. With
# existing_spec in the config, also the rules of a spec from before Spekko that
# nothing tests. In projects that used the earlier flow, also open decisions in
# approved slices and the milestones slices name. Needs bash, git and awk.
#
# Usage: bash spekko-lint.sh [project root]
# Exit: 0 clean or warnings only, 1 errors, 2 not a Spekko project.
#
# spekko-lint-version: 0.5.0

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

# The files listed under existing_spec, by key: "- path", or [path, path]. The
# key is empty for what is written outside files and manual_checks.
existing() {
  awk -v want="$1" '
    function show(v) {
      gsub(/["\047]/, "", v); gsub(/^[[:space:]]+|[[:space:]]+$/, "", v)
      if (key == want && v != "") print v
    }
    function show_list(v,  n, i, item) {
      sub(/^[^:]*:[[:space:]]*/, "", v); gsub(/[][{}]/, "", v)
      n = split(v, item, ","); for (i = 1; i <= n; i++) show(item[i])
    }
    /^[[:space:]]*#/ { next }
    { sub(/[[:space:]]+#.*$/, "") }
    /^[^[:space:]-]/ { on = ($0 ~ /^existing_spec:/); key = ""; if (on) show_list($0); next }
    !on { next }
    /^[[:space:]]+[a-z_]+:/ {
      key = $0; sub(/^[[:space:]]+/, "", key); sub(/:.*/, "", key)
      show_list($0)
      next
    }
    /^[[:space:]]*-[[:space:]]/ { v = $0; sub(/^[[:space:]]*-[[:space:]]+/, "", v); show(v) }
  ' spekko/config.yaml | tr -d '\r'
}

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

# A spec from before Spekko: "- ABC-12: text" is a rule and "- XYZ-3 (ABC-12):
# text" a criterion of it, in the same file or in another. Only tests,
# evaluations and manual checks count.
old_specs=()
skip_specs=()
manual_checks=()
old_errors=0
old_error() {
  echo "error: spekko/config.yaml: existing_spec: $1"
  old_errors=$((old_errors + 1))
}
while IFS= read -r file; do
  if [[ -f $file ]]; then
    old_specs+=("$file")
    skip_specs+=(":(exclude,literal)$file")
  else
    old_error "$file is not a file"
  fi
done < <(existing files)
while IFS= read -r file; do
  if [[ -f $file ]]; then manual_checks+=("$file"); else old_error "$file is not a file"; fi
done < <(existing manual_checks)
while IFS= read -r file; do
  old_error "$file goes under files: or manual_checks:"
done < <(existing "")

old_warnings=0
if ((${#old_specs[@]})); then
  while IFS= read -r line; do
    printf '%s\n' "$line"
    old_warnings=$((old_warnings + 1))
  done < <({
    echo "IDs that something checks"
    git grep --untracked -hIoiE '[a-z][a-z]+[-_]?[0-9]+' -- ':(icase)*test*' ':(icase)*spec.*' ':(icase)*eval*' ':(exclude)spekko' ':(exclude,glob)**/*.md' "${skip_specs[@]}" 2> /dev/null
    if ((${#manual_checks[@]})); then grep -hoE '[A-Z][A-Z]+-[0-9]+' "${manual_checks[@]}"; fi
  } | awk '
    # The rules a criterion names, in the parentheses after its ID. An ID with
    # the same prefix is another rule, not one that this checks.
    function names(text,  id, prefix) {
      prefix = item; sub(/-.*/, "", prefix)
      while (match(text, /[A-Z][A-Z]+-[0-9]+/)) {
        id = substr(text, RSTART, RLENGTH)
        if (index(id, prefix "-") != 1) has_criterion[id] = 1
        text = substr(text, RSTART + RLENGTH)
      }
    }
    FNR == 1 { file = ++files; name[file] = FILENAME; open = 0 }
    file == 1 { id = toupper($0); gsub(/[-_]/, "", id); tested[id] = 1; next }
    open {
      names($0 ~ /\)/ ? substr($0, 1, index($0, ")")) : $0)
      open = ($0 !~ /\)/ && $0 ~ /[^[:space:]]/)
      next
    }
    match($0, /^[-*][[:space:]]+[*`]*[A-Z][A-Z]+-[0-9]+/) {
      item = substr($0, 1, RLENGTH); sub(/^[-*][[:space:]]+[*`]*/, "", item)
      rest = substr($0, RLENGTH + 1)
      if (rest ~ /^[0-9A-Za-z_-]/ || rest ~ /^[^:]*:[*`]*[[:space:]]*Removed\./ || (item in seen)) next
      seen[item] = 1; ids[file, ++count[file]] = item
      if (rest !~ /^[*`]*[[:space:]]*\(/) next
      open = (rest !~ /\)/)
      names(open ? rest : substr(rest, 1, index(rest, ")")))
    }
    END {
      for (file = 2; file <= files; file++) {
        list = ""; missing = 0
        for (i = 1; i <= count[file]; i++) {
          item = ids[file, i]; plain = item; sub(/-/, "", plain)
          if (!(plain in tested) && !(item in has_criterion)) list = list (missing++ ? ", " : "") item
        }
        if (!count[file]) print "warning: " name[file] ": no rule written as \"- ABC-12: text\""
        else if (missing) print "warning: " name[file] ": " missing " of " count[file] " rules and criteria have no test or manual check: " list
      }
    }
  ' - "${old_specs[@]}")
fi

awk -v cfg=spekko/config.yaml -v errors="$old_errors" -v warnings="$old_warnings" -v cites="$citations" -v covered="$covered" '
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
