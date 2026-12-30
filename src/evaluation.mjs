import {read, withNotice, script, version} from './pages.mjs'
import {createHash} from 'node:crypto'
const verify=read('src/verify.js')
function part(a,b){const i=script.indexOf(a),j=script.indexOf(b,i);if(i<0||j<0)throw Error(a);return script.slice(i,j)}
const parsers=part('function timeLimits','const guidance')+part('function partsOf','function amounts')+part('function localISO','function selectedTimes').replace('Date.now()', "Date.parse('2026-12-28T12:00:00')")
const archive={v28:JSON.parse(read('fixtures/v28.json')),v29:JSON.parse(read('fixtures/v29.json'))}
const hash=text=>createHash('sha256').update(text).digest('hex').slice(0,16)
const meta={version:'V'+version,model:'deepseek-flash',prompt:hash(read('src/prompt.txt')),
 rubric:hash([verify,parsers,read('eval/score.js')].join('\n')),
 bank:hash(read('eval/challenge.js'))}
const body=[verify,parsers,'const buildMeta='+JSON.stringify(meta),'const archive='+JSON.stringify(archive).replaceAll('<','\\u003c'),...['cases','suites','challenge','score','benchmark','local','ui'].map(k=>read('eval/'+k+'.js').replaceAll('{{VERSION}}',version))].join('\n')

export const evaluationHTML=withNotice('eval/shell.html').replace('/*STYLE*/',()=>read('eval/styles.css')).replace('/*BUNDLE*/',()=>body)
