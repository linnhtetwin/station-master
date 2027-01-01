import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {cell,Network,Traffic,vehicles} from '../src/network.js'
import {Ride} from '../src/ride.js'

function journey(view,check){
  const net=new Network()
  net.lay(cell(1,2),cell(6,2))
  net.lay(cell(6,2),cell(9,5))
  net.lay(cell(9,5),cell(9,9))
  net.train(cell(6,2),0)
  net.engines.get(cell(6,2)).cars=[0,1,2]
  const sim=new Traffic(net),ride=new Ride()
  ride.look(view)
  let turns=0,old=null
  for(let i=0;i<60*50;i++){
    const [train]=sim.trains,was=train.backward
    sim.tick(1/60)
    if(was!==train.backward)turns++
    const places=vehicles(net,train)
    ride.update(places,train.backward,1/60,1366,768)
    const at=ride.camera.position.clone()
    assert.ok(at.toArray().every(Number.isFinite))
    check(ride,at,old,train.backward?places.at(-1):places[0],train.backward?places.at(-2):places[1],was!==train.backward)
    old=at
  }
  assert.ok(turns>2)
}
test('follow view glides behind the train, even when it backs out of a dead end',()=>{
  journey('follow',(ride,at,old)=>{
    if(old)assert.ok(at.distanceTo(old)<.36)
    assert.ok(at.y>.8)
  })
})
test('cab view stays at the leading end and faces away from the rest of the train',()=>{
  journey('cab',(ride,at,old,lead,second)=>{
    assert.ok(Math.hypot(at.x-lead.x,at.z-lead.z)<.9)
    const look=ride.camera.getWorldDirection(new Vector3())
    assert.ok(look.x*(second.x-lead.x)+look.z*(second.z-lead.z)<0)
  })
})
test('follow view ducks under a bridge and rises again',()=>{
  const ride=new Ride(),go=(z,roofs)=>{for(let i=0;i<120;i++)ride.update([{x:0,z,y:0,angle:0}],false,1/60,1000,600,roofs);return ride.camera.position.y}
  assert.ok(go(0,[])>2)
  assert.ok(go(0,[[0,-2,1.95]])<1.4)
  assert.ok(go(0,[[6,-2,1.95]])>2)
})
test('points behind the camera are hidden and the point ahead is on screen',()=>{
  const ride=new Ride()
  ride.update([{x:0,z:0,angle:0}],false,0,1000,600)
  assert.equal(ride.project(0,0,-20,1000,600),null)
  const p=ride.project(0,.7,.9,1000,600)
  assert.ok(Math.abs(p.x-500)<1&&Math.abs(p.y-300)<1)
})
