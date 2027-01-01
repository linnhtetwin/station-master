import test from 'node:test'
import assert from 'node:assert/strict'
import {Stand} from '../src/stand.js'
import {platformZ,floorY,standing} from '../src/station.js'

test('each platform view faces its own track and its waiting passengers',()=>{
  for(let p=0;p<platformZ.length;p++)for(const [w,h] of [[1366,535],[390,370],[844,235]]){
    const s=new Stand(p)
    s.aim(w,h)
    const train=s.project(0,.8,platformZ[p],w,h),people=s.project(0,floorY+.3,standing[p],w,h)
    for(const at of [train,people])assert.ok(at&&at.x>0&&at.x<w&&at.y>0&&at.y<h,'platform '+(p+1)+' at '+w)
  }
})

test('looking around turns the camera on the spot and centring restores it',()=>{
  const s=new Stand(0),from=s.camera.position.clone()
  s.aim(800,400)
  const before=s.project(0,.8,platformZ[0],800,400).x
  s.drag(60,0)
  s.aim(800,400)
  assert.ok(s.project(0,.8,platformZ[0],800,400).x>before)
  s.drag(600,-900)
  s.zoom(50)
  s.aim(800,400)
  assert.ok(s.camera.position.equals(from))
  s.reset()
  s.aim(800,400)
  assert.equal(s.project(0,.8,platformZ[0],800,400).x,before)
})
