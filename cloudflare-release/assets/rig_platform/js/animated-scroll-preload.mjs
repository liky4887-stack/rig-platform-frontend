// Must match scripts/prepare_rig_scroll_preload.py. Ten tiles per two-column atlas.
const width=480,height=270,terminal=747;
const samples=[...new Set([...Array.from({length:186},(_,i)=>(i+1)*4),49,194,338,611])].sort((a,b)=>a-b);
export const enhancedLandscape={kind:'wide',terminal:747,samples:[...new Set([...Array.from({length:248},(_,i)=>(i+1)*3),49,194,338,611])].sort((a,b)=>a-b)};
const names=['first.webp','terminal.png',...Array.from({length:Math.ceil(samples.length/10)},(_,i)=>`scroll${String(i).padStart(2,'0')}.webp`)];
export class ScrollFilm {
 constructor(directory,onProgress,still=false,track=null){
  this.directory=directory;this.progress=onProgress;this.track=track;
  this.samples=track?.samples||samples;this.end=track?.terminal||terminal;
  this.vertical=Boolean(track&&track.kind!=='wide');
  const high=track?.kind==='portrait-high';
  this.width=this.vertical?(high?360:288):track?640:width;this.height=this.vertical?(high?640:512):track?360:height;
  this.prefix=this.vertical?(high?'h':'v'):track?'wide':'scroll';
  this.first=this.vertical?`${this.prefix}-first.webp`:'first.webp';this.last=this.vertical?`${this.prefix}-last.webp`:'terminal.png';
  this.names=still?[this.last]:track?[this.first,this.last,...Array.from({length:Math.ceil(this.samples.length/10)},(_,i)=>this.atlas(i))]:names;
  this.media=new Map();this.controller=new AbortController();
 }
 atlas(index){return `${this.prefix}${String(index).padStart(2,'0')}.webp`;}
 async load(){
  const signal=this.controller.signal;
  const timeout=setTimeout(()=>this.controller.abort(),180000);
  let cursor=0;
  const worker=async()=>{
   while(!signal.aborted&&cursor<this.names.length){
    const name=this.names[cursor++];const r=await fetch(this.directory+name,{signal,cache:'no-store',credentials:'same-origin',redirect:'error'});
    if(!r.ok||!/^image\/(webp|png)\b/.test(r.headers.get('content-type')||''))throw new Error('Film unavailable');
    const image=await createImageBitmap(await r.blob());
    if(signal.aborted){image.close();throw new Error('Film cancelled');}
    const atlas=name!==this.first&&name!==this.last;
    const index=atlas?Number(name.slice(this.prefix.length,this.prefix.length+2)):0;
    if(atlas?(image.width!==2*this.width||image.height!==this.height*Math.ceil(Math.min(10,this.samples.length-index*10)/2)):
       Math.abs(image.width/image.height-(this.vertical?9/16:16/9))>.002){image.close();throw new Error('Invalid film dimensions');}
    this.media.set(name,image);this.progress(this.media.size,this.names.length,name);
   }
  };
  try{await Promise.all(Array.from({length:Math.min(4,this.names.length)},worker));if(signal.aborted||this.media.size!==this.names.length)throw new Error('Film incomplete');}
  catch(error){this.close();throw error;}
  finally{clearTimeout(timeout);}
 }
 frame(target,last,ctx){
  const {samples,end,width,height}=this;
  let lo=0,hi=samples.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(samples[mid]<=target)lo=mid+1;else hi=mid;}
  const index=target===0||target>=end?-1:lo-1;
  const frame=target>=end?end:index<0?0:samples[index];
  if(frame===last)return null;
  const image=this.media.get(frame===0?this.first:frame===end?this.last:this.atlas(Math.floor(index/10)));
  if(!image)return null;
  const tile=index%10;
  if(index<0)ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height);
  else ctx.drawImage(image,(tile%2)*width,Math.floor(tile/2)*height,width,height,0,0,ctx.canvas.width,ctx.canvas.height);
  return frame;
 }
 close(){this.controller.abort();this.media.forEach(image=>image.close());this.media.clear();}
}
