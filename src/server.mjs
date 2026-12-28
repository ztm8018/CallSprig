import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { pages, guide } from './pages.mjs'
import { analyze } from './analyze.mjs'

function reply(res, code, payload) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

export function createApp(env = {}) {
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
      if (req.method === 'GET' && pages.has(pathname)) {
        const [mime, body] = pages.get(pathname)
        res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' })
        return res.end(body)
      }
      if (req.method === 'GET' && pathname === '/api/status') {
        return reply(res,200,{saved: !!env.DEEPSEEK_API_KEY, enabled: !!env.OPENAI_API_KEY})
      }
      if (pathname !== '/api/analyze') return reply(res,404,{error:'未找到页面'})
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
      const response = await analyze(data,env,guide)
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
  const port=Number((index>=0 && process.argv[index+1]) || process.env.PORT || 4173)
  createApp(process.env).listen(port,'127.0.0.1',()=>console.log('回访簿  http://127.0.0.1:'+port))
}
