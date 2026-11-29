# Frequency 441 radio stack: Icecast2 (stream server) + Liquidsoap (automation)
FROM debian:stable-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends icecast2 liquidsoap \
 && rm -rf /var/lib/apt/lists/*

COPY icecast.xml /etc/icecast2/icecast.xml
COPY liquidsoap.liq /radio/liquidsoap.liq
COPY start.sh /radio/start.sh
RUN chmod +x /radio/start.sh && mkdir -p /radio/music/evening /radio/music/day /radio/music/jingles /var/run/icecast2

EXPOSE 8000
CMD ["/radio/start.sh"]
