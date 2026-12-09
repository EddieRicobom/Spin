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
