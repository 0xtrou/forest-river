import {poseShadow,creature,loadSculpture} from './tripo.js'
import * as T from 'three'
import {level} from './world.js'

const {sin,cos,PI}=Math
function statue(odin,ctx){
 const group=new T.Group()
 group.name=odin?'Odin':'Zeus'
 const base=new T.LatheGeometry([[.01,-2],[1.86,-2],[1.86,.18],[1.71,.25],[1.71,.39],[1.49,.46],[1.49,1],[1.62,1.08],[1.62,1.21],[1.52,1.26],[.01,1.26]].map(([r,y])=>new T.Vector2(r,y)),8)
 const name=odin?'odin':'zeus'
 group.add(new T.Mesh(base,new T.MeshStandardMaterial({map:ctx.art?.[name]??null,color:0xaca698,roughness:.96})))
 loadSculpture(ctx,name,odin?6.4:5.9,-PI/2,figure=>{
  figure.position.y=1.24
  group.add(figure)
 })
 group.scale.setScalar(2.18)
 return {group}
}

function animal(ctx,label,name,length,yaw,deform){
 const group=new T.Group()
 group.name=label
 const model={group}
 creature(ctx,name,length,yaw,deform,(geometry,material,clock,size)=>{
  const body=new T.Mesh(geometry,material)
  poseShadow(body)
  body.castShadow=body.receiveShadow=true
  group.add(body)
  Object.assign(model,{body,clock,size})
 })
 return model
}

const breathe='transformed.x*=1.+.021*sin(riverTime*2.)*smoothstep(.35,.95,position.y);'
const slither='transformed.x+=.13*sin(position.z*4.-riverTime*2.);'
const swim=`
 transformed.x+=.52*sin(1.25*position.z+riverTime*1.35);
 transformed.y+=.42*cos(1.25*position.z+riverTime*1.35);
`
const curl=`
 float tip=smoothstep(1.2,6.,length(position.xz));
 transformed.y+=tip*.85*sin(position.x*1.5+position.z+riverTime*1.8);
 transformed.x+=tip*.44*cos(position.z*1.6+riverTime*1.4);
`

export function landmarks(group,ctx,anchor,shore){
 const entries=[
  [68,-1,animal(ctx,'Brown bear','bear',2.36,-PI/2,breathe)],
  [139,-1,animal(ctx,'Python','python',4,-PI/2,slither)],
  [204,-1,statue(false,ctx)],
  [269,1,animal(ctx,'Kraken','kraken',14,-PI/2,curl)],
  [351,-1,animal(ctx,'White hart','hart',3,-PI/2,breathe)],
  [423,1,statue(true,ctx)],
  [514,1,animal(ctx,'River dragon','dragon',14,0,swim)]
 ]
 for(const [,,model] of entries)group.add(model.group)
 let lastPulse=-1
 return (d,time)=>{
  for(const [offset,side,model] of entries){
   const s=offset+960*Math.round((d-offset)/960),gap=s-d
   const root=model.group
   root.visible=gap>=-65&&gap<=165
   if(!root.visible)continue
   const statue=offset===204||offset===423
   const inset=statue?4:offset===269?-8:offset===514?-6:.45
   const x=shore(s,side)+side*inset,z=anchor+gap
   root.position.set(x,level(anchor)+(statue?.26:inset>0?.085:0),z)
   if(offset===68||offset===351)root.scale.setScalar(offset===68?1.23:1.13)
   root.rotation.y=-side*(statue?2.16:2.38)
   if(model.clock)model.clock.value=time
   if(offset===68||offset===351){
    const dx=(ctx.game?.boat.position.x??0)-x
    const bearing=Math.atan2(dx,-gap)-root.rotation.y
    const alert=1-T.MathUtils.smoothstep(Math.hypot(dx,gap),6,31)
    root.rotation.y+=alert*T.MathUtils.clamp(Math.atan2(sin(bearing),cos(bearing)),-.43,.43)
   }
   if(offset===514){
    root.rotation.y=-2.72
    root.position.y+=.32*sin(time)-1.24
   }
   if(offset===269){
    const rise=(1-T.MathUtils.smoothstep(gap,23,52))*T.MathUtils.smoothstep(gap,6,15)
    root.visible=rise>0
    if(rise){
     root.rotation.y=Math.atan2(-x,-gap)
     root.position.y-=.83+(1-rise)*(model.size?.y??6)
     const tick=Math.floor(time*6)
     if(tick!==lastPulse){
      lastPulse=tick
      ctx.sim?.disturb(x+2*sin(tick),z+2*cos(tick),rise*.12,1.6)
     }
    }
   }
  }
 }
}
