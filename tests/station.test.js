import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {Station,trains,consist,home,berth,platformZ,places,freight} from '../src/station.js'
import {run,apart} from './station-helpers.mjs'
import {roster,carriages} from '../src/network.js'

test('the clock waits for the first announcement',()=>{
  const g=new Station()
  run(g,60)
  assert.equal(g.elapsed,0)
  assert.equal(g.trains[0].s,home)
  assert.equal(g.lives,3)
})

test('a train is announced, signalled in, boarded and sent off on time',()=>{
  const g=new Station(),t=g.trains[0]
  assert.match(g.admit(t.dir),/Announce/)
  g.announce(t,2)
  assert.equal(g.admit(t.dir),'')
  run(g,9)
  assert.equal(t.phase,'platform')
  assert.ok(Math.abs(t.s-berth)<.02)
  assert.match(g.send(2),/boarding|loaded/)
  run(g,16)
  assert.equal(g.progress(t),1)
  assert.equal(g.send(2),'')
  assert.deepEqual([g.departed,g.punctual,g.lives],[1,1,3])
})

test('an occupied platform and clashing points keep signals at red',()=>{
  const g=new Station()
  const [a,b]=[g.trains.find(t=>t.dir===1),g.trains.find(t=>t.dir===-1)]
  for(const t of [a,b]){t.phase='approach';t.s=home}
  g.announce(a,1)
  g.announce(b,1)
  assert.equal(g.admit(1),'')
  assert.match(g.admit(-1),/occupied/)
  run(g,9)
  assert.equal(a.phase,'platform')
  g.announce(b,2)
  a.leaves=0
  a.people.forEach(p=>p.state='in')
  assert.equal(g.send(1),'')
  // Leaving eastwards from 2 crosses the westbound route into 3.
  assert.match(g.admit(-1),/crossing/)
})

test('there are four platforms, all within reach of both lines',()=>{
  assert.equal(platformZ.length,4)
  for(const dir of [1,-1]){
    const g=new Station(),t=g.trains.find(t=>t.dir===dir)
    t.phase='approach';t.s=home
    for(let p=0;p<4;p++){g.announce(t,p);assert.equal(g.refuseEntry(dir),'')}
  }
})

test('separate routes can be used side by side',()=>{
  const g=new Station()
  const [a,b]=[g.trains.find(t=>t.dir===1),g.trains.find(t=>t.dir===-1)]
  for(const t of [a,b]){t.phase='approach';t.s=home}
  g.announce(a,2)
  g.announce(b,0)
  assert.equal(g.admit(1),'')
  assert.equal(g.admit(-1),'')
  run(g,9,()=>apart(g))
})

test('changing the platform sends passengers over the footbridge',()=>{
  const g=new Station(),t=g.trains.find(t=>t.count)
  g.announce(t,0)
  run(g,4)
  assert.ok(t.people.every(p=>p.at[2]<-4))
  g.announce(t,3)
  let highest=0
  run(g,18,()=>{highest=Math.max(highest,...t.people.map(p=>p.at[1]))})
  assert.ok(highest>2)
  assert.ok(t.people.every(p=>p.at[2]>platformZ[3]&&p.at[2]<7.6))
})

test('a neglected station loses hearts and closes',()=>{
  const g=new Station()
  g.announce(g.trains[0],0)
  run(g,200,()=>apart(g))
  assert.equal(g.end,'lost')
  assert.equal(g.lives,0)
})

const ready=(g,t)=>{g.trains.forEach(o=>{if(o!==t)o.due+=900});t.phase='approach';t.s=home;t.due=0;t.leaves=900;g.surprises=[]}

test('an express runs through without stopping and needs both ends clear',()=>{
  const g=new Station(),t=g.trains.find(t=>t.express)
  g.trains[0].phase='gone'
  ready(g,t)
  g.announce(t,1)
  assert.equal(g.admit(t.dir),'')
  assert.equal(new Set(g.routes().map(r=>r.end)).size,2)
  let slowest=9
  run(g,9,()=>{if(t.s>-5)slowest=Math.min(slowest,t.speed)})
  assert.ok(slowest>4)
  assert.equal(g.departed,1)
  assert.equal(g.routes().length,0)

  const h=new Station(),x=h.trains.find(t=>t.express),other=h.trains.find(o=>o.dir===x.dir&&o!==x)
  h.trains[0].phase='gone'
  ready(h,x)
  Object.assign(other,{phase:'leaving',route:1,platform:1,s:berth,locked:true})
  h.announce(x,x.dir>0?3:0)
  assert.match(h.admit(x.dir),/clear way out/)
})

test('a closed platform sends its next train elsewhere until it opens again',()=>{
  const g=new Station(),t=g.trains.find(t=>t.count)
  g.surprises=[]
  g.announce(t,2)
  run(g,1)
  g.close('ducks')
  assert.equal(g.closure.platform,2)
  assert.equal(t.platform,undefined)
  assert.ok(t.moved)
  assert.equal(g.announce(t,2),false)
  assert.ok(g.announce(t,0))
  run(g,16)
  assert.equal(g.closure,null)
  assert.equal(g.shut(2),false)
})

test('an occupied platform never closes and a delayed train moves down the timetable',()=>{
  const g=new Station(),t=g.trains[0]
  g.announce(t,2)
  g.admit(t.dir)
  for(let i=0;i<3;i++){g.close('repairs');assert.notEqual(g.closure.platform,2)}
  const late=g.trains.find(t=>t.phase==='scheduled'&&!t.express&&t.due>10),due=late.due
  g.hold()
  assert.equal(late.due,due+8)
  assert.deepEqual(g.trains.map(t=>t.due),g.trains.map(t=>t.due).sort((a,b)=>a-b))
})

test('every day brings an express, a closure and a delay',()=>{
  for(let day=1;day<=12;day++){
    const g=new Station(day),seen=[...g.surprises.map(s=>s.kind),...(g.trains.some(t=>t.express)?['express']:[])]
    assert.deepEqual([...new Set(seen)].sort(),['closure','delay','express'])
  }
})

test('line-ups and the engine roster use every bundled train model',()=>{
  const files=readdirSync(new URL('../assets/train-kit',import.meta.url)).filter(f=>f.endsWith('.glb')).map(f=>f.slice(6,-4))
  const used=new Set([...trains.flat(),...[...roster,...carriages].map(([name])=>name)])
  assert.deepEqual([...used].sort(),files.sort())
  assert.ok(trains.every((_,i)=>consist(i).length===4))
  const g=new Station()
  assert.ok(g.trains.some(t=>freight(t.model))&&g.trains.some(t=>!freight(t.model)))
  assert.deepEqual(new Set(g.trains.map(t=>t.to)).size,places.length)
})

test('trains are pointed out on their own side until they are signalled in',()=>{
  const g=new Station(),t=g.trains.find(t=>t.phase==='scheduled'),side=()=>g.coming(t.dir).includes(t)
  g.elapsed=t.due-15
  assert.equal(side(),false)
  g.elapsed=t.due-13
  assert.equal(side(),true)
  assert.equal(g.coming(-t.dir).includes(t),false)
  t.phase='approach'
  assert.equal(side(),true)
  t.phase='entering'
  assert.equal(side(),false)
})
