import test from 'node:test'
import assert from 'node:assert/strict'
import {Quality,levels} from '../src/quality.js'

const shelf=(saved)=>({saved,getItem(){return this.saved??null},setItem(_,v){this.saved=v}})
// Plays for a while at a steady gap between frames and counts how often the detail drops.
function play(q,gap,seconds,playing=true){
  let drops=0
  for(let t=0;t<seconds*1000;t+=gap)drops+=q.watch(gap,playing)
  return drops
}
test('a device that keeps up keeps all the detail',()=>{
  for(const gap of [8.3,16.7,33.4]){
    const q=new Quality(shelf())
    assert.equal(play(q,gap,60),0)
    assert.equal(q.level,0)
    assert.equal(q.due(1),true)
  }
})
test('a slow device moves to lighter graphics, and only as far as it needs',()=>{
  const store=shelf(),q=new Quality(store)
  assert.equal(play(q,70,7),1)
  assert.equal(q.now.name,'light')
  assert.equal(play(q,33.4,60),0)
  assert.equal(play(q,70,7),1)
  assert.equal(q.now.name,'lightest')
  assert.equal(play(q,200,60),0)
  assert.equal(new Quality(store).level,2)
  assert.equal(new Quality(store,Date.now()+8*24*3600*1000).level,0)
})
test('short hitches and pauses do not count',()=>{
  const q=new Quality(shelf())
  for(let i=0;i<2000;i++)assert.equal(q.watch(i%5?16.7:120,true),false)
  assert.equal(play(q,70,60,false),0)
  for(let i=0;i<40;i++){play(q,70,3);q.watch(5000,true)}
  assert.equal(q.level,0)
})
test('light graphics draw thirty times a second on any screen',()=>{
  const q=new Quality(shelf(JSON.stringify({level:1,at:Date.now()})))
  for(const hz of [60,90,120]){
    let last=0,drawn=0
    for(let i=1;i<=hz;i++)if(q.due(i*1000/hz-last)){drawn++;last=i*1000/hz}
    assert.equal(drawn,30)
  }
})
test('a damaged or missing save starts with all the detail',()=>{
  for(const saved of [undefined,'x','null','{"level":9,"at":1}'])assert.equal(new Quality(shelf(saved)).level,0)
  assert.equal(new Quality({getItem(){throw Error()}}).level,0)
  assert.equal(levels.length,3)
})
