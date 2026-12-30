// Streaming text transport. The browser never receives raw call audio.
;(()=>{
 const homeButton=$('home').querySelector('.dashTop .go')
 const group=document.createElement('div');group.className='vHome';homeButton.before(group)
 const go=make(group,'button','','实时通话',()=>nav('voice'));go.id='vGo';group.append(homeButton)
 let mode=dictationEntry?'mic':'wechat',current=null,ready=false,processing=false,loadingInputs=false
 const pick=$('micPick')
 const micKey='huifang.mic.selected'
 async function inputs(){
  if(loadingInputs||current||!ready||preview)return
  loadingInputs=true;buttons()
  let saved=pick.value
  try{saved=saved||localStorage.getItem(micKey)}catch{}
  try{
   const res=await post('devices',{},AbortSignal.timeout(8000))
   if(!res.ok)throw Error()
   const {devices}=await res.json()
   pick.replaceChildren()
   for(const dev of devices)pick.add(new Option(dev.name+(dev.default?' · 系统默认':''),dev.key))
   if(devices.length){
    pick.value=(devices.find(x=>x.key===saved)||devices.find(x=>x.default)||devices[0]).key
    if(mode==='mic')hint('开始口述后请说「客户预算五万元」。若音量条不动，请结束后换一个麦克风。')
   }else if(mode==='mic')hint('没有检测到麦克风，请接好设备后点「刷新设备」。',true)
  }catch{pick.replaceChildren();if(mode==='mic')hint('读取麦克风失败，请检查 Windows 声音输入设置，再刷新设备。',true)}
  finally{loadingInputs=false;buttons()}
 }
 $('micReload').onclick=inputs
 pick.onchange=()=>{try{localStorage.setItem(micKey,pick.value)}catch{};hint('已切换麦克风，开始口述后请观察音量条。')}
 function inputHint(s){
  if(s.peak<0.001)return '麦克风几乎没有声音。请检查耳机静音开关，或换一个麦克风。'
  if(s.peak<0.02)return '麦克风音量偏低，已自动放大。请靠近麦克风，连续说一句完整的话。'
  return '已收到声音，暂未识别出文字。请用普通话连续说一句，例如「客户预算五万元」。'
 }
 const meters={self:$('meterSelf'),customer:$('meterCustomer')}
 for(const box of Object.values(meters))for(let i=0;i<42;i++)make(box,'i','')
 function level(values){
  for(const [side,box] of Object.entries(meters)){
   const v=Math.min(1,Math.sqrt(values[side]||0)*1.9)
   ;[...box.children].forEach((bar,i)=>{
    bar.style.height=(4+v*30*(.32+.68*Math.abs(Math.sin(i*.83+Date.now()/330))))+'px'
    bar.style.opacity=.32+v*.68
   })
  }
 }
 const clock=ms=>[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':')
 function hint(message,warn=false){$('vNotice').className=warn?'warn':'';$('vNotice').textContent=message}
 function buttons(){
  const busy=!!current||processing
  for(const b of $('vTabs').children){b.disabled=busy;b.setAttribute('aria-pressed',b.dataset.input===mode?'true':'false')}
  $('vAllowed').disabled=$('vCloud').disabled=busy
  $('vStart').hidden=$('vDemo').hidden=busy
  $('micRow').hidden=mode!=='mic'||busy||preview
  pick.disabled=$('micReload').disabled=busy||loadingInputs||!ready
  $('vStart').disabled=!ready||preview||!$('vAllowed').checked||mode==='mic'&&(!pick.value||loadingInputs)
  $('vDemo').disabled=!ready
  $('vStop').hidden=!current;$('vStop').disabled=!!current?.stopping
  $('vConsent').hidden=busy||preview
  $('vOnline').hidden=mode==='mic'
 }
 function choose(m){
  mode=m;const mic=m==='mic'
  if(active==='voice'&&!preview)history.replaceState(null,'',mic?'#dictation':'#voice')
  $('vAllowed').checked=$('vCloud').checked=false
  $('vAllowedText').textContent=mic?'我同意使用麦克风记录本次口述':'我已告知对方，并获得本次通话转写授权'
  $('vTitle').textContent=mic?'口述这次沟通的要点':'准备接听微信通话'
  $('vGuide').textContent=mic?'选择正在使用的麦克风，说完点结束，自动生成口述笔记。':'接通后开始。微信释放麦克风约 3 秒后自动结束，也可手动结束。'
  $('selfLabel').textContent=mic?'我的口述':'我方 · 麦克风'
  $('customerTrack').hidden=mic
  $('vStart').textContent=mic?'开始口述':'开始转写'
  $('vEmpty').textContent=mic?'你的口述会实时出现在这里。':'开始后，双方说话的内容会分行显示在这里。'
  buttons()
  if(mic&&ready&&!pick.value&&!processing)inputs()
  if(ready&&!processing)hint('默认在本机识别和整理，不保存音频。文字草稿遵循「数据与提醒」设置。')
 }
 for(const b of $('vTabs').children)b.onclick=()=>choose(b.dataset.input)
 $('vAllowed').onchange=buttons
 choose(mode)
 fetch('/api/speech/status').then(r=>r.json()).then(x=>{
  ready=!!x.installed;$('engineState').textContent=ready?'Qwen3-ASR · 本机复听已就绪':'尚未安装'
  $('engineState').className=ready?'ok':''
  if(!ready)hint('请在 Windows 完整版目录双击 Setup-Speech.cmd，完成后刷新页面。',true)
  else if(preview)hint('演示模式仅支持模拟通话，不会采集麦克风声音。')
  else if(mode==='mic')inputs()
  buttons()
 }).catch(()=>hint('语音服务不可用，请重启本机完整版。',true))
 function transcriptText(s){
  return s.lines.filter(x=>x.final&&x.text).map(x=>(s.mode==='mic'?'口述':x.side==='self'?'销售':'客户')+'：'+x.text).join('\n')
 }
 function applyText(s,text){
  if(!s.first){
   s.first=true
   if(s.mode==='demo'){$('account').value='';$('company').value=''}
  }
  $('raw').value=text;roles()
  $('callDay').value=s.day||today()
  if(s.mode==='mic')$('role').value='s口述'
  writeDraft()
 }
 function renderLine(s,e){
  const key=e.side+'-'+(e.seq||0)
  let line=s.partial[key]
  if(e.final&&!e.text){
   if(line){line.row.remove();s.lines.splice(s.lines.indexOf(line),1);delete s.partial[key]}
   $('vEmpty').hidden=s.lines.length>0
   return
  }
  if(!line){
   line={side:e.side,at:e.at};s.partial[key]=line;s.lines.push(line);s.lines.sort((a,b)=>a.at-b.at)
   const row=make($('vLines'),'div','vTurn')
   const next=s.lines[s.lines.indexOf(line)+1]
   if(next?.row)$('vLines').insertBefore(row,next.row)
   line.row=row
   make(row,'small','',clock(Math.max(0,e.at-s.offset)))
   make(row,'b','',s.mode==='mic'?'口述':e.side==='self'?'我方':'客户')
   line.p=make(row,'p','')
  }
  line.text=e.text;line.final=e.final
  line.row.className='vTurn '+e.side+(e.final?'':' partial')
  line.p.textContent=e.text
  if(e.final&&e.check)make(line.row,'small','vFlag','待核对')
  if(e.final){
   line.check=e.check===true;delete s.partial[key]
   const text=transcriptText(s)
   applyText(s,text)
   if(text.length>29000&&!s.stopping){s.limit=true;window.stopSpeech()}
  }
  $('vEmpty').hidden=true;$('vLines').scrollTop=$('vLines').scrollHeight
  $('vCount').textContent=s.lines.filter(x=>x.final).length+' 段'
 }
 function handle(s,e){
  if(e.event==='waiting'){
   $('vTitle').textContent='等待微信使用麦克风'
   $('vGuide').textContent='只检测微信音频状态，尚未采集声音。90 秒内未检测到将退出。'
   $('vStop').textContent='取消等待'
  }else if(e.event==='retry'){
   hint('当前麦克风没有返回声音，正在用兼容模式重试同一设备。',true)
  }else if(e.event==='ready'){
   if(s.mode==='mic')$('selfLabel').textContent=(pick.selectedOptions[0]?.text||'我的口述')+(e.compatibility?' · 兼容模式':'')
   if(e.compatibility)hint('兼容模式已启动，请再说一次。')
   s.start=Date.now();s.day=today();s.offset=e.at||0
   $('vStop').textContent='结束并生成总结'
   $('vTitle').textContent=s.mode==='demo'?'正在识别模拟语音':s.mode==='mic'?'正在记录口述':'正在转写微信通话'
   $('vGuide').textContent=s.mode==='demo'?'用本机语音样本实时识别，不启用麦克风。':s.mode==='mic'?'现在请说话。说完后点结束，自动整理口述笔记。':'请保持此页面打开。停止后会整理已识别的内容。'
  }else if(e.event==='text')renderLine(s,e)
  else if(e.event==='level'){
   level(e)
   if(s.mode==='mic'){
    s.peak=Math.max(s.peak,e.self||0)
    if(s.lines.length)hint('正在本机识别，音频不会保存。说完后点「结束并生成总结」。')
    else if(Date.now()-s.start>2600)hint(inputHint(s),s.peak<0.02)
   }
  }
  else if(e.event==='end')s.reason=e.reason
  else if(e.event==='error'&&e.code==='missing_input')throw Error('所选麦克风已断开，请刷新设备后重新选择。')
  else if(e.event==='error'&&s.mode==='mic')throw Error('麦克风启动或处理失败，请换一个输入设备并检查 Windows 麦克风权限。错误代码 '+e.code)
  else if(e.event==='error')throw Error('音频设备或本机识别引擎中断，请检查微信通话、设备权限及语音组件。')
 }
 const post=(op,body,signal)=>fetch('/api/speech/'+op,{method:'POST',headers:{'X-Analyze':'1','Content-Type':'application/json'},body:JSON.stringify(body),signal})
 window.stopSpeech=async()=>{
  const s=current
  if(!s||s.stopping)return
  s.stopping=true;buttons();$('vStop').textContent='正在复听最后一句…'
  try{const r=await post('stop',{id:s.id},AbortSignal.timeout(4000));if(!r.ok)s.abort.abort()}catch{s.abort.abort()}
 }
 $('vStop').onclick=window.stopSpeech
 async function summarize(s,error){
  const raw=transcriptText(s)
  if(!raw){
   hint(error|| (s.mode==='mic'?inputHint(s):s.reason==='timeout'?'未检测到微信通话。请接通电脑版微信后再试。':'没有识别到清晰的声音，未生成回访卡。'),true)
   return
  }
  applyText(s,raw)
  const dictation=s.mode==='mic'
  $('role').value=dictation?'s口述':'s客户'
  writeDraft();nav('work')
  if(!prepare()){
   $('note').textContent='只识别到我方声音，无法确认客户意向。请检查微信声音和转写文字。'
   return
  }
  const mine=split(raw)
  const checks=s.lines.filter(x=>x.final&&x.check).map(x=>x.text)
  const draftCard=voiceDraft(mine,$('role').value,$('callDay').value,checks)
  const label=s.mode==='demo'?'模拟语音':dictation?'本人复述':'本机实时转写'
  if(s.mode==='demo')draftCard.alias='模拟客户'
  displayModel(draftCard,label)
  const detail=error|| (s.limit||s.reason==='limit'?'达到单次时长或文字上限，已保留当前内容。':s.reason==='hangup'?'微信已释放麦克风，已自动整理。':'已复听并生成本机草稿。')
  $('note').textContent=detail+' 请核对原话、时间与金额。'
  if(draftCard.voiceChecks.length||!s.cloud||error||s.limit||s.reason==='limit')return
  if(cleanPII(raw).count||/一[三四五六七八九][零〇一二三四五六七八九幺]{9}/.test(raw)){
   $('note').textContent='发现疑似隐私信息，仅生成本机草稿。请脱敏后再分析。';return
  }
  const ticket=cycle
  $('note').textContent='本机草稿已生成，正在用 DeepSeek 总结…'
  try{
   const r=await fetch('/api/analyze',{method:'POST',headers:{'X-Analyze':'1','Content-Type':'application/json'},body:JSON.stringify({...transcript(),provider:'deepseek',...(sessionKey?{apiKey:sessionKey}:{})}),signal:AbortSignal.timeout(55000)})
   const result=await r.json()
   if(ticket!==cycle||changed||active!=='work')return
   if(!r.ok)throw Error()
   displayModel(result,'DeepSeek · 实时通话')
   $('note').textContent='DeepSeek 总结完成，请核对后保存。'
  }catch{if(ticket===cycle)$('note').textContent='DeepSeek 未完成总结，已保留本机草稿。'}
 }
 async function start(kind){
  if(current||processing||!ready||kind!=='demo'&&(preview||!$('vAllowed').checked))return
  const cloud=kind==='wechat'&&$('vCloud').checked
  if(cloud&&!sessionKey&&!savedKey){hint('请先在模型设置中连接 DeepSeek，或取消勾选后使用本机总结。',true);return}
  if($('raw').value.trim()&&!confirm('识别到首句后将替换尚未保存的通话草稿。确定开始吗？'))return
  const s=current={id:crypto.randomUUID(),mode:kind,cloud,peak:0,lines:[],partial:{},abort:new AbortController(),offset:0}
  $('vLines').replaceChildren();$('vCount').textContent='0 段';$('vEmpty').hidden=false
  $('vTimer').textContent='00:00';$('vStop').textContent='取消'
  $('vTitle').textContent='正在启动本机识别…'
  $('vGuide').textContent=kind==='demo'?'模拟语音无需麦克风。':'只处理本次授权的通话。'
  $('customerTrack').hidden=kind==='mic';$('selfLabel').textContent=kind==='mic'?'我的口述':'我方 · 麦克风'
  hint(cloud?'已授权本次结束后发送文字至 DeepSeek。':'音频仅在本机内存处理，结束后不保留录音。')
  buttons();document.body.dataset.listening='yes'
  const timer=setInterval(()=>{if(s.start)$('vTimer').textContent=clock(Date.now()-s.start)},250)
  let failure=''
  try{
   const res=await post('start',{mode:kind,id:s.id,consent:kind!=='demo',...(kind==='mic'?{device:pick.value}:{})},s.abort.signal)
   if(!res.ok)throw Error((await res.json()).error)
   const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
   let buf=''
   for(;;){
    const {value,done}=await reader.read()
    if(done)break
    buf+=value
    const lines=buf.split('\n');buf=lines.pop()
    for(const line of lines)if(line)handle(s,JSON.parse(line))
   }
   if(!s.reason)failure='转写连接中断。'
  }catch(e){failure=e.name==='AbortError'?'已停止转写。':e.message;s.abort.abort()}
  finally{
   clearInterval(timer);current=null;processing=true;level({})
   document.body.dataset.listening='no'
   if(Object.keys(s.partial).length)failure='转写中断，未复听的临时字幕未写入草稿。'
   choose(mode)
   try{await summarize(s,failure)}
   catch{nav('work');$('note').textContent='已保留转写文字，请核对后手动整理。'}
   finally{
    processing=false;buttons();$('vLines').replaceChildren();$('vEmpty').hidden=false
    $('vCount').textContent='0 段';$('vTimer').textContent='00:00'
    if(active!=='voice')hint('默认在本机识别和整理，不保存音频。文字草稿遵循「数据与提醒」设置。')
   }
  }
 }
 const caution=document.createElement('div')
 caution.id='voiceCaution';caution.hidden=true;$('brief').after(caution)
 window.voiceCautionFor=card=>{
  const rows=Array.isArray(card?.voiceChecks)?card.voiceChecks.filter(t=>typeof t==='string').slice(0,6):[]
  caution.hidden=!rows.length;caution.replaceChildren()
  if(!rows.length)return
  make(caution,'b','','请核对关键内容，提醒已暂停')
  make(caution,'p','','两次识别有分歧，或话中有改口。请核对以下原句后再使用。')
  for(const t of rows)make(caution,'p','vQuote',t)
  make(caution,'button','','核对转写文字',()=>{$('raw').scrollIntoView({block:'center'});$('raw').focus({preventScroll:true})})
 }
 window.voiceCautionFor(model)
 $('vStart').onclick=()=>start(mode)
 $('vDemo').onclick=()=>start('demo')
 window.addEventListener('pagehide',()=>current?.abort.abort())
})()
