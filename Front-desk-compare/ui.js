const main=document.querySelector('main')
let view=innerWidth<810?'redesign':'both'
let device=innerWidth<1150?'phone':'desktop'
function render(){
  main.dataset.device=device
  document.querySelectorAll('button').forEach(button=>{
    button.setAttribute('aria-pressed',String(button.dataset.view===view||button.dataset.device===device))
  })
  for(const section of main.children){
    section.hidden=view!=='both'&&view!==section.id
    if(section.hidden)continue
    const stage=section.querySelector('.stage'),app=section.querySelector('iframe')
    const width=device==='phone'?375:Math.max(1320,stage.clientWidth)
    const scale=Math.min(1,stage.clientWidth/width)
    app.style.width=width+'px'
    app.style.height=Math.ceil(stage.clientHeight/scale)+'px'
    app.style.transform='scale('+scale+')'
  }
}
document.querySelectorAll('button').forEach(button=>button.onclick=()=>{
  if(button.dataset.view)view=button.dataset.view
  if(button.dataset.device)device=button.dataset.device
  render()
})
window.addEventListener('resize',render)
render()
