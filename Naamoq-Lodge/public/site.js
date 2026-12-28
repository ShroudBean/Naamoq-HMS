const $=s=>document.querySelector(s)
const all=s=>Array.from(document.querySelectorAll(s))
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
const header=$('header'), menu=$('.toggle'), dialog=$('dialog')
document.documentElement.classList.add('js')
for(const el of [menu,$('.galleryNav'),$('.sceneNav'),$('#reset')])el.hidden=false
function animate(el,delta=10,time=250){
 if(!reduce.matches)el.animate([{opacity:.32,translate:'0 '+delta+'px'},{opacity:1,translate:'0 0'}],{duration:time,easing:'cubic-bezier(.2,.7,.2,1)'})
}
function openMenu(on){
 menu.setAttribute('aria-expanded',on)
 header.classList.toggle('open',on)
 if(on)animate($('#links'),-6,180)
}
menu.onclick=()=>openMenu(!header.classList.contains('open'))
document.addEventListener('click',e=>{if(!menu.contains(e.target))openMenu(false)})
document.addEventListener('focusin',e=>{if(!header.contains(e.target))openMenu(false)})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&header.classList.contains('open')){openMenu(false);menu.focus()}
})
matchMedia('(max-width:960px)').addEventListener('change',()=>openMenu(false))
const links=all('#links a')
function updateHeader(){
 header.classList.toggle('raised',scrollY>24)
 const current=links.find(a=>{
   const rect=$(a.hash).getBoundingClientRect()
   return rect.top<=innerHeight*.33&&rect.bottom>innerHeight*.33
 })
 for(const a of links)if(a===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')
}
updateHeader()
addEventListener('scroll',updateHeader,{passive:true})
addEventListener('resize',updateHeader)

function swipe(area,step){
 let start=null
 area.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true})
 area.addEventListener('touchcancel',()=>{start=null})
 area.addEventListener('touchend',e=>{
  if(!start)return
  const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
  start=null
  if(Math.abs(dx)>46&&Math.abs(dx)>1.5*Math.abs(dy)){
   if(e.cancelable)e.preventDefault()
   step(dx<0?1:-1)
  }
 },{passive:false})
}
const buttons=all('#features button')
const preview=$('#preview'), frame=$('.preview')
const descriptions=['Practice hotel desktop overview, arrivals and room value','Room availability and guest list','Guest register with signatures and hidden ID numbers','Room service and kitchen orders','Guest statement with charges and payments']
let mode=matchMedia('(max-width:700px)').matches?1:0
function show(n){
 const id=(n+buttons.length)%buttons.length
 mode=id
 const b=buttons[id], key=b.dataset.img
 buttons.forEach((button,i)=>button.setAttribute('aria-pressed',i===id))
 const moving=frame.dataset.mode!==key
 frame.dataset.mode=key
 frame.setAttribute('aria-label','Enlarge '+b.textContent.trim().toLowerCase()+' preview')
 frame.href=preview.src='/'+key+'.webp'
 preview.width=id===0?1360:375
 preview.height=id===0?900:850
 preview.alt=descriptions[id]
 if(moving){animate(preview);animate(b.nextElementSibling,4,185)}
}
buttons.forEach((b,i)=>{
 b.disabled=false
 b.onclick=()=>show(i)
 b.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault()
  show(i+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1))
  buttons[mode].focus({preventScroll:true})
 }
})
show(mode)
$('.galleryNav .prev').onclick=()=>show(mode-1)
$('.galleryNav .next').onclick=()=>show(mode+1)
swipe($('.gallery'),step=>show(mode+step))
$('#about .textLink').onclick=()=>show(2)

const scenes=[
 ['lodge','Your hotel,','beautifully run.',$('#lead').textContent,0],
 ['room','Every room,','at a glance.','See who’s arriving, which rooms are ready and where your guests are staying.',1],
 ['table','From table','to room bill.','Send an order to the kitchen, update stock and add the meal to the right room.',3]
]
let scene=0,requested=0
const pics=[$('.scenes picture')]
function picture(i){
 if(!pics[i]){
  const item=document.createElement('picture'),source=document.createElement('source'),img=new Image()
  source.media='(max-width:700px)'
  source.srcset='/'+scenes[i][0]+'-small.webp'
  img.alt=''
  item.append(source,img)
  $('.scenes').append(item)
  img.src='/'+scenes[i][0]+'.webp'
  pics[i]=item
 }
 return pics[i]
}
async function advance(step){
 requested=(requested+step+3)%3
 const id=requested
 const pic=picture(id)
 try{await pic.querySelector('img').decode()}catch{
  if(id===requested){requested=scene;$('#lead').textContent='This scene could not load. Try the arrow again.';pic.remove();pics[id]=null}
  return
 }
 if(id!==requested||id===scene)return
 pics[scene].classList.remove('active')
 scene=id
 pic.classList.add('active')
 const [,title,italic,copy]=scenes[id], em=document.createElement('em')
 em.textContent=italic
 $('h1').replaceChildren(title,document.createElement('br'),em)
 $('#lead').textContent=copy
 $('#number').textContent='0'+(id+1)
 $('.meter i').style.transform='translateX('+id*100+'%)'
 animate($('.herotext [aria-live]'),9,320)
}
$('.sceneNav .prev').onclick=()=>advance(-1)
$('.sceneNav .next').onclick=()=>advance(1)
$('.sceneNav').onkeydown=e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();advance(e.key==='ArrowLeft'?-1:1)}
}
swipe($('.hero'),advance)
for(const link of all('.hero a[href="#product"]'))link.onclick=()=>show(scene?scenes[scene][4]:matchMedia('(max-width:700px)').matches?1:0)
const viewer=$('.viewer'), zoom=$('#zoom')
function scale(large){
 viewer.classList.toggle('large',large)
 zoom.textContent=large?'Fit image':'Zoom in'
 viewer.scrollTo(0,0)
}
function enlarge(){
 if(!dialog.showModal)return location.assign(frame.href)
 const img=new Image()
 img.src=frame.href;img.alt=preview.alt
 viewer.replaceChildren(img)
 scale(false)
 dialog.showModal()
 animate(dialog,7,190)
}
frame.onclick=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey){e.preventDefault();enlarge()}}
$('#enlarge').onclick=enlarge
zoom.onclick=()=>scale(!viewer.classList.contains('large'))
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}

const fields=all('.items input')
function calculate(){
 for(const el of fields.slice(0,2)){
  el.previousElementSibling.disabled=+el.value<=+el.min&&el.validity.valid
  el.nextElementSibling.disabled=+el.value>=+el.max&&el.validity.valid
 }
 const bad=fields.find(el=>!el.validity.valid)
 if(bad){
  $('#balanceLabel').textContent='Check '+bad.labels[0].firstChild.textContent.toLowerCase()
  $('output').textContent=bad.min+' to '+bad.max
  return
 }
 const [n,t,a]=fields.map(el=>+el.value)
 const due=1800*n+70*t-a
 $('#balanceLabel').textContent=due<0?'Refund':'Balance due'
 $('output').textContent='Rs. '+Math.abs(due).toLocaleString('en-IN')
}
fields.forEach((el,i)=>{
 el.disabled=false
 el.oninput=calculate
 if(i===2)return
 el.previousElementSibling.onclick=()=>{el.stepDown();calculate()}
 el.nextElementSibling.onclick=()=>{el.stepUp();calculate()}
})
$('#reset').onclick=()=>{fields.forEach(el=>el.value=el.defaultValue);calculate()}
calculate()
if(!reduce.matches&&'IntersectionObserver' in window){
 const observer=new IntersectionObserver(entries=>{
  for(const item of entries)if(item.isIntersecting){
   observer.unobserve(item.target)
   animate(item.target,16,435)
  }
 })
 all('.intro,.paper,#about figure,.offers,.faq h2').forEach(el=>observer.observe(el))
}
