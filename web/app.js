
const preview=location.hash==='#preview',uniqueId=()=>crypto.randomUUID()
let rowsTime=[],active='home'
function drawSchedule(root,list,first=1,notify=()=>{}){
 root.replaceChildren()
 function rebuild(at,remove){drawSchedule(root,list,first,notify);notify(true,at,remove)}
 list.forEach((v,i)=>{
 const row=el(root,'div','');row.className='timing'
 const title='第'+(i+first)+'次提醒'
 el(row,'span',title)
 const input=el(row,'input','');input.type='datetime-local';input.step=1;input.value=v;input.required=true;input.setAttribute('aria-label',title)
 input.oninput=()=>{list[i]=input.value;notify()}
 const del=el(row,'button','移除',()=>{list.splice(i,1);rebuild(i,true)});del.type='button'
 })
 const btn=el(root,'button','＋ 添加后续提醒',()=>{list.push('');rebuild(list.length-1,false)});btn.type='button'
}
function nav(v){
 if(document.body.dataset.listening==='yes'&&v!=='voice'){hideNav();$('vNotice').textContent='转写仍在进行，请先结束本次转写再切换页面。';return}
 if(!preview&&location.protocol==='http:')history.replaceState(null,'',v==='compose'?'/':'#'+v)
 recordFilter='全部';recordId='';urgency='';for(const id of ['compose','home','clients','tools'])$(id).hidden=v!==id;document.body.dataset.view=v
 active=v;$('work').hidden=!['work','voice'].includes(v);$('settings').hidden=v!=='settings';$('tasks').hidden=!['archive','pending'].includes(v)
 $('crumb').textContent=$('taskTitle').textContent=({compose:'新回访',home:'今日工作台',voice:'实时通话',clients:'客户档案',tools:'数据与提醒',work:'通话分析',archive:'已归档',pending:'待回访',settings:'模型设置'})[v]
 for(const b of document.querySelectorAll('aside [data-view]'))if(b.dataset.view===v)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')
 $('search').value='';window.closeOptions?.();hideNav();render();window.scrollTo(0,0)
}
function hideNav(){document.body.classList.remove('drawer');$('shade').hidden=true}
function updateEntry(){
 $('len').textContent=$('raw').value.length.toLocaleString('en-US')+' / 30,000'
 $('entry').classList.toggle('filled',!!$('raw').value)
}
function switchSettings(){nav('settings');$('secret').focus()}
function sidebar(){
 $('late').textContent=items.filter(x=>!x.done).length||''
 $('recent').replaceChildren();$('recTitle').hidden=!items.length
 for(const x of [...items].sort((a,b)=>b.created-a.created).slice(0,6)){
  const b=el($('recent'),'button','',()=>openRecord(x))
  b.title=[x.company,x.who].filter(Boolean).join(' · ')
  el(b,'span',b.title)
 }
 window.refreshCompose?.()
}

const $=id=>document.getElementById(id),db='huifang.local.cards.v1';
function timeLimits(lines){
 let q=lines.join('。')
 const clock='(?:上午|下午|晚上|早上|中午|傍晚|晚)?[零一二两三四五六七八九十0-9]+(?:点半|点|时|[:：][0-9]{2})(?:以后|之后|之前|以前|后|前)'
 const day='(?:[0-9]{1,2}月[0-9]{1,2}[日号]|今天|明天|后天|周末|工作日|(?:下周|周|星期|礼拜)[一二三四五六日天])(?:上午|下午|晚上|早上|中午)?'
 const range='(?:'+day+'(?:'+clock+')?|'+clock+')'
 const limited=new RegExp(range+'(?:(?:和|及|、|还有)'+range+')*[，, ]?(?:请|就|都|先)?(?:不要|别|不用|禁止|无需|不许)再?(?:主动)?(?:给我)?(?:联系|打扰)(?:我)?','g')
 q=q.replaceAll('周六周日','周末').replaceAll('以后也不要联系','以后不要联系')
 const limits=q.match(limited)||[]
 return {limits}
}
function split(s){let parts=[],speaker='';for(let line of s.replace(/([。！？?!；;\s])(?=(?:销售|客户|对方|说话人\s*[A-Z0-9一二])\s*[:：])/g,'$1\n').split(/\n/)){line=line.trim();if(!line)continue;let m=line.match(/^(?:\[?\d{1,2}:\d\d(?::\d\d)?\]?\s*)?([^：:，。！？]{1,16})[：:]\s*(.*)$/);
 if(m&&(!/\d$/.test(m[1])||/^(?:说话人|发言人|客户)\s*\d+$/.test(m[1]))){speaker=m[1].trim();line=m[2]}
 else if(/^(客户|销售|对方|我|说话人\s*[A-Z0-9一二]|发言人\s*\d+)$/.test(line)){speaker=line;continue}
 if(line)parts.push([speaker,line])}return parts}
const guidance=/*GUIDE*/''
const fieldNames={"intent": "购买意向", "profile": "客户画像", "needs": "核心需求", "metrics": "业务指标", "offer": "我方报价", "discount": "拟申请优惠", "competitor": "竞品报价", "budget": "客户预算", "conditions": "成交条件", "people": "决策链", "risks": "风险预警", "action": "跟进任务", "limits": "禁止事项", "evidence": "客户原话"}
const gymText="销售：喂，周总，您好，我是上个月去您公司演示智能会员管理系统的小李，现在方便说话吗？\n\n客户：哦，小李啊，我还以为你把我们忘了呢，哈哈。你说吧，我现在有十来分钟。\n\n销售：怎么会呢，之前您说要等季度经营会议结束，不知道现在怎么样了？\n\n客户：开完了，昨天刚开完。说实话，情况跟之前有点变化，我们老板现在对数字化这个事情挺重视的，但是花钱比以前谨慎多了。\n\n销售：是今年经营压力比较大吗？\n\n客户：也不完全是。我们现在一共十八家门店，其中十二家直营，六家加盟。去年整个集团营业额差不多四千六百万，但是利润其实没多少。\n\n销售：目前主要是哪方面的成本比较高？\n\n客户：人力成本呗。我们每家直营店平均有五个会籍顾问，每个人底薪加提成，一个月差不多八千块钱。关键是这么多人，会员续费率还是上不去。\n\n销售：您目前的会员续费率大概是多少？\n\n客户：去年是百分之四十二，今年上半年掉到百分之三十四了。不过这个数据只统计了直营店，加盟店那边我们没有统一统计。\n\n销售：那我们的AI会员流失预测功能应该比较适合您。\n\n客户：这个确实是我比较感兴趣的地方，但是你们上次说准确率能达到百分之九十，我觉得有点夸张了。我们之前合作的公司也说自己准确率很高，最后预测出来的名单，销售跟进了半天，根本没什么效果。\n\n销售：我们可以通过实际数据进行验证。\n\n客户：可以，但我要提前说清楚，我不关心你们模型有多先进，我只关心最后有多少会员愿意续费。\n\n销售：明白，最终还是要看业务效果。\n\n客户：对。还有一个问题，我们现在的会员系统里面大概有九万多条历史数据，包括手机号、消费记录、身体测量数据，这些东西肯定不能随便给你们。\n\n销售：我们支持私有化部署，也支持数据脱敏。\n\n客户：私有化部署可以考虑，但是如果你们需要把原始数据传到境外服务器，那就不用往下谈了，我们法务肯定不会同意。\n\n销售：好的，我回去确认一下技术方案。之前给您的报价是集团版每年二十六万八，包含十八家店。\n\n客户：二十六万八肯定超预算了。你们这个价格，我都能再招两三个员工了。\n\n销售：那您比较能接受的价格是多少？\n\n客户：这个得分开说。我们今年信息化预算一共五十万，已经花了三十二万，还剩十八万。但是其中有八万要留给门禁设备升级，真正能用在你们这个项目上的，最多十万。\n\n销售：如果十万的话，集团版可能比较困难。\n\n客户：所以我也没打算让十八家店一起上。我的想法是先拿苏州的三家直营店做试点，上海那边暂时不动，加盟店更不用考虑。\n\n销售：那三家门店的话，我们可以考虑做一个试点套餐，每年十二万。\n\n客户：十二万还是有点高。之前另外一家给我们的报价是八万八，而且包含一年的技术支持。\n\n销售：如果我给您申请到九万八，您觉得怎么样？\n\n客户：九万八倒是在预算范围内，但你先别急着申请。你们这个九万八包不包含部署费、培训费和后续维护费？\n\n销售：部署和培训包含，维护费第二年开始另外计算。\n\n客户：那不行，至少第一年不能有其他费用。去年我们采购了一套财务系统，合同写的是十五万，最后七七八八加起来花了二十三万，老板现在对这种事情特别敏感。\n\n销售：理解，我们可以给您提供一份完整的费用清单。\n\n客户：对，费用一定要透明。还有，试点期间能不能免费使用一个月？\n\n销售：一般是十四天，最长可以申请三十天。\n\n客户：十四天没什么意义，我们会员续费本来就是按月统计的。至少要三十天，最好能做到六十天。\n\n销售：如果六十天的话，可能需要领导特批。\n\n客户：那你去问一下。也不是说六十天批不下来就不合作，三十天是底线，六十天是加分项。\n\n销售：好的，那试点达到什么效果，您才会考虑正式采购？\n\n客户：我们现在直营店续费率是百分之三十四。如果试点门店能提升到百分之四十以上，而且没有增加销售人员的工作量，那我觉得就可以向老板推荐了。\n\n销售：也就是续费率至少提升六个百分点？\n\n客户：对，但是你要注意，我说的是提升到百分之四十以上，不是提升百分之四十，这两个概念不一样。\n\n销售：明白。那试点成功之后，您会考虑推广到全部门店吗？\n\n客户：先推广到十二家直营店吧。加盟店的事情我们还得单独沟通，不能替人家做决定。\n\n销售：那这个项目最终是谁来拍板呢？\n\n客户：我负责运营，试点效果我来评估。技术总监负责系统对接，法务负责数据安全，财务总监负责预算审批，最后由董事长签字。\n\n销售：那您个人对我们产品的意向怎么样？\n\n客户：我个人是比较认可的，但是你也别理解成已经确定买你们的了。我们现在同时在看三家供应商，你们技术方案目前排第一，价格方面排最后。\n\n销售：哈哈，那我们还有努力的空间。\n\n客户：对了，你们那个AI自动营销短信功能，我们暂时不需要。我们之前因为营销短信被会员投诉过，但是自动生成会员跟进建议这个功能可以保留。\n\n销售：好的，那我明天把合同、报价和技术方案一起发给您？\n\n客户：合同不要发，现在还没到签合同的时候。你先把三家门店的试点方案、完整费用清单、数据安全方案，还有成功案例发给我。\n\n销售：发您微信可以吗？\n\n客户：资料发邮箱吧，微信文件太多了我找不到。你发完以后给我微信说一声就行，不要打电话。\n\n销售：好的，那我这周五下午再联系您？\n\n客户：周五不行，我这周四到周六都在成都参加行业展会。\n\n销售：那下周一上午呢？\n\n客户：下周一上午九点有经营会议，下午两点以后应该有空。\n\n销售：那就下周一下午两点半？\n\n客户：等一下，我看一下日历。下周一下午要去上海总部，改成下周二吧。\n\n销售：下周二上午十点方便吗？\n\n客户：上午十点不行，十点半有个会。这样，你下午三点给我发微信，如果我没回复，你就等到第二天下午再联系，别连续发消息。\n\n销售：好的，下周二下午三点微信联系。\n\n客户：对，还有个事情，下周二之前别催我做决定，我们内部还要开会。\n\n销售：没问题，那我先准备资料。\n\n客户：对了，刚刚说的预算我再补充一下。十万是今年的预算上限，如果试点效果特别好，明年我们可能会申请三十万的集团推广预算，但这个还没批，你千万别写进正式报价里面。\n\n销售：明白，那我按照今年三家门店的试点范围准备。\n\n客户：对，你们先把数据安全和系统对接的问题解决。如果这两个问题搞不定，价格再便宜也没有意义。其他的都可以慢慢谈。"
let cycle=0,acceptedEvidence='',suggestion='',model=null,origin='',changed=false
let cardInput=null
function discardCard(){
 return !model||confirm('此操作会清除未保存的回访卡。选择“取消”可保留当前内容。')
}
function transcript(){return {customer:$('role').value==='all'?'全部是客户发言':$('role').value.slice(1),text:$('raw').value.trim()}}
function prepare(){
 const role=$('role').value,parts=split($('raw').value)
 const lines=parts.filter(([n])=>role==='all'||role==='s'+n).map(x=>x[1])
 if(!role||!lines.length||role==='all'&&new Set(parts.map(x=>x[0])).size>1){$('msg').textContent='请选择正确的客户标签。';return false}
 $('quotes').textContent=lines.join('\n')
 $('copybox').value=guidance+'\n以下为通话数据：\n'+JSON.stringify(transcript())
 $('msg').textContent=''
 return true
}
function renderCard(){
 $('cardTitle').textContent=($('who').value||'客户')+' · 回访卡'
 $('intent28').textContent=$('intent').value
 $('brief').textContent=$('overview').value
 $('prices').replaceChildren()
 if($('money').value.trim())amounts($('prices'),$('money').value)
 const rows=$('rows');rows.replaceChildren()
 for(const [title,value] of [['购买意向',$('intent').value],['顾虑与条件',$('issue').value],['跟进与限制',$('action').value],[origin==='本人复述'?'本人复述依据':'客户原话依据',acceptedEvidence]]){
 if(value&&value!=='未知'){el(rows,'b',title);el(rows,'p',value.split('；').join('\n'))}
 }
 showWarnings()
 showHistory($('prior'),$('who').value.trim());showChanges()
}
function displayModel(obj,label){
 const rich=obj&&Object.keys(fieldNames).every(k=>typeof obj[k]==='string'&&obj[k].trim()&&obj[k].length<=4000)
 if(rich){
 const issue=Object.keys(fieldNames).filter(k=>!['intent','action','evidence','limits'].includes(k)&&obj[k]!=='未知').map(k=>fieldNames[k]+' · '+obj[k]).join('；')||'未知'
 obj={...obj,issue,action:obj.action+(obj.limits==='未知'?'':'；禁止事项 · '+obj.limits)}
 }
 if(!obj||!['intent','issue','action','evidence'].every(k=>typeof obj[k]==='string'&&obj[k].trim()&&obj[k].length<=40000)||typeof obj.paused!=='boolean')throw Error()
 if(!$('quotes').textContent.includes(obj.evidence.trim()))throw Error()
 model=obj;origin=label;changed=false;
 if(window.voiceCautionFor)window.voiceCautionFor(obj)
 $('original').querySelector('summary').textContent=origin==='本人复述'?'查看口述笔记':'查看客户原话'
 acceptedEvidence=obj.evidence
 cardInput={text:$('raw').value,role:$('role').value}
 const clean=k=>typeof obj[k]==='string'&&obj[k]!=='未知'?obj[k].trim():''
 $('who').value=selectedClient()?.who||clean('alias').slice(0,50)||'客户 '+(items.length+1)
 $('state').textContent=label+' · 待确认'
 $('overview').value=clean('overview')||obj.intent
 for(const k of ['intent','issue','action'])$(k).value=obj[k]
 $('money').value=partsOf(clean('money')).join('\n')
 const cleaned=partsOf(actionableTasks(clean('tasks')))
 $('todo').value=cleaned.join('\n')
 const deferred=partsOf(clean('tasks')).filter(t=>!cleaned.includes(t)&&!/[:：]\s*(?:未知|未提及|暂无)[。.]?$/.test(t))
 if(deferred.length)$('action').value+='；暂缓或待核实（不列入待办） · '+deferred.join('；')
 branches=parseBranches(obj.branches)
 stages=readStages(obj)
 $('planWords').replaceChildren()
 draft=[];draftBranches();refreshTasks()
 for(const k of ['manual','adjust','analysis','original','plan','timeEditor'])$(k).open=false
 $('dates').dirty=false;$('card').hidden=false
 $('paused').checked=pauseDecision(obj,$('quotes').textContent,$('callDay').value)
 suggestion=stages.map(s=>s.time||'未知').join('；')
 $('when').value='';rowsTime=[];$('extras').replaceChildren()
 $('note').textContent='';$('err').textContent=''
 renderCard();pauseChange()
 writeDraft();if(!restoring)$('card').scrollIntoView({block:'start',behavior:'smooth'})
}
function addWarning(msg,quote){
 const box=$('warnings')
 el(box,'p',msg)
 if(quote)el(box,'blockquote',quote)
}
function showWarnings(){
 reviewFacts()
 const q=$('quotes').textContent,lines=q.split(/[。！？\n]/).filter(Boolean)
 $('warnings').replaceChildren()
 const stop=lines.filter(t=>/停止主动联系|不要再联系|不要联系我了|等我主动|不再联系|别再联系|勿扰/.test(t))
 const phone=lines.filter(t=>/电话|打一次|再打了|再打给/.test(t))
 if(stop.length&&!$('paused').checked)addWarning('请核对停止联系的生效条件，尤其是最后一次未回复后的安排。',stop.join('\n'))
 const exception=phone.filter(t=>/打一次|只能打|可以.{0,8}电话/.test(t))
 const ban=phone.filter(t=>/不要|别打|不接|禁止|不方便|不用/.test(t))
 if(exception.length&&ban.length)addWarning('客户同时提到限打电话和例外授权，请核对允许致电的条件与次数。',[ban[0],...exception].join('\n'))
 else if(ban.length&&!$('paused').checked&&/打电话|致电|回电|电话联系/.test($('action').value.replace(/(?:不|别|禁止|不要|不得|无需)(?:再)?(?:打电话|回电|致电|电话联系)/g,'')))addWarning('跟进安排中提到电话，请核对客户允许的渠道。',ban.join('\n'))
 if(model?.paused&&!$('paused').checked)addWarning('模型标记了暂停，请核对是否仅在本次未接或未回复后才停联。保存前请确认当前授权。',acceptedEvidence)
 if(model?.paused&&$('paused').checked&&model.plan?.length)addWarning('暂停状态与回访计划同时出现，请对照原话确认生效条件。',acceptedEvidence)
 if(!$('paused').checked){
  const spoken=lines.flatMap(line=>line.split(/[，,；]/)).map(clockOf).filter(Boolean)
  for(const [i,stage] of stages.entries()){
   const time=clockOf(stage.time||'')
   const channel=stage.channel||''
   if(time&&!spoken.includes(time))addWarning('第'+(i+1)+'次提醒的 '+time+' 未在客户原话中找到，请核对是否获得授权。',acceptedEvidence)
   const supported=/企业微信|企微/.test(channel)?/企业微信|企微/.test(q):/微信/.test(channel)?/(?<!企业)微信/.test(q):/电话/.test(channel)?/电话|拨打|打给|回电/.test(q):/邮箱|邮件/.test(channel)?/邮箱|邮件/.test(q):true
   if(!supported)addWarning('第'+(i+1)+'次联系渠道「'+channel+'」未在客户原话中找到，请确认。',acceptedEvidence)
  }
 }
 const amounts=$('money').value
 for(const line of partsOf([amounts,model?.calculations].join('；'))){
 const match=line.replace(/[,，\s元¥￥]/g,'').match(/(\d+(?:\.\d+)?(?:[+\-×*]\d+(?:\.\d+)?)+)[=＝](\d+(?:\.\d+)?)/)
 if(!match)continue
 const calculated=match[1].match(/[+-]?\d+(?:\.\d+)?(?:[×*]\d+(?:\.\d+)?)*/g).reduce((sum,v)=>sum+v.split(/[×*]/).reduce((n,f)=>n*Number(f),1),0)
 if(Math.abs(calculated-Number(match[2]))>0.005){
 const related=lines.filter(l=>/金额|预算|报价|费用|万|元/.test(l))
 addWarning('合计有出入，按 '+match[1]+' 计算应为 '+calculated.toLocaleString('zh-CN',{maximumFractionDigits:2})+' 元，请核对。',related.slice(-3).join('\n'))
 }
 }
 const total=$('warnings').querySelectorAll('p').length
 $('checksPanel').hidden=!total
 $('warningTitle').textContent=total+' 项信息待核对'
 const urgent=(model?.paused&&!$('paused').checked)||(!exception.length&&ban.length&&!$('paused').checked&&/打电话|致电|回电/.test($('action').value.replace(/不要打电话|不得打电话|禁止打电话/g,'')))||(stop.length&&!$('paused').checked&&!/最后|如果|未回复|没回复|没有回复/.test(q))
 $('checksPanel').open=!!urgent||$('warnings').textContent.includes('合计有出入')
}
function pauseChange(){
 const paused=$('paused').checked
 $('next28').textContent=paused?'已暂停提醒':''
 $('dates').hidden=paused;$('when').disabled=paused;$('when').required=!paused
 $('extras').querySelectorAll('input').forEach(c=>c.disabled=paused)
 $('err').textContent=''
 if(!paused){if(!$('when').value)suggest();else checkTimes()}
 $('submitCard').textContent=paused?'确认归档':'确认保存'
 showWarnings()
}
$('paused').onchange=pauseChange
$('changeDates').onclick=()=>{ $('timeEditor').open=!$('timeEditor').open;paintTimes() }
$('edit').onclick=()=>{const box=$('adjust');box.open=!box.open;if(box.open){box.scrollIntoView({block:'start'});$('who').focus()}else $('card').scrollIntoView({block:'start'})}
$('adjust').ontoggle=()=>{$('edit').textContent=$('adjust').open?'完成编辑':'编辑'}
$('review').oninput=()=>{changed=true;$('state').textContent=origin+' · 已编辑'}
$('adjust').oninput=renderCard
$('importResult').onclick=()=>{
 if(!prepare()||!discardCard())return
 try{displayModel(JSON.parse($('pasted').value.trim().replace(/^```(?:json)?\s*|\s*```$/gi,'')),'手动导入')}
 catch{$('note').textContent='请检查 JSON 的字段及客户原话。'}
}
let sessionKey='',openaiReady=false
function updateProvider(){
 const ds=$('provider').value==='deepseek'
 $('buttonLabel').textContent=preview?'本机整理':ds?'用 DeepSeek 分析':'用 OpenAI 分析'
 $('manual').hidden=ds||preview
 $('dsPanel').hidden=!ds
}
function ready(ok){openaiReady=ok;updateProvider()}
/*KEY_START*/
let savedKey=false,checkId=0
function keyLabel(note){
 $('keyState').textContent=note||(sessionKey?'已验证 DeepSeek Flash，刷新页面后需重新输入密钥。':savedKey?'已配置本机密钥，可直接分析或点按钮验证。':'尚未连接。密钥仅在当前页使用。')
 $('forget').hidden=!sessionKey
 $('secret').placeholder=savedKey?'留空可验证本机密钥':'粘贴 DeepSeek API Key'
}
$('remember').onclick=async()=>{
 const candidate=$('secret').value.trim()
 if(!candidate&&!savedKey&&!sessionKey){keyLabel('请先粘贴 DeepSeek API Key。');$('secret').focus();return}
 const ticket=++checkId,button=$('remember')
 const key=candidate||sessionKey
 button.disabled=true;$('secret').disabled=true;keyLabel('正在向 DeepSeek 验证模型权限…')
 try{
  const r=await fetch('/api/check-deepseek',{method:'POST',headers:{'Content-Type':'application/json','X-Analyze':'1'},body:JSON.stringify(key?{apiKey:key}:{}),signal:AbortSignal.timeout(16000)})
  const result=await r.json()
  if(ticket!==checkId)return
  if(!r.ok||!result.verified){keyLabel((result.error||'验证失败。')+(sessionKey?' 仍使用此前已载入的密钥。':''));return}
  sessionKey=key;$('secret').value=''
  keyLabel('已连接 DeepSeek Flash。点击下方“返回通话分析”，粘贴通话后确认分析。')
 }catch{if(ticket===checkId)keyLabel('验证失败，请检查本机服务是否启动。')}
 finally{button.disabled=false;$('secret').disabled=false}
}
$('secret').onkeydown=e=>{if(e.key==='Enter')$('remember').click()}
function forgetKey(){checkId++;sessionKey='';$('secret').value='';keyLabel()}
$('forget').onclick=forgetKey
async function vaultAction(action){
 if(preview)return
 const apiKey=$('secret').value.trim()||sessionKey
 if(action==='save'&&!apiKey){keyLabel('请先输入密钥。');return}
 if(!confirm(action==='save'?'验证后使用当前 Windows 账户加密保存，替换之前保存的密钥。CallSprig 和评测中心均可调用，是否继续？':'删除 Windows 本机保存的密钥并清除本页临时密钥？不会修改 .env。'))return
 const ticket=++checkId
 for(const k of ['keepKey','removeKey','remember','secret','forget'])$(k).disabled=true
 try{
  const res=await fetch('/api/local-key',{method:'POST',headers:{'Content-Type':'application/json','X-Analyze':'1'},body:JSON.stringify(action==='save'?{action,apiKey}:{action})})
  const x=await res.json()
  if(ticket!==checkId)return
  if(!res.ok){keyLabel(x.error||'无法更改本机密钥');return}
  sessionKey='';$('secret').value='';savedKey=x.saved;$('removeKey').hidden=!x.stored
  keyLabel(x.stored?'已加密保存。下次打开时自动读取。':savedKey?'已删除。仍有本地环境配置可用。':'已删除本机密钥。')
 }catch{keyLabel('操作失败，请检查本机服务。')}
 finally{for(const k of ['keepKey','removeKey','remember','secret','forget'])$(k).disabled=false}
}
$('keepKey').onclick=()=>vaultAction('save')
$('removeKey').onclick=()=>vaultAction('remove')
window.addEventListener('pagehide',forgetKey)
/*KEY_END*/
$('provider').value='deepseek'
$('provider').onchange=()=>{cycle++;$('run').disabled=false;$('note').textContent='';$('secret').value='';updateProvider()}
updateProvider()
async function refreshStatus(){

 try{
 const r=await fetch('/api/status',{cache:'no-store'})
 const data=await r.json()
 if(!r.ok)throw Error()
 ready(data.enabled===true)

 savedKey=data.saved===true
 $('vaultControls').hidden=!data.vault||preview
 $('removeKey').hidden=!data.stored&&!data.unavailable
 if(!checkId&&!preview)keyLabel(data.unavailable?'未读取到配置。':undefined)
 }catch{keyLabel('暂时无法读取本地配置，请刷新重试。')}
}
const statusReady=refreshStatus()
window.addEventListener('pageshow',e=>{if(e.persisted)refreshStatus()})
function readyForm(){
 if(!$('raw').value.trim()){$('raw').focus();$('msg').textContent='请先粘贴通话或试试下方示例。';return false}
 if(!prepare())return false
 return true
}
function reset(){$('dates').dirty=false;
 cardInput=null
 $('rescheduled').hidden=true
 cycle++;model=null;changed=false;updateEntry();$('run').disabled=false
 $('review').reset();$('card').hidden=true;$('note').textContent='';$('msg').textContent=''
 $('quotes').textContent='';$('copybox').value='';$('pasted').value=''
 $('extras').replaceChildren();$('callDay').value=localISO(new Date()).slice(0,10)
 updateProvider()
}
function autoRun(){if($('raw').value.trim()&&$('role').value)prepare()}
$('demo').onclick=()=>loadDemo(false)
$('auditDemo').onclick=()=>loadDemo(true)
async function loadDemo(audit){
 if($('raw').value.trim()&&!confirm('使用虚构通话替换当前输入及未保存的卡片？'))return
 const r=await fetch(audit?'/audit-demo.json':'/demo.json')
 if(!r.ok){$('note').textContent='演示文件加载失败。';return}
 const {text,out}=await r.json()
 $('raw').value=text;roles();$('role').value='s客户'
 if(prepare()){displayModel(out,audit?'错价示例':'离线演示');$('note').textContent='使用预先保存的模拟分析结果，无模型费用。'}
}
$('run').onclick=async()=>{
 if(!readyForm())return
 if(preview){$('localDraft').click();return}
 const provider=$('provider').value,ds=provider==='deepseek',brand=ds?'DeepSeek':'OpenAI'
 const version=cycle
 await statusReady
 if(version!==cycle)return
 if(ds&&!sessionKey&&!savedKey){$('note').textContent='请先在模型设置中填写 DeepSeek 密钥。';switchSettings();return}
 if(!ds&&!openaiReady){$('note').textContent='OpenAI 暂未配置，可导入分析结果或更换模型。';$('manual').open=true;return}
 if(cleanPII($('raw').value).count){$('mask').click();return}
 if(!confirm((model?'新结果将替换未保存的回访卡。\n':'')+'确认通话已脱敏且允许提交给 '+brand+'？本次请求可能产生 API 费用。'))return
 const ticket=++cycle
 $('run').disabled=true;$('note').textContent='正在整理通话和回访计划…'
 try{
 const r=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json','X-Analyze':'1'},body:JSON.stringify({...transcript(),provider,...(ds&&sessionKey?{apiKey:sessionKey}:{})}),signal:AbortSignal.timeout(55000)})
 const x=await r.json();if(ticket!==cycle)return
 if(!r.ok){if(ds&&!sessionKey&&r.status===400)refreshStatus();$('note').textContent=x.error||'调用失败，未更改回访卡。';return}
 displayModel(x,brand)
 if(ds)keyLabel()
 }catch{if(ticket===cycle)$('note').textContent='请求失败或客户原话不匹配，请重试。'}
 finally{if(ticket===cycle)$('run').disabled=false}
}
function roles(){
 reset()
 const names=[...new Set(split($('raw').value).map(r=>r[0]).filter(Boolean))]
 const s=$('role')
 s.replaceChildren(new Option('请选择客户标签',''))
 names.forEach(n=>s.add(new Option(n,'s'+n)))
 s.add(new Option('文本中只有客户发言','all'))
 const customers=names.filter(n=>/^(客户|顾客|买家|对方|客户[ A-Za-z0-9]+)$/.test(n))
 if(customers.length===1)s.value='s'+customers[0]
 if(names.length===0&&$('raw').value.trim())s.value=''
 $('help').textContent=names.length?'请核对客户标签。':'未识别到说话人。请确认是否只有客户发言。多人通话请分行标明“销售：”和“客户：”。'
}
$('raw').oninput=()=>{
 if(cardInput&&!discardCard()){$('raw').value=cardInput.text;return}
 roles();autoRun()
}
$('role').onchange=()=>{
 if(cardInput&&!discardCard()){$('role').value=cardInput.role;return}
 reset();autoRun()
}
roles()
$('gym').onclick=()=>{if($('raw').value.trim()&&!confirm('用健身房模拟通话替换当前输入？'))return;$('raw').value=gymText;roles();autoRun()}
$('sample').onclick=()=>{if($('raw').value.trim()&&!confirm('使用示例替换当前输入和回访卡？'))return;$('raw').value='销售：您看这套方案怎么样？\n客户：能分期就买。\n销售：那我明天上午给您打电话？\n客户：等我忙完再说。';roles();autoRun()}
function clearInput(){$('raw').value='';$('account').value='';$('company').value='';roles();writeDraft()}
$('clear').onclick=()=>{if((!$('raw').value||confirm('清空本次通话和草稿？')))clearInput()}
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('copybox').value);$('copy').textContent='已复制'}catch{$('copybox').select();$('copy').textContent='请手动复制'}}
let items=[],last=-1,storedCards=null,storageBlocked=false

let recordId='',recordFilter='全部'
function initializeRecords(){
 if(preview){items=sampleCards();return}
 try{
  storedCards=localStorage.getItem(db)
  const saved=JSON.parse(storedCards||'[]')
  if(!Array.isArray(saved))throw Error()
  items=saved.map((x,i)=>({...x,id:x.id||uniqueId(),clientId:x.clientId||uniqueId(),created:x.created||i,paused:x.paused??!!(x.done&&!x.when&&!x.replied)}))
  if(saved.some(x=>!x.id||!x.clientId)){localStorage.setItem(db,JSON.stringify(items));storedCards=JSON.stringify(items)}
 }catch{storageBlocked=true;$('privacy').textContent='无法读取记录，已停止写入以保护本机数据。'}
}
function save(next){
 if(!preview)try{
  if(storageBlocked||localStorage.getItem(db)!==storedCards){alert('本机记录已变动或无法读取。请刷新页面后重试，避免覆盖其他修改。');return false}
  const raw=JSON.stringify(next);localStorage.setItem(db,raw);storedCards=raw
 }catch{alert('保存失败，请检查浏览器存储权限和可用空间。');return false}
 items=next;render();return true
}
let draft=[]
function partsOf(s){return typeof s==='string'?[...new Set(s.split(/[；;\n]/).map(t=>t.trim()).filter(t=>t&&t!=='未知'))]:[]}
let branches=[],stages=[]
const txt=v=>typeof v==='string'&&v.trim()!=='未知'?v.trim():''
function stageLabel(s){
 return [s.channel,s.action,s.trigger].filter(Boolean).join(' · ')
}
function readStages(obj){
 const plan=Array.isArray(obj.plan)?obj.plan:[]
 if(plan.length&&plan.every(s=>s&&typeof s.time==='string'&&txt(s.action))){
 return plan.map(s=>({time:txt(s.time),channel:txt(s.channel),action:txt(s.action),trigger:txt(s.trigger)}))
 }
 const steps=txt(obj.steps).split(/[；;]/)
 return txt(obj.schedule).split(/[；;]/).map((time,i)=>({time,action:txt(steps[i])}))
}
function moneyRow(raw){
 const cols=raw.split('|').map(v=>v.trim())
 if(cols.length===3&&cols[0]&&cols[1])return cols
 const m=raw.match(/(?:[¥￥]\s*)?\d[\d,]*(?:\.\d+)?\s*(?:万元|万|元)/)
 if(!m)return ['金额待核对','—',raw]
 return [raw.slice(0,m.index)||'金额',m[0],raw.slice(m.index+m[0].length)]
}
function amounts(root,text){
 const values=partsOf(text)
 if(!values.length)return
 const wrap=el(root,'div','');wrap.className='finance'
 const table=el(wrap,'table',''),head=el(table,'thead',''),tr=el(head,'tr','')
 for(const t of ['商务信息','金额','说明'])el(tr,'th',t)
 const body=el(table,'tbody','')
 for(const v of values){
 const [name,amount,note]=moneyRow(v)
 const row=el(body,'tr','')
 el(row,'td',name)
 el(row,'td',amount.replace(/(\d[\d,]*(?:\.\d+)?)元/g,(_,num)=>'¥'+Number(num.replaceAll(',','')).toLocaleString('zh-CN',{maximumFractionDigits:4})))
 el(row,'td',note||'—')
 if(/待批|申请|未批|拟议|未获|待确认|待审/.test(v))row.className='pending'
 }
}
function checklist(box,list,change){
 const groups=new Map()
 list.forEach((t,i)=>{
 const channel=/公司邮箱|电子邮件/.test(t.title)?'公司邮箱':/企业微信|企微/.test(t.title)?'企业微信':'其他待办'
 if(!groups.has(channel))groups.set(channel,[])
 groups.get(channel).push([i,t])
 })
 for(const [channel,group] of groups){
 if(groups.size>1||channel!=='其他待办')el(box,'h4',channel+' · '+group.length)
 for(const [i,t] of group){
 const l=el(box,'label','');l.className='tick'
 const c=el(l,'input','');c.type='checkbox';c.checked=t.checked
 el(l,'span',t.title.replace(/[，,、·\s]+(?:发(?:送)?(?:至|到)?|通过)?(?:公司邮箱|企业微信|企微)(?:发送)?[。.]?$/,'')||t.title)
 c.onchange=()=>change(i,c.checked)
 }
 }
}
function progress(list,options){
 const count=list.filter(t=>t.checked).length+options.reduce((n,b)=>n+Number(!!b.choice)+Number(!!b.choice&&!!b.checked),0)
 return count+' / '+(list.length+2*options.length)+' 已完成'
}
function decisions(box,options,change){
 if(options.length)el(box,'h4','按确认结果办理')
 options.forEach((b,i)=>{
 const panel=el(box,'div','');panel.className='branch'
 const l=el(panel,'label',b.question)
 const s=el(l,'select','')
 for(const [v,caption] of [['','待确认'],['yes','是'],['no','否']])s.add(new Option(caption,v))
 s.value=b.choice
 s.onchange=()=>change(i,{...b,choice:s.value,checked:false})
 if(!b.choice){
 el(panel,'small','是 → '+b.yes)
 el(panel,'small','否 → '+b.no)
 }else{
 const line=el(panel,'label','');line.className='tick'
 const c=el(line,'input','');c.type='checkbox';c.checked=!!b.checked
 el(line,'span',b[b.choice]);c.onchange=()=>change(i,{...b,checked:c.checked})
 }
 })
}
function refreshTasks(){
 const names=partsOf($('todo').value)
 draft=names.map(title=>({title,checked:draft.some(v=>v.title===title&&v.checked)}))
 const box=$('checks');box.replaceChildren();$('plan').hidden=!draft.length&&!branches.length
 const count=()=>$('count').textContent=progress(draft,branches)
 decisions(box,branches,(i,b)=>{branches[i]=b;refreshTasks()})
 checklist(box,draft,(i,b)=>{draft[i].checked=b;count()});count()
}
function parseBranches(data){
 return (Array.isArray(data)?data:[]).filter(b=>b&&txt(b.question)&&txt(b.yes)&&txt(b.no)).map(b=>({question:b.question,yes:b.yes,no:b.no,choice:'',checked:false}))
}
function draftBranches(){
 const box=$('branchEditor');box.replaceChildren()
 branches.forEach((b,i)=>{
 const editor=el(box,'div','');editor.className='branch'
 for(const [k,label] of [['question','待确认的问题'],['yes','确认是时'],['no','确认否时']]){
 const l=el(editor,'label',label),input=el(l,'input','')
 input.value=b[k];input.required=true
 input.oninput=()=>{branches[i]={...branches[i],[k]:input.value,choice:'',checked:false};refreshTasks()}
 }
 el(editor,'button','移除此条件',()=>{branches.splice(i,1);draftBranches();refreshTasks()}).type='button'
 })
}
$('addBranch').onclick=()=>{branches.push({question:'',yes:'',no:'',choice:'',checked:false});draftBranches();refreshTasks()}
function localISO(t){return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,16)}
function num(s){
 if(!s)return 0
 if(/^\d+$/.test(s))return Number(s)
 const digit=c=>'零一二三四五六七八九'.indexOf(c.replace('两','二'))
 const [a,b]=s.split('十')
 return b===undefined?digit(a):(a?digit(a):1)*10+(b?digit(b):0)
}
const days=/(?:下下周|下周|本周|这周|周|星期|礼拜)[一二三四五六日天]|今天|明天|后天/
function normLabel(s){
 return s.replace(/次日|明日/g,'明天').replaceAll('明早','明天早上').replaceAll('明晚','明天晚上').replaceAll('今早','今天早上').replaceAll('今晚','今天晚上').replace(/\s+/g,'')
}
function dateFor(text,base){
 text=normLabel(text)
 const match=text.match(/(?:(\d{4})年)?(\d{1,2})月(\d{1,2})[日号]/)
 if(match){
 const year=Number(base.slice(0,4)),month=+match[2],day=+match[3]
 const d=new Date(+(match[1]||year+(month<Number(base.slice(5,7))?1:0)),month-1,day,12)
 if(!base||d.getMonth()!==month-1||d.getDate()!==day)return ''
 return localISO(d).slice(0,10)
 }

 const d=new Date(base+'T12:00'),key=text.match(days)?.[0]
 if(!key||!Number.isFinite(+d))return ''
 let n=['今天','明天','后天'].indexOf(key)
 if(n<0){
 const delta='一二三四五六日天'.indexOf(key.at(-1).replace('天','日'))-(d.getDay()+6)%7
 n=delta+(key.startsWith('下下')?14:key.startsWith('下')?7:delta<0&&!/本周|这周/.test(key)?7:0)
 }
 d.setDate(d.getDate()+n);return localISO(d).slice(0,10)
}
function clockOf(text){
 text=normLabel(text).replace(days,'').replace(/(?:\d{4}年)?\d{1,2}月\d{1,2}[日号]/,'')
 const m=text.match(/(凌晨|早上|上午|中午|下午|晚上|傍晚|晚)?([零一二两三四五六七八九十\d]{1,3})(?:[点时](半|一刻|三刻|[零一二两三四五六七八九十\d]{1,3}分?)?|[:：](\d\d))/)
 if(!m)return ''
 const mins=m[4]||m[3]?.replace('分','')
 let h=num(m[2]),min=({半:30,一刻:15,三刻:45})[mins]??num(mins?.replace(/^零(?=.)/,''))
 if(!m[1]&&h<=12&&!m[4])return ''
 if(/下午|晚|中午/.test(m[1])&&h<12)h+=12
 if(/凌晨/.test(m[1])&&h===12)h=0
 return !Number.isInteger(h)||!Number.isInteger(min)||h<0||min<0||h>23||min>59?'':[h,min].map(x=>String(x).padStart(2,'0')).join(':')
}
function reminderTime(raw,base){
 const label=raw.replace(/(\d{4})-(\d\d)-(\d\d)/,'$1年$2月$3日')
 const day=dateFor(label,base),clock=clockOf(label)
 return day&&clock?day+'T'+clock:''
}
// Retain only an explicit first authorization that precedes a conditional stop.
function pauseDecision(obj,q,base){
 if(!obj.paused||!Array.isArray(obj.plan)||obj.plan.length!==1)return obj.paused
 const stage=obj.plan[0],at=reminderTime(stage?.time||'',base)
 const last=q.trim().split(/\n/).at(-1)
 const pair=last.match(/^(.*?)(?:，|。|,|；|\s)(?:如果|要是|若)?(?:我)?(?:没接|未接|没回|未回|没有回|未回复|没回复|不接)(?:听|复|电话)?(?:了)?[，, ]?(?:就|请|则|以后)?(.*)$/)
 if(!pair||!at||reminderTime(pair[1],base)!==at||!/停|别再联系|不再联系|别联系|等我|不用再/.test(pair[2]))return true
 if(/不许|不要|别打|不打|不准|取消|改成|禁止|不必|不需要|不用.{1,4}(打|发)|不方便|别再|作废|算了|不行|不接受/.test(pair[1])||/[？?]/.test(last))return true
 const grant=pair[1].split(/[，,。；]/).at(-1)
 if(!grant||/不|别|勿|禁止|取消/.test(grant))return true
 if(/电话/.test(stage.channel)&&/打(?:一|1)次电话/.test(grant)&&!/别打|禁.*电话|不要.*电话/.test(q))return false
 if(/微信/.test(stage.channel)&&/微信.{0,6}(?:一条|一次)/.test(grant)&&/企业微信|企微/.test(grant)===/企业微信|企微/.test(stage.channel))return false
 return true
}
function conflict(when,q,base,reviewed=false){
 const t=new Date(when),date=when.slice(0,10),time=when.slice(11,16)
 const p=timeLimits(q.split('\n'))

 for(const [,scope,from,to] of q.matchAll(/((?:今天|明天|后天|周末|工作日|(?:下周|本周|周)[一二三四五六日天]|\d+月\d+[号日])?)((?:上午|中午|下午|晚上|早上)?[零一二两三四五六七八九十\d]+(?:点半|点|[:：]\d\d))(?:到|至)((?:上午|中午|下午|晚上|早上)?[零一二两三四五六七八九十\d]+(?:点半|点|[:：]\d\d))(?:之间)?(?:也|都)?(?:不要|别|禁止)联系/g)){
 if(scope&&((dateFor(scope,base)&&dateFor(scope,base)!==date)||(scope==='周末'&&![0,6].includes(t.getDay()))||(scope==='工作日'&&[0,6].includes(t.getDay()))))continue
 const am=from.match(/^(上午|中午|下午|晚上|早上)/)?.[0]||''
 const a=clockOf(from),b=clockOf(to)||clockOf(am+to)
 if(a&&b&&(a<b?time>=a&&time<b:time>=a||time<b))return '与客户要求冲突「'+from+'至'+to+'不联系」'
 }
 for(const [,from,to] of q.matchAll(/(\d+月\d+[号日])(?:到|至)(\d+月\d+[号日])(?:我们公司放假[，,]?)?(?:同样|都)?不要联系/g)){
 if(date>=dateFor(from,base)&&date<=dateFor(to,base))return '与禁联日期冲突'
 }
 for(const r of p.limits){
 for(const part of r.split(/和|及|、|还有/)){
 const day=dateFor(part,base),clock=clockOf(part)
 if(day&&day!==date)continue
 if(/周末/.test(part)&&![0,6].includes(t.getDay()))continue
 if(/工作日/.test(part)&&[0,6].includes(t.getDay()))continue
 if(clock&&(/前/.test(part)?time>=clock:time<clock))continue
 if(!clock&&(/上午/.test(part)&&time>='12:00'||/下午/.test(part)&&(time<'12:00'||time>='18:00')||/晚上/.test(part)&&time<'18:00'))continue
 if(day||clock||/工作日|周末/.test(part))return '与客户要求冲突「'+r+'」'
 }
 }
 return ''
}
function scheduleError(list,q,base,reviewed=false){
 for(let i=0;i<list.length;i++){
 const prefix='第'+(i+1)+'次提醒'
 if(!(Date.parse(list[i])>Date.now()))return prefix+'需选择未来时间'
 if(i&&Date.parse(list[i])<=Date.parse(list[i-1]))return prefix+'应晚于上一次提醒'
 const why=conflict(list[i],q,base,reviewed)
 if(why)return prefix+why+'，请核对通话日期或改期'
 }
 return ''
}
function selectedTimes(){return [$('when').value,...rowsTime]}
function reminderChanges(route,times,base){
 return route.flatMap((s,i)=>{
  const proposed=s.time&&reminderTime(s.time,base)
  if(!proposed||!times[i]||proposed===times[i].slice(0,16))return []
  return ['第'+(i+1)+'次提醒由 '+proposed.replace('T',' ')+' 改为 '+times[i].slice(0,16).replace('T',' ')]
 })
}
function noteChanges(changes){
 return changes.join('。')+'。仅调整本机提醒，通话摘要和客户约定保持原样。联系前请核对授权。'
}
function paintTimes(){
 const open=$('timeEditor').open
 $('changeDates').textContent=open?'收起时间编辑':'修改时间'
 const timeline=$('timeline')
 timeline.hidden=open;timeline.replaceChildren()
 $('next28').textContent=$('when').value?'下次回访 · '+$('when').value.replace('T',' ').slice(0,16):'回访时间待确认'
 selectedTimes().forEach((time,i)=>{
 const row=el(timeline,'div','')
 el(row,'time',time?time.replace('T',' ').slice(0,16):'时间待确认')
 const step=stages[i]||{}
 const body=el(row,'div','');body.className='step28'
 if(step.channel)el(body,'em',step.channel)
 el(body,'b',step.action||(i?'先确认是否已回复':'首次提醒'))
 if(step.trigger&&step.trigger!=='首次联系')el(body,'small',step.trigger)
 })
}
function checkTimes(){
 if($('when').disabled)return
 const list=selectedTimes()
 const changes=reminderChanges(stages,list,$('callDay').value)
 $('rescheduled').hidden=!changes.length
 $('rescheduled').textContent=changes.length?noteChanges(changes):''
 $('err').textContent=list.every(Boolean)?scheduleError(list,$('quotes').textContent,$('callDay').value,true):'请核对并补充提醒时间。'
 if($('err').textContent)$('timeEditor').open=true
 paintTimes()
}
function suggest(){
 if($('when').disabled)return
 const base=$('callDay').value
 const list=suggestion?suggestion.split(/[；;]/).map(t=>reminderTime(t,base)):[]
 $('when').value=list[0]||'';rowsTime=list.slice(1)
 drawExtras()
 checkTimes()
}
function drawExtras(){
 drawSchedule($('extras'),rowsTime,2,(structure,i,remove)=>{
 if(structure){if(remove)stages.splice(i+1,1);else stages.push({time:'未知',action:'后续提醒'});suggestion=stages.map(s=>s.time||'未知').join('；')}
 checkTimes();writeDraft()
 })
}
$('callDay').onchange=suggest;$('when').onchange=checkTimes
$('todo').oninput=refreshTasks
$('review').addEventListener('invalid',e=>{if($('adjust').contains(e.target))$('adjust').open=true;else if($('dates').contains(e.target)){$('timeEditor').open=true;paintTimes()}},true)
$('review').onsubmit=e=>{
 e.preventDefault()
 if(!model)return
 const x={id:uniqueId(),clientId:$('account').value||uniqueId(),company:$('company').value.trim(),created:Date.now(),paused:$('paused').checked,evidence:acceptedEvidence,source:origin,quote:$('quotes').textContent,done:$('paused').checked,reviewed:true}
 for(const k of ['who','overview','intent','issue','action','when','money'])x[k]=$(k).value.trim()
 if(!x.who||!x.intent||!x.issue||!x.action||!x.overview){$('adjust').open=true;$('err').textContent='请补全回访卡内容。';return}
 const issues=reviewFacts()
 const used=yuanValues([x.money,x.overview,x.action,x.issue,x.intent,$('todo').value].join('；'))
 x.spokenCents=[...yuanValues($('raw').value,true)].filter(n=>used.has(n))
 if(issues.length&&!confirm(issues.map(v=>v.message).join('\n')+'\n已对照原话，仍要保存吗？'))return
 x.auditNotes=issues.map(v=>v.message)
 x.todos=draft;x.branches=branches;x.base=$('callDay').value
 if(!x.done){
 const times=selectedTimes(),err=scheduleError(times,x.quote,x.base,true)
 if(err){$('err').textContent=err;$('timeEditor').open=true;paintTimes();return}
 const changes=reminderChanges(stages,times,x.base)
 if(changes.length&&!confirm(noteChanges(changes)+'\n确认保存这次改动吗？'))return
 if(!$('checksPanel').hidden&&!confirm('请确认已核对以上疑点、客户原话和提醒时间。'))return
 x.future=times.slice(1);x.stage=1
 x.route=times.map((at,i)=>({at,label:stageLabel(stages[i]||{}),...stages[i]}))
 }else x.when=''
 const prior=items.filter(y=>!y.done&&y.clientId===x.clientId)
 if(!x.done&&selectedClient()?.paused&&!confirm('该客户上次已暂停联系。请核对本次明确的新授权，确认恢复提醒吗？'))return
 if(prior.length&&!confirm('此档案有 '+prior.length+' 张旧卡仍在跟进。保存新卡将结束旧提醒并保留历史，是否继续？'))return
 if(save([...items.map(y=>prior.includes(y)?{...y,done:true,superseded:true}:y),x])){clearInput();nav(x.done?'archive':'pending')}
}
function el(parent,tag,txt,fn){let n=document.createElement(tag);n.textContent=txt;if(fn)n.onclick=fn;parent.append(n);return n}
const due=x=>!x.done&&Date.parse(x.when)<=Date.now()
function upcoming(x){return x.future||(!x.waiting&&x.backup?[x.backup]:[])}
function editCard(x,update){
 const form=$('editForm');form.replaceChildren()
 el(form,'h2','编辑已保存的回访卡')
 const fields={}
 function field(key,label,value,type='text'){
 const l=el(form,'label',label),input=el(l,type==='area'?'textarea':'input','')
 if(type!=='area')input.type=type;else input.rows=3
 input.value=value||'';fields[key]=input
 return input
 }
 field('who','客户代称',x.who).required=true
 if(x.overview)field('overview','总体总结',x.overview,'area')
 for(const [k,l] of [['intent','意向'],['issue','顾虑和条件'],['action','跟进安排'],['money','关键金额']])field(k,l,x[k],'area')
 field('todo','准备事项 · 每行一项',(x.todos||[]).map(t=>t.title).join('\n'),'area')
 let rest=[],route=[]
 const index=x.stage||(x.waiting?2:1)
 if(!x.done){
 field('day','通话日期 · 修改日期后请核对下方时间',x.base||'','date').required=true
 const next=field('t0','第'+index+'次提醒',x.when,'datetime-local');next.required=true;next.step=1
 rest=[...upcoming(x)]
 route=[x.when,...rest].map(at=>x.route?.find(s=>s.at===at)||{})
 drawSchedule(el(form,'div',''),rest,index+1,(structure,i,remove)=>{if(structure){if(remove)route.splice(i+1,1);else route.push({})}})
 }
 const msg=el(form,'p','');msg.className='wait'
 const bar=el(form,'div','');bar.className='line'
 el(bar,'button','取消',()=>$('editor').close()).type='button'
 el(bar,'button','保存修改').className='go'
 form.onsubmit=e=>{
 e.preventDefault()
 const data=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]))
 if(!data.who||!data.action||!data.intent){msg.textContent='请填写客户、意向和跟进安排';return}
 const patch={overview:data.overview||'',who:data.who,intent:data.intent,issue:data.issue,action:data.action,money:data.money,todos:partsOf(data.todo).map(title=>({title,checked:!!x.todos?.find(t=>t.title===title)?.checked}))}
 const issues=auditCard([x.quote,...(x.spokenCents||[]).map(n=>(n/100)+'元')].join('；'),{...data,tasks:data.todo,branches:x.branches})
 if(['money','todo','intent','issue','action','overview'].some(k=>data[k]!== (k==='todo'?(x.todos||[]).map(t=>t.title).join('\n'):x[k]||''))){
   if(issues.length&&!confirm('请对照历史卡原话核对以下疑点。\n'+issues.map(v=>v.message).join('\n')+'\n确认保存修改吗？'))return
   patch.auditNotes=issues.map(v=>v.message)
 }
 if(!x.done){
 const times=[data.t0,...rest]
 const err=scheduleError(times,x.quote,data.day,x.reviewed)
 if(err){msg.textContent=err;return}
 const changes=reminderChanges(route,times,data.day)
 if(changes.length&&!confirm(noteChanges(changes)+'\n确认保存这次改动吗？'))return
 Object.assign(patch,{route:times.map((at,i)=>({...route[i],at})),base:data.day,when:data.t0,backup:'',future:times.slice(1)})
 }
 if(update(patch))$('editor').close()
 }
 $('editor').showModal()
}
function render(){
 const q=$('queue');q.replaceChildren();last=items.filter(due).length
 $('status').textContent=last+' 项到期 · '+items.filter(x=>!x.done).length+' 项待办'
 sidebar();refreshWorkspace();if(!['pending','archive'].includes(active))return
 renderFilters()
 const filtered=items.filter(x=>(!urgency||urgency==='late'&&due(x)||urgency==='day'&&x.when.startsWith(today())||urgency==='next'&&x.when.slice(0,10)>today())&&(!recordId||recordId===x.id)&&(recordFilter==='全部'||cardState(x)===recordFilter)&&!!x.done===(active==='archive')&&[x.who,x.company,x.intent,x.action].join(' ').includes($('search').value.trim()))
 if(active==='archive')$('status').textContent=filtered.length+' 条记录'
 if(!filtered.length)el(q,'small',$('search').value?'没有符合条件的回访卡。':active==='archive'?'暂无归档记录。':'暂无待跟进的回访卡。')

 for(const x of [...filtered].sort((a,b)=>Number(a.done)-Number(b.done)||a.when.localeCompare(b.when))){
 const update=patch=>save(items.map(y=>y===x?{...x,...patch}:y))
 const future=upcoming(x),stage=x.stage||(x.waiting?2:1)
 const a=el(q,'article','');el(a,'b',x.who+(x.company?' · '+x.company:'')+' · '+x.intent)
 const changes=reminderChanges(x.route||[],(x.route||[]).map(s=>s.at),x.base)
 if(changes.length)el(a,'p',noteChanges(changes)).className='wait'
 el(a,'p',x.done?(x.superseded?'已由新回访接续':cardState(x)):(due(x)?'已到期 · ':'')+('第'+stage+'次提醒 · ')+x.when.replace('T',' ')).className=due(x)?'due':''
 if(!x.done&&future.length){
 const coming=el(a,'details','');el(coming,'summary','后续 '+future.length+' 次提醒')
 for(const t of future)el(coming,'p',t.replace('T',' ')+'  '+(x.route?.find(s=>s.at===t)?.label||'核对回复状态'))
 }
 if(!x.done){const warn=conflict(x.when,x.quote||'',x.base||'',x.reviewed);if(warn)el(a,'p',warn+'，请编辑改期。').className='wait'}
 if(x.waiting&&!x.done)el(a,'p','请先查看客户消息，确认未回复后再按约定跟进。').className='wait'
 amounts(a,x.money)
 if(x.auditNotes?.length)el(a,'p','保存时人工确认过的疑点 · '+x.auditNotes.join(' ')).className='wait'
 showHistory(a,x.who,x)
 const actions=partsOf(x.action.split('；禁止事项')[0])
 const key=actions.filter(t=>/未回复|没(?:有)?回复|回电|联系|电话|点|:\d\d/.test(t))
 const step=x.route?.find(t=>t.at===x.when)?.label
 if(!x.done&&step)el(a,'p',step).className='current'
 else if(!x.done)el(a,'p',(key.length?key:[actions[0]]).join('。'))
 if((x.todos?.length||x.branches?.length)&&!x.done){
 const tasks=el(a,'details','');tasks.className='taskList';tasks.open=!!x.tasksOpen
 el(tasks,'summary','准备事项 · '+progress(x.todos||[],x.branches||[]))
 decisions(tasks,x.branches||[],(i,b)=>{const scroll=window.scrollY;update({branches:x.branches.map((old,n)=>n===i?b:old),tasksOpen:true});window.scrollTo(0,scroll)})

 checklist(tasks,x.todos||[],(i,b)=>{const scroll=window.scrollY;if(!update({tasksOpen:true,todos:x.todos.map((t,j)=>i===j?{...t,checked:b}:t)}))render();window.scrollTo(0,scroll)})
 }
 const d=el(a,'details','');el(d,'summary',x.source==='本人复述'?'回访详情与口述笔记':'回访详情与客户原话')
 if(x.overview)el(d,'p',x.overview)
 if(x.route?.length)el(d,'p','保存时的回访计划\n'+x.route.map(t=>t.at.replace('T',' ')+'  '+t.label).join('\n'))
 el(d,'p',(x.source||'历史记录')+' · '+x.issue.split('；').join('\n'))
 el(d,'p',x.action.split('；').join('\n'))
 if(x.done&&x.branches?.length)for(const b of x.branches)el(d,'p',b.question+' · '+(b.choice?(b.choice==='yes'?'是':'否')+' → '+b[b.choice]:'尚未确认'))
 if(x.done&&x.todos?.length)el(d,'p',x.todos.map(t=>(t.checked?'已完成 · ':'未完成 · ')+t.title).join('\n'))
 if(x.evidence)el(d,'blockquote',x.evidence)
 el(d,'blockquote',x.quote)
 const bar=el(a,'div','');bar.className='line'
 if(!x.done){
 if(future.length)el(bar,'button','已联系，启用第'+(stage+1)+'次提醒',()=>update({waiting:true,stage:stage+1,first:x.first||x.when,when:future[0],future:future.slice(1),backup:''})).className='go'
 if(future.length||x.waiting)el(bar,'button','已回复，取消后续提醒',()=>update({done:true,replied:true,future:[],backup:''}))
 el(bar,'button',future.length?'结束跟进':'完成回访',()=>update({done:true}))
 }
 el(bar,'button','查看档案',()=>openClient(x.clientId))
 if(!x.done)el(bar,'button','暂停联系',()=>{if(confirm('暂停主动联系并取消这张卡的后续提醒？'))update({paused:true,done:true,future:[],backup:''})})
 if(x.quote)el(d,'button','移除原话',()=>{if(confirm('永久移除该卡的客户原话与引文？摘要和其他已整理内容仍保留，已有备份不会更改。'))update({quote:'',evidence:'',quoteRemoved:true})})
 el(bar,'button','编辑回访卡',()=>editCard(x,update))
 el(bar,'button','删除',()=>{if(confirm('删除这张卡及原话？'))save(items.filter(y=>y!==x))}).className='delete'
 }
}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>nav(b.dataset.view)
$('menu').onclick=()=>{if(window.matchMedia('(max-width:820px)').matches){document.body.classList.add('drawer');$('shade').hidden=false}else document.body.classList.toggle('closed')}
$('shade').onclick=hideNav
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideNav()})
$('storage').onclick=()=>nav('tools')
$('guide').onclick=$('helpBtn').onclick=()=>{hideNav();$('info').showModal()}
$('search').oninput=()=>{recordId='';render()}
$('paste').onclick=async()=>{
 try{
 const text=await navigator.clipboard.readText()
 if(!text||text.length>30000)throw Error()
 if($('raw').value&&!confirm('替换现有通话文本？'))return
 $('raw').value=text;roles();autoRun()
 }catch{$('msg').textContent='请在文本框内手动粘贴，最多 30,000 字。';$('raw').focus()}
}
$('factory').onclick=()=>{
 if($('raw').value.trim()&&!confirm('使用示例替换当前输入和回访卡？'))return
 $('raw').value='销售：那明年项目还能继续吗？\n客户：采购流程暂停，但可以继续进行三条线的试点测试。第一，试点实施方案。第二，硬件兼容性检查清单。第三，数据安全方案。\n客户：今年预算上限是22万元，明年8万还没批。先确认兼容性，再申请28.8万元的全包价。\n客户：改成1月5号下午两点吧。先发企业微信。\n客户：如果我没回复，等到1月7号上午十点以后再发一次企业微信。\n客户：如果到1月7号下午四点还没有回复，1月8号上午十一点到十一点半之间可以打一次电话。\n客户：如果没接，可以在1月11号下午三点发最后一条企业微信。\n销售：如果仍然没有回复呢？\n客户：那就暂停后续跟进。只要我回复了，后面的提醒全部取消。\n客户：周末不要联系我。刚才说的1月5号下午两点，改成下午两点半，其他安排不变。'
 roles();autoRun()
}




// History stays in this browser. A shared alias never changes the current call.
function showHistory(root,alias,current){
 if(!current)root.replaceChildren()
 const id=current?.clientId||$('account').value
 const previous=orderedCards(items.filter(x=>x!==current&&x.clientId===id))
 if(!id||!previous.length)return
 const box=el(root,'details','');box.className='prior'
 el(box,'summary','同一客户的其他回访 · '+previous.length+' 条')
 for(const item of previous){
  el(box,'b',(item.base||'日期未知')+' · '+cardState(item))
  el(box,'p',item.overview||item.intent)
  if(item.money)el(box,'p',item.money)
 }
}
function reviewFacts(){
 const box=$('audit')
 box.replaceChildren()
 if(!model){box.hidden=true;return []}
 const card=Object.fromEntries(['overview','money','intent','issue','action'].map(k=>[k,$(k).value]))
 Object.assign(card,{calculations:model.calculations,tasks:$('todo').value,branches,plan:$('paused').checked?[]:stages})
 const text=$('raw').value
 const issues=auditCard(text,card)
 const evidence=text.split(/\n/).filter(t=>yuanValues(t,true).size)
 box.hidden=!issues.length&&!card.money.trim()
 if(box.hidden)return issues
 box.className=issues.length?'attention':'checked'
 el(box,'b',issues.length?'有 '+issues.length+' 项金额需要核对':'金额核对 · 未发现数字冲突')
 el(box,'small','仅比对数字和部分预算标签，仍需确认归属、单位和审批状态。')
 const targets={tasks:'todo',branches:'branchEditor',plan:'action'}
 for(const issue of issues){
  const row=el(box,'div','')
  el(row,'span',issue.message)
  el(row,'button',issue.key==='plan'?'编辑计划文字':'定位并修改',()=>{
   if(issue.key==='plan'){
    const plan=$('planWords')
    plan.replaceChildren()
    stages.forEach((stage,i)=>{
     for(const [k,label] of [['action','动作'],['trigger','触发条件'],['channel','渠道']]){
      const input=el(el(plan,'label','第'+(i+1)+'次提醒 · '+label),'input','')
      input.value=stage[k]||''
      input.oninput=()=>{stage[k]=input.value;paintTimes()}
     }
    })
    $('adjust').open=true
    plan.querySelector('input')?.focus()
    return
   }
   $('adjust').open=true
   const field=$(targets[issue.key]||issue.key)
   field.scrollIntoView({block:'center'})
   if(issue.key==='branches')field.querySelector('input,textarea')?.focus()
   else field.focus()
   const value=field.value||''
   if(issue.amount&&field.setSelectionRange){
    const digits=issue.amount.replace(/,| 元/g,'')
    const start=value.indexOf(digits)
    if(start>=0)field.setSelectionRange(start,start+digits.length)
   }
  }).type='button'
 }
 if(evidence.length){
  const detail=el(box,'details','');detail.open=issues.length>0
  el(detail,'summary','核对通话原文 · '+evidence.length+' 段')
  for(const line of evidence)el(detail,'blockquote',line)
 }
 return issues
}
