import test from 'node:test'
import assert from 'node:assert/strict'
import {cell,Network,Traffic,vehicles,rearEngine,innerEngine,carriages,roster,gap} from '../src/network.js'

function queue(){
  const net=new Network()
  net.lay(cell(1,7),cell(19,7))
  for(const [x,kind] of [[6,8],[7,13],[8,13],[9,13]])net.engines.set(cell(x,7),{kind,next:cell(x-1,7),cars:[]})
  return net
}
test('a queue of separate engines joins into one train without gaps',()=>{
  const net=queue()
  let id=cell(6,7)
  while(net.neighbor(id)!==null)id=net.join(id)
  assert.equal(net.engines.size,1)
  assert.equal(id,cell(6,7))
  assert.equal(net.engines.get(id).cars.length,3)
  const list=vehicles(net,new Traffic(net).trains[0])
  list.slice(1).forEach((p,i)=>assert.ok(Math.abs(p.x-list[i].x-gap)<.01))
  assert.deepEqual(Network.read(net.serialize()).engines,net.engines)
})
test('joining from the back keeps the front train in front and its carriages in order',()=>{
  const net=new Network()
  net.lay(cell(1,7),cell(19,7))
  net.engines.set(cell(5,7),{kind:0,next:cell(4,7),cars:[2]})
  net.engines.set(cell(8,7),{kind:1,next:cell(7,7),cars:[0,1]})
  assert.equal(net.join(cell(8,7)),cell(5,7))
  assert.deepEqual([...net.engines],[[cell(5,7),{kind:0,next:cell(4,7),cars:[2,innerEngine+1,0,1]}]])
})
test('trains on a parallel line or far away do not join',()=>{
  const net=new Network()
  net.lay(cell(1,7),cell(19,7))
  net.lay(cell(1,8),cell(19,8))
  for(const id of [cell(5,7),cell(12,7),cell(5,8)])net.train(id,0)
  assert.equal(net.neighbor(cell(5,7)),null)
  assert.equal(net.join(cell(5,7)),null)
})
test('engine indexes point at the matching models',()=>{
  roster.forEach(([name],i)=>{
    assert.equal(carriages[rearEngine+i][0],name)
    assert.equal(carriages[rearEngine+i][2],true)
    assert.equal(carriages[innerEngine+i][0],name)
    assert.ok(!carriages[innerEngine+i][2])
  })
})
