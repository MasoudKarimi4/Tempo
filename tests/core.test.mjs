import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {readGame, variation, prefix, annotated, formatScore, splitGames} from '../src/game.mjs'
import {classify, grade, explain, lineReason, estimate, stats, idea} from '../src/review.mjs'
import {localEngine} from '../scripts/node-engine.mjs'

const book=JSON.parse(fs.readFileSync('data/book.json'))
const sample=fs.readFileSync('data/century.pgn','utf8')
const {scores}=JSON.parse(fs.readFileSync('data/century.json'))
const game=readGame(sample,book)
const reviews=classify(game,scores)

test('all published lines replay legally from the correct position and have explanations',()=>{
  for (const [i,lines] of scores.entries()){
    const pos=game.positions[i]
    for(const line of lines){
      const pv=variation(pos,line,16)
      assert.equal(pv.length,line.pv.length)
      const text=lineReason(pos,pv,line)
      assert.ok(text && !/undefined|NaN/.test(text))
    }
    assert.doesNotMatch(explain(game,scores,reviews,i),/undefined|NaN/)
  }
  assert.equal(reviews[34].label,'Brilliant')
  assert.equal(reviews[34].offer.take.captured,'q')
  assert.equal(reviews[35].label,'Mistake')
  assert.match(explain(game,scores,reviews,34),/queen on b6.*Ne2\+/)
  assert.equal(stats(game,reviews,'w').n,41)
  assert.equal(stats(game,reviews,'b').n,41)
})
test('PGN round trip preserves main line, evaluation, result and explanation',()=>{
  const pgn=annotated(game,scores,reviews,explain)
  assert.match(pgn,/\[%eval -3.32\] Brilliant.*queen on b6/)
  const imported=readGame(pgn,book)
  assert.equal(imported.result,'0-1')
  assert.deepEqual(imported.moves.map(m=>m.lan),game.moves.map(m=>m.lan))
  assert.equal(splitGames(pgn+'\r\n\r\n'+sample).length,2)
})
test('tolerates common move lists, standard annotations, comments, variations and opening transpositions',()=>{
  for(const input of ['1. e4 e5 2. Nf3 Nc6 3. Bb5','e4, e5, Nf3, Nc6, Bb5','e2e4 e7e5 g1f3 b8c6 f1b5',
      '1.e4 {[%clk 0:05:00]} e5 2.Nf3 $1 (2.Bc4) Nc6 3.Bb5 *']){
    const g=readGame(input,book)
    assert.equal(g.moves.length,5)
    assert.match(g.opening,/Ruy Lopez/)
    assert.ok(g.moves.at(-1).book)
  }
  assert.equal(readGame('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. 0-0').moves.at(-1).san,'O-O')
  assert.equal(readGame('1. d4 Nf6 2. c4 e6 3. Nc3 Bb4',book).opening,readGame('1. c4 Nf6 2. Nc3 e6 3. d4 Bb4',book).opening)
})
test('standard FEN starts, promotions, black-to-move numbering, draws and en passant',()=>{
  const g=readGame('[SetUp "1"]\n[FEN "7k/8/8/8/8/8/1p6/7K b - - 0 37"]\n\n37... b1=Q+ *')
  assert.equal(g.moves[0].promotion,'q')
  assert.equal(prefix(g.moves[0]),'37... ')
  assert.equal(g.moves[0].book,false)
  assert.match(idea(readGame('1.e4 a6 2.e5 d5 3.exd6').moves[4]),/en passant/)
  const rep=readGame('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8')
  assert.equal(rep.positions.at(-1).end,'Threefold repetition')
  assert.equal(rep.result,'1/2-1/2')
  const stale=readGame('[SetUp "1"]\n[FEN "7k/5K2/8/6Q1/8/8/8/8 w - - 0 1"]\n\n1. Qg6')
  assert.equal(stale.positions.at(-1).end,'Stalemate')
})
test('move timing uses the same player’s previous clock, includes increments and preserves zero',()=>{
  const g=readGame('[TimeControl "60+1"]\n\n1. f3 {[%clk 0:00:59.6]} e5 {[%clk 0:00:59.1]} 2. g4 {[%clk 0:00:58.1]} Qh4# {[%clk 0:01:00.1]} 0-1')
  assert.deepEqual(g.moves.map(m=>m.time.spent),[1400,1900,2500,0])
  assert.deepEqual(g.moves.map(m=>m.time.elapsed),[1400,3300,5800,5800])
  assert.equal(g.moves[2].time.estimated,true)
  assert.deepEqual(g.positions[3].clocks,{w:'00:58.1',b:'00:59.1'})
  assert.equal(g.positions[4].clocks.b,'01:00.1')
})
test('explicit elapsed times override estimates and annotated PGN preserves only recorded timing',()=>{
  const g=readGame('[TimeControl "60"]\n\n1. e4 {[%clk 0:00:59.00] [%emt 0:00:00.325]} e5 {[%emt 0.4]} 2. Nf3 {[%clk 0:00:57.5]} Nc6 *')
  assert.deepEqual(g.moves.map(m=>m.time?.elapsed),[325,725,2225,undefined])
  assert.deepEqual(g.moves.map(m=>m.time?.elapsedEstimated),[false,false,true,undefined])
  const out=annotated(g,[[{pv:['e2e4']}],[{cp:32,pv:['e7e5']}]], [null,{label:'Best'}])
  assert.match(out,/\[%clk 0:00:59\.00\] \[%emt 0:00:00\.325\]/)
  assert.equal(out.match(/\[%clk /g).length,2)
  assert.equal(out.match(/\[%emt /g).length,2)
  assert.deepEqual(readGame(out).moves.map(m=>m.time),g.moves.map(m=>m.time))
})
test('missing and invalid clock readings break the elapsed timeline without borrowing another move’s time',()=>{
  const g=readGame('[TimeControl "60"]\n\n1.e4 {[%clk 0:58]} e5 {[%clk 0:57]} 2.Nf3 Nc6 {[%clk 0:56]} 3.Bc4 {[%clk 0:47]} Bc5 {[%clk 0:59]} 4.d3 {[%clk 0:43]} d6 {[%clk 0:65]}')
  assert.equal(g.positions[3].clocks.w,'')
  assert.deepEqual(g.moves.map(m=>m.time?.spent),[2000,3000,undefined,1000,null,null,4000,undefined])
  assert.equal(g.moves[3].time.elapsed,null)
  assert.equal(g.moves[6].time.elapsed,null)
  assert.equal(readGame('1.e4 e5').moves[1].time,null)
  for(const tc of ['?', '40/7200:3600', '1/86400', '60d5']){
    const timed=readGame('[TimeControl "'+tc+'"]\n\n1. e4 {[%clk 0:00:00.0]}')
    assert.equal(timed.positions[1].clocks.w,'00:00')
    assert.equal(timed.moves[0].time.spent,null)
  }
  const partial=readGame('[SetUp "1"]\n[FEN "7k/8/8/8/8/8/1p6/7K b - - 0 37"]\n[TimeControl "300"]\n\n37... b1=Q+ {[%clk 0:01:02.3]} *')
  assert.equal(partial.moves[0].time.elapsed,null)
  assert.equal(partial.moves[0].time.spent,null)
})
test('rejects illegal moves and unsupported variants',()=>{
  assert.throws(()=>readGame('1.e4 e5 2.e5'),/Illegal move/)
  assert.throws(()=>readGame('[Variant "Crazyhouse"]\n\n1. e4'),/standard chess/)
  assert.throws(()=>readGame(''))
})
test('both sides are graded from their own perspective, with White-oriented display',()=>{
  const g=readGame('1. e4 e5')
  const entry=(cp,move)=>[{cp,pv:[move],mate:null}]
  assert.equal(grade(g,[entry(0,'a2a3'),entry(-300,'a7a6')],1).label,'Blunder')
  assert.equal(grade(g,[null,entry(0,'a7a6'),entry(300,'a2a3')],2).label,'Blunder')
  assert.equal(grade(g,[entry(0,'e2e4'),entry(-20,'a7a6')],1).label,'Best')
  assert.equal(estimate(0,2000),.5)
  assert.equal(formatScore({mate:-3,cp:-29997}),'−M3')
  assert.equal(formatScore({mate:0,cp:-30000}),'0–1')
})
test('a sound sacrifice can be declined, but a trade, poor follow-up or stale second line is not Brilliant',()=>{
  const pos=readGame('1.e4 e5 2.Nf3 Nc6 3.Bc4 d6 4.Bxf7+ Ke7')
  const line=(move,cp,depth=12)=>({pv:[move],cp,depth})
  // Use controlled engine scores to isolate grade rules from search noise.
  const lines=[]
  lines[6]=[line('c4f7',240),line('e1g1',30)]
  lines[7]=[line('e8f7',240)]
  assert.equal(grade(pos,lines,7).label,'Brilliant')
  assert.equal(grade(pos,lines,7).offer.net,2)
  lines[7][0].cp=-80
  assert.equal(grade(pos,lines,7).label,'Best')
  lines[7][0].cp=240
  lines[6][1].depth=9
  assert.equal(grade(pos,lines,7).label,'Best')
  lines[6][1].depth=12
  pos.moves[6].book=true
  assert.equal(grade(pos,lines,7).label,'Book')
  const trade=readGame('1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Bxc6')
  lines[6][0].pv=['b5c6']
  assert.ok(!grade(trade,lines,7).offer)
})
test('Great needs a genuine alternative and a critical gain or save, not an obvious recapture',()=>{
  const pos=readGame('1.e4 d5 2.exd5 Qxd5 3.Nc3')
  const line=(lan,cp)=>({pv:[lan],cp,depth:11})
  const lines=[,[line('d7d5',0),line('e7e6',280)],[line('e4d5',0)]]
  assert.equal(grade(pos,lines,2).label,'Great')
  lines[1][1].cp=45
  assert.equal(grade(pos,lines,2).label,'Best')
  lines[1].pop()
  assert.equal(grade(pos,lines,2).label,'Best')
  const swap=readGame('1.e4 d5 2.exd5 c6 3.dxc6 Nxc6')
  lines[5]=[line('b8c6',-270),line('b7c6',30)]
  lines[6]=[line('g1f3',-265)]
  assert.equal(grade(swap,lines,6).label,'Best')
  assert.equal(reviews[36].label,'Great')
})
test('live WASM engine sees checkmate for White, returns two legal lines and stops at game over',async()=>{
  const g=readGame('e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#')
  const e=localEngine()
  try {
    await e.ready()
    const a=await e.evaluate(g,6,10), b=await e.evaluate(g,7,10)
    assert.equal(a[0].mate,1)
    assert.equal(a.length,2)
    assert.equal(variation(g.positions[6],a[0])[0].san,'Qxf7#')
    assert.equal(b[0].mate,0)
    assert.equal(b[0].cp,30000)
    assert.equal(b[0].pv.length,0)
  } finally {e.close()}
})

import {gameRating} from '../src/review.mjs'
test('single-game Elo excludes book and forced decisions, respects rating and sample size',()=>{
  function run(n,quality,rating,forced=false,label='Good'){
    const g={players:{w:{rating}},moves:Array(n).fill({color:'w'})}
    const r=[null,...Array(n).fill({accuracy:quality,start:.5,loss:.03,label})]
    const lines=Array(n).fill(forced?[{}]:[{}, {pv:['e2e4']}])
    return gameRating(g,r,lines,'w')
  }
  assert.equal(run(4,95,800),null)
  assert.equal(run(20,99,800,true),null)
  assert.equal(run(20,99,800,false,'Book'),null)
  assert.ok(run(20,90,800).elo>run(5,90,800).elo)
  assert.ok(run(20,90,800).elo>run(20,60,800).elo)
  assert.ok(run(20,60,800).elo<800)
  assert.equal(run(20,90,'?').base,null)
  assert.equal(run(20,90,'?').elo%50,0)
})
