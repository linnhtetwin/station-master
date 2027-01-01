import test from 'node:test'
import assert from 'node:assert/strict'
import {cell,Network,Traffic} from '../src/network.js'
import {example,mountain} from './fixtures.js'
import {junction,pass} from './fixtures.js'

const at=cell(8,7),ring=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
const spot=i=>cell(8+ring[i][0],7+ring[i][1])
const build=legs=>{
  const net=new Network()
  legs.forEach(i=>net.connect(at,spot(i)))
  return net
}
test('any three tracks give a switch with exactly two directions',()=>{
  for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let c=0;c<8;c++){
    if(a===b||b===c||a===c)continue
    const net=build([a,b,c]),seen=new Set()
    for(let i=0;i<6;i++){
      seen.add(net.points.get(at))
      const stem=net.stem(at)
      assert.notEqual(net.points.get(at),stem)
      assert.equal(net.exit(at,stem),net.points.get(at))
      net.turn(at)
    }
    assert.equal(seen.size,2,[a,b,c].join())
  }
})
test('a diagonal branch switches between straight on and the branch, and joins forwards',()=>{
  const net=build([4,0,7])
  for(let i=0;i<2;i++){
    assert.ok([spot(0),spot(7)].includes(net.exit(at,spot(4))))
    assert.equal(net.exit(at,spot(0)),spot(4))
    assert.equal(net.exit(at,spot(7)),spot(4))
    net.turn(at)
  }
})
test('trains from both sides can turn into a right-angled branch',()=>{
  const net=build([4,0,2])
  assert.equal(net.points.get(at),spot(2))
  assert.equal(net.exit(at,spot(4)),spot(2))
  assert.equal(net.exit(at,spot(0)),spot(2))
  net.turn(at)
  assert.equal(net.exit(at,spot(4)),spot(0))
  assert.equal(net.exit(at,spot(0)),spot(4))
})
test('straight crossings have no switch until a track is removed',()=>{
  for(const legs of [[0,4,2,6],[1,5,3,7],[0,4,1,5]]){
    const net=build(legs)
    assert.equal(net.points.size,0)
    for(const i of legs)assert.equal(net.exit(at,spot(i)),spot((i+4)%8))
    net.erase(spot(legs[3]))
    assert.equal(net.points.size,1)
    assert.equal(net.exits(at).length,2)
  }
})
test('older layouts load even when an arrow pointed back along the entry track',()=>{
  const net=build([4,0,7]),data=JSON.parse(net.serialize())
  data.points=[[at,spot(4)]]
  assert.equal(Network.read(JSON.stringify(data)).points.get(at),spot(0))
  const cross=JSON.parse(build([0,4,2,6]).serialize())
  cross.points=[[at,spot(2)]]
  assert.equal(Network.read(JSON.stringify(cross)).points.size,0)
})
test('every switch in the built-in railways has two directions',()=>{
  for(const net of [example(),mountain(),junction(),pass()])for(const id of net.points.keys()){
    assert.equal(net.exits(id).length,2)
    assert.ok(net.exits(id).includes(net.points.get(id)))
  }
})
test('a train facing the single track of a switch starts that way',()=>{
  const net=new Network()
  net.lay(cell(1,7),cell(15,7))
  net.lay(cell(8,7),cell(12,3))
  net.engines.set(cell(8,7),{kind:0,next:cell(7,7),cars:[]})
  const sim=new Traffic(net)
  for(let i=0;i<60;i++)sim.tick(1/30)
  assert.ok(sim.trains[0].at%21<8)
})
