import {useEffect, useState} from "react"
import {Download, X} from "lucide-react"

type Prompt = Event & {prompt():Promise<void>;userChoice:Promise<{outcome:string}>}
const standalone=()=>document.documentElement.dataset.native==="true" || window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & {standalone?:boolean}).standalone
export function Install({t}:{t:(key:string)=>string}){
  const [install,offer]=useState<Prompt>()
  const [help,setHelp]=useState(false)
  const [installed,setInstalled]=useState(standalone)
  useEffect(()=>{
    function ready(e:Event){e.preventDefault();offer(e as Prompt)}
    function done(){offer(undefined);setInstalled(true);setHelp(false)}
    window.addEventListener("beforeinstallprompt",ready)
    window.addEventListener("appinstalled",done)
    return ()=>{
      window.removeEventListener("beforeinstallprompt",ready)
      window.removeEventListener("appinstalled",done)
    }
  },[])
  if(installed)return null
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1)
  async function run(){
    if(!install){setHelp(true);return}
    offer(undefined)
    try {
      await install.prompt()
      if((await install.userChoice).outcome==="accepted")setInstalled(true)
    }catch{setHelp(true)}
  }
  return <>
    <button className="installDemo" onClick={run}><Download/>{t("installDemo")}</button>
    {help&&<dialog className="installHelp" ref={el=>{if(el&&!el.open)el.showModal()}}
      onCancel={()=>setHelp(false)} aria-label={t("installDemo")}>
      <div className="title"><h2>Naamoq HMS · R&amp;D</h2>
      <button aria-label={t("close")} onClick={()=>setHelp(false)}><X/></button></div>
      <p>{t(apple?"installApple":/Android/.test(navigator.userAgent)?"installAndroid":"installDesktop")}</p>
      {install&&<button className="primary" onClick={()=>{setHelp(false);void run()}}>{t("installDemo")}</button>}
      <small>{t("localDemo")}</small>
    </dialog>}
  </>
}
