#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C

pkg_dir=${1:?usage: check-release-version.sh <package-dir> <version> <prerelease>}
version=${2:?usage: check-release-version.sh <package-dir> <version> <prerelease>}
prerelease=${3:?usage: check-release-version.sh <package-dir> <version> <prerelease>}

number='(0|[1-9][0-9]*)'
identifier="($number|[0-9A-Za-z-]*[A-Za-z-][0-9A-Za-z-]*)"
pattern="^$number\\.$number\\.$number(-$identifier(\\.$identifier)*)?$"

if [[ ! $version =~ $pattern || ${#version} -gt 128 ]]; then
  echo 'Use a SemVer version such as 1.2.3 or 1.2.3-rc.1 (no v prefix or +metadata).' >&2
  exit 1
fi

case "$prerelease" in
  true) ;;
  false)
    if [[ $version == *-* ]]; then
      echo 'A version with a prerelease suffix requires the prerelease checkbox.' >&2
      exit 1
    fi
    ;;
  *)
    echo 'prerelease must be true or false.' >&2
    exit 1
    ;;
esac

pkg_json="$pkg_dir/package.json"
if [[ ! -f "$pkg_json" ]]; then
  echo "Missing $pkg_json" >&2
  exit 1
fi

pkg_version=$(node -p "JSON.parse(require('node:fs').readFileSync(process.argv[1], 'utf8')).version" "$pkg_json")
if [[ "$pkg_version" != "$version" ]]; then
  echo "$pkg_json version ($pkg_version) does not match requested release version ($version)." >&2
  exit 1
fi
