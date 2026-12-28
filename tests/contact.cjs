const assert = require('node:assert/strict');
global.window = global;
for (const file of ['catalog', 'launcher', 'model', 'contact', 'battle']) require('../src/' + file);

function run(ring, arena = 0, rival = 1) {
  const build = Spin.copy(Spin.presets[0]);
  build.parts[1] = ring;
  const pull = Spin.pull(build, 1.155, 0);
  const match = Spin.newBattle(build, Spin.presets[rival], Spin.arenas[arena], pull.power, pull.angle);
  for (let i = 0; i < 7200 && !match.result; i++) Spin.step(match, Spin.physicsStep);
  assert.ok(match.result, 'duel must finish');
  for (const top of [match.player, match.cpu]) {
    for (const key of ['x','y','z','spin','lock','leanX','leanY']) assert.ok(Number.isFinite(top[key]), key);
  }
  return match;
}

const claw = run(0), smooth = run(5);
assert.deepEqual(claw.player.stats, smooth.player.stats);
assert.deepEqual(claw.events, run(0).events);
const first = match => match.events.find(e => e.type === 'impact');
assert.ok(first(claw).impulse > 0 && first(smooth).impulse > 0);
assert.notEqual(first(claw).time, first(smooth).time);
assert.notDeepEqual(first(claw).normal, first(smooth).normal);
assert.ok(Math.abs(Math.hypot(...first(claw).normal) - 1) < 1e-9);
for (const ring of [0,1,2,3,4,5]) for (const arena of [0,1]) for (const rival of [0,1,2]) run(ring,arena,rival);

const match = Spin.newBattle(Spin.presets[0], Spin.presets[1], Spin.arenas[0], 1, 0);
// Contact detection must not alter the local bounds used by floor support.
match.player.x = -.07;
match.cpu.x = .07;
match.player.leanX = .5;
const supportBefore = Spin.floorSupport(match.player, match.arena);
Spin.findContact(match.player, match.cpu);
assert.deepEqual(Spin.floorSupport(match.player, match.arena), supportBefore);
match.player.x = match.cpu.x;
match.player.z = match.cpu.z + .4;
assert.equal(Spin.findContact(match.player, match.cpu), null);
assert.ok(Spin.action(match,'guard'));
assert.equal(Spin.action(match,'guard'), false);
match.player.spin = match.cpu.spin = 0;
Spin.step(match, Spin.physicsStep);
assert.equal(match.result.winner,'draw');
console.log('36 matchups, repeatability, isolated ring geometry, vertical clearance, guard cooldown and simultaneous finish passed.');

// Isolate a single rim contact from orbit, drag and AI. Compare the same
// collision with the extra kick disabled, as during sustained contact.
function glance({side=-.95,guard=false,enabled=true,angle=0,spin=220}={}){
  const {player:a,cpu:b}=Spin.newBattle(Spin.presets[0],Spin.presets[1],Spin.arenas[0],1,0);
  const nx=Math.cos(angle),ny=Math.sin(angle);
  for(const [t,sign] of [[a,1],[b,-1]]){
    Object.assign(t,{x:-sign*.09*nx,y:-sign*.09*ny,z:0,spin,
      vx:sign*(.72*nx-side*.5*ny),vy:sign*(.72*ny+side*.5*nx)});
  }
  a.guard=guard?.5:0;
  const result=Spin.resolveContact(a,b,{nx,ny,nz:0,x:0,y:0,z:(a.body.com+b.body.com)/2,
    playerSlot:1,cpuSlot:1,depth:0},enabled);
  return {a,b,kick:result.kick};
}
const base=glance({enabled:false}), redirected=glance(), guarded=glance({guard:true});
assert.equal(base.kick,0);
assert.equal(glance({side:0}).kick,0,'a square hit keeps the ordinary rebound');
assert.equal(glance({spin:0}).kick,0,'stationary rims cannot power a kick');
assert.ok(redirected.kick>0&&guarded.kick>0&&guarded.kick<redirected.kick);
const da=redirected.a.vy-base.a.vy,db=redirected.b.vy-base.b.vy;
assert.ok(da<0&&db>0,'rims throw the two tops in opposite directions');
assert.ok(Math.abs(da*base.a.body.mass+db*base.b.body.mass)<1e-9,'horizontal momentum is conserved');
assert.equal(redirected.a.vx,base.a.vx);
assert.equal(redirected.b.vz,base.b.vz);
const turned=glance({angle:Math.PI/2});
assert.ok(Math.abs(turned.a.vx+redirected.a.vy)<1e-9,'the force rotates with the contact');
for(const id of ['a','b']){
  assert.ok(redirected[id].spin>=base[id].spin*Math.sqrt(1-Spin.rules.deflection.maxShare)-1e-9);
}
console.log('Glancing impulse, guard, momentum, rotation and spin budget passed.');
