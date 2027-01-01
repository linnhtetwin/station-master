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
