import test from 'node:test'
import assert from 'node:assert/strict'
import {cell,Network,Traffic,longest,location,roadside,sample,fit} from '../src/network.js'
import {open,run,until,loop,engine} from './signalbox-helpers.mjs'
import {blank,example,mountain,junction,pass} from '../src/layouts.js'

test('a train waits at the gate, stops at the chosen platform and leaves on the whistle',()=>{
  const net=loop()
  engine(net,5,1,4,1,[0,0])
  const box=open(net),[t]=box.sim.trains
  assert.equal(box.waiting[0],t)
  assert.equal(t.side,0)
  const due=t.due
  until(box,()=>t.phase==='held')
  assert.ok(Math.abs(box.elapsed-due)<3,'expected at '+due+', came at '+box.elapsed)
  run(box,5)
  assert.equal(t.at,cell(4,7))
  assert.match(box.admit(0),/Choose a platform/)
  box.announce(t,3)
  assert.equal(box.admit(0),'')
  assert.ok(box.green(0))
  until(box,()=>t.phase==='platform')
  assert.ok(box.site.lines[3].includes(t.at))
  assert.match(box.send(3),/boarding/)
  until(box,()=>!box.refuseExit(3))
  run(box,10)
  assert.equal(t.phase,'platform')
  assert.equal(box.send(3),'')
  until(box,()=>t.phase==='line')
  assert.equal(box.departed,1)
  until(box,()=>t.phase==='held')
})
test('each platform can be reached from both ends',()=>{
  for(const side of [0,1])for(const count of [1,2,3,4])for(let p=0;p<count;p++){
    const net=loop()
    net.platforms(count)
    if(side)engine(net,10,1,11,1,[2]);else engine(net,10,1,9,1,[2])
    const box=open(net),[t]=box.sim.trains
    box.announce(t,p)
    until(box,()=>t.phase==='held')
    assert.equal(t.side,side)
    assert.equal(box.admit(side),'')
    until(box,()=>t.phase==='platform')
    assert.ok(box.site.lines[p].includes(t.at))
  }
})
test('an occupied platform and busy points refuse a second train',()=>{
  const net=loop()
  engine(net,12,5,13,5)
  engine(net,5,1,4,1)
  const box=open(net),[a,b]=box.sim.trains
  box.announce(b,0)
  until(box,()=>b.phase==='held')
  assert.match(box.admit(0),/occupied/)
  box.announce(b,1)
  assert.equal(box.admit(0),'')
  until(box,()=>!box.refuseExit(0))
  assert.equal(box.send(0),'')
  run(box,20)
})
test('a terminus sends trains back the way they came',()=>{
  const net=blank()
  net.lay(cell(5,7),cell(1,7))
  engine(net,11,5,12,5,[0,0])
  const box=open(net),[t]=box.sim.trains
  until(box,()=>!box.refuseExit(0))
  assert.equal(box.send(0),'')
  until(box,()=>t.phase==='held')
  assert.equal(t.side,0)
})
test('a station without a railway keeps its trains',()=>{
  const net=blank()
  engine(net,11,5,12,5)
  const box=open(net)
  run(box,8)
  assert.match(box.send(0),/Lay track/)
})
test('full platforms with trains waiting outside can still clear',()=>{
  const net=loop()
  for(const z of [5,6,8,9])engine(net,12,z,13,z)
  engine(net,19,4,19,5)
  engine(net,2,4,2,5)
  const box=open(net)
  box.auto=true
  run(box,240)
  assert.ok(box.departed>8,'only '+box.departed+' left')
})
test('the station keeps other track out, moves with its trains and comes back from a save',()=>{
  const net=loop()
  engine(net,12,5,13,5,[0])
  const spare=()=>Network.read(net.serialize())
  assert.throws(()=>spare().lay(cell(3,4),cell(18,4)),/way/)
  assert.throws(()=>spare().lay(cell(7,11),cell(6,6)),/end of the station|way/)
  assert.throws(()=>net.cover(cell(5,7)),/outside/)
  const copy=Network.read(net.serialize())
  assert.equal(copy.serialize(),net.serialize())
  copy.settleStation(12,6)
  assert.deepEqual([...copy.engines.keys()],[cell(13,6)])
  assert.ok(copy.links.has(cell(4,7)),'the track outside stays')
  Network.read(copy.serialize())
  const full=new Network()
  full.lay(cell(0,7),cell(20,7))
  assert.throws(()=>full.settleStation(11,5),/Clear the track/)
  const bad=JSON.parse(net.serialize())
  bad.station=[2,5]
  assert.throws(()=>Network.read(JSON.stringify(bad)))
  copy.erase(cell(12,6))
  assert.equal(copy.station,null)
  for(let x=0;x<21;x++)for(let z=0;z<15;z++)new Network().settleStation(...fit(x,z))
})
test('changing the number of platforms keeps the railway joined and never loses a train',()=>{
  const net=loop(),gates=[...net.station.gates],before=net.serialize()
  for(const count of [3,2,1,4]){
    net.platforms(count)
    assert.deepEqual(net.station.gates,gates)
    assert.equal(net.station.lines.length,count)
    for(const gate of gates)assert.equal(net.outside(gate).length,1)
    assert.equal(Network.read(net.serialize()).serialize(),net.serialize())
  }
  assert.equal(net.serialize(),before)
  engine(net,12,9,13,9)
  const copy=Network.read(net.serialize())
  assert.throws(()=>copy.platforms(3),/platform 4/)
})
test('the points are smooth curves that meet the track at both ends',()=>{
  for(const count of [1,2,3,4])for(const make of [loop,example,mountain]){
    const net=make()
    net.engines.clear()
    net.platforms(count)
    for(const {gate,doors} of net.station.ends)for(const door of doors){
      const inner=net.neighbors(door).find(id=>id!==gate),path=[]
      for(let i=0;i<=400;i++)path.push(sample(net,gate,door,i/400))
      for(let i=1;i<=100;i++)path.push(sample(net,door,inner,i/100))
      const out=net.outside(gate)
      if(out.length===1)path.unshift(...Array.from({length:100},(_,i)=>sample(net,out[0],gate,i/100)))
      let last=null
      path.forEach(([x,z],i)=>{
        if(!i)return
        const [a,b]=path[i-1],way=Math.atan2(z-b,x-a),step=Math.hypot(x-a,z-b)
        assert.ok(step<.1,'gap of '+step)
        if(last!==null)assert.ok(Math.abs(Math.atan2(Math.sin(way-last),Math.cos(way-last)))<.07,'kink')
        last=way
      })
    }
  }
})
test('a layout saved before the station could change size still opens',()=>{
  const data=JSON.parse(loop().serialize())
  data.station.length=2
  // The old points were ordinary track between the gate and the platforms.
  data.edges.push([cell(5,7),cell(6,7)],[cell(6,7),cell(7,7)],[cell(7,7),cell(8,6)],[cell(8,5),cell(9,5)])
  assert.equal(Network.read(JSON.stringify(data)).serialize(),loop().serialize())
})
for(const [name,make] of Object.entries({example,mountain,junction,pass})){
  test(name+' saves, loads and places every train in full',()=>{
    const net=make(),sim=new Traffic(net)
    assert.equal(Network.read(net.serialize()).serialize(),net.serialize())
    assert.equal(sim.crowded(),false)
    assert.ok(net.station)
    const placed=sim.trains.reduce((n,t)=>n+t.cars.length,0)
    assert.equal(placed,[...net.engines.values()].reduce((n,e)=>n+e.cars.length,0))
    for(const train of sim.trains)assert.ok(train.cars.length<=longest)
    for(const id of [...net.signals.keys(),...net.station.gates]){
      const post=roadside(net,id)
      for(const other of net.links.keys())if(Math.abs(location(other)[2]-location(id)[2])<1)for(const n of net.neighbors(other)){
        const [x,z]=sample(net,other,n,.5)
        assert.ok(Math.hypot(post.x-x,post.z-z)>.5)
      }
    }
  })
  test(name+' keeps every train running while its switches change',()=>{
    const net=make(),box=open(net),points=[...net.points.keys()]
    box.auto=true
    let seed=5
    const random=n=>(seed=seed*16807%2147483647)%n
    const still=box.sim.trains.map(()=>0)
    run(box,300,i=>{
      if(i%480===0&&points.length)net.turn(points[random(points.length)])
      box.sim.trains.forEach((t,j)=>{
        still[j]=t.moving?0:still[j]+1/60
        assert.ok(still[j]<75,'train '+j+' is stuck, '+t.phase)
      })
    })
    assert.ok(box.departed>12,'only '+box.departed+' left')
  })
}
