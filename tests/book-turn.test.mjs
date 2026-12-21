import assert from 'node:assert/strict';
import {test} from 'node:test';
import {pageTurn,paperFaces} from '../cloudflare-preview/rig-page-turn.mjs';

const starts=[1000,1800,2600,3400,4200];
const get=(y,previous)=>pageTurn(y,800,starts,previous);

test('physical edges mirror forward and backward, without flipping mid-gesture',()=>{
 const forward=get(1270,{y:1170});
 assert.equal(forward.turn.edge,'right');assert.equal(forward.turn.to,1);
 const still=get(1270,{...forward,y:1270});assert.deepEqual(still,forward);
 const reversed=get(1210,{...forward,y:1270});assert.equal(reversed.turn.edge,'right');assert(reversed.turn.progress<forward.turn.progress);
 const backward=get(1270,{y:1830});assert.equal(backward.turn.edge,'left');
 assert.equal(backward.turn.progress,forward.turn.progress);
 assert.equal(paperFaces(forward.turn,800).in.angle,-paperFaces(backward.turn,800).in.angle);
});

test('a full turn spans most of one screen and retains each chapter at rest',()=>{
 for(const [i,y] of starts.entries()){
  assert.equal(get(y).active,i);
  const a=get(y-650,{y:y-740});const b=get(y-40,{...a,y:y-650});
  assert.equal(a.turn.to,i);assert.equal(b.turn.to,i);assert(a.turn.progress<.15);assert(b.turn.progress>.9);
  assert(paperFaces(a.turn,800).in.rise>paperFaces(b.turn,800).in.rise);
 }
 assert.equal(get(0).active,-1);
});
