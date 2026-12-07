// Roblox Dev Intelligence Hub — data collector.
// Runs on GitHub Actions. No packages needed (Node 20+).
//
//   node collector/collect.mjs            -> hourly: players now for every tracked game
//   node collector/collect.mjs --backfill -> daily: also discover more games, pull 30-day history, AI research
//
// Where games come from:
//   1. Roblox's own charts (every list on the Charts page)
//   2. CCUCheck's top 1,000 plus its per-category lists (daily, saved in data/discover.json)
//   3. watchlist.json (next to README) — your own list of Roblox game links or place ids, always tracked
//
// Writes (all in data/):
//   latest.json  games now: [universeId, placeId, name, playing, up, down, genre, visits, favorites, created, flags, developer, icon, thumb, mechanics]
//   today.json   running average for today, turned into a daily value at midnight UTC
//   daily.json   { placeId: { "YYYY-MM-DD": avgPlayers } } up to 365 days (own readings + CCUCheck backfill)
//   discover.json, universes.json, risers.json, ai.json
//
// Never invents data: a day with no reading stays missing.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const DATA = new URL("../data/", import.meta.url);
const MAX_GAMES = 3000;     // biggest games kept each hour (watchlist games are always kept)
const MIN_PLAYERS = 20;     // smaller than this is dropped (unless on the watchlist)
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

async function chartGames() {
  const sid = randomUUID();
  const games = new Map();
  let token = "";
  for (let page = 0; page < 10; page++) {
    const url = `https://apis.roblox.com/explore-api/v1/get-sorts?sessionId=${sid}&device=all&country=all` +
      (token ? `&sortsPageToken=${encodeURIComponent(token)}` : "");
    const { json } = await getJSON(url);
    if (!json) { log("  explore page failed, stopping list"); break; }
    for (const s of json.sorts || []) {
      for (const g of s.games || []) {
        if (!games.has(g.universeId)) games.set(g.universeId, {
          id: g.universeId, place: g.rootPlaceId, name: g.name, players: g.playerCount || 0,
          up: g.totalUpVotes, down: g.totalDownVotes, genre: g.genreL1 || "", lists: new Set(),
        });
        games.get(g.universeId).lists.add(s.sortDisplayName || "");
      }
    }
    token = json.nextSortsPageToken;
    if (!token) break;
    await sleep(500);
  }
  log(`Roblox charts: ${games.size} games`);
  return games;
}

// place id -> universe id (Roblox's details endpoints need universe ids). Cached in data/universes.json.
async function toUniverses(placeIds, cache) {
  const missing = placeIds.filter((p) => !cache[p]).slice(0, 800);
  let n = 0;
  for (let i = 0; i < missing.length; i += 4) {
    await Promise.all(missing.slice(i, i + 4).map(async (p) => {
      const { json } = await getJSON(`https://apis.roblox.com/universes/v1/places/${p}/universe`);
      if (json?.universeId) { cache[p] = json.universeId; n++; }
    }));
    await sleep(250);
  }
  if (missing.length) log(`Looked up ${n} of ${missing.length} new games' universe ids`);
}

function parseWatch(list) {
  return (Array.isArray(list) ? list : []).map((x) => String(x).match(/(\d{5,})/)?.[1]).filter(Boolean);
}

async function robloxSnapshot(discover, watch, univ) {
  const games = await chartGames();
  const byPlace = new Map([...games.values()].map((g) => [String(g.place), g]));
  const extra = [...new Set([...watch, ...Object.keys(discover)])].filter((p) => !byPlace.has(p)); // watchlist first
  await toUniverses(extra, univ);
  for (const p of extra) {
    const u = univ[p];
    if (!u || games.has(u)) continue;
    const d = discover[p] || {};
    const g = { id: u, place: Number(p), name: d.name || "", players: d.players || 0, genre: d.cat || "", lists: new Set() };
    games.set(u, g); byPlace.set(p, g);
  }
  const watchSet = new Set(watch);
  let pool = [...games.values()];

  // details (players now, visits, favorites, dates, creator, description) for everything in the pool
  for (let i = 0; i < pool.length; i += 50) {
    const ids = pool.slice(i, i + 50).map((g) => g.id).join(",");
    const { json } = await getJSON(`https://games.roblox.com/v1/games?universeIds=${ids}`);
    for (const x of json?.data || []) {
      const g = games.get(x.id);
      if (!g) continue;
      Object.assign(g, {
        visits: x.visits ?? null, fav: x.favoritedCount ?? null, created: (x.created || "").slice(0, 10),
        dev: x.creator?.name || "", players: x.playing ?? g.players, name: x.name || g.name,
        genre: g.genre || x.genre_l1 || (x.genre && x.genre !== "All" ? x.genre : "") || "Other",
        desc: (x.description || "").replace(/\s+/g, " ").slice(0, 600),
      });
    }
    await sleep(300);
  }
  let keep = pool.filter((g) => g.visits != null && (watchSet.has(String(g.place)) || g.players >= MIN_PLAYERS ||
    [...g.lists].some((l) => /Trending|Up-and-Coming/.test(l))));
  keep.sort((a, b) => b.players - a.players);
  keep = [...keep.slice(0, MAX_GAMES), ...keep.slice(MAX_GAMES).filter((g) => watchSet.has(String(g.place)))];
  keep.forEach((g) => { if (watchSet.has(String(g.place))) g.watch = true; });

  // votes for games that didn't come from the charts
  const noVotes = keep.filter((g) => g.up == null);
  for (let i = 0; i < noVotes.length; i += 50) {
    const ids = noVotes.slice(i, i + 50).map((g) => g.id).join(",");
    const { json } = await getJSON(`https://games.roblox.com/v1/games/votes?universeIds=${ids}`);
    for (const x of json?.data || []) { const g = games.get(x.id); if (g) { g.up = x.upVotes || 0; g.down = x.downVotes || 0; } }
    await sleep(300);
  }
  // pictures: square icon + 16:9 thumbnail (Roblox CDN links)
  for (let i = 0; i < keep.length; i += 100) {
    const ids = keep.slice(i, i + 100).map((g) => g.id).join(",");
    const ic = await getJSON(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${ids}&returnPolicy=PlaceHolder&size=150x150&format=Webp&isCircular=false`);
    for (const x of ic.json?.data || []) { const g = games.get(x.targetId); if (g && x.state === "Completed") g.ico = x.imageUrl; }
    const th = await getJSON(`https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${ids}&countPerUniverse=1&defaults=true&size=768x432&format=Webp&isCircular=false`);
    for (const x of th.json?.data || []) { const g = games.get(x.universeId); const t = (x.thumbnails || [])[0]; if (g && t && t.state === "Completed") g.img = t.imageUrl; }
    await sleep(300);
  }
  DESC = new Map(keep.map((g) => [String(g.place), { name: g.name, genre: g.genre, desc: g.desc || "" }]));
  log(`Tracking ${keep.length} games (${extra.length} came from CCUCheck lists or your watchlist)`);
  return keep.map((g) => [
    g.id, g.place, g.name, g.players, g.up || 0, g.down || 0, g.genre, g.visits, g.fav, g.created,
    ([...g.lists].map((l) => FLAG[l] || "").join("") + (g.watch ? "W" : "")).replace(/(.)(?=.*\1)/g, ""), g.dev, g.ico || "", g.img || "", mechanicsOf(g),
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
  const budget = CCU_KEY ? 300 : 40;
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

// More games: CCUCheck's top 1,000 plus the top 300 of each category it uses.
async function ccuDiscover(discover) {
  const found = {};
  const cats = new Set();
  let calls = 0;
  const grab = async (tag) => {
    for (let off = 0; off <= (tag ? 200 : 900); off += 100) {
      const { status, json } = await getJSON(`https://ccucheck.com/api/v1/top?limit=100&offset=${off}` + (tag ? `&tag=${encodeURIComponent(tag)}` : ""), ccuHeaders());
      calls++;
      if (status === 429 || status === 401 || status === 403 || !json?.data) return status;
      for (const g of json.data) {
        found[String(g.place_id)] = { name: g.name, players: g.players_now, cat: g.category || "", seen: today() };
        if (g.category) cats.add(g.category);
      }
      await sleep(3200);
      if (json.data.length < 100) break;
    }
  };
  const st = await grab("");
  if (st !== 429 && CCU_KEY) for (const c of [...cats].slice(0, 30)) { if ((await grab(c)) === 429) break; }
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  for (const [p, v] of Object.entries(discover)) if (!found[p] && v.seen >= weekAgo) found[p] = v; // keep last week's finds
  log(`CCUCheck discovery: ${Object.keys(found).length} games across ${cats.size} categories in ${calls} calls`);
  return found;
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
  let discover = await load("discover.json", {});
  const watch = parseWatch(await readFile(new URL("../watchlist.json", import.meta.url), "utf8").then(JSON.parse).catch(() => []));
  const univ = await load("universes.json", {});
  if (BACKFILL) discover = await ccuDiscover(discover);

  const latest = await robloxSnapshot(discover, watch, univ);
  if (latest.length < 20) throw new Error(`Only ${latest.length} games came back from Roblox; keeping the old data.`);

  // today's running average -> a daily value once the day is over (needs 6+ readings)
  const daily = await load("daily.json", {});
  let t = await load("today.json", { date: today(), s: {} });
  if (t.date !== today()) {
    for (const [p, [sum, n]] of Object.entries(t.s)) if (n >= 6) (daily[p] ||= {})[t.date] = Math.round(sum / n);
    t = { date: today(), s: {} };
  }
  for (const g of latest) { const p = String(g[1]); const c = t.s[p] || [0, 0]; t.s[p] = [c[0] + g[3], c[1] + 1]; }

  let risers = await load("risers.json", { as_of: null, list: [] });
  if (BACKFILL) {
    // history for games missing days in the last 30, biggest first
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
  await save("today.json", t);
  await save("daily.json", daily);
  await save("risers.json", risers);
  await save("discover.json", discover);
  await save("universes.json", univ);
  log(`Saved ${latest.length} games, ${Object.keys(daily).length} with daily history.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
