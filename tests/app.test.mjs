// Exercise the exact distribution, including the browser UCI entry point, with
// an in-memory DOM adapter. No network or browser installation is needed.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {setTimeout as delay} from 'node:timers/promises'
const page=readFileSync('Tempo.html','utf8')
const script=page.match(/<script type="module">([\s\S]*)<\/script>/)[1]
const globals={console,URL,Response,Request,Headers,Blob,ReadableStream,TextEncoder,TextDecoder,WebAssembly,
  performance, setTimeout,clearTimeout,setInterval,clearInterval,AbortController,atob,queueMicrotask}
class Worker {
  constructor(url) {
    assert.equal(new URL(url).hash,'','worker must not use fragments')
    const location=new URL('blob:null/60cc5098-77b8-46e4-bf02-3acc1583518d')
    const ctx={...globals,location,WorkerGlobalScope:Worker,onmessage:null,
      fetch:()=>{throw Error('file worker cannot fetch external assets')},
      postMessage:data=>queueMicrotask(()=>{if(!this.closed)this.onmessage({data})})}
    ctx.self=ctx
    this.ctx=ctx
    this.task=fetch(url.split('#')[0]).then(res=>res.text()).then(src=>{
      if(!this.closed) vm.runInNewContext(src,ctx)
    }).catch(err=>{if(!this.closed){console.log(err);this.onerror(err)}})
  }
  postMessage(message,transfer=[]) {
    const data=structuredClone(message,{transfer})
    this.task.then(()=>{if(!this.closed)this.ctx.onmessage({data})})
  }
  terminate() {this.closed=true}
}
function stub() {
  return {classList:{toggle(){},remove(){},add(){}},setAttribute(){},dataset:{},innerHTML:'',value:'',
    focus(){},querySelector(){return null},showModal(){this.open=true},close(){this.open=false}}
}
function start(settings) {
  const elements=new Map(), storage=new Map()
  if(settings)storage.set('tempo:settings',JSON.stringify(settings))
  const get=id=>{if(!elements.has(id)) elements.set(id,stub());return elements.get(id)}
  const document={getElementById:get, querySelector:get, querySelectorAll:()=>[],addEventListener(){},documentElement:stub()}
  const env={...globals,document,window:{addEventListener(){}},Worker,
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}}
  vm.runInNewContext('"use strict";\n'+script+'\n;globalThis.testAPI={state,action,loadGame,findGames,importText,fileRead,render}',env)
  return {...env.testAPI,get,env}
}
async function finish(state) {
  const end=Date.now()+20000
  while(!state.done && !state.error && Date.now()<end)await delay(10)
  assert.equal(state.error,'')
  assert.equal(state.done,true)
}
test('bundled app starts and navigates every position, tab and branch',()=>{
  const {state,action,get}=start()
  assert.equal(get('board').innerHTML.match(/data-square/g).length,64)
  assert.match(get('coach').innerHTML,/Brilliant/)
  assert.match(get('coach').innerHTML,/Qxc3/)
  assert.doesNotMatch(get('coach').innerHTML,/class="timing"/)
  assert.doesNotMatch(get('list').innerHTML,/class="moveTime"/)
  action('line')
  assert.equal(state.line.moves[0].san,'Qxc3')
  action('rank',1)
  assert.equal(state.line.moves[0].san,'Be2')
  action('last')
  action('back')
  assert.equal(state.current,34)
  action('flip')
  assert.ok(get('board').innerHTML.startsWith('<div data-square="h1"'))
  assert.doesNotMatch(get('board').innerHTML,/class="hint"/)
  action('arrows')
  assert.match(get('board').innerHTML,/class="hint"/)
  for(let i=0;i<=82;i++){
    action('jump',i)
    if(i<82){action('line');action('last');action('back')}
  }
  action('tab','key')
  assert.match(get('list').innerHTML,/Blunder/)
  action('summary')
  assert.match(get('list').innerHTML,/97.1%/)
  for(const opt of ['options','settings','details','licenses','library','import'])action(opt)
  action('importTab','file')
  action('importTab','api')
})
test('arrows start off in reviews and variations, then remember an explicit opt-in',()=>{
  const {action,get,env}=start()
  assert.doesNotMatch(get('board').innerHTML,/class="hint"/)
  action('settings')
  assert.match(get('modalBody').innerHTML,/value="off" selected/)
  action('close')
  action('line')
  assert.doesNotMatch(get('board').innerHTML,/class="hint"/)
  action('arrows')
  const restored=start(JSON.parse(env.localStorage.getItem('tempo:settings')))
  assert.match(restored.get('board').innerHTML,/data-kind="move"/)
  assert.match(start({arrows:true}).get('board').innerHTML,/data-kind="reply"/)
})
test('board recommends the reviewed turn without changing position or opening a line',()=>{
  const {action,get,state,render}=start({arrows:false})
  const board=()=>get('board').innerHTML
  assert.doesNotMatch(board(),/class="hint"/)
  action('arrows')
  action('next')
  assert.equal(state.current,35)
  assert.equal(state.game.moves[34].san,'Bxb6')
  assert.equal(state.line,null)
  assert.match(board(),/data-square="b6" class="sq [^"]*moved/)
  assert.match(board(),/data-kind="move" data-move="a3c3".*translate\(250 550\)/)
  action('flip')
  assert.match(board(),/data-kind="move" data-move="a3c3".*translate\(550 250\)/)
  action('better')
  assert.equal(state.line.moves[0].san,'Qxc3')
  assert.ok(board().includes('data-kind="line" data-move="'+state.line.moves[1].lan+'"'))
  action('last')
  assert.doesNotMatch(board(),/class="hint"/)
  action('back')
  assert.match(board(),/data-move="a3c3"/)
  state.scores[34]=undefined
  state.reviews[35]=undefined
  render()
  assert.doesNotMatch(board(),/class="hint"/)
  action('first')
  assert.ok(board().includes('data-move="'+state.scores[0][0].pv[0]+'"'))
})
test('arrow settings persist and the toolbar restores the last choice even in variations',()=>{
  const {action,get,env}=start()
  const saveArrow=value=>{
    action('settings')
    get('boardArrow').value=value
    get('depth').value='11'
    get('theme').value='sage'
    action('save')
  }
  action('next')
  saveArrow('reply')
  assert.match(get('board').innerHTML,/data-kind="reply" data-move="e6c4"/)
  saveArrow('off')
  assert.doesNotMatch(get('board').innerHTML,/class="hint"/)
  action('better')
  assert.doesNotMatch(get('board').innerHTML,/class="hint"/)
  const restored=start(JSON.parse(env.localStorage.getItem('tempo:settings')))
  assert.doesNotMatch(restored.get('board').innerHTML,/class="hint"/)
  restored.action('arrows')
  assert.match(restored.get('board').innerHTML,/data-kind="reply" data-move="a3c3"/)
  restored.action('last')
  assert.doesNotMatch(restored.get('board').innerHTML,/class="hint"/)
})
test('castling animates both pieces in either direction and obeys preferences and reduced motion',()=>{
  const {action,get,env,render}=start()
  const calls=[]
  get('board').querySelector=selector=>({querySelector:()=>({
    classList:{add(){}},animate(frames){calls.push([selector,frames[0].transform])}
  })})
  action('jump',7)
  assert.equal(calls.length,0)
  action('next')
  assert.deepEqual(calls,[['[data-square="g8"]','translate(-25cqw,0cqw)'],['[data-square="f8"]','translate(25cqw,0cqw)']])
  render()
  action('flip')
  assert.equal(calls.length,2)
  action('prev')
  assert.deepEqual(calls.slice(2).map(c=>c[0]),['[data-square="e8"]','[data-square="h8"]'])
  env.window.matchMedia=()=>({matches:true})
  action('next')
  env.window.matchMedia=()=>({matches:false})
  action('settings')
  assert.match(get('modalBody').innerHTML,/Animate pieces.*id="animations" checked/)
  get('animations').checked=false
  get('boardArrow').value='move'
  get('depth').value='11'
  get('theme').value='sage'
  action('save')
  action('prev')
  assert.equal(calls.length,4)
  assert.equal(JSON.parse(env.localStorage.getItem('tempo:settings')).animations,false)
})
test('captures, en passant and promotions animate the right pieces on the right squares',()=>{
  const {get,loadGame,action}=start(),events=[]
  const sprite=key=>({
    classList:{add(){}},
    animate(frames){events.push([key,frames[0].transform?'slide':'fade']);return {}},
    cloneNode(){return sprite(key+' pawn')}
  })
  get('board').querySelector=selector=>{
    const key=selector.match(/"([a-h][1-8])"/)[1]
    return {querySelector:()=>sprite(key),append(){},animate(){},
      insertAdjacentHTML(){this.lastElementChild=sprite(key+' captured')}}
  }
  loadGame('1.e4 a6 2.e5 d5 3.exd6',{ply:4,cached:{scores:[]}})
  action('next')
  action('prev')
  assert.deepEqual(events,[['d6','slide'],['d5 captured','fade'],['e5','slide'],['d5','fade']])
  events.length=0
  loadGame('[SetUp "1"]\n[FEN "7k/8/8/8/8/8/1p6/7K b - - 0 37"]\n\n37... b1=Q+ *',{ply:0,cached:{scores:[]}})
  action('next')
  assert.deepEqual(events,[['b1 pawn','slide'],['b1','fade']])
})
test('touch gestures go forward and back, ignoring scrolls, taps and canceled swipes',()=>{
  const {state,get}=start(),board=get('board')
  board.setPointerCapture=()=>{}
  const pointer=(x,y)=>({pointerType:'touch',isPrimary:true,pointerId:42,clientX:x,clientY:y})
  const swipe=(dx,dy)=>{board.onpointerdown(pointer(130,140));board.onpointerup(pointer(130+dx,140+dy))}
  swipe(-65,5)
  assert.equal(state.current,35)
  swipe(70,0)
  swipe(-42,80)
  swipe(-12,0)
  board.onpointerdown(pointer(100,100))
  board.onpointercancel()
  board.onpointerup(pointer(0,100))
  assert.equal(state.current,34)
})
test('sound distinguishes moves, captures and castling, and ignores redraws and muted navigation',()=>{
  const {state,action,env,render}=start(),played=[]
  env.Audio=class {
    constructor(src){this.src=src}
    play(){played.push(this.src);return Promise.resolve()}
    pause(){}
  }
  action('jump',1)
  action('next')
  action('jump',8)
  action('jump',12)
  render()
  action('jump',12)
  assert.equal(played.length,4)
  assert.equal(new Set(played).size,4)
  for(const uri of played){
    const bytes=Buffer.from(uri.split(',')[1],'base64')
    assert.equal(bytes.toString('ascii',0,4),'RIFF')
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length)
  }
  action('sound')
  action('next')
  assert.equal(played.length,4)
  assert.equal(JSON.parse(env.localStorage.getItem('tempo:settings')).sound,false)
  action('sound')
  action('line')
  assert.ok(state.line)
  assert.equal(played.length,6)
})
test('browser worker evaluates a pasted game and saves the review',async()=>{
  const {state,action,importText,get}=start()
  importText('1. f3 e5 2. g4 Qh4# 0-1')
  await finish(state)
  assert.equal(state.fallback,false)
  assert.equal(state.scores[3][0].mate,-1)
  assert.equal(state.scores[3][0].pv[0],'d8h4')
  assert.equal(state.reviews[3].label,'Blunder')
  action('jump',3)
  assert.match(get('coach').innerHTML,/force mate in 1/)
  action('library')
  action('demo')
  action('open',0)
  assert.equal(state.game.moves.length,4)
  assert.equal(state.done,true)
})
test('timed reviews show the move timestamp, duration and clock in the right positions after reopening',async()=>{
  const {state,action,get,importText}=start()
  importText('[TimeControl "60+1"]\n\n1. f3 {[%clk 0:00:59.6]} e5 {[%clk 0:00:59.1]} 2. g4 {[%clk 0:00:58.1]} Qh4# {[%clk 0:00:58.3]} 0-1')
  await finish(state)
  action('demo')
  action('open',0)
  action('jump',3)
  assert.match(get('coach').innerHTML,/At ≈5.8s.*≈2.5s spent.*00:58.1 left/)
  assert.match(get('list').innerHTML,/At ≈5.8s.*00:58.1/)
  assert.match(get('bottomPlayer').innerHTML,/00:58.1/)
  action('flip')
  assert.match(get('topPlayer').innerHTML,/00:58.1/)
  action('line')
  assert.doesNotMatch(get('coach').innerHTML,/class="timing"/)
  action('back')
  action('first')
  assert.doesNotMatch(get('coach').innerHTML,/class="timing"/)
})
test('unresponsive worker triggers automatic in-page Stockfish, without reimport',async()=>{
  const {state,get,env,importText}=start()
  let terminated=false
  env.Worker=class { postMessage(){} terminate(){terminated=true} }
  env.setTimeout=(f,ms)=>setTimeout(f,ms===8000?100:ms)
  env.fetch=()=>{throw new Error('Network is disabled')}
  importText('1. f3 e5 2. g4 Qh4# 0-1')
  assert.match(get('engineStatus').innerHTML,/Starting engine/)
  await finish(state)
  assert.equal(terminated,true)
  assert.equal(state.fallback,true)
  assert.match(get('engineStatus').innerHTML,/Compatibility/)
  assert.equal(state.scores[3][0].mate,-1)
  assert.equal(state.reviews[3].label,'Blunder')
})
test('disabled worker constructor still allows offline assessment',async()=>{
  const {state,env,importText}=start()
  env.Worker=class {constructor(){throw new Error('Disabled')}}
  importText('1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6 4.Qxf7#')
  await finish(state)
  assert.equal(state.fallback,true)
  assert.equal(state.scores[6][0].mate,1)
  assert.equal(state.scores[6][0].pv[0],'h5f7')
})
test('fresh analysis of a long game works without cached scores or network access',async()=>{
  const {state,loadGame}=start()
  loadGame(state.game.pgn,{reanalyze:true,ply:50,flips:true})
  await finish(state)
  assert.equal(state.fallback,false)
  assert.equal(state.depth,11)
  assert.equal(state.verifying,false)
  assert.ok(state.scores.some(lines=>lines[0].depth===13))
  assert.ok(state.scores.filter(lines=>lines[0].depth===13).length<=12)
  assert.equal(state.scores.filter(Boolean).length,83)
  assert.equal(state.reviews.filter(Boolean).length,82)
  assert.equal(state.current,50)
})
test('public archive picker filters variants, handles names and imports a Chess.com-style game',async()=>{
  const {state,action,get,findGames,env}=start()
  const pgn='[Event "Live Chess"]\n[White "Alice"]\n[Black "Bob"]\n[BlackElo "1450"]\n[Result "0-1"]\n\n1. f3 {[%clk 0:10:00]} e5 2. g4 Qh4# 0-1'
  const calls=[]
  env.fetch=async url=>{
    calls.push(url)
    return {ok:true,json:async()=>url.endsWith('archives')?{archives:['https://api.chess.com/pub/player/bob/games/2026/05']}:
      {games:[{rules:'chess960',pgn},{rules:'chess',pgn,end_time:1000,time_control:'600',
        white:{username:'Alice',rating:1420},black:{username:'Bob',rating:1450,result:'win'},time_class:'rapid'}]}}
  }
  action('importTab','api')
  get('username').value='Bob'
  await findGames()
  assert.deepEqual(calls,['https://api.chess.com/pub/player/bob/games/archives','https://api.chess.com/pub/player/bob/games/2026/05'])
  assert.equal(get('choices').innerHTML.match(/Alice/g).length,1)
  action('choose',0)
  await finish(state)
  assert.equal(state.flips,true)
  assert.equal(state.game.positions[1].clocks.w,'10:00')
  assert.match(get('coach').innerHTML,/At ≈0s.*10:00 left/)
  action('jump',3)
  assert.doesNotMatch(get('coach').innerHTML,/class="timing"/)
  assert.doesNotMatch(get('topPlayer').innerHTML,/class="clock"/)
  assert.equal(state.game.players.b.rating,'1450')
})
test('multi-game file picker and invalid input',async()=>{
  const {action,state,get,fileRead,importText}=start()
  action('importTab','file')
  importText('1. e4 e5 2. Qh9')
  assert.match(get('error').textContent,/Could not read/)
  fileRead(new Blob(['[Event "A"]\n[White "One"]\n\n1. e4 *\n\n[Event "B"]\n[White "Two"]\n\n1. d4 *']))
  await delay(5)
  assert.match(get('choices').innerHTML,/Two/)
  action('choose',1)
  await finish(state)
  assert.equal(state.game.players.w.name,'Two')
})
