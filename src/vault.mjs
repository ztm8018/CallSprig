// Windows Data Protection API, CurrentUser scope. Secrets never enter command-line arguments.
import {spawn} from 'node:child_process'
import {join} from 'node:path'
import {mkdir,writeFile,readFile,rename,unlink} from 'node:fs/promises'
import {validKey} from './analyze.mjs'

function transform(value,protect){
 const code="$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Security; $s=[Console]::In.ReadToEnd();"+
  (protect?"$b=[Text.Encoding]::UTF8.GetBytes($s); $r=[Security.Cryptography.ProtectedData]::Protect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Write([Convert]::ToBase64String($r))":
   "$b=[Convert]::FromBase64String($s); $r=[Security.Cryptography.ProtectedData]::Unprotect($b,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Write([Text.Encoding]::UTF8.GetString($r))")
 return new Promise((resolve,reject)=>{
  const fail=()=>reject(Error('Windows 密钥保护不可用'))
  const child=spawn(join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),['-NoProfile','-NonInteractive','-Command',code],{windowsHide:true,stdio:['pipe','pipe','ignore'],timeout:10000})
  let out=''
  child.stdout.on('data',b=>{out+=b});child.stdin.on('error',fail);child.on('error',fail)
  child.on('close',n=>n===0&&out?resolve(out):fail())
  child.stdin.end(value)
 })
}
export function winVault(dir=process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'HuifangAI','private')){
 if(process.platform!=='win32'||!dir)return null
 const file=join(dir,'model.dpapi')
 let cache,raw=''
 return {
  async get(){
   let blob
   try{blob=await readFile(file,'utf8')}catch(e){if(e.code!=='ENOENT')throw e;cache=undefined;raw='';return}
   if(raw!==blob||!cache){
    const value=await transform(blob,false)
    if(!validKey(value))throw Error('无效的密钥文件')
    cache=value;raw=blob
   }
   return cache
  },
  async put(key){
   if(!validKey(key))throw Error('密钥格式错误')
   const blob=await transform(key,true)
   await mkdir(dir,{recursive:true})
   const tmp=file+'.'+process.pid+'.tmp'
   await writeFile(tmp,blob,{encoding:'utf8',mode:0o600})
   await rename(tmp,file)
   cache=key;raw=blob
  },
  async clear(){
   try{await unlink(file)}catch(e){if(e.code!=='ENOENT')throw e}
   cache=undefined;raw=''
  }
 }
}
