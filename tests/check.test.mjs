import test from 'node:test'
import assert from 'node:assert/strict'
import {review,developerAnswer,inspect} from '../server/check.mjs'
const sample=(type,body)=>'/** @NApiVersion 2.1\n * @NScriptType '+type+'\n */\ndefine([],function(){'+body+'});'
test('wrong Suitelet entry',()=>assert.ok(review(sample('Suitelet','return {doGet(){}}')).length))
test('missing dependency',()=>assert.ok(review(sample('UserEventScript','return {beforeSubmit(){throw error.create({})}}')).length))
test('reject module-load execution',()=>assert.ok(review(sample('ScheduledScript','execute();')).length))
test('accept named export',()=>assert.deepEqual(review(sample('Suitelet','function doGet(){} return {onRequest:doGet}')),[]))
test('malformed JS',()=>assert.ok(review('define(').length))
test('cap automatic retries and warn',async()=>{
 let n=0
 const out=await developerAnswer(async()=>{n++;return 'broken'},[])
 assert.equal(n,2);assert.match(out,/warning/)
})

test('API compatibility 0',()=>assert.ok(review(sample('UserEventScript','context.response={};return {beforeSubmit(){},execute(){},onRequest(){}}')).length))
test('API compatibility 1',()=>assert.ok(review(sample('ScheduledScript','const opts={modelFamily:"unverified"};return {beforeSubmit(){},execute(){},onRequest(){}}')).length))
test('API compatibility 2',()=>assert.ok(review(sample('Suitelet','const q="SELECT id FROM customer LIMIT 5";return {beforeSubmit(){},execute(){},onRequest(){}}')).length))
test('API compatibility 3',()=>assert.ok(review(sample('Suitelet','const ctx=nlapiGetContext();return {beforeSubmit(){},execute(){},onRequest(){}}')).length))

test('usage belongs to runtime script',()=>assert.ok(review(sample('ScheduledScript','return {execute(ctx){ctx.getRemainingUsage()}}')).length))

test('unthrown errors',()=>assert.ok(review(sample('UserEventScript','return {beforeSubmit(){error.create({})}}')).some(x=>x.includes('Throw'))))
test('check request for bound parameters',()=>assert.ok(inspect('\x60\x60\x60js\n'+sample('Suitelet','return {onRequest(){}}')+'\n\x60\x60\x60','SuiteQL with bound id').some(x=>x.includes('bound'))))

test('avoid mixing search and query results',()=>assert.ok(review(sample('Suitelet','return {onRequest(){const rows=q.runSuiteQL({});rows.each(fn)}}')).length))

test('secondary snippets need no script header but must check environment correctly',()=>{
 const prefix='\x60\x60\x60js\n'+sample('Suitelet','return {onRequest(){}}')+'\n\x60\x60\x60\n\x60\x60\x60js\n'
 const suffix='\n\x60\x60\x60'
 assert.deepEqual(inspect(prefix+'log.debug("test", 1)'+suffix),[])
 assert.equal(inspect(prefix+'if(runtime.EnvType=="SANDBOX"){}'+suffix).length,1)
})
