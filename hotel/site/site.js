const choose=s=>document.querySelector(s)
const toggle=choose('.toggle'), header=choose('header')
const motion=matchMedia('(prefers-reduced-motion:reduce)')
document.documentElement.classList.add('js')
function menu(state){
 toggle.setAttribute('aria-expanded',String(state))
 choose('nav').classList.toggle('open',state)
 toggle.querySelector('path').setAttribute('d',state?'M5 5l14 14M19 5 5 19':'M3 8h18M3 16h18')
}
toggle.onclick=()=>menu(toggle.getAttribute('aria-expanded')!=='true')
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){menu(false);toggle.focus()}
})
document.addEventListener('click',e=>{if(!toggle.contains(e.target))menu(false)})
header.addEventListener('focusout',e=>{if(e.relatedTarget&&!header.contains(e.relatedTarget))menu(false)})
const links=[...document.querySelectorAll('#links a')]
function current(){
 header.classList.toggle('raised',scrollY>15)
 const page=links.filter(a=>choose(a.hash).getBoundingClientRect().top<=innerHeight*.38)
  .sort((a,b)=>choose(b.hash).offsetTop-choose(a.hash).offsetTop)[0]
 for(const a of links)if(a===page)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')
}
current()
addEventListener('scroll',current,{passive:true})
const buttons=[...document.querySelectorAll('#features button')]
const preview=choose('#preview'), device=choose('.device')
let index=0
function show(n){
 index=(n+buttons.length)%buttons.length
 buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)))
 const b=buttons[index]
 preview.src=device.href='/'+b.dataset.img+'.webp'
 preview.alt=b.querySelector('span').firstChild.textContent+' on mobile'
 device.setAttribute('aria-label','Enlarge '+preview.alt)
 if(!motion.matches)preview.animate([{opacity:.45,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:200,easing:'ease-out'})
}
buttons.forEach((b,i)=>{
 b.onclick=()=>show(i)
 b.onkeydown=e=>{
  if(!['ArrowRight','ArrowLeft'].includes(e.key))return
  e.preventDefault()
  show(index+(e.key==='ArrowRight'?1:-1))
  buttons[index].focus({preventScroll:true})
 }
})
for(const [i,b] of document.querySelectorAll('.step').entries()){
 b.hidden=false;b.onclick=()=>show(index+(i?1:-1))
}
let start, swiped=false
device.addEventListener('pointerdown',()=>{swiped=false})
device.addEventListener('touchstart',e=>{swiped=false;start=e.touches.length===1?e.touches[0]:null},{passive:true})
device.addEventListener('touchend',e=>{
 if(!start)return
 const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY
 start=null
 if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.5){swiped=true;show(index+(dx<0?1:-1))}
})
const dialog=choose('dialog'), viewer=choose('.viewer'), zoom=choose('#zoom')
function scale(large){
 viewer.classList.toggle('large',large)
 zoom.textContent=large?'Fit image':'Zoom in'
 viewer.scrollTo(0,0)
}
document.querySelectorAll('[data-enlarge]').forEach(a=>a.onclick=e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||!dialog.showModal)return
 e.preventDefault()
 if(a===device&&swiped&&e.detail){swiped=false;return}
 viewer.replaceChildren(a.querySelector('img').cloneNode(false))
 const img=viewer.querySelector('img')
 for(const k of ['id','width','height'])img.removeAttribute(k)
 scale(false)
 dialog.showModal()
})
zoom.onclick=()=>scale(!viewer.classList.contains('large'))
choose('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
const inputs=Array.from(document.querySelectorAll('.paper input'))
function calculate(){
 const error=inputs.find(x=>!x.checkValidity())
 if(error){
  choose('#balanceLabel').textContent='Check '+error.getAttribute('aria-label').toLowerCase()
  choose('output').textContent=error.min+' to '+error.max
  return
 }
 const [n,t,a]=inputs.map(i=>+i.value)
 const balance=1800*n+70*t-a
 choose('#balanceLabel').textContent=balance<0?'Refund':'Balance'
 choose('output').textContent='Rs. '+Math.abs(balance).toLocaleString('en-IN')
}
inputs.forEach(i=>{i.disabled=false;i.oninput=calculate})
calculate()
if(!motion.matches&&'IntersectionObserver' in window){
 const firstView=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries)if(isIntersecting){
   firstView.unobserve(target)
   if(!motion.matches)target.animate([{opacity:.5,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.7,.2,1)'})
  }
 })
 document.querySelectorAll('.deviceScene,.paper,.story h2').forEach(el=>firstView.observe(el))
}
