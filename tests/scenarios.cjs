const assert = require('node:assert/strict');
global.window = global;
for (const file of ['catalog', 'launcher', 'model', 'contact', 'battle']) require('../src/' + file);

function play({preset = 0, rival = 1, arena = 0, angle = 8, elapsed = 1.155, actions = null} = {}) {
  const pull = Spin.pull(Spin.presets[preset], elapsed, angle);
  const match = Spin.newBattle(Spin.copy(Spin.presets[preset]), Spin.copy(Spin.presets[rival]),
    Spin.arenas[arena], pull.power, pull.angle);
  const limit = Math.ceil((Spin.rules.timeLimit + 1) / Spin.physicsStep);
  for (let i = 0; i < limit && !match.result; i++) {
    if (actions) actions(match);
    Spin.step(match, Spin.physicsStep);
  }
  return match;
}
const resultOf = m => ({winner: m.result?.winner, reason: m.result?.reason, hits: m.hits, time: m.time});

const first = play();
assert.ok(first.result, 'duel must finish');
assert.ok(first.time <= Spin.rules.timeLimit + Spin.physicsStep, 'time limit must stop every duel');
assert.ok(first.events.some(event => event.type === 'telegraph'), 'rival must telegraph at least one boost');
assert.deepEqual(resultOf(first), resultOf(play()), 'same inputs must reproduce the same result');
for (const top of [first.player, first.cpu]) {
  for (const key of ['x', 'y', 'z', 'spin', 'lock', 'leanX', 'leanY']) assert.ok(Number.isFinite(top[key]), key);
}

const earlyPull = Spin.pull(Spin.presets[0], .5, 0);
assert.equal(earlyPull.perfect, false);
const early = play({elapsed: .5});
assert.ok(early.result, 'early release must still resolve');

const exit = Spin.newBattle(Spin.presets[0], Spin.presets[1], Spin.arenas[0], 1, 0);
exit.player.x = .99; exit.player.y = 0; exit.player.vx = 2; exit.player.vy = 0;
exit.cpu.x = .5; exit.cpu.y = 0;
for (let i = 0; i < 60 && !exit.result; i++) Spin.step(exit, Spin.physicsStep);
assert.equal(exit.result?.reason, 'Saída da arena');

const broken = Spin.newBattle(Spin.presets[0], Spin.presets[1], Spin.arenas[0], 1, 0);
broken.player.x = -.08; broken.player.y = 0; broken.player.vx = 2; broken.player.vy = 0;
broken.cpu.x = .08; broken.cpu.y = 0; broken.cpu.vx = -.4; broken.cpu.vy = 0; broken.cpu.lock = .01;
for (let i = 0; i < 120 && !broken.result; i++) Spin.step(broken, Spin.physicsStep);
assert.equal(broken.result?.reason, 'Desmonte');

const simultaneous = Spin.newBattle(Spin.presets[0], Spin.presets[1], Spin.arenas[0], 1, 0);
simultaneous.player.spin = simultaneous.cpu.spin = 0;
Spin.step(simultaneous, Spin.physicsStep);
assert.equal(simultaneous.result?.reason, 'Queda simultânea');
assert.equal(simultaneous.result?.winner, 'draw');

const timeout = Spin.newBattle(Spin.presets[0], Spin.presets[1], Spin.arenas[0], 1, 0);
timeout.time = Spin.rules.timeLimit - Spin.physicsStep;
Spin.step(timeout, Spin.physicsStep);
assert.equal(timeout.result?.reason, 'Tempo esgotado');
assert.ok(['player', 'cpu', 'draw'].includes(timeout.result.winner));

const beast = Spin.newBattle(Spin.presets[0], Spin.presets[1], Spin.arenas[0], 1, 0);
beast.time = Spin.rules.beast.ready + .1;
assert.equal(Spin.action(beast, 'beast'), true);
assert.equal(Spin.action(beast, 'beast'), false);
assert.equal(beast.moves.player.beast, 1);

const cost = Spin.newBattle(Spin.presets[0], Spin.presets[1], Spin.arenas[0], 1, 0);
cost.player.spin = 100;
const beforeBoost = cost.player.spin;
assert.equal(Spin.action(cost, 'boost'), true);
assert.equal(Math.round(beforeBoost - cost.player.spin), Spin.costs.boost);
assert.equal(cost.moves.player.boost, 1);
cost.player.spin = 100;
cost.player.guardCooldown = 0;
const beforeGuard = cost.player.spin;
assert.equal(Spin.action(cost, 'guard'), true);
assert.equal(Math.round(beforeGuard - cost.player.spin), Spin.costs.guard);
assert.equal(cost.moves.player.guard, 1);
assert.equal(Spin.action(cost, 'guard'), false, 'guard cooldown must block a second guard');

// Identical impact setup: only guard duration differs after paying the same cost.
function guardImpact(active) {
  const m=Spin.newBattle(Spin.copy(Spin.presets[0]),Spin.copy(Spin.presets[1]),Spin.arenas[0],1,0);
  m.online=true; m.player.x=-.12; m.cpu.x=.12; m.player.vx=0; m.cpu.vx=-2;
  assert.equal(Spin.action(m,'guard'),true);
  if(!active)m.player.guard=0;
  for(let i=0;i<30&&!m.hits;i++)Spin.step(m,Spin.physicsStep);
  return m.events.find(e=>e.type==='impact');
}
const guardedImpact=guardImpact(true), openImpact=guardImpact(false);
assert.ok(guardedImpact && openImpact, 'controlled collision must occur');
assert.equal(guardedImpact.guarded.player,true);
assert.equal(openImpact.guarded.player,false);
assert.ok(guardedImpact.damage.player < openImpact.damage.player, 'guard reduces lock damage');

function profileDecision(profile, cooldown=0) {
  const rival=Spin.copy(Spin.presets[1]);rival.profile=profile;
  const m=Spin.newBattle(Spin.copy(Spin.presets[0]),rival,Spin.arenas[0],1,0);
  m.cpu.x=0;m.cpu.y=0;m.cpu.vx=0;m.cpu.vy=0;m.player.x=.4;m.player.y=0;m.player.vx=0;m.player.vy=0;
  m.cpu.spin=m.cpu.launchSpin*.34;m.cpu.cooldown=cooldown;m.aiTimer=0;
  Spin.step(m,Spin.physicsStep);
  return m.events.map(e=>e.type);
}
assert.ok(profileDecision('agressivo').includes('telegraph'));
assert.ok(!profileDecision('defensivo').includes('telegraph'), 'defensive profile saves spin at same state');
assert.ok(!profileDecision('agressivo',1).includes('telegraph'), 'cooldown blocks telegraph');

// A solid wall creates one localized cue. A gate or a light graze creates none.
function strikeRail(angle,speed){
  const m=Spin.newBattle(Spin.presets[0],Spin.presets[1],Spin.arenas[0],1,0);
  const x=Math.cos(angle),y=Math.sin(angle),r=1-m.player.radius-.001;
  Object.assign(m.player,{x:r*x,y:r*y,vx:speed*x,vy:speed*y});
  for(let i=0;i<3;i++)Spin.step(m,Spin.physicsStep);
  return m.events.filter(e=>e.type==='rail'&&e.actor==='player');
}
const venue=Spin.arenas[0], wall=venue.rotation+Math.PI/venue.gates;
const sparks=strikeRail(wall,1.4);
assert.equal(sparks.length,1);
assert.ok(Math.abs(Math.hypot(sparks[0].x,sparks[0].y)-1)<1e-6);
assert.equal(strikeRail(wall,.18).length,0);
assert.equal(strikeRail(venue.rotation,1.4).length,0);

const wire = Spin.exportBuild(Spin.presets[0]);
const imported = Spin.importBuild(wire);
assert.ok(imported, 'exported build must import');
assert.deepEqual(imported.parts, Spin.presets[0].parts);
assert.equal(imported.launcher, Spin.presets[0].launcher);
assert.equal(imported.cord, Spin.presets[0].cord);
assert.equal(imported.beast, Spin.beastOf(Spin.presets[0]).key);
assert.equal(Spin.importBuild({...wire, parts: ['missing', ...wire.parts.slice(1)]}), null);

const legacy = Spin.buildFromLegacy({parts: [0, 5, 0, 1, 0, 0], beast: 2,
  launcher: 1, cord: 2, color: Spin.colors[0]}, Spin.presets[0]);
assert.equal(legacy.parts[1], 5);
assert.equal(legacy.beast, Spin.beasts[2].key);
assert.equal(legacy.launcher, 1);
assert.equal(legacy.cord, 2);
const partial = Spin.buildFromLegacy({parts: ['missing', 'ring-liso', 0, 1, 0, 0],
  beast: 'missing', launcher: 'missing', cord: 2, color: '#000000'}, Spin.presets[0]);
assert.equal(partial.parts[0], Spin.presets[0].parts[0], 'unknown part keeps the slot fallback');
assert.equal(partial.parts[1], 5, 'known IDs still resolve beside an unknown slot');
assert.equal(partial.beast, Spin.beastOf(Spin.presets[0]).key, 'unknown beast falls back');
assert.equal(partial.launcher, Spin.presets[0].launcher, 'unknown launcher falls back');
assert.equal(partial.cord, 2, 'known cord still resolves');

console.log('scenario repeatability, early pull, exit, desmonte, draw, time limit, beast, costs, and stable-ID round-trip passed.');
