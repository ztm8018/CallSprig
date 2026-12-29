// Build a standalone file from public fixtures only, without reading .env or contacting a provider.
import { mkdirSync, writeFileSync } from 'node:fs'
import { pages, read, script, guide, version } from './pages.mjs'
const inline=value=>JSON.stringify(value).replaceAll('<','\\u003c')
const evaluation=pages.get('/evaluation')[1]
  .replace(/async function run\(queue\)[\s\S]*?function download\(asCSV\)/,'function download(asCSV)')
  .replaceAll('href="/"','href="#" onclick="parent.document.getElementById(\'scores\').close();return false"')
  .replace(/fetch\('\/api\/status'.*$/m, "$('conn').textContent='体验版只读 · 不调用模型';$('replay').click()")
  .replace('仅回归集可回放 V2.9 存档，不调用模型。实时评测使用本地 .env 密钥，按实际调用计费。仅提交模拟通话，不创建回访。运行期间请保持页面打开。','回放使用 V2.9 存档。点击「返回题库」可查看新增的模拟题。')
  .replace('返回实时评测','返回题库')
const examples={normal:JSON.parse(read('web/demo.json')),audit:JSON.parse(read('web/audit-demo.json'))}
const app=script
  .replace(JSON.stringify(guide),"''")
  .replace(/async function refreshStatus\(\)[\s\S]*?const statusReady=/,'async function refreshStatus(){ready(false)}\nconst statusReady=')
  .replace(/ const r=await fetch\(audit\?[\s\S]*?const \{text,out\}=await r\.json\(\)/,
    ()=>" const {text,out}=audit?examples.audit:examples.normal")
  .replace(/\$\('run'\).onclick=async[\s\S]*?function roles\(\)/,'function roles()')
  .replace("db='huifang.local.cards.v1'","db='huifang.demo.v3'")
if(app.includes('fetch(')||evaluation.includes('fetch('))throw Error('检查体验版的网络请求')
const extra=[
  'const examples='+inline(examples),
  "$('goEval').onclick=()=>{hideNav();$('scores').showModal();if(!$('frame').srcdoc)$('frame').srcdoc="+inline(evaluation)+"}",
  "$('closeScores').onclick=()=>$('scores').close()"
].join('\n')
const html=pages.get('/')[1]
  .replace('<link rel="stylesheet" href="/styles.css">',()=>'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; frame-src \'self\' about:; connect-src \'none\'; form-action \'none\'"><style>'+read('web/styles.css')+
    '[data-view=settings],#run,#demos,#paste,#manual,#settings{display:none!important}#scores{max-width:none;width:96vw;height:94vh;max-height:none;padding:0}#scores iframe{width:100%;height:calc(100% - 52px);border:0}#closeScores{display:block;margin:8px 16px 8px auto;color:#5141b1}</style>')
  .replace('从通话生成回访卡，保存前核对报价、待办和联系权限。','离线体验版 · 选择下方示例，核对金额或设置提醒。新通话分析请使用完整版本。')
  .replace(/<p id=privacy>.*?<\/p>/,'<p id=privacy>此文件仅使用模拟通话，不发送网络请求。保存的示例保留在当前浏览器。</p>')
  .replace('textarea id=raw ','textarea id=raw readonly ')
  .replace(/placeholder="在这里粘贴通话记录[^"]*"/,'placeholder="选择「试试错价核对」或「离线演示」加载模拟通话。"')
  .replace(/ onclick="window\.open[^"]*"/,'')
  .replace('<script src="/app.js"></script>',()=>'<dialog id=scores><button id=closeScores>关闭评测 ×</button><iframe id=frame title="准确性评测"></iframe></dialog><script>'+app+'\n'+extra+'</script>')
mkdirSync('dist',{recursive:true})
if(!html.includes(read('LICENSE').trim())||html.includes(JSON.stringify(guide)))throw Error('请核对体验版许可和提示词')
const output='dist/Huifang-AI-v'+version+'.html'
writeFileSync(output,html)
console.log(output)
