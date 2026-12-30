import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/server.mjs'
import { once } from 'node:events'
import { read, version } from '../src/pages.mjs'
import { evaluationHTML } from '../src/evaluation.mjs'

test('DeepSeek 权限校验不提交通话，模拟分析不返还密钥',async t=>{
 const key='sk-'+crypto.randomUUID()
 const demo=JSON.parse(read('web/demo.json'))
 const requests=[]
 const transport=async(url,opts)=>{
  requests.push({url,body:opts.body,redirect:opts.redirect,auth:opts.headers.Authorization==='Bearer '+key})
  if(url.endsWith('/models'))return Response.json({data:[{id:'deepseek-flash'}]})
  const content=JSON.stringify({...demo.out,alias:key})
  return Response.json({choices:[{message:{content}}]})
 }
 const server=createApp({},{transport}).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const send=(path,payload,from=origin)=>fetch(origin+'/api/'+path,{method:'POST',headers:{origin:from,'X-Analyze':'1','Content-Type':'application/json'},body:JSON.stringify(payload)})
 assert.equal((await send('check-deepseek',{apiKey:key},'https://example.org')).status,403)
 assert.equal((await send('check-deepseek',{})).status,400)
 assert.equal(requests.length,0)
 const response=await send('check-deepseek',{apiKey:key,text:demo.text})
 assert.deepEqual(await response.json(),{verified:true})
 assert.deepEqual(requests[0],{url:'https://api.deepseek.com/models',body:undefined,redirect:'error',auth:true})
 const analysis=await send('analyze',{apiKey:key,provider:'deepseek',customer:'客户',text:demo.text})
 assert.equal(analysis.status,200)
 const output=await analysis.json()
 assert.equal(output.evidence,demo.out.evidence)
 assert(!JSON.stringify(output).includes(key))
 assert.equal(requests[1].url,'https://api.deepseek.com/chat/completions')
 assert.equal(requests[1].auth,true)
 const body=JSON.parse(requests[1].body)
 assert.equal(body.model,'deepseek-flash')
 assert.deepEqual(JSON.parse(body.messages[1].content),{customer:'客户',text:demo.text})
 assert.equal((await send('check-deepseek',{})).status,400)
})

test('本地演示、评测和 API 边界检查',async t=>{
  const server=createApp().listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const get=p=>fetch(origin+p)
  const index=await (await get('/')).text()
  assert.match(index,/离线演示/)
  assert.doesNotMatch(index,/准确性评测|goEval|批量评测/)
  assert.equal((await get('/evaluation')).status,404)
  const lab=createApp({}, {evaluationHTML}).listen(0,'127.0.0.1')
  await once(lab,'listening')
  t.after(()=>lab.close())
  const labURL='http://127.0.0.1:'+lab.address().port
  const report=await (await fetch(labURL+'/')).text()
  assert.equal((await fetch(labURL+'/app.js')).status,404)
  assert.match(report,/模型评测/)
  const license=await (await get('/LICENSE')).text()
  assert.equal(license,read('LICENSE'))
  for(const page of [index,report]){
    assert(page.includes(license.trim()))
    assert(page.includes('V'+version))
    assert(page.includes('https://github.com/ztm8018/huifang-ai'))
    assert(page.includes('CallSprig V'+version))
    assert.match(license,/^MIT License\n\nCopyright \(c\) 2026 ztm8018/)
    assert.match(license,/publish, distribute, sublicense/)
    assert.doesNotMatch(page,/非商业使用许可|商用及再发布需书面授权|申请授权/)
    assert(!page.includes('{{VERSION}}'))
  }
  assert.deepEqual(await (await get('/api/status')).json(),{enabled:false,saved:false})
  const js=await (await get('/app.js')).text()
  new Function(js)
  assert(!js.includes('/*GUIDE*/'))
  const demo=await (await get('/demo.json')).json()
  assert(demo.text.includes(demo.out.evidence))
  assert.equal(demo.out.plan.length,2)
  for(const path of ['/.env','/.git/config','/src/prompt.txt']) assert.equal((await get(path)).status,404)
  const post=(body,from=origin)=>fetch(origin+'/api/analyze',{method:'POST',headers:{'x-analyze':'1',origin:from},body})
  const payload=JSON.stringify({provider:'deepseek',customer:'客户',text:demo.text})
  assert.equal((await post(payload,'https://example.org')).status,403)
  assert.equal((await post('invalid')).status,400)
  assert.equal((await post(payload)).status,400)
  assert.equal((await post('x'.repeat(125001))).status,413)
})
