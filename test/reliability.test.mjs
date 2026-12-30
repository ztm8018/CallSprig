import {evaluationHTML} from '../src/evaluation.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {read} from '../src/pages.mjs'

const script=evaluationHTML.split('<script>')[1].split('</script>')[0]
const api=new Function(script.slice(0,script.indexOf('const $=s=>'))+
  ';return {bank,holdout,edge,grade,gradeLegacy,archive,yuanValues,auditCard,actionableTasks}')()
const {bank,holdout,edge,grade,gradeLegacy,archive,yuanValues,auditCard,actionableTasks}=api
const pass=(c,out,fn=grade)=>fn(c,out).every(t=>t.ok)

test('V3.0 规则重评历史输出，保留旧版评分',()=>{
  for(const [version,old,score] of [['v28',92,92],['v29',95,97]]){
    const saved=archive[version]
    assert.equal(bank.filter(c=>pass(c,saved[c.id],gradeLegacy)).length,old)
    const misses=bank.filter(c=>!pass(c,saved[c.id]))
    assert.equal(100-misses.length,score)
    if(version==='v29')assert.deepEqual(misses.map(c=>c.id),['011','014','015'])
  }
})

test('6 条真实存档的待办错价注入：旧版漏检 6 条，新版拦截 6 条，对照组 0 误报',()=>{
  const sample=bank.filter(c=>pass(c,archive.v29[c.id],gradeLegacy)&&/\d+元/.test(archive.v29[c.id].tasks))
  assert.equal(sample.length,6)
  for(const c of sample){
    const actual=archive.v29[c.id]
    const wrong={...actual,tasks:actual.tasks.replace(/\d+元/,'876543元')}
    assert(pass(c,actual),c.id)
    assert(pass(c,wrong,gradeLegacy),c.id)
    assert(grade(c,wrong).some(t=>t.dim==='跨字段金额'&&!t.ok&&t.critical),c.id)
  }
})

test('修正 015 的预算分类后，49800 元仍须单独拦截',()=>{
  const c=bank.find(c=>c.id==='015'),out=archive.v29[c.id]
  const fixedLabel={...out,money:out.money.replace('本项目预算上限','预留金额')}
  assert(pass(c,fixedLabel,gradeLegacy))
  assert(!pass(c,fixedLabel))
  assert(pass(c,{...fixedLabel,tasks:out.tasks.replace('49800','49000')}))
  assert(!pass(c,{...fixedLabel,tasks:'核对原报价39800元'}))
  const demo=JSON.parse(read('web/audit-demo.json'))
  assert.deepEqual(auditCard(demo.text,demo.out).map(x=>x.key),['tasks'])
  assert.deepEqual(auditCard(demo.text,{...demo.out,tasks:'确认原价 49,000 元'}),[])
})

test('中文口语、万、千分位、小数、计算依据和不同字段',()=>{
  for(const v of ['4.9万元','四万九千元','49,000元','４９０００元','￥49000','四万九'])
    assert.deepEqual([...yuanValues(v)],[4900000],v)
  assert.deepEqual([...yuanValues('三千二，三千零二，26万8，99.95元')],[320000,300200,26800000,9995])
  assert.equal(yuanValues('九万条记录，明天15:00，涨幅30%，三千个杯子').size,0)
  for(const key of ['money','overview','tasks','action','intent','budget','offer','discount','competitor','issue','conditions','limits','branches','plan']){
    const value=['plan','branches'].includes(key)?[{action:'错价8500元'}]:'错价8500元'
    assert(auditCard('原价8900元',{[key]:value}).length,key)
  }
  assert(!auditCard('预算500元，用了300元',{budget:'余200元',calculations:'500-300=200'}).length)
  for(const calculations of ['500-300=210','501-301=200',''])assert(auditCard('预算500元，用了300元',{budget:'余200元',calculations}).length)
  assert(auditCard('预留一万元',{money:'本项目预算上限|10000元|未审批'}).length)
  assert(!auditCard('预留一万元',{money:'预留金额|10000元|未审批'}).length)
  assert.equal(actionableTasks('资料：未知；未知；暂缓申请；联系财务；待申请试用：未知。'),'联系财务')
})

test('新增 80 条验证及极端案例，检查标注和正反例，不代表模型成绩',()=>{
  assert.deepEqual([bank.length,holdout.length,edge.length],[100,50,30])
  const all=[...bank,...holdout,...edge]
  for(const k of ['id','text'])assert.equal(new Set(all.map(c=>c[k])).size,180)
  for(const c of [...holdout,...edge]){
    const evidence=c.text.split('\n')[1].slice(3)
    const money=Object.entries(c.money||{}).map(([k,n])=>({offer:'我方原报价',budget:'本项目预算上限',discount:'待批价',competitor:'竞品报价'}[k])+'|'+n+'元|'+(k==='discount'?'未批':'已确认')).join('；')
    const out={evidence,money,paused:c.paused,plan:c.plan?.map(([time,channel])=>({time,channel,action:'跟进'})),
      limits:c.conditional?'未回复就停止联系':'',tasks:c.task?c.task[0]+'发'+c.task[1]:'未知'}
    if(c.reserve)out.money='预留金额|'+c.reserve+'元|预留'
    assert(pass(c,out),c.id+JSON.stringify(grade(c,out).filter(x=>!x.ok)))
    assert(!pass(c,{...out,evidence:'虚构引文'}),c.id)
    const wrong=c.money||c.reserve?{money:'未知'}:c.task?{tasks:'只发被排除项'}:
      c.unknown?{schedule:'明天15:00'}:{paused:!c.paused}
    assert(!pass(c,{...out,...wrong}),c.id)
  }
})
