{
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n>=1e9?(n/1e9).toFixed(1)+'B':n>=1e6?(n/1e6).toFixed(1)+'M':n>=1e3?(n/1e3).toFixed(1)+'K':Math.round(n)+'';
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const SNAP=new Date(window.SNAP),TODAY=new Date(SNAP.getFullYear(),SNAP.getMonth(),SNAP.getDate());
const snapTxt=SNAP.toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});

/* trend rules: keyword in title (80% confidence) or genre (60%) */
const RULES=[
['steal','Steal & snipe','Gameplay','Take items, eggs or animals from other players or the world.',/steal|snipe|heist|criminal/i],
['horror','Survive-the-night & anomaly horror','Gameplay','Co-op survival against a threat, often with a night or day counter.',/night|anomaly|horror|days|miles|escape|skinwalker|friends|monster|baboon|\bapes?\b|doors|forsaken|dandy|evade|facility|area 51|jupiter|monkey|don't brake|fake sick|skip school|cheat during|in this world|survive your/i],
['ragdoll','Ragdoll & crash physics','Presentation','Physics sandboxes built around ragdolls, crashes and destruction.',/ragdoll|crash|dummy|fling|bloxng|destruction|trampoline|half punch/i],
['throw','Throw or launch for distance','Gameplay','Throw, kick or launch something as far as possible, then upgrade.',/throw|kick|grow wings|into space/i],
['incr','+1 & incremental growth','Progression','A number goes up every second; rebirth for multipliers.',/\+1|tap sim|training sim|rng|evolution|grow wings|heat a knife|999999|for powers/i],
['job','Job & life sims','Gameplay','Do an everyday job or life task and grow it into a business.',/lifeguard|barber|patrol|bakery|cookie|\bcar!?$|ballpit|dorm|raise a baby|mechanic|factory|driving empire/i],
['build','Build & decorate','Progression','Players get a plot and build or decorate freely.',/build|decorate|block building|pixel world|racetrack|houses/i],
['fish','Fishing','Gameplay','Cast, reel and collect fish of rising rarity.',/fisc?h/i],
['pets','Pets, eggs & hatching','Progression','Hatch or adopt pets that boost progress or can be traded.',/\bpet|egg|adopt|bee swarm|hatch/i],
['anime','Anime fighters & tower defense','Presentation','Anime-styled units, abilities and tower defense.',/anime|jujutsu|blox fruits|king legacy|titan|stand out|jutsu|tower defense|forge|crusaders/i],
['cards','Card & pack opening','Progression','Open packs, collect cards, build sets.',/card/i],
['brainrot','Brainrot & lucky blocks','Presentation','Meme characters and lucky-block rolls.',/brainrot|lucky block/i],
['sport','Physics sports','Social','Sports games with physics or ability twists.',null,'Sports & Racing'],
['rp','Roleplay towns','Social','Social roleplay in a town, school or home.',null,'Roleplay & Avatar Sim'],
['pvp','PvP combat & shooters','Social','Players fight each other directly.',null,['Shooter','Action']],
['party','Party & social games','Social','Short rounds with friends: drawing, hiding, mini-games.',null,'Party & Casual']
].map(([id,name,group,desc,re,genre])=>({id,name,group,desc,re,genre}));
const T=id=>RULES.find(t=>t.id===id);

const GAMES=window.RAW.map(r=>{const[id,place,name,players,up,down,genre,visits,fav,created,flags,dev,ico,img,mech]=r;
 const age=Math.max(0,Math.round((TODAY-new Date(created+'T00:00:00'))/864e5)),trends=[],why=[];
 RULES.forEach(t=>{let m=t.re&&name.match(t.re);if(m){trends.push(t.id);why.push([80,`title contains “${m[0]}”`])}
  else if(t.genre&&[].concat(t.genre).includes(genre)){trends.push(t.id);why.push([60,`Roblox genre is ${genre}`])}});
 const ai=(window.AI||{})[String(place)];if(ai&&Array.isArray(ai.trends))ai.trends.forEach(x=>{if(T(x)&&!trends.includes(x)){trends.push(x);why.push([70,'AI analysis'])}});
 let h=0;for(const c of name)h=(h*31+c.charCodeAt(0))%360;
 return{id:'g'+id,uid:id,ico,img,ai,mech:mech?mech.split('|'):[],place,name,players,up,down,like:up+down?up/(up+down)*100:0,genre,visits,fav,created,age,flags,dev,trends,why,c:[`hsl(${h} 55% 45%)`,`hsl(${(h+40)%360} 55% 24%)`],
  url:'https://www.roblox.com/games/'+place}});
const G=id=>GAMES.find(g=>g.id===id),GENRES=[...new Set(GAMES.map(g=>g.genre))].sort();
const med=a=>{const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):0};
const avg=a=>{const b=a.filter(v=>v!=null);return b.length?b.reduce((x,y)=>x+y,0)/b.length:null};
const DATES=Array.from({length:30},(_,i)=>{const d=new Date(window.HSTART+'T00:00:00');d.setDate(d.getDate()+i);return d});
const chg=(a,b)=>a!=null&&b?(a/b-1)*100:null;
GAMES.forEach(g=>{const h=window.H[String(g.place)];g.hist=h?Array.from({length:30},(_,i)=>h[i]==null?null:h[i]*(window.HSCALE||10)):null;
 if(g.hist){const w1=avg(g.hist.slice(23)),w0=avg(g.hist.slice(16,23)),first=g.hist.find(v=>v!=null);g.g1=chg(g.hist[29],g.hist[28]);g.g7=chg(w1,w0);g.g30=chg(w1,first);g.avg30=avg(g.hist);g.peak30=Math.max(...g.hist.filter(v=>v!=null))}
 else g.g1=g.g7=g.g30=null});
const pct=v=>v==null?'<span class="mute">—</span>':`<span class="${v>=0?'up':'down'} num">${v>=0?'+':''}${Math.abs(v)>=1000?Math.round(v).toLocaleString():v.toFixed(1)}%</span>`;
const sumHist=gs=>{const w=gs.filter(g=>g.hist);return w.length?Array.from({length:30},(_,i)=>w.reduce((a,g)=>a+(g.hist[i]||0),0)):null};
const CCU='<a href="https://ccucheck.com" target="_blank" rel="noopener">CCUCheck</a>';
const charts=[];
function line(id,series){charts.push({id,series})}
function drawCharts(){charts.forEach(c=>{const s=document.getElementById(c.id);if(!s)return;
 const draw=()=>{const W=s.clientWidth,H=s.clientHeight;if(!W)return;const p=[12,12,24,46],n=30;
  const all=c.series.flatMap(x=>x.d.filter(v=>v!=null)),mx=(Math.max(...all)||1)*1.08;
  const X=i=>p[3]+i*(W-p[1]-p[3])/(n-1),Y=v=>H-p[2]-v/mx*(H-p[0]-p[2]);let o='';
  for(let k=0;k<=4;k++){const v=mx*k/4;o+=`<line x1="${p[3]}" x2="${W-p[1]}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2a2b31"/><text x="${p[3]-8}" y="${Y(v)+4}" fill="#8d909a" font-size="11" text-anchor="end">${fmt(v)}</text>`}
  [0,7,14,21,29].forEach(i=>{if(W<520&&i%14)return;o+=`<text x="${X(i)}" y="${H-6}" fill="#8d909a" font-size="11" text-anchor="middle">${DATES[i].toLocaleDateString([], {month:'short',day:'numeric'})}</text>`});
  c.series.forEach(x=>{let seg='',segs=[];x.d.forEach((v,i)=>{if(v==null){if(seg)segs.push(seg);seg=''}else seg+=`${X(i)},${Y(v)} `});if(seg)segs.push(seg);
   if(c.series.length===1)segs.forEach(sg=>{const pts=sg.trim().split(' ');o+=`<polygon points="${pts[0].split(',')[0]},${H-p[2]} ${sg} ${pts[pts.length-1].split(',')[0]},${H-p[2]}" fill="${x.col}" opacity=".13"/>`});
   segs.forEach(sg=>o+=`<polyline points="${sg}" fill="none" stroke="${x.col}" stroke-width="2" stroke-linejoin="round"/>`)});
  s.innerHTML=o};
 c.ro=new ResizeObserver(draw);c.ro.observe(s);draw()})}
RULES.forEach(t=>{const m=GAMES.filter(g=>g.trends.includes(t.id));t.games=m;t.players=m.reduce((a,g)=>a+g.players,0);t.visits=m.reduce((a,g)=>a+g.visits,0);
 t.newG=m.filter(g=>g.age<=60);t.newP=t.newG.reduce((a,g)=>a+g.players,0);t.newShare=t.players?t.newP/t.players:0;
 t.uc=m.filter(g=>/[TU]/.test(g.flags)).length;t.top=m.length?Math.max(...m.map(g=>g.players))/(t.players||1):1;t.med=med(m.map(g=>g.players));
 const wh=m.filter(g=>g.g7!=null);t.hist=sumHist(m);t.cov=wh.length;t.medG=wh.length?med(wh.map(g=>g.g7)):null;t.growing=wh.filter(g=>g.g7>0).length;t.declining=wh.length-t.growing;
 t.g7=t.hist?chg(avg(t.hist.slice(23)),avg(t.hist.slice(16,23))):null;
 const gs=t.medG==null?0:Math.max(-15,Math.min(25,t.medG/4)),gr=wh.length?(t.growing/wh.length-.5)*20:0;
 t.score=m.length<2?0:Math.round(Math.max(0,Math.min(100,t.newShare*35+Math.min(t.newG.length,10)*2.5+Math.min(t.uc,8)*2.5+gs+gr-Math.max(0,t.top-.5)*40)));
 t.conf=t.cov>=6?'High':t.cov>=3?'Medium':'Low';t.best=[...t.newG].sort((a,b)=>b.players-a.players)[0]});
const TRENDS=RULES.filter(t=>t.games.length);
const MECHS=[['rebirth','Rebirth & prestige','Reset progress for a permanent multiplier.'],['hatch','Pets & egg hatching','Hatch eggs or adopt pets that boost you.'],['steal','Stealing','Take items or units from other players or the world.'],['trade','Trading','Swap items with other players.'],['tycoon','Tycoon & droppers','Buy droppers and machines that earn money over time.'],['obby','Obby & parkour','Jump through stages with checkpoints.'],['rng','Rolling & luck (RNG)','Roll for rare auras, items or units.'],['fish','Fishing','Cast, reel and collect fish.'],['dig','Digging & mining','Dig or mine down for better loot.'],['survive','Survival waves & nights','Last through rounds, waves or nights.'],['build','Building & plots','Build or decorate your own space.'],['ragdoll','Ragdoll & physics','Physics-driven bodies, crashes and flings.'],['throw','Throwing & launching','Throw or launch things as far as you can.'],['upgrade','Upgrades','Spend currency to make things stronger.'],['collect','Collecting','Collect a set of items, units or creatures.'],['pvp','Combat & PvP','Fight, shoot or duel.'],['coop','Co-op with friends','Built to play together.'],['rp','Roleplay','Act out jobs, families or town life.'],['vehicle','Vehicles','Drive, ride or fly.'],['horror','Horror','Monsters, scares and chases.'],['cards','Cards & packs','Open packs and collect cards.'],['quests','Quests & missions','Tasks that guide progress.'],['craft','Crafting & merging','Combine items into better ones.'],['idle','AFK & idle earnings','Earn while away.'],['codes','Codes & like goals','Free rewards from codes or like milestones.']].map(([id,name,desc])=>({id,name,desc}));
const M=id=>MECHS.find(m=>m.id===id);
MECHS.forEach(m=>{m.games=GAMES.filter(g=>g.mech.includes(m.id)).sort((a,b)=>b.players-a.players);m.players=m.games.reduce((a,g)=>a+g.players,0);const wh=m.games.filter(g=>g.g7!=null);m.medG=wh.length?med(wh.map(g=>g.g7)):null;m.newG=m.games.filter(g=>g.age<=60).length});
const HASMECH=GAMES.some(g=>g.mech.length);
const simMech=(g,n=6)=>GAMES.filter(x=>x!==g).map(x=>{const s=x.mech.filter(m=>g.mech.includes(m)).length,u=new Set([...x.mech,...g.mech]).size;return[x,u?s/u:0,s]}).filter(x=>x[2]>=2).sort((a,b)=>b[1]-a[1]||b[0].players-a[0].players).slice(0,n);

function thumb(g){if(g.img)return`<img class="th" src="${esc(g.img)}" alt="" loading="lazy" style="object-fit:cover">`;const[a,b]=g.c;return`<svg class="th" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice"><rect width="160" height="90" fill="${b}"/><circle cx="128" cy="16" r="36" fill="${a}" opacity=".55"/><rect y="64" width="160" height="26" fill="${a}" opacity=".5"/><rect x="62" y="36" width="24" height="28" rx="4" fill="#fff" opacity=".85"/><rect x="66" y="42" width="5" height="5" fill="${b}"/><rect x="77" y="42" width="5" height="5" fill="${b}"/><text x="8" y="16" font-size="8.5" font-weight="700" fill="#fff" font-family="Inter">${esc(g.name.toUpperCase().slice(0,30))}</text></svg>`}
function icon(g,s=36){if(g.ico)return`<img class="ic" width="${s}" height="${s}" src="${esc(g.ico)}" alt="" loading="lazy" style="border-radius:8px;flex:none">`;const[a,b]=g.c;return`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 36 36"><rect width="36" height="36" rx="8" fill="${b}"/><circle cx="18" cy="18" r="10" fill="${a}"/><rect x="13" y="13" width="10" height="10" rx="2" fill="#fff" opacity=".85"/></svg>`}
const badges=g=>(g.flags.includes('W')?'<span class="tag hot">★ Watchlist</span>':'')+(g.flags.includes('T')?'<span class="tag hot">Top Trending</span>':'')+(g.flags.includes('U')?'<span class="tag new">Up-and-Coming</span>':'')+(g.age<=30?'<span class="tag g">New · '+g.age+'d</span>':'');
const bars=(rows,max)=>rows.map(([l,v,href,sub])=>`<a class="bar" href="${href||'#'}"><span class="bl">${l}</span><span class="bt"><i style="width:${Math.max(1,v/max*100)}%"></i></span><span class="num bv">${fmt(v)}${sub?` <span class="mute">${sub}</span>`:''}</span></a>`).join('');

let saved=store.get('rd_saved2',[]),cmp=store.get('rd_cmp2',[]),recent=store.get('rd_recent2',[]);
const exS=store.get('rd_ex2',{q:'',genres:[],trends:[],min:0,age:'any',sort:'players',view:'grid'});let exShow=60;
let topSort='trending',tgSort={k:'players',d:-1},trView='grid',studioTab='thumb';
function card(g){return`<div class="gc"><a href="#game-${g.id}">${thumb(g)}<div class="gb"><div class="gn">${esc(g.name)}</div><div class="gm"><span class="num">${fmt(g.players)} playing</span>${g.g7!=null?pct(g.g7)+' <span class="mute" style="font-size:11px">7d</span>':`<span class="mute num">${g.like.toFixed(0)}% 👍</span>`}</div><div class="gm mute"><span>${fmt(g.visits)} visits</span><span>${esc(g.genre)}</span></div><div class="tags">${badges(g)}${g.trends.slice(0,2).map(t=>`<span class="tag">${T(t).name}</span>`).join('')}</div></div></a><button class="save ${saved.includes(g.id)?'on':''}" data-save="${g.id}" aria-label="Save">★</button></div>`}
function tcard(t,i){return`<a class="tc" href="#trend-${t.id}">${i!=null?`<div class="rank">#${i+1} emerging</div>`:''}<div class="gn">${t.name}</div><div class="row"><span class="mute">${t.games.length} games · ${t.newG.length} new</span><span class="score">Score ${t.score}</span></div><div class="row"><span class="num">${fmt(t.players)} playing</span><span>${t.g7!=null?pct(t.g7)+' <span class="mute" style="font-size:11px">7d</span>':''}</span></div><div class="row"><span class="mute num">${Math.round(t.newShare*100)}% in new games</span><span class="mute num">${t.cov?t.growing+'↑ '+t.declining+'↓':''}</span></div><div class="mini"><i style="width:${t.newShare*100}%"></i></div><div class="mute" style="font-size:12px;margin-top:6px">e.g. ${[...t.games].sort((a,b)=>b.players-a.players).slice(0,2).map(g=>esc(g.name)).join(', ')}</div></a>`}
const NOTE=`<div class="note">Players now: Roblox, ${snapTxt}. 30-day history: ${window.LIVE?'hourly tracker + ':''}${CCU} API (${GAMES.filter(g=>g.hist).length} of ${GAMES.length} games; their free tier hides games found in the last 14 days). Growth = this week's average vs last week's.</div>`;

function aiPanel(g){const a=g.ai,obs=`<div class="obs"><b>Observed facts (Roblox)</b><div class="mute" style="font-size:14px">${esc(g.genre)} · ${fmt(g.players)} playing · ${fmt(g.visits)} visits · ${g.like.toFixed(0)}% likes · released ${g.age} days ago${g.flags.includes('T')?' · on Top Trending':''}${g.flags.includes('U')?' · on Up-and-Coming':''}</div></div>`;
 if(!a)return`<div class="panel sec"><h2>AI research</h2>${obs}<p class="mute" style="font-size:14px">Not analyzed yet. Free AI models write up about 25 games a day, biggest first, so this one is in the queue.</p></div>`;
 const row=(l,v)=>v?`<div style="margin:8px 0"><b>${l}</b><div style="font-size:14px">${esc(v)}</div></div>`:'';
 return`<div class="panel sec"><div class="sh"><h2>AI research</h2><span class="mute" style="font-size:12px">${esc(a.model||'')} · ${esc(a.date||'')}</span></div>${obs}
 <div class="ai"><b>AI interpretation</b> <span class="mute" style="font-size:12px">(written by an AI from the title and description; may be wrong)</span>
 ${row('Core loop',a.core_loop)}${row('Progression',a.progression)}${row('Collection',a.collection)}${row('Monetization (visible)',a.monetization)}${row('Replayability',a.replayability)}${row('Presentation',a.presentation)}
 ${Array.isArray(a.why_popular)&&a.why_popular.length?`<div style="margin:8px 0"><b>Possible reasons it's popular</b><ul style="margin:4px 0 0;padding-left:18px;font-size:14px">${a.why_popular.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div>`:''}</div></div>`}
const V={};
V.overview=()=>{const tot=GAMES.reduce((a,g)=>a+g.players,0),n30=GAMES.filter(g=>g.age<=30);
 const st=[['Games tracked',GAMES.length],['Concurrent players',fmt(tot)],['On Top Trending',GAMES.filter(g=>g.flags.includes('T')).length],['On Up-and-Coming',GAMES.filter(g=>g.flags.includes('U')).length],['Growing this week',`<span class="up">${GAMES.filter(g=>g.g7>0).length}</span>`],['Shrinking this week',`<span class="down">${GAMES.filter(g=>g.g7!=null&&g.g7<=0).length}</span>`]];
 const allH=sumHist(GAMES);line('ovChart',[{d:allH,col:'#8b7cf6'}]);
 const s={trending:g=>g.flags.includes('T'),players:()=>1,growth:g=>g.g7!=null&&g.players>5000,new:g=>g.age<=30},list=GAMES.filter(s[topSort]).sort(topSort==='growth'?(a,b)=>b.g7-a.g7:(a,b)=>b.players-a.players).slice(0,8);
 const em=[...TRENDS].sort((a,b)=>b.score-a.score).slice(0,4),grp={};GAMES.forEach(g=>{(grp[g.genre]??=[]).push(g)});
 const gen=Object.entries(grp).map(([k,a])=>[k,a.reduce((x,g)=>x+g.players,0),a]).sort((a,b)=>b[1]-a[1]);
 return`<h1>Roblox market right now</h1><div class="mute">What players are in, and which new games are breaking out.</div>${NOTE}
 <div class="stats">${st.map(x=>`<div class="stat"><div class="l">${x[0]}</div><div class="v num">${x[1]}</div></div>`).join('')}</div>
 <section class="sec"><div class="sh"><h2>Trending right now</h2><div class="seg">${[['trending','Top Trending'],['players','Most players'],['growth','Fastest growth'],['new','New this month']].map(([k,l])=>`<button data-top="${k}" class="${topSort===k?'on':''}">${l}</button>`).join('')}</div></div><div class="grid">${list.map(card).join('')}</div></section>
 <section class="sec"><div class="sh"><h2>Emerging trends</h2><a href="#emerging" class="mute">View all →</a></div><div class="grid">${em.map(tcard).join('')}</div></section>
 <section class="sec two"><div class="panel"><h2>Combined daily players, ${GAMES.filter(g=>g.hist).length} games with history</h2><div class="fig"><svg id="ovChart"></svg></div><div class="mute" style="font-size:12px">Daily average concurrent players, summed. Source: ${CCU}.</div></div>
 <div class="panel"><h2>Biggest risers this week</h2>${window.RISERS.slice(0,8).map(r=>`<a class="li" href="${G('g'+(GAMES.find(g=>String(g.place)===r[0])||{}).uid)?'#game-g'+GAMES.find(g=>String(g.place)===r[0]).uid:'https://ccucheck.com/games/'+r[0]}" ${GAMES.some(g=>String(g.place)===r[0])?'':'target="_blank" rel="noopener"'}><div style="flex:1"><div>${esc(r[1])}</div><div class="mute" style="font-size:12px">${fmt(r[2])} playing now</div></div>${pct(r[3])}</a>`).join('')}<div class="mute" style="font-size:12px;margin-top:6px">This week's average vs last week's, games with 1K+ players. Source: ${CCU}.</div></div></section>
 <section class="sec two"><div class="panel"><h2>Players by genre</h2>${bars(gen.map(([k,p,a])=>[esc(k),p,'#explorer',a.length+' games']),gen[0][1])}</div>
 <div class="panel"><h2>Breakout new games (≤30 days)</h2>${[...n30].sort((a,b)=>b.players-a.players).slice(0,7).map(g=>`<a class="li" href="#game-${g.id}">${icon(g)}<div style="flex:1"><div>${esc(g.name)}</div><div class="mute" style="font-size:12px">${g.age} days old · ${esc(g.genre)}</div></div><span class="num">${fmt(g.players)}</span></a>`).join('')}</div></section>
 <section class="sec"><h2>Quick actions</h2><div class="qa"><a href="#explorer">Explore games</a><a href="#trends">Discover trends</a><a href="#compare">Compare games</a><a href="#studio">Generate thumbnail</a><a href="#studio-sound">Generate sound</a><a href="#projects">Create project</a></div></section>`};

V.explorer=()=>{const f=exS;let a=GAMES.filter(g=>(!f.q||(g.name+' '+g.dev).toLowerCase().includes(f.q.toLowerCase()))&&(!f.genres.length||f.genres.includes(g.genre))&&(!f.trends.length||f.trends.some(t=>g.trends.includes(t)))&&g.players>=f.min&&(f.age==='any'||g.age<=+f.age)&&(!f.saved||saved.includes(g.id)));
 const s={players:(a,b)=>b.players-a.players,visits:(a,b)=>b.visits-a.visits,fav:(a,b)=>b.fav-a.fav,like:(a,b)=>b.like-a.like,new:(a,b)=>a.age-b.age,growth:(a,b)=>(b.g7??-1e9)-(a.g7??-1e9)};a.sort(s[f.sort]||s.players);const total=a.length,more=total>exShow;a=a.slice(0,exShow);
 const body=!a.length?'<div class="panel mute">No games match these filters. Try clearing one.</div>':f.view==='grid'?`<div class="grid">${a.map(card).join('')}</div>`:`<div class="panel scroll"><table><thead><tr><th>Game</th><th>Genre</th><th class="r">Playing</th><th class="r">7d</th><th class="r">Visits</th><th class="r">Favorites</th><th class="r">Like %</th><th class="r">Age</th><th></th></tr></thead><tbody>${a.map(g=>`<tr><td><a href="#game-${g.id}">${esc(g.name)}</a></td><td>${esc(g.genre)}</td><td class="r num">${fmt(g.players)}</td><td class="r">${pct(g.g7)}</td><td class="r num">${fmt(g.visits)}</td><td class="r num">${fmt(g.fav)}</td><td class="r num">${g.like.toFixed(0)}%</td><td class="r num">${g.age}d</td><td><button class="btn ghost sm" data-cmp="${g.id}">${cmp.includes(g.id)?'✓ Comparing':'Compare'}</button></td></tr>`).join('')}</tbody></table></div>`;
 return`<h1>${f.saved?'Saved games':'Game explorer'}</h1>${NOTE}<div class="ex"><aside class="filt"><h3>Search</h3><input class="inp" id="exq" value="${esc(f.q)}" placeholder="Name or developer"><h3>Genre</h3>${GENRES.map(x=>`<label><input type="checkbox" data-fg="${esc(x)}" ${f.genres.includes(x)?'checked':''}>${esc(x)}</label>`).join('')}<h3>Trend</h3>${TRENDS.map(t=>`<label><input type="checkbox" data-ft="${t.id}" ${f.trends.includes(t.id)?'checked':''}>${t.name}</label>`).join('')}<h3>Min players</h3><select class="inp" id="exmin">${[0,100,1000,10000,50000].map(v=>`<option value="${v}" ${f.min==v?'selected':''}>${v?fmt(v)+'+':'Any'}</option>`).join('')}</select><h3>Released</h3><select class="inp" id="exage">${[['any','Any time'],['30','Last 30 days'],['60','Last 60 days'],['365','Last year']].map(([v,l])=>`<option value="${v}" ${f.age==v?'selected':''}>${l}</option>`).join('')}</select><button class="btn ghost" id="exclr" style="margin-top:14px;width:100%">Clear filters</button></aside>
 <div><div class="sh"><span class="mute">${total.toLocaleString()} games${more?` · showing ${a.length}`:''}</span><div style="display:flex;gap:8px;flex-wrap:wrap"><select class="inp" id="exsort" style="width:auto">${[['players','Most players'],['growth','Fastest growth (7d)'],['visits','Most visits'],['fav','Most favorites'],['like','Best like ratio'],['new','Newest']].map(([k,l])=>`<option value="${k}" ${f.sort===k?'selected':''}>${l}</option>`).join('')}</select><div class="seg"><button data-exv="grid" class="${f.view==='grid'?'on':''}">Grid</button><button data-exv="list" class="${f.view==='list'?'on':''}">List</button></div></div></div>${body}${more?`<div style="text-align:center;margin:18px 0"><button class="btn ghost" id="exMore">Show 60 more</button></div>`:''}</div></div>`};
V.saved=()=>{exS.saved=1;const h=V.explorer();exS.saved=0;return h};

V.trends=()=>{const groups=[...new Set(TRENDS.map(t=>t.group))];const em=[...TRENDS].sort((a,b)=>b.score-a.score).slice(0,3);
 return`<h1>Trend discovery</h1><div class="mute">Trends group games by what players do, not just genre. A game can follow several.</div>${NOTE}
 <section class="sec"><h2>Featured emerging trends</h2><div class="grid">${em.map(tcard).join('')}</div></section>
 <div class="sh"><h2>All trends</h2><div class="seg"><button data-tv="grid" class="${trView==='grid'?'on':''}">Grid</button><button data-tv="list" class="${trView==='list'?'on':''}">List</button></div></div>
 ${groups.map(gr=>{const ts=TRENDS.filter(t=>t.group===gr).sort((a,b)=>b.players-a.players);return`<section class="sec"><h3 class="mute" style="font-size:13px;font-weight:600">${gr} trends</h3>${trView==='grid'?`<div class="grid">${ts.map(t=>tcard(t)).join('')}</div>`:`<div class="panel scroll"><table><tbody>${ts.map(t=>`<tr><td><a href="#trend-${t.id}">${t.name}</a></td><td class="r num">${t.games.length} games</td><td class="r num">${fmt(t.players)}</td><td class="r num">${t.newG.length} new</td><td class="r"><span class="score">${t.score}</span></td></tr>`).join('')}</tbody></table></div>`}</section>`}).join('')}`};
V.categories=V.trends;

V.mechanics=()=>{if(!HASMECH)return`<h1>Mechanics library</h1><div class="panel" style="margin-top:14px">Mechanics appear after the next data run, which reads every game's description. Check back in an hour.</div>`;
 const list=MECHS.filter(m=>m.games.length).sort((a,b)=>b.players-a.players);
 return`<h1>Mechanics library</h1><div class="mute">What players actually do in each game, read from titles and descriptions. Click one to see every game that uses it.</div>${NOTE}
 <div class="grid">${list.map(m=>`<a class="tc" href="#mechanic-${m.id}"><div class="gn">${m.name}</div><div class="mute" style="font-size:13px;margin-top:2px">${m.desc}</div><div class="row"><span class="num">${m.games.length} games · ${fmt(m.players)} playing</span><span>${m.medG!=null?pct(m.medG)+' <span class="mute" style="font-size:11px">median 7d</span>':''}</span></div><div style="display:flex;gap:4px;margin-top:10px">${m.games.slice(0,5).map(g=>icon(g,32)).join('')}</div></a>`).join('')}</div>
 <p class="mute" style="font-size:13px">Found by keywords in each game's title and description, so a game can be missed if its description doesn't mention a mechanic.</p>`};
V.mechanic=id=>{const m=M(id);if(!m||!m.games.length)return V.missing();const co={};m.games.forEach(g=>g.mech.forEach(x=>{if(x!==id)co[x]=(co[x]||0)+1}));const pairs=Object.entries(co).sort((a,b)=>b[1]-a[1]).slice(0,8);
 return`<a href="#mechanics" class="mute">← Mechanics</a><h1 style="margin-top:8px">${m.name}</h1><div class="mute">${m.desc}</div>${NOTE}
 <div class="stats">${[['Games',m.games.length],['Combined playing',fmt(m.players)],['New games (≤60d)',m.newG],['Median game 7d',pct(m.medG)],['Top game',esc(m.games[0].name)],['Top game share',Math.round(m.games[0].players/(m.players||1)*100)+'%']].map(x=>`<div class="stat"><div class="l">${x[0]}</div><div class="v num" style="font-size:19px;overflow:hidden;text-overflow:ellipsis">${x[1]}</div></div>`).join('')}</div>
 ${pairs.length?`<section class="panel sec"><h2>Often combined with</h2>${bars(pairs.map(([x,c])=>[M(x).name,c,'#mechanic-'+x,'games']),pairs[0][1])}</section>`:''}
 <section class="sec"><h2>Games using this mechanic</h2><div class="grid">${m.games.slice(0,40).map(card).join('')}</div></section>`};

V.emerging=()=>{const a=[...TRENDS].sort((x,y)=>y.score-x.score);
 return`<h1>Emerging trend detector</h1><div class="mute">Ranks trends by how many players are in <em>new</em> games, so one old giant can't carry a trend.</div>${NOTE}
 <div class="panel scroll"><table class="stack"><thead><tr><th>#</th><th>Trend</th><th class="r">Playing</th><th class="r">7d</th><th class="r">Median game 7d</th><th class="r">Games</th><th class="r">New (≤60d)</th><th class="r">In new games</th><th class="r">On charts</th><th>Biggest new game</th><th class="r">Score</th><th>Confidence</th></tr></thead><tbody>${a.map((t,i)=>`<tr><td>${i+1}</td><td><a href="#trend-${t.id}">${t.name}</a></td><td class="r num">${fmt(t.players)}</td><td class="r">${pct(t.g7)}</td><td class="r">${pct(t.medG)}</td><td class="r num">${t.games.length}</td><td class="r num">${t.newG.length}</td><td class="r num">${Math.round(t.newShare*100)}%</td><td class="r num">${t.uc}</td><td>${t.best?esc(t.best.name):'—'}</td><td class="r"><span class="score">${t.score}</span></td><td>${t.conf}</td></tr>`).join('')}</tbody></table></div>
 <p class="mute" style="font-size:13px">Emerging Trend Score is our own estimate (0–100), not an official Roblox number. It weighs the median game's week-over-week growth, the share of games growing, the share of players in games under 60 days old, how many new games joined and how many sit on Roblox's Top Trending or Up-and-Coming charts. It lowers the score when one game holds most players.</p>`};

V.trend=id=>{const t=TRENDS.find(x=>x.id===id);if(!t)return V.missing();const m=[...t.games].sort((a,b)=>tgSort.d*((a[tgSort.k]>b[tgSort.k])-(a[tgSort.k]<b[tgSort.k])));const tot=t.players||1,byP=[...t.games].sort((a,b)=>b.players-a.players);if(t.hist)line('trChart',[{d:t.hist,col:'#8b7cf6'}]);
 return`<a href="#trends" class="mute">← Trends</a><h1 style="margin-top:8px">${t.name}</h1><div class="mute">${t.group} trend · ${t.desc}</div>${NOTE}
 <div class="stats">${[['Games',t.games.length],['Combined playing',fmt(t.players)],['Combined visits',fmt(t.visits)],['Median players / game',fmt(t.med)],['New games (≤60d)',t.newG.length],['Score',`<span class="score" style="font-size:18px">${t.score}</span>`]].map(x=>`<div class="stat"><div class="l">${x[0]}</div><div class="v num">${x[1]}</div></div>`).join('')}</div>
 ${t.hist?`<div class="panel sec"><div class="sh"><h2>Combined daily players, 30 days</h2><span style="font-size:13px">7d ${pct(t.g7)}</span></div><div class="fig"><svg id="trChart"></svg></div><div class="mute" style="font-size:12px">Sum of daily averages for the ${t.cov} of ${t.games.length} games with history (${CCU}). A game that joins mid-chart adds a step.</div></div>`:''}
 <div class="two sec"><div class="panel"><h2>Who holds the players</h2>${bars(byP.slice(0,10).map(g=>[esc(g.name),g.players,'#game-'+g.id,g.age<=60?'new':'']),byP[0].players)}<div class="mute" style="font-size:12px;margin-top:8px">Concurrent players at the snapshot. Not visits.</div></div>
 <div class="panel"><h2>Health of the trend</h2>${[['Growing games (7d)',`<span class="up">${t.growing}</span>`],['Declining games (7d)',`<span class="down">${t.declining}</span>`],['Median game growth (7d)',pct(t.medG)],['Players in new games',Math.round(t.newShare*100)+'%'],['Games on Trending / Up-and-Coming',t.uc],['Median players per game',fmt(t.med)],['Largest game’s share',Math.round(t.top*100)+'%']].map(([l,v])=>`<div class="kv"><span>${l}</span><b class="num">${v}</b></div>`).join('')}
 <div class="dist">${byP.map((g,i)=>`<i title="${esc(g.name)}" style="width:${g.players/tot*100}%;background:${['#8b7cf6','#5b8def','#3ecf8e','#f5a524','#f2555a'][i%5]}"></i>`).join('')}</div>
 <div style="font-size:13px" class="${t.top>.6?'warn':'mute'}">${t.top>.6?`⚠ One game holds ${Math.round(t.top*100)}% of players, so this trend may depend on a single hit.`:`No single game dominates. The largest holds ${Math.round(t.top*100)}%.`}</div></div></div>
 <section class="panel scroll"><h2>Games following this trend</h2><table class="stack"><thead><tr>${[['name','Game'],['dev','Developer'],['players','Playing'],['g7','7d'],['visits','Visits'],['fav','Favorites'],['like','Like %'],['age','Age'],['genre','Genre']].map(([k,l])=>`<th data-ts="${k}" class="${['players','g7','visits','fav','like','age'].includes(k)?'r':''}">${l}${tgSort.k===k?(tgSort.d<0?' ↓':' ↑'):''}</th>`).join('')}<th class="r">Relevance</th></tr></thead><tbody>${m.slice(0,150).map(g=>`<tr><td><a href="#game-${g.id}">${esc(g.name)}</a></td><td>${esc(g.dev)}</td><td class="r num">${fmt(g.players)}</td><td class="r">${pct(g.g7)}</td><td class="r num">${fmt(g.visits)}</td><td class="r num">${fmt(g.fav)}</td><td class="r num">${g.like.toFixed(0)}%</td><td class="r num">${g.age}d</td><td>${esc(g.genre)}</td><td class="r num">${g.why[g.trends.indexOf(t.id)][0]}%</td></tr>`).join('')}</tbody></table></section>`};

V.game=id=>{const g=G(id);if(!g)return V.missing();recent=[id,...recent.filter(x=>x!==id)].slice(0,6);store.set('rd_recent2',recent);fillRecent();
 const sim=GAMES.filter(x=>x!==g&&x.trends.some(t=>g.trends.includes(t))).map(x=>[x,x.trends.filter(t=>g.trends.includes(t)).length]).sort((a,b)=>b[1]-a[1]||b[0].players-a[0].players).slice(0,4).map(x=>x[0]);
 const rank=[...GAMES].sort((a,b)=>b.players-a.players).indexOf(g)+1;if(g.hist)line('gmChart',[{d:g.hist,col:'#5b8def'}]);
 return`<a href="#explorer" class="mute">← Explorer</a><div class="hero" style="margin-top:10px"><div style="border-radius:12px;overflow:hidden;border:1px solid var(--line)">${thumb(g)}</div><div><div style="display:flex;gap:12px;align-items:center">${icon(g,52)}<div><h1>${esc(g.name)}</h1><div class="mute">by ${esc(g.dev)} · ${esc(g.genre)}</div></div></div>
 <div class="tags" style="margin:12px 0">${badges(g)}${g.trends.map(t=>`<a class="tag" href="#trend-${t}">${T(t).name}</a>`).join('')}</div>
 <div class="stats" style="grid-template-columns:repeat(3,minmax(0,1fr));margin:0">${[['Playing now',fmt(g.players)],['Rank by players','#'+rank],['Visits',fmt(g.visits)],['Favorites',fmt(g.fav)],['Like ratio',g.like.toFixed(1)+'%'],['Released',g.age+' days ago']].map(x=>`<div class="stat"><div class="l">${x[0]}</div><div class="v num" style="font-size:19px">${x[1]}</div></div>`).join('')}</div>
 <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn" data-save2="${g.id}">${saved.includes(g.id)?'★ Saved':'☆ Save game'}</button><button class="btn ghost" data-cmp="${g.id}">${cmp.includes(g.id)?'✓ In comparison':'Add to compare'}</button><a class="btn ghost" href="${g.url}" target="_blank" rel="noopener">Open on Roblox ↗</a></div></div></div>
 ${NOTE}<div class="panel sec"><div class="sh"><h2>Daily players, 30 days</h2>${g.hist?`<div style="display:flex;gap:12px;font-size:13px;flex-wrap:wrap"><span>1d ${pct(g.g1)}</span><span>7d ${pct(g.g7)}</span><span>30d ${pct(g.g30)}</span></div>`:''}</div>${g.hist?`<div class="fig"><svg id="gmChart"></svg></div><div class="mute" style="font-size:12px">Daily average concurrent players. 30-day peak day ${fmt(g.peak30)}, average ${fmt(g.avg30)}. Source: ${CCU}.</div>`:`<p class="mute" style="font-size:14px;margin:0">No history yet. ${CCU}'s free tier hides games it found in the last 14 days. Players now: <b class="num" style="color:var(--ink)">${g.players.toLocaleString()}</b>.</p>`}
 </div><div class="two sec"><div class="panel"><h2>Votes</h2><div class="dist"><i style="width:${g.like}%;background:var(--up)"></i><i style="width:${100-g.like}%;background:var(--down)"></i></div><div class="mute num" style="font-size:13px">${g.up.toLocaleString()} up · ${g.down.toLocaleString()} down</div></div>
 <div class="panel"><h2>Why it's in these trends</h2>${g.trends.length?g.trends.map((t,i)=>`<div class="li" style="justify-content:space-between;gap:12px"><div><a href="#trend-${t}">${T(t).name}</a><div class="mute" style="font-size:12px">${esc(g.why[i][1])}</div></div><span class="mute num">${g.why[i][0]}%</span></div>`).join(''):'<div class="mute">No trend matched yet.</div>'}</div></div>
 ${g.mech.length?`<div class="panel sec"><h2>Mechanics</h2><div class="tags">${g.mech.map(x=>`<a class="tag g" href="#mechanic-${x}">${M(x).name}</a>`).join('')}</div>${(()=>{const s=simMech(g);return s.length?`<h3 class="mute" style="font-size:13px;margin:14px 0 6px">Games with similar mechanics</h3>${s.map(([x,sc,n])=>`<a class="li" href="#game-${x.id}">${icon(x)}<div style="flex:1"><div>${esc(x.name)}</div><div class="mute" style="font-size:12px">${x.mech.filter(q=>g.mech.includes(q)).map(q=>M(q).name).join(' · ')}</div></div><span class="num">${fmt(x.players)}</span></a>`).join('')}`:''})()}</div>`:''}
 ${aiPanel(g)}
 <section class="sec"><h2>Similar games</h2><div class="grid">${sim.map(card).join('')}</div></section>`};

V.compare=()=>{const a=cmp.map(G).filter(Boolean),C=['#8b7cf6','#5b8def','#3ecf8e','#f5a524','#f2555a'];const pick=`<select class="inp" id="cmpAdd" style="max-width:300px"><option value="">+ Add a game…</option>${[...GAMES].sort((x,y)=>x.name.localeCompare(y.name)).filter(g=>!cmp.includes(g.id)).map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>`;
 if(!a.length)return`<h1>Compare games</h1>${NOTE}<div class="panel"><p class="mute">Pick up to 5 games to compare side by side.</p>${pick}</div>`;
 const wh=a.filter(g=>g.hist);if(wh.length)line('cmpChart',a.map((g,i)=>({d:g.hist||Array(30).fill(null),col:C[i]})));const mx=Math.max(...a.map(g=>g.players)),share=a.length>1?TRENDS.filter(t=>a.every(g=>g.trends.includes(t.id))):[];
 return`<h1>Compare games</h1>${NOTE}<div class="sh">${pick}<button class="btn ghost" id="cmpClr">Clear</button></div>
 ${wh.length?`<div class="panel sec"><h2>Daily players, 30 days</h2><div class="fig"><svg id="cmpChart"></svg></div><div class="mute" style="font-size:12px">Source: ${CCU}.</div></div>`:''}<div class="panel sec"><h2>Playing now</h2>${a.map((g,i)=>`<div class="bar"><span class="bl" style="color:${C[i]}">${esc(g.name)}</span><span class="bt"><i style="width:${g.players/mx*100}%;background:${C[i]}"></i></span><span class="num bv">${fmt(g.players)}</span></div>`).join('')}${share.length?`<div class="mute" style="font-size:13px;margin-top:8px">Shared trends: ${share.map(t=>t.name).join(', ')}</div>`:''}</div>
 <div class="panel scroll"><table class="stack"><thead><tr><th>Metric</th>${a.map((g,i)=>`<th class="r" style="color:${C[i]}">${esc(g.name)} <button data-rm="${g.id}" aria-label="Remove" class="x">✕</button></th>`).join('')}</tr></thead><tbody>${[['Playing',g=>fmt(g.players)],['1d',g=>pct(g.g1)],['7d',g=>pct(g.g7)],['30d',g=>pct(g.g30)],['Visits',g=>fmt(g.visits)],['Favorites',g=>fmt(g.fav)],['Like ratio',g=>g.like.toFixed(1)+'%'],['Released',g=>g.age+' days ago'],['Genre',g=>esc(g.genre)],['On charts',g=>badges(g)||'—'],['Trends',g=>g.trends.map(t=>T(t).name).join(', ')]].map(([l,f])=>`<tr><td>${l}</td>${a.map(g=>`<td class="r">${f(g)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`};

const GENS={thumb:['Thumbnail generator','16:9 game thumbnail','Roblox game thumbnail, vibrant, eye-catching, ',1280,720],icon:['Icon generator','Square game icon','Roblox game icon, square, bold centered subject, ',512,512],ui:['UI generator','Shops, inventories, buttons, gamepass icons','game UI asset, clean, flat background, ',1024,1024],texture:['Texture generator','Tileable rock, wood, metal, gold, fabric','seamless tileable texture, top-down, ',1024,1024],sound:['Sound generator','Music, UI sounds, SFX',null],model:['3D model generator','Props, buildings, characters',null]};
const genImg=(p,w,h,seed)=>`https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=${w}&height=${h}&seed=${seed}&model=flux&nologo=true`;
// Free image sources, tried in order. Each one that is busy or out of free use is skipped.
const POLL_GAP=47000;
const HF_SPACES=[['black-forest-labs/FLUX.1-schnell',{num_inference_steps:4}],['black-forest-labs/FLUX.1-dev',{num_inference_steps:20,guidance_scale:3.5}]];
let hfDead={},puterReady=null;
const PUTER_MODELS=[['google/gemini-3.1-flash-lite-image','Gemini (Nano Banana 2 Lite)'],['google/gemini-2.5-flash-image','Gemini (Nano Banana)'],['black-forest-labs/FLUX.1-schnell','FLUX.1 schnell']];
const r32=v=>Math.max(256,Math.min(1440,Math.round(v/32)*32));
async function tryPollinations(p,w,h){const last=+(store.get('rd_poll_last',0));if(Date.now()-last<POLL_GAP)return{skip:`Pollinations ready in ${Math.ceil((POLL_GAP-(Date.now()-last))/1000)}s`};
 store.set('rd_poll_last',Date.now());const u=genImg(p,w,h,Math.floor(Math.random()*1e9));
 const r=await fetch(u).catch(()=>null);if(!r||!r.ok||!/^image\//.test(r.headers.get('content-type')||''))return{skip:'Pollinations limit reached'};
 const b=await r.blob();return{url:URL.createObjectURL(b),keep:u,by:'Pollinations'}}
async function tryHF(p,w,h){
 for(const[sp,extra]of HF_SPACES){if(hfDead[sp]>Date.now())continue;
  try{const host=(await fetch(`https://huggingface.co/api/spaces/${sp}/host`).then(r=>r.json())).host;
   const info=await fetch(host+'/gradio_api/info').then(r=>r.json());const ep=info.named_endpoints['/infer'];
   const vals={prompt:p,seed:0,randomize_seed:true,width:r32(w),height:r32(h),...extra};
   const data=ep.parameters.map(q=>q.parameter_name in vals?vals[q.parameter_name]:q.parameter_default);
   const j=await fetch(host+'/gradio_api/call/infer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})}).then(r=>r.json());
   const txt=await fetch(host+'/gradio_api/call/infer/'+j.event_id).then(r=>r.text());
   const m=txt.match(/event: complete\ndata: (.*)/);if(m){const img=JSON.parse(m[1])[0];if(img&&img.url)return{url:img.url,by:'Hugging Face · '+sp.split('/')[1]}}
   hfDead[sp]=Date.now()+10*60e3}
  catch(e){hfDead[sp]=Date.now()+10*60e3}}
 return{skip:'Hugging Face free GPU time used up'}}
async function tryPuter(p){if(!store.get('rd_puter_ok',false))return{skip:'Puter not turned on'};
 if(!puterReady)puterReady=new Promise((ok,no)=>{const sc=document.createElement('script');sc.src='https://js.puter.com/v2/';sc.onload=ok;sc.onerror=no;document.head.appendChild(sc)}).catch(()=>null);
 await puterReady;if(!window.puter)return{skip:'Puter did not load'};
 for(const[m,label]of PUTER_MODELS){try{const im=await window.puter.ai.txt2img(p,{model:m});if(im&&im.src)return{url:im.src,by:'Puter · '+label}}catch(e){}}
 return{skip:'Puter refused or was cancelled'}}
async function genOne(p,w,h,st){const notes=[];for(const f of[tryPollinations,tryHF,tryPuter]){st.textContent=notes.length?notes.join(' · ')+' → trying next…':'Making image…';const r=await f(p,w,h);if(r.url)return r;notes.push(r.skip)}
 // everything busy: wait for Pollinations' cooldown (at most ~47s) and try it once more
 const left=POLL_GAP-(Date.now()-+(store.get('rd_poll_last',0)));
 if(left>0&&left<=POLL_GAP){for(let k=Math.ceil(left/1000);k>0;k--){st.textContent=`All free sources busy — Pollinations is ready in ${k}s…`;await new Promise(r=>setTimeout(r,1000))}const r=await tryPollinations(p,w,h);if(r.url)return r;notes.push(r.skip)}
 return{fail:notes.join(' · ')}}
let genBusy=false;
V.studio=()=>{const[n,d,pre,w,h]=GENS[studioTab];const hist=store.get('rd_prompts',[]),made=store.get('rd_made',[]).filter(m=>m.t===studioTab);
 const off=!pre;
 return`<h1>AI asset studio</h1><div class="mute">Create art for your games.</div>${off?`<div class="note">The ${n.toLowerCase()} isn't connected yet. No free service without a key was found for it, so this stays off instead of faking a result.</div>`:`<div class="note">Images come from free AI services, tried in order: Pollinations (no key, one image every 45 seconds), then Hugging Face FLUX (no key, small free GPU time), then Gemini and FLUX through Puter (free account) if you turn it on below. When one is busy, the next one is used.</div>`}
 <div class="studio"><nav class="panel gen">${Object.entries(GENS).map(([k,v])=>`<a href="#studio-${k}" class="${k===studioTab?'on':''}">${v[0].replace(' generator','')}${v[2]?'':' <span class="mute" style="font-size:11px">(off)</span>'}</a>`).join('')}</nav>
 <div class="panel"><h2>${n}</h2><div class="mute" style="font-size:13px;margin-bottom:10px">${d}${w?` · ${w}×${h}`:''}</div><textarea class="inp" id="prompt" rows="5" placeholder="Describe what you want, e.g. a cartoon museum at night with a sneaky thief holding a golden statue">${esc(store.get('rd_draft',''))}</textarea>
 <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px"><select class="inp" id="gstyle"><option>Cartoon</option><option>Low-poly</option><option>Realistic</option><option>Brainrot / meme</option><option>Minimalist</option></select><select class="inp" id="gcount"><option value="4">4 variations</option><option value="2">2 variations</option><option value="1">1 variation</option></select></div>
 <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn" id="genBtn" ${off||genBusy?'disabled':''}>${off?'Not connected':genBusy?'Generating…':'Generate'}</button><button class="btn ghost" id="savePrompt">Save prompt</button></div><div class="mute" id="genStatus" style="font-size:13px;margin-top:8px"></div>
 <label style="display:flex;gap:8px;align-items:center;font-size:13px;margin-top:10px"><input type="checkbox" id="puterOk" ${store.get('rd_puter_ok',false)?'checked':''}> Also use Gemini (Nano Banana) and FLUX through Puter as a backup (asks you to sign in to a free Puter account once)</label>
 <h3 class="mute" style="font-size:13px;margin:18px 0 6px">Saved prompts</h3>${hist.length?hist.map(p=>`<div class="li" style="font-size:13px">${esc(p)}</div>`).join(''):'<div class="mute" style="font-size:13px">None yet.</div>'}</div>
 <div class="panel"><h2>Preview</h2><div id="genOut" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${[1,2,3,4].map(i=>`<div class="ph">Variation ${i}<br>appears here</div>`).join('')}</div>
 ${made.length?`<h3 class="mute" style="font-size:13px;margin:18px 0 6px">Recent generations</h3><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${made.slice(0,12).map(m=>`<a href="${esc(m.u)}" target="_blank" rel="noopener" title="${esc(m.p)}"><img src="${esc(m.u)}" alt="" loading="lazy" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:6px"></a>`).join('')}</div>`:''}</div></div>`};
async function runGen(){if(genBusy)return;const[n,d,pre,w,h]=GENS[studioTab];const p=$('#prompt').value.trim();if(!p){$('#genStatus').textContent='Type a description first.';return}
 const full=pre+$('#gstyle').value+' style, '+p,count=+$('#gcount').value,out=$('#genOut'),st=$('#genStatus'),btn=$('#genBtn');genBusy=true;btn.disabled=true;btn.textContent='Generating…';
 out.innerHTML=Array.from({length:count},(_,i)=>`<div class="ph" id="gv${i}">Waiting…</div>`).join('');const tab=studioTab;
 for(let i=0;i<count;i++){if(studioTab!==tab)break;const box0=document.getElementById('gv'+i);if(box0)box0.textContent='Working on it…';
  const r=await genOne(full,w,h,st);const box=document.getElementById('gv'+i);if(!box)break;
  if(r.url){box.outerHTML=`<div><img src="${esc(r.url)}" alt="" style="width:100%;border-radius:8px;display:block"><div class="mute" style="font-size:11px;margin-top:4px">${esc(r.by)}</div><div style="display:flex;gap:6px;margin-top:4px"><button class="btn ghost sm" data-dl="${esc(r.url)}">Download</button><a class="btn ghost sm" href="${esc(r.url)}" target="_blank" rel="noopener">Full size</a></div></div>`;if(r.keep){const m=store.get('rd_made',[]);m.unshift({t:tab,u:r.keep,p});store.set('rd_made',m.slice(0,40))}}
  else box.innerHTML=`<div style="font-size:12px">Every free source is busy right now.<br><span class="mute">${esc(r.fail)}</span></div>`}
 genBusy=false;const b=$('#genBtn');if(b){b.disabled=false;b.textContent='Generate'}const s2=$('#genStatus');if(s2)s2.textContent='Done. Images are made by AI; check them before using in your game.'}
async function dl(u){try{const r=await fetch(u);const b=await r.blob();const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='roblox-asset-'+Date.now()+'.jpg';document.body.appendChild(a);a.click();a.remove()}catch(e){open(u,'_blank')}}

const PLAN={notifications:['Notifications','Alerts when a saved game spikes or a trend crosses your score threshold. Needs the tracker running.'],settings:['Settings','Connect API keys (data tracker, image, audio, 3D, text analysis) and alert preferences.'],account:['Account','Sign in to keep saved games and projects across devices.'],projects:['My projects','Projects with genre, trends, competitor games, references, generated assets and notes.'],research:['Game research','Searchable knowledge base of mechanics, progression systems and design examples.'],mechanics:['Mechanics library','Catalogue of mechanics (rebirth, hatching, stealing…) with games that use each.'],inspiration:['Inspiration gallery','A board of thumbnails, maps and UI references you can save to projects.'],assets:['Asset library','Every asset you generate, tagged by project.'],growth:['Growth rankings','Fastest-growing games by 24h, 7d and 30d. Needs repeated snapshots.'],catanalytics:['Category analytics','Genre-level player history. Needs repeated snapshots.'],analytics:['Game analytics','Open any game from the explorer to see its page.']};
V.plan=k=>{const[t,d]=PLAN[k];return`<h1>${t}</h1><div class="panel" style="margin-top:16px;max-width:640px"><span class="score">Planned</span><p>${d}</p><p class="mute" style="font-size:14px">This page comes in a later build phase.</p><a class="btn" href="#overview" style="display:inline-block">Back to overview</a></div>`};
V.releases=()=>{exS.age='30';exS.sort='players';store.set('rd_ex2',exS);return V.explorer()};
V.missing=()=>`<h1>Not found</h1><p class="mute">That page doesn't exist.</p><a class="btn" href="#overview">Overview</a>`;

const I={o:'<path d="M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>',s:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',f:'<path d="M3 17l6-6 4 4 8-8"/>',l:'<path d="M4 6h16M4 12h16M4 18h10"/>',sp:'<path d="M12 3l2.5 6 6.5.5-5 4.5 1.5 6.5L12 17l-5.5 3.5L8 14 3 9.5 9.5 9z"/>',b:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'};
const NAV=[['Discover',[['overview','Overview','o'],['explorer','Game Explorer','s'],['trending','Trending Now','f'],['categories','Trend Categories','l'],['emerging','Emerging Trends','sp'],['releases','New Releases','l']]],['Analytics',[['analytics','Game Analytics','b'],['growth','Growth Rankings','f'],['catanalytics','Category Analytics','b'],['compare','Compare Games','l'],['saved','Saved Games','sp']]],['AI Development Studio',[['studio','Asset Studio','sp'],['studio-thumb','Thumbnail Generator','o'],['studio-icon','Icon Generator','o'],['studio-sound','Sound Generator','f'],['studio-model','3D Model Generator','o'],['studio-ui','UI Generator','l']]],['Development',[['research','Game Research','s'],['mechanics','Mechanics Library','l'],['inspiration','Inspiration Gallery','o'],['projects','My Projects','l'],['assets','Asset Library','o']]],['System',[['notifications','Notifications','l'],['settings','Settings','l'],['account','Account','o']]]];
const shut=store.get('rd_shut',[]);
function renderNav(h){$('#nav').innerHTML=NAV.map(([g,items],i)=>`<div class="grp ${shut.includes(i)?'shut':''}"><button data-grp="${i}">${g}<span>▾</span></button><div class="links">${items.map(([k,l,ic])=>`<a href="#${k}" class="${h===k?'on':''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${I[ic]}</svg>${l}</a>`).join('')}</div></div>`).join('')}
function fillRecent(){$('#recent').innerHTML='<option value="">Recently viewed</option>'+recent.map(G).filter(Boolean).map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join('')}

function route(){charts.forEach(c=>c.ro&&c.ro.disconnect());charts.length=0;const h=location.hash.slice(1)||'overview';let html;
 if(h.startsWith('game-'))html=V.game(h.slice(5));else if(h.startsWith('mechanic-'))html=V.mechanic(h.slice(9));else if(h.startsWith('trend-'))html=V.trend(h.slice(6));
 else if(h.startsWith('studio')){studioTab=h.split('-')[1]||'thumb';if(!GENS[studioTab])studioTab='thumb';html=V.studio()}
 else if(h==='trending'){topSort='trending';html=V.overview()}
 else html=V[h]?V[h]():PLAN[h]?V.plan(h):V.missing();
 $('#view').innerHTML=html;renderNav(h);drawCharts();$('#side').classList.remove('open')}
addEventListener('hashchange',()=>{route();scrollTo(0,0)});
const rerender=()=>{const y=scrollY;route();scrollTo(0,y)};
document.addEventListener('click',e=>{const th=e.target.closest('th[data-ts]');if(th){const k=th.dataset.ts;tgSort=tgSort.k===k?{k,d:-tgSort.d}:{k,d:k==='name'||k==='age'?1:-1};rerender();return}
 const t=e.target.closest('button,a');if(!t)return;const d=t.dataset;
 if(d.grp!=null){const i=+d.grp,k=shut.indexOf(i);k<0?shut.push(i):shut.splice(k,1);store.set('rd_shut',shut);t.parentElement.classList.toggle('shut')}
 else if(d.save||d.save2){e.preventDefault();const id=d.save||d.save2;saved=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];store.set('rd_saved2',saved);rerender()}
 else if(d.cmp){cmp=cmp.includes(d.cmp)?cmp.filter(x=>x!==d.cmp):[...cmp,d.cmp].slice(-5);store.set('rd_cmp2',cmp);rerender()}
 else if(d.rm){cmp=cmp.filter(x=>x!==d.rm);store.set('rd_cmp2',cmp);rerender()}
 else if(t.id==='cmpClr'){cmp=[];store.set('rd_cmp2',cmp);rerender()}
 else if(d.top){topSort=d.top;rerender()}
 else if(d.exv){exS.view=d.exv;store.set('rd_ex2',exS);rerender()}
 else if(t.id==='exMore'){exShow+=60;rerender()}
 else if(d.tv){trView=d.tv;rerender()}
 else if(t.id==='exclr'){Object.assign(exS,{q:'',genres:[],trends:[],min:0,age:'any'});store.set('rd_ex2',exS);rerender()}
 else if(t.id==='genBtn')runGen();
 else if(d.dl)dl(d.dl);
 else if(t.id==='savePrompt'){const p=$('#prompt').value.trim();if(p){store.set('rd_prompts',[p,...store.get('rd_prompts',[])].slice(0,8));store.set('rd_draft','');rerender()}}
 else if(t.id==='menuBtn')$('#side').classList.toggle('open')});
document.addEventListener('change',e=>{const t=e.target,d=t.dataset;
 if(d.fg){exS.genres=t.checked?[...exS.genres,d.fg]:exS.genres.filter(x=>x!==d.fg)}else if(d.ft){exS.trends=t.checked?[...exS.trends,d.ft]:exS.trends.filter(x=>x!==d.ft)}
 else if(t.id==='exmin')exS.min=+t.value;else if(t.id==='exage')exS.age=t.value;else if(t.id==='exsort')exS.sort=t.value;
 else if(t.id==='cmpAdd'&&t.value){cmp=[...cmp,t.value].slice(-5);store.set('rd_cmp2',cmp)}
 else if(t.id==='puterOk'){store.set('rd_puter_ok',t.checked);return}
 else if(t.id==='recent'&&t.value){location.hash='game-'+t.value;return}else return;exShow=60;store.set('rd_ex2',exS);rerender()});
let qt;document.addEventListener('input',e=>{if(e.target.id==='exq'){clearTimeout(qt);qt=setTimeout(()=>{exS.q=e.target.value;store.set('rd_ex2',exS);rerender();const i=$('#exq');i.focus();i.setSelectionRange(i.value.length,i.value.length)},250)}else if(e.target.id==='prompt')store.set('rd_draft',e.target.value)});

const q=$('#q'),sug=$('#sug');let hi=-1;
function search(){const v=q.value.trim().toLowerCase();if(!v){sug.style.display='none';return}
 const devs=[...new Set(GAMES.map(g=>g.dev))];
 const r=[...GAMES.filter(g=>g.name.toLowerCase().includes(v)).slice(0,6).map(g=>[`#game-${g.id}`,esc(g.name),'Game']),...TRENDS.filter(t=>t.name.toLowerCase().includes(v)).slice(0,4).map(t=>[`#trend-${t.id}`,t.name,'Trend']),...GENRES.filter(x=>x.toLowerCase().includes(v)).slice(0,2).map(x=>['#explorer',esc(x),'Genre']),...devs.filter(x=>x.toLowerCase().includes(v)).slice(0,3).map(x=>['#explorer',esc(x),'Developer'])];
 sug.innerHTML=r.length?r.map(([h,n,k],i)=>`<a href="${h}" class="${i===hi?'hi':''}" data-k="${k}" data-v="${n}"><span>${n}</span><span class="mute">${k}</span></a>`).join(''):'<div class="mute" style="padding:8px 10px">No matches</div>';sug.style.display='block'}
q.addEventListener('input',()=>{hi=-1;search()});
q.addEventListener('keydown',e=>{const n=sug.querySelectorAll('a').length;if(e.key==='ArrowDown'){hi=Math.min(n-1,hi+1);search();e.preventDefault()}else if(e.key==='ArrowUp'){hi=Math.max(0,hi-1);search();e.preventDefault()}else if(e.key==='Enter'){const a=sug.querySelectorAll('a')[hi<0?0:hi];if(a)a.click()}else if(e.key==='Escape')sug.style.display='none'});
sug.addEventListener('click',e=>{const a=e.target.closest('a');if(a){const k=a.dataset.k,v=new DOMParser().parseFromString(a.dataset.v,'text/html').body.textContent;
 if(k==='Developer'||k==='Genre'){Object.assign(exS,{q:k==='Developer'?v:'',genres:k==='Genre'?[v]:[],trends:[],min:0,age:'any'});store.set('rd_ex2',exS);if(location.hash==='#explorer')rerender()}}
 q.value='';sug.style.display='none'});
document.addEventListener('click',e=>{if(!e.target.closest('.srch'))sug.style.display='none'});
fillRecent();route();
}
