/**
 * Live player + "now playing" polling.
 * Vanilla JS, no build step: toggles the stream, animates the vinyl,
 * refreshes track/show/listeners from /api/now every 30 s.
 */
(function () {
  const toggleBtn = document.querySelector('[data-player-toggle]');
  const vinyl = document.querySelector('[data-vinyl]');
  const card = document.querySelector('[data-now-card]');
  if (!toggleBtn) return;

  const t = (ru, en) => (document.documentElement.lang === 'ru' ? ru : en);
  let audio = null;
  let playing = false;
  const label = toggleBtn.querySelector('.btn-label');

  function setPlaying(state) {
    playing = state;
    toggleBtn.classList.toggle('is-playing', state);
    if (vinyl) vinyl.classList.toggle('vinyl-spin', state);
    label.textContent = state ? t('❚❚ Пауза', '❚❚ Pause') : t('▶ Включить эфир', '▶ Play live');
  }

  toggleBtn.addEventListener('click', () => {
    if (!audio) {
      audio = new Audio(`/stream?_=${Date.now()}`);
      audio.loop = true;
      audio.volume = 0.85;
      audio.addEventListener('playing', () => setPlaying(true));
      audio.addEventListener('pause', () => setPlaying(false));
      audio.addEventListener('error', () => {
        setPlaying(false);
        label.textContent = t('⚠ Поток недоступен', '⚠ Stream unavailable');
      });
    }
    if (playing) {
      audio.pause();
    } else {
      audio.play().catch(() => setPlaying(false));
    }
  });

  /* Poll /api/now to refresh the "now playing" card */
  async function refresh() {
    try {
      const res = await fetch('/api/now');
      if (!res.ok || !card) return;
      const data = await res.json();
      const el = (sel) => card.querySelector(sel);
      if (el('[data-now-title]')) el('[data-now-title]').textContent = data.track.title;
      if (el('[data-now-artist]')) el('[data-now-artist]').textContent = data.track.artist;
      if (el('[data-now-show]')) {
        const show = document.documentElement.lang === 'ru' ? data.show.title_ru : data.show.title_en;
        el('[data-now-show]').textContent = `${show} · ${data.show.start_time}`;
      }
      if (el('[data-now-listeners]')) {
        el('[data-now-listeners]').textContent = `◉ ${data.listeners} ${t('слушателей', 'listeners')}`;
      }
      const state = card.querySelector('.now-state');
      if (state) {
        state.classList.toggle('is-live', data.live);
        state.classList.toggle('is-demo', !data.live);
        state.textContent = data.live ? t('В ЭФИРЕ', 'ON AIR') : t('ДЕМО-ЭФИР', 'DEMO AIR');
      }
    } catch {
      /* offline — keep last state */
    }
  }
  refresh();
  setInterval(refresh, 30000);
})();
