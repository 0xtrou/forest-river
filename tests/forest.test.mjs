import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {passage} from '../sierra/src/passage.js'

test('recycled banks restore canopy counts after passing a clearing',t=>{
 t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
 const group=new T.Group()
 for(const name of ['harbor','peaks']){
  const part=new T.Group()
  part.name=name
  group.add(part)
 }
 const river=passage({scene:new T.Scene(),landscape:{group,maps:{moraine:{value:null},granite:{value:null}}}})
 const counts=d=>{
  river.update(d)
  const trees=[]
  river.group.traverse(mesh=>{
   if(!mesh.isInstancedMesh||!mesh.geometry.attributes.flutter)return
   assert.ok(mesh.count<=mesh.instanceMatrix.count)
   assert.equal(mesh.customDepthMaterial.onBeforeCompile,mesh.material.onBeforeCompile)
   trees.push(mesh.count)
  })
  return trees
 }
 const first=counts(0)
 assert.equal(first.length,60)
 assert.notDeepEqual(counts(480),first)
 assert.deepEqual(counts(0),first)
})
