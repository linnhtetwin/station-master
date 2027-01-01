import test from 'node:test'
import assert from 'node:assert/strict'
import {savedDay,saveDay} from '../src/progress.js'

const storage=(items={})=>({getItem:k=>items[k]??null,setItem(k,v){items[k]=String(v)}})
const use=value=>Object.defineProperty(globalThis,'localStorage',{configurable:true,...value})

test('the day is remembered, and damaged or missing saves open day 1',()=>{
  use({value:storage()})
  assert.equal(savedDay(),1)
  assert.equal(saveDay(4),true)
  assert.equal(savedDay(),4)
  for(const bad of ['','banana','-2','2.5','0','1e9','NaN']){
    saveDay(bad)
    assert.equal(savedDay(),1,bad)
  }
})

test('the game still opens when the browser blocks storage',()=>{
  use({get(){throw Error('blocked')}})
  assert.equal(savedDay(),1)
  assert.equal(saveDay(3),false)
})
