// node bal.mjs <difficulty> <player level> <n list> <matches> [seed]
import { square } from '/tmp/claude-0/s/274105466986/scratchpad/wt-fort/tests/snow.kit.mjs';
const [D = 'normal', L = 'normal', ns = '1,2,4,8', N = '20', seed = '1'] = process.argv.slice(2);
for (const n of ns.split(',').map(Number)) {
  let won = 0, secs = 0, wsecs = 0, pushed = 0, stage = [0, 0, 0, 0], got = 0, legs = 0, opens = 0, noses = 0, elves = 0, bricks = 0, dealt = 0, dodged = 0, digs = 0, mouth = 0, times = [0, 0, 0], tn = [0, 0, 0], tricks = 0, fastest = 999;
  for (let s = 0; s < +N; s++) {
    const T = square([], Array(n).fill(L), { seed: +seed * 1000 + s * 17 + n, demo: true, set: { sides: 'fort', ...(D === 'normal' ? {} : { fortHard: D }) } });
    try { T.host.start(); T.host.deliver = () => {}; let st = 1, was = 0; T.on(900000, () => { const F = T.host.S.fort; if (F.stage !== st) { times[st - 1] += F.used - was; tn[st - 1]++; was = F.used; st = F.stage; } }, () => T.host.S.over); const S = T.host.S, F = S.fort; if (!S.over) console.log('NOT OVER', T.host.phase, F); if (F.won) { won++; wsecs += F.used / 60; fastest = Math.min(fastest, F.used / 60); times[2] += F.used - was; tn[2]++; } secs += F.used / 60; pushed += F.pushed; stage[F.won ? 0 : F.stage]++; legs += S.r; tricks += T.host.siege.tricks;
      for (const q of Object.values(S.stats)) { got += q.got / n; const d = q.deeds || {}; opens += (d.opens || 0) / n; noses += (d.noses || 0) / n; elves += (d.elves || 0) / n; bricks += (d.bricks || 0) / n; dealt += (d.dealt || 0) / n; dodged += (d.dodged || 0) / n; digs += (d.digs || 0) / n; mouth += (d.mouth || 0) / n; } } finally { T.end(); }
  }
  const a = (x) => (x / N).toFixed(1); console.log(`${D} fort, ${n} ${L}: won ${Math.round((won / N) * 100)}%  won in ${(wsecs / Math.max(1, won)).toFixed(0)}s (least ${fastest.toFixed(0)}) stages ${times.map((t, i) => (t / 60 / Math.max(1, tn[i])).toFixed(0)).join('/')}s lost in 1/2/3: ${stage.slice(1)}  pushed ${a(pushed)} | each: buried ${a(got)} elves ${a(elves)} bricks ${a(bricks)} opens ${a(opens)} noses ${a(noses)} dodged ${a(dodged)}/${a(tricks)} digs ${a(digs)} mouth ${a(mouth)} dealt ${a(dealt)}`);
}
