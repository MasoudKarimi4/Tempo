import {test} from 'node:test'
import assert from 'node:assert/strict'
import {handle} from '../scripts/server.mjs'
const host='127.0.0.1:4391'
async function check(url,overrides={}) {
  const res={writeHead(code){this.status=code},end(data){this.body=data}}
  await handle({method:'GET',headers:{host},url,...overrides},res,async requested=>{
    assert.equal(requested,'https://api.chess.com'+url)
    return {ok:true,json:async()=>({games:[]})}
  })
  return res
}
test('local server marks the build for same-origin imports and allows username/month requests',async()=>{
  assert.match((await check('/')).body,/data-archive="local"/)
  assert.equal((await check('/pub/player/alice/games/archives')).status,200)
  assert.equal((await check('/pub/player/a_2/games/2026/01')).body,'{"games":[]}')
})
test('local server rejects other resources, methods and hosts',async()=>{
  for(const path of ['/src/ui.mjs','/pub/player/../games/archives','/pub/player/alice/games/2026/13','/pub/player/a_2/games/archives?other=1']) {
    assert.equal((await check(path)).status,404)
  }
  assert.equal((await check('/',{method:'POST'})).status,405)
  assert.equal((await check('/',{headers:{host:'example.com'}})).status,403)
  assert.equal((await check('/',{headers:{host,origin:'https://example.com'}})).status,403)
})

test('local server only advertises the optional Full engine when installed',async()=>{
  const req={method:'GET',headers:{host},url:'/'}
  const res={writeHead(){},end(body){this.body=body}}
  await handle(req,res,undefined,new URL('./missing.wasm',import.meta.url))
  assert.doesNotMatch(res.body,/data-full="local"/)
  await handle(req,res,undefined,new URL(import.meta.url))
  assert.match(res.body,/data-full="local"/)
  assert.equal((await check('/stockfish-19-single.wasm',{headers:{host,origin:'https://example.com'}})).status,403)
  assert.equal((await check('/vendor/stockfish-19-single.wasm')).status,404)
})
