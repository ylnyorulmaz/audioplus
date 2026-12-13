import test from 'node:test';
import assert from 'node:assert/strict';
import { UMX_HQ, validateUmxMetadata, verifyUmxBytes } from '../umx-profile.js';
import { reflect, separateUmxBlock } from '../umx-separator.js';

test('UMX reflection handles short inputs', () => {
  assert.equal(reflect(-2,1),0); assert.equal(reflect(-1,5),1); assert.equal(reflect(5,5),3);
});
test('UMX dynamic magnitude contract', () => {
  const m={isTensor:true,type:'float32',shape:[1,2,2049,'frames']};
  assert.deepEqual(validateUmxMetadata({inputMetadata:[m],outputMetadata:[m],inputNames:['magnitude'],outputNames:['vocals_magnitude']}),{input:'magnitude',output:'vocals_magnitude'});
  assert.throws(()=>validateUmxMetadata({inputMetadata:[{...m,shape:[1,4,3072,256]}],outputMetadata:[m]}));
});
test('UMX rejects wrong model size before session creation', async () => {
  await assert.rejects(verifyUmxBytes(new ArrayBuffer(1)),/size/);
});
test('unity mask reconstructs stereo and zero mask preserves mix', async () => {
  const l=Float32Array.from({length:5001},(_,i)=>Math.sin(i*0.03)*0.5);
  const r=Float32Array.from(l,x=>x*0.4);
  const all=await separateUmxBlock(l,r,async (m,d)=>{assert.deepEqual(d,[1,2,UMX_HQ.bins,5]);return m;});
  const none=await separateUmxBlock(l,r,async m=>new Float32Array(m.length));
  for (let i=0;i<l.length;i++) {
    assert.ok(Math.abs(all.vocals[0][i]-l[i])<1e-5);
    assert.ok(Math.abs(all.vocals[1][i]-r[i])<1e-5);
    assert.equal(none.instrumental[0][i],l[i]);
    assert.equal(none.instrumental[1][i],r[i]);
  }
});
test('nonfinite model output fails closed', async () => {
  const a=new Float32Array(1024);
  await assert.rejects(separateUmxBlock(a,a,async m=>{m[0]=NaN;return m;}),/Non-finite/);
});
