# Frequency 441 — Liquidsoap playlist -> Icecast
# Music lives on the shared `music` volume (/radio/music), uploaded by admins.

set("log.file", false)
set("log.stdout", true)

# Weekly dayparting: heavier sound in the evening, calm during the day
evening = playlist(reload=3600, "/radio/music/evening")
day     = playlist(reload=3600, "/radio/music/day")
jingles = playlist(mode=random, reload=1800, "/radio/music/jingles")
requestqueue = request.queue(id="requests")

schedule = switch(track_sensitive=false, [
  ({ (18h-23h) or (0h-2h) }, evening),
  ({ 2h-9h },                jingles),
  ({ 9h-18h },               day)
])

# Listener requests (via the Telegram bot) always break into the air first
radio = fallback(track_sensitive=false, [ requestqueue, schedule ])

# Never let the stream go silent
radio = mksafe(radio)
radio = audio.normalize(radio)

output.icecast(
  %mp3(bitrate=128, samplerate=44100, stereo=true),
  host="localhost", port=8000,
  user="source", password="freq441-source",
  mount="stream.mp3",
  name="Frequency 441",
  description="Your mood frequency · 44.1 kHz",
  url="https://freq441.fm",
  genre="various",
  radio
)
