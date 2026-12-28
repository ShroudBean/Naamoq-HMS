import {readFileSync,writeFileSync,mkdirSync,cpSync} from "node:fs"
import sharp from "sharp"
import {createElement} from "react"
import {renderToStaticMarkup} from "react-dom/server"
import {MountainSnow} from "lucide-react"

const out=process.argv[2]
if(!out)throw Error("Build directory missing")
mkdirSync(out+"/res/drawable-nodpi",{recursive:true})
mkdirSync(out+"/assets",{recursive:true})
const icon=renderToStaticMarkup(createElement(MountainSnow,{size:24,color:"white",strokeWidth:1.65}))
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#111827"/><g transform="translate(100 90) scale(13)">'+icon+'</g><rect x="223" y="406" width="66" height="15" rx="7" fill="#6199ff"/></svg>'
await sharp(Buffer.from(svg)).resize(512,512).png().toFile(out+"/res/drawable-nodpi/launcher.png")
const src=readFileSync("dist/index.html","utf8")
if(src.includes("data-desk"))throw Error("Expected a standalone practice bundle")
writeFileSync(out+"/assets/index.html",src.replace('<html ','<html data-rnd="true" data-native="true" ').replace('<title>Naamoq • Hotel desk</title>','<title>Naamoq R&amp;D</title>').replace('</head>','<script src="/assets/native.js"></script></head>'))
cpSync('dist/assets',out+'/assets/assets',{recursive:true})
cpSync('android/native.js',out+'/assets/assets/native.js')
