const ts=require('typescript'),assert=require('node:assert/strict'),fs=require('node:fs')
let count=0
const m={}
const source=fs.readFileSync(__dirname+'/../src/lib/api.ts','utf8')
new Function('exports','fetch','document',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,async(path)=>{
if(path.endsWith('/refresh')){count++;await new Promise(r=>setTimeout(r,20));return new Response('{}')}
return count?new Response('{"ok":true}'):new Response('',{status:401})
},{cookie:'csrf_token=test'})
Promise.all(Array.from({length:10},()=>m.apiFetch('/profile'))).then(rows=>{assert.equal(count,1);assert(rows.every(r=>r.ok));console.log('10 concurrent reads, 1 refresh, 10 successful retries')})
