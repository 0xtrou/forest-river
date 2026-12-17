import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Object3D} from 'three'
import {deckWash} from '../sierra/src/wash.js'

test('water crosses the low transom, spreads, drains and leaves a drying film',()=>{
 const boat=new Object3D(),wash=deckWash(),pixels=wash.map.image.data
 boat.position.y=.1
 const step=(frames,y)=>{for(let i=0;i<frames;i++)wash.update(boat,()=>y,.025)}
 step(20,.22)
 assert.ok(pixels.every(x=>!x))
 step(12,.36)
 assert.equal(wash.sheet.visible,true)
 assert.ok(pixels[4]>pixels[16]&&pixels[16]>0)
 step(160,0)
 assert.equal(wash.sheet.visible,false)
 assert.equal(pixels[4],0)
 assert.ok(pixels[5]>0)
 step(1100,0)
 assert.equal(pixels[5],0)
})
