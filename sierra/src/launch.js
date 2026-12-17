import {deckWash} from './wash.js'
import {helm} from './helm.js'
import * as T from 'three'
import {loadSculpture} from './tripo.js'

export function buildLaunch(ctx){
 const wash=deckWash(),clock={value:0}
 const boat=new T.Group(),head=new T.Object3D()
 boat.name='Cascadia · fishing pilothouse'
 head.position.set(-.46,1.025,-.14)
 boat.add(head,wash.sheet)
 loadSculpture(ctx,'pilothouse',6.7,Math.PI/2,(hull,size)=>{
  hull.scale.x*=2.45/size.x
  hull.position.y=-.62
  // Tripo bakes opaque glass into the unified cabin mesh. Open the panes
  // in boat coordinates, keeping the roof and vertical window frames.
  hull.updateMatrixWorld(true)
  hull.traverse(mesh=>{
   if(!mesh.isMesh)return
   const local=mesh.matrixWorld.clone()
   mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.washMap={value:wash.map}
    shader.uniforms.washTime=clock
    shader.uniforms.toHull={value:local}
    shader.vertexShader='uniform mat4 toHull; varying vec3 cabin;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     cabin=(toHull*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader='uniform sampler2D washMap; uniform float washTime; varying vec3 cabin;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
     #include <clipping_planes_fragment>
     float x=abs(cabin.x);
     bool front=cabin.z>-.25 && cabin.z<1.84 && x>.035 && x<.91;
     bool side=x>.78 && cabin.z>-.47 && cabin.z<1.12 && abs(cabin.z-.38)>.032;
     if(cabin.y>.70 && cabin.y<1.29 && (front||side))discard;
    `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     vec2 uvWash=vec2(.5+cabin.x*.35,(cabin.z+2.69)/2.52);
     float ripple=sin(33.*cabin.z-6.*washTime+sin(17.*cabin.x+washTime));
     vec2 wash=texture2D(washMap,uvWash+vec2(0.,.018*ripple)).rg;
     float deck=(1.-smoothstep(.19,.29,cabin.y))*smoothstep(.04,.12,cabin.y)
       *(1.-smoothstep(.89,1.06,x))*smoothstep(-2.75,-2.54,cabin.z)*(1.-smoothstep(-.56,-.27,cabin.z));
     float pool=deck*smoothstep(.03,.24,wash.r);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.57,.69,.75),deck*wash.g);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.068,.21,.24),.43*pool);
     roughnessFactor=mix(roughnessFactor,.17,deck*wash.g);
    `).replace('#include <normal_fragment_maps>',`
     #include <normal_fragment_maps>
     normal=normalize(normal+pool*.087*vec3(ripple,cos(23.*cabin.x+washTime*4.),0.));
    `)
   }
  })
  boat.add(hull)
 })
 const instruments=ctx.assets?helm(boat,ctx):null
 let driver
 loadSculpture(ctx,'pilot',1.27,-Math.PI/2,pilot=>{
  driver=pilot
  driver.position.set(-.51,.012,.08)
  boat.add(driver)
 })
 function animate(steer,turn,speed,time,dt,surface){
  clock.value=time
  wash.update(boat,surface,dt,ctx.params?.storm)
  instruments?.(steer,speed,time)
  if(!driver)return
  driver.rotation.z=-.03*steer-.012*turn
  driver.rotation.x=.009*Math.sin(2*time)+.004*speed
  driver.traverse(m=>{if(m.isMesh)m.layers.mask=head.layers.mask})
 }
 return {boat,head,animate}
}
