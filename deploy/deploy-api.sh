#!/usr/bin/env bash
# Called on the existing server after GitHub Actions has tested and uploaded one commit.
set -euo pipefail
umask 077
fail() { printf '%s\n' "$1" >&2; exit 1; }
[[ $# -ge 2 && $# -le 3 ]] || fail 'Usage: deploy-api.sh RELEASE_DIRECTORY COMMIT_SHA [APP_DIRECTORY]'
release=$(realpath -e -- "$1")
revision=$2
app=$(realpath -e -- "${3:-/opt/jeongchongmu}")
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || fail 'A full commit SHA is required.'
[[ "$app" != / && "$release" == "$app"/.deploy-incoming/* ]] || fail 'The release must be inside the application deployment directory.'
for command in docker flock curl sha256sum; do command -v "$command" >/dev/null || fail "Missing command: $command"; done
[[ -f "$app/.env.production" && -f "$app/deploy/backup-db.sh" ]] || fail 'Existing server environment and backup script are required.'
jar=backend/build/libs/jeongchongmu-api-0.1.0.jar
for file in "$jar" backend/Dockerfile backend/.dockerignore deploy-api.sh SHA256SUMS; do
  [[ -f "$release/$file" && ! -L "$release/$file" ]] || fail "Missing release file: $file"
done
(cd "$release" && sha256sum --check --strict SHA256SUMS)
exec 8>"$app/.api-deploy.lock"
flock -n 8 || fail 'Another API deployment is already running.'

# Preserve the running stack's Compose overrides (memory limits, test registration, etc.).
container=$(docker ps -q --filter label=com.docker.compose.project=jeongchongmu-prod --filter label=com.docker.compose.service=api)
[[ -n "$container" && "$container" != *$'\n'* ]] || fail 'Exactly one existing API container is required.'
config_files=$(docker inspect --format '{{index .Config.Labels "com.docker.compose.project.config_files"}}' "$container")
IFS=, read -r -a configs <<< "$config_files"
compose_args=(--project-name jeongchongmu-prod --env-file "$app/.env.production")
config_count=0
for config in "${configs[@]}"; do
  config=$(realpath -e -- "$config")
  [[ "$config" == "$app"/* ]] || fail 'Compose configuration must stay inside the application directory.'
  # Replace the prior release override rather than accumulating old image selections.
  [[ "$config" == "$app"/.deploy-incoming/*/compose.release.yml ]] && continue
  compose_args+=(-f "$config")
  config_count=$((config_count+1))
done
(( config_count > 0 )) || fail 'No existing Compose configuration was found.'
image="jeongchongmu-api-release:$revision"
override="$release/compose.release.yml"
printf 'services:\n  api:\n    image: "%s"\n' "$image" > "$override"
compose() { docker compose "${compose_args[@]}" -f "$override" "$@"; }
old_image=$(docker inspect --format '{{.Image}}' "$container")
printf 'Previous image: %s\nNew commit: %s\n' "$old_image" "$revision"
printf '%s\n' "$old_image" > "$release/previous-image.txt"

# Build and back up before replacing the running container. Neither failure restarts the API.
docker build --tag "$image" "$release/backend"
sh "$app/deploy/backup-db.sh" "$app/.env.production" /var/backups/jeongchongmu
compose up -d --no-deps --no-build api
healthy=false
for ((attempt=0;attempt<60;attempt++)); do
  current=$(compose ps -q api)
  if [[ -n "$current" ]]; then
    health=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}missing{{end}}' "$current")
    if [[ "$health" == healthy ]]; then healthy=true;break;fi
    [[ "$health" != unhealthy ]] || break
  fi
  sleep 3
done
if [[ "$healthy" != true ]]; then
  compose logs --tail=80 api >&2
  fail 'API readiness failed. The previous image is recorded; inspect migrations before choosing a rollback.'
fi
curl --fail --silent --show-error --max-time 15 --retry 3 --retry-delay 2 --retry-all-errors https://api.jeongchongmu.app/health/ready

# Keep the existing manual JAR deployment path usable, preserving its owner's write access.
for file in "$jar" backend/Dockerfile backend/.dockerignore; do
  destination="$app/$file"
  mkdir -p -- "$(dirname -- "$destination")"
  cp -- "$release/$file" "$destination.next"
  chmod 644 "$destination.next"
  if [[ -e "$destination" ]]; then chown --reference="$destination" "$destination.next";else chown --reference="$(dirname -- "$destination")" "$destination.next";fi
  mv -f -- "$destination.next" "$destination"
done
printf 'commit=%s\nimage=%s\nprevious_image=%s\ndeployed_at=%s\n' "$revision" "$image" "$old_image" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$app/.last-deployment"
printf '\nAPI deployment complete: %s\n' "$revision"
