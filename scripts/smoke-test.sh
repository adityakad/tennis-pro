#!/usr/bin/env bash
# Starts an API image and checks that it really works. Usage: scripts/smoke-test.sh <image>
set -euo pipefail

image="${1:?usage: smoke-test.sh <image>}"
container=$(docker run -d -p 127.0.0.1::8080 "$image")
trap 'docker rm -f "$container" >/dev/null' EXIT
base="http://$(docker port "$container" 8080/tcp | head -n 1)"

fail() {
  echo "FAIL: $1" >&2
  docker logs --tail 50 "$container" >&2
  exit 1
}

for _ in $(seq 1 30); do
  curl -fs -o /dev/null "$base/health" && break
  sleep 1
done

[ "$(curl -s "$base/health")" = "Healthy" ] || fail "/health is not Healthy"
curl -fs "$base/api/meta" | grep -q '"players":400' || fail "the dataset was not seeded"
curl -fs -o /dev/null "$base/swagger/index.html" || fail "Swagger UI is not served"

# The site ships saved copies of these answers. They must match what this image really returns.
node "$(dirname "$0")/../web/scripts/save-results.mjs" --check "$base" || fail "the site's saved results are out of date"

# No admin key is configured here, so writes must be switched off
status=$(curl -s -o /dev/null -w '%{http_code}' -X DELETE "$base/api/matches/1")
[ "$status" = "403" ] || fail "DELETE without a configured key returned $status, expected 403"

[ "$(docker exec "$container" id -u)" != "0" ] || fail "the container runs as root"

echo "Smoke test passed"
