const $=s=>document.getElementById(s), localResults=runLocal()
const offline=location.protocol==='file:'
let batchKey='',serverKey=false
const suites={hard:challenge,base:bank,holdout,edge}
let cases=challenge,key=suiteKey('hard')
let replay=false,session={},local=false,connected=false,running=false,stop=false,dirty=false,wait=new Set()
let data={}
if(!offline)try{data=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{dirty=true}
function elem(parent,tag,txt,cl=''){let n=document.createElement(tag);n.textContent=txt;n.className=cl;parent.append(n);return n}
function msg(s,err=false){$('msg').textContent=s;$('msg').className=err?'err':''}
const scoreArchive=(set,fn)=>bank.filter(c=>fn(c,set[c.id]).every(t=>t.ok)).length
const comparison=['v28','v29'].map(v=>(v==='v28'?'V2.8':'V2.9')+' 存档 '+scoreArchive(archive[v],gradeLegacy)+' → '+scoreArchive(archive[v],grade)+' 条').join('，')
$('comparison').textContent='同一批历史输出，用旧规则与 V3.0 规则分别打分。'+comparison+'。不是新模型实测。'
$('suite').onchange=()=>{
 if(running||replay)return
 const id=$('suite').value
 cases=suites[id];key=suiteKey(id)
 data={};dirty=false
 if(!offline)try{data=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{dirty=true}
 msg('');tab(false)
}
function savedBenchmarks(){
 if(offline)return []
 try{const rows=JSON.parse(localStorage.getItem(historyKey)||'[]');return Array.isArray(rows)?rows:[]}catch{return []}
}
function save(){
 try{
  localStorage.setItem(key,JSON.stringify(data));dirty=false
  if(cases===challenge&&challenge.every(c=>data[c.id]?.out)){
   const summary=benchmarkStats(data)
   if(summary.complete)localStorage.setItem(historyKey,JSON.stringify([
    {...buildMeta,...summary},...savedBenchmarks().filter(x=>x.version!==buildMeta.version)
   ].slice(0,20)))
  }
 }catch{dirty=true;$('footer').textContent='浏览器保存失败。请在关闭前下载报告。'}
}
function baseline(){
 const current=benchmarkStats(data)
 const previous=savedBenchmarks().find(x=>x.version!==buildMeta.version)
 return {...current,comparison:differences(previous,current)}
}
const testset=c=>grade(c,data[c.id]?.out).map((t,i)=>({...t,final:data[c.id]?.review?.[i]??t.ok}))
function status(c){
 const r=data[c.id]
 if(wait.has(c.id))return '分析中'
 if(!r)return '待测'
 if(r.error)return '调用失败'
 if(Object.values(r.review||{}).includes(false))return '复核有误'
 return testset(c).every(t=>t.final)?'通过':'待复核'
}
const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—'
function modelSummary(){
 const done=cases.filter(c=>data[c.id]?.out),totals={}
 const tests=done.flatMap(c=>testset(c))
 for(const t of tests){const r=totals[t.dim]??={n:0,auto:0,ok:0};r.n++;r.auto+=+t.ok;r.ok+=+t.final}
 return {completed:done.length,failed:cases.filter(c=>data[c.id]?.error).length,passed:done.filter(c=>status(c)==='通过').length,autoPassed:done.filter(c=>testset(c).every(t=>t.ok)).length,critical:done.filter(c=>testset(c).some(t=>t.critical&&!t.final)).length,totals}
}
function paint(){
 const a=modelSummary(),n=a.completed,pass=localResults.filter(l=>l[4]==='通过').length
 const count=local?localResults.length:n,ok=local?pass:a.passed
 const stats=local?[['校验项目',count],['通过',pass],['待复核',count-pass]]:
  [['已分析',n+' / '+cases.length],['通过',a.passed],['待复核',n-a.passed],['调用失败',a.failed]]
 $('stats').replaceChildren()
 for(const [k,v] of stats){let d=elem($('stats'),'div','');elem(d,'small',k);elem(d,'b',v)}
 $('rate').textContent=pct(ok,count)
 $('ring').style.setProperty('--value',(count?100*ok/count:0)+'%')
 $('rateLabel').textContent=local?'校验通过率':count&&count<cases.length?'已完成样本通过率':'整条通过率'
 $('baseline').hidden=local||cases!==challenge
 if(!$('baseline').hidden){
  const b=baseline(),d=b.comparison
  $('pairScore').textContent='对照题双题通过 '+b.pairPassed+' / '+b.pairTotal+' 组 · 已测齐 '+b.pairDone+' 组'
  $('baselineNote').textContent=offline?'6 类多轮通话，含 10 组仅末句不同的对照题。展开题目可查看完整对话和判分要求。':
   b.complete?'完整自动成绩 '+b.autoPassed+' / 60。人工复核单列，不改写跨版本成绩。':'每版固定 60 题。已完成 '+b.done+' 条，全部成功后才计入版本对比。每组两题都自动通过才得分。'
  $('delta').textContent=d?'对比 '+d.previous+'　新增通过 '+(d.fixed.join('、')||'无')+'　退步 '+(d.lost.join('、')||'无'):b.complete?'本机暂无其他同题库、同评分规则和同模型名称的完整版本。':''
 }
 $('source').textContent=local?'本机规则':replay?'V2.9 存档':offline?'题库浏览':'DeepSeek Flash'
 $('progress').parentElement.hidden=local||replay||offline
 $('progress').style.width=(n*100/cases.length)+'%'
 $('controls').hidden=local||replay
 $('dims').hidden=local;$('localinfo').hidden=!local
 $('live').hidden=$('actions').hidden=offline
 $('mode').textContent=offline?'离线版':running?'运行中':'本机版'
 $('heading').textContent=local?'页面校验':replay?'准确性评测':offline?'模拟通话题库':'模型评测'
 $('caption').textContent=local?'验证提醒时间与联系限制，不调用模型。':replay?'用当前规则重评 100 条历史模拟通话，结果不代表新模型实测。':offline?'查看模拟通话及预期要点。使用独立本机版可批量调用 DeepSeek。':'选择题库，按次确认后调用 DeepSeek。结果仅保存在本机浏览器。'
 $('listtitle').textContent=local?'检查明细':'通话明细'
 $('excerpt').textContent=local?'检查输入':cases===challenge?'客户末轮原话':'客户原话'
 $('model').textContent=offline?'浏览题库':'模型评测'
 $('footer').textContent=offline?'离线浏览使用模拟数据，不发起模型请求。':dirty?'浏览器保存失败。请在关闭前下载报告。':'实时评测结果只保存在当前浏览器。导出内容包含模拟通话、答案和逐项判断。'
 for(const [id,on] of [['model',!local&&!replay],['local',local],['replay',replay&&!local]]){
   $(id).classList.toggle('on',on);$(id).setAttribute('aria-pressed',String(on));$(id).disabled=running
 }
 $('bars').replaceChildren()
 const dims=local||!count?{}:a.totals
 if(local)for(const [group,,,,state] of localResults){const d=dims[group]??={ok:0,n:0};d.n++;d.ok+=Number(state==='通过')}
 $('facetHeading').textContent=!count?'题库分布':'分项通过率'
 $('facetLabel').textContent=!count?'模拟通话条数':'通过数 / 检查数'
 if(!count)for(const c of cases){const d=dims[c.group]??={ok:0,n:cases.length};d.ok++}
 for(const [name,d] of Object.entries(dims)){
   const cell=elem($('bars'),'div',''),row=elem(cell,'div','','bar-row')
   elem(row,'span',name);elem(row,'small',count?d.ok+' / '+d.n:d.ok+' 条')
   const bar=elem(elem(cell,'div','','track'),'i','',count&&d.ok<d.n?'partial':'')
   bar.style.width=(100*d.ok/d.n)+'%'
 }
 $('connect').disabled=$('evalKey').disabled=$('forget').disabled=running
 $('start').textContent=running?(stop?'正在收尾…':'暂停运行'):n||a.failed?'再跑最多 5 条':'试跑 5 条'
 $('all').textContent=n||a.failed?'运行剩余 '+(cases.length-n-a.failed)+' 条':'运行全部 '+cases.length+' 条'
 $('start').disabled=running?stop:(!connected||n+a.failed===cases.length)
 $('all').disabled=!connected||running||n+a.failed===cases.length
 $('suite').disabled=running||replay||dirty
 $('replay').disabled=running||dirty
 $('reset').disabled=replay||running||!Object.keys(data).length
 $('failed').disabled=replay||!connected||running||!a.failed
 $('breakdown').replaceChildren()
 let tb=elem($('breakdown'),'table','')
 ;[['指标','检查数','自动通过','当前通过','当前通过率'],...Object.entries(a.totals).map(([k,r])=>[k,r.n,r.auto,r.ok,pct(r.ok,r.n)]),['整条通话',n,a.autoPassed,a.passed,pct(a.passed,n)]].forEach((row,i)=>{const tr=elem(tb,'tr','');for(const cell of row)elem(tr,i?'td':'th',cell)})
 list()
}
function list(){
 const box=$('records'),opened=[...box.querySelectorAll('details[open]')].map(d=>d.dataset.id)
 box.replaceChildren()
 const query=$('search').value.trim().toLowerCase()
 $('reviewOnly').classList.toggle('on',$('filter').value==='待复核')
 $('reviewOnly').textContent=$('filter').value==='待复核'?'显示全部':'只看待复核'
 const items=local?localResults.map(([group,input,e,r,state],i)=>({id:'L'+(i+1),group,text:input,e,r,state:state==='通过'?'通过':'待复核'})):cases
 for(const c of items){
 if(query&&![c.id,c.group,c.text].join(' ').toLowerCase().includes(query))continue
 if($('group').value&&$('group').value!==c.group)continue
 const s=local?c.state:status(c)
 if($('filter').value&&$('filter').value!==s)continue
 let det=elem(box,'details','');det.dataset.id=c.id
 const head=elem(det,'summary','')
 elem(head,'span',c.id,'id');elem(head,'span',c.group,'tag');elem(head,'span',local?c.text:c.text.split('\n').at(c.hard?-1:1).slice(3),'title')
 elem(head,'span',s,'tag '+(s==='通过'?'good':s==='待复核'?'bad':s==='调用失败'||s==='复核有误'?'error':''))
 function fill(){
 if(det.children.length>1)return
 const inner=elem(det,'div','');elem(inner,'pre',c.text)
 if(local){elem(inner,'p','预期　'+c.e);elem(inner,'p','实际　'+c.r);return}
 if(c.pair)elem(inner,'p','对照题 '+c.pair+' · 与 '+challenge.find(q=>q.pair===c.pair&&q.id!==c.id).id+' 仅末句不同，须同时判对。')
 const r=data[c.id]
 if(r?.error)elem(inner,'p',r.error,'error')
 if(r?.out)elem(inner,'p',r.out.overview||r.out.intent)
 testset(c).forEach((t,i)=>{
 let b=elem(inner,'div','','test')
 const v=r?.review?.[i]
 elem(b,'span',!r?.out?'标准':v===undefined?t.ok?'通过':'待复核':v?'复核正确':'复核有误','tag '+(!r?.out?'':t.final?'good':'bad'))
 elem(b,'b',t.dim+'　'+t.expect)
 if(r?.out)elem(b,'p','实际　'+t.actual)
 if(r?.out&&!replay){
 const a=elem(b,'div','','buttons')
 for(const [k,val] of [['判对',true],['判错',false],['撤销复核',undefined]]){
 if(val===v||val===undefined&&v===undefined)continue
 const btn=elem(a,'button',k)
 btn.onclick=()=>{r.review??={};if(val===undefined)delete r.review[i];else r.review[i]=val;save();paint()}
 }
 }
 })
 if(r?.out){elem(inner,'small',replay?'已存档的 V2.9 模型输出':'原始模型输出　'+new Date(r.at).toLocaleString('zh-CN'));elem(inner,'pre',JSON.stringify(r.out,null,2))}
 }
 det.ontoggle=()=>{if(det.open)fill()}
 if(opened.includes(c.id)){det.open=true;fill()}
 }
 $('counter').textContent=box.children.length+' / '+items.length
 if(!box.children.length)elem(box,'p','没有符合条件的记录。','empty')
}
function tab(b){
 local=b;$('group').replaceChildren(new Option('全部分类',''))
 for(const g of b?new Set(localResults.map(l=>l[0])):new Set(cases.map(c=>c.group)))$('group').add(new Option(g,g))
 $('filter').value='';$('search').value='';$('records').replaceChildren();paint()
}
function ask(title,desc,f){
 $('question').textContent=title;$('explain').textContent=desc
 $('yes').onclick=()=>{$('confirm').close();f()};$('confirm').showModal()
}
$('cancel').onclick=()=>$('confirm').close()
function mode(id){
 if(running)return
 if(!replay)session={cases,data}
 replay=id==='replay'
 if(replay){
  cases=bank
  data=Object.fromEntries(Object.entries(archive.v29).map(([id,out])=>[id,{out}]))
 }else{cases=session.cases;data=session.data}
 msg('');tab(id==='local')
}
for(const id of ['local','model','replay'])$(id).onclick=()=>mode(id)
$('group').onchange=$('filter').onchange=list
$('search').oninput=list
$('reviewOnly').onclick=()=>{$('filter').value=$('filter').value==='待复核'?'':'待复核';list()}
$('reset').onclick=()=>ask('开始新一轮？','请先下载本轮报告。继续会清空当前题库的本机评测结果，不会调用模型。',()=>{data={};save();msg('');tab(false)})
function request(mode){
 if(offline||replay||local||!connected)return
 if(running){stop=true;paint();return}
 const pilot=cases===challenge?['D01','D14','D33','D41','D42']:cases===bank?['001','011','031','041','053']:[]
 const ordered=[...pilot.map(id=>cases.find(c=>c.id===id)),...cases.filter(c=>!pilot.includes(c.id))]
 let queue=ordered.filter(c=>mode==='retry'?data[c.id]?.error:!data[c.id])
 if(mode==='five')queue=queue.slice(0,5)
 if(queue.length)ask('确认调用 DeepSeek '+queue.length+' 次？','每条模拟通话调用一次，按你的 DeepSeek 账户实际用量计费。不会发送答案、真实客户记录或自动重试。可随时暂停，已发出的请求会继续完成。',()=>run(queue))
}
$('start').onclick=()=>request('five');$('all').onclick=()=>request('all');$('failed').onclick=()=>request('retry')
async function run(queue){
 running=true;stop=false;let count=0,errs=0,reason=''
 async function worker(){
 while(queue.length&&!stop){
 const c=queue.shift();wait.add(c.id);msg('正在分析　'+[...wait].join('、'));paint()
 try{
 const response=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json','X-Analyze':'1'},body:JSON.stringify({provider:'deepseek',customer:'客户',text:c.text,...(batchKey?{apiKey:batchKey}:{})}),signal:AbortSignal.timeout(65000)})
 const x=await response.json()
 if(!response.ok||!x.intent||typeof x.paused!=='boolean'){
 if([400,401,402,403,429,503].includes(response.status))stop=true
 throw Error(x.error||'响应不完整')
 }
 grade(c,x);data[c.id]={at:Date.now(),out:x}
 }catch(e){
 reason=String(e.message||'请求失败').slice(0,120);data[c.id]={at:Date.now(),error:reason};if(++errs>=3)stop=true
 }
 count++;wait.delete(c.id);save();paint()
 }
 }
 await Promise.all(Array.from({length:Math.min(queue.length,queue.length<=5?1:3)},worker))
 running=false;msg((stop?'本轮已暂停':'本轮已结束')+'，发起 '+count+' 次，成功 '+(count-errs)+' 条。'+(errs?'失败 '+errs+' 条。'+reason:''),!!errs);paint()
}
function download(asCSV){
 const rows=local?localResults:cases.map(c=>({id:c.id,group:c.group,text:c.text,status:status(c),tests:testset(c).map(t=>data[c.id]?.out?t:{dimension:t.dim,expected:t.expect}),result:data[c.id]||null}))
 const table=local?[['类别','输入','预期','实际','结论'],...rows]:[['编号','分类','通话','状态','指标','预期','实际','自动判定','当前判定','错误'],...rows.flatMap(c=>c.tests.map(t=>[c.id,c.group,c.text,c.status,t.dim||t.dimension,t.expect||t.expected,t.actual,t.ok==null?'':t.ok?'对':'需复核',t.final==null?'':t.final?'对':'需复核',c.result?.error]))]
 const esc=x=>{let v=String(x??'');return '"'+(/^\s*[=@+\-]/.test(v)?"'":'')+v.replaceAll('"','""')+'"'}
 const hard=!local&&cases===challenge
 const suite=local?'local':replay?'archive-v29':hard?benchmarkId:$('suite').value
 const model=local||offline||replay?null:buildMeta.model
 const mode=local?'页面校验':replay?'历史回放':offline?'题库浏览':'实时评测'
 const body=asCSV?'\uFEFF'+table.map((r,i)=>[...(i?[buildMeta.version,suite,mode,buildMeta.rubric]:['版本','题库','模式','评分版本']),...r].map(esc).join(',')).join('\r\n'):JSON.stringify({time:new Date().toISOString(),...buildMeta,bank:hard?buildMeta.bank:null,suite,mode,model,benchmark:hard?baseline():null,summary:local?null:modelSummary(),rows},null,2)
 const a=elem(document.body,'a','');a.href=URL.createObjectURL(new Blob([body],{type:asCSV?'text/csv;charset=utf-8':'application/json'}));a.download='CallSprig_'+buildMeta.version+'_'+suite+'_'+Date.now()+(asCSV?'.csv':'.json');a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
$('csv').onclick=()=>download(true);$('json').onclick=()=>download(false)
addEventListener('beforeunload',e=>{if(running||dirty){e.preventDefault();e.returnValue=''}})
mode('model')
/*LIVE_START*/
let epoch=0
function connection(note){
 connected=!!batchKey||serverKey
 $('forget').hidden=!batchKey
 $('conn').textContent=note||(batchKey?'临时密钥已验证':serverKey?'已读取本机配置':'请先验证 DeepSeek 密钥')
 paint()
}
$('connect').onclick=async()=>{
 const key=$('evalKey').value.trim()||batchKey
 const ticket=++epoch
 $('conn').textContent='正在验证…'
 $('connect').disabled=true
 try{
  const r=await fetch('/api/check-deepseek',{method:'POST',headers:{'Content-Type':'application/json','X-Analyze':'1'},body:JSON.stringify(key?{apiKey:key}:{})})
  const x=await r.json()
  if(ticket!==epoch)return
  if(!r.ok||!x.verified){connection((x.error||'验证失败')+(connected?' 仍沿用原配置。':''));return}
  batchKey=key;$('evalKey').value='';connection('已验证 DeepSeek Flash')
 }catch{if(ticket===epoch)connection('请检查本机服务和网络')}
}
function clearBatchKey(){epoch++;batchKey='';$('evalKey').value='';connection()}
$('forget').onclick=clearBatchKey
window.addEventListener('pagehide',()=>{epoch++;batchKey='';$('evalKey').value=''})
window.addEventListener('pageshow',e=>{if(e.persisted)connection()})
fetch('/api/status',{cache:'no-store'}).then(r=>r.json()).then(x=>{serverKey=x.saved===true;connection()}).catch(()=>connection('请检查本机服务'))
/*LIVE_END*/
