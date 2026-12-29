const assert = require('node:assert/strict');
global.window = global;
for (const file of ['catalog', 'launcher', 'model', 'contact', 'battle', 'motion']) require('../src/' + file);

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

function trackMatch(angle=35, rival=2) {
  return Spin.newBattle(Spin.copy(Spin.presets[0]), Spin.copy(Spin.presets[rival]), Spin.arenas[2], 1, angle);
}
function advanceTo(m, time) {
  while (!m.result && m.time < time) Spin.step(m, Spin.physicsStep);
}
for (const angle of [-35,35]) {
  const m=trackMatch(angle);
  advanceTo(m,1);
  const top=m.player, priorSpin=top.spin;
  assert.ok(top.ride && Math.sign(top.ride.dir)===-Math.sign(angle));
  const entry=m.events.find(e=>e.type==='engage' && e.actor==='player');
  advanceTo(m,1.6);
  const exit=m.events.find(e=>e.type==='sling' && e.actor==='player');
  assert.ok(exit.speed>entry.speed*3 && exit.speed<=Spin.rules.track.maxSpeed);
  assert.ok(top.spin<priorSpin-5 && !top.ride && top.trackDelay>0);
  assert.ok(exit.x*exit.vx+exit.y*exit.vy<0, 'exit travels inward');
  assert.ok(Math.abs(exit.x*exit.vy-exit.y*exit.vx)/exit.speed<.12, 'exit line crosses the central zone');
  assert.equal(m.hits,0, 'no automatic hit');
}
{
  const m=trackMatch(40,0);
  advanceTo(m,1.85);
  assert.deepEqual(m.events.filter(e=>e.type==='sling').map(e=>e.actor).sort(), ['cpu','player']);
  assert.ok(m.events.some(e=>e.type==='impact' && e.intensity>4));
}
{
  const m=trackMatch(35,0);
  advanceTo(m,4.3);
  assert.ok(m.player.ride);
  advanceTo(m,4.55);
  assert.ok(m.hits && !m.player.ride && m.player.trackDelay>0, 'contact breaks the ride');
  assert.equal(m.events.filter(e=>e.type==='sling' && e.actor==='player').length,1);
}
for (const action of ['boost','guard','dodge']) {
  const m=trackMatch();
  advanceTo(m,1);
  assert.ok(Spin.action(m,action));
  assert.equal(Boolean(m.player.ride),action==='guard');
}
for (const state of [{spin:30},{vx:1,vy:0},{x:0,y:.79,vx:1,vy:0},{z:.3,grounded:false}]) {
  const m=trackMatch();
  Object.assign(m.player,{x:.79,y:0,vx:0,vy:1},state);
  Spin.step(m,Spin.physicsStep);
  assert.ok(!m.player.ride, 'low spin, radial approach, open gate and airborne tops must stay free');
}
console.log('Turbina engagement, release, interruption and counterplay passed.');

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

// Passive opponents isolate the launch and tip response from AI abilities.
function openingPath(angle) {
  const m=Spin.newBattle(Spin.presets[0],Spin.presets[2],Spin.arenas[0],1,angle);
  m.online=true;
  let outer=0,center=0;
  for(let i=0;i<720&&!m.result;i++){
    Spin.step(m,Spin.physicsStep);
    if(i>=240&&i<360){
      outer+=Math.hypot(m.player.x,m.player.y)/120;
      center+=Math.hypot(m.cpu.x,m.cpu.y)/120;
    }
  }
  return {outer,center,first:m.events.find(e=>e.type==='impact')?.time};
}
const banked=openingPath(26);
assert.ok(banked.outer>.55&&banked.center<.16,'broad tip circles the narrow tip');
assert.ok(banked.first>6&&banked.first<12,'wide orbit closes without a command');
assert.ok(openingPath(0).first<1,'a straight launch can still meet head on');
const remote=Spin.newBattle(Spin.presets[0],Spin.presets[0],Spin.arenas[0],1,26,{angle:26,power:1});
assert.ok(Math.abs(remote.player.entry-remote.cpu.entry)<1e-9);
assert.equal(remote.player.orbit,remote.cpu.orbit);

// Isolate precession from collisions by keeping the second top high above the bowl.
const wobbling=Spin.newBattle(Spin.presets[0],Spin.presets[2],Spin.arenas[0],1,0);
wobbling.online=true;
wobbling.player.spin=10;
wobbling.cpu.z=10;
wobbling.player.vx=wobbling.player.vy=0;
wobbling.cpu.vx=wobbling.cpu.vy=0;
let tilt=0, positive=false,negative=false;
for(let i=0;i<80;i++){
  Spin.step(wobbling,Spin.physicsStep);
  const {leanX,leanY}=wobbling.player;
  tilt=Math.max(tilt,Math.hypot(leanX,leanY));
  positive ||= leanX>.1;
  negative ||= leanX<-.1;
}
assert.equal(wobbling.hits,0);
assert.ok(tilt>.3&&positive&&negative,'the weak top leans to both sides before stopping');

// A nearly spent top should still move visibly in the replay, then stop cleanly.
const spent=Spin.newBattle(Spin.copy(Spin.presets[0]),Spin.copy(Spin.presets[1]),Spin.arenas[0],1,8);
spent.player.spin=.32;
for(let i=0;i<120&&!spent.result;i++)Spin.step(spent,Spin.physicsStep);
assert.equal(spent.result?.reason,'Fim de giro');
for(const match of [spent,broken]){
  const before=JSON.stringify(match.history);
  const clip=match.cinematic=Spin.startReplay(match);
  assert.ok(clip.duration<2.1);
  const loser=match.finalEvent.loser;
  let previous=-Infinity;
  for(let i=0;i<=120;i++){
    clip.elapsed=clip.duration*i/120;
    const view=Spin.replayView(match);
    const motion=Spin.visualSpin(view,view[loser],true);
    assert.ok(Number.isFinite(motion.yaw)&&motion.yaw>=previous);
    if(i&&clip.elapsed<clip.lead)assert.ok((motion.yaw-previous)*120/clip.duration>50);
    previous=motion.yaw;
  }
  const end=Spin.replayView(match);
  assert.equal(Spin.visualSpin(end,end[loser],true).strength,0);
  assert.equal(JSON.stringify(match.history),before);
  delete match.cinematic;
}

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

for(const angle of [-35,35]){
  const m=trackMatch(angle),t=m.player;
  advanceTo(m,.9);
  assert.equal(t.railMode,1);
  assert.ok(Spin.action(m,'guard'));
  assert.equal(m.moves.player.spin,Spin.costs.guard+Spin.rules.track.repeatCost);
  advanceTo(m,1.7);
  assert.equal(t.railMode,4);
  advanceTo(m,1.95);
  assert.equal(t.railMode,2);
  const speed=t.ride.speed;
  assert.ok(Spin.action(m,'boost'));
  assert.ok(!t.ride&&Math.hypot(t.vx,t.vy)>speed);
  assert.ok(t.vx*(m.cpu.x-t.x)+t.vy*(m.cpu.y-t.y)>0);
  assert.equal(m.events.at(-2).type,'intercept');
}
for(const early of [false,true]){
  const m=trackMatch(),t=m.player;
  Spin.action(m,'guard');
  if(early)advanceTo(m,.22);
  Object.assign(t,{x:-.1,y:0,vx:1,vy:0,cooldown:1});
  Object.assign(m.cpu,{x:.1,y:0,vx:-1,vy:0});
  advanceTo(m,m.time+.08);
  assert.ok(t.blocks);
  assert.equal(t.counter>0,!early);
  assert.equal(Spin.action(m,'boost'),!early);
  assert.equal(t.counter,0);
  assert.equal(m.moves.player.spin,early?Spin.costs.guard:0);
}
for(const f of Spin.beasts){
  const m=trackMatch(),t=m.player;
  t.build.beast=f.key;
  m.time=4;
  Spin.step(m,Spin.physicsStep);
  assert.equal(t.awake,0);
  if(f.goal==='combo')t.combo=[1,2,3];
  if(f.goal==='speed')t.vx=3.6;
  if(f.goal==='block')t.blocks=2;
  if(f.goal==='comeback')t.lock=30;
  Spin.step(m,Spin.physicsStep);
  assert.equal(t.awake,1,f.name);
  assert.ok(Spin.action(m,'beast'));
  assert.equal(m.events.at(-1).awake,1);
  assert.ok(!Spin.action(m,'beast'));
  if(f.id===1)assert.equal(t.guard,3*Spin.rules.beast.multiplier);
  if(f.id===9)assert.equal(m.cpu.lock,100-18*Spin.rules.beast.multiplier);
}
console.log('Perfect guard, second pass, interception and 12 awakenings passed.');
