import {spawn,execFile} from 'node:child_process'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {existsSync} from 'node:fs'
import {createInterface} from 'node:readline'

const worker=fileURLToPath(new URL('../speech/stream.py',import.meta.url))
const root=join(process.env.LOCALAPPDATA||'', 'HuifangAI','speech-v1')
const python=join(root,'venv','Scripts','python.exe')
const model=join(root,'sherpa-onnx-streaming-zipformer-zh-14M-2023-02-23')
const weights=['tokens.txt','encoder-epoch-99-avg-1.int8.onnx','decoder-epoch-99-avg-1.onnx','joiner-epoch-99-avg-1.int8.onnx'].map(f=>join(model,f))
const qwen=join(root,'sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25')
weights.push(join(root,'silero_vad.onnx'),...['conv_frontend.onnx','encoder.int8.onnx','decoder.int8.onnx','tokenizer/merges.txt','tokenizer/vocab.json','tokenizer/tokenizer_config.json'].map(f=>join(qwen,f)))
export const installed=()=>process.platform==='win32'&&[worker,python,...weights].every(x=>existsSync(x))

// One live stream per local server. The caller owns an unguessable, short-lived stop handle.
export function speechService(){
 let current
 return (route,data,res,reply)=>{
  const {SystemRoot,LOCALAPPDATA,PATH,TEMP,TMP,USERPROFILE,APPDATA}=process.env
  const config={windowsHide:true,env:{SystemRoot,LOCALAPPDATA,PATH,TEMP,TMP,USERPROFILE,APPDATA}}
  if(route==='/api/speech/devices'){
   if(!installed())return reply(res,503,{error:'请先安装语音组件。'})
   return execFile(python,['-B','-X','utf8','-u',worker,'devices'],{...config,timeout:6000,maxBuffer:64000},(err,stdout)=>{
    try{
     const list=JSON.parse(stdout)
     if(err||!Array.isArray(list.devices))throw Error()
     reply(res,200,{devices:list.devices})
    }catch{reply(res,503,{error:'读取麦克风列表失败，请检查输入设备。'})}
   })
  }
  if(data.device!==undefined&&(data.mode!=='mic'||typeof data.device!=='string'||!/^[0-9a-f]{16}$/.test(data.device)))return reply(res,400,{error:'请选择可用的麦克风。'})
  if(typeof data.id!=='string'||!/^[a-f0-9-]{36}$/.test(data.id))return reply(res,400,{error:'无效的转写编号。'})
  if(route==='/api/speech/stop'){
   if(current?.id!==data.id)return reply(res,404,{error:'转写已结束。'})
   current.stop();return reply(res,200,{stopping:true})
  }
  if(!['demo','wechat','mic'].includes(data.mode)||data.mode!=='demo'&&data.consent!==true)return reply(res,400,{error:'请确认双方同意本次转写。'})
  if(!installed())return reply(res,503,{error:'请先双击 Setup-Speech.cmd 安装本机语音组件。'})
  if(current)return reply(res,409,{error:'另一个页面正在转写，请先结束那次通话。'})
  const child=spawn(python,['-B','-X','utf8','-u',worker,data.mode,...(data.device?[data.device]:[])],{...config,stdio:['pipe','pipe','ignore']})
  let stopped=false,finished=false,timer
  const stop=(disconnect=false)=>{
   if(stopped)return
   stopped=true
   child.stdin.end('stop\n')
   timer=setTimeout(()=>child.kill(),disconnect?3000:20000)
  }
  current={id:data.id,stop}
  child.stdin.on('error',()=>{})
  res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'})
  res.flushHeaders()
  const output=obj=>{if(!res.destroyed&&!res.writableEnded)res.write(JSON.stringify(obj)+'\n')}
  const lines=createInterface({input:child.stdout})
  lines.on('line',line=>{
   try{
    const event=JSON.parse(line)
    if(event.event==='end'||event.event==='error')finished=true
    output(event)
   }catch{stop()}
  })
  const close=()=>{
   if(current?.id!==data.id)return
   current=null;clearTimeout(timer)
   if(!finished)output({event:'error',code:'interrupted'})
   res.end()
  }
  child.once('error',close)
  child.once('close',close)
  res.once('close',()=>{if(current?.id===data.id)stop(true)})
 }
}
