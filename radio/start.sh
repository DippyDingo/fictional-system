#!/bin/sh
# Start Icecast (stream server) and Liquidsoap (playlist automation) together.
# Configs are rendered from templates using ICECAST_* environment variables,
# so no credentials live in the repository.
set -e

: "${ICECAST_SOURCE_PASSWORD:?ICECAST_SOURCE_PASSWORD is not set — add it to .env (openssl rand -hex 16), see DEPLOY.md}"
: "${ICECAST_ADMIN_PASSWORD:?ICECAST_ADMIN_PASSWORD is not set — add it to .env (openssl rand -hex 16), see DEPLOY.md}"
ICECAST_RELAY_PASSWORD="${ICECAST_RELAY_PASSWORD:-$ICECAST_ADMIN_PASSWORD}"
ICECAST_ADMIN_USER="${ICECAST_ADMIN_USER:-admin}"
export ICECAST_SOURCE_PASSWORD ICECAST_RELAY_PASSWORD ICECAST_ADMIN_USER ICECAST_ADMIN_PASSWORD

mkdir -p /var/log/icecast2 /var/run/icecast2
envsubst < /radio/icecast.xml.template > /etc/icecast2/icecast.xml
envsubst < /radio/liquidsoap.liq.template > /radio/liquidsoap.liq

icecast2 -c /etc/icecast2/icecast.xml &
ICECAST_PID=$!

# Wait for the stream server before connecting Liquidsoap
sleep 3
liquidsoap --verbose /radio/liquidsoap.liq &
LIQUID_PID=$!

trap 'kill $LIQUID_PID $ICECAST_PID 2>/dev/null' INT TERM
wait -n $ICECAST_PID $LIQUID_PID 2>/dev/null || wait
