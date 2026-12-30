// Shared by the card and the evaluator. Compare values in cents, never rewrite a quote.
function parseYuan(token) {
  const s = token.replace(/[,，\s]/g, '').replaceAll('两', '二')
  const digits = '零一二三四五六七八九'
  const decimal=s.match(/^([零一二三四五六七八九十百千\d]+)点([零一二三四五六七八九\d]+)(万|千)?$/)
  if(decimal){
    const whole=parseYuan(decimal[1])/100
    const fraction=decimal[2].replace(/[^0-9]/g,ch=>digits.indexOf(ch))
    return Math.round((whole+Number('0.'+fraction))*(decimal[3]==='万'?10000:decimal[3]==='千'?1000:1)*100)
  }
  if (/^\d+(\.\d+)?[万千]?$/.test(s)) {
    return Math.round(parseFloat(s) * (s.endsWith('万') ? 10000 : s.endsWith('千') ? 1000 : 1) * 100)
  }
  if (/^\d+万\d$/.test(s)) return (+s.split('万')[0] * 10000 + +s.at(-1) * 1000) * 100
  if (!/^[零一二三四五六七八九十百千万]+$/.test(s)) return NaN
  let total=0, group=0, next='', unit=1
  for (const ch of s) {
    const digit=digits.indexOf(ch)
    if (digit>=0) { next+=digit; continue }
    unit=({十:10,百:100,千:1000,万:10000})[ch]
    if (unit===10000) { total+=(group+Number(next))*unit; group=0 }
    else group+=Number(next||1)*unit
    next=''
  }
  // 口语里“三千二”通常表示 3200，“三千零二”表示 3002。
  return (total+group+Number(next)*(next.length===1 && unit>=100 ? unit/10 : 1))*100
}

function yuanValues(value, source=false) {
  const text=String(value??'').normalize('NFKC').replace(/(\d)\s+(?=[万千])/g,'$1')
  const found=new Set()
  const pattern=/(?:([¥￥])\s*)?([零一二两三四五六七八九十百千\d]{1,16}点[零一二两三四五六七八九\d]{1,8}(?:万|千|(?=元|块))|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?(?:万\d?|千)?|[零一二两三四五六七八九十百千万]+)\s*(元|块钱?|人民币)?/gu
  for (const m of text.matchAll(pattern)) {
    const raw=m[2], tail=text.slice(m.index+m[0].length), before=text.slice(Math.max(0,m.index-10),m.index)
    if (/^[万千百]+$/.test(raw)||(!m[3]&&tail.startsWith('别')&&raw==='千万')) continue
    const explicit=m[1]||m[3]
    if(!explicit && (/(?:编号|单号|流水号|订单号|工号|型号|邮编|电话|手机号|尾号|代码|编码|ID)\s*(?:为|是|[:#-])?\s*$/i.test(before)||/\d:$/.test(before)))continue
    if (!explicit && /^(?:[%:年月日号点时分秒天周季个家台张套人件次份折笔条页批款公斤米小时]|万条)/.test(tail)) continue
    const monetary=/报价|原价|申请|价钱|预算|费用|折后|上限|单价|底价|最多|预留|降至|优惠|封顶|价格|待批|总价|金额/.test(before)
    if (!explicit && !/[万千百]/.test(raw) && !(source && /^\d/.test(raw)) &&
        !(monetary && /^\d/.test(raw)) && !(before.endsWith('|') && tail.startsWith('|'))) continue
    const cents=parseYuan(raw)
    if (Number.isSafeInteger(cents)) found.add(cents)
  }
  return found
}

function auditCard(text, card) {
  const spoken=yuanValues(text,true)
  const table=yuanValues(card.money)
  const originalPrices=new Set(String(card.money||'').split(/[；;\n]/)
    .filter(row=>/我方原报价|原价/.test(row.split('|')[0]))
    .flatMap(row=>[...yuanValues(row.split('|')[1],true)]))
  const derived=new Set()
  for(const match of String(card.calculations||'').replace(/[,，\s元]/g,'').matchAll(/(?<![\d.+\-×*/])(\d+(?:\.\d+)?)([+-])(\d+(?:\.\d+)?)=(\d+(?:\.\d+)?)(?![\d.+\-×*/])/g)){
    const [a,b,result]=[match[1],match[3],match[4]].map(parseYuan)
    if(spoken.has(a)&&spoken.has(b)&&(match[2]==='+'?a+b:a-b)===result)derived.add(result)
  }
  const fields={money:'金额表',overview:'总结',tasks:'准备事项',action:'跟进安排',intent:'意向',issue:'顾虑与条件',
    offer:'报价',budget:'预算',discount:'优惠',competitor:'竞品报价',conditions:'成交条件',limits:'限制',branches:'条件任务',plan:'回访计划'}
  const findings=[]
  for (const [key,label] of Object.entries(fields)) {
    const value=Array.isArray(card[key]) ? card[key].map(row=>Object.values(row||{}).join('；')).join('；') : card[key]
    for (const cents of yuanValues(value)) {
      const amount=(cents/100).toLocaleString('zh-CN',{maximumFractionDigits:2})+' 元'
      if (!spoken.has(cents) && !(derived.has(cents)&&['budget','discount','overview','issue'].includes(key))) findings.push({key,amount,message:label+'中的 '+amount+' 未在通话中找到，请核实原价或计算依据。'})
      else if (['tasks','branches','plan'].includes(key) && !table.has(cents))
        findings.push({key,amount,message:label+'中的 '+amount+' 未列入金额表，请核对用途。'})
      else if (['tasks','overview','action','branches','plan'].includes(key) && originalPrices.size && !originalPrices.has(cents)) {
        const named=[...String(value).matchAll(/(?:原报价|原价)\s*(?:为|是|[:：])?\s*([0-9,，.万千百一二三四五六七八九十两零]+元)|([0-9,，.万千百一二三四五六七八九十两零]+元)\s*原报价/g)]
        if(named.some(m=>yuanValues(m[1]||m[2]).has(cents)))
          findings.push({key,amount,message:label+'将 '+amount+' 写成原价，与金额表中的原报价不符。'})
      }
    }
  }
  for (const row of String(card.money||'').split(/[；;\n]/)) {
    const [label,price,note='']=row.split('|')
    if (/预算上限|硬上限/.test(label) && /非明示上限|仅预留|并非上限|非上限/.test(note))
      findings.push({key:'money',message:'金额表将预留款标为预算上限，备注与分类不一致。'})
    if (/预算上限/.test(label) && /预留/.test(text) && [...yuanValues(price)].some(n=>text.split(/[，。；\n]/).some(line=>/预留/.test(line)&&yuanValues(line,true).has(n))) && !/上限|封顶|最多|不能超|不得超|只能用|预算只有/.test(text) && price && !/非明示上限|仅预留|并非上限|非上限/.test(note))
      findings.push({key:'money',message:'通话提到预留款，未找到明确的预算上限，请核对分类。'})
  }
  return findings
}

function actionableTasks(text) {
  return String(text||'').split(/[；;\n]/).map(t=>t.trim()).filter(t=>
    t && !/^(?:[^，。:：]{1,18}[:：]\s*)?(?:未知|无|未提及|暂无)[。.]?$/.test(t) &&
    !/申请.{0,20}暂缓/.test(t) && !/^(?:请|务必)?(?:先别|暂不|暂缓|不要|禁止|不得|无需|先不|暂勿|暂时不|不寄送)/.test(t)
  ).join('\n')
}
