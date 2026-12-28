import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {server} from './server.mjs'
if (!server.listening) await once(server,'listening')
if (process.platform==='win32') {
  spawn('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:'+server.address().port],{windowsHide:true}).unref()
}
