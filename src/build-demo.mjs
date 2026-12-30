// Build a standalone file from public fixtures only, without reading .env or contacting a provider.
import { mkdirSync, writeFileSync } from 'node:fs'
import { pages, read, script, guide, version } from './pages.mjs'
const inline=value=>JSON.stringify(value).replaceAll('<','\\u003c')
import {evaluationHTML} from './evaluation.mjs'
const evaluation=evaluationHTML
  .replace(/async function run\(queue\)[\s\S]*?function download\(asCSV\)/,'function download(asCSV)')
  .replace(/\/\*LIVE_START\*\/[\s\S]*?\/\*LIVE_END\*\//,'')
  .replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'">')
const examples={normal:JSON.parse(read('web/demo.json')),audit:JSON.parse(read('web/audit-demo.json'))}
const app=script
  .replace(JSON.stringify(guide),"''")
  .replace(/\/\*KEY_START\*\/[\s\S]*?\/\*KEY_END\*\//,'let savedKey=false;function keyLabel(){}')
  .replace(/  ?\$\('buttonLabel'\)\.textContent=ds\?.*/," $('buttonLabel').textContent='生成离线草稿'")
  .replace(/async function refreshStatus\(\)[\s\S]*?const statusReady=/,'async function refreshStatus(){ready(false)}\nconst statusReady=')
  .replace(/ const r=await fetch\(audit\?[\s\S]*?const \{text,out\}=await r\.json\(\)/,
    ()=>" const {text,out}=audit?examples.audit:examples.normal")
  .replace(/\$\('run'\).onclick=async[\s\S]*?function roles\(\)/,()=>"$('run').onclick=()=>$('localDraft').click()\nfunction roles()")
  .replace("db='huifang.local.cards.v1'","db='huifang.demo.v3'")
if(app.includes('fetch(')||evaluation.includes('fetch('))throw Error('检查体验版的网络请求')
const extra='const examples='+inline(examples)
const html=pages.get('/')[1]
  .replace(read('web/speech.html'),'').replace(read('web/speech-nav.html'),'')
  .replace('<link rel="stylesheet" href="/styles.css">',()=>'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; form-action \'none\'"><style>'+read('web/styles.css')+read('web/compose.css')+
    '[data-view=settings],#manual,#settings,#localDraft{display:none!important}</style>')
  .replace('从通话生成回访卡，保存前核对报价、待办和联系权限。','离线预览 · 输入或粘贴通话，在本机按规则整理，不调用 AI。')
  .replace(/<p id=privacy>.*?<\/p>/,'<p id=privacy>通话仅在本机按规则整理，不会上传。保存的卡片和原话保留在当前浏览器，建议只使用脱敏文本。</p>')
  .replace('客户意向识别','条件与原话').replace('预算与决策链','长通话与金额').replace('多阶段回访','多阶段人工核对')
  .replace('试试示例','载入示例文本').replace('>离线演示<','>条件回访演示<')
  .replace('>分析通话<','>生成离线草稿<')
  .replace(/ onclick="window\.open[^"]*"/,'')
  .replace('<script src="/app.js"></script>',()=>'<script>'+app+'\n'+extra+'</script>')
mkdirSync('dist',{recursive:true})
if(!html.includes(read('LICENSE').trim())||html.includes(JSON.stringify(guide)))throw Error('请核对体验版许可和提示词')
const output='dist/CallSprig-v'+version+'.html'
writeFileSync(output,html)
console.log(output)
const report='dist/CallSprig-Evaluation-v'+version+'.html'
writeFileSync(report,evaluation)
console.log(report)
