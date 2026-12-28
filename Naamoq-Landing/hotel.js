import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import face from 'three/examples/fonts/helvetiker_bold.typeface.json'

const font=new FontLoader().parse(face)
const white=0xfffcf4, ivory=0xf2efe9, trim=0xd6dce5, blue=0x1643e7, deep=0x112982, navy=0x122647, brass=0xeaa84c, oak=0xb5784c, pine=0x205953, teal=0x44bcb1, melon=0xf4874a
const pi=Math.PI
function group(p,x=0,y=0,z=0,angle=0){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.y=angle;p.add(g);return g
}
// Batch the static architecture separately from the sliding floors and exterior.
function batch(g){
  g.updateWorldMatrix(true,true)
  const inverse=g.matrixWorld.clone().invert(), byType=new Map(),transform=new T.Matrix4()
  g.traverse(m=>{
    if(!m.isMesh)return
    const geom=m.geometry.index?m.geometry.toNonIndexed():m.geometry
    transform.multiplyMatrices(inverse,m.matrixWorld)
    geom.applyMatrix4(transform)
    geom.deleteAttribute('uv')
    const n=geom.attributes.position.count, data=new Float32Array(n*3)
    const c=m.userData.color
    for(let i=0;i<n;i++)c.toArray(data,3*i)
    geom.setAttribute('color',new T.BufferAttribute(data,3))
    if(!byType.has(m.material))byType.set(m.material,[])
    byType.get(m.material).push(geom)
  })
  g.clear()
  for(const [mat,parts] of byType){
    const m=new T.Mesh(mergeGeometries(parts),mat)
    m.receiveShadow=true;m.castShadow=!mat.transparent
    g.add(m)
  }
}
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.65})
const lacquer=new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.21})
const glass=new T.MeshStandardMaterial({vertexColors:true,metalness:.33,transparent:true,opacity:.43,depthWrite:false,roughness:.12})
const lit=new T.MeshBasicMaterial({vertexColors:true})
function piece(g,geom,x,y,z,color,mat=paint){
  const m=new T.Mesh(geom,mat)
  m.userData.color=new T.Color(color)
  m.position.set(x,y,z);g.add(m);return m
}
function box(g,x,y,z,w,h,d,c,r=0,m=paint){
  return piece(g,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,c,m)
}
function cyl(g,x,y,z,r,h,c,top=r,m=paint,sides=16){
  return piece(g,new T.CylinderGeometry(top,r,h,sides),x,y,z,c,m)
}
function ball(g,x,y,z,w,h,d,c,m=paint){
  const geo=new T.SphereGeometry(1,10,8)
  return piece(g,geo.scale(w,h,d),x,y,z,c,m)
}
function bar(g,a,b,r,c,mat=paint){
  const A=new T.Vector3(...a),B=new T.Vector3(...b),mid=A.clone().lerp(B,.5)
  const rod=cyl(g,mid.x,mid.y,mid.z,r,A.distanceTo(B),c,r,mat,8)
  rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize())
  return rod
}
function deck(g,x,y,z,w,h,d,r,c){
  const s=new T.Shape()
  const a=w/2-r,b=d/2-r
  s.moveTo(-a,-d/2);s.lineTo(a,-d/2);s.absarc(a,-b,r,-pi/2,0)
  s.lineTo(w/2,b);s.absarc(a,b,r,0,pi/2);s.lineTo(-a,d/2);s.absarc(-a,b,r,pi/2,pi);s.lineTo(-w/2,-b);s.absarc(-a,-b,r,pi,pi*1.5)
  const geo=new T.ExtrudeGeometry(s,{depth:h-.04,curveSegments:5,bevelSegments:2,bevelSize:.02,bevelThickness:.02})
  geo.rotateX(-pi/2)
  piece(g,geo,x,y-h/2+.02,z,c)
}
function text(g,label,x,y,z,size,c,thick=.023){
  const geo=new TextGeometry(label,{font,size,depth:thick,curveSegments:5,bevelEnabled:true,bevelSegments:2,bevelSize:size*.016,bevelThickness:size*.02})
  geo.center()
  return piece(g,geo,x,y,z,c,lacquer)
}
function plant(g,x,y,z,h,c=0x477937){
  const k=h*.24
  cyl(g,x,y+k*.5,z,k*.63,k,ivory,k*.8)
  cyl(g,x,y+k,z,k*.83,.035,oak)
  for(let i=0;i<6;i++){
    const a=i*2.4,r=.1*h
    const leaf=ball(g,x+r*Math.sin(a),y+h*(i===0?.63:.53),z+r*Math.cos(a),k*.34,h*(i===0?.38:.29),k*.28,i%2?c:0x76a849)
    leaf.rotation.set(Math.cos(a)*.52,0,-Math.sin(a)*.52)
  }
}
function tree(g,x,y,z,h){
  const k=h/3
  cyl(g,x,y+.65*k,z,.09*k,1.3*k,0x67432e,.07*k)
  for(const [a,b,d,r,c] of [[0,1.8,0,.66,0x326447],[.2,2.27,.03,.56,0x4a8452],[-.3,1.6,.2,.43,0x60924d],[-.24,2.45,-.12,.39,0x7bad56],[.24,1.53,.19,.38,0x39734a]]){
    ball(g,x+a*k,y+b*k,z+d*k,r*k,r*k*1.2,r*k,c)
  }
}
function planter(g,x,z,w){
  box(g,x,.13,z,w,.26,.33,white,.04)
  for(let i=0;i<w*5;i++)ball(g,x-w/2+.12+i*.195,.34,z,.17,.16+.05*Math.sin(i*7),.17,i%3===1?0x639449:0x2e7152)
}
function railing(g,x,z,w){
  const n=Math.ceil(w/1.2)
  box(g,x,.34,z,w,.52,.032,0x52859c,0,glass)
  for(let j=0;j<=n;j++)box(g,x-w/2+w*j/n,.33,z,.032,.66,.04,navy)
  box(g,x,.66,z,w+.06,.045,.055,navy)
}
function shell(g,level){
  // Continuous ribbons of balcony glass and a ribbed timber corner.
  const h=2.03
  for(let i=0;i<4;i++){
    const x=(i-1.5)*2.28
    for(const side of [-1,1]){
      const warm=(i+level)%3===1
      box(g,x+side*.55,1,2.005,1.075,h,.035,warm?0xffd09a:0x3873a6,0,glass)
      for(let j=0;j<5;j++)box(g,x+side*(1.02-.062*j),1,1.985,.065,1.98,.085,warm?0xffdeae:0xb5d0e7)
    }
    for(const off of [-1.1,0,1.1])box(g,x+off,1,2.05,.06,h,.068,navy)
    box(g,x,1.79,2.05,2.24,.05,.08,navy)
    if(i!==3)box(g,x+1.14,1,2.37,.11,h,.8,white)
    if((i+level)%2===0)planter(g,x+.2,2.69,1.58)
    else{
      cyl(g,x,.28,2.46,.045,.52,navy)
      cyl(g,x,.55,2.46,.26,.05,white)
      for(const k of [-.48,.48]){
        box(g,x+k,.27,2.48,.35,.1,.34,blue,.04)
        box(g,x+k,.44,2.32,.35,.36,.06,blue,.025)
        box(g,x+k,.12,2.48,.06,.24,.07,navy)
      }
    }
  }
  railing(g,0,2.94,9.34)
  for(const k of [-1,1]){
    const side=group(g,k*4.65,0,0,k*pi/2)
    for(let j=0;j<4;j++){
      const x=-1.91+j*1.24
      box(side,x,1,0,1.18,h,.04,0x315379,0,glass)
      for(const off of [-.59,0,.59])box(side,x+off,1,.03,.055,h,.065,navy)
    }
    box(side,0,1.8,0,5.1,.07,.04,navy)
    box(side,-1.52,1,0,1.74,h,.16,0x70432c)
    for(let j=0;j<16;j++)box(side,-2.35+.11*j,1,.09,.055,h,.17,oak)
    railing(side,.15,.45,4.94)
    planter(side,.88,.23,1.8)
    box(g,k*4.64,1,2.09,.18,h,.19,white)
  }
}
function lamp(g,x,y,z){
  cyl(g,x,y+.16,z,.035,.32,brass)
  cyl(g,x,y+.35,z,.18,.24,0xffdf9d,.112,lit)
}
function bed(g,x,z,w){
  box(g,x,.054,z+.15,w+.53,.035,2.66,0xdcb995,.017)
  box(g,x,.45,z-1.02,w+.14,.9,.13,0x91674f,.05)
  box(g,x,.21,z,w,.38,2.05,oak,.08)
  box(g,x,.51,z,w+.04,.34,2.12,white,.13)
  box(g,x,.68,z+.48,w+.07,.08,.59,blue,.04)
  for(let j of [-.24,.24])box(g,x+w*j,.728,z-.67,w*.44,.16,.47,white,.075).rotation.x=.18
}
function parquet(g){
  for(let j=0;j<23;j++){
    const color=[0xdcb693,0xe4c4a0,0xddbd98,0xebcba6,0xe4c297][(j*13)%5]
    box(g,0,.02,-2.21+j*.2,9.15,.036,.197,color)
  }
}
function rooms(g){
  parquet(g)
  for(const side of [-1,1]){
    const x=side*2.32
    box(g,x,1.02,-2.44,4.42,1.9,.09,side===-1?0x91b0be:0x7ba3ad)
    box(g,x,1.04,-2.35,4.24,.78,.08,oak)
    for(let j=0;j<22;j++)box(g,x-2+.19*j,1,-2.29,.035,.77,.05,0xd39665)
    if(side<0)bed(g,x,-1,2.43)
    else for(const off of [-.95,.95])bed(g,x+off,-1,1.42)
    for(const o of side<0?[-1.55,1.55]:[0]){
      box(g,x+o,.295,-1.83,.52,.59,.56,oak,.03)
      lamp(g,x+o,.6,-1.83)
    }
    box(g,x,1.67,-2.32,1,.52,.08,white)
    box(g,x,1.67,-2.27,.89,.42,.04,blue)
    plant(g,x+1.78,0,1.36,1.15)
    sofa(g,x-1.05,1,1.5,side<0?melon:teal,pi)
    cyl(g,x+.18,.23,.92,.2,.46,navy)
    cyl(g,x+.18,.48,.92,.42,.07,white)
  }
  box(g,0,.99,-.26,.16,1.98,4.6,ivory)
}
function sofa(g,x,z,w,color,angle){
  const f=group(g,x,0,z,angle)
  box(f,0,.23,0,w,.34,.77,color,.14)
  box(f,0,.57,-.31,w,.52,.18,color,.09)
  for(const s of [-1,1]){
    box(f,s*(w/2-.1),.43,0,.2,.35,.78,color,.095)
    box(f,s*w*.22,.53,-.12,.32,.32,.17,ivory,.065).rotation.z=s*.14
  }
}
function restaurant(g){
  parquet(g)
  for(let j=0;j<3;j++){
    cyl(g,2.48+.48*j,.27,-1.87,.182,.52,0xb8774e)
    cyl(g,2.48+.48*j,.61,-1.87,.13,.16,ivory)
  }
  box(g,0,1,-2.5,9,2,.08,0x174360)
  for(const h of [.85,1.36,1.82]){
    box(g,-1.85,h,-2.31,4.64,.07,.3,oak)
    for(let i=0;i<17;i++){
      const x=i*.264-4
      cyl(g,x,h+.16,-2.32,.069,.24,[teal,brass,0x739355,ivory][i%4])
      cyl(g,x,h+.3,-2.32,.032,.12,ivory)
    }
  }
  box(g,-1.9,.48,-1.34,5.12,.96,.8,deep,.04)
  for(let j=0;j<41;j++)box(g,-4.33+.122*j,.44,-.925,.056,.88,.06,blue)
  box(g,-1.9,.98,-1.34,5.24,.12,.92,white,.06)
  for(let j=0;j<5;j++){
    const x=j-3.88
    cyl(g,x,.32,-.44,.05,.64,brass)
    cyl(g,x,.07,-.44,.23,.07,brass)
    cyl(g,x,.67,-.44,.236,.12,melon)
  }
  text(g,"CAFE",2.58,1.45,-2.36,.43,white)
  for(const x of [-3.18,-.93,1.32,3.46]){
    const z=x>1?.92:1.26
    cyl(g,x,.38,z,.078,.74,brass)
    cyl(g,x,.75,z,.61,.09,0xf4c897)
    cyl(g,x,.855,z,.1,.15,white)
    ball(g,x,.987,z,.147,.18,.13,pine)
    for(const sign of [-1,1]){
      cyl(g,x,.82,z+sign*.39,.166,.035,white)
      cyl(g,x+.23*sign,.894,z+sign*.27,.078,.15,0x1c579c)
      cyl(g,x+.23*sign,.969,z+sign*.27,.063,.01,oak)
      box(g,x-.2*sign,.82,z+.346*sign,.02,.022,.196,brass)
      const seat=group(g,x,0,z+sign*.91)
      for(const s of [-1,1])box(seat,s*.16,.21,0,.04,.42,.28,oak)
      box(seat,0,.44,0,.52,.12,.5,blue,.04)
      box(seat,0,.7,sign*.21,.52,.54,.085,blue,.04)
    }
  }
  plant(g,3.82,0,-1.84,1.64)
  plant(g,1.24,0,-1.84,1.34)
}
function luggage(g,x,z,h,c){
  box(g,x,h/2+.05,z,h*.71,h,.29,c,.065)
  for(const s of [-1,1]){
    cyl(g,x+.12*s,h+.18,z,.019,.34,navy)
    ball(g,x+s*.16,.05,z,.05,.05,.05,navy)
  }
  box(g,x,h+.36,z,.28,.055,.065,navy,.021)
  for(let i=-1;i<2;i++)box(g,x+i*.112,h*.56,z+.15,.02,h*.68,.018,deep)
}
function lobby(g){
  for(let j=-4;j<=4;j++){
    for(let k=-2;k<=2;k++){
      box(g,j,.031,k, .99,.027,.99,(k+j)%2?0xe6e4e0:0xf4f4ee)
    }
  }
  box(g,0,1,-2.48,9.25,2,.1,0x204985)
  box(g,-.1,1,-2.38,4.32,2.02,.12,blue)
  text(g,"naamoq",0,1.53,-2.27,.42,white)
  for(let j=0;j<18;j++){
    for(const s of [-1,1])box(g,s*(2.36+j*.128),1,-2.36,.07,2,.17,oak)
  }
  box(g,0,.51,-.98,4.01,1.02,1.02,oak,.1)
  for(let i=0;i<36;i++)box(g,-1.87+i*.107,.49,-.46,.056,.9,.067,0xf0ae73)
  box(g,0,1.04,-.98,4.1,.085,1.12,white,.04)
  for(const x of [-1,1]){
    box(g,x,1.23,-1,.09,.32,.09,navy)
    box(g,x,1.41,-1,.59,.35,.06,navy,.028)
  }
  lamp(g,0,1.08,-.8)
  for(const s of [-1,1]){
    cyl(g,s*3,.05,.72,1.24,.04,0xd4b8a0)
    sofa(g,s*3.79,.78,1.97,blue,-s*pi/2)
    cyl(g,s*2.86,.26,.73,.09,.49,oak)
    cyl(g,s*2.86,.52,.73,.44,.08,ivory)
    plant(g,s*2.86,.56,.74,.39)
    plant(g,s*2.85,0,-1.71,1.53)
    plant(g,s*4.13,0,2.14,1)
  }
  luggage(g,1.22,1.09,.75,blue);luggage(g,1.74,1.25,.55,melon)
  box(g,0,.061,1.62,2.12,.035,2.69,blue)
  for(const s of [-1,1])box(g,s*.93,.084,1.61,.04,.012,2.63,brass)
}

function entry(g){
  for(const k of [-1,1]){
    const side=group(g,k*4.65,0,0,k*pi/2)
    for(let j=0;j<6;j++){
      const x=-2.32+j*.93
      box(side,x,1,0,.9,2,.03,0x274c6b,0,glass)
      box(side,x-.45,1,.06,.055,2,.1,navy)
    }
    box(g,3*k,1,2.15,3.16,2,.05,0x34628a,0,glass)
    for(let j=0;j<=5;j++)box(g,k*(1.38+j*.652),1,2.16,.065,2,.12,navy)
    box(g,1.4*k,1,2.26,.3,2,.36,oak)
    box(g,.625*k,.93,2.2,1.2,1.86,.04,0x75acbd,0,glass)
    box(g,.07*k,.9,2.25,.055,1.8,.065,brass)
    box(g,.19*k,.91,2.32,.043,.45,.055,brass)
    cyl(g,k*1.4,.84,3.54,.049,1.68,brass)
    planter(g,3.24*k,2.82,2.17)
  }
  deck(g,0,1.84,3.01,3.73,.36,2.16,.18,blue)
  deck(g,0,1.67,3.01,3.73,.067,2.16,.18,brass)
  text(g,'naamoq',0,1.85,4.11,.225,white)
}
function parasol(g,x,z){
  cyl(g,x,.6,z,.03,1.2,white)
  cyl(g,x,.08,z,.17,.12,navy)
  for(let i=0;i<12;i++){
    const a=i*pi/6,b=(i+1)*pi/6
    const tri=new T.BufferGeometry()
    tri.setAttribute('position',new T.Float32BufferAttribute([0,.34,0,.78*Math.sin(a),0,.78*Math.cos(a),.78*Math.sin(b),0,.78*Math.cos(b)],3))
    tri.computeVertexNormals()
    piece(g,tri,x,1.09,z,i%2?white:blue)
    const mid=(a+b)/2
    box(g,x+.75*Math.sin(mid),1.05,z+.75*Math.cos(mid),.397,.1,.02,i%2?white:blue).rotation.y=mid
  }
  ball(g,x,1.45,z,.053,.065,.053,white)
}
function roof(g){
  deck(g,0,.034,0,9.94,.078,5.65,.4,0xe6c5a1)
  for(let i=-12;i<=12;i++)box(g,0,.078,i*.21,9.62,.01,.009,0xb59a76)
  // Inset turquoise pool and ladder on the terrace.
  deck(g,2.29,.14,.22,4.33,.22,3.8,.48,white)
  deck(g,2.29,.243,.22,3.99,.06,3.44,.36,0x2cbbd6)
  for(let j=-6;j<=6;j++){
    for(let k=-6;k<=6;k++){
      if((j*k)%3!==0)continue
      const x=2.29+.28*j,z=.22+.23*k
      box(g,x,.277,z,.075+.055*Math.sin(j*k),.009,.024,0x8ae3ef).rotation.y=Math.sin(j+k)*.39
    }
  }
  for(const z of [.16,.61]){
    const r=new T.TorusGeometry(.2,.025,6,16,pi)
    piece(g,r,.34,.42,z,ivory,lacquer)
    for(const x of [.14,.54])cyl(g,x,.336,z,.025,.17,ivory)
  }
  for(const x of [-3.83,-2.71,-1.59]){
    box(g,x,.19,.7,.76,.19,1.75,oak,.05)
    box(g,x,.32,1,.74,.12,1.2,white,.055)
    box(g,x,.52,.097,.74,.15,.77,white,.06).rotation.x=.59
    box(g,x,.405,1.31,.758,.05,.37,blue,.02)
    box(g,x,.69,.026,.56,.155,.29,blue,.05).rotation.x=.59
  }
  parasol(g,-3.21,-.65);parasol(g,-.99,-.62)
  for(const x of [-4.39,-.18])plant(g,x,.08,2.18,.96)
  planter(g,-2.6,2.5,2.82)
  for(const k of [-1,1]){
    const side=group(g,k*4.87,0,0,k*pi/2)
    railing(side,0,0,4.91)
  }
  railing(g,0,2.68,9.44)
  box(g,0,.31,-2.63,9.55,.63,.15,white)
  planter(g,2.26,-2.31,3.75)
  for(const x of [-3.88,-.74])box(g,x,.76,-2.12,.1,1.22,.16,navy)
  box(g,-2.32,.81,-2.12,4.62,.12,.21,navy)
  text(g,'HOTEL',-2.32,1.39,-2.09,.98,blue,.25)
}
function garden(g){
  deck(g,0,-.29,.42,11.8,.54,8.6,.9,ivory)
  deck(g,0,-.49,.42,11.77,.12,8.58,.9,deep)
  deck(g,0,-.09,.42,11.85,.17,8.64,.92,0xd0d6df)
  deck(g,0,-.016,.42,11.78,.065,8.57,.9,ivory)
  for(const side of [-1,1]){
    deck(g,side*3.68,.06,3.56,3.58,.135,1.06,.49,0x729044)
    for(let i=0;i<9;i++){
      ball(g,side*(2.18+i*.36),.26,3.69,.285,.28+Math.sin(i*2)*.06,.29,i%2===0?0x50834b:0x75a24a)
    }
    tree(g,4.87*side,.07,3.21,2.88)
    tree(g,3.84*side,.07,3.45,1.72)
    for(let j=0;j<3;j++){
      const z=-2.67+j*1.56
      cyl(g,5.35*side,.15,z,.39,.3,ivory,.48)
      tree(g,5.35*side,.3,z,2.55+.8*(j%2))
    }
    plant(g,side*1.74,.04,3.46,1.3)
  }
  for(let j=0;j<5;j++)box(g,0,.03,3.21+.31*j,2.65,.05,.28,j===4?trim:0xbec8d3)
  for(let i=0;i<3;i++)box(g,0,-.396+.138*i,4.99-i*.21,3.51-i*.21,.167,.57,white,.036)
  for(let i=0;i<6;i++)box(g,-4+i*.16,.027,4.265,.066,.02,.57,white)
}
// Contact shadows stay attached to furniture when its floor moves.
function contacts(packet,index){
  const c=document.createElement('canvas')
  c.width=768;c.height=512
  const ctx=c.getContext('2d')
  ctx.scale(64,64);ctx.translate(6,4)
  function spot(x,z,w,d,alpha){
    ctx.save()
    ctx.translate(x,z);ctx.scale(w,d)
    const grad=ctx.createRadialGradient(0,0,0,0,0,1)
    grad.addColorStop(0,'rgba(13,22,42,'+alpha+')');grad.addColorStop(.45,'rgba(15,20,37,'+alpha*.65+')');grad.addColorStop(1,'rgba(15,20,37,0)')
    ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  if(index===0){
    spot(0,-1,3.3,1.12,.42)
    for(const s of [-1,1]){
      spot(3.79*s,.78,.88,1.64,.54);spot(2.86*s,.73,.71,.61,.34)
      spot(2.85*s,-1.71,.71,.71,.43);spot(4.13*s,2.14,.5,.52,.29)
    }
    spot(1.5,1.15,1,.45,.5)
  }else if(index===1){
    for(const s of [-1,1]){
      const x=2.32*s
      for(const off of s<0?[0]:[-.95,.95])spot(x+off,-1,s<0?2:1.2,1.7,.65)
      spot(x-1.05,1,1.23,.68,.54);spot(x+.18,.92,.6,.58,.41);spot(x+1.78,1.36,.54,.52,.41)
    }
  }else if(index===2){
    for(const x of [-3.18,-.93,1.32,3.46])spot(x,x>1?.92:1.26,.95,1.38,.43)
    for(let j=0;j<5;j++)spot(j-3.88,-.44,.46,.48,.38)
    spot(-1.9,-1.38,4,1,.43)
  }else{
    for(const x of [-3.83,-2.71,-1.59])spot(x,.7,.77,1.51,.5)
    spot(2.25,.2,3.2,2.7,.3)
  }
  const a=new T.Mesh(new T.PlaneGeometry(12,8),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))
  a.rotation.x=-pi/2;a.position.y=[.071,.072,.042,.089][index]
  a.renderOrder=-1
  packet.add(a)
}
function makeHotel(){
  const model=new T.Group()
  // Floor packets are independently animated. Each packet uses a handful of draw calls.
  const packets=[lobby,rooms,restaurant,roof].map((fn,i)=>{
    const packet=group(model), floor=group(packet), facade=group(packet)
    if(i===0)garden(floor)
    if(i>0){
      deck(floor,0,-.138,0,10.51,.306,6.37,.57,white)
      deck(floor,0,-.254,0,10.54,.066,6.4,.57,i===3?blue:0x9aaecc)
      deck(floor,0,-.329,0,10.09,.093,5.94,.38,oak)
    }
    if(i<3){
      box(floor,0,1,-2.65,9.45,2,.24,ivory)
      for(const side of [-1,1]){
        box(floor,4.64*side,1,-1.83,.2,2,1.61,ivory)
        box(floor,4.64*side,.23,.91,.18,.47,3.94,white)
        box(facade,side*4.76,1,-2.59,.29,2,.46,white)
      }
      // Rear windows and a central stair core remain visible when visitors turn the hotel.
      for(let k of [-3.6,-1.8,1.8,3.6]){
        box(facade,k,1.02,-2.788,1.35,1.38,.08,navy)
        box(facade,k,1.02,-2.84,1.2,1.22,.04,(k>0)===(i%2===0)?0x527596:0xcc9664,0,lacquer)
        box(facade,k,1.02,-2.88,.045,1.26,.06,navy)
        box(facade,k,.36,-2.876,1.5,.08,.26,white)
      }
      box(facade,0,1,-2.82,1.36,2,.09,deep)
      for(let j=0;j<11;j++)box(facade,-.57+j*.115,1,-2.93,.058,2,.17,oak)
      if(i===0)entry(facade)
      else shell(facade,i)
      batch(facade)
    }
    fn(floor);batch(floor);contacts(packet,i)
    return {packet,facade}
  })
  return {model,packets}
}
function environment(){
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const ctx=c.getContext('2d')
  const grad=ctx.createLinearGradient(0,0,0,256)
  for(const [t,v] of [[0,'#a7c9ff'],[.45,'#f8faff'],[.5,'#bad3fa'],[.53,'#3a526e'],[.7,'#d7d2bf'],[1,'#667690']])grad.addColorStop(t,v)
  ctx.fillStyle=grad;ctx.fillRect(0,0,512,256)
  for(let i=0;i<8;i++){
    ctx.fillStyle=i%2?'#fcfaff':'#20346a'
    ctx.fillRect(i*64,57,35,93)
  }
  const texture=new T.CanvasTexture(c);texture.mapping=T.EquirectangularReflectionMapping
  texture.colorSpace=T.SRGBColorSpace
  return texture
}
function shade(){
  const c=document.createElement('canvas');c.width=256;c.height=256
  const ctx=c.getContext('2d')
  ctx.filter='blur(14px)'
  ctx.fillStyle='#071537'
  ctx.fillRect(43,53,170,150)
  const m=new T.Mesh(new T.PlaneGeometry(15.9,13.3),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),opacity:.24,transparent:true,depthWrite:false}))
  m.rotation.x=-pi/2
  return m
}
const ease=(x)=>T.MathUtils.smoothstep(x,0,1)
export function makeScene(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.setClearColor(0,0)
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-8,8,8,-8,.1,150)
  scene.environment=environment();scene.environmentIntensity=.34
  scene.add(new T.HemisphereLight(0xfffcf6,0xb1c5ff,.99))
  const sun=new T.DirectionalLight(0xfff2e2,1.85)
  sun.position.set(-8,13,6)
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-10,right:10,bottom:-10,top:10,near:.1,far:40})
  sun.shadow.normalBias=.022;sun.shadow.bias=-.00032
  scene.add(sun)
  const rim=new T.DirectionalLight(0xbdd5ff,.52)
  rim.position.set(3,8,-6)
  scene.add(rim)
  const {model,packets}=makeHotel()
  scene.add(model)
  const shadow=shade()
  scene.add(shadow)
  let aspect=1,shadowPose=-1
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    aspect=w/h
    renderer.setPixelRatio(Math.min(1.8,window.devicePixelRatio,1450/Math.max(w,h)))
    renderer.setSize(w,h,false)
  }
  resize()
  // Explode along the lift shaft. Each chapter isolates one floor before
  // assembling all the layers in reverse at the end.
  const poses=[
    {fy:[0,2.37,4.74,7.11],theta:.57,phi:.431,center:3.71,width:15.45,height:14.75},
    {fy:[0,12,14.7,17.4],theta:-.34,phi:.78,center:.72,width:15.8,height:12.8},
    {fy:[-12,0,12,14.7],theta:.28,phi:.93,center:.87,width:13.95,height:11.25},
    {fy:[-15,-12,0,12],theta:-.39,phi:.76,center:.82,width:13.8,height:11.15},
    {fy:[0,2.37,4.74,7.11],theta:.52,phi:.47,center:3.65,width:15.45,height:14.75}
  ]
  function render(progress,yaw,tilt){
    const index=Math.min(3,Math.floor(progress)),t=ease(progress-index)
    const a=poses[index],b=poses[index+1]
    const lerp=(v,w)=>v+(w-v)*t
    const param=k=>lerp(a[k],b[k])
    const theta=param('theta')+yaw,phi=T.MathUtils.clamp(param('phi')+tilt,.18,1.33)
    const cy=param('center')
    const steer=Math.min(1,Math.abs(yaw)*.84+Math.abs(tilt)*3)
    // Briefly pull the camera back to frame both plates in the lift transition.
    const lift=Math.sin(t*pi)
    const h=Math.max(param('width')/aspect,param('height'))*(.507+steer*.067+lift*.105)
    Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h})
    camera.updateProjectionMatrix()
    camera.position.set(32*Math.sin(theta)*Math.cos(phi),cy+32*Math.sin(phi),32*Math.cos(theta)*Math.cos(phi))
    camera.lookAt(0,cy,0)
    packets.forEach(({packet,facade},i)=>{
      const y=lerp(a.fy[i],b.fy[i])
      const opened=1-ease((Math.abs(progress-i-1)-.05)/.76)
      packet.position.y=y
      const visibility=1-ease((Math.abs(y-cy)-4.1)/5.8)
      packet.scale.setScalar(Math.max(.001,visibility))
      packet.visible=visibility>.005
      if(i!==3){
        facade.scale.y=Math.max(.001,1-opened)
        facade.visible=opened<.997
      }
    })
    shadow.position.set(.22,-.76,.13)
    const layer=progress<1.5?0:progress<2.5?1:2
    const focus=1-ease(Math.abs(progress-1-layer)/.6)
    shadow.material.opacity=.21*Math.max(focus,1-ease(progress/.52),ease((progress-3.49)/.51))
    if(progress!==shadowPose){renderer.shadowMap.needsUpdate=true;shadowPose=progress}
    renderer.render(scene,camera)
  }
  return {resize,render}
}
