import {climates} from './src/pacific.js'
import {Controller} from '../controller.jsx'
import {shore} from './src/passage.js'
import {controls} from './controls.js'
import React from 'react'
import {createRoot} from 'react-dom/client'
import {Button} from '@goozz-ui/ui/button'
import {Card} from '@goozz-ui/ui/card'
import {Slider} from '@goozz-ui/ui/slider'
import '@goozz-ui/ui/styles.css'
import {createSierra,scenes} from './src/sierra.js'
import './host.css'

const files=import.meta.glob('./terrain/*.webp',{eager:true,query:'?url',import:'default'})
globalThis.sierraMaps=Object.fromEntries(Object.entries(files).map(([path,url])=>[path.split('/').pop(),url]))
const canvas=document.createElement('canvas'),hud=document.createElement('div')
const guide=document.getElementById('guide')
document.body.replaceChildren(canvas,hud)
document.documentElement.dataset.material='glass'
document.documentElement.dataset.theme='dark'
const root=createRoot(hud)
let stage,error,progress=0,paused=false,sound=false
const names={cove:'Vịnh',cruise:'Ca nô',kayak:'Kayak',inlet:'Ghềnh',lake:'Hồ',drain:'Xả hồ',race:'Thuyền giấy'}
function render(){
 root.render(<>
  {!stage?<Card className="loading" role="status"><img src={import.meta.env.BASE_URL+'logo.webp'} alt="Forest River" style={{width:"65%",margin:"auto",display:"block"}}/>{error||'Đang tải · '+Math.round(progress*100)+'%'}
   {error&&<div ref={node=>{if(node)node.append(guide)}}/>}
   {error&&<Button onClick={()=>location.reload()}>Thử lại</Button>}</Card>:<Controls/>}

 </>)
}
function cast(){stage.cast();render()}
function view(){
 const {game}=stage.ctx
 if(game.active)game.setDeck(!game.deck)
 else if(stage.story)stage.story.wide=!stage.story.wide
 else stage.ctx.nav.go(stage.ctx.nav.index+1)
 stage.ctx.invalidate(true)
 render()
}
function pause(){
 if(paused&&stage.story&&stage.story.time>=stage.story.duration)stage.story.reset()
 paused=!paused
 stage.ctx.params.paused=paused
 stage.story?.pause(paused)
 stage.ctx.audio.setEnabled(!paused&&sound)
 render()
}
function change(scene){
 stage.set({scene})
 if(paused)pause()
 if(stage.story?.paused)pause()
 render()
}
function RiverMap(){
 return <svg className="lakeMap" viewBox="0 0 200 115" role="img" aria-label="Vị trí ca nô trên sông">
  <path id="channel" fill="var(--gz-info)" opacity=".45"/>
  <text x="2" y="14" fill="currentColor" id="metres"/>
  <circle id="skipper" cy="86" r="3" fill="var(--gz-reward)" stroke="currentColor"/>
 </svg>
}
function Controls(){
 const {game,params}=stage.ctx
 const story=stage.story
 return <>
  {game.active&&<div className="pad">{['left','right','down','up'].map((direction,i)=>
   <Button key={direction} size="icon" variant="secondary" aria-label={['Trái','Phải','Giảm ga','Tăng ga'][i]}
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);if(direction==='up'&&stage.scene==='cove')cast();stage.steer.add(direction)}}
    onLostPointerCapture={()=>stage.steer.delete(direction)}>{['←','→','−','+'][i]}</Button>)}</div>}
  <Controller title={names[stage.scene]} help={story?'Chạm để tương tác · H ẩn giao diện':game.active?'W/S · Ga　A/D · Lái　Kéo để nhìn quanh　H · Ẩn UI':'Kéo để nhìn quanh · Chạm mặt nước để tạo sóng'} travel={<>
   {game.launch&&game.active&&<RiverMap/>}
   <div className="choices">{scenes.map(s=><Button data-travel="" key={s} size="sm" aria-pressed={stage.scene===s} variant={stage.scene===s?'default':'secondary'} onClick={()=>change(s)}>{names[s]}</Button>)}</div>
   <div className="controls-row">
    <Button size="sm" variant="secondary" onClick={view}>{game.active?(game.deck?'Bám đuôi':'Buồng lái'):'Đổi góc'}</Button>
    <Button size="sm" variant="secondary" data-travel="" onClick={()=>change(stage.scene)}>Đặt lại</Button>
   </div>
   {stage.scene==='drain'&&<div className="setting">Mực nước<Slider aria-label="Mực nước" defaultValue={[story.fullness*100]} onValueChange={([v])=>{story.setLevel(v/100);if(!paused)pause()}}/></div>}
   <details><summary>Giới thiệu và cách chơi</summary><div ref={node=>{if(node)node.append(guide)}}/></details>
  </>} weather={<>
   <div className="controls-row">{['morning','noon','dusk'].map((light,i)=><Button key={light} size="sm" variant={params.weather===light?'default':'secondary'} onClick={()=>{stage.set({light});render()}}>{['Sáng','Trưa','Chiều'][i]}</Button>)}</div>
   <div className="choices" role="group" aria-label="Thời tiết Thái Bình Dương">
    {Object.entries(climates).map(([climate,{label}])=><Button key={climate} size="sm" aria-pressed={params.climate===climate} variant={params.climate===climate?'default':'secondary'} onClick={()=>{stage.set({climate});render()}}>{label}</Button>)}
   </div>
   {['wind','flow','clarity'].map((key,i)=>{
    const label=['Gió','Dòng chảy','Độ trong'][i]
    return <div className="setting" key={key}>{label}<Slider key={i===0?params.climate:key} aria-label={label} min={[0,24,40][i]} max={[150,120,160][i]} defaultValue={[Math.round((i===0?params.meanWind:params[key])*(i===1?60:100))]} onValueChange={([v])=>stage.set({[key]:v})}/></div>
   })}
   <div className="controls-row"><Button size="sm" onClick={()=>{stage.set({polar:!params.polar});render()}}>Phân cực {params.polar?'✓':''}</Button>
    <Button size="sm" onClick={()=>{sound=!!stage.ctx.audio.setEnabled(!sound);render()}}>Âm thanh {sound?'✓':''}</Button></div>
   <small><a href="https://patch.gg/rehan/sierra-water">Sierra Water by Rehan</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · Giao diện Goozz</small>
  </>}>
   <Button variant="secondary" size="sm" onClick={pause}>{paused?'Tiếp tục':'Tạm dừng'}</Button>
  </Controller>
  {stage.scene==='cove'&&<footer><Button onClick={cast}>Rời bến</Button></footer>}
 </>
}
let last=0
function frame(now){
 try{
  if(!document.hidden)stage.frame(paused||!last?0:(now-last)/1000)
  if(stage.story?.paused&&!paused)pause()
  const pin=document.getElementById('skipper')
  if(pin&&pin.getClientRects().length){
   const {distance,boat}=stage.ctx.game
   const edge=side=>Array.from({length:40},(_,i)=>[100-1.6*shore(distance+86-i*3,side),i*3])
   document.getElementById('channel').setAttribute('d','M'+edge(1).concat(edge(-1).reverse()).join('L')+'Z')
   pin.setAttribute('cx',100-1.6*boat.position.x)
   document.getElementById('metres').textContent=Math.floor(distance)+' m'
  }
  last=now
  requestAnimationFrame(frame)
 }catch(e){fail(e)}
}
function fail(e){
 console.error(e)
 error='Forest River cần trình duyệt hỗ trợ WebGL 2.'
 stage?.dispose()
 stage=null
 render()
}
render()
createSierra(canvas,{progressive:true,progress:n=>{progress=n;render()}}).then(engine=>{
 stage=engine
 stage.cast()
 controls(canvas,stage,cast,pause,view)
 render()
 window.onresize=()=>stage?.resize()
 requestAnimationFrame(frame)
}).catch(fail)
