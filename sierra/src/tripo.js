import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'

// Studio exports are centred on the origin. Fit the decoded bounds, including
// quantization transforms, before placing the model in river metres.
export function loadSculpture(ctx,name,length,yaw,ready){
 if(!ctx.assets)return
 const loader=new GLTFLoader(ctx.assets).setMeshoptDecoder(MeshoptDecoder)
 loader.load(new URL(`./models/${name}.glb`,import.meta.url).href,({scene})=>{
  const pivot=new T.Group()
  pivot.name=name
  pivot.add(scene)
  scene.rotation.y=yaw
  const bounds=new T.Box3().setFromObject(scene,true)
  const size=bounds.getSize(new T.Vector3())
  const scale=length/Math.max(size.x,size.y,size.z)
  scene.position.sub(bounds.getCenter(new T.Vector3()))
  scene.position.y=-bounds.min.y
  pivot.scale.setScalar(scale)
  scene.traverse(m=>{
   if(m.isMesh)m.castShadow=m.receiveShadow=true
  })
  ready(pivot,size.multiplyScalar(scale))
 })
}

// Decode quantized positions once so movement is expressed in metres.
// Each optimized animal has one primitive shared by all instances.
export function creature(ctx,name,length,yaw,deform,ready){
 loadSculpture(ctx,name,length,yaw,(root,size)=>{
  root.updateMatrixWorld(true)
  const source=root.getObjectByProperty('isMesh',true)
  const geometry=source.geometry
  for(const key of ['position','normal','tangent']){
   const attr=geometry.getAttribute(key)
   if(!attr)continue
   const data=new Float32Array(attr.itemSize*attr.count)
   for(let i=0;i<attr.count;i++){
    data[i*attr.itemSize]=attr.getX(i)
    data[i*attr.itemSize+1]=attr.getY(i)
    data[i*attr.itemSize+2]=attr.getZ(i)
    if(attr.itemSize===4)data[i*4+3]=attr.getW(i)
   }
   geometry.setAttribute(key,new T.BufferAttribute(data,attr.itemSize))
  }
  geometry.applyMatrix4(source.matrixWorld)
  geometry.computeBoundingSphere()
  const clock={value:0},material=source.material
  material.customProgramCacheKey=()=>name
  material.onBeforeCompile=shader=>{
   shader.uniforms.riverTime=clock
   shader.vertexShader='uniform float riverTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+deform)
  }
  ready(geometry,material,clock,size)
 })
}

// The sun renders a separate depth pass. Reuse the same pose and clock.
export function poseShadow(mesh){
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 depth.onBeforeCompile=mesh.material.onBeforeCompile
 depth.customProgramCacheKey=mesh.material.customProgramCacheKey
 mesh.customDepthMaterial=depth
}
