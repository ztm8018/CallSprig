// V3.1 workspace. Preview data lives in this tab only.
const icons={
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 users:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4a4 4 0 0 1 0 7 M17 14a5 5 0 0 1 5 5v2',
 box:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0 M4 6v12a8 3 0 0 0 16 0V6 M4 12a8 3 0 0 0 16 0',
 plus:'M12 5v14M5 12h14',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',
 date:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 chat:'M21 11a9 8 0 0 1-9 8 12 12 0 0 1-4-.7L3 20l1.4-4.4A8 8 0 0 1 3 11a9 8 0 0 1 18 0M8 11h.1m3.9 0h.1m3.9 0h.1',
 tick:'M21 11v1a9 9 0 1 1-5-8M8 11l4 4 9-10',
 phone:'M6 3H3c-1 10 8 19 18 18v-5l-5-2-2 2a17 17 0 0 1-6-6l2-2-2-5z',
 mail:'M3 5h18v14H3z M3 6l9 7 9-7',arrow:'M5 12h14m-6-6 6 6-6 6',
 file:'M5 3h10l4 4v14H5zM9 11h6M9 15h4M14 3v5h5'
}
function icon(node,name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
 const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',icons[name]);svg.append(p);node.append(svg)
}
for(const i of document.querySelectorAll('[data-icon]'))icon(i,i.dataset.icon)
function make(root,tag,cl,text='',fn){const n=el(root,tag,text,fn);n.className=cl;if(tag==='button')n.type='button';return n}
const today=()=>localISO(new Date()).slice(0,10)
function shift(n){const d=new Date();d.setDate(d.getDate()+n);return localISO(d).slice(0,10)}
function sampleCards(){
 const rows=[
 ['陈晓','拾光设计','核实年度服务报价','企业微信',0,'09:30','待确认预算','发送新版报价单'],
 ['林悦','青禾咖啡','确认三家门店试点范围','电话',0,'11:00','愿意试点','准备试点流程图'],
 ['周航','远山科技','确认设备清单和交付日期','邮件',0,'14:30','有意采购','整理设备清单'],
 ['许晴','木棉花艺','核对续费方案','微信',0,'18:30','等待答复',''],
 ['顾明','知行教育','沟通培训排期','电话',0,'19:10','评估中',''],
 ['江澄','浮光影像','跟进样片反馈','微信',-1,'15:00','待反馈',''],
 ['叶宁','蓝岸酒店','确认门店数量','企业微信',1,'10:15','等待答复',''],
 ['唐佳','山屿文创','发送打样确认单','邮件',3,'11:30','准备下单',''],
 ['吴迪','星河工作室','核对开票内容','电话',5,'13:00','已回复',''],
 ['苏禾','晴川书店','暂停主动联系','微信',6,'15:00','已暂停',''],
 ['高杰','麦田工坊','确认订单','电话',-2,'10:00','已完成',''],
 ['林悦','青禾咖啡','了解门店需求','电话',-4,'10:00','初步了解','']
 ]
 return rows.map(([who,company,action,channel,n,t,intent,task],i)=>{
  const paused=intent==='已暂停',done=i>=8,when=shift(n)+'T'+t
  return {id:uniqueId(),clientId:'preview-'+(i===11?1:i).toString().padStart(5,'0'),company,who,action,intent,paused,done,created:Date.now()-i*1000,base:shift(i===11?-6:Math.min(-1,n-1)),
   replied:i===8,waiting:intent==='等待答复',when:paused?'':when,quote:paused?'先不用联系了。':'请通过'+channel+'沟通，'+action+'。',overview:company+' · '+action+'。',issue:'确认范围后再决定下一步。',source:'模拟记录',
   money:i===1?'试点预算上限|42000元|含三家店':i===11?'预留金额|50000元|待核实':'',route:paused?[]:[{at:when,channel,action,label:channel+' · '+action}],todos:task?[{title:task,checked:false}]:[],branches:[]}
 })
}
let urgency='',scope='day',focusDay=today(),month=focusDay.slice(0,7),clientFocus='',restoring=false
const dayName=d=>new Date(d+'T12:00:00').toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'})
function colorIndex(name){return [...name].reduce((n,c)=>n+c.charCodeAt(0),0)%5}
function avatar(root,x){return make(root,'span','avatar a'+colorIndex(x.who),x.who.slice(0,1))}
function openRecord(x){nav(x.done?'archive':'pending');recordId=x.id;render()}
function openClient(id){clientFocus=id;$('clientQuery').value='';nav('clients')}
function renderFilters(){
 const root=$('recordFilters');root.replaceChildren()
 if(active==='pending'&&!recordId){
  const f=make(root,'select','');f.setAttribute('aria-label','提醒时间筛选')
  for(const [k,v] of [['','全部时间'],['late','已到期'],['day','今天'],['next','今天以后']])f.add(new Option(v,k))
  f.value=urgency;f.onchange=()=>{urgency=f.value;render()}
 }
 if(recordId){make(root,'button','chip','← 显示全部记录',()=>{recordId='';render()});return}
 for(const f of active==='pending'?['全部','待跟进','等待回复']:['全部','已完成','已暂停','已回复']){
  make(root,'button','chip'+(recordFilter===f?' selected':''),f,()=>{recordFilter=f;render()})
 }
}
function chooseScope(id){scope=id;focusDay=today();month=focusDay.slice(0,7);dashboard()}
function dashboard(){
 const day=today(),live=items.filter(x=>!x.done).sort((a,b)=>a.when.localeCompare(b.when))
 const sets={day:live.filter(x=>x.when.startsWith(day)),late:live.filter(due),waiting:live.filter(x=>x.waiting),done:items.filter(x=>x.done&&!x.paused),next:live.filter(x=>x.when.slice(0,10)>day),pick:live.filter(x=>x.when.startsWith(focusDay))}
 $('dayInfo').textContent=day.slice(0,4)+'年'+dayName(day)+'  ·  '+(sets.day.length?'今天有 '+sets.day.length+' 项回访安排':'今天暂无回访安排')
 const root=$('metrics');root.replaceChildren()
 for(const [id,label,glyph] of [['day','今日回访','date'],['late','已到期','clock'],['waiting','等待回复','chat'],['done','累计完成','tick']]){
  const b=make(root,'button','metric '+id+(scope===id?' sel':''),'',()=>chooseScope(id))
  icon(make(b,'i','metricIcon'),glyph)
  const v=make(b,'span','');make(v,'small','',label);make(v,'strong','',sets[id].length.toString())
 }
 const tabs=$('scope');tabs.replaceChildren()
 for(const [id,name] of [['day','今天'],['late','已到期'],['next','之后']])make(tabs,'button','chip'+(scope===id?' selected':''),name,()=>chooseScope(id))
 $('agendaTitle').textContent=({pick:dayName(focusDay),waiting:'等待回复',done:'已完成回访',next:'后续回访'})[scope]||'回访日程'
 const queue=$('agenda');queue.replaceChildren()
 if(!sets[scope].length){
  const e=make(queue,'div','emptyPane')
  icon(make(e,'i',''),'date');make(e,'b','',items.length?'这里暂时没有安排':'从第一通电话开始')
  make(e,'p','',items.length?'切换日期或查看全部待跟进。':'粘贴通话，核对报价和时间，保存后在这里跟进。')
  if(!items.length&&!preview)make(e,'button','soft','体验模拟工作台',()=>{location.hash='preview';location.reload()})
  else make(e,'button','soft','新建回访',()=>nav('work'))
 }
 for(const x of sets[scope]){
  const row=make(queue,'button','agendaRow','',()=>openRecord(x))
  const tm=make(row,'span','tm',x.when.slice(11,16)||'—')
  if(!x.when.startsWith(day))make(tm,'small','',x.when.slice(5,10)||x.base?.slice(5))
  avatar(row,x)
  const body=make(row,'span','whoLine')
  const line=make(body,'span','');make(line,'b','',x.who);make(line,'small','',x.company)
  const step=x.route?.find(v=>v.at===x.when)
  const sub=make(body,'span','subline')
  const channel=step?.channel||''
  if(channel)icon(make(sub,'i',''),/电话/.test(channel)?'phone':/邮/.test(channel)?'mail':'chat')
  make(sub,'span','',(channel?channel+' · ':'')+(step?.action||x.action))
  make(row,'span','pill '+(x.done?'green':due(x)?'red':x.waiting?'gold':'blue'),x.done?cardState(x):due(x)?'已到期':cardState(x))
  icon(make(row,'i','chevron'),'right')
 }
 const cal=$('calendar');cal.replaceChildren()
 const [year,m]=month.split('-').map(Number)
 $('monthLabel').textContent=year+' 年 '+m+' 月'
 for(const d of '一二三四五六日')make(cal,'small','',d)
 const offset=(new Date(year,m-1,1).getDay()+6)%7
 const length=Math.ceil((offset+new Date(year,m,0).getDate())/7)*7
 for(let i=0;i<length;i++){
  const date=new Date(year,m-1,i+1-offset,12),key=localISO(date).slice(0,10)
  const n=live.filter(c=>c.when.startsWith(key)).length
  const b=make(cal,'button',[key===focusDay?'picked':'',key===day?'now':'',n?'dot':'',date.getMonth()!==m-1?'other':''].join(' '),String(date.getDate()),()=>{focusDay=key;month=key.slice(0,7);scope='pick';dashboard()})
  b.setAttribute('aria-label',key+'，'+n+' 项回访')
 }
 $('calHint').textContent='有回访安排'
 const prep=$('prepList');prep.replaceChildren()
 const todo=live.flatMap(x=>(x.todos||[]).map((t,i)=>({t,i,x}))).filter(r=>!r.t.checked)
 $('prepCount').textContent=todo.length+' 项'
 if(!todo.length)make(prep,'p','quiet','暂无待准备事项')
 for(const {t,i,x} of todo){
  const label=make(prep,'label','prep')
  const check=make(label,'input','');check.type='checkbox';check.onchange=()=>{if(!save(items.map(y=>x===y?{...y,todos:y.todos.map((v,j)=>i===j?{...v,checked:true}:v)}:y)))check.checked=false}
  make(label,'span','',t.title);make(label,'small','',x.who)
 }
}
$('monthNow').onclick=()=>chooseScope('day')
for(const [id,n] of [['prevMonth',-1],['nextMonth',1]])$(id).onclick=()=>{const d=new Date(month+'-01T12:00:00');d.setMonth(d.getMonth()+n);month=localISO(d).slice(0,7);dashboard()}
function accounts(){
 const map=new Map()
 for(const c of orderedCards(items))if(!map.has(c.clientId))map.set(c.clientId,c)
 return [...map.values()]
}
function labelFor(c){return [c.who,c.company,c.base,'#'+c.clientId.slice(-5)].filter(Boolean).join(' · ')}
function selectedClient(){return accounts().find(c=>c.clientId===$('account').value)}
function linkOptions(){
 const id=$('account').value
 $('account').replaceChildren(new Option('新建独立档案',''))
 for(const x of accounts())$('account').add(new Option(labelFor(x),x.clientId))
 $('account').value=accounts().some(c=>c.clientId===id)?id:''
}
$('account').onchange=()=>{
 const x=selectedClient();$('company').value=x?.company||''
 if(model){$('who').value=x?.who||txt(model.alias)||'客户 '+(items.length+1);renderCard()}
 writeDraft()
}
function humanize(value){return String(value).replaceAll('|',' · ').replace(/(\d{4,})(?=元)/g,v=>Number(v).toLocaleString('zh-CN'))}
function compareInto(root,a,b){
 root.replaceChildren()
 const changes=changedFacts(a,b)
 const panel=make(root,'details','diff');panel.open=true
 make(panel,'summary','',changes.length?'与上次相比 · '+changes.length+' 项内容有变化':'与上次记录一致')
 if(!changes.length)return
 make(panel,'small','','对照两次记录的文字，措辞变化也会显示，请核对原话。')
 for(const [label,old,value] of changes){
  const r=make(panel,'div','diffRow')
  make(r,'b','',label)
  make(r,'div','','上次　'+humanize(old));make(r,'div','','本次　'+humanize(value))
 }
}
function showChanges(){
 const x=selectedClient();$('compare').replaceChildren()
 if(x)compareInto($('compare'),x,Object.fromEntries(['money','action','intent','issue'].map(k=>[k,$(k).value])))
}
function clientView(){
 const root=$('clientList');root.replaceChildren()
 const matches=accounts().filter(x=>(labelFor(x)).toLowerCase().includes($('clientQuery').value.trim().toLowerCase()))
 const x=matches.find(c=>c.clientId===clientFocus)
 if(!x){
  if(!matches.length)make(root,'p','sheet','没有匹配的档案。保存第一张回访卡后会在这里建档。')
  for(const c of matches){
   const row=make(root,'button','clientRow','',()=>openClient(c.clientId));avatar(row,c)
   const body=make(row,'span','whoLine');make(body,'b','',c.who+(c.company?' · '+c.company:''));make(body,'span','subline',c.intent)
   make(row,'small','',(c.base||'')+' · '+items.filter(q=>q.clientId===c.clientId).length+' 次记录')
   icon(make(row,'i','chevron'),'right')
  }
  return
 }
 make(root,'button','soft','← 全部客户',()=>{clientFocus='';clientView()})
 const box=make(root,'section','sheet profile'),head=make(box,'div','runBar')
 avatar(head,x);make(head,'h2','',labelFor(x))
 make(head,'button','go','记录新通话',()=>{
  if($('raw').value.trim()&&!confirm('开始新通话将清空尚未保存的草稿，是否继续？'))return
  clearInput();nav('work');$('account').value=x.clientId;$('account').onchange();$('raw').focus()
 })
 const cards=orderedCards(items.filter(c=>c.clientId===clientFocus))
 if(cards.length>1)compareInto(make(box,'div',''),cards[1],cards[0])
 make(box,'h3','','沟通时间线')
 for(const c of cards){
  const r=make(box,'div','event')
  make(r,'small','',(c.base||'日期未知')+'　·　'+cardState(c))
  make(r,'p','',c.overview||c.intent)
  if(c.money)make(r,'p','moneyText',humanize(c.money))
  make(r,'button','soft','查看回访卡',()=>openRecord(c))
 }
 if(accounts().length>1){
  const link=make(box,'details','relink');make(link,'summary','','关联已有记录')
  const sel=make(link,'select','');sel.setAttribute('aria-label','选择待关联记录')
  for(const c of orderedCards(items.filter(c=>c.clientId!==clientFocus)))sel.add(new Option(labelFor(c)+' · '+c.intent.slice(0,20),c.id))
  make(link,'button','','将所选记录移至此档案',()=>{
   const c=items.find(t=>t.id===sel.value)
   if(!c||!confirm('确认是同一位客户？仅移动该条回访记录，保留原代称与提醒。'))return
   if(!c.done&&cards.some(z=>!z.done||z.paused)){alert('此档案有活动提醒或暂停记录，请先核对联系权限并结束重复提醒。');return}
   save(items.map(t=>t===c?{...t,clientId:x.clientId}:t))
  })
 }
}
$('clientQuery').oninput=()=>{clientFocus='';clientView()}
document.querySelector('aside [data-view=clients]').onclick=()=>{clientFocus='';$('clientQuery').value='';nav('clients')}
const draftKey=db+'.draft31',optKey=db+'.autosave'
let draftString=null,draftConflict=false
const fields31=['who','intent','issue','action','overview','money','todo','callDay','when']
function writeDraft(){
 if(preview||restoring||!$('autoDraft').checked||draftConflict)return
 try{
  if(localStorage.getItem(draftKey)!==draftString){draftConflict=true;$('draftState').textContent='其他标签页已修改草稿，已暂停自动保存';return}
  const raw=$('raw').value
  if(!raw.trim()){
   localStorage.removeItem(draftKey);draftString=null;$('draftState').textContent='';return
  }
  const current={raw,role:$('role').value,account:$('account').value,company:$('company').value}
  if(model)Object.assign(current,{model,origin,fields:Object.fromEntries(fields31.map(k=>[k,$(k).value])),paused:$('paused').checked,rowsTime,stages,draft,branches})
  const next=JSON.stringify(current)
  if(next!==draftString){localStorage.setItem(draftKey,next);draftString=next}
  $('draftState').textContent='草稿已保存在本机'
 }catch{$('draftState').textContent='无法保存草稿，请先复制通话'}
}
function restoreDraft(){
 if(preview)return
 restoring=true
 try{
  $('autoDraft').checked=localStorage.getItem(optKey)!=='off'
  draftString=localStorage.getItem(draftKey)
  if(!draftString||!$('autoDraft').checked)return
  const d=JSON.parse(draftString)
  $('raw').value=d.raw;roles();$('role').value=d.role;$('company').value=d.company||''
  if(accounts().some(x=>x.clientId===d.account))$('account').value=d.account
  autoRun()
  if(d.model&&prepare()){
   displayModel(d.model,d.origin)
   for(const k of fields31)$(k).value=d.fields[k]||''
   $('paused').checked=d.paused;stages=d.stages;rowsTime=d.rowsTime;draft=d.draft;branches=d.branches
   suggestion=stages.map(s=>s.time||'未知').join('；')
   draftBranches();refreshTasks();drawExtras();pauseChange();renderCard()
  }
  $('draftState').textContent='已恢复本机草稿'
 }catch{$('draftState').textContent='草稿读取失败，请核对本机存储';draftConflict=true}
 finally{restoring=false}
}
$('work').addEventListener('input',writeDraft)
$('work').addEventListener('change',writeDraft)
$('work').addEventListener('click',()=>queueMicrotask(writeDraft))
window.addEventListener('pagehide',writeDraft)
$('autoDraft').onchange=()=>{
 const enabled=$('autoDraft').checked
 try{localStorage.setItem(optKey,enabled?'on':'off');if(!enabled){localStorage.removeItem(draftKey);draftString=null;$('draftState').textContent='自动保存已关闭'}else writeDraft()}catch{alert('本机存储不可用。')}
}
$('dropDraft').onclick=()=>{
 if(!confirm('删除当前浏览器中尚未保存的通话和编辑内容？'))return
 try{localStorage.removeItem(draftKey);draftString=null;draftConflict=false;clearInput();refreshWorkspace()}catch{alert('无法删除草稿。')}
}
$('mask').onclick=()=>{
 const {result,count}=cleanPII($('raw').value)
 $('maskInfo').textContent='识别到 '+count+' 处疑似手机号、身份证号或邮箱。请自行核对姓名、地址和遗漏项。替换后再发起分析。'
 $('masked').value=result;$('privacyDialog').showModal()
}
$('maskCancel').onclick=()=>$('privacyDialog').close()
$('maskApply').onclick=()=>{
 if(!discardCard())return
 const role=$('role').value
 $('raw').value=$('masked').value;roles();if(role)$('role').value=role;autoRun();writeDraft();$('privacyDialog').close()
}
$('privacyDialog').onclose=()=>{$('masked').value=''}
function downloadFile(name,text,type){
 const a=el(document.body,'a',''),url=URL.createObjectURL(new Blob([text],{type}))
 a.href=url;a.download=name;a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
$('exportCards').onclick=()=>downloadFile('CallSprig-backup-'+today()+'.json',JSON.stringify({format:'huifang.cards.1',at:new Date().toISOString(),cards:items},null,2),'application/json')
$('chooseFile').onclick=()=>$('restoreFile').click()
$('restoreFile').onchange=async()=>{
 const file=$('restoreFile').files[0];if(!file)return
 $('restoreFile').value=''
 try{
  if(file.size>16*1024*1024)throw Error('文件超过 16 MB。')
  const incoming=readBackup(await file.text()),next=mergeBackup(items,incoming)
  const added=next.length-items.length
  if(!added){$('restoreMsg').textContent='没有可新增的记录，相同编号已跳过。';return}
  if(confirm('即将新增 '+added+' 条记录，跳过 '+(incoming.length-added)+' 条同编号记录。保留已有记录，是否继续？')&&save(next))$('restoreMsg').textContent='已恢复 '+added+' 条记录。请复核提醒时间与联系权限。'
 }catch{$('restoreMsg').textContent='无法导入，请选择完整的 CallSprig JSON 备份。现有数据未变。'}
}
$('ical').onclick=()=>{
 const data=calendarData(items,Date.now())
 if(!data){$('notifyState').textContent='暂无可导出的未来提醒。';return}
 downloadFile('回访提醒-'+today()+'.ics',data,'text/calendar;charset=utf-8')
 $('notifyState').textContent='请将下载的 .ics 文件导入系统日历，并核对通知设置。'
}
let notifyOn=false,announced=new Set()
try{notifyOn=!preview&&localStorage.getItem(db+'.notify')==='on'&&window.Notification?.permission==='granted'}catch{}
function notificationLabel(){$('notify').textContent=notifyOn?'关闭桌面通知':'开启桌面通知'}
$('notify').onclick=async()=>{
 try{
  if(notifyOn)notifyOn=false
  else if(window.Notification&&await Notification.requestPermission()==='granted')notifyOn=true
  else throw Error()
  localStorage.setItem(db+'.notify',notifyOn?'on':'off');notificationLabel();$('notifyState').textContent=notifyOn?'已开启页面运行时的通知。':'已关闭。'
 }catch{$('notifyState').textContent='浏览器未授权或不支持桌面通知，可使用日历提醒。'}
}
function refreshWorkspace(){
 linkOptions()
 if(active==='home'){
  const link=$('draftLink');link.replaceChildren();link.hidden=!$('raw').value.trim()
  if(!link.hidden)make(link,'button','soft','继续上次未完成的回访 →',()=>nav('work'))
  dashboard()
 }
 if(active==='clients')clientView()
 if(active==='tools'){
  $('backupCount').textContent=items.length+' 张回访卡 · '+accounts().length+' 份客户档案'
  $('exportCards').disabled=!items.length
  $('dropDraft').disabled=preview||!$('raw').value.trim()
  notificationLabel()
 }
}
initializeRecords()
$('previewBar').hidden=$('previewBadge').hidden=!preview
$('exitPreview').onclick=()=>{location.hash='';location.reload()}
if(preview){
 $('localDraft').hidden=true; $('manual').hidden=true; $('keyState').textContent='演示模式不调用模型。'
 for(const k of ['chooseFile','notify','autoDraft','ical','exportCards','remember','keepKey','removeKey','secret'])$(k).disabled=true
 $('draftState').textContent='演示模式 · 仅本页有效'
}
linkOptions();restoreDraft()
window.addEventListener('hashchange',()=>{if((location.hash==='#preview')!==preview)location.reload()})
const dictationEntry=location.protocol==='http:'&&location.hash==='#dictation'
const entryView=dictationEntry?'voice':location.hash.slice(1)
nav(['home','clients','tools','pending','archive','work',...(location.protocol==='http:'?['settings','voice']:[])].includes(entryView)?entryView:'compose')
let dayStamp=today()
setInterval(()=>{
 const expired=items.filter(due)
 if(expired.length!==last||today()!==dayStamp){dayStamp=today();render()}
 if(notifyOn)for(const x of expired){
  const key=x.id+x.when
  if(announced.has(key))continue
  announced.add(key)
  try{new Notification('CallSprig · 有回访已到期',{body:'请核对客户回复和联系权限。',tag:'huifang-due'})}catch{$('notifyState').textContent='当前环境不支持通知，请导出日历。';notifyOn=false;notificationLabel()}
 }
},5000)
