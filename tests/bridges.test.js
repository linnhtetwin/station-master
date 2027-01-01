import test from 'node:test'
import assert from 'node:assert/strict'
import {cell,level,location,plan,Network,Traffic,vehicles} from '../src/network.js'
import {mountain} from './fixtures.js'

test('an overpass climbs over a line and trains use both at once',()=>{
  const net=new Network()
  net.lay(cell(2,7),cell(18,7))
  net.lay(cell(10,2),cell(10,12),'overpass')
  assert.ok(net.links.has(cell(10,7))&&net.links.has(cell(10,7,3)))
  assert.equal(net.neighbors(cell(10,7)).length,2)
  assert.equal(net.points.size,0)
  net.signals.set(cell(10,7),false)
  net.train(cell(8,7),0)
  Object.assign(net.engines.get(cell(8,7)),{cars:[0,0],next:cell(9,7)})
  net.train(cell(10,2),1)
  const sim=new Traffic(net,true)
  let highest=0
  const seen=new Set()
  for(let i=0;i<60*25;i++){
    sim.tick(1/60)
    seen.add(sim.trains[1].at)
    highest=Math.max(highest,vehicles(net,sim.trains[1])[0].y)
  }
  assert.equal(sim.crash,false)
  assert.equal(sim.trains[0].at,cell(10,7))
  assert.ok(highest>1.9)
  assert.ok(seen.has(cell(10,12)))
})
test('impossible bridges and tunnels are refused',()=>{
  const net=new Network()
  net.lay(cell(2,7),cell(18,7))
  assert.throws(()=>plan('overpass',cell(4,4),cell(9,4)),/Too short/)
  const attempt=change=>{const copy=Network.read(net.serialize());change(copy)}
  assert.throws(()=>attempt(n=>n.lay(cell(10,6),cell(10,14),'overpass')),/Ramps need clear ground/)
  net.lay(cell(10,3),cell(10,11),'overpass')
  assert.throws(()=>attempt(n=>n.lay(cell(8,5),cell(12,5))),/ramp is in the way/)
  assert.throws(()=>attempt(n=>n.lay(cell(10,3),cell(10,1),'tunnel')),/gap between a tunnel and a ramp/)
  assert.throws(()=>net.cover(cell(10,7,3)))
  assert.throws(()=>net.connect(cell(3,3),cell(4,3,2)))
})
test('raised track joins the ground through overpasses',()=>{
  const net=new Network()
  net.lay(cell(4,2),cell(16,2),'raised')
  net.lay(cell(4,2,3),cell(1,5),'overpass')
  net.lay(cell(16,2,3),cell(19,5),'overpass')
  assert.equal(net.neighbors(cell(4,2,3)).length,2)
  net.train(cell(1,5),0)
  const sim=new Traffic(net,true)
  const seen=new Set()
  for(let i=0;i<60*30;i++){sim.tick(1/60);seen.add(sim.trains[0].at)}
  assert.ok(seen.has(cell(19,5))&&seen.has(cell(10,2,3)))
})
test('the mountain railway saves, loads and runs smoothly without a crash',()=>{
  const net=mountain(),copy=Network.read(net.serialize())
  assert.equal(copy.links.size,net.links.size)
  for(const key of ['engines','stops','tunnels'])assert.deepEqual(copy[key],net[key])
  const sim=new Traffic(net,true)
  let before=null
  for(let i=0;i<60*90;i++){
    sim.tick(1/60)
    const now=sim.trains.flatMap(t=>vehicles(net,t))
    if(before)now.forEach((p,k)=>{
      assert.ok(Math.hypot(p.x-before[k].x,p.y-before[k].y,p.z-before[k].z)<.09)
      assert.ok(Math.abs(p.slope)<.4)
    })
    before=now
  }
  assert.equal(sim.crash,false)
  assert.ok(sim.trains.every(t=>!t.backward))
  assert.equal(sim.visits>2,true)
})
test('erasing removes a tunnel before its track, and older layouts have none',()=>{
  const net=mountain(),id=cell(13,2)
  net.erase(id)
  assert.ok(!net.tunnels.has(id)&&net.links.has(id))
  net.erase(id)
  assert.ok(!net.links.has(id))
  const json=JSON.parse(net.serialize())
  delete json.tunnels
  assert.equal(Network.read(JSON.stringify(json)).tunnels.size,0)
  assert.equal(level(cell(3,4,3)),3)
  assert.equal(location(cell(3,4,3))[2]>1.9,true)
})
