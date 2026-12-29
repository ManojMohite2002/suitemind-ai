// Opt-in live test. Uses Workers AI allowance. Output stays local.
import fs from 'node:fs'
import { streamText } from '../src/stream.mjs'
const cases=JSON.parse(fs.readFileSync(new URL(process.argv.includes('--phase12')?'./phase12.json':'./questions.json', import.meta.url),'utf8'))
const origin='https://suitemind-ai.maheshmohite6520.workers.dev'
const dir='.audit/'+Date.now()
fs.mkdirSync(dir,{recursive:true})
console.log('Saving synthetic responses under',dir)
let previous
for(const {n,q,mode,lang,follow} of cases){
 const history=follow && previous?.a ? [{q:previous.q.slice(0,500),a:previous.a.slice(0,1100)}] : []
 const start=Date.now()
 const row={n,q,mode,lang,history}
 try {
  const r=await fetch(origin+'/api/chat',{
   method:'POST',headers:{origin,'Content-Type':'application/json'},
   body:JSON.stringify({q,mode,lang,history}),signal:AbortSignal.timeout(50000)
  })
  row.status=r.status
  row.refs=JSON.parse(decodeURIComponent(r.headers.get('X-Reading')||'[]'))
  row.a=await streamText(r,a=>{ if(a.trim())row.first??=Date.now()-start })
 } catch(e){row.error=e.message}
 row.ms=Date.now()-start
 fs.writeFileSync(dir+'/'+n+'.json',JSON.stringify(row,null,2))
 console.log(n,row.status,row.ms+'ms',row.error||'')
 if(row.error){process.exitCode=1;break}
 previous=row
 if(n<cases.length)await new Promise(resolve=>setTimeout(resolve,Math.max(11000-row.ms,1000)))
}
