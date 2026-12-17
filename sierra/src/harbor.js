import * as T from 'three'
import {level,noise,rand} from './world.js'

export function harbor(group,alpine,low,atlas){
 const random=rand(782),base=level(236)
 const ridge=new T.PlaneGeometry(480,154,low?288:512,low?96:184)
 // Summit, depth, relief and the two flanks of each massif, in metres.
 const summits=[[-180,346,95,53,36],[-112,368,72,33,65],[-65,398,68,29,42],
  [17,388,82,67,29],[78,370,111,108,27],[108,362,67,22,24],[151,359,83,36,26],[207,399,94,47,38]]
 const p=ridge.attributes.position
 const site=new T.BufferAttribute(new Float32Array(p.count*4),4)
 ridge.setAttribute("site",site)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=350-p.getY(i)
  const rise=Math.min(1,(z-273)/55)
  const fold=x+7*noise(x*.017,z*.019)+.38*(z-350)
  const spine=1-Math.abs(noise(fold*.024,z*.016))
  const ribs=1-Math.abs(noise(fold*.084,z*.039))
  let relief=0
  for(const [cx,cz,h,left,right] of summits){
   const dx=fold-cx
   const radius=Math.hypot(dx/(dx<0?left:right),(z-cz)/63)
     +.056*noise(x*.082,z*.041)+.024*noise(x*.22,z*.09)
   const mesa=1-T.MathUtils.smoothstep(radius,.36,.74)
   relief=Math.max(relief,h*(.64*mesa+.36*Math.max(0,1-radius)))
  }
  // Fractures run down the face instead of breaking the skyline into cones.
  const seam=Math.abs(noise(fold*.145,z*.018))
  const summit=17+relief+9*noise(x*.024,z*.025)+7*spine**2+6*ribs**2-7*seam+2*noise(fold*.32,z*.07)
  const gully=Math.abs(noise(fold*.054,z*.027))
  const saddle=1-.55*Math.exp(-((x+29)**2)/740)
  const y=base-9+rise*Math.max(16,summit*saddle-5*gully+1.5*noise(x*.33,z*.39))
  p.setXYZ(i,x,y,z)
  site.setXYZW(i,-1,gully,.67+.19*noise(x*.08,z*.05),0)
 }
 ridge.computeVertexNormals()
 // Break up the treeline only on ledges that can support a canopy.
 const normals=ridge.attributes.normal
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i)
  const cover=T.MathUtils.smoothstep(normals.getY(i),.32,.76)*T.MathUtils.smoothstep(p.getY(i)-base,12,34)
  const crown=cover*(1.2+.72*noise(x*.38,z*.4)+.32*noise(x*.83,z*.78))
  p.setY(i,p.getY(i)+crown)
  site.setW(i,cover)
 }
 ridge.computeVertexNormals()
 // Bake local shelter at two scales. Opposite samples cancel a planar slope.
 const stride=ridge.parameters.widthSegments+1
 for(const step of [2,7]){
  const dz=step*stride
  for(let i=dz;i<p.count-dz;i++){
   if(i%stride<step||i%stride>=stride-step)continue
   const x=p.getY(i-step)+p.getY(i+step)-2*p.getY(i)
   const z=p.getY(i-dz)+p.getY(i+dz)-2*p.getY(i)
   const shelter=Math.max(0,x)/(step*480/(stride-1))+Math.max(0,z)/(step*154/ridge.parameters.heightSegments)
   site.setZ(i,site.getZ(i)*(1-.36*shelter/(1+shelter)))
  }
 }
 const peaks=new T.Mesh(ridge,alpine)
 peaks.name='peaks'
 group.add(peaks)
 // Keep glazing and storeys at human scale across the three building depths.
 function facade(floors){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=192*floors
  const c=canvas.getContext('2d'),lights=rand(901+floors)
  c.scale(3,3)
  c.fillStyle='#a59785';c.fillRect(0,0,256,canvas.height)
  for(let j=0;j<floors;j++)for(let i=0;i<6;i++){
   const x=42*i+4,y=j*64+6
   const sky=c.createLinearGradient(0,y,0,y+49)
   sky.addColorStop(0,'#93a8b1');sky.addColorStop(1,'#364756')
   c.fillStyle=lights()<.045?'#ffcd8b':sky
   c.fillRect(x,y,38,49)
   c.fillStyle='#202932';c.fillRect(x,y,38,7);c.fillRect(x+18,y,2,49)
   c.fillStyle='#d9d1bd';c.fillRect(x,y+7,38,lights()**4*31)
   c.fillStyle='rgba(12,23,28,.32)';c.fillRect(x,y+7,38,4);c.fillRect(x,y+7,3,42)
   c.fillStyle='rgba(255,245,212,.45)';c.fillRect(x+20,y+7,1,42)
   c.fillStyle='#303237';c.fillRect(x-4,y+49,43,5)
  }
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=low?2:8
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({map,metalness:.14,roughness:.28})
 }
 const stone=new T.MeshStandardMaterial({color:0xe7e0d4})
 const cube=new T.BoxGeometry(),dummy=new T.Object3D(),tint=new T.Color()
 const blocks=[3,6,10].map(floors=>{
  const glass=facade(floors)
  const batch=new T.InstancedMesh(cube,[glass,glass,stone,stone,glass,glass],36)
  batch.count=0
  return batch
 })
 atlas.colorSpace=T.SRGBColorSpace
 atlas.anisotropy=low?2:8
 // The atlas includes daylight in recessed windows and under the eaves.
 const stucco=new T.MeshStandardMaterial({map:atlas,roughness:.82,emissiveMap:atlas,emissive:0xffffff,emissiveIntensity:.21})
 const villas=Array.from({length:4},(_,i)=>{
  // Cut openings in the river face, keeping the other five walls intact.
  const geometry=cube.toNonIndexed()
  const pos=Array.from(geometry.attributes.position.array.slice(0,90))
  const coords=Array.from(geometry.attributes.uv.array.slice(0,60))
  const xs=[0,.135,.25,.4425,.5575,.75,.865,1]
  const ys=[0,.425,.62,.715,.91,1]
  for(let u=0;u<7;u++)for(let v=0;v<5;v++){
   if(u%2&&v%2)continue
   for(const [a,b] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]]){
    const x=xs[u+a],y=ys[v+b]
    pos.push(x-.5,y-.5,-.5)
    // Keep the baked awning behind the projecting cloth and its valance.
    const top=(i===0||i===2)&&v===0 ? .255 : y
    coords.push(1-x,y===0?0:top)
   }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.deleteAttribute('normal')
  geometry.computeVertexNormals()
  const uv=new T.Float32BufferAttribute(coords,2)
  geometry.setAttribute('uv',uv)
  for(let j=0;j<uv.count;j++){
   uv.setXY(j,(i%2)*.5+.009+uv.getX(j)*.482,(i<2?.507:.009)+uv.getY(j)*(i<2?.485:.476))
  }
  const batch=new T.InstancedMesh(geometry,stucco,12)
  batch.count=0
  return batch
 })
 const trim=new T.InstancedMesh(cube,stone,3800)
 const lamps=new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xffd29a}),160)
 const timber=new T.MeshStandardMaterial({roughness:.69})
 timber.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 board;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   board=vec2(position.x,position.y+position.z)+vec2(float(gl_InstanceID)*.37,0.);
  `)
  shader.fragmentShader='varying vec2 board;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float knot=length(vec2(fract(board.x)-.5,board.y*.22));
   float grain=board.y*89.+2.*sin(board.x*9.)+5.*sin(23.*knot);
   float resolved=1.-smoothstep(.8,3.1,fwidth(grain));
   diffuseColor.rgb*=.92+.08*sin(board.x*13.)+resolved*(.13*sin(grain)+.06*sin(2.7*grain));
  `)
 }
 const boards=new T.InstancedMesh(cube,timber,420)
 const posts=new T.InstancedMesh(new T.CylinderGeometry(.49,.5,1,16),stone,400)
 const foliage=new T.InstancedMesh(new T.IcosahedronGeometry(.5,0),new T.MeshLambertMaterial(),900)
 const glass=new T.InstancedMesh(cube,new T.MeshStandardMaterial({
  color:0x91adbb,roughness:.13,transparent:true,opacity:.19,depthWrite:false
 }),72)
 const detail=rand(882)
 boards.count=posts.count=foliage.count=glass.count=lamps.count=trim.count=0
 let plot=-1
 function block(mesh,x,y,z,w,h,d,color,tilt=0){
  dummy.rotation.x=tilt
  dummy.position.set(x,base+y,z);dummy.scale.set(w,h,d);dummy.updateMatrix()
  if(plot>=0){
   mesh.userData.plots??=[]
   mesh.userData.plots.push([mesh.count,plot])
  }
  mesh.setMatrixAt(mesh.count,dummy.matrix)
  mesh.setColorAt(mesh.count++,tint.set(color))
 }
 block(trim,-20,-1,283,157,6,50,0x756f65)
 block(trim,-20,2,258,158,.4,1.5,0xeee2ce)
 const rooms=rand(339)
 const masonry=rand(128)
 for(let row=0;row<4;row++)for(let j=0;j<78;j++){
  const tone=[0x958474,0x84786a,0xa39380,0x70695e][Math.floor(masonry()*4)]
  block(trim,-97+2*j+row%2,.22+row*.47,257.97,1.975,.45,.12+.08*masonry(),row? tone:0x524d41)
 }
 for(let row=0;row<3;row++)for(let i=0;i<12;i++){
  plot=row*12+i
  const x=-91+13*i+random()*.42,z=266+row*14
  const w=7+random()*4,h=5+(row*5+random()**2*(10+row*12))*(.26+.74*Math.sin(i*.35)**2)
  if(row===0){
   const style=[1,2,3,0,2,0,1,3,1,0,3,2][i]
   const height=8.9+h*.32,span=w+1.65,front=262+Math.sin(i*2.1)*1.05
   block(villas[style],x,2+height/2,front+5,span,height,10,[0xfff4df,0xe7e5d9,0xffe6cf,0xe3edf1,0xfffdf2][i%5])
   block(trim,x,2+height,front+5,span+.56,.28,10.8,0xe6d6b4)
   // Project the two balcony rows from the matching sills in the facade atlas.
   for(const floor of [.42,.71]){
    const sill=2+height*floor
    const bronze=style===3?0x735038:0x313537
    for(const bay of [-1,0,1]){
     const mid=x+bay*span*.307
     const depth=2.6+rooms()*.85
     const wall=[0x88715a,0x636d6d,0x775854,0x8c8774][Math.floor(rooms()*4)]
     const room=span*.307
     block(trim,mid,sill+1.4,front+depth,room,2.9,.12,wall)
     block(trim,mid,sill,front+depth/2,room,.12,depth,0x775039)
     block(trim,mid,sill+2.64,front+depth/2,room,.1,depth,0xd5c4ae)
     for(const side of [-1,1]){
      block(trim,mid+side*room*.49,sill+1.3,front+depth/2,.07,2.6,depth,wall)
      const curtain=.1+rooms()*.32
      block(trim,mid+side*(span*.0575-curtain/2),sill+1.13,front+.18,curtain,2.22,.08,rooms()<.5?0xb4ab99:0x70685d)
     }
     const opening=height*.195,frame=style===3?0x583d2b:0x403a30
     const bottom=sill+.005*height
     block(glass,mid,bottom+opening/2,front+.038,span*.115,opening,.014,0xffffff)
     for(const k of [-1,0,1])
      block(trim,mid+k*span*.0575,bottom+opening/2,front-.026,k?.09:.052,opening,.115,frame)
     for(const k of [0,.74,1])
      block(trim,mid,bottom+opening*k,front-.035,span*.115+.09,.06,.109,frame)
     block(trim,mid,bottom+opening+.095,front-.072,span*.115+.37,.14,.24,0xe6d7b9)
     const desk=rooms()<.5
     block(trim,mid,sill+(desk?.72:.32),front+depth-.68,room*.69,desk?.12:.58,1,desk?0x80553a:0xb2a78f)
     if(desk)for(const side of [-1,1])block(trim,mid+side*room*.28,sill+.36,front+depth-.68,.09,.72,.68,0x49372e)
     else block(trim,mid,sill+.68,front+depth-.31,room*.68,.46,.24,0x807462)
     if(rooms()<.36)block(lamps,mid+.38,sill+1.78,front+1.34,.32,.22,.32,0xffc780)
     const width=span*(style===3?.29:.213)
     block(trim,mid,sill,front-.38,width+.13,.14,.88,0xc5b69e)
     block(trim,mid,sill+.91,front-.78,width,.054,.065,bronze)
     for(let post=-3;post<=3;post++)
      block(trim,mid+width*post/6,sill+.47,front-.78,.033,.86,.04,bronze)
     for(const side of [-1,1])
      block(trim,mid+side*width/2,sill+.91,front-.39,.05,.054,.78,bronze)
     if((i+bay)%3===0){
      block(trim,mid,sill+.78,front-.86,width*.61,.24,.26,0x955335)
      for(let j=0;j<36;j++){
       const bloom=j%4===0
       const size=bloom?.091:.13+.13*detail()
       block(foliage,mid+(detail()-.5)*width*.61,sill+.89+detail()*.2,front-.98-detail()*.11,
        size,size*(bloom?1:1.52),size,bloom?(i%2?0xf3d5ad:0xd84947):[0x436c2e,0x76903a,0x2f4e24][j%3])
      }
     }
    }
   }
   block(trim,x,2.1,front-.38,span,.2,.85,0xb7ada1)
   block(trim,x,2+height*.385,front-.14,span+.15,.18,.36,0xd5c3a2)
   if(style!==3){
    for(const side of [-1,1])block(trim,x,3.12+height,front+5+side*2.68,span+.64,.25,5.86,i%2?0xa85135:0x783a2b,side*.36)
    block(trim,x+span*.29,height+4,front+6,.72,2.4,.74,0xcbb899)
   }
   for(const side of [-1,1]){
    const edge=x+side*(span*.5-.12)
    block(posts,edge,2+height/2,front-.14,.13,height,.13,0x534837)
    for(let k=0;k<4;k++)block(posts,edge,2.5+k*height*.28,front-.14,.17,.08,.17,0x373436)
    block(lamps,x+side*span*.18,4.9,front-.17,.17,.34,.16,0xffbd6b)
   }
   if(style===0||style===2){
    for(const side of [-1,1]){
     const awning=x+side*span*.24
     for(let j=0;j<11;j++){
      const fabric=style===0?(j%2?0xfff4db:0xcaa86d):0x365747
      const panel=awning+(j-5)*span*.04
      block(trim,panel,5.68,front-.77,span*.0401,.07,1.68,fabric,-.32)
      block(trim,panel,5.21,front-1.56,span*.0401,.44,.055,fabric)
     }
    }
   }
   continue
  }
  block(blocks[h<13?0:h<24?1:2],x,h/2+2,z,w,h,11,[0xd9e2df,0xffefe2,0xbabfc7][i%3])
  block(trim,x,h+2,z,w+.6,.55,11.6,0xd5d0c6)
  block(trim,x+1,h+3,z,w*.54,2.2,6,0x918c81)
  if(h>=13){
   const floors=h<24?6:10
   for(let j=1;j<floors;j++)block(trim,x,2+h*j/floors,z,w+.31,.13,11.38,0x87867c)
   for(let j=-2;j<=2;j++)block(trim,x+j*w/6,2+h/2,z-5.55,.11,h,.26,0x625d54)
   for(let j=0;j<3;j++)block(trim,x-w*.31,h+2.62,z-2+j*2,1.5,.85,1.4,0x676966)
  }
  if(i%3===0){
   for(const side of [-1,1])block(trim,x+side*w*.45,h*.5+2,z-5.56,.32,h,.5,0xede2ca)
  }
 }
 plot=-1
 for(let i=-94;i<56;i+=6){
  block(posts,i,3.62,259,.092,3.04,.092,0x333b40)
  block(posts,i,2.46,259,.22,.68,.22,0x313435)
  block(posts,i,5.12,259,.43,.088,.43,0x20252a)
  block(lamps,i,5.386,259,.265,.44,.265,0xffdfaa)
  for(const side of [-1,1])for(const depth of [-1,1])
   block(trim,i+side*.145,5.38,259+depth*.145,.034,.5,.034,0x272b2c)
  block(posts,i,5.65,259,.54,.09,.54,0x242728)
  block(posts,i,5.76,259,.29,.15,.29,0x383431)
  block(posts,i,5.87,259,.085,.12,.085,0x927346)
  block(trim,i,.15,257.6,.48,3.6,.46,0x403c34)
 }
 // Timber pontoons stay outside the navigation limit at z=246.
 const piers=[-64,-24,12,34]
 for(const x of piers){
  for(let step=0;step<9;step++){
   block(trim,x,2.12-step*.18,257.58-step*.31,1.9,.18,.34,0xb69c7d)
  }
  for(const side of [-1,1]){
   block(trim,x+side*.94,2.33,256.34,.066,.07,3.24,0x514038,-.526)
   for(const j of [0,4,8])block(trim,x+side*.94,2.61-j*.18,257.58-j*.31,.06,.9,.06,0x514038)
  }
  const woods=[0xbb8e66,0x926544,0xa67b56,0xbd987b,0x977256]
  for(let j=0;j<34;j++)
   block(boards,x,.502,252.09+j*.18,2.3,.116,.171,woods[Math.floor(detail()*5)])
  for(let j=0;j<50;j++)
   block(boards,x-4.41+j*.18,.502,251.1,.171,.116,1.8,woods[Math.floor(detail()*5)])
  for(const side of [-1,1]){
   block(boards,x+side*.97,.29,255.05,.22,.31,6.1,0x573827)
   block(boards,x,.29,251.1+side*.75,9,.31,.22,0x694331)
   for(const k of [1.4,3.1]){
    block(posts,x+side*k,.22,250.08,.23,.58,.23,0x292629)
    block(posts,x+side*k,.535,250.11,.05,.26,.05,0xad9167)
    block(trim,x+side*k,.63,250.34,.048,.045,.51,0xad9167)
    block(posts,x+side*k,.597,250.61,.105,.16,.105,0x494348)
    block(trim,x+side*k,.697,250.61,.39,.07,.085,0x777677)
   }
  }
  for(const side of [-1,1])for(const j of [251,256]){
   const px=x+side*(j===251?4:1.15)
   block(posts,px,.04,j,.29,2.9,.29,0x4e4035)
   for(const y of [.72,.82,1.34])block(posts,px,y,j,.314,.07,.314,0xa48760)
   block(posts,px,1.51,j,.32,.12,.32,0xede1c8)
  }
 }
 // Stone coping, bronze rails and the darker splash zone at the waterline.
 block(trim,-20,.21,257.91,157,.59,.2,0x343831)
 for(let i=-96;i<58;i+=3){
  if(piers.some(x=>Math.abs(i-x)<2.45))continue
  block(trim,i,2.7,257.68,.065,1.08,.065,0x393430)
  for(const y of [2.52,3.2])block(trim,i,y,257.68,3.04,.06,.07,0x615446)
 }
 const port=new T.Group();port.name="harbor";port.add(...blocks,...villas,trim,lamps,posts,boards,foliage,glass);group.add(port)
}

// Move a whole building, including glazing, furnishings and roof, as one lot.
export function layoutDistrict(source,city,index){
 const rng=rand(index*2971+41)
 const lots=Array.from({length:36},(_,i)=>i%12)
 if(index!==0)for(let i=lots.length-1;i>0;i--){
  const j=i-i%12+Math.floor(rng()*(i%12+1))
  ;[lots[i],lots[j]]=[lots[j],lots[i]]
 }
 const matrix=new T.Matrix4()
 city.children.forEach((mesh,i)=>{
  const original=source.children[i]
  if(!original.userData.plots)return
  for(const [instance,plot] of original.userData.plots){
   original.getMatrixAt(instance,matrix)
   matrix.elements[12]+=13*(lots[plot]-plot%12)
   mesh.setMatrixAt(instance,matrix)
  }
  mesh.instanceMatrix.needsUpdate=true
  mesh.computeBoundingSphere()
 })
}
