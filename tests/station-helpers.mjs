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
// Plays like an attentive stationmaster with a reaction time.
export function master(g,choose){
  let wait=0
  return ()=>{
    if((wait-=1/60)>0)return
    // Goods and expresses can move to a free platform without anyone walking.
    for(const dir of [1,-1]){
      const t=g.next(dir)
      if(!t||t.count||t.platform===undefined||!g.at(t.platform))continue
      const free=(dir>0?[3,2,1,0]:[0,1,2,3]).find(p=>!g.at(p)&&!g.shut(p)&&!g.waiting.some(o=>o.count&&o.platform===p))
      if(free!==undefined){g.announce(t,free);wait=.6;return}
    }
    const a=g.advice()
    // Keep the points clear for an express that is ready to run.
    const fast=[1,-1].map(d=>g.next(d)).find(t=>t?.express&&t.platform!==undefined&&!g.at(t.platform)&&g.elapsed>t.due-3)
    if(a?.act==='admit'&&fast&&fast.dir!==a.dir){
      if(!g.admit(fast.dir))wait=.6
      return
    }
    if(!a)return
    wait=.6
    if(a.act==='send')g.send(a.platform)
    else if(a.act==='admit')g.admit(a.dir)
    else g.announce(a.train,choose(a.train))
  }
}
export const sensible=g=>t=>(t.dir>0?[3,2,1,0]:[0,1,2,3]).filter(p=>!g.shut(p)).sort((a,b)=>load(g,a)-load(g,b))[0]
const load=(g,p)=>g.trains.filter(t=>t.platform===p&&!['leaving','gone'].includes(t.phase)).length
