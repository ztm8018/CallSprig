import {spawnSync} from 'node:child_process'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const py=join(process.env.LOCALAPPDATA||'','HuifangAI','speech-v1','venv','Scripts','python.exe')
const args=process.argv.slice(2)
const result=spawnSync(py,['-B','-X','utf8',fileURLToPath(new URL('benchmark.py',import.meta.url)),...(args.some(n=>!n.startsWith('--'))?[]:['baseline','qwen']),...args],{stdio:'inherit'})
if(result.error)console.error('请先运行 Setup-Speech.cmd 安装本机语音组件。')
process.exitCode=result.status??1
