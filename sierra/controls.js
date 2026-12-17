import {cameraWheel} from './src/embed-input.js'

export function controls(canvas,stage,cast,pause,view){
 const {game}=stage.ctx
 const pointers=new Map()
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  for(const point of pointers.values())point.tap=false
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,tap:!pointers.size})
 }
 canvas.onpointermove=e=>{
  const p=pointers.get(e.pointerId)
  if(!p)return
  const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y
  if(Math.hypot(x-p.startX,y-p.startY)>5)p.tap=false
  if(game.active){
   if(pointers.size===1)game.orbit(dx,dy)
   else{
    const q=[...pointers.values()].find(point=>point!==p)
    const dist=(a,b)=>Math.max(1,Math.hypot(a-q.x,b-q.y))
    game.zoom(820*Math.log(dist(p.x,p.y)/dist(x,y)))
   }
  }else if(stage.story?.wide){
   stage.story.orbit-=dx*.005
   stage.story.distance=Math.min(1.4,Math.max(.68,stage.story.distance+dy*.005))
  }
  p.x=x;p.y=y
 }
 canvas.onlostpointercapture=e=>{
  pointers.delete(e.pointerId)
  if(!pointers.size)game.releaseOrbit()
 }
 canvas.onpointerup=e=>{
  if(!pointers.get(e.pointerId)?.tap)return
  const u=e.clientX/canvas.clientWidth,v=e.clientY/canvas.clientHeight
  if(stage.scene==='race')stage.story.nudge(u<.5?-1:1)
  else if(stage.scene==='drain')pause()
  else stage.ripple(u,v)
 }
 canvas.onwheel=e=>{
  if(!game.active)return
  e.preventDefault()
  game.zoom(cameraWheel(e))
 }
 window.addEventListener('keydown',e=>{
  if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('[role="slider"]'))return
  if(e.code==='KeyH')document.body.classList.toggle('clean')
  if(e.code==='KeyC')view()
  if(e.code==='Space'&&!e.target.closest?.('button,a,summary')){e.preventDefault();pause()}
  if(stage.scene==='cove'&&['KeyW','ArrowUp'].includes(e.code))cast()
  if(stage.scene==='race'&&['KeyA','ArrowLeft','KeyD','ArrowRight'].includes(e.code))
   stage.story.nudge(['KeyA','ArrowLeft'].includes(e.code)?-1:1)
 })
}
