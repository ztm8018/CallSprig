import fs from 'node:fs'
export const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
export const guide=read('src/prompt.txt')
export const script=read('web/app.js').replace("/*GUIDE*/''",()=>JSON.stringify(guide))
function part(a,b){const i=script.indexOf(a),j=script.indexOf(b,i);if(i<0||j<0)throw Error(a);return script.slice(i,j)}
const parsers=part('function timeLimits','const guidance')+part('function partsOf','function amounts')+part('function localISO','function selectedTimes').replace('Date.now()', "Date.parse('2026-12-28T12:00:00')")
const archive={v28:JSON.parse(read('fixtures/v28.json')),v29:JSON.parse(read('fixtures/v29.json'))}
const body=[parsers,'const archive='+JSON.stringify(archive).replaceAll('<','\\u003c'),...['cases','score','local','ui'].map(k=>read('eval/'+k+'.js'))].join('\n')

const html=read('eval/shell.html').replace('/*BUNDLE*/',()=>body)
export const pages=new Map([
 ['/', ['text/html',read('web/index.html')]],['/evaluation',['text/html',html]],
 ['/styles.css',['text/css',read('web/styles.css')]],['/app.js',['text/javascript',script]],
 ['/demo.json',['application/json',read('web/demo.json')]]
])
