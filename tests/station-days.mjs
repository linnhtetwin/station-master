import test from 'node:test'
import assert from 'node:assert/strict'
import {Station} from '../src/station.js'
import {run,apart,master,sensible} from './station-helpers.mjs'

export const calm=(from,to)=>test('days '+from+' to '+to+' can be finished without a delay',()=>{
  for(let day=from;day<=to;day++){
    const g=new Station(day),play=master(g,sensible(g))
    g.announce(g.trains[0],sensible(g)(g.trains[0]))
    run(g,600,()=>{play();if(Math.round(g.elapsed*60)%6===0)apart(g)})
    assert.deepEqual([day,g.end,g.lives,g.departed],[day,'won',3,g.goal])
  }
})

export const careless=(from,to)=>test('random platform choices never let trains touch on days '+from+' to '+to,()=>{
  let seed=5+from
  const any=()=>(seed=seed*16807%2147483647)%4
  for(let day=from;day<=to;day++){
    const g=new Station(day),play=master(g,any)
    g.lives=99
    g.announce(g.trains[0],any())
    run(g,900,()=>{play();if(Math.round(g.elapsed*60)%6===0)apart(g)})
    assert.equal(g.end,'won')
  }
})
