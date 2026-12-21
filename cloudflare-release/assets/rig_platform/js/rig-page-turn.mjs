// Coordinates are physical left/right, independent of the text direction.
const clamp=n=>Math.max(0,Math.min(1,n));
const edges=Object.freeze({forward:'right',back:'left'});
export function pageTurn(scrollY,height,starts,previous){
 const length=Math.max(1,height*.9);
 // A turn occupies almost one screen of normal scroll. It never runs on a timer.
 const index=starts.findIndex(end=>scrollY>=end-length&&scrollY<end);
 if(index===-1){
  return {active:starts.findLastIndex(end=>scrollY>=end),turn:null};
 }
 const end=starts[index];
 const progress=clamp((scrollY-(end-length))/length);
 const direction=previous?.turn?.to===index?previous.turn.direction:
  scrollY<(previous?.y??scrollY)?'back':'forward';
 return {active:progress<.48&&index?index-1:index,turn:{to:index,progress,direction,edge:edges[direction]}};
}
export function paperFaces({progress:p,edge},height){
 const curve=Math.sin(p*Math.PI);
 const side=edge==='right'?1:-1;
 const lift=Math.min(150,Math.round(height*.14));
 return {
  in:{rise:(1-p)*lift,angle:(1-p)*side*52,alpha:.48+.52*p,fold:curve*.30,edge},
  out:{rise:0,angle:-side*24*p,alpha:1-.85*p,fold:curve*.19,edge},
 };
}
