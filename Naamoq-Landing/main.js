const $=s=>document.querySelector(s)
const all=s=>[...document.querySelectorAll(s)]
const sections=all('main section'), copies=all('.copy'), links=all('#links a')
const canvas=$('canvas'),poster=$('#poster'), menu=$('#menu'),panel=$('#links')
const back=$('#back'),next=$('#next'),motion=$('#motion'),rotate=$('#drag')
const system=matchMedia('(prefers-reduced-motion:reduce)')
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
let reduced=system.matches, scene=null, active=-1, aim=0, progress=0,  step=1
let yaw=0,turn=0,tilt=0,lean=0,drag=null,frame=0,last=0
document.documentElement.classList.add('tour')
for(const el of [menu,$('footer'),$('.visual'),motion])el.hidden=false
function motionLabel(){
  const label=reduced?'Enable motion':'Reduce motion'
  motion.title=label;motion.setAttribute('aria-label',label)
  motion.querySelector('path').setAttribute('d',reduced?'M6 5v14l12-7Z':'M8 5v14m8-14v14')
}
function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
function setMotion(off){reduced=off;turn=0;lean=0;motionLabel();schedule()}
motionLabel()
motion.onclick=()=>setMotion(!reduced)
system.addEventListener('change',e=>setMotion(e.matches))
function show(i){
  if(i===active)return
  active=i
  sections.forEach((el,n)=>{
    el.inert=n!==i
    copies[n].classList.toggle('active',n===i)
    if(n===i)links[n].setAttribute('aria-current','step')
    else links[n].removeAttribute('aria-current')
  })
  $('#count').textContent='0'+(i+1)
  document.documentElement.dataset.floor=String(i)
  back.disabled=i===0
  next.setAttribute('aria-label',i===4?'Back to top':'Next chapter')
  next.style.rotate=i===4?'-90deg':'0deg'
  if(!scene){
    if(!reduced && canvas.hidden){
      poster.animate([{opacity:.3,transform:'translateY(12px)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'})
    }
    poster.src='/hotel-'+i+'.webp'
    poster.alt=sections[i].querySelector('.still').alt
  }
}
function paint(now){
  frame=0
  const dt=Math.min((now-last)/1000,.06)
  last=now
  const ease=reduced?1:1-Math.exp(-dt*10)
  const approach=(a,b,s)=>Math.abs(b-a)<.0006?b:a+(b-a)*s
  progress=approach(progress,aim,ease)
  yaw=approach(yaw,turn,drag?1:ease)
  tilt=approach(tilt,lean,drag?1:ease)
  show(Math.round(progress))
  const delta=progress-active
  const copy=copies[active]
  copy.style.translate='0 '+(reduced?0:-92*delta)+'px'
  copy.style.opacity=reduced?'1':String(1-Math.pow(Math.abs(delta)*2,3)*.92)
  $('.track i').style.transform='scaleX('+((1+progress)/5)+')'
  if(scene)scene.render(progress,yaw,tilt)
  if(progress!==aim||yaw!==turn||tilt!==lean)schedule()
}
function sync(){
  const target=clamp(scrollY/step,0,4)
  if(Math.round(aim)!==Math.round(target)){turn=0;lean=0;openMenu(false)}
  aim=target;schedule()
}
function resize(){
  step=sections[0].getBoundingClientRect().height||innerHeight
  scene?.resize()
  sync()
}
window.addEventListener('resize',resize)
window.addEventListener('scroll',sync,{passive:true})
function go(i){
  const to=clamp(i,0,4)
  history.replaceState(null,'','#'+sections[to].id)
  turn=0;lean=0
  window.scrollTo({top:sections[to].offsetTop,behavior:reduced?'instant':'smooth'})
  schedule()
}
// A mouse notch is often shorter than the browser's snap threshold.
// Group trackpad inertia into a single change, leaving touch and zoom native.
let wheelTotal=0, wheelAt=-Infinity, wheelLock=0
window.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||!panel.hidden||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return
  e.preventDefault()
  const now=performance.now()
  const quiet=now-wheelAt>170
  if(quiet||Math.sign(wheelTotal)!==Math.sign(e.deltaY))wheelTotal=0
  wheelAt=now
  if(now<wheelLock)return
  if(!quiet && wheelLock && now-wheelLock<400 && Math.abs(e.deltaY)<30)return
  wheelTotal+=e.deltaY*(e.deltaMode===1?24:e.deltaMode===2?step:1)
  if(Math.abs(wheelTotal)<34)return
  const destination=clamp(active+Math.sign(wheelTotal),0,4)
  wheelTotal=0
  if(destination===active)return
  wheelLock=now+(reduced?210:640)
  go(destination)
},{passive:false})
function openMenu(on){
  panel.hidden=!on
  menu.setAttribute('aria-expanded',on)
  menu.querySelector('span').textContent=on?'Close':'Menu'
  if(on&&!reduced)panel.animate([{opacity:0,transform:'translateY(-9px)'},{opacity:1,transform:'none'}],{duration:210})
}
menu.onclick=()=>openMenu(panel.hidden)
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]')
  if(!menu.contains(e.target))openMenu(false)
  if(!a)return
  e.preventDefault()
  go(sections.findIndex(el=>el.id===a.hash.slice(1)))
})
document.addEventListener('focusin',e=>{if(!menu.contains(e.target)&&!panel.contains(e.target))openMenu(false)})
back.onclick=()=>go(active-1)
next.onclick=()=>go(active===4?0:active+1)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!panel.hidden){openMenu(false);menu.focus();return}
  if(e.ctrlKey||e.metaKey||e.altKey||!panel.hidden)return
  if(e.target===canvas&&['ArrowLeft','ArrowRight','Home'].includes(e.key)){
    e.preventDefault()
    turn=e.key==='Home'?0:turn+(e.key==='ArrowLeft'?-.36:.36);lean=0;schedule();return
  }
  if(['PageUp','PageDown','ArrowDown','ArrowUp'].includes(e.key)){
    e.preventDefault()
    go(active+(['PageUp','ArrowUp'].includes(e.key)?-1:1))
  }
})
rotate.onclick=()=>{turn+=Math.PI/2;lean=0;schedule()}
canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,yaw,tilt,id:e.pointerId}
}
canvas.onpointermove=e=>{
  if(drag&&e.pointerId===drag.id){
    turn=drag.yaw-(e.clientX-drag.x)*5/canvas.clientWidth
    if(e.pointerType!=='touch')lean=clamp(drag.tilt+(e.clientY-drag.y)*.0025,-.16,.32)
  }else if(!reduced&&!drag&&Math.abs(progress-active)<.025&&e.pointerType==='mouse'&&Math.abs(turn)<=.11){
    const bounds=canvas.getBoundingClientRect()
    turn=((e.clientX-bounds.left)/bounds.width-.5)*.2
    lean=((e.clientY-bounds.top)/bounds.height-.5)*.12
  }
  schedule()
}
canvas.onlostpointercapture=()=>{drag=null}
canvas.onpointerleave=()=>{if(!drag&&Math.abs(turn)<.11){turn=lean=0;schedule()}}
function fallback(){
  scene=null;canvas.hidden=true;rotate.hidden=true
  poster.src='/hotel-'+active+'.webp';poster.alt=sections[active].querySelector('.still').alt
  poster.hidden=false
}
canvas.addEventListener('webglcontextlost',fallback)
resize()
const route=sections.findIndex(el=>'#'+el.id===location.hash)
if(route>=0){window.scrollTo({top:sections[route].offsetTop,behavior:'instant'});aim=route}
progress=aim;show(Math.round(progress))
async function load(){
  if(!window.WebGL2RenderingContext||!canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'}))return fallback()
  try{
    const {makeScene}=await import('./hotel.js')
    scene=makeScene(canvas)
    scene.render(progress,0,0)
    poster.hidden=true;rotate.hidden=false
    if(!reduced && progress===0 && !drag){
      yaw=-.39;tilt=.14
      copies[0].animate([{translate:'0 12px',opacity:.4},{translate:'0 0',opacity:1}],{duration:580,easing:'ease-out'})
    }
    schedule()
  }catch(error){console.warn('Using the illustrated tour.',error);fallback()}
}
load()

