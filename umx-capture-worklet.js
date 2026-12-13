// Bounded producer: never post more than one unacknowledged context window.
class UmxCapture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.hop=options.processorOptions.hop;
    this.left=new Float32Array(this.hop);
    this.right=new Float32Array(this.hop);
    this.previous=null; this.pos=0; this.pending=false; this.stopped=false;
    this.port.onmessage=({data})=>{if(data==='ack') this.pending=false; if(data==='stop') this.stopped=true;};
  }
  process(inputs,outputs) {
    if(this.stopped) return false;
    const l=inputs[0]?.[0],r=inputs[0]?.[1]??l;
    const count=outputs[0]?.[0]?.length??l?.length??128;
    for(let i=0;i<count;i++) {
      this.left[this.pos]=l?.[i]??0; this.right[this.pos]=r?.[i]??0;
      if(++this.pos!==this.hop) continue;
      if(this.previous) {
        if(this.pending) {this.port.postMessage({type:'overflow'});this.stopped=true;return false;}
        const left=new Float32Array(this.hop*2),right=new Float32Array(this.hop*2);
        left.set(this.previous[0]);left.set(this.left,this.hop);
        right.set(this.previous[1]);right.set(this.right,this.hop);
        this.pending=true;
        this.port.postMessage({type:'window',left,right,endFrame:typeof currentFrame==='number'?currentFrame+i+1:null},[left.buffer,right.buffer]);
      }
      this.previous=[this.left,this.right];this.left=new Float32Array(this.hop);this.right=new Float32Array(this.hop);this.pos=0;
    }
    return true;
  }
}
registerProcessor('umx-capture',UmxCapture);
