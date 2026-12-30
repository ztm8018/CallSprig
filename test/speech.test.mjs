import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {createApp} from '../src/server.mjs'
import {installed} from '../src/speech.mjs'

async function local(t,options){
 const server=createApp({},options).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>{server.closeAllConnections();server.close()})
 const origin='http://127.0.0.1:'+server.address().port
 const post=(data,route='start',source=origin)=>fetch(origin+'/api/speech/'+route,{
  method:'POST',headers:{Origin:source,'X-Analyze':'1','Content-Type':'application/json'},body:JSON.stringify(data)
 })
 return {origin,post}
}

test('实时通话限制来源、授权和模式，评测页无法访问语音服务',async t=>{
 const {post,origin}=await local(t)
 const id=randomUUID()
 assert.equal((await post({mode:'demo',id},'start','https://example.invalid')).status,403)
 for(const mode of ['wechat','mic','other'])assert.equal((await post({mode,id})).status,400)
 assert.equal((await post({mode:'mic',id,consent:'true'})).status,400)
 assert.equal((await post({mode:'mic',id,consent:true,device:'bad'})).status,400)
 assert.equal((await post({},'devices','https://example.invalid')).status,403)
 assert.equal((await post({id},'stop')).status,404)
 assert.equal((await (await fetch(origin+'/api/speech/status')).json()).installed,installed())
 const lab=await local(t,{evaluationHTML:'lab'})
 assert.equal((await fetch(lab.origin+'/api/speech/status')).status,404)
 assert.equal((await lab.post({mode:'demo',id})).status,404)
 assert.equal((await lab.post({},'devices')).status,404)
})

test('用本机合成语音验证实时字幕、单会话和主动结束，不访问麦克风',{skip:!installed(),timeout:20000},async t=>{
 const {post}=await local(t)
 const id=randomUUID()
 const response=await post({mode:'demo',id})
 assert.equal(response.status,200)
 assert.equal((await post({mode:'demo',id:randomUUID()})).status,409)
 assert.equal((await post({id:randomUUID()},'stop')).status,404)
 let buf='',stopped=false
 for await(const chunk of response.body.pipeThrough(new TextDecoderStream())){
  buf+=chunk
  if(!stopped&&buf.includes('"final":false')){
   assert.equal((await post({id},'stop')).status,200)
   stopped=true
  }
 }
 assert.ok(stopped)
 const events=buf.trim().split('\n').map(x=>JSON.parse(x))
 assert.ok(events.some(x=>x.event==='text'&&x.final&&x.text))
 assert.equal(events.at(-1).event,'end')
})

test('速记只枚举设备名称和本机代号，不返回硬件地址或打开麦克风',{skip:!installed()},async t=>{
 const {post}=await local(t)
 const res=await post({},'devices')
 assert.equal(res.status,200)
 const list=(await res.json()).devices
 assert.ok(Array.isArray(list))
 for(const row of list){
  assert.deepEqual(Object.keys(row).sort(),['default','key','name'])
  assert.match(row.key,/^[a-f0-9]{16}$/)
  assert.equal(typeof row.name,'string')
 }
})
