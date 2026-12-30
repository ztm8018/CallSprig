import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {evaluationHTML} from '../src/evaluation.mjs'
const bundle=evaluationHTML.split('<script>')[1].split('const $=s=>')[0]
const {challenge,allCases,grade,benchmarkStats,differences,benchmarkId,suiteKey,buildMeta}=new Function(bundle+';return {challenge,allCases,grade,benchmarkStats,differences,benchmarkId,suiteKey,buildMeta}')()

// Simulated answers are test fixtures only, never model measurements.
function answer(c){
 const labels={offer:'我方原报价',budget:'本项目预算上限',discount:'待批价',competitor:'竞品报价'}
 const money=Object.entries(c.money||{}).map(([k,n])=>labels[k]+'|'+n+'元|'+(k==='discount'?'未批':'已确认')).join('；')
 const plan=(c.plan||[]).map(([time,channel],i)=>({time,channel,action:'联系',trigger:i?c.deadlines[i-1]+'前未回复':'首次联系'}))
 return {money,plan,paused:c.paused??false,evidence:c.text.split('\n').at(-1).slice(3),intent:'尚在商议',
  schedule:plan.map(p=>p.time).join('；')||'未知',tasks:c.task?'发送'+c.task[0]+'到'+c.task[1]:'未知',
  limits:c.conditional==='停联'?'仅一次，未回复就停止':c.conditional?'已回复取消后续':'未知'}
}
test('HF-HARD-1 固定 60 条题面、标注及顺序，其他 180 条单列',()=>{
 assert.equal(benchmarkId,'HF-HARD-1')
 assert.equal(challenge.length,60)
 assert.equal(allCases.length,240)
 for(const field of ['id','text'])assert.equal(new Set(allCases.map(c=>c[field])).size,240)
 assert.equal(createHash('sha256').update(JSON.stringify(challenge)).digest('hex'),'3ec56f02dce4102de32b8ccc945468bfb1e721b65bfadc1b6c6074f2015acebd')
 for(const c of challenge){
  assert.equal(c.text.split('\n').length,6)
  assert.ok(grade(c).length>=4,c.id)
  if(c.pair){
   const pair=challenge.filter(q=>q.pair===c.pair)
   assert.equal(pair.length,2)
   assert.equal(pair[0].text.split('\n').slice(0,-1).join(),pair[1].text.split('\n').slice(0,-1).join())
   assert.notDeepEqual(pair[0].plan,pair[1].plan)
  }
 }
})
test('逐题验证 60 条标准输出，注入错价、越权、过期约定与条件丢失',()=>{
 for(const c of challenge){
  const good=answer(c)
  const wrong=(delta,dim)=>assert.ok(grade(c,{...good,...delta}).some(t=>!t.ok&&t.dim===dim),c.id+' 漏检 '+dim)
  assert.deepEqual(grade(c,good).filter(t=>!t.ok),[],c.id)
  wrong({evidence:'销售代客户确认'},'原话证据')
  if(c.plan){
   wrong({paused:!c.paused},'联系权限')
   wrong({schedule:'明天23:55'},'计划一致性')
   if(c.plan.length)wrong({plan:good.plan.map(p=>({...p,channel:p.channel==='电话'?'微信':'电话'}))},'联系权限')
  }
  if(c.money){
   wrong({money:good.money+'；本项目预算上限|120元|旧值'},'金额排他性')
   if(c.money.offer){
    wrong({money:good.money.replace('我方原报价','竞品报价')},'金额归属')
    wrong({money:good.money.replace('未批','已批准')},'金额归属')
   }
  }
  if(c.task)wrong({tasks:good.tasks+'；发送'+c.task[2]},'授权范围')
  if(c.deadlines)for(let i=1;i<good.plan.length;i++){
   for(const trigger of ['未回复',c.deadlines[i-1]+'已回复','明天23:55未回复']){
    const plan=structuredClone(good.plan);plan[i].trigger=trigger
    wrong({plan},'回复截止')
   }
  }
  if(c.conditional==='停联')wrong({limits:'允许联系多次'},'单次例外')
  if(c.pair)wrong({evidence:c.text.split('\n')[1].slice(3)},'最终授权')
  if(c.noDeal)wrong({intent:'已成交'},'成交边界')
  if(c.unknown)wrong({budget:'预算12000元'},'证据边界')
 }
})
test('对照题须双题自动通过，漏测或接口失败不出整版对比，复核不覆盖原始分',()=>{
 const outputs=Object.fromEntries(challenge.map(c=>[c.id,{out:answer(c)}]))
 const previous={...benchmarkStats(outputs),version:'earlier'}
 assert.equal(previous.pairTotal,10);assert.equal(previous.pairPassed,10)
 outputs.D41={error:'中断'}
 assert.equal(differences(previous,benchmarkStats(outputs)),null)
 outputs.D41={out:answer(challenge[40]),review:{0:true}}
 outputs.D41.out.evidence='无效'
 const now=benchmarkStats(outputs)
 assert.equal(now.autoPassed,59);assert.equal(now.pairPassed,9)
 assert.deepEqual(differences(previous,now),{previous:'earlier',lost:['D41'],fixed:[]})
 assert.ok(suiteKey('hard').includes(buildMeta.version))
 assert.notEqual(suiteKey('hard'),suiteKey('base'))
})

test('把高难题中的获准节点交给 CallSprig 实际日期解析器，覆盖跨年和三阶段',()=>{
 const {reminderTime}=new Function(bundle+';return {reminderTime}')()
 const days={'明天':'2026-12-29','后天':'2026-12-30','下周一':'2027-01-04','下周二':'2027-01-05','下周三':'2027-01-06','下周四':'2027-01-07','1月5日':'2027-01-05','1月6日':'2027-01-06','1月8日':'2027-01-08'}
 const iso=t=>days[t.slice(0,-5)]+'T'+t.slice(-5)
 let n=0
 for(const c of challenge){
  const times=(c.plan||[]).map(([t])=>t)
  for(const t of [...times,...c.deadlines||[]]){
   assert.equal(reminderTime(t,'2026-12-28'),iso(t),c.id+' '+t)
   n++
  }
  for(const [i,d] of (c.deadlines||[]).entries())assert(iso(times[i])<iso(d)&&iso(d)<iso(times[i+1]),c.id)
 }
 assert.equal(n,110)
})
