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
   if(mesh.geometry instanceof T.PlaneGeometry&&mesh.material.isMeshStandardMaterial){
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
   }
   if(!mesh.isInstancedMesh)return
   assert.ok(mesh.material.isMaterial)
   assert.ok(mesh.instanceMatrix.count>0)
   assert.ok(mesh.count<=mesh.instanceMatrix.count)
   assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
   if(!mesh.geometry.attributes.flutter)return
   const compile=material=>{
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:T.ShaderLib.lambert.fragmentShader}
    material.onBeforeCompile(shader)
    return shader
   }
   const visible=compile(mesh.material),shadow=compile(mesh.customDepthMaterial)
   assert.equal(visible.vertexShader,shadow.vertexShader)
   assert.equal(visible.uniforms.breeze,shadow.uniforms.breeze)
   assert.match(visible.fragmentShader,/float through=/)
   assert.doesNotMatch(shadow.fragmentShader,/float through=/)
   trees.push(mesh.count)
  })
  return trees
 }
 const first=counts(0)
 assert.equal(first.length,60)
 assert.notDeepEqual(counts(480),first)
 assert.deepEqual(counts(0),first)
 const layers=river.group.children.filter(m=>m.userData.mist)
 assert.equal(layers.length,6)
 for(const d of [49,88]){
  river.update(d-.001,2)
  const before=layers.map(m=>m.userData.mist.y).sort()
  river.update(d+.001,2)
  const after=layers.map(m=>m.userData.mist.y).sort()
  assert.ok(after.every((a,i)=>Math.abs(a-before[i])<.0001))
  const drift=layers[0].userData.mist.x
  river.update(d+.001,2)
  assert.equal(layers[0].userData.mist.x,drift)
  river.update(d+.001,3)
  assert.ok(layers[0].userData.mist.x>drift)
 }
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

test('clouds affect illumination without relocating the river sun',async()=>{
 const {setSunDirection}=await import('../sierra/src/solar.js')
 const ctx={game:{active:true,launch:true,lake:true},params:{}}
 for(const weather of ['morning','noon','dusk']){
  ctx.params={weather,noon:weather==='noon',warm:weather==='dusk',storm:0}
  const sun=new T.Vector3()
  setSunDirection(sun,ctx)
  assert.ok(Math.abs(sun.length()-1)<1e-6)
  ctx.params.storm=.9
  assert.equal(setSunDirection(sun,ctx),false)
 }
})

test('tree springs preserve motion across frame rates, pause and settle',async()=>{
 const {windSpring}=await import('../sierra/src/passage.js')
 for(const config of [[2.8,3.4],[6,10]]){
  const values=[30,60,120].map(fps=>{
   const spring=windSpring(...config)
   let x=0
   for(let i=0;i<fps;i++)x=spring(i<fps/2?1:-.4,1/fps)
   assert.ok(Math.abs(spring(0,0)-x)<1e-10)
   assert.ok(Math.abs(spring(0,10))<1e-8)
   return x
  })
  assert.ok(Math.max(...values)-Math.min(...values)<1e-10)
 }
})

test('near crowns have individual folded leaves with anchored bases',async()=>{
 const {riverTree}=await import('../sierra/src/forest.js')
 for(const kind of [1,3]){
  const near=riverTree(kind,true),far=riverTree(kind)
  assert.ok(near.index.count>far.index.count)
  assert.ok(near.attributes.flutter.array.every(f=>f<=0))
  const {flutter,billboard}=near.attributes
  const phases=new Set()
  for(let i=0;i<flutter.count;i++)if(flutter.getX(i)===-1){
   const phase=billboard.getX(i)
   phases.add(phase)
   for(let j=1;j<9;j++)assert.equal(billboard.getX(i+j),phase)
  }
  assert.ok(phases.size>20)
  const blades=flutter.array.filter(v=>v<0)
  assert.ok(blades.length>0)
  for(let i=0;i<blades.length;i+=9){
   assert.equal(blades[i],-1)
   assert.equal(blades[i+4],-2)
  }
 }
})

test('Tripo rebuild keeps grounded trunks and rejects disconnected crown fragments',async()=>{
 const {splitCrown}=await import('../sierra/src/forest.js')
 for(const low of [false,true])for(let id=0;id<21;id++){
  const wood=new T.BufferGeometry()
  wood.setAttribute('position',new T.Float32BufferAttribute([
    -.1,0,0,-.08,.7,0,-.14,0,0, .1,0,0,.08,.7,0,.14,0,0,
    .9,.08,0,.8,.09,0,.7,.8,0
  ],3))
  wood.setIndex([0,1,2,3,4,5,6,7,8])
  const crown=splitCrown(wood,id,low)
  assert.equal(wood.index.count,6)
  assert.ok(crown.attributes.position.array.every(Number.isFinite))
  const leaves=crown.attributes.flutter.array.filter(f=>f===-1).length
  assert.ok(crown.attributes.flutter.array.every(f=>f<=0))
  const palm=[3,4,11].includes(id%13)
  const expected=palm?(low?10:16)*9*(id===16?2:1):low?10*(18+6):19*(36+13)
  assert.equal(leaves,expected)
 }
})
