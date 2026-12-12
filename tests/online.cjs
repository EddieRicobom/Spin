const assert=require('node:assert/strict');
global.Spin={}; global.crypto={randomUUID:()=> 'test-id'};
const timers=[]; global.setTimeout=(fn)=>{timers.push(fn);return timers.length}; global.clearTimeout=()=>{};
global.setInterval=()=>1; global.clearInterval=()=>{};
class Peer {createDataChannel(){return {close(){}}} close(){this.closed=true}}
global.RTCPeerConnection=Peer;
const sockets=[]; global.WebSocket=class {constructor(){sockets.push(this)} close(){this.closed=true;this.onclose?.()}};
require('../src/online');
(async()=>{
 let messages=[];let session=new Spin.OnlineSession(s=>messages.push(s),()=>{});
 await session.open('ABC234',false); timers[0]();
 assert.match(messages.at(-1),/Sala não encontrada/);assert.ok(session.closed);assert.ok(sockets.every(s=>s.closed));
 messages=[];session=new Spin.OnlineSession(s=>messages.push(s),()=>{});await session.open('ABC234',true);
 const links=sockets.slice(-2);links[0].onerror();assert.equal(session.closed,false);links[1].onerror();
 assert.match(messages.at(-1),/indisponíveis/);assert.ok(session.closed);assert.ok(links.every(s=>s.closed));
 console.log('online timeout and broker failure cleanup passed');
})().catch(e=>{console.error(e);process.exitCode=1});
