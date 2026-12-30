// Pure helpers shared by the local and standalone editions.
function cardState(x){
 if(x.paused)return '已暂停'
 if(x.done)return x.replied?'已回复':'已完成'
 if(x.waiting)return '等待回复'
 return '待跟进'
}
function cleanPII(text){
 let count=0
 const known=new Map()
 function mask(kind){return value=>{
  count++
  if(!known.has(value))known.set(value,'〔'+kind+(known.size+1)+'〕')
  return known.get(value)
 }}
 const result=text.replace(/(?<!\d)\d{17}[\dxX](?!\d)/g,mask('证件'))
  .replace(/(?<!\d)(?:\+?86[ -]?)?1[3-9]\d[ -]?\d{4}[ -]?\d{4}(?!\d)/g,mask('手机'))
  .replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/ig,mask('邮箱'))
 return {result,count}
}
function orderedCards(cards){
 return [...cards].sort((a,b)=>(b.base||'').localeCompare(a.base||'')||(b.created||0)-(a.created||0))
}
function changedFacts(a,b){
 return [['money','商务金额'],['intent','购买意向'],['action','跟进与限制'],['issue','顾虑和条件']]
  .filter(([k])=>(a[k]||'').trim()!==(b[k]||'').trim()).map(([k,l])=>[l,a[k]||'未记录',b[k]||'未记录'])
}
function readBackup(raw){
 const b=JSON.parse(raw)
 const fail=()=>{throw Error('文件格式或记录内容不完整，未导入。')}
 if(b?.format!=='huifang.cards.1'||!Array.isArray(b.cards)||b.cards.length>15000)fail()
 const ids=new Set()
 for(const c of b.cards){
  if(!c||!['id','clientId','who','action','issue','intent','when'].every(k=>typeof c[k]==='string')||!c.who.trim()||!c.id||!c.clientId||ids.has(c.id)||typeof c.done!=='boolean'||(c.paused&&!c.done))fail()
  ids.add(c.id)
  for(const k of ['base','quote','evidence','overview','company','money','backup','source'])if(c[k]!=null&&typeof c[k]!=='string')fail()
  for(const k of ['paused','waiting','replied','reviewed'])if(c[k]!=null&&typeof c[k]!=='boolean')fail()
  const validDate=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(v)&&Number.isFinite(Date.parse(v))
  if(!c.done&&!validDate(c.when))fail()
  for(const [k,ok] of Object.entries({
   future:validDate,auditNotes:x=>typeof x==='string',spokenCents:Number.isSafeInteger,
   todos:x=>typeof x?.title==='string'&&typeof x.checked==='boolean',
   branches:x=>['yes','no','question'].every(f=>typeof x?.[f]==='string')&&['','yes','no'].includes(x.choice||''),
   route:x=>validDate(x?.at)&&['label','time','channel','trigger','action'].every(f=>x[f]==null||typeof x[f]==='string')
  }))if(c[k]!=null&&(!Array.isArray(c[k])||!c[k].every(ok)))fail()
 }
 return b.cards
}
function mergeBackup(existing,incoming){
 const ids=new Set(existing.map(c=>c.id))
 return existing.concat(incoming.filter(c=>!ids.has(c.id)))
}
function calendarData(cards,now){
 const stamp=d=>new Date(d).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 const entries=cards.filter(x=>!x.done&&!x.paused&&Date.parse(x.when)>now)
 if(!entries.length)return ''
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CallSprig//CN','CALSCALE:GREGORIAN',...entries.flatMap(x=>[
  'BEGIN:VEVENT','UID:'+x.id.replace(/[^a-zA-Z0-9-]/g,'')+'@huifang.local','DTSTAMP:'+stamp(now),
  'DTSTART:'+stamp(x.when),'DTEND:'+stamp(Date.parse(x.when)+900000),'SUMMARY:CallSprig · 核对回访安排',
  'BEGIN:VALARM','TRIGGER:-PT10M','ACTION:DISPLAY','DESCRIPTION:打开 CallSprig 核对联系权限','END:VALARM','END:VEVENT'
 ]),'END:VCALENDAR',''].join('\r\n')
}
