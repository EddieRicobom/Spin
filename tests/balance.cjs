const assert = require('node:assert/strict');
global.window = global;
for (const file of ['catalog', 'launcher', 'model', 'contact', 'battle']) require('../src/' + file);

function act(match) {
  const player = match.player, cpu = match.cpu;
  const distance = Math.hypot(player.x - cpu.x, player.y - cpu.y);
  const edge = Math.hypot(player.x, player.y);
  const outward = edge ? (player.x * player.vx + player.y * player.vy) / edge : 0;
  const spinShare = player.spin / player.launchSpin;
  if (!match.beastUsed && match.time > 6 && (spinShare < .40 || player.lock < 45)) return 'beast';
  if (cpu.windup > 0 && distance < .7 && player.guardCooldown <= 0) return 'guard';
  if (edge > .78 && outward > 0 && player.dodgeCooldown <= 0) return 'dodge';
  if (distance > .20 && distance < .40 && spinShare > .25 && player.cooldown <= 0) return 'boost';
  return '';
}

// Sample the visible state every 100 ms. Use the same launches as the passive strategy.
function timedAction(match) {
  const a=match.player,b=match.cpu;
  if(a.counter>0||a.railMode===2)return 'boost';
  if(a.awake&&match.time>Spin.rules.beast.ready&&!match.beastUsed)return 'beast';
  const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y);
  const closing=((a.vx-b.vx)*x+(a.vy-b.vy)*y)/(d||1);
  if(!a.ride&&closing>.6&&d<.21+closing*.12)return 'guard';
  return '';
}

const angles = [-48, 8, 52];
const rows = [];
for (const strategy of ['aggressive','observe','timed']) for (let preset = 0; preset < 3; preset++) for (let rival = 0; rival < 3; rival++) {
  for (let arena = 0; arena < Spin.arenas.length; arena++) for (const angle of angles) {
    const pull = Spin.pull(Spin.presets[preset], 1.155, angle);
    const match = Spin.newBattle(Spin.copy(Spin.presets[preset]), Spin.copy(Spin.presets[rival]),
      Spin.arenas[arena], pull.power, pull.angle);
    for (let step = 0; step < Math.ceil((Spin.rules.timeLimit + 1) / Spin.physicsStep) && !match.result; step++) {
      const action = strategy === 'aggressive' ? act(match) :
        strategy === 'timed' && step % 6 === 0 ? timedAction(match) : '';
      if (action) Spin.action(match, action);
      Spin.step(match, Spin.physicsStep);
    }
    rows.push({strategy, preset, rival, arena, angle, winner: match.result?.winner, reason: match.result?.reason, time: match.time});
  }
}

const counts = {}, wins = {};
for (const row of rows) {
  counts[row.reason] = (counts[row.reason] || 0) + 1;
  wins[row.winner] = (wins[row.winner] || 0) + 1;
}
const times = rows.map(row => row.time).sort((a, b) => a - b);
const summary = {duels: rows.length, wins, counts, median: +times[Math.floor(times.length / 2)].toFixed(2)};
console.log(JSON.stringify(summary));
const groups = new Map();
for (const row of rows) {
  const key = [row.strategy,row.preset,row.rival,row.arena].join('/');
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(row);
}
for (const [key, results] of groups) {
  const times=results.map(r=>r.time).sort((a,b)=>a-b), outcomes={};
  for(const r of results) {const outcome=r.winner+': '+r.reason;outcomes[outcome]=(outcomes[outcome]||0)+1;}
  console.log(JSON.stringify({strategyPresetRivalArena:key, duels:results.length, median:+times[Math.floor(times.length/2)].toFixed(2), outcomes}));
}

assert.ok(rows.every(row => row.winner), 'every duel must produce a winner or draw');
assert.ok(rows.every(row => row.time <= Spin.rules.timeLimit + Spin.physicsStep), 'time limit must hold');
assert.ok((counts.Desmonte || 0) >= 3, 'desmonte must remain a real outcome');
assert.ok(wins.player > 0 && wins.cpu > 0, 'neither side may sweep the matrix');
console.log('balance matrix sanity checks passed.');
