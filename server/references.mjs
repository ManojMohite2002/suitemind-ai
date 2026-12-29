import {weeks,retrieveNotes} from '../src/netsuite.mjs'
const docs='https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/'
export const pages=[
 [/map.?reduce|summarize|getinputdata/i,'Map/Reduce stages','bridgehead_4387802529'],
 [/suiteql|n\/query/i,'SuiteQL','section_156257770590'],
 [/user event|beforesubmit|aftersubmit|beforeload/i,'User event tutorial','section_1510274245'],
 [/governance|usage units/i,'Governance and limits','chapter_N3350651'],
 [/restlet/i,'Deploying a RESTlet','section_4618456517'],
 [/suitelet/i,'Suitelet scripts','section_4387799600'],
 [/n\/llm|llm module/i,'N/llm module','article_9123730083'],
 [/workflow|suiteflow/i,'Workflows','article_163830032280'],
 [/saved search|n\/search/i,'Reporting with saved searches','section_1533048850'],
 [/suitescript|client script|script types|script error/i,'SuiteScript overview','article_163726005075']
]
export function relevant(question,previous,catalog,notes){
 const hasTopic=weeks(question).length||pages.some(([p])=>p.test(question))
 const topic=hasTopic?question:question+' '+previous
 const official=pages.filter(([re])=>re.test(topic)).slice(0,2).map(([,title,id])=>({title,url:docs+id+'.html'}))
 const lessons=weeks(topic).flatMap(n=>catalog.filter(x=>Number(x.week)===n)).map(x=>({title:x.title,url:'https://github.com/ManojMohite2002/NetSuite-Learning/blob/main/'+x.path}))
 return {official,lessons,notes:retrieveNotes(topic,notes,previous)}
}
// Never fetch visitor-supplied URLs. Only curated Oracle references can be read.
export async function passage(source,report=()=>{}){
 try{
 if(!pages.some(([, ,id])=>source.url===docs+id+'.html'))return ''
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),5500)
 let r
 try{
  r=await fetch(source.url,{redirect:'manual',headers:{Accept:'text/html'},signal:controller.signal})
 }finally{clearTimeout(timer)}
 if(!r.ok){report('HTTP '+r.status);return ''}
 if(!r.headers.get('content-type')?.includes('text/html'))return ''
 let text=''
 const collect={text(t){if(text.length<1800)text+=t.text+(t.lastInTextNode?' ':'')}}
 const page=new HTMLRewriter().on('p',collect).on('li',collect).on('td',collect).transform(r)
 await page.arrayBuffer()
 if(text.length<100){report('no excerpt');return ''}
 if( /access denied|request rejected|enable cookies/i.test(text))return ''
 return text.trim().replace(/\s+/g,' ').slice(0,1400)
 }catch(e){report(e.name==='AbortError'?'timeout':'unavailable');return ''}
}
