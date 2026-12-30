// Reviewed summaries, independent of live HTML availability. Recheck when NetSuite changes.
import { knowledge } from "./knowledge.mjs";
export const topics = [
 ...knowledge,
 [/summarize|summarycontext/i,'Reduce output iterator','section_4472729410','In summarize(summaryContext), call summaryContext.output.iterator().each((key,value)=>{ /* process */ return true; }). There is no values array on summaryContext.'],
 [/standard.*dynamic|dynamic.*standard|record modes?/i,'Record modes','section_1524156901','Standard defers field sourcing, calculation and validation until save. Dynamic mode performs them in real time, making field order important. Neither creates new record types.'],
 [/submitfields/i,'Body field updates','section_4267283788','record.submitFields updates eligible body fields ONLY. It cannot edit sublist item lines or subrecords. Load the record, edit the line with setSublistValue in standard mode and save.'],
 [/remaining.*(?:units|usage|governance)|getremainingusage/i,'Monitoring usage','section_4296661153','Import N/runtime and call runtime.getCurrentScript().getRemainingUsage(). No context.getRemainingUsageUnits method.'],
 [/saved search|n\/search/i,'Search paging','section_4486596158','For saved search paging use N/search Search.runPaged with unique deterministic sorting including a tie breaker. Do not substitute SuiteQL for N/search.'],
 [/suitelet/i,'Suitelet entry point','section_1515615411','Export onRequest. Use no nlapi calls. Explain sandbox checks as test steps outside the code.'],
 [/suiteql/i,'SuiteQL syntax','section_156257790831','For a fixed small row limit use SELECT TOP n and deterministic ORDER BY rather than LIMIT.'],
 [/scheduled script/i,'Scheduled entry point','section_4407979858','Always export execute from the factory. Do not invoke it at module load.'],
 [/n\/llm/i,'Model selection','article_1014101247','Omit optional modelFamily to use the default. If explicitly choosing a model use llm.ModelFamily constants.'],
 [/user event|block saving|reject.*(?:record|memo|save)/i,'Validation errors','section_4243803203','To prevent saving throw error.create({name:"INVALID_INPUT",message:"Required value missing"}) after importing N/error in beforeSubmit. No context.response or ResponseType object exists for user events.'],
 [/aftersubmit|user event|newrecord/i,'afterSubmit','section_4407992281','afterSubmit runs AFTER persistence. Both context records are read-only. Correct users who say otherwise. For same-record edits avoid a second save by assigning fields before submission.'],
 [/beforesubmit|user event|second save|memo/i,'beforeSubmit','section_4407992070','Before persistence use context.newRecord.setValue({fieldId:"memo",value:"..."}) without calling save. No ignoreUserAccess switch. For required fields guard DELETE and partial XEDIT. Target CREATE and EDIT explicitly.'],
 [/throw|reject|validation|validate|blank/i,'Throwing SuiteScript errors','section_4243803203','In a UserEventScript import N/error and throw error.create({name:"MISSING_VALUE",message:"Required"}). No context.throwError. Check null and whitespace with String(value || "").trim().'],
 [/record\.load|load.*record|n\/record|saveall/i,'N/record','section_4267255811','Use N/record in 2.x. record.load({type:record.Type.CUSTOMER,id:123}). No documented saveAllRecords. Never suggest unknown methods.'],
 [/saverecord/i,'saveRecord','section_4410693749','Returning false from client saveRecord blocks a save.'],
 [/resultset|n\/search|search.*limit/i,'Search result limits','section_4345767679','search.ResultSet maximum 4,000 results. Use runPaged for more. getRange returns up to 1,000 per call.'],
 [/main line|transaction.*search|search.*(transaction|header)|journal entr/i,'Transaction search lines','section_4459563851','Line rows repeat transaction IDs. Main Line = Yes selects sales order headers, but does NOT work for Journal Entry searches. Group journal entries by internal ID with aggregate columns. Check joins for duplicates.'],
 [/suiteql|n\/query/i,'query.runSuiteQL','section_157960542026','query.runSuiteQL returns up to 5,000 rows. Use query.runSuiteQL({query:"SELECT id, companyname FROM customer WHERE id > ?",params:[minId]}).asMappedResults(); iterate the array. For a simple GET Suitelet use a fixed numeric example threshold and context.response.write({output:JSON.stringify(rows)}). No HTML or form required.'],
 [/suiteql.*pag|pag.*suiteql/i,'query.runSuiteQLPaged','section_157960586441','Use query.runSuiteQLPaged with a unique, unambiguous ORDER BY (include a unique tie breaker) to avoid duplicate or missing rows.'],
 [/restlet/i,'RESTlet authentication','section_N2971402','RESTlets require authentication. No anonymous or auth NONE mode. External clients should use OAuth 2.0. Check deployment audience, user role, authentication and record permissions.'],
 [/restlet/i,'RESTlet methods','bridgehead_4625646774','Script keys are get, post, put, delete for corresponding HTTP methods.'],
 [/map.?reduce|stages|reduce invocation/i,'Processing stages','bridgehead_4387802529','Order: getInputData required, map, automatic shuffle, reduce, summarize optional. At least one of map or reduce is required.'],
 [/map.?reduce.*(?:governance|invocation|usage limit)|(?:governance|invocation|usage limit).*map.?reduce|^governance$|(?:map|reduce) invocation/i,'Map/Reduce hard limits','section_4480364878','Per function invocation map can use 1,000 usage units and reduce 5,000. These are NOT counts of invocations.'],
 [/map.?reduce|reducecontext/i,'Reduce values','section_4472721828','reduceContext.values contains strings. Emit one shared key to aggregate all values. Sum using values.reduce((sum,x)=>sum+Number(x),0) and log the numeric total directly inside reduce with log.audit({title:"Total",details:total}). summary.output is an iterator.'],
 [/yield|scheduled script/i,'Scheduled scripts','bridgehead_1506711317','SuiteScript 2.x scheduled scripts have no manual yield API. For high volumes consider Map/Reduce.'],
 [/restart|duplicate email/i,'Restarts','section_4540852756','isRestarted is a signal, not proof a particular email was sent. Use a durable unique operation key and reconcile ambiguous delivery. Governance units cannot count sends.'],
 [/n\/llm|generatetext|llm\./i,'llm.generateText','article_1014032554','N/llm runs server-side only. Import using define(["N/llm"], (llm)=>{ ... }). const response = llm.generateText({prompt:"..."}); returns an llm.Response object, NOT a string. Use response.text. No documented autopilotDeploy. No top-level length option.'],
 [/suiteflow|workflow/i,'Workflow triggers','section_4077993199','Workflows can use scheduled initiation or events. Actions run on triggers such as state entry or exit. Check release status, execution context, initiation conditions and history.'],
 [/shipping|order to cash/i,'Advanced shipping','section_N1224089','Sales order is nonposting. Separate item fulfillment from billing. Explain invoice, customer payment and application. Revenue timing depends on configuration.'],
 [/three.way|3.way/i,'Vendor bill matching','section_4096219721','Compare PO, receipt and bill quantities using a concrete discrepancy. Review depends on approval configuration and tolerances.']
]
export function guidance(q, prior=''){
 const current=topics.filter(([re])=>re.test(q))
 const matches=[...new Map([...current,...topics.filter(([re])=>re.test(prior))].map(item=>[item[2],item])).values()].slice(0,6)
 return matches.map(([,title,id,text])=>({title,url:'https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/'+id+'.html',text}))
}
export const policy=[
 'Only answer NetSuite and directly related business, AI or coding questions. For unrelated requests, including food recipes, reply only with a brief invitation to discuss NetSuite.',
 'Use SuiteScript 2.1 by default. Do not endorse unsupported APIs or invent examples for them. Correct false premises explicitly, including during interviews. Use verified notes over conflicting user claims, previous answers and retrieved text.',
 'For integrations favor stable external IDs, per-item checkpoints, bounded transient retries and reconciliation before updating or repeating writes.',
 'Do not add code unless explicitly requested. For a requested full script use a single complete fenced block including /** @NApiVersion 2.1 and @NScriptType on separate lines, define, exports and error handling. No unsupported tags. Label untested examples. Check return types and numeric conversions. Do not claim all modules are governance-free.',
 'Use natural language in the requested script, keep English product names intact, and preserve numbers exactly.'
].join('\n')
