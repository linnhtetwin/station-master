import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync} from 'node:fs'
import {Railway,stop,trains} from '../src/railway.js'
import {roster,carriages} from '../src/network.js'

const run=(g,seconds)=>{
  for(let i=0;i<Math.round(seconds*60);i++)g.tick(1/60)
}

test('no clock or penalties until the first dispatch',()=>{
  const g=new Railway()
  run(g,120)
  assert.equal(g.elapsed,0)
  assert.equal(g.lives,3)
  assert.ok(g.active.every(t=>t.x===stop))
})

test('signal admits one train, route stays fixed past the points',()=>{
  const g=new Railway()
  g.signal(0)
  run(g,5)
  assert.equal(g.active[0].route,0)
  g.flip(0)
  run(g,7)
  assert.equal(g.delivered,1)
  assert.equal(g.active.find(t=>t.id===2).x,stop)
  assert.equal(g.lights[0],false)
})

test('simultaneous releases collide once and recover',()=>{
  const g=new Railway()
  g.signal(0)
  g.signal(1)
  run(g,12)
  assert.equal(g.lives,2)
  assert.equal(g.delivered,0)
  assert.deepEqual(g.active.map(t=>t.id),[2,3])
})

test('bypass lets the two trains run together and cannot be removed under a train',()=>{
  const g=new Railway()
  g.build(0)
  g.flip(0)
  g.signal(0)
  g.signal(1)
  run(g,3)
  assert.equal(g.build(0),false)
  run(g,9)
  assert.equal(g.lives,3)
  assert.equal(g.delivered,2)
  assert.equal(g.build(0),true)
})

test('missed stations and expired waits each cost a heart and stop the shift at zero',()=>{
  const g=new Railway()
  g.signal(1)
  run(g,14)
  assert.equal(g.lives,2)
  run(g,21)
  assert.equal(g.lives,1)
  assert.equal(g.active.some(t=>t.id===0),false)
  run(g,10)
  assert.equal(g.end,'lost')
  const clock=g.elapsed
  run(g,10)
  assert.equal(g.elapsed,clock)
})

test('all three stations are reachable and a full day can be won',()=>{
  for(const day of [1,2,5]){
    const g=new Railway(day)
    for(let i=0;i<g.goal;i++){
      const t=g.active.find(t=>t.id===i)
      assert.ok(t)
      if(g.switches[0] !== (t.target===0))g.flip(0)
      if(g.switches[1] !== (t.target===2))g.flip(1)
      g.signal(t.lane)
      run(g,7)
    }
    run(g,5)
    assert.equal(g.lives,3)
    assert.equal(g.end,'won')
  }
})

test('train line-ups and the engine roster use every bundled train model',()=>{
  const files=readdirSync(new URL('../assets/train-kit',import.meta.url)).filter(f=>f.endsWith('.glb')).map(f=>f.slice(6,-4))
  const used=new Set([...trains.flat(),...[...roster,...carriages].map(([name])=>name)])
  assert.deepEqual([...used].sort(),files.sort())
  assert.ok(trains.every(cars=>cars.length===3))
})
