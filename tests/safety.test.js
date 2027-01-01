import test from 'node:test'
import assert from 'node:assert/strict'
import {cell,Network,Traffic,vehicles,muster} from '../src/network.js'
import {example} from './fixtures.js'

const place=(net,id,cars)=>{net.train(id,0);net.engines.get(id).cars=Array(cars).fill(0)}
function run(net,seconds){
  const sim=new Traffic(net,true)
  const travelled=sim.trains.map(()=>0)
  let before=sim.trains.map(t=>vehicles(net,t)[0])
  for(let i=0;i<seconds*60;i++){
    sim.tick(1/60)
    if(sim.crash)return {sim,travelled,time:i/60}
    const now=sim.trains.map(t=>vehicles(net,t,sim.rulers)[0])
    now.forEach((p,k)=>travelled[k]+=Math.hypot(p.x-before[k].x,p.z-before[k].z))
    before=now
  }
  return {sim,travelled}
}
test('trains that meet head-on do not crash, and both keep moving',()=>{
  const net=new Network()
  net.lay(cell(1,7),cell(19,7))
  place(net,cell(6,7),2)
  net.engines.get(cell(6,7)).next=cell(7,7)
  place(net,cell(14,7),2)
  net.engines.get(cell(14,7)).next=cell(13,7)
  const {sim,travelled}=run(net,90)
  assert.equal(sim.crash,false)
  assert.ok(travelled.every(d=>d>60),travelled.join())
})
test('long trains share a merge and a diagonal crossing',()=>{
  const merge=example()
  merge.signals.clear()
  for(const engine of merge.engines.values())engine.cars=Array(6).fill(0)
  merge.points.set(cell(8,3),cell(9,4))
  const cross=new Network()
  cross.lay(cell(2,2),cell(11,11))
  cross.lay(cell(11,2),cell(2,11))
  // Shift one line by a square so the diagonals cross between points.
  place(cross,cell(4,4),2)
  place(cross,cell(9,4),2)
  for(const net of [merge,cross]){
    const {sim,travelled}=run(net,90)
    assert.equal(sim.crash,false)
    assert.ok(travelled.every(d=>d>50),travelled.join())
  }
})
test('a train waits behind a red signal queue instead of backing away',()=>{
  const net=new Network()
  net.lay(cell(1,7),cell(19,7))
  for(const x of [5,12]){place(net,cell(x,7),1);net.engines.get(cell(x,7)).next=cell(x+1,7)}
  net.signals.set(cell(15,7),false)
  const {sim}=run(net,40)
  assert.equal(sim.crash,false)
  assert.ok(sim.trains.every(t=>!t.backward))
})
