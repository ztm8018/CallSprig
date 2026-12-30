// The home composer shares the editor's existing draft and storage.
;(()=>{
 const icons={
  wave:'M3 10v4m4.5-8v12M12 3v18m4.5-14v10M21 10v4',
  file:'M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 0v6h6M8 13h7m-7 4h5',
  mic:'M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4',
  write:'M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M17 3a2.5 2.5 0 0 1 3.5 3.5L12 15l-4 1 1-4Z',
  panel:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 4v16',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Zm-2 5.5 5 5',
  calendar:'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3ZM3 10h18M8 3v4m8-4v4m-9 8 2.5 2.5 4-4',
  people:'M13 7.5a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 1 1 7.6 0ZM2.5 20v-1a5 5 0 0 1 5-5H11a5 5 0 0 1 5 5v1M16 4a3.8 3.8 0 0 1 0 7m2 3a5 5 0 0 1 3.5 5v1',
  settings:'M4 7h4m4 0h8M4 17h8m4 0h4M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm4 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-9-5v5l3.5 2',
  close:'m6 6 12 12M18 6 6 18',
  right:'m9 6 6 6-6 6',
  up:'M12 20V4m-7 7 7-7 7 7'
 }
 const ico=name=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>'
 document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',ico(el.dataset.i)))
 let orb=''
 for(let i=0;i<20;i++){
  const t=i/19, angle=157*t-6
  orb+='<ellipse cx="50" cy="50" rx="45" ry="'+(14+10*Math.sin(t*Math.PI))+'" transform="rotate('+angle+' 50 50)" fill="none" stroke="currentColor" stroke-width="1.1"/>'
 }
 $('orb').innerHTML=orb


 const input=$('quickInput'),action=$('mainAction'),hasVoice=!!$('vTabs')
 const search=$('findRecords'),options=$('sideOptions')
 $('quickMic').hidden=!hasVoice
 if(!hasVoice)input.placeholder='输入或粘贴通话记录…'
 $('previewBadge').onclick=()=>$('exitPreview').click()
 $('foldSide').onclick=()=>{
  if(document.body.classList.contains('drawer'))hideNav()
  else $('menu').click()
 }
 function toggleOptions(open){
  options.hidden=!open
  $('moreOptions').setAttribute('aria-expanded',String(open))
 }
 window.closeOptions=()=>toggleOptions(false)
 $('moreOptions').onclick=e=>{
  toggleOptions(options.hidden)
  if(!options.hidden&&!e.detail)options.querySelector('button').focus()
 }
 document.addEventListener('click',e=>{
  if(!e.target.closest('#moreOptions'))toggleOptions(false)
 })
 function draftNotice(){
  const notice=$('quickDraftState')
  const state=$('draftState').textContent
  notice.textContent=preview?'演示内容仅在本页有效':!$('autoDraft').checked?'草稿自动保存已关闭':state||'草稿默认保存在当前浏览器'
  notice.hidden=!input.value.trim()
 }
 function resize(){
  draftNotice()
  input.style.height='auto'
  input.style.height=Math.max(64,input.scrollHeight)+'px'
  const filled=!!input.value.trim()
  action.innerHTML=filled?ico('up')+'整理回访':hasVoice?ico('wave')+'开始通话':ico('file')+'打开编辑器'
  action.title=filled?'在本机整理 · Ctrl + Enter':hasVoice?'选择通话来源并确认授权':'打开通话分析'
 }
 window.refreshCompose=()=>{
  if(active!=='compose')return
  const value=model?'':$('raw').value
  if(input.value!==value)input.value=value
  resize()
  $('resumeCard').hidden=!model
  const next=$('nextUp')
  const x=items.filter(c=>!c.done&&!c.paused&&c.when).sort((a,b)=>a.when.localeCompare(b.when))[0]
  next.hidden=!x||!!model
  if(next.hidden)return
  next.innerHTML=ico('clock')
  el(next,'span',due(x)?'已到期':'下一项')
  const day=x.when.slice(0,10)
  el(next,'b',(day===today()?'':day.slice(5)+' ')+x.when.slice(11,16))
  el(next,'span',x.who+' · '+x.action)
  next.insertAdjacentHTML('beforeend',ico('right'))
  next.onclick=()=>openRecord(x)
 }
 $('resumeCard').onclick=()=>{nav('work');$('card').scrollIntoView({block:'start'})}
 input.oninput=()=>{
  if(model){
   if(!discardCard()){input.value='';resize();return}
   clearInput()
   $('nextUp').hidden=true
  }
  $('raw').value=input.value
  $('raw').dispatchEvent(new Event('input',{bubbles:true}))
  $('resumeCard').hidden=true
  resize()
 }
 input.onkeydown=e=>{
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();action.click()}
 }
 $('quickSample').onclick=()=>{
  if(($('raw').value.trim()||model)&&!confirm('用虚构示例替换当前通话和未保存的回访卡？'))return
  clearInput()
  input.value='销售：三家门店的试点方案您看过了吗？\n客户：看过了，预算上限是四万二。\n销售：您希望我什么时候发报价？\n客户：明天下午三点用微信发我报价单。'
  input.dispatchEvent(new Event('input'))
  input.focus()
 }
 function voice(mode){
  nav('voice')
  document.querySelector('#vTabs [data-input="'+mode+'"]').click()
 }
 $('quickMic').onclick=()=>voice('mic')
 const source=$('noteSource')
 $('myNotes').onclick=()=>{
  source.close()
  $('raw').value='口述：'+input.value
  roles();$('role').value='s口述'
  nav('work');$('localDraft').click()
 }
 $('clientWords').onclick=()=>{
  source.close();$('role').value='all'
  nav('work');$('localDraft').click()
 }
 $('editSpeakers').onclick=()=>{source.close();nav('work');$('raw').focus()}
 action.onclick=()=>{
  if(!input.value.trim())return hasVoice?voice('wechat'):nav('work')
  const turns=split(input.value)
  if(!$('role').value&&turns.length&&turns.every(([name])=>name==='口述'))$('role').value='s口述'
  if(!$('role').value&&turns.length&&turns.every(([name])=>!name)){
   $('myNotes').disabled=input.value.length+3>$('raw').maxLength
   source.showModal();return
  }
  nav('work')
  if($('role').value)$('localDraft').click()
  else{
   $('msg').textContent='请先确认哪位是客户。多人对话可分行标注“销售：”和“客户：”。'
   $('role').focus()
  }
 }
 function results(){
  const q=$('findText').value.trim().toLowerCase(),root=$('findList')
  root.replaceChildren()
  const hits=[...items].sort((a,b)=>b.created-a.created).filter(x=>
   [x.who,x.company,x.action,x.intent,x.overview,x.quote,x.issue,x.money,...(x.todos||[]).map(t=>t.title)]
    .some(v=>String(v||'').toLowerCase().includes(q)))
  if(!hits.length)make(root,'p','',items.length?'没有匹配的回访记录':'保存第一张回访卡后，就能在这里搜索。')
  let index=0
  function more(){
   const end=Math.min(index+40,hits.length)
   for(;index<end;index++){
    const x=hits[index]
    const row=make(root,'button','findRow','',()=>{search.close();openRecord(x)})
    el(row,'b',[x.company,x.who].filter(Boolean).join(' · '))
    el(row,'small',cardState(x)+'　'+(x.action||x.overview||''))
   }
   if(index<hits.length){
    const btn=el(root,'button','显示更多',()=>{btn.remove();more()})
   }
  }
  more()
 }
 function find(){
  if(document.body.dataset.listening==='yes'||document.querySelector('dialog[open]'))return
  hideNav();toggleOptions(false)
  $('findText').value='';results();search.showModal();$('findText').focus()
 }
 $('globalSearch').onclick=find
 $('findText').oninput=results
 $('findText').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();document.querySelector('.findRow')?.click()}}
 $('closeFind').onclick=()=>search.close()
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
   if(!options.hidden){toggleOptions(false);$('moreOptions').focus()}
   if(search.open){e.preventDefault();search.close()}
  }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}
 })
 window.refreshCompose()
})()
