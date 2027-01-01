import test from 'node:test'
import assert from 'node:assert/strict'
import {sign} from '../src/signs.js'
import {Station,timeOfDay,places} from '../src/station.js'

test('platform signs follow announcements, arrivals, expresses and closures',()=>{
  const g=new Station(),t=g.trains[0],fast=g.trains.find(t=>t.express)
  g.surprises=[]
  assert.equal(sign(g,1)[2],'No train due')
  g.announce(t,1)
  assert.deepEqual(sign(g,1).slice(1),[places[t.to].name,'Due '+timeOfDay(t.due)])
  g.admit(t.dir)
  for(let i=0;i<60*10;i++)g.tick(1/60)
  assert.equal(sign(g,1)[2],'Leaves '+timeOfDay(t.leaves))
  g.announce(fast,2)
  assert.match(sign(g,2)[2],/Express/)
  g.close('ducks')
  assert.equal(sign(g,g.closure.platform)[1],'Closed')
})

test('station time starts at eight and two seconds make a minute',()=>{
  assert.deepEqual([0,2,119,120].map(s=>timeOfDay(s)),['08:00','08:01','08:59','09:00'])
})
