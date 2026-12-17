import {poseShadow,creature} from './tripo.js'
import * as T from 'three'
import {level,noise} from './world.js'

// Keep the flock anchored to a stretch of bank as the water window moves.
export function mallards(group,ctx,anchor,shore,seed=0){
 const ducks=new T.InstancedMesh(new T.BufferGeometry(),new T.MeshStandardMaterial(),5)
 ducks.name='Mallards'
 group.add(ducks)
 const pose=new T.Object3D()
 const liftPhase=new T.InstancedBufferAttribute(new Float32Array(5),1)
 creature(ctx,'mallard',1.04,Math.PI,`
   float span=max(0.,abs(position.x)-.075);
   float fold=1.-smoothstep(0.,.32,flight);
   float beat=sin(flight*32.)*1.03;
   transformed.x-=sign(position.x)*span*(1.-mix(cos(beat),.085,fold));
   transformed.y+=span*mix(sin(beat),-.18,fold);
   transformed.z-=span*.65*fold;
 `,(geometry,material)=>{
  geometry.translate(0,-.24,0)
  geometry.setAttribute('flight',liftPhase)
  const compile=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
   compile(shader)
   shader.vertexShader='attribute float flight;\n'+shader.vertexShader
  }
  ducks.geometry=geometry
  ducks.material=material
  poseShadow(ducks)
 })
 const probe={}
 let takeoff=null,last=0,reach
 return (d,time)=>{
  const n=Math.floor((d+70)/240)
  if(reach!==n||time<last||d===0)takeoff=null
  reach=n
  const side=noise(n,seed%251)>0?1:-1
  const station=n*240+43+32*noise(n,seed%239+5)
  const boat=ctx.game?.boat
  const dx=shore(station,side)-side*3.5-(boat?.position.x??0)
  const dz=station-d-2
  const speed=ctx.game?.speed??0
  const danger=6+Math.min(12,speed*1.2)
  if(takeoff===null&&time>last&&speed>2&&Math.hypot(dx,dz)<danger)takeoff=time
  last=time
  const flight=takeoff===null?0:time-takeoff
  ducks.visible=flight<16
  if(!ducks.visible)return
  for(let i=0;i<5;i++){
   const t=Math.max(0,flight-i*.12)
   const lift=Math.max(0,t-.56)
   const s=station-i*1.06+Math.sin(time*.42+i*.63)+t*3+5*(lift+Math.expm1(-lift))
   const z=anchor+s-d
   const x=shore(s,side)-side*(3+i%2+Math.sin(time*.63+i)*.47+Math.min(t,2))
   let y=level(anchor)
   if(!lift&&ctx.water&&z>175&&z<265){
    ctx.sim.sample(x,z,probe,true)
    y+=(probe.wave||0)+ctx.water.surfaceAt(x,z,probe)
   }
   pose.position.set(x,y+.074+17*(1-Math.exp(-lift*.22))**1.45,z)
   const heading=Math.atan2(shore(s+.5,side)-shore(s-.5,side),1)
   pose.rotation.y=T.MathUtils.lerp(side*(.24*Math.sin(time*.63+i)-.16),heading,T.MathUtils.smoothstep(t,0,.7))
   pose.rotation.x=-.24*T.MathUtils.smoothstep(t,0,.5)*Math.exp(-lift*.35)
   pose.updateMatrix()
   ducks.setMatrixAt(i,pose.matrix)
   liftPhase.setX(i,t)
  }
  liftPhase.needsUpdate=ducks.instanceMatrix.needsUpdate=true
  ducks.computeBoundingSphere()
 }
}

export function troutRuns(group,ctx,anchor,shore,seed=0){
 if(!ctx.aquatic)return ()=>{}
 function schoolMesh(species,count){
  const mesh=new T.InstancedMesh(new T.BufferGeometry(),new T.MeshStandardMaterial(),count)
  mesh.name=species
  group.add(mesh)
  creature(ctx,species,1,-Math.PI/2,`
   float u=.5-position.x;
   float phase=riverTime*${species==='minnow'?'16.':'9.'}+float(gl_InstanceID)*2.4;
   transformed.z+=.11*u*u*sin(phase-6.*u);
  `,(geometry,material,clock,size)=>{
   geometry.translate(0,-size.y*.5,0)
   mesh.geometry=geometry
   mesh.material=material
   poseShadow(mesh)
   mesh.userData.clock=clock
  })
  return mesh
 }
 const small=schoolMesh('minnow',44),large=schoolMesh('sturgeon',4)
 const body=new T.Object3D()
 return (d,time)=>{
  const boat=ctx.game?.boat.position
  for(let i=0;i<48;i++){
   const school=Math.floor(i/12)
   const reach=Math.round((d+16-school*21-13)/84)
   const centre=school*21+13+84*reach+7*noise(reach,seed%233+school)
   const side=noise(reach+17,seed%197+school)>0?1:-1
   const a=time*.61+school*2+i*.12
   const s=centre+3.7*Math.sin(a)+(i%12)*.31
   const z=anchor+s-d
   const x=shore(s,side)-side*(6+1.5*Math.cos(a)+1.5*Math.sin(i*37))
   const flee=boat?1-T.MathUtils.smoothstep(Math.hypot(x-boat.x,z-boat.z),1,7):0
   const size=i%12?.125+.019*(i%7):1.65
   body.position.set(x,level(anchor)-.24-size*.3-.09*Math.sin(a)-.82*flee,z)
   body.rotation.y=Math.atan2(-3.7*Math.cos(a),side*1.5*Math.sin(a))
   body.scale.setScalar(size)
   body.updateMatrix()
   if(i%12)small.setMatrixAt(i-school-1,body.matrix)
   else large.setMatrixAt(school,body.matrix)
  }
  for(const mesh of [small,large]){
   if(mesh.userData.clock)mesh.userData.clock.value=time
   mesh.instanceMatrix.needsUpdate=true
   mesh.computeBoundingSphere()
  }
 }
}
