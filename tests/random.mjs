import assert from 'node:assert/strict'
import {cell,Network,Traffic,vehicles,width,height} from '../src/network.js'

const place=(net,id,cars)=>{net.train(id,0);net.engines.get(id).cars=Array(cars).fill(0)}
export function run(net,seconds){
  const sim=new Traffic(net,true)
  const travelled=sim.trains.map(()=>0)
  let before=sim.trains.map(t=>vehicles(net,t)[0])
  for(let i=0;i<seconds*60;i++){
    sim.tick(1/60)
    if(sim.crash)return {sim,travelled,time:i/60}
    if(i%6)continue
    const now=sim.trains.map(t=>vehicles(net,t,sim.rulers)[0])
    now.forEach((p,k)=>travelled[k]+=Math.hypot(p.x-before[k].x,p.z-before[k].z))
    before=now
  }
  return {sim,travelled}
}
export function railways(seed,count){
  let tried=0
  const random=n=>(seed=seed*16807%2147483647)%n
  for(let k=0;k<count;k++){
    const net=new Network()
    let last=cell(random(width),random(height))
    for(let i=0;i<9;i++){
      const to=cell(random(width),random(height))
      net.lay(last,to)
      last=random(3)?to:[...net.links.keys()][random(net.links.size)]
    }
    const points=[...net.links.keys()]
    for(let i=0;i<14;i++){
      const id=points[random(points.length)]
      if(net.engines.has(id))continue
      place(net,id,random(5))
      if(new Traffic(net).crowded())net.engines.delete(id)
    }
    tried+=net.engines.size
    const {sim,travelled,time}=run(net,40)
    assert.equal(sim.crash,false,'layout '+k+' crashed at '+time)
    assert.ok(travelled.some(d=>d>10),'layout '+k+' is stuck')
  }
  assert.ok(tried>count*3)
}
