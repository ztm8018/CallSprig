const result=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}})
export const validKey=key=>typeof key==='string'&&/^sk-[a-zA-Z0-9_-]{12,250}$/.test(key)
export async function checkDeepSeek(key,transport=fetch){
 if(!validKey(key))return result({error:'请粘贴完整的 DeepSeek API Key。'},400)
 try{
  const r=await transport('https://api.deepseek.com/models',{redirect:'error',headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(12000)})
  if(!r.ok)return result({error:({401:'密钥无效，请重新复制。',403:'当前账户没有访问权限。',402:'账户余额不足。',429:'请求较多，请稍后重试。'})[r.status]||'DeepSeek 暂时无法验证密钥。'},r.status)
  const list=(await r.json()).data
  if(!Array.isArray(list)||!list.some(m=>m.id==='deepseek-flash'))return result({error:'模型列表中未找到 DeepSeek Flash，请检查账户权限。'},403)
  return result({verified:true})
 }catch{return result({error:'本机无法连接 DeepSeek，请检查网络后重试。'},502)}
}
export async function analyze(x,env,guide,transport=fetch){
 if(typeof x?.text!=='string'||!x.text.trim()||x.text.length>30000||typeof x.customer!=='string'||x.customer.length>60||!x.customer)return result({error:'请核对通话与客户标签'},400)
 const required=["intent", "profile", "needs", "metrics", "offer", "discount", "competitor", "budget", "conditions", "people", "risks", "action", "limits", "evidence", "paused"]
 if(x.provider==='deepseek'){
 if(x.apiKey===undefined)x.apiKey=env.DEEPSEEK_API_KEY
 if(!validKey(x.apiKey))return result({error:'请填写有效的 DeepSeek 密钥。'},400)
 try{
 const body={model:'deepseek-flash',thinking:{type:'disabled'},response_format:{type:'json_object'},stream:false,max_tokens:5100,messages:[{role:'system',content:guide},{role:'user',content:JSON.stringify({customer:x.customer,text:x.text})}]}
 const r=await transport('https://api.deepseek.com/chat/completions',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+x.apiKey,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(48000)})
 if(!r.ok)return result({error:({401:'DeepSeek 密钥无效，请重新填写。',402:'DeepSeek 余额不足。',429:'DeepSeek 请求过于频繁，请稍后再试。',403:'DeepSeek 拒绝了访问，请检查权限。'})[r.status]||'DeepSeek 暂未完成分析，请稍后重试。'},r.status)
 const out=JSON.parse((await r.json()).choices[0].message.content)
 if(!required.slice(0,-1).every(k=>typeof out[k]==='string'&&out[k].trim()&&!out[k].includes(x.apiKey))||typeof out.paused!=='boolean')throw Error()
 const nested=['branches','plan'].filter(k=>Array.isArray(out[k])&&JSON.stringify(out[k]).length<=19000&&!JSON.stringify(out[k]).includes(x.apiKey))
 return result(Object.fromEntries([...required,...nested,...['money','tasks','schedule','steps','calculations','alias'].filter(k=>typeof out[k]==='string'&&out[k].length<4000&&!out[k].includes(x.apiKey)),...(typeof out.overview==='string'&&out.overview.length<=300&&!out.overview.includes(x.apiKey)?['overview']:[])].map(k=>[k,out[k]])))
 }catch{return result({error:'DeepSeek 超时或未返回完整结构，请重试。'},502)}
 }
 if(x.provider&&x.provider!=='openai'||x.apiKey)return result({error:'模型选择无效'},400)
 if(!env.OPENAI_API_KEY)return result({error:'尚未配置接口，可手动导入。'},503)

 required.push("overview","money","tasks","schedule","steps","calculations","alias")
 const schema={type:'object',additionalProperties:false,required,properties:Object.fromEntries(required.map(k=>[k,{type:k==='paused'?'boolean':'string'}]))}
 try{
 for(const [key,fields] of Object.entries({plan:['time','channel','action','trigger'],branches:['question','yes','no']})){
 schema.required.push(key)
 schema.properties[key]={type:'array',items:{type:'object',additionalProperties:false,required:fields,properties:Object.fromEntries(fields.map(k=>[k,{type:'string'}]))}}
 }
 const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-5.4-mini',store:false,instructions:guide,input:JSON.stringify({customer:x.customer,text:x.text}),text:{format:{type:'json_schema',name:'call_review',strict:true,schema}},max_output_tokens:5100}),signal:AbortSignal.timeout(48000)})
 if(r.status===429){
 const info=(await r.json().catch(()=>null))?.error
 const messages={insufficient_quota:'API 可用额度不足，请检查 API 账单与使用上限。',credit_balance_exhausted:'API 余额已用完，请检查 API 账单。',organization_spend_limit_exceeded:'组织已达 API 支出上限。',project_spend_limit_exceeded:'项目已达 API 支出上限。',api_key_spend_limit_exceeded:'密钥已达 API 支出上限。',rate_limit_exceeded:'请求暂时受限，请稍后重试。'}
 const code=[info?.code,info?.type].find(k=>typeof k==='string'&&Object.hasOwn(messages,k))
 return result({error:messages[code]||'请求受限，请检查 API 用量与速率限制。',code:code||'unknown_limit'},429)
 }
 if(!r.ok)return result({error:'模型接口不可用，请检查配置。'},502)
 const data=await r.json()
 const answer=data.output.flatMap(o=>o.content||[]).find(c=>c.type==='output_text')
 return result(JSON.parse(answer.text))
 }catch{return result({error:'模型未返回完整结果，请稍后重试。'},502)}
}
