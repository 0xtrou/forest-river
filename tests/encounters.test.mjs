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
