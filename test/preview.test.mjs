import {evaluationHTML} from '../src/evaluation.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {read,script} from '../src/pages.mjs'

// Exercise the functions actually bundled into the local pages, without a provider.
const bundle=evaluationHTML.split('<script>')[1].split('</script>')[0]
const offline=read('web/offline.js').split("$('run').onclick")[0]
const schedule=script.slice(script.indexOf('function reminderChanges'),script.indexOf('function paintTimes'))
const {split,offlineDraft,voiceDraft,auditCard,reminderChanges}=new Function(
 bundle.slice(0,bundle.indexOf('const $=s=>'))+'\n'+offline+'\n'+schedule+
 '\nreturn {split,offlineDraft,voiceDraft,auditCard,reminderChanges}')()
const day='2026-12-29'
const make=(text,role='s客户')=>offlineDraft(split(text),role,day)

test('离线草稿区分项目编号、报价和中文小数预算',()=>{
 const text='销售：项目编号49800，原报价49000元。\n客户：预算一点五万元，明天下午三点给我发微信，别打电话。'
 const out=make(text)
 assert.match(out.money,/15000元/)
 assert.match(out.money,/49000元/)
 assert.doesNotMatch(out.money,/49800元/)
 assert.equal(out.plan[0].channel,'微信')
 assert.equal(out.plan[0].time,'明天 15:00')
 assert.equal(out.paused,false)
 assert.deepEqual(auditCard(text,out),[])
 for(const price of [49800,50000])assert(auditCard(text,{money:'预算|'+price+'元|客户'}).length)
})

test('无明确授权、销售提议、停联和改约均不自动排期',()=>{
 for(const text of [
  '销售：明天上午九点电话联系。\n客户：再说吧。',
  '客户：明天上午九点电话联系。算了，别再联系了。',
  '客户：明天下午三点发微信，改成后天上午九点打电话。',
  '客户：如果没回复，明天上午九点打电话。',
  '客户：明天上午九点打电话，后天上午八点发微信。',
  '客户：明天下午三点不要打电话。'
 ]){
  const out=make(text)
  assert.equal(out.paused,true,text)
  assert.deepEqual(out.plan,[])
 }
 const plain=make('请明天15:00发微信。','all')
 assert.equal(plain.evidence,'请明天15:00发微信。')
 assert.equal(plain.paused,true)
})

test('另设本机提醒时保留客户约定并标出差异',()=>{
 const plan=[{time:'明天 15:00'}]
 assert.deepEqual(reminderChanges(plan,['2026-12-30T15:00:00'],day),[])
 assert.match(reminderChanges(plan,['2026-12-30T18:00'],day)[0],/15:00.*18:00/)
 assert.equal(plan[0].time,'明天 15:00')
})

test('语音复听存在分歧时不自动安排提醒，金额改口时不把旧价当成报价',()=>{
 const q='预算不是十五万，是五十万。'
 const out=voiceDraft([['客户',q],['客户','明天下午三点发微信。']],'s客户',day)
 assert.equal(out.money,'')
 assert.equal(out.paused,true)
 assert.deepEqual(out.plan,[])
 assert.deepEqual(out.voiceChecks,[q])
 const neg='不要打电话，只能发邮件。'
 const other=voiceDraft([['客户',neg],['客户','明天下午三点发邮件。']],'s客户',day,[neg])
 assert.equal(other.paused,true)
 assert.match(other.overview,/不要打电话/)
 assert.deepEqual(other.plan,[])
})
test('个人口述保留金额、约束和日期，不伪造客户确认',()=>{
 const memo=voiceDraft([['口述','预算五万元。'],['口述','明天下午三点给我发微信，不要打电话。']],'s口述',day)
 assert.match(memo.money,/50000元\|口述/)
 assert.match(memo.issue,/不要打电话/)
 assert.match(memo.overview,/明天下午三点/)
 assert.deepEqual(memo.plan,[])
 assert.equal(memo.paused,true)
 assert.deepEqual(memo.voiceChecks,[])
})
