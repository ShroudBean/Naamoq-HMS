// Loaded only from the bundled Android assets.
window.print=()=>PracticeExport.printDesk()
window.practiceBack=()=>{
  const popup=Array.from(document.querySelectorAll('dialog[open]')).pop()
  if(popup){
    popup.dispatchEvent(new Event("cancel",{cancelable:true}))
    return true
  }
  const back=document.querySelector('.roomBar button,.stay .return')
  if(back){back.click();return true}
  const nav=document.querySelector('nav button')
  if(nav&&!nav.classList.contains("chosen")){nav.click();return true}
  return false
}
const original=HTMLAnchorElement.prototype.click
HTMLAnchorElement.prototype.click=function(){
  if(this.download&&this.download.endsWith('.csv')&&this.href.startsWith("blob:")){
    const name=this.download
    fetch(this.href).then(r=>r.text()).then(data=>PracticeExport.saveCSV(name,data))
    return
  }
  original.call(this)
}
