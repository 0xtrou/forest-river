import {splitCrown} from './forest.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {rand} from './world.js'

// The second Tripo batch repeats the first eight species. The banks progress
// from flooded forest to alluvial floodplain, upland and estuary.
const zones=[[3,4,5,9],[0,1,5,9,12],[2,6,7,8,11],[3,4,9,10]]
const heights=[24,16,23,14,15,12,20,19,13,11,7,4,5]
export function stand(index,side,count){
 const zone=zones[Math.floor(((index%16)+16)%16/4)]
 const candidates=Array.from({length:count},(_,i)=>i).filter(i=>zone.includes(i%13))
 if(!candidates.length)return []
 const seed=index*2+(side>0?1:0)
 const random=rand(seed*1381+71)
 const picks=[]
 for(let i=0;i<Math.min(3,candidates.length);i++){
  const id=candidates.splice(Math.floor(random()*candidates.length),1)[0]
  const species=id%13
  const height=heights[species]*(i===0?1:i===1?.57:.24)
  picks.push({id,height,offset:species===10?1:height<6?3:6+random()*7})
 }
 return picks
}

export function rainforest(ctx,foliage,depth){
 if(!ctx.assets)return ()=>{}
 const urls=Object.values(import.meta.glob('./rainforest/*.glb',{eager:true,query:'?url',import:'default'}))
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const cache=new Map()
 function acquire(id){
  if(!cache.has(id)){
   const entry={refs:0}
   entry.pending=loader.loadAsync(urls[id]).then(({scene})=>{
    const mesh=scene.getObjectByProperty('isMesh',true)
    const box=new T.Box3().setFromObject(scene,true)
    const origin=box.getCenter(new T.Vector3())
    origin.y=box.min.y
    const scale=1/(box.max.y-box.min.y)
    const matrix=new T.Matrix4().makeScale(scale,scale,scale)
      .multiply(new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z)).multiply(mesh.matrixWorld)
    // Expand quantized attributes before transforming to river tree space.
    const wood=mesh.geometry
    for(const key of ['position','normal']){
     const attr=wood.attributes[key],data=new Float32Array(attr.count*3)
     const vertex=new T.Vector3()
     for(let i=0;i<attr.count;i++)vertex.fromBufferAttribute(attr,i).toArray(data,i*3)
     wood.setAttribute(key,new T.BufferAttribute(data,3))
    }
    wood.deleteAttribute('tangent')
    wood.applyMatrix4(matrix)
    mesh.material.onBeforeCompile=depth.onBeforeCompile
    const crown=splitCrown(wood,id,ctx.low)
    return {mesh,crown}
   })
   cache.set(id,entry)
  }
  const entry=cache.get(id)
  entry.refs++
  return entry
 }
 return (chunk,start,side,ground,shore,clear,cover)=>{
  for(const item of chunk.stand??[]){
   for(const batch of item.batches){chunk.root.remove(batch);batch.dispose()}
   if(--item.entry.refs===0){
    cache.delete(item.id)
    item.entry.pending.then(({mesh,crown})=>{
     crown.dispose()
     mesh.geometry.dispose()
     for(const t of new Set(Object.values(mesh.material)))if(t?.isTexture)t.dispose()
     mesh.material.dispose()
    },()=>{})
   }
  }
  const items=chunk.stand=[]
  for(const {id,height,offset} of stand(start/80,side,urls.length)){
   const random=rand(start+side*37+id*117)
   const poses=[]
   const count=height>=3&&height<10?10:6
   for(let j=0;j<count;j++){
    const z=80*(j+random())/count,d=start+z
    let r=offset+random()*4
    if(height>=10&&offset>=6&&j%2){
     const slope=23+random()*32
     if(cover(d,slope,side)>.65)r=slope
    }
    if(clear(d))continue
    const h=height*(.72+.47*random())
    const width=h*(.49+.24*random())
    if(height>=10)r=Math.max(r,width+4)
    const m=new T.Matrix4().makeRotationY(random()*Math.PI*2)
    m.scale(new T.Vector3(width,h,width*(.82+.32*random())))
    m.setPosition(shore(d,side)+side*r,ground(d,r)-h*.055,z)
    poses.push({m,tone:random()})
   }
   if(!poses.length)continue
   const entry=acquire(id),item={entry,id,batches:[]}
   items.push(item)
   entry.pending.then(({mesh,crown})=>{
    if(chunk.stand!==items)return
    for(const [geometry,material] of [[mesh.geometry,mesh.material],[crown,foliage]]){
     const batch=new T.InstancedMesh(geometry,material,poses.length)
     item.batches.push(batch)
     batch.name='Amazon '+(id+1)
     poses.forEach(({m,tone},i)=>{
      batch.setMatrixAt(i,m)
      batch.setColorAt(i,new T.Color(.65+.34*tone,.83+.15*tone,.86-.24*tone))
     })
     batch.customDepthMaterial=depth
     batch.castShadow=batch.receiveShadow=true
     chunk.root.add(batch)
    }
   }).catch(error=>console.warn('River tree unavailable',id+1,error))
  }
 }
}
