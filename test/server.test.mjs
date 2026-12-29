import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/server.mjs'
import { once } from 'node:events'
import { read, version } from '../src/pages.mjs'

test('本地演示、评测和 API 边界检查',async t=>{
  const server=createApp().listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const origin='http://127.0.0.1:'+server.address().port
  const get=p=>fetch(origin+p)
  const index=await (await get('/')).text()
  assert.match(index,/离线演示/)
  const report=await (await get('/evaluation')).text()
  assert.match(report,/模型评测/)
  const license=await (await get('/LICENSE')).text()
  assert.equal(license,read('LICENSE'))
  for(const page of [index,report]){
    assert(page.includes(license.trim()))
    assert(page.includes('V'+version))
    assert(page.includes('https://github.com/ztm8018/huifang-ai/issues/new'))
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
