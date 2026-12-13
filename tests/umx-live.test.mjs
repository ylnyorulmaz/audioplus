import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {centerHop,resample,nextPlayback} from '../umx-live-buffer.js';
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
