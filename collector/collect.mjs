// Roblox Dev Intelligence Hub — data collector.
// Runs on GitHub Actions. No packages needed (Node 20+).
//
//   node collector/collect.mjs            -> Roblox snapshot (hourly)
//   node collector/collect.mjs --backfill -> also pull 30-day history from CCUCheck (daily)
//
// Writes:
//   data/latest.json  games now: [universeId, placeId, name, playing, up, down, genre, visits, favorites, created, flags, developer]
//   data/hourly.json  { placeId: [[unixHour, players], ...] }  last 14 days, our own snapshots
//   data/daily.json   { placeId: { "YYYY-MM-DD": avgPlayers } } up to 365 days (own snapshots + CCUCheck backfill)
//   data/risers.json  CCUCheck weekly risers
//
// Never invents data: a day with no reading stays missing.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const DATA = new URL("../data/", import.meta.url);
const MAX_GAMES = 400;
const KEEP_HOURLY_DAYS = 14;
const KEEP_DAILY_DAYS = 365;
const UA = "RobloxDevIntelHub/1.0 (github actions collector)";
const CCU_KEY = process.env.CCUCHECK_KEY || "";
const BACKFILL = process.argv.includes("--backfill");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function getJSON(url, headers = {}, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json", ...headers } });
      const body = await res.text();
      let json = null;
      try { json = JSON.parse(body); } catch { /* not json */ }
      if (res.status === 429 || res.status >= 500) {
        const wait = Number(res.headers.get("retry-after")) || json?.error?.retry_after || 5 * i;
        log(`  ${res.status} on ${url.slice(0, 90)}… waiting ${wait}s`);
        await sleep(wait * 1000);
        continue;
      }
      return { status: res.status, json };
    } catch (e) {
      log(`  network error (${e.message}), try ${i}/${tries}`);
      await sleep(3000 * i);
    }
  }
  return { status: 0, json: null };
}

async function load(name, fallback) {
  try { return JSON.parse(await readFile(new URL(name, DATA), "utf8")); } catch { return fallback; }
}
async function save(name, obj) {
  await mkdir(DATA, { recursive: true });
  await writeFile(new URL(name, DATA), JSON.stringify(obj));
}

/* ---------- 1. Roblox: which games, and how many are playing now ---------- */
const FLAG = { "Top Trending": "T", "Up-and-Coming": "U", "Top Playing Now": "P", "Top Earning": "E", "Top Rated": "R" };

async function robloxSnapshot() {
  const sid = randomUUID();
  const games = new Map();
  let token = "";
  for (let page = 0; page < 8; page++) {
    const url = `https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=${sid}&device=all&country=all` +
      (token ? `&sortsPageToken=${encodeURIComponent(token)}` : "");
    const { json } = await getJSON(url);
    if (!json) { log("  explore page failed, stopping list"); break; }
    for (const s of json.sorts || []) {
      for (const g of s.games || []) {
        if (!games.has(g.universeId)) games.set(g.universeId, {
          id: g.universeId, place: g.rootPlaceId, name: g.name, players: g.playerCount || 0,
          up: g.totalUpVotes || 0, down: g.totalDownVotes || 0, genre: g.genreL1 || "", lists: new Set(),
        });
        games.get(g.universeId).lists.add(s.sortDisplayName || "");
      }
    }
    token = json.nextSortsPageToken;
    if (!token) break;
    await sleep(500);
  }
  log(`Roblox charts: ${games.size} games`);

  let keep = [...games.values()].filter((g) => g.players >= 300 ||
    [...g.lists].some((l) => /Trending|Up-and-Coming/.test(l)));
  keep.sort((a, b) => b.players - a.players);
  keep = keep.slice(0, MAX_GAMES);

  for (let i = 0; i < keep.length; i += 50) {
    const ids = keep.slice(i, i + 50).map((g) => g.id).join(",");
    const { json } = await getJSON(`https://games.roblox.com/v1/games?universeIds=${ids}`);
    for (const x of json?.data || []) {
      const g = games.get(x.id);
      if (!g) continue;
      Object.assign(g, {
        visits: x.visits ?? null, fav: x.favoritedCount ?? null, created: (x.created || "").slice(0, 10),
        dev: x.creator?.name || "", players: x.playing ?? g.players, name: x.name || g.name,
        desc: (x.description || "").replace(/\s+/g, " ").slice(0, 600),
      });
    }
    await sleep(400);
  }
  // pictures: square icon + 16:9 thumbnail (Roblox CDN links)
  const ok = keep.filter((g) => g.visits != null);
  for (let i = 0; i < ok.length; i += 100) {
    const ids = ok.slice(i, i + 100).map((g) => g.id).join(",");
    const ic = await getJSON(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${ids}&returnPolicy=PlaceHolder&size=150x150&format=Webp&isCircular=false`);
    for (const x of ic.json?.data || []) { const g = games.get(x.targetId); if (g && x.state === "Completed") g.ico = x.imageUrl; }
    const th = await getJSON(`https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${ids}&countPerUniverse=1&defaults=true&size=768x432&format=Webp&isCircular=false`);
    for (const x of th.json?.data || []) { const g = games.get(x.universeId); const t = (x.thumbnails || [])[0]; if (g && t && t.state === "Completed") g.img = t.imageUrl; }
    await sleep(400);
  }
  DESC = new Map(ok.map((g) => [String(g.place), { name: g.name, genre: g.genre, desc: g.desc || "" }]));
  return keep.filter((g) => g.visits != null).map((g) => [
    g.id, g.place, g.name, g.players, g.up, g.down, g.genre, g.visits, g.fav, g.created,
    [...g.lists].map((l) => FLAG[l] || "").join("").replace(/(.)(?=.*\1)/g, ""), g.dev, g.ico || "", g.img || "", mechanicsOf(g),
  ]);
}

/* ---------- 1b. Mechanics, read from each game's title + description ---------- */
const MECH_RULES = [
  ["rebirth", /rebirth|prestige|ascen(d|sion)/],
  ["hatch", /hatch|\beggs?\b|\bpets?\b/],
  ["steal", /steal|\brob\b|snipe|heist/],
  ["trade", /\btrad(e|es|ing)\b/],
  ["tycoon", /tycoon|dropper|conveyor/],
  ["obby", /\bobby\b|parkour|checkpoint/],
  ["rng", /\brng\b|\broll(s|ing)? for\b|\bauras?\b|\bluck(y)?\b/],
  ["fish", /fis(c)?h|\brods?\b|\breel\b/],
  ["dig", /\bdig|\bmin(e|es|ing)\b|drill|excavat/],
  ["survive", /surviv|\bwaves?\b|\bnights?\b/],
  ["build", /\bbuild|\bplots?\b|decorat/],
  ["ragdoll", /ragdoll|physics|\bcrash|fling/],
  ["throw", /\bthrow|\blaunch|\bkick/],
  ["upgrade", /upgrade/],
  ["collect", /collect/],
  ["pvp", /\bpvp\b|duel|\bfight|battle|shoot|\bguns?\b|sword/],
  ["coop", /friends|co-?op|team up|squad/],
  ["rp", /roleplay|\brp\b/],
  ["vehicle", /\bcars?\b|\bdriv(e|ing)\b|vehicle|\bbikes?\b|\bplanes?\b|\bboats?\b/],
  ["horror", /horror|monster|scary|jumpscare/],
  ["cards", /\bcards?\b|\bpacks?\b/],
  ["quests", /quest|mission/],
  ["craft", /\bcraft|\bmerge|\bfuse|\bforg(e|ing)\b/],
  ["idle", /\bafk\b|\bidle\b|offline (earn|cash|income)/],
  ["codes", /\bcodes?\b/],
];
const mechanicsOf = (g) => {
  const t = `${g.name} ${g.desc || ""}`.toLowerCase();
  return MECH_RULES.filter(([, re]) => re.test(t)).map(([id]) => id).join("|");
};

/* ---------- 2. CCUCheck: 30-day daily history + weekly risers ---------- */
const ccuHeaders = () => (CCU_KEY ? { Authorization: `Bearer ${CCU_KEY}` } : {});

async function ccuCompare(placeIds) {
  // returns { placeId: [[date, players], ...] }; splits a batch when one game in it is unavailable
  const out = {};
  const queue = [];
  for (let i = 0; i < placeIds.length; i += 8) queue.push(placeIds.slice(i, i + 8));
  let calls = 0;
  const budget = CCU_KEY ? 400 : 40;
  while (queue.length && calls < budget) {
    const ids = queue.shift();
    const { status, json } = await getJSON(`https://ccucheck.com/api/v1/compare?ids=${ids.join(",")}&days=30`, ccuHeaders());
    calls++;
    if (json?.data?.games) {
      for (const g of json.data.games) out[g.place_id] = (g.daily || []).map((d) => [d.date, d.players]);
    } else if (status === 401 || status === 403) {
      log("  CCUCheck refused the key (check the CCUCHECK_KEY secret)"); break;
    } else if (status === 429 || status === 0) {
      log("  CCUCheck limit reached, stopping for today"); break;
    } else if (ids.length > 1) {
      const h = Math.ceil(ids.length / 2);
      queue.unshift(ids.slice(0, h), ids.slice(h));
    } // a single unavailable game is skipped
    await sleep(3200); // stays under 20 requests a minute
  }
  log(`CCUCheck: ${Object.keys(out).length} games of history in ${calls} calls`);
  return out;
}

async function ccuRisers() {
  const { json } = await getJSON("https://ccucheck.com/api/v1/rising?period=week&direction=rising&min_players=1000&limit=20", ccuHeaders());
  return (json?.data || []).map((g) => [String(g.place_id), g.name, g.players_now, g.change_percent]);
}

/* ---------- 3. AI research with free providers from github.com/mnfst/awesome-free-llm-apis ---------- */
// Tried in order. Providers with a key run only if you add that key as a repository secret.
// The last one (OVHcloud) needs no key at all, so AI research works out of the box.
let DESC = new Map();
const AI_PER_DAY = 25;
const TREND_IDS = "steal, horror, ragdoll, throw, incr, job, build, fish, pets, anime, cards, brainrot, sport, rp, pvp, party";
const PROVIDERS = [
  { name: "Groq", url: "https://api.groq.com/openai/v1/chat/completions", model: "openai/gpt-oss-20b", key: process.env.GROQ_API_KEY, wait: 3000 },
  { name: "Google Gemini", url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", model: "gemini-2.5-flash", key: process.env.GEMINI_API_KEY, wait: 5000 },
  { name: "OpenRouter", url: "https://openrouter.ai/api/v1/chat/completions", model: "google/gemma-4-31b-it:free", key: process.env.OPENROUTER_API_KEY, wait: 4000 },
  { name: "OVHcloud (no key)", url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions", model: "Meta-Llama-3_3-70B-Instruct", key: "", keyless: true, wait: 31000 },
].filter((p) => p.key || p.keyless);

async function askAI(p, prompt) {
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (p.key) headers.Authorization = `Bearer ${p.key}`;
  const res = await fetch(p.url, { method: "POST", headers, body: JSON.stringify({ model: p.model, temperature: 0.3,
    messages: [{ role: "system", content: "You analyze Roblox games for developers. Be factual and brief. Never invent numbers. Reply with one JSON object only." }, { role: "user", content: prompt }] }) })
    .catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
  if (!res.ok) return { error: `${res.status} ${(await res.text()).slice(0, 100)}` };
  try {
    const j = await res.json();
    const txt = j.choices[0].message.content || "";
    const m = txt.match(/\{[\s\S]*\}/);
    return { data: JSON.parse(m ? m[0] : txt) };
  } catch (e) { return { error: "unreadable reply" }; }
}

async function aiResearch(latest) {
  const ai = await load("ai.json", {});
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const todo = latest.map((g) => String(g[1])).filter((p) => !ai[p] || ai[p].date < weekAgo).slice(0, AI_PER_DAY);
  let done = 0, pi = 0;
  const aiStart = Date.now();
  for (const p of todo) {
    if (Date.now() - aiStart > 15 * 60e3) { log("AI: 15-minute budget used, the rest wait for tomorrow"); break; }
    const d = DESC.get(p);
    if (!d) continue;
    const prompt = `Roblox game: "${d.name}" (genre: ${d.genre}).\nDescription: ${d.desc || "(none)"}\n\n` +
      `Using only the title and description, return JSON with keys: core_loop, progression, collection, monetization, replayability, presentation (one or two short sentences each; say "Not clear from the description" when unknown), ` +
      `why_popular (array of up to 3 short reasons, framed as possibilities), trends (array of the ids that fit, chosen only from: ${TREND_IDS}).`;
    let got = null;
    while (pi < PROVIDERS.length) {
      const prov = PROVIDERS[pi];
      let r = await askAI(prov, prompt);
      for (let t = 0; t < 2 && r.error && r.error.startsWith("429"); t++) { log(`AI: ${prov.name} busy, waiting a minute`); await sleep(65000); r = await askAI(prov, prompt); }
      await sleep(prov.wait); // stay under each provider's free rate limit
      if (r.data) { got = { prov, data: r.data }; break; }
      log(`AI: ${prov.name} failed (${r.error}), trying the next provider`);
      pi++;
    }
    if (!got) { log("AI: no provider left for today"); break; }
    ai[p] = { date: new Date().toISOString().slice(0, 10), model: `${got.prov.name} · ${got.prov.model}`, ...got.data };
    done++;
  }
  log(`AI: analyzed ${done} games`);
  return ai;
}

/* ---------- 4. Merge and save ---------- */
const today = () => new Date().toISOString().slice(0, 10);

async function main() {
  const latest = await robloxSnapshot();
  if (latest.length < 20) throw new Error(`Only ${latest.length} games came back from Roblox; keeping the old data.`);
  const now = Math.floor(Date.now() / 3600e3); // unix hour

  const hourly = await load("hourly.json", {});
  const daily = await load("daily.json", {});
  const cutH = now - KEEP_HOURLY_DAYS * 24;

  for (const g of latest) {
    const p = String(g[1]);
    const arr = (hourly[p] || []).filter(([h]) => h >= cutH && h !== now);
    arr.push([now, g[3]]);
    hourly[p] = arr;
  }
  for (const p of Object.keys(hourly)) {
    hourly[p] = hourly[p].filter(([h]) => h >= cutH);
    if (!hourly[p].length) delete hourly[p];
  }

  // daily average from our own hourly readings (only complete-ish days: 12+ readings)
  for (const [p, arr] of Object.entries(hourly)) {
    const byDay = {};
    for (const [h, v] of arr) {
      const d = new Date(h * 3600e3).toISOString().slice(0, 10);
      (byDay[d] ||= []).push(v);
    }
    for (const [d, vals] of Object.entries(byDay)) {
      if (d === today() || vals.length < 12) continue;
      (daily[p] ||= {})[d] = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    }
  }

  let risers = await load("risers.json", { as_of: null, list: [] });
  if (BACKFILL) {
    // backfill only games missing days in the last 30
    const need = latest.map((g) => String(g[1])).filter((p) => Object.keys(daily[p] || {}).length < 28);
    const hist = await ccuCompare(need);
    for (const [p, rows] of Object.entries(hist)) {
      for (const [d, v] of rows) {
        if (d >= today()) continue;
        daily[p] ||= {};
        if (daily[p][d] == null) daily[p][d] = v; // our own readings win
      }
    }
    const list = await ccuRisers();
    if (list.length) risers = { as_of: new Date().toISOString(), list };
    await save("ai.json", await aiResearch(latest));
  }

  const cutD = new Date(Date.now() - KEEP_DAILY_DAYS * 864e5).toISOString().slice(0, 10);
  for (const p of Object.keys(daily)) {
    for (const d of Object.keys(daily[p])) if (d < cutD) delete daily[p][d];
    if (!Object.keys(daily[p]).length) delete daily[p];
  }

  await save("latest.json", { as_of: new Date().toISOString(), games: latest });
  await save("hourly.json", hourly);
  await save("daily.json", daily);
  await save("risers.json", risers);
  log(`Saved ${latest.length} games, ${Object.keys(daily).length} with daily history.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
