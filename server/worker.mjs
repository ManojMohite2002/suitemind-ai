import {service} from './handler.mjs'
import catalog from '../src/lessons.json'
import notes from './notes.json'
const chat=service(catalog,notes)
const pages='https://manojmohite2002.github.io'
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname!=='/api/chat')return new Response('Not found',{status:404})
 if(req.headers.get('origin')!==pages)return chat(req,env)
 const cors={'Access-Control-Allow-Origin':pages,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Expose-Headers':'X-Reading','Vary':'Origin'}
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
 const result=await chat(req,env)
 const headers=new Headers(result.headers)
 for(const [key,value] of Object.entries(cors))headers.set(key,value)
 return new Response(result.body,{status:result.status,headers})
}}
