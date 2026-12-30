import {issues as apiIssues} from "./validation.mjs"
import {parse} from 'acorn'
const entries={
 UserEventScript:['beforeLoad','beforeSubmit','afterSubmit'],
 ScheduledScript:['execute'], Suitelet:['onRequest'],
 Restlet:['get','post','put','delete'],
 MapReduceScript:['getInputData','map','reduce','summarize']
}
export function review(code,fragment=false){
 let tree
 try {tree=parse(code,{ecmaVersion:2022})}
 catch {return ['JavaScript syntax error']}
 const issues=apiIssues(code)
 if(/runtime\.EnvType\s*[!=]=/.test(code))issues.push('Compare runtime.envType with runtime.EnvType.SANDBOX, not the enum itself')
 if(fragment)return issues
 const type=code.match(/@NScriptType\s+(\w+)/)?.[1]
 if(!/@NApiVersion\s+2\.1\b/.test(code)||!type)issues.push('Check @NApiVersion 2.1 and @NScriptType')
 const def=tree.body.find(x=>x.expression?.callee?.name==='define')?.expression
 const factory=def?.arguments.at(-1)
 if(!factory?.params)return [...issues,'Expected a define factory']
 const deps=def.arguments.find(x=>x.type==='ArrayExpression')?.elements.map(x=>x.value)||[]
 const names=factory.params.map(x=>x.name)
 if(names.length>deps.length)issues.push('Missing dependencies')
 for(const [name,method] of [['error','create'],['llm','generateText'],['query','runSuiteQL'],['record','load'],['runtime','getCurrentScript']]){
  if(new RegExp('\\b'+name+'\\s*\\.\\s*'+method+'\\s*\\(').test(code)&&deps[names.indexOf(name)]!=='N/'+name)issues.push('Check N/'+name+' import and argument order')
 }
 const body=Array.isArray(factory.body?.body)?factory.body.body:[]
 const ret=body.find(x=>x.type==='ReturnStatement')?.argument??factory.body
 const props=ret.properties||[]
 const keys=props.map(x=>x.key?.name??x.key?.value)
 const required=Object.hasOwn(entries,type)?entries[type]:null
 if(required&&!keys.some(k=>required.includes(k)))issues.push('Export a supported entry point: '+required.join(', '))
 if(type==='MapReduceScript'&&(!keys.includes('getInputData')||!keys.some(k=>['map','reduce'].includes(k))))issues.push('Export getInputData and map or reduce')
 if(type==='ScheduledScript'&&body.some(x=>x.expression?.type==='CallExpression'))issues.push('Avoid calling functions at module load')
 if(/\b(?:saveAllRecords|throwError|autopilotDeploy)\s*\(/.test(code))issues.push('Unverified API name')
 if(/\bmodelFamily\s*:\s*['"]/.test(code))issues.push('Omit modelFamily or use llm.ModelFamily constants')
 if(/\bnlapi\w+\s*\(/i.test(code))issues.push('Remove SuiteScript 1.0 nlapi calls. Use N/runtime or leave sandbox checks in the test instructions')
 if(/\bLIMIT\s+\d+/i.test(code))issues.push('Use SuiteQL SELECT TOP n rather than LIMIT')
 if(type==='UserEventScript'&&/\b\w+\.(?:response|ResponseType)\b/.test(code))issues.push('No response object in user events. Reject invalid input by throwing an N/error error')
 if(/\bgetRemainingUsageUnits\s*\(/.test(code))issues.push('Use runtime.getCurrentScript().getRemainingUsage()')
 if(/(?:scriptContext|context|ctx)[.]getRemainingUsage/i.test(code))issues.push('Read usage via N/runtime runtime.getCurrentScript().getRemainingUsage()')
 if(/(?:^|[;{}\n])\s*error\.create\s*\(/m.test(code))issues.push('Throw the result with throw error.create(...). Creating the error alone does not block saving')
 if(/(?:SELECT|WHERE)[^;]*\$\{/i.test(code))issues.push('Use a ? SQL placeholder and params array instead of interpolation')
 if(/runSuiteQL\s*\(/.test(code)&&/\w+\.each\s*\(/.test(code)&&!code.includes('N/search'))issues.push('Use query.runSuiteQL({...}).asMappedResults() and array.map(row=>row.id). ResultSet.each is for N/search')
 return issues
}
export function inspect(answer,question=""){
 const blocks=[...answer.matchAll(/```(?:javascript|js|suitescript)?[ \t]*\r?\n([\s\S]*?)```/gi)]
 if(!blocks.length)return ['Missing complete fenced script']
 const issues=blocks.flatMap((m,i)=>review(m[1],i>0&&!/@NScriptType|define\s*\(/.test(m[1])))
 if(/bound|bind parameter/i.test(question)&&/suiteql/i.test(question)&&!blocks.some(m=>m[1].includes('?')&&/params/.test(m[1])))issues.push('Use a bound SuiteQL parameter with ? and params')
 return [...new Set(issues)]
}
export async function developerAnswer(generate,messages){
 let result=await generate(messages)
 let issues=inspect(result,messages.at(-1)?.content)
 if(issues.length){
  result=await generate([...messages,{role:'assistant',content:result},{role:'user',content:'Correct this script and return the entire answer again. Static checks: '+issues.join('; ')}])
  issues=inspect(result,messages.at(-1)?.content)
 }
 if(issues.some(x=>x.includes("exact SuiteScript")))return "**Static check warning** — Unverified API in the generated example. Code withheld. Check the Oracle API reference.";
 const note=issues.length?'**Static check warning** — '+issues.join('; ')+'. Do not deploy this example.':'**Static review only** — Test in a NetSuite sandbox before use.'
 return note+'\n\n'+result
}
