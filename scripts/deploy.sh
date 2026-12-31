#!/usr/bin/env bash
#
# Usage: ./deploy.sh [deploy|rollback]
# Per-server settings live in ~/.config/mobility-deploy.env
# The Node version comes from .nvmrc in the repo

set -euo pipefail

REPO="$HOME/git/mobility-access-react"
APP="/var/www/mobilityaccess.org/mobility-access-react"
KEEP=5 # The number of previous builds to keep.

source "$HOME/.config/mobility-deploy.env"
: "${HEALTH_URL:?HEALTH_URL is not set}"
HEALTH_RESOLVE="${HEALTH_RESOLVE:-}"
BRANCH="${BRANCH:-}"   # empty = deploy the currently checked-out branch

current() { basename "$(readlink "$APP/build")"; }

activate() {
  ln -sfn "releases/$1" "$APP/build.tmp"
  mv -Tf "$APP/build.tmp" "$APP/build"   # atomic rename
  echo "Live: $1"
}

rollback() {
  local prev
  prev=$(ls -1 "$APP/releases" | awk -v c="$(current)" '$0==c{print p} {p=$0}')
  [[ -n "$prev" ]] || { echo "No earlier release" >&2; exit 1; }
  activate "$prev"
}

load_node() {
  [[ -f "$REPO/.nvmrc" ]] || { echo "No .nvmrc on this branch" >&2; exit 1; }

  # nvm isn't written for strict mode, so relax it briefly
  set +eu
  . "$HOME/.nvm/nvm.sh" --no-use
  nvm install   # installs if needed, then uses the .nvmrc version
  local nvm_status=$?
  set -eu

  [[ $nvm_status -eq 0 ]] || { echo "Could not load Node from .nvmrc" >&2; exit 1; }
  echo "Node: $(node -v)"
}

deploy() {
  cd "$REPO"
  [[ -z "$(git status --porcelain)" ]] || { echo "Uncommitted changes" >&2; exit 1; }

  if [[ -n "$BRANCH" ]]; then
    git checkout "$BRANCH"
  fi

  echo "Deploying branch: $(git rev-parse --abbrev-ref HEAD)"

  if git rev-parse --abbrev-ref '@{upstream}' >/dev/null 2>&1; then
    git pull --ff-only
  else
    echo "No upstream branch, deploying local commits only"
  fi

  load_node

  npm ci
  npm run lint
  npm run type-check
  npm run build
  [[ -s build/index.html ]] || { echo "Build has no index.html" >&2; exit 1; }

  local release previous
  release="$(date +%Y%m%d-%H%M%S)-$(git rev-parse --short HEAD)"
  previous="$(current)"

  rsync -rlt --chmod=D755,F644 build/ "$APP/releases/$release/"
  activate "$release"

  if ! curl -fsS --max-time 10 -o /dev/null \
       ${HEALTH_RESOLVE:+--resolve "$HEALTH_RESOLVE"} "$HEALTH_URL"; then
    echo "Health check failed, reverting" >&2
    activate "$previous"
    exit 1
  fi

  # Keep the newest $KEEP releases, and never delete the live one
  ls -1 "$APP/releases" | head -n -"$KEEP" | while read -r old; do
    [[ "$old" == "$(current)" ]] || rm -rf -- "$APP/releases/$old"
  done
}

main() {
  exec 9>"$HOME/.mobility-deploy.lock"
  flock -n 9 || { echo "Deploy already running" >&2; exit 1; }

  [[ -L "$APP/build" ]] || { echo "$APP/build is not a symlink, run the one-time setup first" >&2; exit 1; }

  case "${1:-deploy}" in
    deploy)   deploy ;;
    rollback) rollback ;;
    *) echo "Usage: $0 [deploy|rollback]" >&2; exit 1 ;;
  esac
}

# Keep on one line: git may replace this file while it runs
main "$@"; exit