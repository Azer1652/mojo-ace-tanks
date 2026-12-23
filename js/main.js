// Screens around the match: home, lobby, results, settings, and wiring.
import { View } from './view.js';
import { Game } from './game.js';
import { Host, savedGame, DEFAULTS } from './host.js';
import { HostNet, ClientNet, newRoomCode } from './net.js';
import { PROTOCOL } from './config.js';
import { BOT_LEVELS } from './bot.js';
import { COLORS, HATS, css } from './models.js';
import { MAPS, standings, winner } from './sim.js';
import { CUPS, rank, leaders, champions, progress, isFinal } from './cup.js';
import { sound, sfx, unlock, setMusic } from './audio.js';
import { qrcode } from '../vendor/qrcode.min.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const HAT_ICONS = ['🎅', '🦌', '⭐', '⛄', '👑', '🍮', '🧝', '🧶'];
const params = new URLSearchParams(location.search);

// ---------- this player ----------
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } };
const me = load('mat-me', { id: Math.random().toString(36).slice(2) + Date.now().toString(36), name: '', color: Math.floor(Math.random() * 8), hat: Math.floor(Math.random() * 8), assist: false, sound: true, talk: true });
const keep = () => { try { localStorage.setItem('mat-me', JSON.stringify(me)); } catch { /* private mode */ } };
keep();
// Lets two tabs in one browser be two players, for testing.
const myId = params.get('as') ? me.id + params.get('as') : me.id;
sound.on = me.sound; setTimeout(() => { game.chatty = me.talk !== false; });

const view = new View($('view'), $('tags'));
let ses = null; // { role, host, net, room, local }
const toHost = (id, m) => { if (!ses) return; if (ses.host) ses.host.fromPlayer(id, m); else if (ses.net) ses.net.send(m); };
const game = new Game(view, toHost, {
  over: (S) => { if (!game.demo) setTimeout(() => { if (ses && !game.demo && game.S === S) ceremony(S); }, 1400); },
  skip: () => { if (ses && ses.host && !ses.net) ses.host.skip(); },
  sync: () => { if (ses && ses.net && !ses.host) ses.net.send({ t: 'sync' }); else if (ses && ses.host && ses.host.S) ses.host.catchUp({ send: (m) => game.handle(m) }); },
});

// ---------- the Family Cup is kept on the host's device, for as long as it takes ----------
const loadCup = (won) => { try { const c = JSON.parse(localStorage.getItem('mat-cup')); return c && (!c.done || won) && c.played && Date.now() - c.at < 21 * 864e5 ? c : null; } catch { return null; } };
const keepCup = (c) => { try { if (c && c.played) localStorage.setItem('mat-cup', JSON.stringify(c)); else localStorage.removeItem('mat-cup'); } catch { /* lasts until the page closes */ } };
const cupNow = () => { const c = ses && ses.last && ses.last.cup; return c && !c.paused ? c : null; };

// ---------- attract mode: elves battle behind the menus ----------
let demo = null;
function startDemo() {
  stopDemo(); game.demo = true; sound.quiet = true; game.seats = view.mine = new Set(); view.hideTags = true;
  const run = () => {
    demo = new Host({ demo: true, deliver: (m) => { if (m.t !== 'lobby') game.handle(m); }, settings: { ...DEFAULTS, rounds: 40, secs: 0, map: 'random', crackers: false } });
    for (let k = 0; k < 6; k++) demo.addBot('normal');
    demo.start();
  };
  run();
}
function stopDemo() { if (demo) { clearInterval(demo.timer); demo = null; } }

// ---------- screens ----------
const SCREENS = ['home', 'join', 'lobby', 'results', 'busy'];
function screen(name) {
  for (const s of SCREENS) $(s).hidden = s !== name;
  document.body.classList.toggle('menu', !!name && name !== 'results'); $('hud').hidden = !!name && name !== 'results';
}
function notice(text) { $('notice-t').textContent = text; $('notice').hidden = false; }
function busy(text) { $('busy-t').textContent = text; screen('busy'); }

function profile(box) {
  const name = el('input'); name.maxLength = 14; name.placeholder = 'Your name'; name.value = me.name; name.autocomplete = 'off'; name.setAttribute('aria-label', 'Your name'); name.enterKeyHint = 'done';
  name.oninput = () => { me.name = name.value.trim(); keep(); }; name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); };
  const row = (n, cur, make) => { const r = el('div', 'picks'); for (let k = 0; k < n; k++) { const b = make(k); b.type = 'button'; b.classList.toggle('on', k === cur()); b.addEventListener('click', () => { [...r.children].forEach((q) => q.classList.toggle('on', q === b)); keep(); sfx.tap(); }); r.append(b); } return r; };
  const colors = row(8, () => me.color, (k) => { const b = el('button', 'sw'); b.style.background = css(COLORS[k].hex); b.setAttribute('aria-label', COLORS[k].name); b.addEventListener('click', () => { me.color = k; }); return b; });
  const hats = row(8, () => me.hat, (k) => { const b = el('button', 'hat', HAT_ICONS[k]); b.setAttribute('aria-label', HATS[k] + ' hat'); b.addEventListener('click', () => { me.hat = k; }); return b; });
  box.replaceChildren(name, colors, hats);
}
const needName = () => { if (me.name) return true; const i = document.querySelector('.screen:not([hidden]) .profile input'); if (i) { i.focus(); i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake'); } return false; };

function home() {
  leaveSession(); if (!demo) startDemo();
  profile($('home-me')); screen('home');
  const s = savedGame(false); $('b-resume').hidden = !s; if (s) $('b-resume').textContent = `Go back to hosting ${s.room}`;
  $('b-again-one').hidden = !savedGame(true);
}
function leaveSession() {
  inRoom(null);
  if (ses) { if (ses.host) ses.host.close(); else if (ses.net) ses.net.close(); ses = null; }
  if (setMusicOff) setMusic(false);
  $('link').hidden = true; $('pass').hidden = true;
}
let setMusicOff = true;

// ---------- hosting ----------
function hostGame(saved) {
  if (!saved && !needName()) return;
  const room = saved ? saved.room : newRoomCode(), token = (saved && saved.token) || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  busy('Opening your room');
  const net = new HostNet(room, {
    open: () => { if (!ses || !ses.host) return; $('link').hidden = true; ses.host.save(); if (ses.host.phase === 'lobby') lobby(ses.host.lobbyMsg()); },
    msg: (m, l) => ses && ses.host.onMsg(m, l), leave: (l) => ses && ses.host.onLeave(l),
    fail: (t) => { home(); notice(t + ' You can still play on one phone or against elves.'); },
  }, token, !!saved);
  const host = new Host({ net, room, token, deliver: onMsg, settings: load('mat-set', DEFAULTS), saved, cup: loadCup(!!saved), keepCup });
  ses = { role: 'host', host, net, room };
  if (!saved) host.add({ id: myId, name: me.name, color: me.color, hat: me.hat, local: true });
  if (saved && host.S) { stopDemo(); game.demo = false; sound.quiet = false; onMsg(host.lobbyMsg()); host.catchUp({ send: onMsg }); $('link').hidden = false; }
}
const joinUrl = (room) => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', room); if (params.get('peer')) u.searchParams.set('peer', params.get('peer')); return u.href; };

/** Remembers the room in this tab, so that a phone that reloads goes straight back in. */
function inRoom(room) {
  try { if (room) sessionStorage.setItem('mat-in', room); else sessionStorage.removeItem('mat-in'); } catch { /* then it takes a tap */ }
  if (room && params.get('room') !== room) { const u = new URL(location.href); u.searchParams.set('room', room); params.set('room', room); history.replaceState(history.state, '', u.href); }
}
const wasIn = () => { try { return sessionStorage.getItem('mat-in'); } catch { return null; } };
function joinGame(room) {
  if (!needName()) return;
  room = room.toUpperCase().replace(/[^A-Z]/g, '');
  if (room.length !== 4) { notice('Room codes are four letters, like SNOW.'); return; }
  busy(`Joining ${room}`);
  const net = new ClientNet(room, {
    open: () => { $('link').hidden = true; net.send({ t: 'hello', v: PROTOCOL, id: myId, name: me.name, color: me.color, hat: me.hat, assist: me.assist }); },
    msg: (m) => { if (m.t === 'lobby') inRoom(room); onMsg(m); }, lost: () => { $('link').hidden = false; },
    fail: (t) => { home(); notice(t); },
  });
  ses = { role: 'client', net, room };
}

/** Who plays on this device. Set afresh for every match, because the elves behind the menus have no players. */
function mySeats() {
  if (ses.local) return new Set(ses.local.map((p) => p.id));
  return new Set(!ses.host || ses.host.roster.some((r) => r.id === myId) ? [myId] : []);
}
/** Every message from the host, whether remote or on this device. */
function onMsg(m) {
  if (!ses) return;
  if (m.t === 'no') { home(); notice(m.why); return; }
  if (m.t === 'lobby') { ses.last = m; if (!m.playing) { if (game.demo || $('lobby').hidden) toLobby(); lobby(m); } return; }
  if (m.t === 'start' || m.t === 'snap') {
    stopDemo(); game.demo = false; sound.quiet = false; view.hideTags = false; game.touched = false; game.seats = mySeats();
    game.helper = new Set(ses.local ? ses.local.filter((p) => p.assist).map((p) => p.id) : me.assist ? [myId] : []);
    const cup = cupNow(); view.leaders = new Set(cup && !cup.done ? leaders(cup) : []); // the crown changes heads between matches
    game.note = !cup || cup.done ? '' : isFinal(cup) ? 'Family Cup final: double points!' : `Family Cup, match ${cup.played + 1} of ${cup.of}.`;
    screen(null); $('b-emote').hidden = !!ses.local || !game.seats.size; awake();
  }
  try { game.handle(m); } catch (e) { stumble(e); }
}
/** Something broke on this screen. Fetch the match afresh from the host and carry on. */
let falls = [];
function stumble(e) {
  console.error(e); const now = Date.now(); falls = falls.filter((t) => now - t < 60000);
  if (falls.length && now - falls.at(-1) < 3000) return; // give the last attempt a moment
  falls.push(now);
  if (falls.length > 4) { falls = []; notice('This screen keeps getting stuck. Reload the page and you will be back in the game.'); return; }
  try {
    if (game.demo) { if (demo) startDemo(); return; }
    if (game.film) { const S = game.film.back; game.film.stop(); if (S && S.over) return results(S); }
    if (ses) game.on.sync();
  } catch (e2) { console.error(e2); }
}
function toLobby() { if (!demo) startDemo(); screen('lobby'); guard(); }

// ---------- lobby ----------
const seg = (label, opts, cur, pick, off) => { const w = el('div', 'opt'); w.append(el('label', '', label)); const s = el('div', 'seg'); for (const [v, t] of opts) { const b = el('button', v === cur ? 'on' : '', t); b.type = 'button'; b.disabled = off; b.onclick = () => { sfx.tap(); pick(v); }; s.append(b); } w.append(s); return w; };
function settingsUI(box, set, change, off, local, cup) {
  const list = [
    seg('Goal', [['party', 'Most points'], ['last', 'Last one standing'], ['royale', 'Battle royale']], set.mode, (v) => change({ mode: v }), off),
  ];
  if (!local) list.push(seg('Firing', [[false, 'All at once'], [true, 'Take turns']], set.turns, (v) => change({ turns: v }), off));
  if (set.mode === 'party') list.push(seg('Rounds', [[5, '5'], [8, '8'], [12, '12']], set.rounds, (v) => change({ rounds: v }), off));
  if (!local) list.push(seg('Time to aim (half that to drive)', [[20, '20s'], [30, '30s'], [45, '45s'], [0, 'No limit']], set.secs, (v) => change({ secs: v }), off));
  list.push(seg('Teams', [[false, 'Everyone for themselves'], [true, 'Santas v Elves']], set.teams, (v) => change({ teams: v }), off));
  if (!ses.solo) list.push(seg('Family Cup (points add up over several matches)', [[0, 'Off'], ...CUPS.filter((n) => !cup || cup.done || n > cup.played).map((n) => [n, n + ' matches'])], set.cup, (v) => change({ cup: v }), off));
  list.push(seg('Christmas crackers (a joke and a surprise rule)', [[true, 'Every few rounds'], [false, 'Off']], set.crackers, (v) => change({ crackers: v }), off));
  list.push(seg('Globe', [['random', 'Surprise'], ...Object.entries(MAPS)], set.map, (v) => change({ map: v }), off));
  box.replaceChildren(...list);
}
/** The standings so far, as a list. */
function cupTable(cup) {
  const ol = el('ol', 'cup');
  ol.append(...rank(cup).map((e) => {
    const d = el('li', e.rank === 1 ? 'first' : ''); d.style.setProperty('--c', css(COLORS[e.color % 8].hex));
    d.append(el('i', '', e.rank === 1 ? '👑' : e.rank), el('span', 'dot', HAT_ICONS[e.hat % 8]), el('b', '', e.name));
    if (e.gain) d.append(el('small', '', (e.shot ? '🎬 ' : '') + '+' + e.gain));
    d.append(el('strong', '', e.pts)); return d;
  }));
  return ol;
}
function cupCard(cup, host) {
  const box = $('cup-card'); box.hidden = !cup || !cup.played; if (box.hidden) return;
  const parts = [el('h3', '', cup.done ? `🏆 ${champions(cup)} won the Family Cup` : cup.paused ? '🏆 Family Cup (paused)' : '🏆 Family Cup'), el('p', '', cup.paused ? `${progress(cup)}. Matches do not count until you switch it back on.` : isFinal(cup) ? 'Next is the final. It counts double!' : progress(cup)), cupTable(cup)];
  if (host && !cup.done) { const b = el('button', 'text', 'Start the cup over'); b.onclick = () => { if (b.dataset.sure) host.dropCup(); else { b.dataset.sure = 1; b.textContent = 'Tap again to wipe all points'; } }; parts.push(b); }
  box.replaceChildren(...parts);
}
function rosterRow(r, set, host) {
  const d = el('li', r.on ? '' : 'away'); d.style.setProperty('--c', css(COLORS[r.color % 8].hex));
  d.append(el('span', 'dot', HAT_ICONS[r.hat % 8]), el('b', '', r.name));
  if (r.bot) { if (host) { const b = el('button', 'mini', BOT_LEVELS[r.bot]); b.onclick = () => { const k = Object.keys(BOT_LEVELS); host.setBot(r.id, k[(k.indexOf(r.bot) + 1) % k.length]); }; b.title = 'Change difficulty'; d.append(b); } else d.append(el('small', '', BOT_LEVELS[r.bot] + ' elf')); } else if (r.local && !ses.local) d.append(el('small', '', 'host'));
  if (set.teams) { const b = el('button', 'mini ' + (r.team ? 'elves' : 'santas'), r.team ? 'Elves' : 'Santas'); b.disabled = !host; b.onclick = () => host.setTeam(r.id); d.append(b); }
  if (!r.bot && (host || r.boost)) {
    const b = el('button', 'mini boost' + (r.boost ? ' on' : ''), r.boost ? `💪 +${r.boost}%` : '💪'); b.disabled = !host;
    b.setAttribute('aria-label', `Boost for ${r.name}: ${r.boost ? r.boost + ' percent' : 'none'}`); b.onclick = () => { sfx.tap(); host.setBoost(r.id); }; d.append(b);
  }
  if (host && r.id !== myId) { const x = el('button', 'x', '×'); x.setAttribute('aria-label', 'Remove ' + r.name); x.onclick = () => { if (ses.local) ses.local = ses.local.filter((p) => p.id !== r.id); host.remove(r.id); }; d.append(x); }
  return d;
}
function lobby(m) {
  const host = ses.host || null, net = !!ses.net;
  if ($('busy').hidden === false) screen('lobby');
  $('invite').hidden = !net;
  if (net && $('code').textContent !== m.room) {
    $('code').textContent = m.room;
    const q = qrcode(0, 'M'); q.addData(joinUrl(m.room)); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }
  $('lobby-title').textContent = net ? (host ? 'Get everyone in' : 'You\'re in') : ses.solo ? 'You against the elves' : 'Who\'s playing?';
  $('roster').replaceChildren(...m.roster.map((r) => rosterRow(r, m.set, host)));
  $('boost-tip').hidden = !host;
  $('add-local').hidden = !ses.local || !!ses.solo; $('b-bot').hidden = !host || m.roster.length >= 8; $('tv-row').hidden = !(host && net);
  if (host) $('tv').checked = !m.roster.some((r) => r.id === myId);
  settingsUI($('settings'), m.set, (c) => { host.change(c); const { mode, turns, rounds, secs, map, teams, crackers } = host.set; if (net) try { localStorage.setItem('mat-set', JSON.stringify({ mode, turns, rounds, secs, map, teams, crackers })); } catch { /* fine */ } }, !host, !!ses.local, m.cup); cupCard(m.cup, host);
  $('b-start').hidden = !host; $('b-start').disabled = m.roster.length < 2; $('b-start').textContent = m.roster.length < 2 ? 'Need two tanks' : 'Start';
  $('wait-host').hidden = !!host;
}

// ---------- one phone ----------
function passGame() {
  if (!needName()) return;
  const host = new Host({ deliver: onMsg, settings: { turns: true, secs: 0, rounds: 5 }, cup: loadCup(), keepCup, local: () => ses.local });
  ses = { role: 'local', host, local: [{ id: myId, name: me.name, assist: me.assist }] };
  host.add({ id: myId, name: me.name, color: me.color, hat: me.hat, local: true });
  $('local-name').value = ''; host.lobby();
}
/** Picks up a match on a shared phone after a reload. */
function backToOne(saved) {
  const host = new Host({ deliver: onMsg, saved, cup: saved.solo ? null : loadCup(true), keepCup: saved.solo ? null : keepCup, local: () => ses.local, solo: saved.solo });
  ses = { role: 'local', solo: saved.solo, host, local: saved.local }; $('local-name').value = '';
  if (host.S) { onMsg(host.lobbyMsg()); host.catchUp({ send: onMsg }); } else host.lobby();
}
function addLocal() {
  const i = $('local-name'), n = i.value.trim(); if (!n || ses.host.roster.length >= 8) { i.focus(); return; }
  const id = 'seat-' + Math.random().toString(36).slice(2, 8);
  ses.local.push({ id, name: n, assist: $('local-help').checked });
  ses.host.add({ id, name: n, color: Math.floor(Math.random() * 8), hat: Math.floor(Math.random() * 8), local: true });
  ses.host.lobby(); i.value = ''; $('local-help').checked = false; i.focus();
}
function practice() {
  if (!needName()) return;
  const host = new Host({ deliver: onMsg, settings: { secs: 0 }, local: () => ses.local, solo: true });
  ses = { role: 'local', solo: true, host, local: [{ id: myId, name: me.name, assist: me.assist }] };
  host.add({ id: myId, name: me.name, color: me.color, hat: me.hat, local: true });
  for (let k = 0; k < 3; k++) host.addBot(k ? 'normal' : 'easy');
}

// ---------- results ----------
/** Between the last shot and the results: the shot of the match, then perhaps the podium. */
function ceremony(S) {
  game.replay(() => { const cup = cupNow(); if (cup && cup.done && cup.table.length) game.podium(cup, () => results(S)); else results(S); });
}
function results(S) {
  if (!ses) return;
  const cup = cupNow(), gains = new Map(cup ? cup.table.map((e) => [e.id, e.gain]) : []);
  const w = winner(S), table = standings(S);
  $('res-title').textContent = w.draw ? 'It\'s a draw!' : S.cfg.teams ? (w.team ? 'The Elves win!' : 'The Santas win!') : `${S.players[w.i].name} wins!`;
  $('res-list').replaceChildren(...table.map(({ p }) => { const d = el('li'); d.style.setProperty('--c', css(COLORS[p.color % 8].hex)); d.append(el('span', 'dot', HAT_ICONS[p.hat % 8]), el('b', '', p.name), el('small', '', !p.kos ? '' : p.kos === 1 ? '1 knockout' : `${p.kos} knockouts`), ...(gains.get(p.id) ? [el('em', '', '+' + gains.get(p.id))] : []), el('strong', '', String(p.score))); return d; }));
  const top = (k, min) => { const s = S.players.slice().sort((a, b) => b.st[k] - a.st[k])[0]; return s.st[k] >= min ? s : null; };
  const aw = [];
  let p;
  if ((p = top('best', 1))) aw.push(['Biggest hit', p, `${p.st.best} damage`]);
  if ((p = top('far', 30))) aw.push(['Long shot', p, `${p.st.far} m`]);
  if ((p = top('glass', 1))) aw.push(['Trick shot', p, p.st.glass === 1 ? '1 glass bounce' : `${p.st.glass} glass bounces`]);
  if ((p = top('crates', 1))) aw.push(['Gift goblin', p, p.st.crates === 1 ? '1 gift' : `${p.st.crates} gifts`]);
  if ((p = top('haunts', 2))) aw.push(['Busiest ghost', p, `${p.st.haunts} hauntings`]);
  if ((p = top('self', 5))) aw.push(['Own worst enemy', p, `${p.st.self} self-damage`]);
  $('awards').replaceChildren(...aw.map(([t, q, d]) => { const e = el('div', 'award'); e.append(el('small', '', t), el('b', '', q.name), el('span', '', d)); return e; }));
  $('res-cup').hidden = !cup;
  if (cup) $('res-cup').replaceChildren(el('h3', '', cup.done ? `🏆 ${champions(cup)} ${leaders(cup).length > 1 ? 'share' : 'wins'} the Family Cup!` : '🏆 Family Cup'), el('p', '', progress(cup) + (cup.double ? '. The final counted double.' : isFinal(cup) ? '. Next is the final, for double points!' : '')), cupTable(cup));
  $('results').classList.toggle('with-cup', !!cup);
  $('b-again').textContent = !cup ? 'Play again' : cup.done ? 'Start a new cup' : isFinal(cup) ? 'Play the final' : 'Next match';
  $('b-watch').hidden = !game.shot; $('b-watch').onclick = () => { screen(null); game.replay(() => results(S)); };
  $('b-again').hidden = $('b-lobby').hidden = !ses.host; $('res-wait').hidden = !!ses.host; screen('results');
}

// ---------- settings and wiring ----------
let lock = null;
async function awake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen'); } catch { /* not allowed */ } }
document.addEventListener('visibilitychange', () => { if (!game.demo) awake(); });
document.addEventListener('pointerdown', unlock, true); document.addEventListener('keydown', unlock, true);
document.addEventListener('contextmenu', (e) => { if (!/INPUT/.test(e.target.tagName)) e.preventDefault(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());

$('b-host').onclick = () => hostGame(); 
for (const [id, one, go] of [['b-resume', false, hostGame], ['b-again-one', true, backToOne]]) $(id).onclick = () => { const s = savedGame(one); if (s) go(s); else home(); };
$('b-pass').onclick = passGame; $('b-solo').onclick = practice;
$('b-join').onclick = () => { $('join-code').value = ''; profile($('join-me')); screen('join'); $('join-code').focus(); };
$('join-go').onclick = () => joinGame($('join-code').value); $('join-code').onkeydown = (e) => { if (e.key === 'Enter') joinGame(e.target.value); };
for (const b of document.querySelectorAll('[data-home]')) b.onclick = () => { history.replaceState(null, '', params.get('peer') ? `?peer=${params.get('peer')}` : location.pathname); home(); };
$('b-start').onclick = () => { sfx.lock(); ses.host.start(); }; $('b-bot').onclick = () => { sfx.tap(); ses.host.addBot(); };
$('tv').onchange = (e) => { const h = ses.host; if (e.target.checked) h.remove(myId); else { h.add({ id: myId, name: me.name || 'Host', color: me.color, hat: me.hat, local: true }); h.lobby(); } };
$('b-share').onclick = async () => { const url = joinUrl(ses.room); try { if (navigator.share) await navigator.share({ title: 'Mojo Ace Tanks', text: `Join my tank battle! Room ${ses.room}`, url }); else { await navigator.clipboard.writeText(url); $('b-share').textContent = 'Link copied'; setTimeout(() => { $('b-share').textContent = 'Share link'; }, 1800); } } catch { /* cancelled */ } };
$('local-add').onclick = addLocal; $('local-name').onkeydown = (e) => { if (e.key === 'Enter') addLocal(); };
$('b-again').onclick = () => ses.host.start(); $('b-lobby').onclick = () => ses.host.toLobby();
$('notice-ok').onclick = () => { $('notice').hidden = true; };
$('b-menu').onclick = () => { $('menu').hidden = false; $('m-sound').checked = sound.on; $('m-talk').checked = game.chatty; $('m-music').checked = sound.music; $('m-help').checked = me.assist; $('m-help-row').hidden = game.seats.size !== 1; };
$('m-close').onclick = () => { $('menu').hidden = true; };
$('m-sound').onchange = (e) => { sound.on = me.sound = e.target.checked; keep(); };
$('m-talk').onchange = (e) => { game.chatty = me.talk = e.target.checked; keep(); if (!me.talk) view.hush(); };
$('m-music').onchange = (e) => { unlock(); setMusic(e.target.checked); };
$('m-help').onchange = (e) => { me.assist = e.target.checked; keep(); game.helper = new Set(me.assist ? [...game.seats] : []); game.dirty = true; };
$('m-full').onclick = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {}); $('menu').hidden = true; };
$('m-full').hidden = !document.documentElement.requestFullscreen;
$('m-leave').onclick = () => { $('menu').hidden = true; home(); };
$('b-check').search = params.get('peer') ? '?peer=' + params.get('peer') : '';
$('b-how').onclick = () => { $('how').hidden = false; }; $('how-ok').onclick = () => { $('how').hidden = true; };
$('how-guide').onclick = () => { // straight away if someone is aiming, otherwise the next time they do
  const c = game.cur && !game.demo && game.S.players[game.cur.i]; game.guide.reset(c && c.name);
  if (c && game.phase === 'aim' && game.stage === 'aim') game.guide.start(c.name); else notice('The guide will show the next time you aim.');
  $('how').hidden = true;
}; $('m-how').onclick = () => { $('menu').hidden = true; $('how').hidden = false; };
// The back button, or a swipe from the edge of the screen, opens the menu instead of leaving the battle.
let guarded = false;
const guard = () => { if (guarded) return; guarded = true; history.pushState({ tanks: 1 }, ''); };
window.addEventListener('popstate', () => {
  guarded = false; if (!ses) return;
  guard();
  const open = ['notice', 'how', 'menu'].find((id) => !$(id).hidden);
  if (open) $(open).hidden = true; else $('b-menu').onclick();
});
window.addEventListener('beforeunload', (e) => { if (ses && ses.host && ses.net && !game.demo) e.preventDefault(); });

// ---------- go ----------
document.fonts.load('40px Lilita').finally(() => {});
startDemo();
const invited = (params.get('room') || '').toUpperCase();
if (invited) { profile($('join-me')); $('join-code').value = invited; screen('join'); if (wasIn() === invited && me.name) joinGame(invited); } else home();
// Phones may take the graphics chip away from a page in the background. It normally comes back by itself.
view.canvas.addEventListener('webglcontextlost', () => {
  let left = 8; const t = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (!view.lost()) clearInterval(t); else if (!left--) { clearInterval(t); notice('The picture did not come back. Reload the page and you will be back in the game.'); }
  }, 1000);
});
let last = performance.now();
function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; try { game.frame(dt); } catch (e) { stumble(e); } }
requestAnimationFrame(loop);
window.__game = { game, view, get ses() { return ses; }, get demo() { return demo; } }; // handy for tests
