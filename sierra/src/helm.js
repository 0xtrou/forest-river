import * as T from 'three'

// Physical helm in the cabin. The plotter reads the same reach as the chart.
import {shore} from './passage.js'
export function helm(boat,ctx){
 const rubber=new T.MeshStandardMaterial({color:0x172126,roughness:.58})
 const metal=new T.MeshStandardMaterial({color:0xb5c2c5,metalness:.47,roughness:.34})
 function mount(parent,g,m,x,y,z){
  const part=new T.Mesh(g,m)
  part.position.set(x,y,z)
  parent.add(part)
  return part
 }
 const wheel=new T.Group()
 wheel.position.set(-.51,.592,.285)
 wheel.rotation.x=.42
 boat.add(wheel)
 mount(wheel,new T.TorusGeometry(.166,.014,ctx.low?8:16,ctx.low?40:80),rubber,0,0,0)
 mount(wheel,new T.CylinderGeometry(.045,.038,.15,ctx.low?16:36),metal,0,0,.048).rotation.x=Math.PI/2
 const spoke=new T.BoxGeometry(.155,.014,.014)
 for(let i=0;i<3;i++){
  const a=Math.PI*(i*2/3+.5)
  mount(wheel,spoke,metal,.09*Math.cos(a),.09*Math.sin(a),0).rotation.z=a
 }
 const lever=mount(boat,new T.BoxGeometry(.023,.156,.023),metal,-.787,.568,.37)
 mount(lever,new T.SphereGeometry(.035,ctx.low?12:28,ctx.low?8:18),rubber,0,.081,0)
 const canvas=document.createElement('canvas')
 canvas.width=384;canvas.height=192
 const c=canvas.getContext('2d')
 const texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace
 const panel=mount(boat,new T.BoxGeometry(.39,.209,.06),rubber,-.207,.702,.47)
 panel.rotation.x=.28
 mount(panel,new T.PlaneGeometry(.357,.175),new T.MeshBasicMaterial({map:texture,toneMapped:false}),0,0,-.031).rotation.y=Math.PI
 let previous=-1
 return (steer,speed,time)=>{
  wheel.rotation.z=-steer*1.26
  lever.rotation.x=.6*speed/12
  const tick=Math.floor(time*8)
  if(tick===previous)return
  previous=tick
  const d=ctx.game.distance
  c.fillStyle='#102634';c.fillRect(0,0,384,192)
  c.fillStyle='#96cec3';c.beginPath()
  for(const side of [1,-1])for(let j=0;j<=48;j++){
   const y=side===1?j*4:192-j*4
   c.lineTo(105-1.8*shore(d+(192-y)*.46,side),y)
  }
  c.fill()
  const x=105-1.8*boat.position.x
  c.fillStyle='#d44020';c.beginPath();c.moveTo(x,153);c.lineTo(x-9,180);c.lineTo(x+9,180);c.fill()
  c.fillStyle='#fff';c.font='bold 42px monospace';c.fillText((speed*1.944).toFixed(1),225,73)
  c.font='24px monospace';c.fillText('KNOTS',225,109);c.fillText(Math.floor(d)+' m',225,156)
  texture.needsUpdate=true
 }
}
