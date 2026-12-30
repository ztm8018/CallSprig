// Local-only draft, shared by both editions. Keep uncertain facts as quotes.
function offlineDraft(turns,customer,base){
 const client=turns.filter(([speaker])=>customer==='all'||'s'+speaker===customer).map(t=>t[1])
 const clauses=client.flatMap(t=>t.split(/[，,。！？；;\n]/)).map(t=>t.trim()).filter(Boolean)
 const stop=/不要再联系|别再联系|不要联系|停止联系|停止跟进|暂停跟进|别联系|请勿联系|勿扰|取消.{0,6}(?:回访|联系)|等我(?:主动|通知|回复|回电)/
 const restriction=/不打|不要|别打|别发|禁止|不许|不能|不要再|暂缓|不方便|取消|先不|不用|不行|暂不|不必|没空|不接|勿|等我/
 const pauses=clauses.some(t=>stop.test(t))
 const limits=clauses.filter(t=>restriction.test(t)||stop.test(t)||/只有|只能|仅限|未回|没回|未接|若|如果/.test(t))
 const conditions=/如果|未回|没回|未接|没接|回复后|要是|再说|以后|之前|之后|截止|否则|取决于|暂定|可能|大概|左右|不确定|方便吗|可以吗|[？?]|改成|改到|取消|作废/
 const channels=t=>[...new Set((t.match(/企业微信|企微|微信|电话|致电|邮件|邮箱/g)||[]).map(k=>({企微:'企业微信',致电:'电话',邮件:'邮箱'})[k]||k))]
 const candidates=[]
 for(const clause of clauses){
  const at=reminderTime(clause,base)
  const ways=channels(clause)
  if(!at||ways.length!==1||restriction.test(clause)||conditions.test(clause))continue
  if(!/联系|发|打|回访|拨|致电|找我|提醒|跟进|沟通|通知|聊/.test(clause))continue
  const day=normLabel(clause).match(days)?.[0]||at.slice(0,10)
  candidates.push({time:day+' '+at.slice(11,16),channel:ways[0],action:'按客户原话核对后联系',trigger:'首次联系'})
 }
 const ambiguous=conditions.test(client.join('\n'))||clauses.filter(t=>clockOf(t)).length>1
 const safe=customer!=='all'&&candidates.length===1&&!pauses&&!ambiguous&&
  !limits.some(line=>channels(line).includes(candidates[0].channel)||/联系|改期/.test(line))
 const plan=safe?candidates:[]
 const amounts=new Set()
 for(const [speaker,text] of turns){
  const isClient=customer==='all'||'s'+speaker===customer
  for(const part of text.split(/[，。！？；;\n]|,(?!\d{3}\b)/)){
   const hasPrice=/报价|预算|金额|费用|价格|原价|优惠|单价|上限|最多|预留|元|块钱|[¥￥]/
   if(!hasPrice.test(part))continue
   const label=/预留/.test(part)?'预留金额':/待批|审批|申请|签字/.test(part)?'待核对价格':
    /竞品|别家|上家/.test(part)?'竞品报价':/预算|最多|封顶|上限/.test(part)?'预算相关':
    /原价|原报价/.test(part)?'原报价':'提及金额'
   for(const cents of yuanValues(part)){
    const source=isClient?'客户':speaker==='销售'?'销售':'其他发言人'
    amounts.add(label+'|'+cents/100+'元|'+source+' · '+part.trim().replaceAll('|','｜').slice(0,64))
   }
  }
 }
 const evidence=client.find(t=>stop.test(t))||[...client].reverse().find(t=>/联系|微信|电话|邮箱|报价|预算|元/.test(t))||client[0]
 const action=pauses?'存在停联要求或条件，已暂停提醒，请先核实。':
   safe?'建议通过'+plan[0].channel+'联系，保存前请核对时间和授权。':'没有识别到唯一且明确的联系安排，暂不创建提醒。'
 return {
  overview:'客户原话摘录 · '+evidence.slice(0,180),
  evidence:evidence.slice(0,500),intent:'购买意向待人工判断',issue:limits.join('；').slice(0,2000)||'请核对客户要求和限制',
  action,paused:!safe,plan,money:[...amounts].slice(0,40).join('；'),tasks:''
 }
}

// Preserve exact clauses and keep a speaker's correction beside the earlier value.
function voiceDraft(turns,role,base,checks=[]){
 const dictation=role==='s口述'
 const said=turns.filter(([k])=>'s'+k===role).map(([,text])=>text)
 const out=offlineDraft(turns,role,base)
 const pieces=said.flatMap(t=>t.split(/(?<=[。！？；])/u)).map(t=>t.trim()).filter(Boolean)
 const correction=/改到|改成|改为|更正|作废|取消|说错|不是.{0,12}(?:万|千|元|点|周)|不能写成|别写成|不对[，,。]|以.{1,16}为准/
 const important=/预算|报价|元|费用|最多|试用|上限|回电|电话|联系|微信|不要|发给|邮件|时间|签约|打算|需要|合同|方案|门店|审批|暂时|等我|没回复|只能|别再|后天|明天|下周/
 const picked=pieces.filter(t=>important.test(t)||correction.test(t))
 const source=[...new Set(picked.length?picked:pieces)]
 const limits=pieces.filter(t=>/不要|不能|别再|别发|别打|禁止|不许|取消|等我|只能|没有同意|不要再|勿扰|先不|未批准|没批准/.test(t))
 const disputed=turns.map(x=>x[1]).filter(t=>correction.test(t))
 const priority=[...new Set([...limits,...disputed.filter(x=>said.includes(x)),...source.slice(-6)])]
 const chosen=new Set(priority.slice(0,8))
 const notes=pieces.filter(t=>chosen.delete(t)).map(t=>/[。！？；”]$/.test(t)?t:t+'。').join('')
 const quote=notes||source.join('。')
 out.overview=(dictation?'口述要点 · ':'沟通要点 · ')+(quote.length>560?quote.slice(0,555)+'…（详见原文）':quote)
 out.voiceChecks=[...new Set([...checks,...disputed])].slice(0,6)
 if(limits.length)out.issue=limits.join('；').slice(0,2000)
 if(dictation){
  out.money=out.money.replaceAll('|客户 · ','|口述 · ')
  out.intent='口述笔记，客户意向待核实'
  out.paused=true;out.plan=[]
  out.action='本人复述，请确认客户原话及授权后安排回访。'
 }
 if(out.voiceChecks.length){
  out.paused=true;out.plan=[]
  out.action='金额、时间或联系要求待核对，暂不安排提醒。'
  if(out.voiceChecks.some(t=>/万|千|元|块钱|预算|报价|价格|金额/.test(t)))out.money=''
 }
 return out
}

$('run').onclick=()=>{
 if(!readyForm())return
 if(model&&!confirm('重新生成会替换当前未保存的回访卡。继续吗？'))return
 const oral=$('role').value==='s口述'
 const out=(oral?voiceDraft:offlineDraft)(split($('raw').value),$('role').value,$('callDay').value)
 displayModel(out,oral?'本人复述':'离线规则草稿')
 $('note').textContent='仅在本机整理原话、金额和明确的单次约定。请核对客户标签和联系授权，复杂安排需手动补充。'
}
