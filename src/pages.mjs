import fs from 'node:fs'
export const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n')
export const guide=read('src/prompt.txt')
const verify=read('src/verify.js')
export const script=verify+'\n'+read('web/app.js').replace("/*GUIDE*/''",()=>JSON.stringify(guide))
function part(a,b){const i=script.indexOf(a),j=script.indexOf(b,i);if(i<0||j<0)throw Error(a);return script.slice(i,j)}
const parsers=part('function timeLimits','const guidance')+part('function partsOf','function amounts')+part('function localISO','function selectedTimes').replace('Date.now()', "Date.parse('2026-12-28T12:00:00')")
const archive={v28:JSON.parse(read('fixtures/v28.json')),v29:JSON.parse(read('fixtures/v29.json'))}
const body=[verify,parsers,'const archive='+JSON.stringify(archive).replaceAll('<','\\u003c'),...['cases','suites','score','local','ui'].map(k=>read('eval/'+k+'.js'))].join('\n')

const html=read('eval/shell.html').replace('/*BUNDLE*/',()=>body)
export const pages=new Map([
 ['/', ['text/html',read('web/index.html')]],['/evaluation',['text/html',html]],
 ['/styles.css',['text/css',read('web/styles.css')]],['/app.js',['text/javascript',script]],
 ['/audit-demo.json',['application/json',read('web/audit-demo.json')]],
 ['/demo.json',['application/json',read('web/demo.json')]]
])
