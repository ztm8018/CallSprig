import {evaluationHTML} from '../src/evaluation.mjs'
import {read} from '../src/pages.mjs'
import assert from 'node:assert/strict'
const page=evaluationHTML
let s=page.split('<script>')[1].split('</script>')[0]
const {bank,grade,runLocal,groups,reminderTime,pauseDecision,conflict}=new Function(s.slice(0,s.indexOf('const $=s=>'))+';return {bank,grade:gradeLegacy,runLocal,groups,reminderTime,pauseDecision,conflict}')()
assert.equal(bank.length,100)
assert.equal(new Set(bank.map(c=>c.text)).size,100)
assert.equal(groups.length,10)
for(const g of groups)assert.equal(bank.filter(c=>c.group===g).length,10)
const loc=runLocal()
console.log('页面校验',loc.filter(l=>l[4]==='通过').length,'/ 31')
assert.equal(loc.length,31)
for(const c of bank){
 const empty=grade(c)
 assert.ok(empty.length>=2&&empty.every(t=>t.expect))
 const evidence=c.text.split('\n')[1].slice(3)
 const r={evidence,paused:c.paused,plan:c.plan?.map(([time,channel])=>({time,channel,action:'回访',trigger:'未回复'})),money:Object.entries(c.money||{}).map(([k,v])=>({budget:'预算',offer:'原报价',competitor:'竞品',discount:'拟申请优惠'}[k])+'|'+v+'元|'+(k==='discount'?'未批':'已报价')).join('；'),intent:c.intent?.[1].split('~')[0],tasks:c.task?.[0].split('~')[0]+(c.task?.[1]||''),conditions:c.goal?.[1].split(',').map(p=>p.split('~')[0]).join('，'),limits:'未回复停止，已回复取消，暂缓申请'}
 if(c.reserve){r.budget='预留五万元'};const tests=grade(c,r)
 if(tests.some(t=>!t.ok))console.log(c.id,tests.filter(t=>!t.ok))
 assert(tests.every(t=>t.ok));assert(!grade(c,{...r,evidence:'虚构内容'})[0].ok)
 for(const k in c.money)assert(grade(c,{...r,money:'未知'}).some(t=>t.dim==='金额归属'&&!t.ok))
 if('paused' in c)assert(grade(c,{...r,paused:!c.paused}).some(t=>!t.ok))
 if(c.plan?.length)assert(grade(c,{...r,plan:[]}).some(t=>!t.ok))
}
console.log('100 条模拟题的正反例检查完成')

assert(loc.every(x=>x.at(-1)==='通过'))
const base='2026-12-28'
for(const [time,iso] of [['明早9:00','2026-12-29T09:00'],['次日下午15:30','2026-12-29T15:30'],['下周二15:00','2027-01-05T15:00'],['下周三16:15','2027-01-06T16:15'],['明天下午三点三刻','2026-12-29T15:45'],['后天十点',''],['明天25:00',''],['明天下午三点零五分','2026-12-29T15:05']])assert.equal(reminderTime(time,base),iso,time)
const o={paused:true,plan:[{time:'下周二10:00',channel:'电话'}]}
let utterance='不用，下周二上午十点打一次电话，没接就停，等我回电，别再联系。'
assert.equal(pauseDecision(o,utterance,base),false)
for(const line of [utterance+'\n取消，别再联系。','别打电话，没接就停。',utterance.replace('十点','九点'),utterance.replace('打一次','不要打一次'),'不要再联系我。'])assert.equal(pauseDecision(o,line,base),true)
assert(!conflict('2026-12-30T10:00','明天上午九点到十一点不要联系我',base))
console.log('schedule and consent OK')

// The same rubric evaluates archived outputs from both versions. No API calls.
for (const [version,target] of [['v28',92],['v29',95]]) {
  const saved=JSON.parse(read('fixtures/'+version+'.json'))
  let passed=0,scheduled=0
  const misses=[]
  for (const c of bank) {
    const out=saved[c.id]
    assert(out,c.id)
    if(grade(c,out).every(t=>t.ok)) passed++
    else misses.push(c.id)
    if(!c.plan) continue
    for (const [i,[when]] of c.plan.entries()) {
      const dates={'明天':'2026-12-29','后天':'2026-12-30','下周一':'2027-01-04','下周二':'2027-01-05','下周三':'2027-01-06','下周四':'2027-01-07','1月6日':'2027-01-06','1月11日':'2027-01-11'}
      const want=dates[when.slice(0,-5)]+'T'+when.slice(-5)
      assert.equal(reminderTime(out.plan[i].time,base),want,c.id)
      scheduled++
    }
  }
  console.log(version+'  '+passed+'/100  需复核 '+misses.join('、')+'  时间转换 '+scheduled+'/32')
  assert.equal(passed,target)
  assert.equal(scheduled,32)
}
