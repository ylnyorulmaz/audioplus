import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {centerHop,resample,nextPlayback,smoothInstrumental,normalizeStrength} from '../umx-live-buffer.js';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('centered live windows advance by exactly a half window',()=>{
  assert.deepEqual([...centerHop(Float32Array.from([0,1,2,3,4,5,6,7]),4)],[2,3,4,5]);
  assert.throws(()=>centerHop(new Float32Array(3),2));
});
test('resampling preserves constant and stereo duration',()=>{
  assert.deepEqual([...resample(Float32Array.from([.5,.5,.5]),5)],Array(5).fill(.5));
  assert.equal(resample(new Float32Array(48000),44100).length,44100);
});
test('bounded playback rejects an underrun',()=>{
  assert.equal(nextPlayback(2,null),2.15);
  assert.equal(nextPlayback(2,2.5),2.5);
  assert.throws(()=>nextPlayback(2,1.99),/underrun/);
});
test('active side panel exposes UMX toggle and local model picker',async()=>{
  const html=(await read('sidepanel.html')).replace(/<!--[^]*?-->/g,'');
  assert.match(html,/id="umxKaraokeButton"/);assert.match(html,/id="umxModelFile"/);
  assert.doesNotMatch(html,/Work in progress — Coming soon/);
});
test('live inference routes captured tab audio through existing EQ and stops on overload',async()=>{
  const host=await read('offscreen.js'), live=await read('umx-live.js'),worklet=await read('umx-capture-worklet.js'),bg=await read('background.js');
  assert.match(host,/case 'START_UMX'/);assert.match(host,/dryGain.connect\(analyser\)/);
  assert.match(live,/processor.source.connect\(s.capture\)/);assert.match(live,/s.wet.connect\(processor.analyser\)/);
  assert.match(live,/s.worker\?\.terminate/);assert.match(live,/ramp\(processor.dryGain.gain,1/);
  assert.match(worklet,/if\(this.pending\)/);assert.match(bg,/music.youtube.com/);
});

test('worklet emits overlapping stereo windows and fails closed on unacknowledged work',async()=>{
  const vm=await import('node:vm');
  let Capture;const messages=[];
  class AudioWorkletProcessor{constructor(){this.port={postMessage:m=>messages.push(m)};}}
  vm.runInNewContext(await read('umx-capture-worklet.js'),{AudioWorkletProcessor,registerProcessor:(_name,C)=>{Capture=C;},Float32Array});
  const c=new Capture({processorOptions:{hop:4}});
  const feed=(l,r)=>c.process([[Float32Array.from(l),Float32Array.from(r)]],[[new Float32Array(l.length)]]);
  assert.equal(feed([1,2,3,4],[11,12,13,14]),true);
  assert.equal(messages.length,0);
  assert.equal(feed([5,6,7,8],[15,16,17,18]),true);
  assert.deepEqual([...messages[0].left],[1,2,3,4,5,6,7,8]);
  assert.deepEqual([...messages[0].right],[11,12,13,14,15,16,17,18]);
  c.port.onmessage({data:'ack'});
  assert.equal(feed([9,10,11,12],[19,20,21,22]),true);
  assert.deepEqual([...messages[1].left],[5,6,7,8,9,10,11,12]);
  assert.equal(feed([13,14,15,16],[23,24,25,26]),false);
  assert.equal(messages[2].type,'overflow');
});

test('crossfade uses the same sample positions and preserves exact hop length',()=>{
  const a=Float32Array.from([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]);
  const v=new Float32Array(16);
  const first=smoothInstrumental(a,v,8,null,100,3);
  assert.deepEqual([...first.output],[4,5,6,7,8,9,10,11]);
  assert.deepEqual([...first.tail],[12,13,14]);
  const b=Float32Array.from({length:16},(_,i)=>i+8);
  const second=smoothInstrumental(b,v,8,first.tail,100,3);
  assert.deepEqual([...second.output],[12,13,14,15,16,17,18,19]);
  const changed=smoothInstrumental(new Float32Array(16),v,8,first.tail,100,3);
  assert.equal(changed.output[0],12);
  assert.ok(Math.abs(changed.output[1]-6.5)<1e-6);
  assert.equal(changed.output[2],0);
});
test('strength control preserves part of the estimated vocal signal',()=>{
  const instrumental=Float32Array.from({length:16},()=>0.25);
  const vocals=Float32Array.from({length:16},()=>0.5);
  const result=smoothInstrumental(instrumental,vocals,8,null,80,3);
  assert.ok(result.output.every(x=>Math.abs(x-0.35)<1e-6));
  assert.equal(normalizeStrength(200),100);assert.equal(normalizeStrength(-1),70);
});
test('video sync DSP mode is separate from buffered UMX',async()=>{
  const html=(await read('sidepanel.html')).replace(/<!--[^]*?-->/g,'');
  const host=await read('offscreen.js');
  assert.match(html,/id="instantKaraokeButton"/);
  assert.match(html,/id="umxStrength"/);
  assert.match(host,/case 'START_INSTANT_KARAOKE'/);
  assert.match(host,/processor.instantKaraoke=true/);
  assert.match(host,/processor.umx\?\{\.\.\.settings,vocalReduction:0\}/);
});
