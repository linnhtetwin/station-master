import test from 'node:test'
import assert from 'node:assert/strict'
import {Network,Traffic,longest,location,roadside,sample} from '../src/network.js'
import {junction,pass} from '../src/layouts.js'

for(const [name,make] of Object.entries({junction,pass})){
  test(name+' saves, loads and places every train in full',()=>{
    const net=make(),sim=new Traffic(net)
    assert.deepEqual(Network.read(net.serialize()).engines,net.engines)
    assert.equal(sim.crowded(),false)
    assert.equal(sim.trains.length,6)
    for(const train of sim.trains){
      assert.ok(train.cars.length<=longest)
      assert.equal(train.cars.length,net.engines.get(train.at)?.cars.length??train.cars.length)
    }
    const placed=sim.trains.reduce((n,t)=>n+t.cars.length,0)
    assert.equal(placed,[...net.engines.values()].reduce((n,e)=>n+e.cars.length,0))
    for(const id of net.signals.keys()){
      const post=roadside(net,id)
      for(const other of net.links.keys())if(Math.abs(location(other)[2]-location(id)[2])<1)for(const n of net.neighbors(other)){
        const [x,z]=sample(net,other,n,.5)
        assert.ok(Math.hypot(post.x-x,post.z-z)>.5)
      }
    }
  })
  test(name+' keeps every train running while its switches change',()=>{
    const net=make()
    const points=[...net.points.keys()]
    const sim=new Traffic(net,true)
    let seed=5
    const random=n=>(seed=seed*16807%2147483647)%n
    const still=sim.trains.map(()=>0)
    for(let i=0;i<30*400;i++){
      if(i%240===0){
        net.turn(points[random(points.length)])
      }
      sim.tick(1/30)
      assert.ok(!sim.crash)
      sim.trains.forEach((t,j)=>{
        still[j]=t.moving?0:still[j]+1/30
        assert.ok(still[j]<40,'train '+j+' is stuck')
        assert.ok(!t.backward,'trains keep going forwards')
      })
    }
  })
}
