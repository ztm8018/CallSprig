const $=s=>document.getElementById(s), localResults=runLocal()
const suites={base:bank,holdout,edge}
let cases=bank,key='huifang.local.eval.v30.base'
let replay=false,session={},local=false,connected=false,running=false,stop=false,dirty=false,wait=new Set()
let data={}
try{data=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{dirty=true}
function elem(parent,tag,txt,cl=''){let n=document.createElement(tag);n.textContent=txt;n.className=cl;parent.append(n);return n}
function msg(s,err=false){$('msg').textContent=s;$('msg').className=err?'err':''}
const scoreArchive=(set,fn)=>bank.filter(c=>fn(c,set[c.id]).every(t=>t.ok)).length
const comparison=['v28','v29'].map(v=>(v==='v28'?'V2.8':'V2.9')+' 存档 '+scoreArchive(archive[v],gradeLegacy)+' → '+scoreArchive(archive[v],grade)+' 条').join('，')
$('comparison').textContent='同一批历史输出，用旧规则与 V3.0 规则分别打分。'+comparison+'。不是新模型实测。'
$('suite').onchange=()=>{
 if(running||replay)return
 const id=$('suite').value
 cases=suites[id];key='huifang.local.eval.v30.'+id
 data={};dirty=false
 try{data=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{dirty=true}
 msg('');tab(false)
}
function save(){try{localStorage.setItem(key,JSON.stringify(data));dirty=false}catch{dirty=true;$('footer').textContent='浏览器保存失败。请在关闭前下载报告。'}}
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
 const stats=local?[['已校验',localResults.length+' 项'],['通过',pass+' 项'],['未通过',localResults.length-pass+' 项'],['校验通过率',pct(pass,localResults.length)]]:[['已分析',n+' / '+cases.length],['整条通过率',pct(a.passed,n)],['重点未通过',n?a.critical+' 条':'—'],['调用失败',a.failed+' 条']]
 $('stats').replaceChildren()
 for(const [k,v] of stats){let d=elem($('stats'),'div','');elem(d,'small',k);elem(d,'b',v)}
 $('progress').style.width=(local?100:n*100/cases.length)+'%'
 $('controls').hidden=$('dims').hidden=local;$('localinfo').hidden=!local
 $('heading').textContent=local?'页面校验':'准确性评测'
 $('caption').textContent=local?'回访簿 V3.0.1　/　31 项离线检查':'DeepSeek Flash　/　'+cases.length+' 条模拟通话'
 $('listtitle').textContent=local?'检查明细':'通话明细'
 $('model').className=local?'':'on';$('local').className=local?'on':''
 $('start').textContent=running?(stop?'正在收尾…':'暂停运行'):n||a.failed?'再跑最多 5 条':'试跑 5 条'
 $('all').textContent=n||a.failed?'运行剩余 '+(cases.length-n-a.failed)+' 条':'运行全部 '+cases.length+' 条'
 $('start').disabled=running?stop:(!connected||n+a.failed===cases.length)
 $('all').disabled=!connected||running||n+a.failed===cases.length
 $('suite').disabled=running||replay||dirty
 $('replay').disabled=running||cases!==bank
 $('replay').textContent=replay?'返回实时评测':'回放历史样本'
 if(replay){$('caption').textContent='离线回放　/　已归档的 100 条 V2.9 输出';$('start').disabled=$('all').disabled=true}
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
 const items=local?localResults.map(([group,input,e,r,state],i)=>({id:'L'+(i+1),group,text:input,e,r,state:state==='通过'?'通过':'待复核'})):cases
 for(const c of items){
 if($('group').value&&$('group').value!==c.group)continue
 const s=local?c.state:status(c)
 if($('filter').value&&$('filter').value!==s)continue
 let det=elem(box,'details','');det.dataset.id=c.id
 const head=elem(det,'summary','')
 elem(head,'span',c.id,'id');elem(head,'span',c.group,'tag');elem(head,'span',local?c.text:c.text.split('\n')[1].slice(3),'title')
 elem(head,'span',s,'tag '+(s==='通过'?'good':s==='待复核'?'bad':s==='调用失败'||s==='复核有误'?'error':''))
 function fill(){
 if(det.children.length>1)return
 const inner=elem(det,'div','');elem(inner,'pre',c.text)
 if(local){elem(inner,'p','预期　'+c.e);elem(inner,'p','实际　'+c.r);return}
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
 if(!box.children.length)elem(box,'p','没有符合条件的记录。','box')
}
function tab(b){
 local=b;$('group').replaceChildren(new Option('全部分类',''))
 for(const g of b?new Set(localResults.map(l=>l[0])):new Set(cases.map(c=>c.group)))$('group').add(new Option(g,g))
 $('filter').value='';$('records').replaceChildren();paint()
}
function ask(title,desc,f){
 $('question').textContent=title;$('explain').textContent=desc
 $('yes').onclick=()=>{$('confirm').close();f()};$('confirm').showModal()
}
$('cancel').onclick=()=>$('confirm').close()
$('local').onclick=()=>tab(true);$('model').onclick=()=>tab(false)
$('group').onchange=$('filter').onchange=list
$('reset').onclick=()=>ask('开始新一轮？','请先下载本轮报告。继续会清空本机评测结果，不影响客户记录，也不会调用模型。',()=>{data={};save();msg('');tab(false)})
$('replay').onclick=()=>{
 if(running)return
 replay=!replay
 if(replay){session=data;data=Object.fromEntries(Object.entries(archive.v29).map(([id,out])=>[id,{out}]))}
 else data=session
 msg(replay?'仅回放模拟输出，无模型请求。历史分数与当前记录相互独立。':'')
 tab(false)
}
const pilot=['001','011','031','041','053']
function request(mode){
 if(running){stop=true;paint();return}
 const ordered=cases!==bank?[...cases]:[...pilot.map(id=>cases.find(c=>c.id===id)),...cases.filter(c=>!pilot.includes(c.id))]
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
 const response=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json','X-Analyze':'1'},body:JSON.stringify({provider:'deepseek',customer:'客户',text:c.text}),signal:AbortSignal.timeout(65000)})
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
 const body=asCSV?'\uFEFF'+table.map(r=>r.map(esc).join(',')).join('\r\n'):JSON.stringify({time:new Date().toISOString(),version:'V3.0.1',suite:$('suite').value,mode:local?'页面校验':replay?'离线回放':'实时评测',model:local?'页面校验':'deepseek-flash',summary:local?null:modelSummary(),rows},null,2)
 const a=elem(document.body,'a','');a.href=URL.createObjectURL(new Blob([body],{type:asCSV?'text/csv;charset=utf-8':'application/json'}));a.download='回访簿_'+(local?'页面校验':'准确性评测')+'_'+Date.now()+(asCSV?'.csv':'.json');a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
$('csv').onclick=()=>download(true);$('json').onclick=()=>download(false)
addEventListener('beforeunload',e=>{if(running||dirty){e.preventDefault();e.returnValue=''}})
tab(false)
fetch('/api/status',{cache:'no-store'}).then(r=>r.json()).then(x=>{connected=x.saved===true;$('conn').textContent=connected?'本地密钥已配置':'请配置 .env 中的 DEEPSEEK_API_KEY 后重启服务';paint()}).catch(()=>{$('conn').textContent='无法确认密钥状态，请刷新'})
