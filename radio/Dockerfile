# Frequency 441 radio stack: Icecast2 (stream server) + Liquidsoap (automation)
# Passwords are NOT stored in the repo: templates are rendered at container
# start from .env (ICECAST_* variables) via envsubst.
FROM debian:stable-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends icecast2 liquidsoap gettext-base \
 && rm -rf /var/lib/apt/lists/*

COPY icecast.xml.template /radio/icecast.xml.template
COPY liquidsoap.liq.template /radio/liquidsoap.liq.template
COPY start.sh /radio/start.sh
RUN chmod +x /radio/start.sh && mkdir -p /radio/music/evening /radio/music/day /radio/music/jingles /var/run/icecast2

EXPOSE 8000
CMD ["/radio/start.sh"]
