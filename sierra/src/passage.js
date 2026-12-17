import {rainforest} from './rainforest.js'
import {layoutDistrict} from './harbor.js'
import {landmarks} from './landmarks.js'
import {mallards,troutRuns} from './wildlife.js'
import {riverTree} from './forest.js'
import * as T from 'three'
import {level,noise,rand} from './world.js'

export const anchor=216
export const middle=d=>14*Math.sin(d*.033)+3*Math.sin(d*.061)
export const span=d=>17+3*Math.sin(d*.051)
function quayDistance(d,side){
 const n=Math.round((d-136)/480)
 return side===(n%2?-1:1)?Math.abs(d-136-480*n):Infinity
}
export function shore(d,side){
 const blend=T.MathUtils.smoothstep(quayDistance(d,side),76,106)
 return T.MathUtils.lerp(side*31,middle(d)+side*span(d),blend)
}
// Broad belts of exposed rock alternate with sheltered forest on either bank.
export function ridgeCover(d,r,side){
 const belt=.68*Math.sin(d*.015+side*1.9)+.52*noise(d*.017,r*.033+side*9)
 return T.MathUtils.smoothstep(belt,-.4,.38)
}
export function courseHeading(x,d,speed){
 const look=8+speed
 return Math.atan2(middle(d+look)-x,look)
}

// Stream banks past the launch within Sierra's high-resolution water window.
// Exact underdamped spring for constant load during a frame.
// Wind is normalized by Sierra, so compliance is calibrated in scene units.
export function windSpring(decay,frequency){
 let displacement=0,velocity=0
 return (load,dt)=>{
  const x=displacement-load,k=Math.exp(-decay*dt)
  const c=Math.cos(frequency*dt),s=Math.sin(frequency*dt)/frequency
  displacement=load+k*(x*c+(velocity+decay*x)*s)
  velocity=k*(velocity*c-(decay*velocity+(decay**2+frequency**2)*x)*s)
  return displacement
 }
}

export function passage(ctx){
 const group=new T.Group(),base=level(anchor)
 const atlas=new T.TextureLoader(ctx.assets).load(new URL('./forest.webp',import.meta.url).href)
 atlas.colorSpace=T.SRGBColorSpace
 atlas.anisotropy=4
 const foliage=new T.MeshLambertMaterial({map:atlas,side:T.DoubleSide,alphaTest:.48,vertexColors:true})
 const trunk=windSpring(2.8,3.4),twig=windSpring(6,10)
 const breeze={value:new T.Vector4()}
 const sway=shader=>{
  shader.uniforms.breeze=breeze
  // The river has no billboard rotation. Its spare channel stores phase per leaf.
  shader.vertexShader='attribute float flutter,billboard; varying float blade,cutDistance; uniform vec4 breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec2 axis=vec2(.25708,.96639);
   float phase=dot(instanceMatrix[3].xz,axis)*.24-breeze.x;
   float gust=.78+.19*sin(phase)+.12*sin(2.37*phase+position.y);
   cutDistance=flutter>2.?flutter-2.-position.y:1.;
   blade=step(flutter,-.99);
   float h=max(0.,position.y);
   float limb=sin(phase*1.6+position.x*4.+position.z*3.);
   float bend=h*h*.025*gust*breeze.y+h*.012*limb*breeze.z;
   float tip=max(0.,-flutter-1.);
   float tremor=sin(phase*5.3+billboard);
   float twist=sin(phase*8.2+billboard*1.7)*(uv.y-.5);
   // Undo each tree's yaw and scale so adjacent crowns bend downwind together.
   vec2 local=vec2(dot(instanceMatrix[0].xz,axis)/dot(instanceMatrix[0].xz,instanceMatrix[0].xz),
                   dot(instanceMatrix[2].xz,axis)/dot(instanceMatrix[2].xz,instanceMatrix[2].xz));
   transformed.xz+=local*length(instanceMatrix[1].xyz)*(bend+(flutter>2.?0.:clamp(flutter,0.,.085))*gust*.38*breeze.z);
   transformed.y+=.006*h*limb*breeze.z+(.009*tip*tip*tremor+.005*blade*twist)*breeze.w;
  `)
  shader.fragmentShader='varying float blade,cutDistance;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    if(cutDistance<0.)discard;
    if(blade<.5){
      #include <map_fragment>
    }
  `)
 }
 foliage.onBeforeCompile=shader=>{
  sway(shader)
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(blade>.5){
    float side=abs(vMapUv.y-.5);
    float vein=abs(fract((vMapUv.x-.34*side)*7.)-.5);
    float midrib=1.-smoothstep(.0,.042,side);
    float fine=1.-smoothstep(.0,.085,vein);
    float nearLeaf=1.-smoothstep(5.,19.,length(vViewPosition));
    diffuseColor.rgb*=.84+.23*vMapUv.x+nearLeaf*(.32*midrib+.14*fine);
   }
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec3 bent=cross(dFdx(vViewPosition),dFdy(vViewPosition));
   bent*=inversesqrt(max(dot(bent,bent),1.e-16));
   normal=normalize(mix(normal,bent,.38*blade));
  `).replace('#include <lights_lambert_pars_fragment>',
   T.ShaderChunk.lights_lambert_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;',`
    // Use the shadowed light at the leaf, including on the underside.
    float back=max(0.,-dot(geometryNormal,directLight.direction));
    float through=pow(max(0.,-dot(geometryViewDir,directLight.direction)),3.);
    vec3 irradiance=directLight.color*(dotNL+blade*back*(.23+.56*through)*vec3(.92,1.,.49));
    vec3 halfDir=geometryViewDir+directLight.direction;
    halfDir*=inversesqrt(max(1.e-6,dot(halfDir,halfDir)));
    float sheen=pow(saturate(dot(geometryNormal,halfDir)),32.);
    reflectedLight.directSpecular+=blade*.065*dotNL*sheen*directLight.color;
   `)).replace('#include <opaque_fragment>','outgoingLight+=reflectedLight.directSpecular;\n#include <opaque_fragment>')
 }
 const canopyDepth=new T.MeshDepthMaterial({map:atlas,alphaTest:foliage.alphaTest,side:T.DoubleSide,depthPacking:T.RGBADepthPacking})
 canopyDepth.onBeforeCompile=sway
 const models=[0,1,2,3,4].map(i=>riverTree(i))
 const closeTrees=ctx.low?[]:[1,3].map(i=>[i,riverTree(i,true)])
 const terrain=new T.MeshStandardMaterial({normalMap:ctx.landscape.maps.jointN?.value??null,normalScale:new T.Vector2(.53,.53),map:ctx.landscape.maps.moraine.value,vertexColors:true,side:T.DoubleSide})
 const {granite,stone:gravel,graniteN}=ctx.landscape.maps
 terrain.onBeforeCompile=shader=>{
  shader.uniforms.cliff=ctx.landscape.maps.joint??granite
  shader.uniforms.gravel=gravel
  shader.vertexShader='varying vec2 bank;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   bank=vec2(position.y-(${base}),abs(normal.y));
  `)
  shader.fragmentShader='uniform sampler2D cliff,gravel; varying vec2 bank;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec3 grass=texture2D(map,vMapUv).rgb;
   vec3 rock=texture2D(cliff,vMapUv*vec2(.76,.56)).rgb;
   rock*=.58+.62*texture2D(cliff,vMapUv*2.3).g;
   vec3 shingle=texture2D(gravel,vMapUv*2.4).rgb;
   float height=bank.x+.32*(rock.g-.4);
   float slope=1.-smoothstep(.48,.84,bank.y+.17*(grass.g-.4));
   float ledge=smoothstep(.4,.72,rock.r+.23*grass.g);
   vec3 ground=mix(grass*vec3(.48,.78,.36),rock,max(slope,ledge*.65));
   ground=mix(shingle,ground,smoothstep(.14,.85,height));
   diffuseColor.rgb*=ground*mix(.52,1.25,smoothstep(.02,.34,height));
  `)
 }
 const stone=new T.MeshStandardMaterial({map:granite.value,normalMap:graniteN?.value??null})
 const dummy=new T.Object3D(),color=new T.Color()
 const rock=new T.IcosahedronGeometry(1,ctx.low?1:2)
 const vertices=rock.attributes.position
 for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i)
  const radius=.95+.23*noise(x*2+y,z*2)+.085*noise(x*5-z,y*5)
  vertices.setXYZ(i,x*radius,y*radius*.72,z*radius)
 }
 rock.computeVertexNormals()
 const rows=[-Infinity,-8,-3,-1,0,.4,1,2,4,6,9,12,15,18,22,27,34,42,52,64,80]
 const offsets=rows.flatMap((r,i)=>i<9?[r]:Array.from({length:4},(_,j)=>T.MathUtils.lerp(rows[i-1],r,(j+1)/4)))
 const seed=ctx.seed??Math.floor(Math.random()*2147483647)
 const sites=new Map()
 function habitat(cycle){
  if(!sites.has(cycle)){
   if(sites.size>5)sites.clear()
   const rng=rand(seed+cycle*7919)
   const slots=[22+rng()*44,101+rng()*53,302+rng()*63].sort((a,b)=>a-b)
   for(let i=2;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    ;[slots[i],slots[j]]=[slots[j],slots[i]]
   }
   sites.set(cycle,slots)
  }
  return sites.get(cycle)
 }
 const clearing=d=>habitat(Math.floor(d/960)).some(site=>Math.abs(d-960*Math.floor(d/960)-site)<9)

 function tile(){
  const root=new T.Group()
  group.add(root)
  const geo=new T.PlaneGeometry(1,1,offsets.length-1,80)
  const {position,uv}=geo.attributes
  const colors=new T.BufferAttribute(new Float32Array(position.count*3),3)
  geo.setAttribute('color',colors)
  const trees=models.map((geo,i)=>new T.InstancedMesh(geo,foliage,[113,68,158,9,142][i])),rocks=new T.InstancedMesh(rock,stone,112)
  for(const mesh of [...trees,rocks])mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(mesh.count*3),3)
  for(const mesh of trees)mesh.customDepthMaterial=canopyDepth
  root.add(new T.Mesh(geo,terrain),...trees,rocks)
  return {root,geo,position,uv,colors,trees,rocks}
 }
 const plant=rainforest(ctx,foliage,canopyDepth)
 const tiles=Array.from({length:12},tile)
 if(!ctx.low){
  const coarse=new T.IcosahedronGeometry(1,1)
  const v=coarse.attributes.position
  for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)*.72)
  coarse.computeVertexNormals()
  for(const chunk of tiles)chunk.farRock=coarse
 }
 function fill(chunk,start,side){
  const {geo,position,uv,colors,trees,rocks}=chunk
  const random=rand(start*31+side*801)
  const quay=d=>quayDistance(d,side)<79
  function height(d,r){
   if(r<0)return Math.max(-7,.67*r)
   const crag=1-Math.abs(noise(d*.064+side,r*.09))
   const outcrop=T.MathUtils.smoothstep(r,3,24)*(5*crag**3+1.6*noise(d*.25,r*.29))
   const ridge=1-Math.abs(noise(d*.026+side*31,r*.042))
   const erosion=Math.abs(noise(d*.11+r*.04,side*17+r*.054))
   const relief=T.MathUtils.smoothstep(r,9,60)*(21*ridge**3-8*erosion+5*noise(d*.009,side*21))
   // Erode continuous beds into the bank so roots and cliffs share one surface.
   const seam=r+.19*d+2.8*noise(d*.058,r*.08)
   const shelf=1.65*Math.tanh(3*Math.sin(.86*seam))+.73*noise(d*.48,r*.51)
   const rise=T.MathUtils.smoothstep(r,3,13)*(shelf+1.8)+relief+outcrop+r*(.21+.09*Math.sin(d*.14)+.12*noise(d*.12,r*.2))+
    Math.max(0,r-9)*(.42+.31*Math.sin(.031*d+side)+.16*noise(d*.048,r*.05))
   // The port cuts a terrace into a lower, wooded foothill.
   const hill=T.MathUtils.smoothstep(r,47,80)*(22+9*noise(d*.024,side*31)+3*noise(d*.092,r*.08))
   // Suppress short, amplified ridges at the outer edge of the terrain grid.
   const crest=35+11*noise(d*.018,side*19)+4*noise(d*.065,side*5)+.32*relief
   const flank=T.MathUtils.lerp(rise,crest,T.MathUtils.smoothstep(r,39,78))
   return T.MathUtils.lerp(.014*r+hill,flank,T.MathUtils.smoothstep(quayDistance(d,side),76,137))
  }
  let k=0
  for(let i=0;i<=80;i++){
   const d=start+i
   const edge=shore(d,side)
   const channel=(edge+shore(d,-side))*.5
   for(const offset of offsets){
    const r=Math.max(offset,side*(channel-edge))
    const y=height(d,r)
    position.setXYZ(k,edge+side*r,base+y,i)
    uv.setXY(k,d*.11,(side*(r+y*.75))*.13)
    color.setHex(r<0?0x887e64:r<2?0xd4bda2:r<15?0x95a678:0xb8b7ab)
    if(r>15)color.multiplyScalar(.98-.39*ridgeCover(d,r,side)*T.MathUtils.smoothstep(r,15,40))
    colors.setXYZ(k++,color.r,color.g,color.b)
   }
  }
  // Match the two triangles in each terrain cell, including coarse summit rows.
  function surface(d,r){
   const z=d-start,row=Math.floor(z),col=offsets.findIndex(x=>x>=r)
   const x=(r-offsets[col-1])/(offsets[col]-offsets[col-1]),v=z-row
   const n=offsets.length,i=row*n+col-1
   const left=position.getY(i+n),right=position.getY(i+1)
   return x+v<=1 ? position.getY(i)*(1-x-v)+right*x+left*v
    : position.getY(i+n+1)*(x+v-1)+left*(1-x)+right*(1-v)
  }
  plant(chunk,start,side,surface,shore,d=>{
   const station=((d%960)+960)%960
   return quay(d)||Math.abs(station-(side===1?423:204))<12||
    (side<0&&clearing(d))
  },ridgeCover)
  position.needsUpdate=uv.needsUpdate=colors.needsUpdate=true
  geo.computeVertexNormals();geo.computeBoundingSphere()
  for(const batch of [...trees,rocks]){
   const isTree=batch!==rocks
   let visible=0
   // A recycled tile can have many more trees than the previous district.
   for(let i=0;i<batch.instanceMatrix.count;i++){
    const shrub=batch===trees[2],willow=batch===trees[3],grass=batch===trees[4]
    const d=start+random()*80,r=grass?.08+random()**2*2:willow?3.8+random()*4:batch===trees[0]?6+random()*68:shrub?.65+random()**1.4*17:isTree?1.1+random()**1.3*59:random()**2*9-.75
    const station=((d%960)+960)%960
    const shrine=Math.abs(station-(side===1?423:204))<9
    const glade=side<0&&clearing(d)
    const cleared=quay(d)&&r<51||shrine&&isTree&&r<(shrub||grass?1:7)||glade&&r<4
    const grove=noise(d*.052+side*37,r*.091+side*12)
    const h=grass?.29+random()*.78:willow?5+random()*4:shrub?1+random()*3.8:isTree?(3+random()*12)*(.78+.27*noise(d*.06,r*.1)+.32*Math.min(1,r/14)):.15+random()**2*(.88+1.45*noise(d*.07,side)**2)
    dummy.position.set(shore(d,side)+side*r,surface(d,r)+(isTree?-.105*h:-.13*h),d-start)
    dummy.rotation.set(isTree?0:random(),willow?(side<0?Math.PI:0)+random()-.5:isTree?random()*6.28:random(),isTree?0:random())
    const width=h*(.86+.38*random())
    dummy.scale.set(isTree?width:h,h,isTree?width:h*.77)
    const shade=(isTree?.86:.58)+random()*.32
    // Keep the random sequence stable across clearings. Moist hollows favour
    // shrubs and willows, with broken patches of conifers higher up.
    if(cleared)continue
    const threshold=grass?-.34:shrub?-.43:willow?.12:r<7?-.12:-.52
    const upland=T.MathUtils.smoothstep(r,13,32)
    const cover=ridgeCover(d,r,side)
    if(isTree&&grove<threshold+upland*(1.54-2.25*cover))continue
    if(isTree&&r>22&&Math.abs(height(d,r+1)-height(d,r-1))>3.5)continue
    dummy.updateMatrix()
    batch.setMatrixAt(visible,dummy.matrix)
    const warmth=isTree?.14*noise(d*.08,r*.23):0
    batch.instanceColor.setXYZ(visible++,shade*(isTree?.94+warmth:1),shade,shade*(isTree?.82-warmth:1))
   }
   batch.count=visible
   batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true
   batch.computeBoundingSphere()
  }
 }
 const port=ctx.landscape.group.getObjectByName('harbor')
 const cities=[port.clone(),port.clone()]
 for(const city of cities){
  const copies=new Map()
  function localMaterial(material){
   if(!copies.has(material)){
    const copy=material.clone()
    copy.alphaHash=!copy.transparent
    copy.userData.baseOpacity=material.opacity
    copies.set(material,copy)
   }
   return copies.get(material)
  }
  for(const mesh of city.children){
   mesh.material=Array.isArray(mesh.material)?mesh.material.map(localMaterial):localMaterial(mesh.material)
  }
  city.userData.fadeMaterials=[...copies.values()]
 }
 const peaks=ctx.landscape.group.getObjectByName('peaks').clone()
 peaks.position.z=115
 group.add(...cities,peaks)
 const birds=mallards(group,ctx,anchor,shore,seed)
 const fish=troutRuns(group,ctx,anchor,shore,seed)
 const encounters=landmarks(group,ctx,anchor,shore,habitat,seed)
 group.traverse(mesh=>{
  if(mesh.isMesh)mesh.castShadow=mesh.receiveShadow=true
 })
 // Depth-tested wisps in river coordinates. The lower bank clears before
 // it reaches the camera, leaving the cockpit and controls unobscured.
 let advection=0,lastTime=0
 const drift={value:new T.Vector3()}
 const veil=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{field:ctx.landscape.maps.weather??{value:null},drift},
  vertexShader:`
   varying vec2 st;
   varying float range;
   void main(){
    st=uv;
    vec4 view=modelViewMatrix*vec4(position,1.);
    range=-view.z;
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   uniform sampler2D field;
   uniform vec3 drift;
   varying vec2 st;
   varying float range;
   void main(){
    vec2 p=st-0.5;
    vec2 q=st*vec2(.83,.39)+vec2(drift.x,drift.z);
    float cloud=texture2D(field,q).r;
    float curl=texture2D(field,q*2.72+cloud*.084).r;
    p.y+=.19*(curl-.5)+.26*(cloud-.5);
    float rim=(1.-smoothstep(.03,.25,dot(p,p)))*(1.-smoothstep(.22,.5,abs(st.y-.5)));
    float opacity=drift.y*rim*smoothstep(12.,50.,range)*smoothstep(.15,.85,.68*cloud+.32*curl);
    gl_FragColor=vec4(.72,.815,.86,opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const fogPlane=new T.PlaneGeometry()
 const wisps=Array.from({length:6},(_,i)=>{
  const mesh=new T.Mesh(fogPlane,veil)
  mesh.scale.set(i<3?72:310,i<3?8:39,1)
  mesh.name=i<3?'River mist':'Low cloud'
  mesh.userData.mist=new T.Vector3()
  mesh.onBeforeRender=()=>{
   drift.value.copy(mesh.userData.mist)
   veil.uniformsNeedUpdate=true
  }
  group.add(mesh)
  return mesh
 })
 ctx.scene.add(group)
 return {group,update(d,time=0){
  const dt=Math.max(0,time-lastTime)
  const speed=ctx.reducedMotion?0:ctx.params?.wind??.5
  const load=speed*speed*(1-2*(ctx.water?.headSea?.value??0))
  breeze.value.set((ctx.water?.gustClock?.value??time)*1.48,trunk(load,dt),twig(load,dt),speed)
  if(ctx.reducedMotion)breeze.value.setScalar(0)
  const {wind=.5,haze=1,noon=0,storm=0}=ctx.params??{}
  const density=Math.min(.68,.32*(1-.76*noon)+.12*(haze-1)+.18*storm)
  if(!ctx.reducedMotion)advection+=Math.max(0,time-lastTime)*(1+wind)
  lastTime=time
  for(let i=0;i<wisps.length;i++){
   const high=i>=3,span=high?88:49
   const cell=Math.floor(d/span)+i%3+1
   const gap=cell*span-d
   const w=wisps[i]
   w.position.set(high?18*Math.sin(cell):middle(cell*span),base+(high?32+9*Math.sin(cell*4):2.4),anchor+gap)
   w.userData.mist.set(advection*(high?.0023:.0012),density*(high?1:.64)*
    T.MathUtils.smoothstep(gap,0,span)*(1-T.MathUtils.smoothstep(gap,2*span,3*span)),cell*.37+(high?.22:0))
  }
  birds(d,time)
  fish(d,time)
  encounters(d,time)
  const index=Math.floor(d/80)
  for(let i=index-2;i<=index+3;i++)for(const side of [-1,1]){
   const chunk=tiles[((i+6)%6)*2+(side>0?1:0)]
   if(chunk.start!==i*80){chunk.start=i*80;fill(chunk,chunk.start,side)}
   chunk.root.position.z=anchor+chunk.start-d
   for(const [kind,geometry] of closeTrees){
    const tree=chunk.trees[kind]
    const next=Math.abs(chunk.start+40-d)<76?geometry:models[kind]
    if(tree.geometry!==next){tree.geometry=next;tree.computeBoundingSphere()}
   }
   if(chunk.farRock)chunk.rocks.geometry=Math.abs(chunk.start+40-d)<105?rock:chunk.farRock
  }
  // Swap each bank only when its previous district is beyond the streamed terrain.
  for(let i=0;i<2;i++){
   const city=cities[i],side=i?-1:1
   const district=i+2*Math.round((d-136-480*i)/960)
   const gap=136+480*district-d
   const opacity=T.MathUtils.smoothstep(gap,-205,-136)*(1-T.MathUtils.smoothstep(gap,192,280))
   city.visible=opacity>0
   for(const material of city.userData.fadeMaterials)material.opacity=opacity*material.userData.baseOpacity
   if(!city.visible)continue
   if(city.userData.district!==district){
    layoutDistrict(port,city,district)
    city.userData.district=district
    city.rotation.y=side*Math.PI/2
   }
   city.position.set(side*(32-258),0,anchor+gap-20*side)
  }
 }}
}
