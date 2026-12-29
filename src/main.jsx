import React,{useState as state,useRef,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import gfm from 'remark-gfm'
import hl from 'highlight.js/lib/core'
import js from 'highlight.js/lib/languages/javascript'
import sql from 'highlight.js/lib/languages/sql'
import 'highlight.js/styles/github-dark.css'
import {ArrowUp,ArrowUpRight,Plus,Menu,Moon,Sun,BookOpen,Code2,Bug,MessagesSquare,Square,Library,Printer,Download,Trash2,RefreshCw,Copy,X} from 'lucide-react'
import lessons from './lessons.json'
import {streamText} from './stream.mjs'
import '@fontsource-variable/manrope'
import '@fontsource-variable/source-serif-4'
import './style.css'
hl.registerLanguage('javascript',js);hl.registerLanguage('sql',sql)
const prompts=[[BookOpen,'Tutorial','Walk me through order to cash with a real example.'],[Code2,'Developer','Write a SuiteScript 2.1 User Event to validate a sales order.'],[Bug,'Debug','Why is my saved search returning duplicate transactions?'],[MessagesSquare,'Interview','Quiz me on Map/Reduce scripts and governance.']]
function Clip({value}){
 const [label,set]=state('Copy')
 return <button onClick={async()=>{try{await navigator.clipboard.writeText(value);set('Copied')}catch{set('Select text manually')}setTimeout(()=>set('Copy'),1800)}}><Copy/>{label}</button>
}
function Block({children}){
 const value=String(children.props.children),lang=children.props.className?.slice(9)
 return <section><Clip value={value}/><pre>{hl.getLanguage(lang||'')?<code dangerouslySetInnerHTML={{__html:hl.highlight(value,{language:lang}).value}}/>:value}</pre></section>
}
const components={pre:Block,img:()=>null,a:({children})=>children}
function App(){
 const [turns,set]=state([]),[mode,M]=state('Detailed'),[lang,L]=state('en'),[dark,D]=state(false),[open,O]=state(false),[busy,B]=state(false),[input,I]=state(''),[filter,F]=state(''),[saved,S]=state(()=>{try{return JSON.parse(localStorage.suiteChats)||[]}catch{return []}}),[id,J]=state(Date.now),[keep,K]=state(false)
 const ctrl=useRef(),lib=useRef(),panel=useRef()
 function save(list){try{localStorage.suiteChats=JSON.stringify(list);S(list)}catch{K(false);alert('Browser storage unavailable. Download your chat to keep it.')}}
 function switchTo(c){if(busy)return;J(c?.id||Date.now());set(c?.turns||[]);K(!!c);I('');O(false)}
 useEffect(()=>{if(keep&&!busy&&turns.length)save([{id,turns},...saved.filter(c=>c.id!==id)].slice(0,15))},[turns,busy,keep])
 async function ask(question=input,m=mode,base=turns){
 const q=question.trim();if(busy||!q)return
 M(m);I('');B(true);O(false)
 const t={q,a:'',refs:[],m},update=()=>set([...base,{...t}]);update()
 requestAnimationFrame(()=>panel.current.lastElementChild?.scrollIntoView())
 ctrl.current=new AbortController()
 try{
 const history=base.filter(x=>!x.error).slice(-3).map(x=>({q:x.q.slice(0,500),a:x.a.slice(0,1100)}))
 const r=await fetch(import.meta.env.BASE_URL === '/suitemind-ai/' ? 'https://suitemind-ai.maheshmohite6520.workers.dev/api/chat' : '/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q,mode:m,lang,history}),signal:ctrl.current.signal})
 if(!r.ok){t.error=({422:'Remove personal data, credentials or long identifiers and try again.',429:'Please wait a minute before trying again.',413:'Shorten your question or start a new chat.'})[r.status];throw Error()}
 t.refs=JSON.parse(decodeURIComponent(r.headers.get('X-Reading')||'[]'))
 t.a=await streamText(r,a=>{t.a=a;update()})
 }catch(e){t.error=t.error||(e.name==='AbortError'?'Stopped.':'Answer unavailable. Please retry later or browse the lessons.')}
 finally{update();B(false)}
 }
 function download(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([turns.map(t=>'## '+t.q+'\n\n'+t.a+'\n\n'+(t.error||'')+'\n'+t.refs.map(r=>r.url).join('\n')).join('\n\n')]));a.download='SuiteMind.md';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 return <div className={'app '+(dark?'dark ':'')+(open?'open':'')}>
 {open&&<button className="veil" aria-label="Close menu" onClick={()=>O(false)}/>}
 <aside><strong><img src={import.meta.env.BASE_URL+"mark.svg"}/>SuiteMind AI</strong>
 <button className="new" disabled={busy} onClick={()=>switchTo()}><Plus/>New chat</button>
 <small>SAVED ON THIS DEVICE</small><nav>{saved.length===0&&'No saved chats yet.'}{saved.map(c=><div key={c.id}><button disabled={busy} onClick={()=>switchTo(c)}><span>{c.turns[0].q}</span></button><button title="Delete saved chat" onClick={()=>{if(id===c.id)K(false);save(saved.filter(x=>x!==c))}}><Trash2/></button></div>)}</nav>
 <label><input type="checkbox" checked={keep} onChange={e=>{K(e.target.checked);if(!e.target.checked)save(saved.filter(x=>x.id!==id))}}/> Save this chat locally</label>
 <button onClick={()=>{O(false);lib.current.showModal()}}><Library/>35 learning notes</button>
 <a href="https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/" target="_blank" rel="noreferrer">Oracle Help Center <ArrowUpRight/></a>
 <a href="https://manojmohite2002.github.io/mahesh-portfolio/">Back to portfolio <ArrowUpRight/></a></aside>
 <dialog ref={lib}><button onClick={()=>lib.current.close()} aria-label="Close"><X/></button><h2>NetSuite learning notes</h2><input placeholder="Find a topic" value={filter} onChange={e=>F(e.target.value)}/>{lessons.filter(l=>l.title.toLowerCase().includes(filter.toLowerCase())).map(l=><a key={l.week} target="_blank" rel="noreferrer" href={'https://github.com/ManojMohite2002/NetSuite-Learning/blob/main/'+l.path}>{l.week} · {l.title}<ArrowUpRight/></a>)}</dialog>
 <main><header><button className="mobile" onClick={()=>O(true)} aria-label="Menu"><Menu/></button><b>NetSuite assistant</b>
 {turns.length>0&&<><button title="Export Markdown" onClick={download}><Download/></button><button title="Print or save PDF" onClick={()=>window.print()}><Printer/></button></>}
 <select aria-label="Answer language" value={lang} onChange={e=>L(e.target.value)}><option value="en">English</option><option value="hi">हिन्दी</option><option value="mr">मराठी</option></select>
 <button title="Switch theme" onClick={()=>D(!dark)}>{dark?<Sun/>:<Moon/>}</button></header>
 <div className="scroll" ref={panel}>{!turns.length?<div className="home">
 <img src={import.meta.env.BASE_URL+"mark.svg"}/><h1>What would you like<br/>to <em>explore?</em></h1><p>Learn NetSuite, write SuiteScript or work through a problem.</p>
 <div className="grid">{prompts.map(([Icon,m,q])=><button key={m} onClick={()=>ask(q,m)}><strong><Icon/>{m}<ArrowUpRight/></strong>{q}</button>)}</div></div>:turns.map((t,i)=><article key={i}><h3>{t.q}</h3><strong><img src={import.meta.env.BASE_URL+"mark.svg"}/>SuiteMind · {t.m}</strong>
 <Markdown skipHtml remarkPlugins={[gfm]} components={components}>{t.a}</Markdown>
 {t.error&&<p role="alert">{t.error}</p>}{!t.a&&!t.error&&<p role="status">{t.m==='Developer'?'Preparing and checking your answer…':'Preparing your answer…'}</p>}
 {t.refs.map(r=><a key={r.url} href={r.url} target="_blank" rel="noreferrer">{r.kind} · {r.title} ↗</a>)}
 <div className="actions"><Clip value={t.a}/>{!busy&&i===turns.length-1&&<button onClick={()=>ask(t.q,mode,turns.slice(0,-1))}><RefreshCw/>Regenerate</button>}</div></article>)}</div>
 <footer><div className="box"><textarea aria-label="Question" maxLength={3000} placeholder="Ask anything about NetSuite…" value={input} onChange={e=>I(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();ask()}}}/>
 <div><select aria-label="Answer mode" value={mode} onChange={e=>M(e.target.value)}>{['Quick','Detailed','Tutorial','Developer','Debug','Interview'].map(m=><option key={m}>{m}</option>)}</select>
 <button title={busy?'Stop':'Send'} disabled={!busy&&!input.trim()} onClick={()=>busy?ctrl.current.abort():ask()}>{busy?<Square/>:<ArrowUp/>}</button></div></div>
 <p>Cloudflare AI receives your question and up to 3 prior exchanges. Omit private data. Verify answers.</p></footer></main></div>
}
createRoot(document.querySelector('#root')).render(<App/>)
