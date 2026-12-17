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
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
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

test('upland forest and exposed hills occur on both banks',async()=>{
 const {ridgeCover}=await import('../sierra/src/passage.js')
 for(const side of [-1,1]){
  const samples=Array.from({length:96},(_,i)=>ridgeCover(i*10,45,side))
  assert.ok(samples.filter(v=>v===0).length>10)
  assert.ok(samples.filter(v=>v===1).length>10)
 }
})

test('the four habitats can select every Tripo tree',async()=>{
 const {stand}=await import('../sierra/src/rainforest.js')
 const {readdir}=await import('node:fs/promises')
 const files=(await readdir(new URL('../sierra/src/rainforest/',import.meta.url))).filter(f=>f.endsWith('.glb')).sort()
 assert.equal(files.length,21)
 const ids=new Set(),heights=new Set()
 for(let i=0;i<500;i++)for(const side of [-1,1]){
  for(const tree of stand(i,side,files.length)){
   ids.add(tree.id)
   heights.add(tree.height)
   assert.equal(files[tree.id],'tree-'+String(tree.id+1).padStart(3,'0')+'.glb')
  }
 }
 assert.equal(ids.size,files.length)
 assert.ok(Math.min(...heights)<2&&Math.max(...heights)>=20)
})
