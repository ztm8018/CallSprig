import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { pages, guide } from './pages.mjs'
import { analyze,checkDeepSeek } from './analyze.mjs'
import {winVault} from './vault.mjs'
import {installed,speechService} from './speech.mjs'

function reply(res, code, payload) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

export function createApp(env = {}, {evaluationHTML,transport,vault}={}) {
  const speech=speechService()
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    try {
      const hosts = ['127.0.0.1','localhost'].map(host => host + ':' + req.socket.localPort)
      if (!hosts.includes(req.headers.host)) return reply(res,403,{error:'请通过本地地址访问'})
      const origin = 'http://' + req.headers.host
      const { pathname } = new URL(req.url, origin)
      const resource=evaluationHTML
        ? (pathname==='/'?['text/html',evaluationHTML]:pathname==='/LICENSE'?pages.get('/LICENSE'):null)
        : pages.get(pathname)
      if (req.method === 'GET' && resource) {
        const [mime, body] = resource
        res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' })
        return res.end(body)
      }
      if (req.method === 'GET' && pathname === '/api/status') {
        let stored=false,unavailable=false
        if(vault)try{stored=!!(await vault.get())}catch{unavailable=true}
        return reply(res,200,{saved:stored||!!env.DEEPSEEK_API_KEY, enabled:!!env.OPENAI_API_KEY,...(vault?{vault:true,stored,unavailable}:{})})
      }
      if(!evaluationHTML&&req.method==='GET'&&pathname==='/api/speech/status')return reply(res,200,{installed:installed()})
      const voice=!evaluationHTML&&['/api/speech/start','/api/speech/stop','/api/speech/devices'].includes(pathname)
      const manage=pathname==='/api/local-key'&&vault&&!evaluationHTML
      if (!voice&&!manage&&!['/api/analyze','/api/check-deepseek'].includes(pathname)) return reply(res,404,{error:'未找到页面'})
      if (req.method !== 'POST' || req.headers.origin !== origin || req.headers['x-analyze'] !== '1') {
        return reply(res,403,{error:'无效的请求来源'})
      }
      const body = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 125000) return reply(res,413,{error:'文本过长'})
        body.push(chunk)
      }
      let data
      try { data = JSON.parse(Buffer.concat(body).toString('utf8')) }
      catch { return reply(res,400,{error:'无效的 JSON'}) }
      if(!data||typeof data!=='object')return reply(res,400,{error:'请求格式错误'})
      if(voice)return speech(pathname,data,res,reply)
      if(manage){
        if(data.action==='remove'){await vault.clear();return reply(res,200,{stored:false,saved:!!env.DEEPSEEK_API_KEY})}
        if(data.action!=='save')return reply(res,400,{error:'未指定操作'})
        const check=await checkDeepSeek(data.apiKey,transport)
        if(!check.ok)return reply(res,check.status,await check.json())
        await vault.put(data.apiKey)
        return reply(res,200,{stored:true,saved:true})
      }
      let providerKey=env.DEEPSEEK_API_KEY
      if(vault&&!data.apiKey&&(pathname==='/api/check-deepseek'||data.provider==='deepseek')){
        try{providerKey=await vault.get()||providerKey}catch{if(!providerKey)return reply(res,503,{error:'无法读取已保存密钥，请用临时密钥重试。'})}
      }
      const response = pathname==='/api/check-deepseek'
        ? await checkDeepSeek(data.apiKey??providerKey,transport)
        : await analyze(data,{DEEPSEEK_API_KEY:providerKey,OPENAI_API_KEY:env.OPENAI_API_KEY},guide,transport)
      const output = await response.text()
      res.writeHead(response.status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(output)
    } catch {
      if (!res.headersSent) reply(res,500,{error:'本地服务处理失败'})
      else res.end()
    }
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file=fileURLToPath(new URL('../.env',import.meta.url))
  if (existsSync(file)) process.loadEnvFile(file)
  const index=process.argv.indexOf('--port')
  const lab=process.argv.includes('--evaluation')
  const port=Number((index>=0 && process.argv[index+1]) || (lab?process.env.EVALUATION_PORT||4174:process.env.PORT||4173))
  const options=lab?{evaluationHTML:(await import('./evaluation.mjs')).evaluationHTML}:{}
  createApp(process.env,{...options,vault:winVault()}).listen(port,'127.0.0.1',()=>console.log((lab?'准确性评测':'CallSprig')+'  http://127.0.0.1:'+port))
}
