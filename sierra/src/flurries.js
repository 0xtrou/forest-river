import * as T from 'three'
import {level,rand} from './world.js'
import {discharge} from './pacific.js'

export function weatherEffects(ctx){
 const random=rand(1704)
 const geometry=new T.BufferGeometry()
 const count=ctx.low?3400:8500
 geometry.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from({length:count*3},random),3))
 const uniforms={tick:{value:0},drift:{value:0},floorY:{value:0},height:{value:0},travel:{value:0}}
 const snow=new T.Points(geometry,new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float tick,drift,floorY,height,travel;
   varying float opacity;
   void main(){
    float seed=fract(position.z*113.);
    vec3 span=vec3(34.,18.,34.);
    vec3 p=position*span;
    p.x+=drift*(.8+seed)+.34*sin(tick*1.5+position.z*47.);
    p.y-=tick*(.58+.96*seed);
    p.z+=.27*cos(position.x*128.+tick)-travel;
    p=mod(p-cameraPosition+span*.5,span)-span*.5;
    float r=length(p);
    opacity=(1.-smoothstep(9.,17.,r))*smoothstep(.2,1.,r)*smoothstep(0.,.28,p.y+cameraPosition.y-floorY);
    opacity*=smoothstep(0.,2.,9.-abs(p.y))*(.44+.48*seed);
    vec4 v=viewMatrix*vec4(p+cameraPosition,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(height*(.005+.014*seed)/max(.4,-v.z),1.3,13.);
   }`,
  fragmentShader:`
   varying float opacity;
   void main(){
    float a=1.-smoothstep(.09,.5,length(gl_PointCoord-.5));
    gl_FragColor=vec4(.81,.9,1.,a*opacity);
   }`
 }))
 snow.frustumCulled=false
 snow.renderOrder=22
 snow.name='Windborne snow'
 ctx.effects.group.add(snow)
 const sky=ctx.skyFlash
 let mode,start=0,last=-1
 return (dt,time)=>{
  const {params,camera,game}=ctx
  if(mode!==params.climate){
   mode=params.climate
   start=time
   last=-1
  }
  snow.visible=mode==='snow'&&!ctx.submerged&&params.view==='natural'
  if(snow.visible){
   uniforms.tick.value=time
   uniforms.drift.value+=dt*params.wind*2.3
   uniforms.travel.value=game.launch?game.distance:0
   uniforms.floorY.value=level(camera.position.z)
   uniforms.height.value=ctx.renderer.domElement.height
  }
  sky.value.z=0
  if(mode!=='cyclone'&&mode!=='squall')return
  const {phase,cell,distance,flash}=discharge(time-start)
  const angle=.86*Math.sin(5.6*cell+.43)
  sky.value.set(Math.sin(angle),Math.cos(angle),ctx.reducedMotion?0:flash)
  if(phase>=distance/343&&last!==cell){
   last=cell
   ctx.audio.thunder(distance,sky.value.x)
  }
 }
}
