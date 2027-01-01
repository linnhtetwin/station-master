import test from 'node:test'
import assert from 'node:assert/strict'
import {atmosphere,skies,covered,savedSky,saveSky} from '../src/weather.js'
import {Station} from '../src/station.js'

const at=(day,elapsed,choice)=>{const g=new Station(day);g.elapsed=elapsed;return atmosphere(g,choice)}

test('days take turns with sun, dusk, rain and a wet evening',()=>{
  for(const t of [0,60,200])assert.deepEqual(at(1,t),{dark:0,rain:0})
  assert.ok(at(2,120).dark>at(2,0).dark)
  assert.equal(at(2,60).rain,0)
  assert.ok(at(3,20).rain>.9&&at(3,20).dark===0)
  assert.ok(at(4,20).rain>.9&&at(4,160).dark>.8)
  for(let day=1;day<9;day++)for(let t=0;t<400;t+=7)for(const v of Object.values(at(day,t)))assert.ok(v>=0&&v<=1)
})

test('a chosen sky is used every day and the choice is remembered',()=>{
  assert.deepEqual(at(2,99,'clear'),{dark:0,rain:0})
  assert.ok(at(1,0,'storm').dark>.8&&at(1,0,'storm').rain===1)
  const items={}
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>items[k]??null,setItem(k,v){items[k]=v}}})
  assert.equal(savedSky(),'auto')
  for(const name of Object.keys(skies)){saveSky(name);assert.equal(savedSky(),name)}
  saveSky('toString')
  assert.equal(savedSky(),'auto')
})

test('canopies keep the platform dry and evening shifts open later',()=>{
  assert.ok(covered(-3,-6)&&!covered(0,-5.5)&&!covered(0,1))
  assert.equal(new Station(1).time(0),'08:00')
  assert.equal(new Station(2).time(60),'18:00')
})
