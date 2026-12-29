// Exercise the exact distribution, including the browser UCI entry point, with
// an in-memory DOM adapter. No network or browser installation is needed.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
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
function start(settings,existing) {
  const elements=new Map(), storage=new Map()
  if(existing) for(const k of ['tempo:puzzleHistory','tempo:puzzleFilters'])storage.set(k,existing.getItem(k))
  if(settings)storage.set('tempo:settings',JSON.stringify(settings))
  const get=id=>{if(!elements.has(id)) elements.set(id,stub());return elements.get(id)}
  const document={getElementById:get, querySelector:get, querySelectorAll:()=>[],addEventListener(k,cb){this['on'+k]=cb},documentElement:stub()}
  const env={...globals,document,window:{addEventListener(){}},Worker,
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}}
  vm.runInNewContext('"use strict";\n'+script+'\n;globalThis.testAPI={state,action,loadGame,findGames,importText,fileRead,render,training,puzzleGame,openPuzzle,puzzles:DATA.puzzles,legacy:DATA.legacyPuzzles,puzzlePool,boardFlipped}',env)
  return {...env.testAPI,get,env}
}
async function finish(state) {
  const end=Date.now()+20000
  while(!state.done && !state.error && Date.now()<end)await delay(10)
  assert.equal(state.error,'')
  assert.equal(state.done,true)
}
function practiceBoard(app){
  const {state,get}=app, board=get('board')
  board.getBoundingClientRect=()=>({left:10,top:20,width:400,height:400})
  board.setPointerCapture=()=>{}
  const pointer=(sq,pointerType='mouse')=>{
    const x=sq.charCodeAt(0)-97,y=8-Number(sq[1])
    return {pointerType,isPrimary:true,pointerId:1,button:0,
      clientX:35+50*(app.boardFlipped()?7-x:x),clientY:45+50*(app.boardFlipped()?7-y:y)}
  }
  const drag=(a,b=a,type)=>{
    board.onpointerdown(pointer(a,type))
    board.onpointermove(pointer(b,type))
    board.onpointerup(pointer(b,type))
  }
  return {drag,tap:sq=>drag(sq,sq,'touch'),pointer,board}
}
async function analyzedLine(state) {
  const line=state.line,end=Date.now()+15000
  while(line.busy && Date.now()<end)await delay(10)
  assert.equal(line.error,'')
  assert.equal(line.busy,false)
  assert.ok(line.scores[line.base+line.step]?.[0])
  return line
}
test('right drag previews and toggles arrows, one ring follows flips and left click clears',()=>{
  const app=start({showArrows:true}),{get,state,action,render}=app
  const {board,pointer,tap}=practiceBoard(app)
  const svg=()=>get('boardMarks').innerHTML
  const right=sq=>({...pointer(sq),button:2,preventDefault(){}})
  const mark=(a,b=a)=>{
    board.onpointerdown(right(a))
    board.onpointermove(right(b))
    board.onpointerup(right(b))
  }
  let prevented=false
  board.oncontextmenu({preventDefault(){prevented=true}})
  assert.ok(prevented)
  mark('a3','c3')
  mark('c5','b6')
  mark('f3','g5')
  assert.match(svg(),/data-arrow="f3g5".*M-100 0V165/)
  mark('a3')
  assert.match(svg(),/boardRing" cx="50" cy="550"/)
  mark('b6')
  assert.equal(svg().match(/boardRing/g).length,1)
  assert.match(svg(),/boardRing" cx="150" cy="250"/)
  mark('b6')
  assert.doesNotMatch(svg(),/boardRing/)
  mark('a3','c3')
  assert.equal(svg().match(/data-arrow/g).length,2)
  mark('b6')
  action('flip')
  render()
  assert.match(svg(),/boardRing" cx="650" cy="550"/)
  assert.match(svg(),/data-arrow="c5b6".*translate\(650 550\)/)
  assert.equal(state.current,34)
  assert.equal(state.line,null)
  tap('a3')
  assert.equal(svg(),'')
  assert.doesNotMatch(board.innerHTML,/class="hint"/)
  tap('c3')
  assert.equal(state.line.moves[0].san,'Qxc3')
  action('back')
  assert.match(board.innerHTML,/class="hint"/)
})
test('puzzle annotations do not count as attempts and cancel on lost capture or puzzle changes',()=>{
  const app=start(),{get,action,training}=app
  action('puzzles')
  const {board,pointer}=practiceBoard(app)
  const right=sq=>({...pointer(sq),button:2,preventDefault(){}})
  const svg=()=>get('boardMarks').innerHTML
  board.onpointerdown(right('e2'))
  board.onpointermove(right('e4'))
  assert.match(svg(),/data-arrow="e2e4"/)
  board.onlostpointercapture()
  assert.equal(svg(),'')
  board.onpointerdown(right('h8'))
  board.onpointerup({...right('h8'),clientX:-10})
  assert.equal(svg(),'')
  board.onpointerdown(right('e2'))
  board.onpointerup(right('e4'))
  assert.match(svg(),/data-arrow="e2e4"/)
  assert.equal(training.current.mistakes,0)
  assert.equal(training.history.length,0)
  action('pzNext')
  assert.equal(svg(),'')
})
test('puzzle pack contains distinct playable positions and complete legal solutions',()=>{
  const {puzzleGame,puzzles}=start()
  const seen=new Set()
  for(const row of puzzles){
    const game=puzzleGame(row)
    const fen=game.positions[1].fen.split(' ').slice(0,4).join(' ')
    assert.ok(!seen.has(fen),row[0])
    seen.add(fen)
    assert.ok(game.moves.length>=2 && game.moves.length%2===0)
    assert.equal(game.positions.at(-1).end==='Checkmate',row[4].split(' ').includes('mate'))
    assert.ok(game.positions.slice(0,-1).every(pos=>!pos.end))
    assert.match(row[5],/^[A-Za-z0-9]{8}(\/black)?#\d+$/)
  }
  assert.equal(seen.size,20000)
  assert.equal(new Set(puzzles.map(row=>row[5].slice(0,8))).size,20000)
  assert.equal(new Set(puzzles.map(row=>row[0])).size,20000)
})
test('rating header, filter and history prefer a matched Chess.com rating and retain puzzle origin',()=>{
  const {puzzles,action,get,puzzlePool,openPuzzle}=start({animations:false})
  const row=puzzles.find(r=>r[0]==='3fW6T')
  action('puzzles')
  openPuzzle(row)
  assert.match(get('challenge').innerHTML,/Lichess rating<\/span><strong>1691</)
  // Synthetic source metadata exists only for this test.
  row[6]={chessComRating:1250}
  openPuzzle(row)
  assert.match(get('challenge').innerHTML,/Lichess rating/)
  row[6].chessComId=123
  openPuzzle(row)
  assert.match(get('challenge').innerHTML,/Chess.com rating<\/span><strong>1250</)
  assert.match(get('challenge').innerHTML,/Lichess · #3fW6T/)
  assert.ok(puzzlePool({theme:'all',level:'medium'}).includes(row))
  assert.ok(!puzzlePool({theme:'all',level:'hard'}).includes(row))
  action('pzReveal')
  action('pzHistory')
  assert.match(get('modalBody').innerHTML,/Chess.com 1250/)
})
test('saved puzzles from the old pack remain replayable outside the new draw pool',()=>{
  const saved=JSON.stringify([{id:'000hf',result:'missed',mistakes:1,when:1}])
  const app=start({animations:false},{getItem:k=>k==='tempo:puzzleHistory'?saved:null})
  app.action('puzzles')
  assert.ok(!app.puzzlePool().some(r=>r[0]==='000hf'))
  app.action('pzHistory')
  assert.match(app.get('modalBody').innerHTML,/Lichess 1508/)
  app.action('pzRecent',0)
  assert.equal(app.training.current.row[0],'000hf')
  assert.equal(app.training.current.replay,true)
})
test('setup starts on the opponent turn and animates the first capture once',async()=>{
  const app=start(),{puzzles,training,action,openPuzzle,env}=app
  const {board,drag}=practiceBoard(app)
  const calls=[]
  action('puzzles')
  openPuzzle(app.legacy.find(r=>r[0]==='000hf'))
  const p=training.current
  board.querySelector=selector=>({querySelector:()=>({
    classList:{add(){}},animate(frames,opts){calls.push([selector,frames[0].transform,opts.duration])}
  })})
  assert.equal(p.current,0)
  assert.doesNotMatch(board.innerHTML,/playable| moved/)
  drag('e8','f7')
  assert.equal(training.history.length,0)
  await delay(450)
  assert.equal(p.current,1)
  assert.deepEqual(calls,[['[data-square="f7"]','translate(-12.5cqw,-12.5cqw)',340]])
  assert.match(board.innerHTML,/data-square="f7" class="sq [^"]*moved/)
  openPuzzle(p.row)
  action('review')
  const review=board.innerHTML
  await delay(410)
  assert.equal(board.innerHTML,review)
  env.window.matchMedia=()=>({matches:true})
  action('puzzles')
  openPuzzle(p.row)
  assert.equal(training.current.current,1)
  assert.equal(calls.length,1)
})
test('a miss stays on the board, saves immediately, and Retry undoes only the wrong ply',async()=>{
  const app=start({animations:false}),{puzzles,training,action,openPuzzle,get,env}=app
  const {board,drag,tap}=practiceBoard(app)
  action('puzzles')
  openPuzzle(app.legacy.find(r=>r[0]==='000hf'))
  const p=training.current
  drag('e2','e6')
  await delay(300)
  const before=board.innerHTML
  assert.equal(p.current,3)
  tap('e6');tap('e3')
  assert.equal(p.miss.lan,'e6e3')
  assert.match(get('challenge').innerHTML,/Incorrect.*pzRetry/)
  assert.match(board.innerHTML,/data-square="e3" class="sq [^"]*wrong"[^>]*>[^]*?pzCross/)
  assert.equal(board.innerHTML.match(/ wrong"/g).length,2)
  assert.doesNotMatch(board.innerHTML,/playable/)
  assert.equal(training.history[0].result,'missed')
  assert.equal(start({},env.localStorage).training.history[0].firstTry,false)
  drag('f8','g8')
  assert.equal(p.mistakes,1)
  action('flip')
  assert.match(board.innerHTML,/pzCross/)
  action('flip')
  action('pzRetry')
  assert.equal(board.innerHTML,before)
  assert.equal(p.current,3)
  assert.equal(training.job,null)
  drag('e6','e3')
  action('pzRetry')
  drag('e6','f7')
  assert.equal(p.result,'retried')
  assert.match(get('challenge').innerHTML,/Solved on retry/)
  assert.match(get('puzzleStats').innerHTML,/0 of 1 solved first try/)
  const saved=start({},env.localStorage).training.history
  assert.equal(saved.length,1)
  assert.equal(saved[0].result,'retried')
  assert.equal(saved[0].mistakes,2)
  assert.equal(saved[0].firstTry,false)
})
test('puzzle arrows revisit the setup without revealing later moves or losing first try',async()=>{
  const app=start({animations:false}),{action,training,openPuzzle,get}=app
  const {drag,board}=practiceBoard(app)
  action('puzzles')
  openPuzzle(app.legacy.find(r=>r[0]==='000hf'))
  const p=training.current
  action('prev')
  assert.equal(p.view,0)
  assert.match(get('bottomPlayer').innerHTML,/>Start</)
  assert.doesNotMatch(board.innerHTML,/ playable| moved/)
  action('next')
  assert.equal(p.view,null)
  drag('e2','e6')
  action('prev')
  assert.equal(p.view,null)
  await delay(320)
  const live=board.innerHTML
  action('prev')
  assert.equal(p.view,2)
  assert.equal(p.current,3)
  assert.match(get('bottomPlayer').innerHTML,/Qxe6/)
  assert.doesNotMatch(board.innerHTML,/ playable/)
  action('prev')
  assert.equal(p.view,1)
  assert.match(get('bottomPlayer').innerHTML,/Kxf7/)
  drag('e2','e3')
  action('pzHint')
  action('pzReveal')
  assert.equal(p.result,'')
  assert.equal(p.helped,false)
  assert.equal(training.history.length,0)
  assert.doesNotMatch(get('challenge').innerHTML,/Qf7#|pzHint|pzReveal/)
  action('pzStep',0)
  action('last')
  action('next')
  assert.equal(board.innerHTML,live)
  drag('e6','f7')
  assert.equal(training.history[0].firstTry,true)
  action('pzStep',0)
  assert.equal(p.current,0)
  action('last')
  assert.equal(p.current,4)
  assert.equal(training.history.length,1)
})
test('reviewing a puzzle hides active hints and preserves the red miss until Retry',()=>{
  const app=start({animations:false}),{action,training,openPuzzle,get}=app
  const {drag,board}=practiceBoard(app)
  action('puzzles')
  openPuzzle(app.legacy.find(r=>r[0]==='000hf'))
  const p=training.current
  action('pzHint')
  action('pzHint')
  action('prev')
  assert.doesNotMatch(board.innerHTML,/class="hint"/)
  action('next')
  assert.match(board.innerHTML,/data-move="e2e6"/)
  drag('e2','e3')
  const wrong=board.innerHTML
  action('prev')
  assert.equal(p.view,1)
  assert.doesNotMatch(board.innerHTML,/pzCross| playable/)
  assert.doesNotMatch(get('challenge').innerHTML,/Qxe6/)
  action('pzStep',99)
  assert.equal(board.innerHTML,wrong)
  assert.match(get('challenge').innerHTML,/Incorrect.*pzRetry/)
  action('pzRetry')
  assert.equal(p.miss,null)
  assert.equal(training.history[0].mistakes,1)
  assert.equal(training.history[0].firstTry,false)
})
test('skipping a missed puzzle and replaying from history never erases the original miss',()=>{
  const app=start({animations:false}),{action,openPuzzle,training,env}=app
  const {drag}=practiceBoard(app)
  action('puzzles')
  openPuzzle(['test','6k1/8/5KQ1/8/8/8/8/7R b - - 0 1','g8f8 g6f7',0,'mate','example'])
  drag('h1','h2')
  action('pzNext')
  assert.equal(training.history[0].result,'missed')
  const restored=start({animations:false},env.localStorage)
  restored.action('puzzles')
  restored.action('pzRecent',0)
  practiceBoard(restored).drag('h1','h8')
  assert.deepEqual(Array.from(restored.training.history,h=>h.result),['retried','missed'])
})
test('mixed training hides analysis, auto-plays the defense, and restores the review',async()=>{
  const app=start({showArrows:true,animations:false}),{state,training,puzzles,openPuzzle,action,get}=app
  const {drag,board}=practiceBoard(app)
  const before=board.innerHTML
  action('puzzles')
  openPuzzle(app.legacy.find(r=>r[0]==='000hf'))
  const p=training.current
  assert.equal(p.current,1)
  assert.equal(p.flips,false)
  assert.doesNotMatch(board.innerHTML,/class="hint"/)
  assert.doesNotMatch(get('challenge').innerHTML,/Qe6|Mate in 2/)
  action('next')
  assert.equal(p.current,1)
  drag('e2','e6')
  assert.ok(p.waiting)
  assert.equal(p.current,2)
  await delay(320)
  assert.equal(p.current,3)
  drag('e6','f7')
  assert.equal(p.result,'solved')
  assert.equal(training.history.length,1)
  assert.match(get('challenge').innerHTML,/Puzzle solved.*Mate in 2.*Qf7#/)
  action('first')
  assert.equal(p.current,1)
  action('review')
  assert.equal(state.current,34)
  assert.equal(board.innerHTML,before)
})
test('hints, alternative mates, attempts, wrong moves and revealed solutions',async()=>{
  const app=start({animations:false}),{training,action,openPuzzle,get,puzzles}=app
  const {drag,board}=practiceBoard(app)
  action('puzzles')
  openPuzzle(app.legacy.find(r=>r[0]==='000hf'))
  drag('e2','f5')
  assert.equal(training.current.mistakes,0)
  drag('e2','e3')
  assert.equal(training.current.mistakes,1)
  const until=Date.now()+8000
  while(!training.current.feedback.includes('allows') && Date.now()<until)await delay(40)
  assert.match(training.current.feedback,/allows/)
  action('pzRetry')
  action('pzHint')
  action('pzHint')
  assert.match(board.innerHTML,/data-move="e2e6"/)
  action('pzReveal')
  assert.equal(training.history[0].result,'revealed')
  assert.equal(training.current.current,2)
  action('pzStep',4)
  assert.equal(training.current.current,4)
  action('pzHistory')
  assert.match(get('modalBody').innerHTML,/Revealed/)
  action('pzRecent',0)
  assert.equal(training.current.current,1)
  openPuzzle(['test','6k1/8/5KQ1/8/8/8/8/7R b - - 0 1','g8f8 g6f7',0,'mate','example'])
  action('pzHint')
  drag('h1','h8')
  assert.equal(training.current.result,'assisted')
  assert.equal(training.current.game.moves.at(-1).san,'Rh8#')
})
test('theme and difficulty filters randomize outside the latest 20 attempts and restore after reload',()=>{
  const app=start(),{get,training,action,env,puzzlePool}=app
  action('puzzles')
  const change=(id,value)=>get('puzzleOptions').onchange({target:{id,value}})
  change('pzTheme','fork')
  change('pzLevel','hard')
  assert.ok(puzzlePool().length>20)
  for(let i=0;i<26;i++){
    const row=training.current.row
    assert.ok(row[4].split(' ').includes('fork'))
    assert.ok(row[3]>=1400 && row[3]<1800)
    assert.ok(!training.history.some(h=>h.id===row[0]))
    action('pzNext')
  }
  assert.equal(training.history.length,20)
  const restored=start({},env.localStorage)
  restored.action('puzzles')
  assert.equal(restored.training.history.length,20)
  assert.equal(restored.training.filter.theme,'fork')
  assert.ok(!training.history.some(h=>h.id===restored.training.current.row[0]))
  change('pzLevel','expert')
  change('pzTheme','smotheredMate')
  assert.equal(puzzlePool().length,1)
  const only=training.current.row
  assert.equal(training.current.flips,training.current.game.positions[1].turn==='b')
  action('pzNext')
  assert.equal(training.current.row,only)
})
test('personal training checks a missed mate with Stockfish and leaves saved games untouched',async()=>{
  const app=start({depth:8,animations:false}),{training,state,action,loadGame,env}=app
  const {drag}=practiceBoard(app)
  loadGame('1.f3 e5 2.g4 a6 *')
  await finish(state)
  const history=env.localStorage.getItem('tempo:history')
  action('puzzles')
  await action('pzPersonal')
  assert.equal(training.current.row[3],0)
  assert.match(app.get('challenge').innerHTML,/My games.*Unrated/)
  assert.equal(training.current.game.moves[1].lan,'d8h4')
  drag('d8','h4')
  assert.equal(training.current.result,'solved')
  assert.equal(training.history[0].personal[3],0)
  assert.equal(env.localStorage.getItem('tempo:history'),history)
  action('review')
})
test('a legal drag starts an independent graded variation with a playable Stockfish reply',async()=>{
  const app=start({depth:8}), {state,action,get,loadGame}=app
  const {drag,board}=practiceBoard(app)
  loadGame('1.f3 e5 2.e4',{ply:2,cached:{scores:[]}})
  const original=JSON.stringify([state.game,state.scores,state.reviews])
  drag('g7','g5')
  drag('g2','g5')
  assert.equal(state.line,null)
  assert.match(get('toast').textContent,/Illegal/)
  drag('g2','g4')
  const line=await analyzedLine(state)
  assert.equal(line.moves[0].san,'g4')
  assert.equal(line.reviews[3].label,'Blunder')
  assert.match(get('coach').innerHTML,/Your variation.*Blunder.*Qh4#/)
  assert.match(board.innerHTML,/marker.*Blunder|Blunder.*marker/)
  action('arrows')
  action('practiceReply')
  await analyzedLine(state)
  assert.equal(line.moves[1].san,'Qh4#')
  assert.equal(line.game.positions.at(-1).end,'Checkmate')
  assert.match(get('coach').innerHTML,/delivers checkmate/)
  drag('a2','a4')
  assert.equal(line.step,2)
  action('prev')
  action('practiceBetter')
  await analyzedLine(state)
  assert.equal(line.moves.length,1)
  assert.equal(line.moves[0].lan,line.scores[2][0].pv[0])
  assert.ok(line.reviews[3].best)
  action('back')
  assert.equal(state.line,null)
  assert.equal(state.current,2)
  assert.equal(JSON.stringify([state.game,state.scores,state.reviews]),original)
  assert.doesNotMatch(get('coach').innerHTML,/Your variation/)
})
test('flipped touch taps, pinned pieces, castling, en passant and promotion respect chess rules',()=>{
  const app=start(), {loadGame,state,action,get}=app, {tap,drag}=practiceBoard(app)
  const position=(pgn,ply)=>loadGame(pgn,{ply,flips:true,cached:{scores:[]}})
  position('[SetUp "1"]\n[FEN "4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1"]\n\n1. Re3 *',0)
  drag('e2','d2')
  assert.equal(state.line,null)
  position('1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3',6)
  tap('e1');tap('g1')
  assert.equal(state.line.moves[0].san,'O-O')
  assert.equal(state.line.board.get('f1').type,'r')
  position('1.e4 a6 2.e5 d5 3.d4',4)
  drag('e5','d6','touch')
  assert.equal(state.line.moves[0].san,'exd6')
  assert.equal(state.line.board.get('d5'),undefined)
  position('[SetUp "1"]\n[FEN "7k/8/8/8/8/8/1p6/7K b - - 0 37"]\n\n37... b1=Q+ *',0)
  drag('b2','b1')
  assert.equal(state.line,null)
  assert.match(get('modalBody').innerHTML,/Promote pawn.*knight/)
  action('promote','n')
  assert.equal(state.line.moves[0].san,'b1=N')
  assert.equal(state.line.game.positions.at(-1).end,'Insufficient material')
  action('back')
})
test('variations branch from engine lines and stale results cannot overwrite a replacement',async()=>{
  const app=start({depth:8}),{state,action,get}=app,{drag}=practiceBoard(app)
  action('line')
  drag('e6','c4')
  assert.equal(state.line.moves[0].san,'Qxc3')
  assert.equal(state.line.moves[1].lan,'e6c4')
  action('jump',0)
  assert.equal(state.line,null)
  drag('e2','e4')
  drag('e7','e5')
  action('prev')
  drag('c7','c5')
  const line=await analyzedLine(state)
  assert.equal(line.moves[1].san,'c5')
  assert.equal(line.board.fen(),line.game.positions[2].fen)
  assert.ok(line.reviews[2])
  action('first')
  drag('d2','d4')
  action('jump',12)
  await delay(20)
  assert.equal(state.line,null)
  assert.equal(state.current,12)
  assert.doesNotMatch(get('coach').innerHTML,/Your variation/)
})
test('keyboard input, selection cancellation, and return restore the recorded position',()=>{
  const app=start(),{state,env,action,get}=app, board=get('board')
  board.matches=()=>false
  const key=key=>env.document.onkeydown({key,target:board,preventDefault(){}})
  for(const k of ['Enter','a','3','Escape','Enter','a','3','c','3'])key(k)
  assert.equal(state.line.moves[0].san,'Qxc3')
  action('flip')
  assert.equal(state.flips,true)
  key('Escape')
  assert.equal(state.line,null)
  assert.equal(state.flips,false)
  assert.equal(state.current,34)
})
test('repetition across the original game and a variation ends in a draw',()=>{
  const app=start(),{loadGame,state,action}=app,{drag}=practiceBoard(app)
  loadGame('1.Nf3 Nf6 2.Ng1 Ng8 3.Nf3 Nf6 4.Ng1 d5',{ply:7,cached:{scores:[]}})
  drag('f6','g8')
  assert.equal(state.line.game.positions.at(-1).end,'Threefold repetition')
  action('back')
})
test('a practice move during game analysis keeps the original history intact',async()=>{
  const app=start({depth:8}),{state,loadGame,action,env}=app,{drag}=practiceBoard(app)
  loadGame('1.e4 e5 2.Nf3',{ply:1})
  drag('c7','c5')
  await Promise.all([finish(state),analyzedLine(state)])
  assert.equal(state.game.moves[1].san,'e5')
  assert.equal(state.line.moves[0].san,'c5')
  const saved=JSON.parse(env.localStorage.getItem('tempo:history'))[0]
  assert.equal(saved.pgn,state.game.pgn)
  assert.deepEqual(saved.cached.scores,JSON.parse(JSON.stringify(state.scores)))
  action('back')
})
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
  const {state,loadGame}=start({depth:11})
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

test('Full is opt-in and a failed download can be retried with Lite offline',async()=>{
  const {state,get,action,env,importText}=start()
  assert.equal(state.full,false)
  let calls=0
  env.AbortSignal=AbortSignal
  env.fetch=async()=>{ calls++;throw Error('offline') }
  action('settings')
  get('engine').value='full'
  get('depth').value='8'
  action('save')
  assert.equal(calls,0)
  assert.equal(state.full,false)
  importText('1. e4 e5 *')
  await delay(20)
  assert.equal(calls,1)
  assert.match(state.error,/select Lite/)
  action('settings')
  get('engine').value='lite'
  action('reanalyze')
  await finish(state)
  assert.equal(state.full,false)
  assert.equal(calls,1)
})

test('Full rejects a truncated download and offers Lite just for this game',async()=>{
  const {state,env,importText,action,get}=start({engine:'full',depth:8})
  env.crypto=globalThis.crypto
  const requests=[]
  env.document.documentElement.dataset.full='local'
  env.fetch=async url=>{
    requests.push(url)
    return new Response(new Uint8Array([0,97,115,109]))
  }
  importText('1. e4 e5 *')
  for(let i=0;!state.error && i<100;i++) await delay(10)
  assert.match(state.error,/Incomplete download/)
  assert.deepEqual(requests,['/stockfish-19-single.wasm','https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-single.wasm'])
  assert.match(get('coach').innerHTML,/retryLite/)
  action('flip')
  const {current,flips,game}=state
  action('retryLite')
  await finish(state)
  assert.equal(state.full,false)
  assert.equal(state.game.pgn,game.pgn)
  assert.equal(state.current,current)
  assert.equal(state.flips,flips)
  assert.equal(JSON.parse(env.localStorage.getItem('tempo:settings')).engine,'full')
  assert.equal(requests.length,2)
})

test('Full can retry after a network failure and never starts on a bad checksum',async()=>{
  const {state,env,importText,action}=start({engine:'full',depth:8})
  env.crypto=globalThis.crypto
  env.btoa=btoa
  let requests=0
  env.fetch=async()=>{
    if(!requests++) return new Response('',{status:503})
    return new Response(new ReadableStream({start(stream){
      const chunk=new Uint8Array(1000000)
      for(let i=0;i<99;i++) stream.enqueue(chunk)
      stream.enqueue(chunk.subarray(0,169054))
      stream.close()
    }}))
  }
  importText('1. e4 e5 *')
  await delay(20)
  assert.match(state.error,/HTTP 503/)
  action('retry')
  for(let i=0;!state.error && i<300;i++) await delay(10)
  assert.equal(requests,2)
  assert.match(state.error,/Integrity check failed/)
  assert.equal(state.engine,null)
  assert.equal(state.fullProgress,100)
})

const fullFile=process.env.TEMPO_FULL_WASM || (existsSync('vendor/stockfish-19-single.wasm') && 'vendor/stockfish-19-single.wasm')
test('Full evaluates mate and survives reopening a review',{skip:!fullFile},async()=>{
  const {state,env,importText,action,get}=start({engine:'full',depth:8})
  env.crypto=globalThis.crypto
  env.btoa=btoa
  env.document.documentElement.dataset.full='local'
  let requests=0
  env.fetch=async(url,options)=>{
    requests++
    assert.equal(url,'/stockfish-19-single.wasm')
    const local=URL.createObjectURL(new Blob([readFileSync(fullFile)]))
    try {return await fetch(local,options)} finally {URL.revokeObjectURL(local)}
  }
  importText('1. f3 e5 2. g4 Qh4# 0-1')
  await finish(state)
  assert.equal(state.scores[3][0].mate,-1)
  action('demo')
  assert.equal(state.full,false)
  action('open',0)
  assert.equal(state.full,true)
  assert.match(get('engineStatus').innerHTML,/Stockfish 19 Full/)
  action('retry')
  await finish(state)
  assert.equal(state.scores[3][0].mate,-1)
  assert.equal(requests,1)
})

test('settings separate review and analysis with Fast and Lite defaults',()=>{
  const {action,get}=start()
  action('settings')
  const body=get('modalBody').innerHTML
  assert.equal(body.match(/value="lite" selected/g).length,2)
  assert.match(body,/value="8" selected>Fast/)
  assert.match(body,/Standard.*Deep.*Maximum/)
  assert.match(body,/99.2 MB download.*1.85 MB included/)
  assert.match(body,/disabled>Torch Human.*disabled>Torch 4 .*disabled>Torch 4 Lite/)
  assert.doesNotMatch(body,/Maximum Time|Number of Lines/i)
  action('settingsTab','Board')
  assert.equal(get('panelBoard').hidden,false)
  assert.equal(get('panelEngine').hidden,true)
})

test('analysis can switch off and resume on a variation independently of review',async()=>{
  const app=start(),{action,get,state,loadGame,env}=app
  const {drag}=practiceBoard(app)
  loadGame('1.f3 e5 2.e4',{ply:2,cached:{scores:[]}})
  drag('g2','g4')
  action('settings')
  get('analysisEngine').value='off'
  get('engine').value='full'
  action('save')
  drag('d8','h4')
  assert.equal(state.line.engine,null)
  assert.equal(state.line.moves[1].san,'Qh4#')
  assert.match(get('coach').innerHTML,/Engine Off/)
  assert.doesNotMatch(get('coach').innerHTML,/Analyzing|Play reply|Try instead/)
  assert.equal(JSON.parse(env.localStorage.getItem('tempo:settings')).analysisEngine,'off')
  action('prev')
  action('settings')
  get('analysisEngine').value='lite'
  action('save')
  const line=await analyzedLine(state)
  assert.equal(line.mode,'lite')
  assert.equal(line.scores[3][0].pv[0],'d8h4')
  action('back')
})

test('summary presents both game estimates separately from preset ratings',()=>{
  const {action,get,state}=start()
  action('summary')
  assert.match(get('list').innerHTML,/Game Rating.*≈[0-9]+.*≈[0-9]+/)
  state.done=false
  action('summary')
  assert.doesNotMatch(get('list').innerHTML,/Game Rating/)
  action('settings')
  assert.match(get('modalBody').innerHTML,/3270.*3430.*3500.*3560.*Torch Human presets/)
})
