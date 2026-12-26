// Screens around the match: home, lobby, results, settings, and wiring.
import { GAMES } from './games.js';
import { savedGame, MAX_PLAYERS, BOT_LEVELS } from './room.js';
import { HostNet, ClientNet, newRoomCode } from './net.js';
import { PROTOCOL } from './config.js';
import { show } from './why.js';
import { COLORS, HATS, css } from './models.js';
import { CUPS, rank, leaders, champions, progress, isFinal } from './cup.js';
import { sound, ui, unlock, pack, setSound, setMusic, setMood } from './audio.js';
import { qrcode } from '../vendor/qrcode.min.js';
import { $, el, EMOTES } from './play.js';

const HAT_ICONS = ['🎅', '🦌', '⭐', '⛄', '👑', '🍮', '🧝', '🧶'];
const params = new URLSearchParams(location.search);

// ---------- this player ----------
const load = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return d; } };
const me = load('mat-me', { id: Math.random().toString(36).slice(2) + Date.now().toString(36), name: '', color: Math.floor(Math.random() * 8), hat: Math.floor(Math.random() * 8), assist: false, steer: 'point', sound: true, talk: true, music: false });
const keep = () => { try { localStorage.setItem('mat-me', JSON.stringify(me)); } catch { /* private mode */ } };
keep();
// Lets two tabs in one browser be two players, for testing.
const myId = params.get('as') ? me.id + params.get('as') : me.id;
sound.on = me.sound; sound.music = me.music;

let crew = 0, ending = 0; // how many are in the lobby; the moment between the end of a match and what comes next
let ses = null; // { host, net, room, local, solo }: host only on the device that runs the match
const toHost = (id, m, quick) => { if (!ses) return; if (ses.host) ses.host.fromPlayer(id, m); else if (ses.net) ses.net.send(m, quick); };
const hooks = {
  over: () => { const G = game, S = G.S; clearTimeout(ending); if (!G.demo) ending = setTimeout(() => { if (ses && !G.demo && game === G && G.S && (G.S === S || (S.id !== undefined && G.S.id === S.id))) ceremony(); }, 1400); }, // whoever wakes up just then gets everything afresh, but it is still the same match
  skip: () => { if (ses && ses.host && !ses.net) ses.host.skip(); },
  sync: () => { if (ses && ses.net && !ses.host) ses.net.send({ t: 'sync' }); else if (ses && ses.host && ses.host.phase !== 'lobby') ses.host.catchUp({ send: (m) => game.handle(m) }); },
  steer: (v) => { me.steer = v; keep(); if (game.setWay) game.setWay(v); }, // chosen inside a game
};
// ---------- which game has the screen ----------
const made = {}; // each game's picture and controls are built when first needed, then kept
const play = (kind) => made[kind] || (made[kind] = new GAMES[kind].Play(new GAMES[kind].View($('view'), $('tags')), toHost, hooks));
let game = null;
function use(kind) {
  const next = play(kind); if (next === game) return;
  if (game) game.leave();
  game = next; game.chatty = me.talk !== false; document.body.dataset.game = kind; game.enter();
}
use('tanks');

// ---------- the Family Cup is kept on the host's device, for as long as it takes ----------
const loadCup = (won) => { try { const c = JSON.parse(localStorage.getItem('mat-cup')); return c && (!c.done || won) && c.played && Date.now() - c.at < 21 * 864e5 ? c : null; } catch { return null; } };
const keepCup = (c) => { try { if (c && c.played) localStorage.setItem('mat-cup', JSON.stringify(c)); else localStorage.removeItem('mat-cup'); } catch { /* lasts until the page closes */ } };
const cupNow = () => { const c = ses && ses.last && ses.last.cup; return c && !c.paused ? c : null; };

// ---------- attract mode: elves battle behind the menus ----------
let demo = null;
function startDemo() {
  stopDemo(); use('tanks'); game.demo = true; sound.quiet = true; game.seats = game.view.mine = new Set(); game.view.hideTags = true;
  const run = () => {
    demo = new GAMES.tanks.Referee({ demo: true, deliver: (m) => { if (m.t !== 'lobby') game.handle(m); }, settings: { rounds: 40, secs: 0, crackers: false } });
    for (let k = 0; k < 6; k++) demo.addBot('normal');
    demo.start();
  };
  try { run(); } catch (e) { console.error(e); } // only decoration: the menus work without it
}
function stopDemo() { if (demo) { clearInterval(demo.timer); demo = null; } }

// ---------- screens ----------
const SCREENS = ['home', 'join', 'lobby', 'results', 'busy'];
function screen(name) {
  for (const s of SCREENS) $(s).hidden = s !== name; $('boot').hidden = true;
  document.body.classList.toggle('menu', !!name && name !== 'results'); $('hud').hidden = !!name && name !== 'results';
}
function notice(text) { $('notice-t').textContent = text; $('notice').hidden = false; }
function busy(text) { $('busy-t').textContent = text; $('busy-n').textContent = ''; show($('why'), null); screen('busy'); }

function profile(box) {
  const name = el('input'); name.maxLength = 14; name.placeholder = 'Your name'; name.value = me.name; name.autocomplete = 'off'; name.setAttribute('aria-label', 'Your name'); name.enterKeyHint = 'done';
  name.oninput = () => { me.name = name.value.trim(); keep(); }; name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); };
  const row = (n, cur, make) => { const r = el('div', 'picks'); for (let k = 0; k < n; k++) { const b = make(k); b.type = 'button'; b.classList.toggle('on', k === cur()); b.addEventListener('click', () => { [...r.children].forEach((q) => q.classList.toggle('on', q === b)); keep(); ui.tap(); }); r.append(b); } return r; };
  const colors = row(8, () => me.color, (k) => { const b = el('button', 'sw'); b.style.background = css(COLORS[k].hex); b.setAttribute('aria-label', COLORS[k].name); b.addEventListener('click', () => { me.color = k; }); return b; });
  const hats = row(8, () => me.hat, (k) => { const b = el('button', 'hat', HAT_ICONS[k]); b.setAttribute('aria-label', HATS[k] + ' hat'); b.addEventListener('click', () => { me.hat = k; }); return b; });
  box.replaceChildren(name, colors, hats);
}
const needName = () => { if (me.name) return true; const i = document.querySelector('.screen:not([hidden]) .profile input'); if (i) { i.focus(); i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake'); } return false; };

$('home-games').textContent = Object.values(GAMES).map((g) => `${g.icon} ${g.name}`.replace(/ /g, '\u00a0')).join('   '); // an icon and its name stay on one line
function home() {
  leaveSession(); if (!demo) startDemo(); setMood('home');
  profile($('home-me')); screen('home');
  const s = savedGame(false); $('b-resume').hidden = !s; if (s) $('b-resume').textContent = `Go back to hosting ${s.room}`;
  $('b-again-one').hidden = !savedGame(true);
}
function leaveSession() {
  inRoom(null);
  if (ses) { if (ses.host) ses.host.close(); else if (ses.net) ses.net.close(); ses = null; }
  crew = 0; $('link').hidden = true; $('pass').hidden = true;
}

// ---------- hosting ----------
const refer = (kind, o) => new (GAMES[kind] || GAMES.tanks).Referee(o);
/** What this device last played, and how. */
const lastSet = (shared) => { const s = load('mat-set', { game: 'tanks' }), G = GAMES[s.game]; return { ...s, game: G && !(shared && G.apart) ? s.game : 'tanks' }; };
/** Several people around this one phone? */
const sharing = () => !!ses && !!ses.local && !ses.solo;
function keepSet(set) { try { const { cup, ...rest } = set; localStorage.setItem('mat-set', JSON.stringify(rest)); } catch { /* only a convenience */ } }
/** The same people play something else. Only from the lobby. */
function pickGame(kind) {
  const old = ses && ses.host; if (!old || old.phase !== 'lobby' || old.set.game === kind) return;
  ses.host = refer(kind, old.handOver()); if (ses.net) keepSet(ses.host.set);
  ses.host.lobby();
}
function hostGame(saved) {
  if (!saved && !needName()) return;
  const room = saved ? saved.room : newRoomCode(), token = (saved && saved.token) || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  busy('Opening your room');
  const net = new HostNet(room, {
    open: () => { if (!ses || !ses.host) return; $('link').hidden = true; ses.host.save(); if (ses.host.phase === 'lobby') lobby(ses.host.lobbyMsg()); },
    msg: (m, l) => ses && ses.host.onMsg(m, l), leave: (l) => ses && ses.host.onLeave(l),
    fail: (t) => { home(); notice(t + ' You can still play on one phone or against elves.'); },
  }, token, !!saved);
  const host = refer(saved ? saved.set.game : lastSet().game, { net, room, token, deliver: onMsg, settings: lastSet(), saved, cup: loadCup(!!saved), keepCup });
  ses = { host, net, room };
  if (!saved) host.add({ id: myId, name: me.name, color: me.color, hat: me.hat, local: true });
  if (saved && host.phase !== 'lobby') { stopDemo(); game.demo = false; sound.quiet = false; onMsg(host.lobbyMsg()); host.catchUp({ send: onMsg }); $('link').hidden = false; }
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
    fail: (t) => { home(); notice(t); }, slow: (t) => { $('busy-n').textContent = t; }, why: (w) => show($('why'), w),
  }, (params.get('room') || '').toUpperCase() === room);
  ses = { net, room };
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
    const kind = m.game || ses.last.set.game; pack(kind); setMood(kind);
    stopDemo(); use(kind); game.demo = false; sound.quiet = false; game.view.hideTags = false; game.touched = false; game.seats = mySeats();
    game.helper = new Set(ses.local ? ses.local.filter((p) => p.assist).map((p) => p.id) : me.assist ? [myId] : []);
    if (game.setWay) game.setWay(me.steer);
    const cup = cupNow(); game.view.leaders = new Set(cup && !cup.done ? leaders(cup) : []); // the crown changes heads between matches
    game.note = !cup || cup.done ? '' : isFinal(cup) ? 'Family Cup final: double points!' : `Family Cup, match ${cup.played + 1} of ${cup.of}.`;
    screen(null); $('b-emote').hidden = !!ses.local || !game.seats.size; awake();
  }
  try { game.handle(m); } catch (e) { stumble(e); }
}
/** Something broke on this screen. Fetch the match afresh from the host and carry on. */
let falls = []; const freshened = () => { try { return +sessionStorage.getItem('mat-fresh') || 0; } catch { return Date.now(); } };
function stumble(e) {
  console.error(e); const now = Date.now(); falls = falls.filter((t) => now - t < 60000);
  if (falls.length && now - falls.at(-1) < 3000) return; // give the last attempt a moment
  falls.push(now);
  // It fails again and again, so what this page has in memory is spoilt. A fresh page is the cure, and a guest is back in the match by itself.
  if (falls.length > 2 && ses && ses.net && !ses.host && !game.demo && now - freshened() > 120000) { try { sessionStorage.setItem('mat-fresh', String(now)); location.reload(); return; } catch { /* then by hand */ } }
  if (falls.length > 4) { falls = []; notice('This screen keeps getting stuck. Reload the page and you will be back in the game.'); return; }
  try {
    if (game.demo) { if (demo) startDemo(); return; }
    if (game.film) { const S = game.film.back; game.film.stop(); if (S && S.over) return results(); }
    if (ses) game.on.sync();
  } catch (e2) { console.error(e2); }
}
function toLobby() { if (!demo) startDemo(); screen('lobby'); guard(); setMood('home'); }

// ---------- lobby ----------
const seg = (label, opts, cur, pick, off) => { const w = el('div', 'opt'); w.append(el('label', '', label)); const s = el('div', 'seg'); for (const [v, t] of opts) { const b = el('button', v === cur ? 'on' : '', t); b.type = 'button'; b.disabled = off; b.onclick = () => { ui.tap(); pick(v); }; s.append(b); } w.append(s); return w; };
/** How to steer, for games in which you can choose. That is about this phone only, so everybody has it, not just the host. */
function steerUI(box, kind, on) {
  const ways = GAMES[kind].steer; box.hidden = !ways || !on; if (box.hidden) return;
  box.replaceChildren(seg('How do you steer? (only on this phone)', ways, ways.some(([k]) => k === me.steer) ? me.steer : ways[0][0], (v) => { hooks.steer(v); steerUI(box, kind, on); }));
}
function settingsUI(box, set, change, off, local, cup) {
  const list = GAMES[set.game].options(set, !!local).filter(Boolean).map(([key, label, choices]) => seg(label, choices, set[key], (v) => change({ [key]: v }), off));
  if (!ses.solo) list.push(seg('Family Cup (points add up over several matches)', [[0, 'Off'], ...CUPS.filter((n) => !cup || cup.done || n > cup.played).map((n) => [n, n + ' matches'])], set.cup, (v) => change({ cup: v }), off));
  box.replaceChildren(...list);
}
/** What shall we play? Only a choice once there is more than one game. */
function gamesUI(set, host) {
  const kinds = Object.keys(GAMES).filter((k) => !(GAMES[k].apart && sharing())); $('games').hidden = kinds.length < 2;
  $('games-row').replaceChildren(...kinds.map((k) => { const b = el('button', k === set.game ? 'on' : ''); b.type = 'button'; b.disabled = !host; b.setAttribute('aria-pressed', k === set.game); b.append(el('span', '', GAMES[k].icon), el('b', '', GAMES[k].name)); b.onclick = () => { ui.tap(); pickGame(k); }; return b; }));
  $('games-tip').textContent = GAMES[set.game].blurb;
}
/** The standings so far, as a list. */
function cupTable(cup) {
  const ol = el('ol', 'cup');
  ol.append(...rank(cup).map((e) => {
    const d = el('li', e.rank === 1 ? 'first' : ''); d.style.setProperty('--c', css(COLORS[e.color % 8].hex));
    d.append(el('i', '', e.rank === 1 ? '👑' : e.rank), el('span', 'dot', HAT_ICONS[e.hat % 8]), el('b', '', e.name));
    if (e.gain) d.append(el('small', '', (e.shot ? e.shot + ' ' : '') + '+' + e.gain));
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
  const sides = GAMES[set.game].teams; if (typeof sides === 'function' ? sides(set) : sides && set.teams) { const b = el('button', 'mini ' + (r.team ? 'elves' : 'santas'), r.team ? 'Elves' : 'Santas'); b.disabled = !host; b.onclick = () => host.setTeam(r.id); d.append(b); }
  if (!r.bot && (host || r.boost)) {
    const b = el('button', 'mini boost' + (r.boost ? ' on' : ''), r.boost ? `💪 +${r.boost}%` : '💪'); b.disabled = !host;
    b.setAttribute('aria-label', `Boost for ${r.name}: ${r.boost ? r.boost + ' percent' : 'none'}`); b.onclick = () => { ui.tap(); host.setBoost(r.id); }; d.append(b);
  }
  if (host && r.id !== myId) { const x = el('button', 'x', '×'); x.setAttribute('aria-label', 'Remove ' + r.name); x.onclick = () => { if (ses.local) ses.local = ses.local.filter((p) => p.id !== r.id); host.remove(r.id); }; d.append(x); }
  return d;
}
function lobby(m) {
  const host = ses.host || null, net = !!ses.net; pack(m.set.game); if (crew && m.roster.length > crew) ui.join(); crew = m.roster.length;
  if ($('busy').hidden === false) screen('lobby');
  $('invite').hidden = !net;
  if (net && $('code').textContent !== m.room) {
    $('code').textContent = m.room;
    const q = qrcode(0, 'M'); q.addData(joinUrl(m.room)); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }
  $('lobby-title').textContent = net ? (host ? 'Get everyone in' : 'You\'re in') : ses.solo ? 'You against the elves' : 'Who\'s playing?';
  $('roster').replaceChildren(...m.roster.map((r) => rosterRow(r, m.set, host)));
  const G = GAMES[m.set.game], few = m.roster.length < G.Referee.least;
  gamesUI(m.set, host);
  $('boost-tip').hidden = !host; $('boost-tip').textContent = `Tap 💪 to give a younger or newer player ${G.boost}.`; $('local-help-t').textContent = G.help[1];
  $('add-local').hidden = !ses.local || !!ses.solo; $('b-bot').hidden = !host || m.roster.length >= MAX_PLAYERS; $('tv-row').hidden = !(host && net);
  if (host) $('tv').checked = !m.roster.some((r) => r.id === myId);
  settingsUI($('settings'), m.set, (c) => { host.change(c); if (net) keepSet(host.set); }, !host, !!ses.local, m.cup); cupCard(m.cup, host);
  steerUI($('l-steer'), m.set.game, m.roster.some((r) => r.id === myId));
  $('b-start').hidden = !host; $('b-start').disabled = few; $('b-start').textContent = few ? G.need : 'Start';
  $('wait-host').hidden = !!host;
}

// ---------- one phone ----------
function passGame() {
  if (!needName()) return;
  const host = refer(lastSet(true).game, { deliver: onMsg, settings: { turns: true, secs: 0, rounds: 5 }, cup: loadCup(), keepCup, local: () => ses.local });
  ses = { host, local: [{ id: myId, name: me.name, assist: me.assist }] };
  host.add({ id: myId, name: me.name, color: me.color, hat: me.hat, local: true });
  $('local-name').value = ''; host.lobby();
}
/** Picks up a match on a shared phone after a reload. */
function backToOne(saved) {
  const host = refer(saved.set.game, { deliver: onMsg, saved, cup: saved.solo ? null : loadCup(true), keepCup: saved.solo ? null : keepCup, local: () => ses.local, solo: saved.solo });
  ses = { solo: saved.solo, host, local: saved.local }; $('local-name').value = '';
  if (host.phase !== 'lobby') { onMsg(host.lobbyMsg()); host.catchUp({ send: onMsg }); } else host.lobby();
}
function addLocal() {
  const i = $('local-name'), n = i.value.trim(); if (!n || ses.host.roster.length >= MAX_PLAYERS) { i.focus(); return; }
  const id = 'seat-' + Math.random().toString(36).slice(2, 8);
  ses.local.push({ id, name: n, assist: $('local-help').checked });
  ses.host.add({ id, name: n, color: Math.floor(Math.random() * 8), hat: Math.floor(Math.random() * 8), local: true });
  ses.host.lobby(); i.value = ''; $('local-help').checked = false; i.focus();
}
function practice() {
  if (!needName()) return;
  const host = refer(lastSet().game, { deliver: onMsg, settings: { secs: 0 }, local: () => ses.local, solo: true });
  ses = { solo: true, host, local: [{ id: myId, name: me.name, assist: me.assist }] };
  host.add({ id: myId, name: me.name, color: me.color, hat: me.hat, local: true });
  for (let k = 0; k < 3; k++) host.addBot(k ? 'normal' : 'easy');
}

// ---------- results ----------
/** Between the end of the match and the results: whatever the game shows, then perhaps the podium. */
function ceremony() {
  const from = game, sum = game.summary(); setMood(null); // the replay and the podium have sounds of their own
  game.finale(() => { const cup = cupNow(); if (!cup || !cup.done || !cup.table.length || !ses) return results(sum); use('tanks'); pack('tanks'); game.demo = false; if (from !== game) game.seats = mySeats(); game.podium(cup, () => results(sum)); }); // tanks are the ones on the podium
}
function results(sum = game.summary()) {
  if (!ses) return; setMood('home');
  const cup = cupNow(), gains = new Map(cup ? cup.table.map((e) => [e.id, e.gain]) : []);
  $('res-title').textContent = sum.title; $('res-note').textContent = sum.note || ''; $('res-note').hidden = !sum.note;
  $('res-list').replaceChildren(...sum.rows.map(({ p, note, score }) => { const d = el('li'); d.style.setProperty('--c', css(COLORS[p.color % 8].hex)); d.append(el('span', 'dot', HAT_ICONS[p.hat % 8]), el('b', '', p.name), el('small', '', note), ...(gains.get(p.id) ? [el('em', '', '+' + gains.get(p.id))] : []), el('strong', '', String(score))); return d; }));
  $('awards').replaceChildren(...sum.awards.map(([t, q, d]) => { const e = el('div', 'award'); e.append(el('small', '', t), el('b', '', q.name), el('span', '', d)); return e; }));
  $('res-cup').hidden = !cup;
  if (cup) $('res-cup').replaceChildren(el('h3', '', cup.done ? `🏆 ${champions(cup)} ${leaders(cup).length > 1 ? 'share' : 'wins'} the Family Cup!` : '🏆 Family Cup'), el('p', '', progress(cup) + (cup.double ? '. The final counted double.' : isFinal(cup) ? '. Next is the final, for double points!' : '')), cupTable(cup));
  $('results').classList.toggle('with-cup', !!cup);
  $('b-again').textContent = !cup ? sum.on || 'Play again' : cup.done ? 'Start a new cup' : isFinal(cup) ? 'Play the final' : 'Next match';
  $('b-watch').hidden = !sum.again; $('b-watch').onclick = () => { screen(null); use('tanks'); sum.again(() => results(sum)); };
  $('b-again').hidden = $('b-lobby').hidden = !ses.host; $('res-wait').hidden = !!ses.host; screen('results');
}

// ---------- how to play ----------
function how(kind) {
  const kinds = Object.keys(GAMES), tips = GAMES[kind].tips;
  $('how-pick').hidden = kinds.length < 2;
  $('how-pick').replaceChildren(...kinds.map((k) => { const b = el('button', k === kind ? 'on' : '', GAMES[k].icon + ' ' + GAMES[k].name); b.type = 'button'; b.onclick = () => { ui.tap(); how(k); }; return b; }));
  $('how-tanks').hidden = $('how-guide').hidden = kind !== 'tanks'; $('how-other').hidden = !tips;
  if (tips) $('how-other').replaceChildren(el('p', '', tips[0]), tipList(tips.slice(1)));
  $('how').hidden = false;
}
const tipList = (tips) => { const ul = el('ul', 'tips'); ul.append(...tips.map(([b, text]) => { const li = el('li'); li.append(el('b', '', b), ' ' + text); return li; })); return ul; };

// ---------- settings and wiring ----------
let lock = null;
async function awake() { try { if (navigator.wakeLock && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen'); } catch { /* not allowed */ } }
document.addEventListener('visibilitychange', () => { if (!game.demo) awake(); });
// Which of these counts as a tap differs per browser: on an iPhone it is the end of the touch.
for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) document.addEventListener(e, unlock, true);
document.addEventListener('contextmenu', (e) => { if (!/INPUT/.test(e.target.tagName)) e.preventDefault(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());

$('b-host').onclick = () => hostGame(); 
for (const [id, one, go] of [['b-resume', false, hostGame], ['b-again-one', true, backToOne]]) $(id).onclick = () => { const s = savedGame(one); if (s) go(s); else home(); };
$('b-pass').onclick = passGame; $('b-solo').onclick = practice;
$('b-join').onclick = () => { $('join-code').value = ''; profile($('join-me')); screen('join'); $('join-code').focus(); };
$('join-go').onclick = () => joinGame($('join-code').value); $('join-code').onkeydown = (e) => { if (e.key === 'Enter') joinGame(e.target.value); };
for (const b of document.querySelectorAll('[data-home]')) b.onclick = () => { history.replaceState(null, '', params.get('peer') ? `?peer=${params.get('peer')}` : location.pathname); home(); };
$('b-start').onclick = () => { ui.lock(); ses.host.start(); }; $('b-bot').onclick = () => ses.host.addBot();
$('tv').onchange = (e) => { const h = ses.host; if (e.target.checked) h.remove(myId); else { h.add({ id: myId, name: me.name || 'Host', color: me.color, hat: me.hat, local: true }); h.lobby(); } };
$('b-share').onclick = async () => { const url = joinUrl(ses.room); try { if (navigator.share) await navigator.share({ title: 'Mojo Ace Tanks', text: `Come and play! Room ${ses.room}`, url }); else { await navigator.clipboard.writeText(url); $('b-share').textContent = 'Link copied'; setTimeout(() => { $('b-share').textContent = 'Share link'; }, 1800); } } catch { /* cancelled */ } };
$('local-add').onclick = addLocal; $('local-name').onkeydown = (e) => { if (e.key === 'Enter') addLocal(); };
$('b-again').onclick = () => ses.host.start(); $('b-lobby').onclick = () => ses.host.toLobby();
$('notice-ok').onclick = () => { $('notice').hidden = true; };
$('b-menu').onclick = () => { $('menu').hidden = false; $('m-sound').checked = sound.on; $('m-talk').checked = game.chatty; $('m-help').checked = me.assist; $('m-help-row').hidden = game.seats.size !== 1; $('m-help-t').textContent = GAMES[document.body.dataset.game].help[0]; steerUI($('m-steer'), document.body.dataset.game, game.seats.size === 1); };
$('m-close').onclick = () => { $('menu').hidden = true; };
$('m-sound').onchange = (e) => { me.sound = e.target.checked; setSound(me.sound); keep(); };
$('m-talk').onchange = (e) => { game.chatty = me.talk = e.target.checked; keep(); if (!me.talk && game.view.hush) game.view.hush(); };
// The carols stay as they were chosen on this phone. The switch is in the menu and in the lobby.
const music = (on) => { me.music = on; keep(); unlock(); if (sound.music !== on) setMusic(on); musicUI(); };
const musicUI = () => { $('m-music').checked = $('l-music').checked = me.music; };
for (const id of ['m-music', 'l-music']) $(id).onchange = (e) => music(e.target.checked);
musicUI();
$('m-help').onchange = (e) => { me.assist = e.target.checked; keep(); game.helper = new Set(me.assist ? [...game.seats] : []); game.dirty = true; };
$('m-full').onclick = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {}); $('menu').hidden = true; };
$('m-full').hidden = !document.documentElement.requestFullscreen;
$('m-leave').onclick = () => { $('menu').hidden = true; home(); };
$('emotes').replaceChildren(...EMOTES.map((e, k) => { const b = el('button', '', e); b.type = 'button'; b.onclick = () => { $('emotes').hidden = true; const id = game.speaker(); if (id) toHost(id, { t: 'emote', k }); }; return b; }));
$('b-emote').onclick = () => { $('emotes').hidden = !$('emotes').hidden; };
$('b-check').search = params.get('peer') ? '?peer=' + params.get('peer') : '';
$('b-how').onclick = () => how('tanks'); $('how-ok').onclick = () => { $('how').hidden = true; };
$('how-guide').onclick = () => { // straight away if someone is aiming, otherwise the next time they do
  const c = game.cur && !game.demo && game.S.players[game.cur.i]; game.guide.reset(c && c.name);
  if (c && game.phase === 'aim' && game.stage === 'aim') game.guide.start(c.name); else notice('The guide will show the next time you aim.');
  $('how').hidden = true;
}; $('m-how').onclick = () => { $('menu').hidden = true; how(document.body.dataset.game); };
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
$('view').addEventListener('webglcontextlost', () => {
  let left = 8; const t = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (!game.view.lost()) clearInterval(t); else if (!left--) { clearInterval(t); notice('The picture did not come back. Reload the page and you will be back in the game.'); }
  }, 1000);
});
let last = performance.now();
function loop(now) { requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000); last = now; try { game.frame(dt); } catch (e) { stumble(e); } }
requestAnimationFrame(loop);
window.__game = { get game() { return game; }, get view() { return game.view; }, get ses() { return ses; }, get demo() { return demo; } }; // handy for tests
