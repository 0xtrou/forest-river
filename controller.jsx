import React from 'react'
import {Button} from '@goozz-ui/ui/button'
import {Card} from '@goozz-ui/ui/card'
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@goozz-ui/ui/tabs'
import {SlidersHorizontal,X,Compass,Cloud} from '@goozz-ui/icons'
import './controller.css'

export function Controller({title,travel,weather,help,children}){
 const [open,setOpen]=React.useState(false)
 const trigger=React.useRef(null)
 const panel=React.useRef(null)
 React.useEffect(()=>{
  if(!open)return
  function dismiss(e){
   if(e.type==='keydown'){
    if(e.key!=='Escape')return
    trigger.current.focus()
   }else if(panel.current.contains(e.target)||trigger.current.contains(e.target))return
   setOpen(false)
  }
  document.addEventListener('pointerdown',dismiss)
  document.addEventListener('keydown',dismiss)
  return ()=>{
   document.removeEventListener('pointerdown',dismiss)
   document.removeEventListener('keydown',dismiss)
  }
 },[open])
 return <section className="controller">
  <div className="dock">
   {children}
   <Button ref={trigger} size="sm" variant="secondary" aria-expanded={open} aria-controls="controls" aria-label="Điều khiển" onClick={()=>setOpen(!open)}>
    {open?<X/>:<SlidersHorizontal/>}{title}
   </Button>
  </div>
  <Card onKeyDown={e=>{if(e.key!=="Escape"&&e.code!=="KeyH")e.stopPropagation()}} ref={panel} hidden={!open} id="controls" role="region" aria-label="Điều khiển" onClick={e=>{
   if(e.target.closest('[data-travel]')){setOpen(false);trigger.current.focus()}
  }}>
   <Tabs defaultValue="travel">
    <TabsList aria-label="Tùy chỉnh">
     <TabsTrigger value="travel"><Compass/>Hành trình</TabsTrigger>
     <TabsTrigger value="weather"><Cloud/>Môi trường</TabsTrigger>
    </TabsList>
    <TabsContent value="travel" forceMount>{travel}</TabsContent>
    <TabsContent value="weather" forceMount>{weather}</TabsContent>
   </Tabs>
   <small>{help}</small>
  </Card>
 </section>
}
