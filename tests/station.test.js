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
  run(g,8)
  assert.equal(t.phase,'platform')
  assert.ok(Math.abs(t.s-berth)<.02)
  assert.match(g.send(2),/boarding|loaded/)
  run(g,13)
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
  run(g,8)
  assert.equal(a.phase,'platform')
  g.announce(b,2)
  a.leaves=0
  a.people.forEach(p=>p.state='in')
  assert.equal(g.send(1),'')
  // Leaving eastwards from 2 crosses the westbound route into 3.
  assert.match(g.admit(-1),/crossing/)
})

test('separate routes can be used side by side',()=>{
  const g=new Station()
  const [a,b]=[g.trains.find(t=>t.dir===1),g.trains.find(t=>t.dir===-1)]
  for(const t of [a,b]){t.phase='approach';t.s=home}
  g.announce(a,2)
  g.announce(b,0)
  assert.equal(g.admit(1),'')
  assert.equal(g.admit(-1),'')
  run(g,8,()=>apart(g))
})

test('changing the platform sends passengers over the footbridge',()=>{
  const g=new Station(),t=g.trains.find(t=>t.count)
  g.announce(t,0)
  run(g,4)
  assert.ok(t.people.every(p=>p.at[2]<-4))
  g.announce(t,2)
  let highest=0
  run(g,14,()=>{highest=Math.max(highest,...t.people.map(p=>p.at[1]))})
  assert.ok(highest>2)
  assert.ok(t.people.every(p=>p.at[2]>0&&p.at[2]<platformZ[2]))
})

test('a neglected station loses hearts and closes',()=>{
  const g=new Station()
  g.announce(g.trains[0],0)
  run(g,200,()=>apart(g))
  assert.equal(g.end,'lost')
  assert.equal(g.lives,0)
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
