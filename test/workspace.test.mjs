import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { mkdtemp,readFile,rmdir } from 'node:fs/promises'
import {join} from 'node:path'
import {winVault} from '../src/vault.mjs'
import {createApp} from '../src/server.mjs'
import {read} from '../src/pages.mjs'

const {readBackup,mergeBackup,cardState,calendarData,cleanPII,changedFacts}=new Function(read('web/records.js')+';return {readBackup,mergeBackup,cardState,calendarData,cleanPII,changedFacts}')()
const card={id:'c1',clientId:'person1',who:'客户甲',action:'再次联系',issue:'未定',intent:'试点',when:'2030-01-01T12:00',done:false,quote:'模拟原话'}
test('同名客户不合并，重复恢复不会覆盖本地编辑，损坏的文件整体拒绝',()=>{
 const load=cards=>readBackup(JSON.stringify({format:'huifang.cards.1',cards}))
 const restored=mergeBackup([card],load([{...card,action:'旧行动'},{...card,id:'c2',clientId:'person2'}]))
 assert.equal(restored.length,2)
 assert.equal(restored[0].action,card.action)
 assert.throws(()=>load([card,card]))
 for(const patch of [{route:[{}]},{when:''},{paused:true},{todos:[null]},{quote:{}},{action:42},{future:[null]}])assert.throws(()=>load([{...card,...patch}]))
 assert.deepEqual(changedFacts(card,{...card,intent:'采购'}),[['购买意向','试点','采购']])
 assert.equal(cardState({...card,done:true,paused:true}),'已暂停')
 assert.equal(cardState({...card,waiting:true}),'等待回复')
})
test('本机脱敏、多次相同号码使用相同代称，日历只导出已启用的未来节点',()=>{
 const num='139'+'0000'+'0001'
 const {count,result}=cleanPII([num,num,'test'+'@example.org','110101'+'19990101'+'123X','42000元'].join(' '))
 assert.equal(count,4);assert(!result.includes(num));assert.equal(result.split(' ')[0],result.split(' ')[1])
 assert(result.includes('42000元'))
 const out=calendarData([{...card,future:['2031-03-03T08:00']},{...card,done:true},{...card,when:'2019-01-01T11:00'}],Date.parse('2027-01-01'))
 assert.equal(out.match(/BEGIN:VEVENT/g).length,1)
 assert(!out.includes(card.quote)&&!out.includes(card.who))
 assert(out.includes('TRIGGER:-PT10M'))
})
test('本机密钥接口拒绝跨站访问，验证通过才写入，状态查询不返回密钥',async t=>{
 let stored
 const key='sk-'+crypto.randomUUID()
 const vault={get:async()=>stored,put:async k=>{stored=k},clear:async()=>{stored=undefined}}
 const transport=async()=>Response.json({data:[{id:'deepseek-flash'}]})
 const s=createApp({},{transport,vault}).listen(0,'127.0.0.1')
 await once(s,'listening');t.after(()=>s.close())
 const origin='http://127.0.0.1:'+s.address().port
 const post=(data,from=origin)=>fetch(origin+'/api/local-key',{method:'POST',headers:{origin:from,'X-Analyze':'1'},body:JSON.stringify(data)})
 assert.equal((await post({action:'save',apiKey:key},'https://example.org')).status,403)
 assert.equal((await post({action:'save',apiKey:'no'})).status,400)
 assert(!stored)
 assert.deepEqual(await (await post({action:'save',apiKey:key})).json(),{stored:true,saved:true})
 assert.equal(stored,key)
 assert(!(await (await fetch(origin+'/api/status')).text()).includes(key))
 await post({action:'remove'});assert(!stored)
})
test('Windows 当前用户加密存储可跨进程读取并删除模拟密钥',{skip:process.platform!=='win32'},async t=>{
 const folder=await mkdtemp(join(tmpdir(),'hf-key-test-')),vault=winVault(folder)
 t.after(async()=>{await vault.clear();await rmdir(folder)})
 const key='sk-'+crypto.randomUUID()
 await vault.put(key)
 assert(!(await readFile(join(folder,'model.dpapi'),'utf8')).includes(key))
 assert.equal(await winVault(folder).get(),key)
 await vault.clear();assert.equal(await vault.get(),undefined)
})
