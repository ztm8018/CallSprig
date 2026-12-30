import fs from 'node:fs'
export const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n')
export const guide=read('src/prompt.txt')
export const version=JSON.parse(read('package.json')).version
const license=read('LICENSE').trim().replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const footer=read('web/license.html').replace('{{LICENSE}}',()=>license)
export function withNotice(template) {
  return read(template)
    .replace('</title>',()=>'</title><style>'+read('web/license.css')+'</style>')
    .replace('<!--LICENSE-->',()=>footer)
    .replaceAll('{{VERSION}}',version)
}
const verify=read('src/verify.js')
export const script=read('web/records.js')+'\n'+verify+'\n'+read('web/app.js').replace("/*GUIDE*/''",()=>JSON.stringify(guide))+'\n'+read('web/offline.js').replace("$('run').onclick","$('localDraft').onclick")+'\n'+read('web/workspace.js')+'\n'+read('web/compose.js')
export const pages=new Map([
 ['/', ['text/html',withNotice('web/index.html').replace('<!--SPEECH-->',()=>read('web/speech.html')).replace('<!--VOICE_MENU-->',()=>read('web/speech-nav.html'))]],
 ['/LICENSE',['text/plain',read('LICENSE')]],
 ['/styles.css',['text/css',read('web/styles.css')+'\n'+read('web/speech.css')+'\n'+read('web/compose.css')]],['/app.js',['text/javascript',script+'\n'+read('web/speech.js')]],
 ['/audit-demo.json',['application/json',read('web/audit-demo.json')]],
 ['/demo.json',['application/json',read('web/demo.json')]]
])
