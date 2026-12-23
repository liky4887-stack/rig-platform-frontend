import {previewCacheReady} from "./rig-cache-ready.mjs";
// Source-size frames. Verify each actual decode before unlocking; retain compressed
// bytes, with a bounded number of active bitmaps for an offline random-access scrub.
const PER_PART=12;
export class SourceScrollFilm {
 constructor(directory,progress,still,track,frameProgress){
  this.directory=directory;this.progress=progress;this.frameProgress=frameProgress;this.controller=new AbortController();
  this.frames=[0,...track.samples,track.terminal];this.end=track.terminal;
  this.width=track.kind==='portrait'?720:1280;this.height=track.kind==='portrait'?1280:720;
  this.prefix=track.kind==='portrait'?'sp':'sw';this.first=`${this.prefix}00.pack`;
  this.allNames=Array.from({length:Math.ceil(this.frames.length/PER_PART)},(_,i)=>`${this.prefix}${String(i).padStart(2,'0')}.pack`);
  this.names=still?[this.allNames.at(-1)]:this.allNames;
  this.progressTotal=still?this.frames.length-(this.allNames.length-1)*PER_PART:this.frames.length;
  this.parts=new Map();this.bitmaps=new Map();this.pending=new Set();this.paintId=0;this.requestId=0;this.queued=null;
 }
 async load(){
  await previewCacheReady();
  const signal=this.controller.signal;const timeout=setTimeout(()=>this.controller.abort(),180000);
  let index=0,loaded=0,decoded=0;
  const run=async()=>{
   while(!signal.aborted&&index<this.names.length){
    const name=this.names[index++], start=this.allNames.indexOf(name)*PER_PART;
    const r=await fetch(this.directory+name,{signal,cache:'default',credentials:'same-origin',redirect:'error'});
    // Static hosting can omit MIME for a .pack. The fixed-size frame checks,
    // WebP signature, full decode, and exact dimensions below still apply.
    const type=r.headers.get('content-type');
    if(!r.ok||(type&&!/^application\/octet-stream\b/i.test(type)))throw Error('Invalid source track response');
    const data=await r.arrayBuffer(),headers=new DataView(data);let pos=0;
    for(let j=start;j<Math.min(this.frames.length,start+PER_PART);j++){
     if(pos+4>data.byteLength)throw Error('Incomplete source pack');
     const len=headers.getUint32(pos,true);pos+=4;
     if(len<20||len>1000000||pos+len>data.byteLength)throw Error('Malformed source frame');
     const raw=new Uint8Array(data,pos,len);pos+=len;
     if(raw[0]!==82||raw[1]!==73||raw[2]!==70||raw[3]!==70||raw[8]!==87||raw[9]!==69||raw[10]!==66||raw[11]!==80)throw Error('Invalid WebP frame');
     const verify=new Blob([raw],{type:'image/webp'}),bmp=await createImageBitmap(verify);
     if(signal.aborted||bmp.width!==this.width||bmp.height!==this.height){bmp.close();throw Error('Invalid source frame dimensions');}
     this.parts.set(j,verify);
     if(j===0||j===this.frames.length-1)this.bitmaps.set(j,bmp);else bmp.close();
     // The last frame is not terminal progress: all packs must pass boundary checks.
     decoded++;
     this.frameProgress?.(Math.min(decoded,this.progressTotal-1),this.progressTotal);
    }
    if(pos!==data.byteLength)throw Error('Unexpected source pack data');
    this.progress(++loaded,this.names.length,name);
   }
  };
  try{await Promise.all(Array.from({length:Math.min(3,this.names.length)},run));if(signal.aborted||loaded!==this.names.length||decoded!==this.progressTotal)throw Error('Source track incomplete');}
  catch(e){this.close();throw e;}
  finally{clearTimeout(timeout);}
 }
 index(target){let lo=0,hi=this.frames.length;while(lo<hi){const mid=(lo+hi)>>1;if(this.frames[mid]<=target)lo=mid+1;else hi=mid;}return Math.max(0,lo-1);}
 frame(target,last,ctx){
  const k=this.index(target),bmp=this.bitmaps.get(k);if(this.frames[k]===last||!bmp)return null;
  ctx.drawImage(bmp,0,0,ctx.canvas.width,ctx.canvas.height);return this.frames[k];
 }
 async snapshot(target,ctx){
  const k=this.index(target),cached=this.bitmaps.get(k);if(this.controller.signal.aborted)return false;
  if(cached){ctx.drawImage(cached,0,0,ctx.canvas.width,ctx.canvas.height);return true;}
  const verified=this.parts.get(k);if(!verified)return false;
  const bmp=await createImageBitmap(verified);
  try{if(this.controller.signal.aborted)return false;ctx.drawImage(bmp,0,0,ctx.canvas.width,ctx.canvas.height);return true;}
  finally{bmp.close();}
 }
 request(target,last,ctx,painted,failed){
  const k=this.index(target);
  if(this.lastRequested===k)return;
  this.lastRequested=k;
  this.queued={k,id:++this.requestId,ctx,painted,failed};this.drain();
 }
 drain(){
  if(this.controller.signal.aborted||!this.queued||this.pending.size>=2)return;
  const job=this.queued;this.queued=null;const {k,id,ctx,painted,failed}=job;
  const finish=bmp=>{
   if(!this.controller.signal.aborted&&id>this.paintId){this.paintId=id;ctx.drawImage(bmp,0,0,ctx.canvas.width,ctx.canvas.height);painted(this.frames[k]);}
  };
  const cached=this.bitmaps.get(k);if(cached){finish(cached);return;}
  const source=this.parts.get(k);if(!source){failed();return;}
  this.pending.add(id);
  void createImageBitmap(source).then(bmp=>{try{finish(bmp);}finally{bmp.close();}},()=>{if(!this.controller.signal.aborted)failed();})
   .finally(()=>{this.pending.delete(id);this.drain();});
 }
 close(){this.controller.abort();this.queued=null;this.bitmaps.forEach(image=>image.close());this.bitmaps.clear();this.parts.clear();}
}
