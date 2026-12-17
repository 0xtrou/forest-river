import {helm} from './helm.js'
import * as T from 'three'
import {loadSculpture} from './tripo.js'

export function buildLaunch(ctx){
 const boat=new T.Group(),head=new T.Object3D()
 boat.name='Cascadia · fishing pilothouse'
 head.position.set(-.46,1.025,-.14)
 boat.add(head)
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
    shader.uniforms.toHull={value:local}
    shader.vertexShader='uniform mat4 toHull; varying vec3 cabin;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     cabin=(toHull*vec4(position,1.)).xyz;
    `)
    shader.fragmentShader='varying vec3 cabin;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
     #include <clipping_planes_fragment>
     float x=abs(cabin.x);
     bool front=cabin.z>-.25 && cabin.z<1.84 && x>.035 && x<.91;
     bool side=x>.78 && cabin.z>-.47 && cabin.z<1.12 && abs(cabin.z-.38)>.032;
     if(cabin.y>.70 && cabin.y<1.29 && (front||side))discard;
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
 function animate(steer,turn,speed,time){
  instruments?.(steer,speed,time)
  if(!driver)return
  driver.rotation.z=-.03*steer-.012*turn
  driver.rotation.x=.009*Math.sin(2*time)+.004*speed
  driver.traverse(m=>{if(m.isMesh)m.layers.mask=head.layers.mask})
 }
 return {boat,head,animate}
}
