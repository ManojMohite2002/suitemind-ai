import test from 'node:test'
import assert from 'node:assert/strict'
import {service} from '../server/handler.mjs'
import {streamText} from '../src/stream.mjs'
const send=q=>service([],[],async()=> 'test')(new Request('https://example.org/api/chat',{method:'POST',headers:{origin:'https://example.org','Content-Type':'application/json'},body:JSON.stringify({q,lang:'en',mode:'Detailed'})}),{LIMIT:{limit:()=>({success:true})},AI:{run:()=>new Response('data: {"response":"hello"}\n\ndata: [DONE]\n').body}})
test('sensitive text blocked',async()=>assert.equal((await send('token=secret')).status,422))
test('stream and references',async()=>{let r=await send('What is SuiteQL?');assert.equal(await streamText(r,()=>{}),'hello');assert.match(r.headers.get('X-Reading'),/SuiteQL/)})
