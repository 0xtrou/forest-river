import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {landmarks} from '../sierra/src/landmarks.js'
import {anchor,shore} from '../sierra/src/passage.js'

for(const [name,station] of [['Kraken',269],['River dragon',514],['River guardian',788]]){
 test(name+' displaces water without duplicate hits while paused',()=>{
  const group=new T.Group(),waves=[],hits=[]
  const update=landmarks(group,{sim:{disturb:(...hit)=>waves.push(hit)},water:{splash:(...hit)=>hits.push(hit),stir(){}}},anchor,shore)
  update(station-22,1)
  const model=group.getObjectByName(name)
  assert.ok(model.visible)
  update(station-22,1)
  assert.equal(waves.length,1)
  assert.equal(hits.length,1)
  assert.ok(waves[0].every(Number.isFinite))
  update(station-22,1.3)
  assert.equal(waves.length,2)
  update(station,2)
  assert.equal(model.visible,false)
 })
}

test('animals roam inside their clearing and pause with the world clock',()=>{
 const group=new T.Group()
 const update=landmarks(group,{},anchor,shore,()=>[52,112,345],47)
 const bear=group.getObjectByName('Brown bear')
 const zs=new Set()
 for(let i=0;i<300;i++){
  update(5,i/10)
  assert.ok(Math.abs(bear.position.z-anchor-47)<=6.001)
  zs.add(bear.position.z)
 }
 assert.ok(zs.size>20)
 const pos=bear.position.clone()
 update(5,29.9)
 assert.deepEqual(bear.position,pos)
})
