import test from 'node:test'
import assert from 'node:assert/strict'
import {streamText} from '../src/stream.mjs'
import {guidance} from '../server/guide.mjs'
import {service} from '../server/handler.mjs'
test('preserve numeric tokens, whitespace and zero without duplicating text', async()=>{
 const events=[{response:'map'},{response:1000,choices:[{delta:{content:' 1000'}}]},{response:' / '},{response:0}]
 const r=new Response(events.map(e=>'data: '+JSON.stringify(e)+'\n\n').join('')+'data: [DONE]\n',{headers:{'Content-Type':'text/event-stream'}})
 assert.equal(await streamText(r,()=>{}),'map 1000 / 0')
})
for(const [topic,pattern] of [['SuiteQL',/5,000/],['afterSubmit',/read-only/],['journal entry',/does NOT/],['RESTlet',/authentication/],['N\/llm',/response.text/],['governance',/1,000/],['ResultSet',/4,000/]]){
 test('reviewed fallback: '+topic,()=>assert.match(guidance(topic).map(x=>x.text).join(' '),pattern))
}
test('follow-up retains matching guidance',()=>assert.ok(guidance('Why?', 'beforeSubmit').length))
test('reject unrelated origins',async()=>assert.equal((await service([],[])(new Request('https://example.org/api/chat',{method:'POST',headers:{origin:'https://example.net'}}),{})).status,403))
