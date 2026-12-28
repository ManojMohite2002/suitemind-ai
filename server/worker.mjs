import {service} from './handler.mjs'
import catalog from '../src/lessons.json'
import notes from './notes.json'
const chat=service(catalog,notes)
export default {fetch(req,env){return new URL(req.url).pathname==='/api/chat'?chat(req,env):new Response('Not found',{status:404})}}
