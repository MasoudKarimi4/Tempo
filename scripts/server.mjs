// Optional loopback server for browsers with local-file restrictions.
// Only two public, read-only Chess.com archive routes are permitted.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const app = new URL('../Tempo.html',import.meta.url)
const origin = 'http://127.0.0.1:4391'
const allowed = /^\/pub\/player\/[a-zA-Z0-9_-]{2,30}\/games\/(?:archives|20\d{2}\/(?:0[1-9]|1[0-2]))$/
let pending=Promise.resolve()
export async function handle(req,res,lookup=fetch) {
  const send=(status,body,mime='text/plain')=>{
    res.writeHead(status,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'})
    res.end(body)
  }
  if(req.method!=='GET')return send(405,'GET only')
  if(req.headers.host!=='127.0.0.1:4391' || req.headers.origin && req.headers.origin!==origin) return send(403,'Local use only')
  if(req.url==='/' || req.url==='/Tempo.html') {
    try {
      return send(200,readFileSync(app,'utf8').replace('<html lang="en">','<html lang="en" data-archive="local">'),'text/html')
    } catch {return send(500,'Run node scripts/build.mjs first.')}
  }
  if(!allowed.test(req.url))return send(404,'Unknown route')
  const request=async()=>{
    try {
      const result=await lookup('https://api.chess.com'+req.url,{redirect:'error',signal:AbortSignal.timeout(25000),
        headers:{Accept:'application/json','User-Agent':'TempoLocalChessReview/1.0 (public game archive reader)'}})
      if (!result.ok)return send(result.status,'Archive unavailable')
      return send(200,JSON.stringify(await result.json()),'application/json')
    } catch {return send(502,'Chess.com is unavailable.')}
  }
  pending=pending.then(request,request)
  return pending
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const server=createServer((req,res)=>handle(req,res))
  server.on('error',e=>{console.error('Could not open Tempo on port 4391.',e.message);process.exitCode=1})
  server.listen(4391,'127.0.0.1',()=>console.log('Open '+origin+' in your browser. Press Ctrl+C to stop.'))
}
