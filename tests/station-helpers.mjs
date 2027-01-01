import assert from 'node:assert/strict'
import {advance,trainZ,length} from '../src/station.js'

export const run=(g,seconds,each=()=>{})=>{
  for(let i=0;i<Math.round(seconds*60)&&!g.end;i++){g.tick(1/60);each()}
}
function body(t){
  let s=t.s
  return Array.from({length:17},(_,i)=>{
    if(i)s=advance(t,s,-length/16)
    return [t.dir*s,trainZ(t,s)]
  })
}
export function apart(g){
  const parts=g.active.map(body)
  const ends=parts.map(p=>[Math.min(p[0][0],p[16][0]),Math.max(p[0][0],p[16][0])])
  for(let i=0;i<parts.length;i++)for(let j=0;j<i;j++)if(ends[i][0]<ends[j][1]+1&&ends[j][0]<ends[i][1]+1)for(const [x,z] of parts[i])for(const [u,v] of parts[j])
    assert.ok(Math.hypot(x-u,z-v)>.95,'trains '+i+' and '+j+' touch at '+x.toFixed(1)+','+z.toFixed(1))
}
export {master,sensible} from '../src/autopilot.js'
