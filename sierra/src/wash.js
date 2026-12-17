import * as T from 'three'

// Three channels across the aft deck. R stores standing water, G the residual film.
export function deckWash(){
 const data=new Uint8Array(3*9*4),depth=new Float32Array(27),film=new Float32Array(27)
 const map=new T.DataTexture(data,3,9)
 map.magFilter=map.minFilter=T.LinearFilter
 map.needsUpdate=true
 const geometry=new T.PlaneGeometry(1.76,2.24,2,8).rotateX(-Math.PI/2)
 for(let i=0;i<27;i++)geometry.attributes.uv.setY(i,(Math.floor(i/3)+.5)/9)
 const sheet=new T.Mesh(geometry,new T.MeshStandardMaterial({
  color:0x69969b,roughness:.09,transparent:true,opacity:.54,depthWrite:false,alphaMap:map
 }))
 sheet.position.z=-1.43
 sheet.receiveShadow=true
 const point=new T.Vector3()
 function update(boat,surface,dt,rain=0){
  if(!dt)return
  const step=Math.min(.05,dt)
  for(let i=26;i>=0;i--){
   const x=i%3-1,row=Math.floor(i/3)
   let head=0
   if(!row||x&&row%3===0){
    point.set(x*(row?1.1:.82),row?.45:.14,-2.55+row*.28).applyQuaternion(boat.quaternion).add(boat.position)
    head=Math.max(0,surface(point.x,point.z,0)-point.y)
   }
   const feed=row?depth[i-3]*Math.max(0,1+7*boat.rotation.x):0
   const downhill=x?depth[i-x]*Math.max(0,-x*boat.rotation.z*6):.5*(depth[i-1]+depth[i+1])
   depth[i]=Math.min(.09,Math.max(0,depth[i]+step*(3*head+4*feed+2*downhill-6.6*depth[i]-.0006)))
   film[i]=Math.min(1,Math.max(film[i]-step*.041,depth[i]*520,film[i]+step*(rain*.65-.041)))
   data[i*4]=Math.min(255,depth[i]*5500)
   data[i*4+1]=film[i]*255
   geometry.attributes.position.setY(i,.106+depth[i])
  }
  sheet.visible=depth.some(h=>h>.009)
  if(sheet.visible){
   geometry.attributes.position.needsUpdate=true
   geometry.computeVertexNormals()
  }
  map.needsUpdate=true
 }
 return {map,update,sheet}
}
