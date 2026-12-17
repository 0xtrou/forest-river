import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
test('animated river shadows share the visible material pose and shader variant',async()=>{
 const {poseShadow}=await import('../sierra/src/tripo.js')
 const mesh=new T.Mesh()
 const clock={value:1}
 mesh.material.onBeforeCompile=shader=>{shader.uniforms.riverTime=clock}
 mesh.material.customProgramCacheKey=()=>'mallard'
 poseShadow(mesh)
 const shader={uniforms:{}}
 mesh.customDepthMaterial.onBeforeCompile(shader)
 clock.value=2
 assert.equal(shader.uniforms.riverTime.value,2)
 assert.equal(mesh.customDepthMaterial.customProgramCacheKey(),'mallard')
 assert.equal(mesh.customDepthMaterial.depthPacking,T.RGBADepthPacking)
})
