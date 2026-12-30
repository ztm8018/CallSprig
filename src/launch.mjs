// Windows double-click entry. Only open the expected local page, never an unverified listener.
import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createApp} from './server.mjs'
import {winVault} from './vault.mjs'
import {version} from './pages.mjs'
const lab=process.argv.includes('--evaluation')
const file=fileURLToPath(new URL('../.env',import.meta.url))
if(existsSync(file))process.loadEnvFile(file)
const port=Number(lab?process.env.EVALUATION_PORT||4174:process.env.PORT||4173)
const origin='http://127.0.0.1:'+port
const url=origin+'/'
const options=lab?{evaluationHTML:(await import('./evaluation.mjs')).evaluationHTML}:{}
const server=createApp(process.env,{...options,vault:winVault()})
function open(){
  console.log(url)
  if(process.platform==='win32'&&!process.argv.includes('--no-open')){
    const child=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,detached:true,stdio:'ignore'})
    child.on('error',()=>console.log('请用浏览器打开上方网址。'))
    child.unref()
  }
}
server.once('error',async err=>{
  if(err.code==='EADDRINUSE'){
    try{
      const res=await fetch(origin+'/',{redirect:'error',signal:AbortSignal.timeout(2500)})
      const html=await res.text()
      if(res.ok&&html.includes('V'+version)&&html.includes(lab?'id="replay"':'id=dsPanel')){open();return}
    }catch{}
  }
  console.error('无法启动服务。请检查端口 '+port+' 是否被占用。')
  process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>{
  console.log('服务已启动。请保留此窗口，关闭窗口即可停止服务。')
  open()
})
