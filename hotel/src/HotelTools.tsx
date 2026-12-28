import {useEffect,useRef,useState} from "react"
import {Building2,ChevronDown,PenLine,X,ImagePlus} from "lucide-react"
import type {Tools} from "./operations"
import {defaultBrand, type Branding} from "./domain"

type T=Tools["t"]
export function Signature({value,onChange,t,title}:{value?:string;onChange:(s:string)=>void;t:T;title:string}){
 const c=useRef<HTMLCanvasElement>(null), pointer=useRef<number|null>(null)
 const [open,set]=useState(false)
 useEffect(()=>{
   if(!open||!value)return
   const img=new Image()
   img.onload=()=>{if(c.current&&pointer.current===null)c.current.getContext("2d")?.drawImage(img,0,0)}
   img.src=value
   return ()=>{img.onload=null}
 },[open,value])
 function stroke(e:React.PointerEvent<HTMLCanvasElement>,start=false){
   if(start) {
     if(pointer.current!==null)return
     pointer.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId)
   }
   if(pointer.current!==e.pointerId)return
   const el=e.currentTarget, rect=el.getBoundingClientRect(),g=el.getContext("2d")!
   const x=(e.clientX-rect.left)*el.width/rect.width,y=(e.clientY-rect.top)*el.height/rect.height
   g.lineWidth=3;g.lineJoin="round";g.lineCap="round";g.strokeStyle="#152344"
   if(start){g.beginPath();g.moveTo(x,y)}
   else {g.lineTo(x,y);g.stroke();g.beginPath();g.moveTo(x,y)}
 }
 function finish(e:React.PointerEvent<HTMLCanvasElement>){
   if(pointer.current!==e.pointerId)return
   stroke(e);pointer.current=null
   const el=e.currentTarget
   if(el.getContext("2d")!.getImageData(0,0,el.width,el.height).data.some(x=>x!==0))onChange(el.toDataURL())
 }
 return <div className="signPad">
   <button type="button" aria-expanded={open} onClick={()=>set(!open)}><PenLine/>{title}{value?" ✓":""}<ChevronDown/></button>
   {open&&<>
     <canvas ref={c} aria-label={title} width={540} height={200} onPointerDown={e=>stroke(e,true)} onPointerMove={e=>stroke(e)} onPointerUp={finish} onPointerCancel={finish}/>
     <div className="title"><small>{t("draw")}</small><button type="button" onClick={()=>{c.current?.getContext("2d")?.clearRect(0,0,540,200);onChange("")}}>{t("clear")}</button></div>
   </>}
 </div>
}
async function resize(file:File,qr:boolean) {
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8000000)throw Error()
 const bitmap=await createImageBitmap(file)
 try{
  const canvas=document.createElement("canvas")
  let ratio=Math.min(1,(qr?540:360)/Math.max(bitmap.width,bitmap.height))
  for(let i=0;i<4;i++){
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
    const ctx=canvas.getContext("2d")!
    ctx.fillStyle="white";ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    const out=canvas.toDataURL(qr?"image/png":"image/jpeg",.9)
    if(out.length<150000)return out
    ratio*=.75
  }
  throw Error()
 }finally{bitmap.close()}
}
export function Profile({h,t,save,busy}:Tools){
 const [draft,set]=useState<Branding>(h.brand??defaultBrand)
 const [name,rename]=useState(h.property??"")
 const [err,error]=useState(false),[upload,loading]=useState(false)
 // Track the last form baseline independently of the latest cloud snapshot.
 const saved=JSON.stringify([h.property??"",h.brand??defaultBrand])
 const [baseline,reset]=useState(saved)
 const changed=JSON.stringify([name,draft])!==baseline
 const stale=changed&&baseline!==saved
 function revert(){set(h.brand??defaultBrand);rename(h.property??"");reset(saved);error(false)}
 useEffect(()=>{
   if(!changed||saved===JSON.stringify([name,draft])){
     set(h.brand??defaultBrand);rename(h.property??"");reset(saved)
   }
 },[saved,changed,name,draft,h.brand,h.property])
 return <article className="pad branding">
 <div className="title"><h2><Building2/>{t("profile")}</h2></div>
 <form className="stack" onSubmit={e=>{e.preventDefault();if(name.trim()&&!stale)void save(a=>{a.brand=draft;a.property=name.trim()})}}>
 <label>{t("property")}<input required name="property" value={name} onChange={e=>rename(e.target.value)} maxLength={40}/></label>
 {(["address","phone","pan","footer"] as const).map((key,i)=><label key={key}>{t(key)}
  <input value={draft[key]} name={key} maxLength={[140,32,32,180][i]} onChange={e=>set({...draft,[key]:e.target.value})}/></label>)}
 <div className="brandMedia">{(["logo","qr"] as const).map(key=><div key={key}>
 <label><ImagePlus/>{t(key==="logo"?"brandLogo":"paymentQR")}
 <input type="file" accept="image/png,image/jpeg,image/webp" name={key} disabled={upload} onChange={async e=>{
   const file=e.target.files?.[0];if(!file)return
   e.target.value="";error(false);loading(true)
   try{const img=await resize(file,key==="qr");set(old=>({...old,[key]:img}))}catch{error(true)}finally{loading(false)}
 }}/></label>
 {draft[key]&&<><img alt={key} src={draft[key]}/><button type="button" onClick={()=>set({...draft,[key]:""})}><X/>{t("clear")}</button></>}
 </div>)}</div>
 {err&&<p role="alert">{t("fileError")}</p>}
 {stale&&<p role="alert">{t("stale")}</p>}
 <div className="actions">
 {changed&&<button type="button" onClick={revert}>{t("discard")}</button>}
 <button className="primary" disabled={upload||busy||!name.trim()||stale}>{t("save")}</button></div>
 </form></article>
}
