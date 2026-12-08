#!/usr/bin/env bash
# Deploy the checked Expo SPA without replacing the API or its database.
set -euo pipefail
umask 022
fail() { printf '%s\n' "$1" >&2; exit 1; }
[[ $# -ge 2 && $# -le 3 ]] || fail 'Usage: deploy-web.sh RELEASE_DIRECTORY COMMIT_SHA [APP_DIRECTORY]'
release=$(realpath -e -- "$1")
revision=$2
app=$(realpath -e -- "${3:-/opt/jeongchongmu}")
[[ "$revision" =~ ^[0-9a-f]{40}$ ]] || fail 'A full commit SHA is required.'
[[ "$app" != / && "$release" == "$app"/.deploy-incoming/* ]] || fail 'The release must be inside the application deployment directory.'
for command in docker flock curl sha256sum; do command -v "$command" >/dev/null || fail "Missing command: $command"; done
[[ -f "$app/.env.production" && -f "$app/deploy/Caddyfile" ]] || fail 'Existing server environment and API Caddyfile are required.'
for file in web/index.html web/deployment.json Caddyfile.web compose.web.yml deploy-web.sh SHA256SUMS; do
  [[ -f "$release/$file" && ! -L "$release/$file" ]] || fail "Missing release file: $file"
done
[[ -z "$(find "$release/web" -type l -print -quit)" ]] || fail 'Web artifacts must not contain symlinks.'
(cd "$release" && sha256sum --check --strict SHA256SUMS)
grep -Fq "\"$revision\"" "$release/web/deployment.json" || fail 'The web artifact belongs to another commit.'
# Share the API lock, so changing the proxy and replacing the API cannot race.
exec 8>"$app/.api-deploy.lock"
flock -n 8 || fail 'Another production deployment is already running.'
container=$(docker ps -q --filter label=com.docker.compose.project=jeongchongmu-prod --filter label=com.docker.compose.service=proxy)
[[ -n "$container" && "$container" != *$'\n'* ]] || fail 'Exactly one existing proxy container is required.'
config_files=$(docker inspect --format '{{index .Config.Labels "com.docker.compose.project.config_files"}}' "$container")
IFS=, read -r -a configs <<< "$config_files"
compose_args=(--project-name jeongchongmu-prod --env-file "$app/.env.production")
for config in "${configs[@]}"; do
  config=$(realpath -e -- "$config")
  [[ "$config" == "$app"/* ]] || fail 'Compose configuration must stay inside the application directory.'
  [[ "$config" == "$app/deploy/compose.web.yml" ]] && continue
  compose_args+=(-f "$config")
done
(( ${#compose_args[@]} > 4 )) || fail 'No existing Compose configuration was found.'
compose() { docker compose "${compose_args[@]}" -f "$app/deploy/compose.web.yml" --profile public "$@"; }

# Validate the new proxy config before changing the running stack.
public_domain=$(docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$container" | sed -n 's/^PUBLIC_DOMAIN=//p')
[[ -n "$public_domain" ]] || fail 'The existing proxy must define PUBLIC_DOMAIN.'
docker run --rm --network none --entrypoint caddy \
  -e "PUBLIC_DOMAIN=$public_domain" \
  -v "$release/Caddyfile.web:/etc/caddy/Caddyfile:ro" \
  -v "$app/deploy/Caddyfile:/etc/caddy/api.Caddyfile:ro" \
  caddy:2-alpine validate --config /etc/caddy/Caddyfile --adapter caddyfile

web="$app/web"
release_name=$(basename -- "$release")
[[ "$release_name" =~ ^[a-zA-Z0-9_-]+$ ]] || fail 'Invalid release directory name.'
destination="$web/releases/$release_name"
[[ ! -e "$destination" ]] || fail 'This web release was already installed. Start a new workflow attempt.'
mkdir -p "$web/releases" "$web/shared"
cp -R -- "$release/web" "$destination"
chmod -R a+rX "$destination"
for directory in assets _expo; do
  if [[ -d "$destination/$directory" ]]; then
    mkdir -p "$web/shared/$directory"
    cp -R -- "$destination/$directory/." "$web/shared/$directory/"
  fi
done
chmod -R a+rX "$web/shared"
old_target=''
if [[ -L "$web/current" ]]; then old_target=$(readlink "$web/current");
elif [[ -e "$web/current" ]]; then fail 'web/current must be a managed symlink.'; fi
for file in Caddyfile.web compose.web.yml; do
  if [[ -f "$app/deploy/$file" ]]; then cp -p -- "$app/deploy/$file" "$release/previous-$file"; fi
done
rollback() {
  status=$?
  trap - EXIT
  if (( status != 0 )); then
    printf 'Web deployment failed; restoring the previous web configuration.\n' >&2
    if [[ -n "$old_target" ]]; then
      ln -s -- "$old_target" "$web/current.rollback-$release_name"
      mv -Tf -- "$web/current.rollback-$release_name" "$web/current"
    else
      rm -f -- "$web/current"
    fi
    for file in Caddyfile.web compose.web.yml; do
      if [[ -f "$release/previous-$file" ]]; then cp -p -- "$release/previous-$file" "$app/deploy/$file";
      else rm -f -- "$app/deploy/$file"; fi
    done
    if [[ -f "$app/deploy/compose.web.yml" ]]; then compose up -d --no-deps --force-recreate proxy || true;
    else docker compose "${compose_args[@]}" --profile public up -d --no-deps --force-recreate proxy || true; fi
  fi
  exit "$status"
}
trap rollback EXIT
for file in Caddyfile.web compose.web.yml; do
  cp -- "$release/$file" "$app/deploy/$file.next"
  chmod 644 "$app/deploy/$file.next"
  mv -f -- "$app/deploy/$file.next" "$app/deploy/$file"
done
ln -s -- "releases/$release_name" "$web/current.next-$release_name"
mv -Tf -- "$web/current.next-$release_name" "$web/current"
# Recreate only the proxy, keeping its existing Compose overrides and TLS volumes.
compose up -d --no-deps --force-recreate proxy
curl_options=(--fail --silent --show-error --max-time 15 --retry 8 --retry-delay 3 --retry-all-errors)
marker=$(curl "${curl_options[@]}" "https://eolmaa.com/deployment.json?release=$release_name")
[[ "$marker" == *"\"$revision\""* ]] || fail 'The public web host did not serve the checked release.'
curl "${curl_options[@]}" https://eolmaa.com/account/admin -o /dev/null
curl "${curl_options[@]}" https://eolmaa.com/health/ready
curl "${curl_options[@]}" https://api.eolmaa.com/health/ready
curl "${curl_options[@]}" https://api.jeongchongmu.app/health/ready
printf 'commit=%s\nrelease=%s\nprevious_target=%s\ndeployed_at=%s\n' "$revision" "$release_name" "$old_target" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > "$app/.last-web-deployment"
trap - EXIT
printf '\nWeb deployment complete: %s\n' "$revision"
