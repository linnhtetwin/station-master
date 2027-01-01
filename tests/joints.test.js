import test from 'node:test'
import assert from 'node:assert/strict'
import {Network,Traffic,cell,half,joint,level,location} from '../src/network.js'
import {junction,pass} from '../src/layouts.js'

const right=()=>{
  const net=new Network(),up=[[8,7,3],[9,7,2],[10,7,1],[11,7,0]]
  net.lay(cell(8,2),cell(8,12),'raised')
  net.lay(cell(11,3),cell(11,12))
  for(let i=1;i<4;i++)net.connect(cell(...up[i-1]),cell(...up[i]))
  return net
}
const railways=[junction(),pass(),right()]
test('a ramp stays level with a junction until its rails are clear of the other line',()=>{
  let ramps=0
  for(const net of railways)for(const [id,list] of net.links){
    if(!joint(net,id))continue
    const base=location(id)[2]
    for(const n of list)if(level(n)!==level(id)){
      ramps++
      for(let i=0;i<=20;i++)assert.ok(Math.abs(half(net,id,n,i/20)[2]-base)<1e-9)
      // The next tile starts at the same height and has dropped very little early on.
      assert.ok(Math.abs(half(net,n,id,1)[2]-base)<1e-9)
      assert.ok(Math.abs(half(net,n,id,.8)[2]-base)<.13)
    }
  }
  assert.ok(ramps>=9)
})
test('track heights meet exactly between tiles and ramps never get too steep',()=>{
  for(const net of railways)for(const [id,list] of net.links)for(const n of list){
    half(net,id,n,1).forEach((v,i)=>assert.ok(Math.abs(v-half(net,n,id,1)[i])<1e-9))
    for(let i=1;i<=20;i++){
      const [x,z,y]=half(net,id,n,i/20),[u,v,w]=half(net,id,n,(i-1)/20)
      assert.ok(Math.abs(y-w)<.75*Math.hypot(x-u,z-v)+1e-9)
      assert.ok(y>=-1e-9&&y<=1.95+1e-9)
    }
  }
})
test('trains climb and descend jointed ramps without a jump',()=>{
  const net=junction(),sim=new Traffic(net,true)
  let last=null
  for(let i=0;i<60*90;i++){
    sim.tick(1/60)
    const now=sim.trains.map(t=>{
      const next=t.t<.5?half(net,t.at,t.next,t.t*2):half(net,t.next,t.at,(1-t.t)*2)
      return next
    })
    if(last)now.forEach((p,j)=>assert.ok(Math.hypot(...p.map((v,k)=>v-last[j][k]))<.08))
    last=now
  }
  assert.ok(!sim.crash)
})
