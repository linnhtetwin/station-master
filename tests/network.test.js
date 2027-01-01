import test from 'node:test'
import assert from 'node:assert/strict'
import {cell,Network,Traffic,sample,pose,roster,carriages,gap,roadside,muster,vehicles} from '../src/network.js'
import {example,mountain} from './fixtures.js'

function advance(sim,time){
  for(let i=0;i<Math.round(time*60);i++)sim.tick(1/60)
}
test('a branch creates a working switch and erasing its leg restores the straight line',()=>{
  const net=new Network(),origin=cell(1,2),junction=cell(4,2),siding=cell(4,3)
  net.lay(origin,cell(8,2))
  net.lay(junction,siding)
  assert.equal(net.exit(junction,cell(3,2)),siding)
  net.turn(junction)
  assert.notEqual(net.points.get(junction),siding)
  net.erase(siding)
  assert.equal(net.points.size,0)
  assert.equal(net.exit(junction,cell(3,2)),cell(5,2))
})
test('switches control trains, including a change while stopped at a signal',()=>{
  const net=new Network(),origin=cell(1,2),junction=cell(3,2)
  net.lay(origin,cell(8,2))
  net.lay(junction,cell(3,7))
  net.train(origin,0)
  net.signals.set(junction,false)
  const sim=new Traffic(net)
  advance(sim,10)
  const train=sim.trains[0]
  assert.equal(train.at,junction)
  assert.equal(train.t,0)
  net.points.set(junction,cell(4,2))
  net.signals.set(junction,true)
  advance(sim,1)
  assert.equal(train.at,cell(4,2))
})
test('trains pause at stations, reverse at endpoints and never modify their starting position',()=>{
  const net=new Network(),a=cell(3,7),b=cell(6,7)
  net.lay(a,b)
  net.train(a,1)
  net.stops.add(b)
  const sim=new Traffic(net)
  advance(sim,4)
  assert.equal(sim.visits,1)
  assert.equal(sim.trains[0].at,b)
  assert.ok(sim.trains[0].wait>0)
  advance(sim,2)
  assert.equal(sim.trains[0].at,cell(5,7))
  assert.ok(net.engines.has(a))
})
test('curves and diagonal lines are continuous in both directions',()=>{
  const net=example()
  for(const [a,list] of net.links)for(const b of list){
    for(const t of [0,.25,.5,.75,1]){
      const [x,z]=sample(net,a,b,t)
      const [u,v]=sample(net,b,a,1-t)
      assert.ok(Math.hypot(x-u,z-v)<.0001)
    }
    for(const other of list)assert.deepEqual(sample(net,a,b,0),sample(net,a,other,0))
  }
  const sim=new Traffic(net)
  net.signals.clear()
  advance(sim,120)
  assert.equal(sim.crash,false)
  assert.ok(sim.visits>8)
  for(const train of sim.trains)assert.ok(Number.isFinite(pose(net,train).angle))
})
test('head-on and diagonal crossing conflicts stop the simulation',()=>{
  for(const diagonal of [true,false]){
    const net=new Network()
    net.lay(cell(3,3),cell(6,diagonal?6:3))
    if(diagonal)net.lay(cell(6,3),cell(3,6))
    net.train(cell(3,3),0)
    net.train(cell(6,3),1)
    const sim=new Traffic(net)
    advance(sim,5)
    assert.equal(sim.crash,true)
  }
})
test('save round trip preserves devices and rejects invalid connections',()=>{
  const net=example(),copy=Network.read(net.serialize())
  assert.deepEqual(copy.points,net.points)
  assert.deepEqual(copy.signals,net.signals)
  assert.deepEqual(copy.stops,net.stops)
  assert.deepEqual(copy.engines,net.engines)
  const json=JSON.parse(net.serialize())
  json.edges.push([0,314])
  assert.throws(()=>Network.read(JSON.stringify(json)))
  assert.throws(()=>Network.read('{}'))
})
test('every engine in the roster can be saved and unknown ones are rejected',()=>{
  const net=new Network()
  net.lay(cell(0,0),cell(20,0))
  roster.forEach((_,kind)=>net.train(cell(kind,0),kind))
  assert.deepEqual(Network.read(net.serialize()).engines,net.engines)
  for(const kind of [roster.length,-1,.5,'0',null]){
    const json=JSON.parse(net.serialize())
    json.engines[0][1].kind=kind
    assert.throws(()=>Network.read(JSON.stringify(json)))
  }
})

test('carriages follow the rails smoothly around bends, over switches and out of dead ends',()=>{
  const shuttle=new Network()
  shuttle.lay(cell(1,2),cell(6,2))
  shuttle.lay(cell(6,2),cell(9,5))
  shuttle.lay(cell(9,5),cell(9,10))
  shuttle.lay(cell(4,2),cell(4,9))
  shuttle.train(cell(6,2),0)
  shuttle.engines.get(cell(6,2)).cars=[0,1,2]
  const loop=example()
  loop.signals.clear()
  for(const net of [shuttle,loop]){
    const sim=new Traffic(net)
    let before=sim.trains.map(t=>vehicles(net,t)),turns=0
    for(let i=0;i<60*90;i++){
      const facing=sim.trains.map(t=>t.backward)
      sim.tick(1/60)
      const now=sim.trains.map(t=>vehicles(net,t))
      now.forEach((list,k)=>{
        if(facing[k]!==sim.trains[k].backward)turns++
        assert.equal(list.length,sim.trains[k].cars.length+1)
        list.forEach((p,j)=>{
          assert.ok(Math.hypot(p.x-before[k][j].x,p.z-before[k][j].z)<.09,'jump at tick '+i)
          if(j)assert.ok(Math.hypot(p.x-list[j-1].x,p.z-list[j-1].z)<gap+.01)
        })
      })
      before=now
    }
    assert.equal(sim.crash,false)
    if(net===shuttle)assert.ok(turns>3)
  }
})
test('a train at a buffer moves forward to make room, and extra carriages are left off',()=>{
  const net=new Network(),at=cell(2,2)
  net.lay(at,cell(6,2))
  const train=muster(net,at,{kind:0,next:cell(3,2),cars:[0,0]})
  const list=vehicles(net,train)
  assert.ok(Math.abs(list[2].x-sample(net,at,cell(3,2),0)[0])<.01)
  assert.ok(Math.abs(list[0].x-list[2].x-2*gap)<.01)
  assert.equal(muster(net,at,{kind:0,next:cell(3,2),cars:Array(8).fill(0)}).cars.length,4)
})
test('a train crashes into another train\'s carriages',()=>{
  const net=new Network()
  net.lay(cell(3,7),cell(16,7))
  net.lay(cell(8,2),cell(8,6))
  net.lay(cell(8,6),cell(9,7))
  net.train(cell(10,7),0)
  net.engines.get(cell(10,7)).cars=[0,0,0]
  net.engines.get(cell(10,7)).next=cell(11,7)
  net.signals.set(cell(10,7),false)
  net.train(cell(8,2),1)
  const sim=new Traffic(net)
  assert.equal(sim.collides(),false)
  advance(sim,12)
  assert.equal(sim.crash,true)
  assert.equal(net.owner(cell(8,7)),cell(10,7))
})
test('carriages are saved, older layouts still load, and bad carriages are rejected',()=>{
  const net=new Network(),at=cell(10,2)
  net.lay(cell(0,2),cell(20,2))
  net.train(at,0)
  const json=JSON.parse(net.serialize())
  const read=cars=>{json.engines[0][1].cars=cars;return Network.read(JSON.stringify(json))}
  carriages.forEach((_,i)=>assert.deepEqual(read([i]).engines.get(at).cars,[i]))
  assert.deepEqual(read(undefined).engines.get(at).cars,[])
  for(const bad of [[carriages.length],[-1],['0'],Array(9).fill(0),'00',null])assert.throws(()=>read(bad))
  const saved=read([2,3])
  saved.train(at,0)
  assert.deepEqual(saved.engines.get(at),{kind:0,next:cell(11,2),cars:[2,3]})
})

test('signal posts stand clear of every track at their point',()=>{
  for(const net of [example(),mountain()])for(const [id,list] of net.links){
    const post=roadside(net,id)
    for(const n of list)for(const t of [0,.1,.2,.3,.4,.5]){
      const [x,z]=sample(net,id,n,t)
      assert.ok(Math.hypot(post.x-x,post.z-z)>.6)
    }
  }
})
