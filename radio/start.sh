#!/bin/sh
# Start Icecast (stream server) and Liquidsoap (playlist automation) together.
set -e

mkdir -p /var/log/icecast2 /var/run/icecast2
icecast2 -c /etc/icecast2/icecast.xml &
ICECAST_PID=$!

# Wait for the stream server before connecting Liquidsoap
sleep 3
liquidsoap --verbose /radio/liquidsoap.liq &
LIQUID_PID=$!

trap 'kill $LIQUID_PID $ICECAST_PID 2>/dev/null' INT TERM
wait -n $ICECAST_PID $LIQUID_PID 2>/dev/null || wait
