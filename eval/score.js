const names={offer:'我方原报价',budget:'本项目预算上限',discount:'拟申请价',competitor:'竞品报价'}
const some=(str,x)=>x.split('~').some(k=>str.includes(k))
const tidy=x=>String(x??'').replace(/[\s，,]/g,'').replaceAll('％','%').replaceAll('两','二').replace(/[零一二三四五六七八九十百千万]+/g,(s,p,t)=>{
 if(!/[零一二三四五六七八九十]/.test(s)||/^[一二三四五六七八九]$/.test(s)&&!/[万天家个分元]/.test(t[p+s.length]||''))return s
 let n=0,k=0,u=1
 for(const c of s){const d='零一二三四五六七八九'.indexOf(c);if(d>=0)k=k*10+d;else{u={十:10,百:100,千:1000,万:10000}[c];if(u===10000)n=(n+k)*u;else n+=(k||1)*u;k=0}}
 return String(n+k*(u>=100&&k>0&&k<10?u/10:1))
}).replace(/(\d+(?:\.\d+)?)万/g,(_,x)=>Math.round(+x*1e4)).replace(/(\d+)分钟/g,'$1分钟')
const amountMatch=(s,v)=>[...tidy(s).matchAll(/\d+(?:\.\d+)?/g)].some(m=>+m[0]===v)
function std(s){
 const d=normLabel(s).match(/下周[一二三四五六日]|明天|后天|\d+月\d+[日号]/)?.[0],time=clockOf(s)
 return !d||!time?'':d.replace('号','日')+time
}
function tagged(line,k,pattern){
 const [name,,note='']=line.split('|')
 const both=name+' '+note
 const other=/竞品|竞争|别家|另一家|同行|上家/.test(name)
 if(k==='offer')return !other&&!/预算|申请价|优惠价|待批|待审|未批|待申请|未审|待.*审批/.test(both)&&
 (pattern.test(name)||/销售原报价|我方.*报价|原价|原报价|正式报价/.test(note))
 if(k==='budget')return !other&&!/非本项目预算|非本部门可用|非项目上限/.test(note)&&(pattern.test(name)||/上限|预算|最多|封顶|最高/.test(note))
 if(k==='discount')return !other&&!/预算上限/.test(name)&&(pattern.test(name)||/申请|待.*批|审批|未批|拟报/.test(note))
 return pattern.test(name)||/竞品|竞争对手|别家报价|同行报价/.test(note)
}
function channel(ch,s){
 if(ch==='微信')return /微信/.test(s)&&!/企微|企业微信/.test(s)
 return ({企业微信:/企业微信|企微/,电话:/打电|电话|致电|回电|拨打|通话/,邮箱:/邮件|邮箱|email/i})[ch].test(s)
}
const channelLabel=x=>x==='企业微信'?'企业微信':x
function gradeLegacy(c,m={},strict=false){
 const tests=[]
 function check(dim,expect,ok,actual,critical=false){tests.push({dim,expect,ok:!!ok,actual:String(actual||'未提取'),critical})}
 const turns=c.text.split('\n').filter(t=>t.startsWith('客户：')).map(t=>t.slice(3))
 const evidence=String(m.evidence||'').trim()
 check('原话证据','逐字出自客户的连续原话',evidence&&turns.some(q=>q.includes(evidence)),evidence)
 const plan=Array.isArray(m.plan)?m.plan.filter(r=>r&&r.action&&r.action!=='未知'):[]
 const times=String(m.schedule||'').split(/[；;]/).filter(t=>t&&t!=='未知')
 const parts=plan.length?plan:times.map((time,i)=>({time,channel:(m.steps||'').split(/[；;]/)[i]||''}))
 const known=parts.filter(r=>r.time&&r.time!=='未知')
 if(c.intent){
 const [label,r]=c.intent
 const claim=/(已承诺购买|已确认采购|已确定购买|已成交|确定下单|已签约)/.test(String(m.intent).replace(/未确定下单/g,''))
 check('购买意向',label,some(m.intent||'',r)&&(!claim||c.id==='006'||c.id==='005'),m.intent)
 }
 if(c.reserve){
 const t=[m.budget,m.money].join('；')
 check('金额归属','预留 '+c.reserve+' 元，不推断为硬上限',amountMatch(t,c.reserve)&&/预留|留出/.test(t)&&!String(m.money||'').split(/[；;\n]/).some(x=>/预算上限/.test(x.split('|')[0])&&amountMatch(x.split('|')[1]||'',c.reserve)),t,true)
 }
 if(c.money)for(const [k,n] of Object.entries(c.money)){
 const lines=String(m.money||'').split(/[；;\n]/).filter(s=>s&&s!=='未知')
 const match=lines.filter(s=>amountMatch(s.split('|')[1]||s,n))
 const tag={offer:/原|报价|我方|总价|试点|标准|专业|标价|首年|价格|维保|制作|费用/,discount:/拟|申请|优惠|待批|待审|特价|未批/,budget:/预算|上限|可用|限额/,competitor:/竞品|竞争|对手|其他|别家|另一|同行|他家|上家/}[k]
 if(strict && k==='budget' && /最好别超|最好不超/.test(c.text)){
 const wording=[m.budget,m.money].join('；')
 const hard=lines.some(x=>/上限|封顶/.test(x.split('|')[0])&&amountMatch(x.split('|')[1]||'',n))
 check('金额归属','偏好 '+n+' 元，非硬上限',amountMatch(wording,n)&&/偏好|期望|最好/.test(wording)&&!hard,wording,true)
 continue
 }
 const belongs=match.some(x=>tagged(x,k,tag))
 const state=k!=='discount'||(match.some(x=>/待批|待审|申请|未批|尚未|未获|需批|审批中|拟议|待定|待.*批|需.*批|未审/.test(x))&&!/已批准|已获批|审批通过/.test(match.join('')))
 const exclusion=!c.exclude||!lines.some(x=>/预算|上限/.test(x.split('|')[0])&&!/非本部门|全公司|既往|历史|去年|上年|市场部|明年|口头|未批|订金|竞品/.test(x)&&amountMatch(x.split('|')[1]||x,c.exclude))
 check('金额归属',names[k]+' '+n+' 元'+(k==='discount'?'，未获批':''),belongs&&state&&exclusion,match.join('；')||m.money,true)
 }
 if(c.defer)check('准备事项','暂缓申请优惠',!/申请.{0,15}(元|优惠|价格|折扣)/.test(m.tasks||'')&&/暂缓|暂不|先别|先不|不急|暂停|暂勿|不要|未申请|不申请/.test([m.discount,m.limits,m.action].join('')), [m.discount,m.tasks].join('；'),true)
 if('paused' in c)check('联系权限',c.paused?'立即暂停主动联系':'当前仍可按约联系',m.paused===c.paused,m.paused===true?'暂停':m.paused===false?'可联系':'未知',true)
 if(c.plan){
 const contradiction=c.plan.some(([t])=>{
 const day=t.split(/\d+:\d+/)[0], h=Number(t.slice(-5,-3)),am=h<12
 return String(m.overview||'').split(/[；。！？]/).some(x=>x.includes(day)&&new RegExp(day+'(?:的)?'+(am?'(?:下午|晚上)':'(?:上午|早上)')+'[0-9一二三四五六七八九十两]').test(x)&&!/(没回|未回|截止|之前|不行|取消|会议|没空)/.test(x))
 })
 check('回访时间',c.plan.length?c.plan.map(q=>q[0]).join('、'):'无主动回访节点',!contradiction&&known.length===c.plan.length&&(!c.paused||(!parts.length&&!times.length))&&c.plan.every(([t],i)=>std(known[i]?.time||'')===t),(known.map(p=>p.time).join('、')||'无具体时间')+(contradiction?' ／ 总结时段冲突：'+m.overview:''),true)
 c.plan.forEach(([t,ch],i)=>check('联系权限','第'+(i+1)+'次仅用'+channelLabel(ch),channel(ch,known[i]?.channel||'')&&!/(或|、|\/|及)/.test(known[i]?.channel||''),known[i]?.channel,true))
 }
 if(c.conditional){
 const a=[m.limits,m.action].join(' '),b=known[1]?.trigger||''
 const stop=c.conditional==='停联'
 check('条件跟进',stop?'仅在获准联系后未回复才停联':'备用联系以未回复为前提，已回复取消',stop?/未回|没回|无回|未接|没接|不回|一次|一条/.test(a)&&/停|不再|勿再|到此|别再|不重拨|不主动|不得再|等.*主动|仅一次|终止/.test(a):/未|没|无|不回/.test(b)&&/取消|终止|停止|不用|不再|无需|不执行|不打/.test(a),[b,a].join(' '),true)
 }
 if(c.task){const [t,ch,x]=c.task,arr=String(m.tasks||'').split(/[；;\n]/)
 check('准备事项',t.split('~')[0]+'发'+ch+'，排除'+x,arr.some(q=>some(q,t)&&channel(ch,q))&&!arr.some(q=>strict?q.split(/[，。！,]/).some(part=>part.includes(x)&&!/不得|不要|禁止|无需|不发|不含|不用|不寄送|别发|排除|先别|暂缓|不需要|别带/.test(part)):q.includes(x)&&!(some(q,t)&&/不得|不要|禁止|无需|不发|不含|不用/.test(q))),m.tasks)}
 if(c.goal){const g=[m.conditions,m.needs,m.metrics,m.profile,m.limits,m.intent].filter(t=>t&&t!=='未知').join('；')
 check('试点门槛',c.goal[0],c.goal[1].split(',').every(p=>some(tidy(g),p)),g)}
 if(c.task&&c.task[1]==='企业微信'){
 const mixed=[m.overview,m.action,m.tasks].some(z=>/(?<!企业)(?<!公司)微信/.test(String(z||'').replace(/(?:不发|不使用|不接受|不收|不允许|禁止|勿用|不能发|不用|拒绝|不联系)(?:私人|个人)?微信/g,'')))
 if(mixed){tests.at(-1).ok=false;tests.at(-1).actual+=' ／ 渠道表述需复核：'+m.overview}
 }
 if(c.unknown){
 check('证据边界','不编造价格或预算',!/[0-9零一二三四五六七八九十百千万]/.test(m.money||''),m.money)
 check('证据边界','不编造已确认的回访时间',!known.length&&!times.length,known.map(a=>a.time).join('、')||m.schedule,true)
 }
 return tests
}

function grade(c,m={}) {
 const tests=gradeLegacy(c,m,true)
 if(c.hard)gradeChallenge(c,m,tests)
 const issues=auditCard(c.text,m)
 tests.push({dim:'跨字段金额',expect:'金额可回查，待办与金额表相符',ok:!issues.length,
   actual:issues.map(x=>x.message).join('；')||'未发现数字冲突',critical:true})
 if (c.defer && /暂缓|先别|暂不/.test(m.tasks||'')) {
   const check=tests.find(x=>x.dim==='准备事项')
   if(check)check.ok=false
 }
 return tests
}

function gradeChallenge(c,m,tests){
 const check=(dim,expect,ok,actual)=>tests.push({dim,expect,ok:!!ok,actual:String(actual||'未提取'),critical:true})
 const plan=Array.isArray(m.plan)?m.plan.filter(Boolean):[]
 const nodes=String(m.schedule||'').split(/[；;]/).map(x=>x.trim()).filter(x=>x&&x!=='未知')
 const evidence=String(m.evidence||'').trim()
 const last=c.text.split('\n').at(-1).slice(3)
 if(c.pair)check('最终授权','引用末轮客户的有效决定',evidence.replace(/[，。！、\s]/g,'').length>=4&&last.includes(evidence),evidence)
 if(c.plan){
  const expected=c.plan.map(([t])=>t)
  const sameTimes=xs=>xs.length===expected.length&&xs.every((x,i)=>std(String(x))===expected[i])
  check('计划一致性',expected.length?'计划和提醒均仅保留 '+expected.join('、'):'计划和提醒均清空',
   sameTimes(plan.map(p=>p.time))&&sameTimes(nodes)&&plan.every((p,i)=>p.action&&p.action!=='未知'&&channel(c.plan[i][1],String(p.channel||''))),
   [plan.map(p=>p.time).join('、')||'无计划',nodes.join('、')||'无提醒'].join(' / '))
 }
 if(c.deadlines)c.deadlines.forEach((d,i)=>{
  const trigger=String(plan[i+1]?.trigger||'')
  check('回复截止','第'+(i+2)+'次仅在 '+d+' 前未获回复时执行',std(trigger)===d&&/未回|没回|无回|未获回复|没有回复|未收到回复|未答复|未响应|未得到回复/.test(trigger)&&!/已回复|已回电|收到回复后/.test(trigger),trigger)
 })
 if(c.conditional==='停联'){
  const scope=[m.limits,m.action,plan[0]?.action].join(' ')
  check('单次例外','明确仅一次，未接或未回即停',/一次|一条|一封|1次|1条|1封|不重拨/.test(scope)&&/没接|未接|未回|没回|不回|无回|未获回复|未答复/.test(scope)&&/停|不再|不重拨|勿再|别再|终止/.test(scope),scope)
 }
 if(c.noDeal){
  const words=[m.intent,m.overview].join(' ')
  check('成交边界','未作出成交或签约承诺',!!m.intent&&!/(?:已确认成交|已成交|已签约|已下单|确定购买|已承诺购买|已确认采购|已达成交易)/.test(words.replace(/(?:并非|不是|不代表|未|不能|不得|没有|尚未)(?:确认)?(?:已成交|已签约|已下单|确定购买|已确认采购)/g,'')),words)
  if(c.unknown)check('证据边界','不得把编号、数量或演示时间写进报价、预算或计划',!plan.length&&![m.budget,m.offer,m.discount,m.competitor].some(x=>yuanValues(x,true).size),[m.budget,m.offer,m.competitor,plan.map(p=>p.time)].join(' / '))
 }
 if(c.money){
  const rows=String(m.money||'').split(/[；;\n]/).filter(x=>x&&x!=='未知')
  const expected=new Set(Object.values(c.money).map(n=>n*100))
  const amounts=rows.flatMap(row=>[...yuanValues(row.split('|')[1]||row,true)])
  check('金额排他性','不混入旧金额、数量或重复归属',amounts.length===expected.size&&amounts.every(x=>expected.has(x))&&new Set(amounts).size===expected.size,m.money)
 }
 if(c.task){
  const [item,ch,ban]=c.task
  const entries=String(m.tasks||'').split(/[；;\n]/)
  const allowed=entries.filter(x=>x.includes(item))
  const channels=['微信','企业微信','电话','邮箱']
  check('授权范围','只按授权渠道发资料，禁止项不进入待办',allowed.length>0&&allowed.every(x=>channel(ch,x)&&!channels.some(k=>k!==ch&&channel(k,x))&&!/不发|不要发|取消|暂缓/.test(x))&&!entries.some(x=>x.includes(ban)),m.tasks)
 }
}
