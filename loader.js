// Loads the collector's data files, then starts the app.
(async () => {
  const view = document.getElementById('view');
  const get = async (f, fb) => { try { const r = await fetch('data/' + f + '?v=' + Date.now()); if (!r.ok) throw 0; return await r.json(); } catch (e) { return fb; } };
  const [latest, daily, risers, ai] = await Promise.all([get('latest.json', null), get('daily.json', {}), get('risers.json', { list: [] }), get('ai.json', {})]);
  if (!latest || !latest.games || !latest.games.length) {
    view.innerHTML = '<h1>No data yet</h1><p class="mute">The collector hasn\'t run yet. Open the Actions tab on GitHub and run “Collect Roblox data” once, then refresh this page in a few minutes.</p>';
    return;
  }
  // last 30 complete days (UTC), ending yesterday
  const end = new Date(latest.as_of); end.setUTCHours(0, 0, 0, 0); end.setUTCDate(end.getUTCDate() - 1);
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(end); d.setUTCDate(d.getUTCDate() - 29 + i); return d.toISOString().slice(0, 10); });
  const H = {};
  for (const [p, byDay] of Object.entries(daily)) {
    const row = days.map(d => byDay[d] ?? null);
    if (row.filter(v => v != null).length >= 2) H[p] = row;
  }
  Object.assign(window, { SNAP: latest.as_of, RAW: latest.games, H, HSTART: days[0], HSCALE: 1, RISERS: risers.list || [], AI: ai || {}, LIVE: true });
  const s = document.createElement('script'); s.src = 'app.js?v=' + Date.now(); document.body.appendChild(s);
})();
