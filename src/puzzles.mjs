// Puzzle rows: [id, FEN before setup, UCI sequence, Lichess rating, themes, source, optional Chess.com match].
// The first move belongs to the opponent. Personal exercises also have one setup move.
const training={active:false,current:null,history:[],filter:{theme:'all',level:'all'},job:null}
const puzzleLabels={
  mate:'Checkmate',mateIn1:'Mate in 1',mateIn2:'Mate in 2',mateIn3:'Mate in 3',mateIn4:'Mate in 4',
  fork:'Fork',sacrifice:'Sacrifice',pin:'Pin',skewer:'Skewer',discoveredAttack:'Discovered attack',
  hangingPiece:'Hanging piece',trappedPiece:'Trapped piece',defensiveMove:'Defense',quietMove:'Quiet move',
  backRankMate:'Back-rank mate',smotheredMate:'Smothered mate',bodenMate:'Boden’s mate',doubleBishopMate:'Double bishop mate',
  kingsideAttack:'Kingside attack',queensideAttack:'Queenside attack',exposedKing:'Exposed king',attackingF2F7:'Attack on f2 or f7',
  attraction:'Attraction',deflection:'Deflection',capturingDefender:'Remove the defender',interference:'Interference',
  intermezzo:'In-between move',clearance:'Clearance',doubleCheck:'Double check',xRayAttack:'X-ray attack',
  advancedPawn:'Advanced pawn',promotion:'Promotion',castling:'Castling',enPassant:'En passant',
  opening:'Opening',middlegame:'Middlegame',endgame:'Endgame',advantage:'Gain an advantage',crushing:'Winning attack',
  oneMove:'One move',short:'Two moves',long:'Three moves',veryLong:'Four or more moves',master:'Master games',masterVsMaster:'Master vs. master'
}
const puzzleLevels={all:'All ratings',easy:'Under 1000',medium:'1000–1399',hard:'1400–1799',expert:'1800+'}
const puzzleOutcomes={solved:'First try',assisted:'With help',missed:'Incorrect',retried:'Solved on retry',revealed:'Revealed',skipped:'Skipped'}
function initPuzzles(){
  const saved=keep('puzzleHistory',[])
  if(Array.isArray(saved)) training.history=saved.filter(h=>h && typeof h.id==='string' && Object.hasOwn(puzzleOutcomes,h.result)).slice(0,20)
  const filter=keep('puzzleFilters',{})
  if(Object.hasOwn(puzzleLevels,filter.level) && (filter.theme==='all'||Object.hasOwn(puzzleLabels,filter.theme)) &&
    puzzlePool(filter).length) training.filter=filter
  $('puzzleOptions').onchange=event=>{
    const key=event.target.id==='pzTheme'?'theme':'level'
    const filter={...training.filter,[key]:event.target.value}
    if(!puzzlePool(filter).length) filter[key==='theme'?'level':'theme']='all'
    training.filter=filter
    save('puzzleFilters',filter)
    nextPuzzle()
  }
}
function boardFlipped(){return training.active?training.current.flips:state.flips}
// Only add a Chess.com match for the same position and solution with a sourced puzzle ID.
function puzzleRating(row){
  if(!Number.isSafeInteger(row[3]) || row[3]<=0) return null
  const match=row[6]
  if(Number.isSafeInteger(match?.chessComId) && match.chessComId>0 &&
     Number.isSafeInteger(match.chessComRating) && match.chessComRating>0)
    return {source:'Chess.com',score:match.chessComRating}
  return {source:'Lichess',score:row[3]}
}
function historyPuzzle(entry){
  if(!entry) return
  return entry.personal || DATA.puzzles.find(r=>r[0]===entry.id) || DATA.legacyPuzzles.find(r=>r[0]===entry.id)
}
function puzzlePool({theme,level}=training.filter){
  if(theme==='all' && level==='all')return DATA.puzzles
  return DATA.puzzles.filter(row=>{
    if(theme!=='all' && !row[4].split(' ').includes(theme))return false
    if(level==='all')return true
    const {score}=puzzleRating(row)
    return level===(score<1000?'easy':score<1400?'medium':score<1800?'hard':'expert')
  })
}
function randomPuzzle(pool,history,current){
  const blocked=new Set(history.map(h=>h.id))
  const others=pool.filter(row=>row[0]!==current)
  const fresh=others.filter(row=>!blocked.has(row[0]))
  if(fresh.length) return fresh[Math.floor(Math.random()*fresh.length)]
  // Tiny themes may fit entirely inside the recent list. Rotate oldest first.
  return others.sort((a,b)=>history.findIndex(h=>h.id===b[0])-history.findIndex(h=>h.id===a[0]))[0] || pool[0]
}
function puzzleGame(row) {
  const board=new Chess(row[1])
  const game={moves:[],positions:[practicePosition(board)]}
  for(const uci of row[2].split(' ')){
    const number=board.moveNumber()
    game.moves.push({...board.move(uci),number})
    game.positions.push(practicePosition(board))
  }
  return game
}
function puzzleMode(on) {
  training.active=on
  $('app').classList.toggle('training',on)
  $('trainer').hidden=!on
  $('reviewTab').classList.toggle('current',!on)
  $('puzzleTab').classList.toggle('current',on)
  $('reviewTab').setAttribute('aria-pressed',String(!on))
  $('puzzleTab').setAttribute('aria-pressed',String(on))
}
function enterPuzzles(){
  if(training.active) return
  stop()
  clearSelection()
  puzzleMode(true)
  if(!training.current) nextPuzzle()
  else drawPuzzle()
}
function cancelPuzzleJob(){
  const job=training.job
  training.job=null
  job?.engine?.close()
}
function exitPuzzles(){
  cancelPuzzleJob()
  clearSelection()
  const p=training.current
  if(p.waiting) advancePuzzle(p,false)
  puzzleMode(false)
}
function nextPuzzle(){
  const pool=puzzlePool()
  openPuzzle(randomPuzzle(pool,training.history,training.current?.row[0]))
}
function openPuzzle(row,replay=false){
  const game=puzzleGame(row)
  cancelPuzzleJob()
  clearTimeout(training.current?.timer)
  clearSelection()
  // Let the player see the position before the opponent's setup move.
  const intro=canAnimate()
  const p=training.current={row,game,current:intro?0:1,flips:game.positions[1].turn==='b',scores:[],reviews:[],
    hint:0,mistakes:0,helped:false,waiting:intro,result:'',feedback:'',miss:null,view:null,replay}
  if($('modal').open) $('modal').close()
  drawPuzzle()
  if(intro) p.timer=setTimeout(()=>advancePuzzle(p),380)
}
// Save the first miss immediately. Later moves update the same history slot.
function saveAttempt(p,result){
  if(!p.entry){
    p.entry={id:p.row[0],when:Date.now()}
    if(!p.row[3]) p.entry.personal=p.row
    training.history=[p.entry,...training.history].slice(0,20)
  }
  Object.assign(p.entry,{result,mistakes:p.mistakes,firstTry:result==='solved'})
  if(!save('puzzleHistory',training.history)) notice('History is available for this session only.')
}
function recordPuzzle(result){
  const p=training.current
  if(p.result) return
  p.result=result
  p.hint=0
  p.miss=null
  saveAttempt(p,result)
}
function advancePuzzle(p,show=true){
  clearTimeout(p.timer)
  if(training.current!==p || !p.waiting) return
  p.waiting=false
  p.current++
  if(show){
    playMove(p.game.moves[p.current-1])
    drawPuzzle(true)
  }
}
function puzzleMove(move,dragged){
  const p=training.current
  if(p.waiting || p.result || p.miss || p.view!==null) return
  cancelPuzzleJob()
  const expected=p.game.moves[p.current]
  if(move.lan!==expected.lan && !move.san.endsWith('#')){
    p.mistakes++
    p.hint=0
    p.miss={...move,number:expected.number}
    p.feedback=move.san+' misses the tactic. Try a different move.'
    saveAttempt(p,'missed')
    playMove(move)
    drawPuzzle(!dragged)
    checkAttempt(p,p.miss)
    return
  }
  if(move.lan!==expected.lan){
    // Any immediate checkmate wins, including a different mating square.
    p.game.moves.splice(p.current,Infinity,{...move,number:expected.number})
    p.game.positions.splice(p.current+1,Infinity,practicePosition(new Chess(move.after)))
  }
  p.current++
  p.hint=0
  p.feedback=''
  playMove(move)
  if(p.current===p.game.moves.length) recordPuzzle(p.mistakes || p.replay?'retried':p.helped?'assisted':'solved')
  else {
    p.waiting=true
    p.timer=setTimeout(()=>advancePuzzle(p),prefs.animations?480:240)
  }
  drawPuzzle(!dragged)
}
// Keep the live attempt on its own ply. A wrong move adds a visible step,
// but never grants access to the correct move at that same index.
function puzzleCursor(p){
  const live=p.current+Number(!!p.miss)
  return {at:p.view??live,limit:p.result?p.game.moves.length:live}
}
function puzzleStep(p,target){
  if(p.waiting || !Number.isInteger(target)) return
  const {at,limit}=puzzleCursor(p)
  const next=Math.max(0,Math.min(target,limit))
  if(next===at) return
  if(p.result) p.current=next
  else p.view=next===limit?null:next
  const moved=Math.max(at,next)
  playMove(p.miss && moved===limit?p.miss:p.game.moves[moved-1])
  drawPuzzle(true)
}
function puzzleAction(act,id){
  const p=training.current
  if(act==='pzHistory') return puzzleHistory()
  if(act==='pzRecent'){
    const entry=training.history[Number(id)]
    const row=historyPuzzle(entry)
    if(row) return openPuzzle(row,true)
  }
  if(act==='pzPersonal') return personalPuzzle()
  if(act==='pzStep') return puzzleStep(p,Number(id))
  if(p.view!==null) return
  if(act==='pzAgain' && p.result) return openPuzzle(p.row,true)
  if(act==='pzNext'){
    if(!p.result && !p.mistakes) recordPuzzle('skipped')
    return nextPuzzle()
  }
  if(p.waiting) return
  if(p.result) return
  cancelPuzzleJob()
  if(act==='pzRetry' && p.miss){
    p.miss=null
    p.feedback=''
    drawPuzzle(true)
    return
  }
  if(p.miss && act!=='pzReveal') return
  if(act==='pzHint'){
    p.helped=true
    p.feedback=''
    p.hint=Math.min(2,p.hint+1)
    drawPuzzle()
    if(p.hint===1) chooseSquare(p.game.moves[p.current].from)
  }
  if(act==='pzReveal'){
    const fromMiss=!!p.miss
    recordPuzzle('revealed')
    p.current=Math.min(p.current+1,p.game.moves.length)
    drawPuzzle(!fromMiss)
  }
}

// Use an isolated, short-lived worker. A response must never replace feedback
// on a new attempt or a different puzzle.
async function puzzleSearch(task,work) {
  cancelPuzzleJob()
  const job={task}
  training.job=job
  for(const transport of [browserWorker,inPageEngine]){
    try {
      job.engine=createEngine(transport(DATA.binary))
      await job.engine.ready()
      if(training.job!==job) return
      const result=await work(job)
      if(training.job===job) return result
      return
    } catch(error) {
      if(training.job!==job) return
      if(transport===inPageEngine) return null
    } finally {
      if(training.job===job) {job.engine?.close();job.engine=null}
    }
  }
}
async function checkAttempt(p,move){
  const pos=practicePosition(new Chess(move.after))
  if(pos.end) {p.feedback=move.san+' leads to a draw.';return drawChallenge(p)}
  const answer=await puzzleSearch('attempt',async job=>{
    const [best]=await job.engine.evaluate({positions:[pos],moves:[]},0,10)
    const response=variation(pos,best,1)[0]
    return response && move.san+' allows '+response.san+', which '+idea(response)+'.'
  })
  if(answer && training.active && training.current===p && p.miss===move){
    p.feedback=answer
    const message=$('challenge').querySelector('.pzFeedback')
    if(message) message.textContent=answer
  }
}
function puzzleTags(row){
  const tags=row[4].split(' ')
  return Object.keys(puzzleLabels).filter(t=>tags.includes(t) && !(t==='mate' && tags.some(x=>x.startsWith('mateIn'))))
}
function puzzleName(row){
  return puzzleLabels[puzzleTags(row)[0]] || 'Find the best move'
}
function puzzleHistory(){
  const items=training.history.map((entry,i)=>{
    const row=historyPuzzle(entry)
    if(!row) return ''
    const rating=puzzleRating(row)
    return '<button class="gameEntry" data-act="pzRecent" data-id="'+i+'"><span><strong>'+html(puzzleName(row))+' · '+(rating?rating.source+' '+rating.score:'My games')+'</strong><small>'+
      html(new Date(entry.when).toLocaleString())+' · '+entry.mistakes+' miss'+(entry.mistakes===1?'':'es')+'</small></span><b class="pzOutcome '+entry.result+'">'+puzzleOutcomes[entry.result]+'</b>'+icon('next',15)+'</button>'
  }).join('')
  modal('Last 20 attempts','<p class="help">Choose an attempt to try it again. History stays in this browser.</p>'+items,'puzzleHistory')
}

// First filter using already saved scores. Re-check the best move and the
// original mistake at equal depth before offering a one-move exercise.
function clearTactic(before,after,sign){
  if(!before?.[1] || !after?.[0]) return false
  const [best,second]=before
  if(best.pv[0]===second.pv[0]) return false
  // A missed mate is instructive even when another move still wins material.
  if(best.mate*sign>0 && second.mate*sign<=0 && after[0].mate*sign<=0) return true
  const win=best.cp*sign, alternative=second.cp*sign, played=after[0].cp*sign
  return win>=110 && alternative<100 && played<100 && win-Math.max(alternative,played)>=145
}
function reviewCandidates(game,scores,username){
  const list=[]
  const mine=Object.keys(game.players).find(c=>username && game.players[c].name.toLowerCase()===username.toLowerCase())
  for(let i=1;i<game.moves.length;i++){
    const m=game.moves[i], sign=multiplier(m.color)
    if((mine && m.color!==mine) || !clearTactic(scores[i],scores[i+1],sign) || m.lan===scores[i][0].pv[0]) continue
    const id='local-'+new Chess(game.positions[i].fen).hash()
    list.push({game,i,sign,id})
  }
  return list
}
async function personalPuzzle(){
  const username=String(keep('lastUser',''))
  modal('From my games','<p class="help" id="pzFinding">Checking your completed reviews for missed wins…</p>','generatePuzzle')
  const candidates=new Map()
  function collect(game,scores){
    for(const c of reviewCandidates(game,scores,username)) candidates.set(c.id,c)
  }
  if(state.done && !state.isDemo) collect(state.game,state.scores)
  for(const entry of recent){
    try{collect(readGame(entry.pgn),entry.cached.scores)}catch{}
  }
  const empty='No clear missed wins found yet. Finish reviewing more games and try again.'
  if(!candidates.size){$('pzFinding').textContent=empty;return}
  $('pzFinding').textContent='Stockfish is checking for a single winning move…'
  const row=await puzzleSearch('generate',async job=>{
    const remaining=[...candidates.keys()].map(id=>[id])
    for(let trial=0;trial<6 && remaining.length;trial++){
      const pick=randomPuzzle(remaining,training.history,training.current.row[0])
      remaining.splice(remaining.indexOf(pick),1)
      const {game,i,sign,id}=candidates.get(pick[0])
      const before=await job.engine.evaluate(game,i,12)
      if(training.job!==job) return
      const after=await job.engine.evaluate(game,i+1,12)
      if(training.job!==job) return
      const best=before[0].pv[0]
      if(!clearTactic(before,after,sign) || best===game.moves[i].lan) continue
      const prev=game.moves[i-1],answer=variation(game.positions[i],before[0],1)[0]
      const tags=answer.san.endsWith('#')?'mate mateIn1':answer.promotion?'promotion':'advantage'
      const source=game.players.w.name+' vs '+game.players.b.name+' · Played '+prefix(game.moves[i])+game.moves[i].san
      return [id,prev.before,prev.lan+' '+best,0,tags,source]
    }
    return false
  })
  if(row===undefined || screen!=='generatePuzzle' || !$('modal').open) return
  if(row) return openPuzzle(row)
  $('pzFinding').textContent=row===null?'Stockfish could not finish. Try again.':empty
}
function drawPuzzle(animate=false){
  const p=training.current
  drawBoard(animate)
  const player=p.game.positions[1].turn
  const who=(color)=>'<div class="portrait '+color+'">'+pieceImg(color,'k')+'</div><div class="who"><strong>'+
    side(color)+'</strong><span>'+(color===player?'You':'Opponent')+'</span></div>'
  $('topPlayer').innerHTML=who(p.flips?'w':'b')+'<button class="smallIcon" data-act="flip" aria-label="Flip puzzle board">'+icon('flip')+'</button>'
  const {at,limit}=puzzleCursor(p)
  const wrong=p.view===null && p.miss
  const last=wrong || p.game.moves[at-1]
  const arrow=(dir,label,target)=>'<button data-act="pzStep" data-id="'+target+'" aria-label="'+label+'" title="'+label+'" '+
    (p.waiting || target<0 || target>limit?'disabled':'')+'>'+icon(dir,22)+'</button>'
  $('bottomPlayer').innerHTML=who(p.flips?'b':'w')+
    '<div class="pzNav" role="group" aria-label="Puzzle moves">'+arrow('prev','Previous move',at-1)+
    '<span class="pzLast'+(wrong?' wrong':'')+'">'+(last?prefix(last)+last.san:'Start')+'</span>'+
    arrow('next','Next move',at+1)+'</div>'
  drawChallenge(p)
  drawPuzzleOptions()
  drawPuzzleStats()
}
function drawChallenge(p){
  const {game,row,result,feedback,hint,waiting}=p
  const reviewing=p.view!==null
  const i=p.view??p.current
  const miss=!reviewing && p.miss
  const solved=result==='solved'||result==='assisted'||result==='retried'
  const turn=side(game.positions[i||1].turn)
  const status=reviewing?'Reviewing moves':miss?'Incorrect':result==='retried'?'Solved on retry':solved?'Puzzle solved':result?'Solution':!i?'Opponent to move':waiting?'Correct move':turn+' to move'
  const shown=game.moves[i-1]
  const description=reviewing || (result && !i)?(!i?'Before the setup move.':i===1?'After the setup move.':prefix(shown)+shown.san+' · '+side(game.positions[i].turn)+' to move.'):
    !i?'Watch the opening move.':result?(i===1?'Start of the puzzle. Step through the solution below.':shown.san+' '+idea(shown)+'.'):
    waiting?'Your opponent is replying…':feedback || (hint===1?'Look for a move with the '+names[game.moves[i].piece]+' on '+game.moves[i].from+'.':
      hint===2?'Follow the arrow on the board.':i>1?'Good move. Find the follow-up.':'Find the best move for '+turn+'.')
  const visible=game.moves.slice(1,result?undefined:p.current)
  const sequence=visible.map((m,k)=>'<button data-act="pzStep" data-id="'+(k+2)+'" '+(waiting?'disabled':'')+' class="'+(i===k+2?'selected':'')+'">'+prefix(m)+m.san+'</button>').join('')
  const rating=puzzleRating(row)
  const source=row[3]?'<a href="https://lichess.org/game/'+html(row[5])+'" target="_blank" rel="noreferrer">View game ↗</a>':html(row[5])
  const tone=miss?'miss':solved || (waiting && i)?'win':''
  const action=(act,label,symbol,css,disabled=false)=>'<button class="'+css+'" data-act="pz'+act+'" '+(disabled?'disabled':'')+'>'+icon(symbol,17)+label+'</button>'
  const score=rating?'<span class="pzScore"><span>'+rating.source+' rating</span><strong>'+rating.score+'</strong></span>':
    '<span class="pzScore"><span>My games</span><strong>Unrated</strong></span>'
  $('challenge').innerHTML='<div class="spread pzTop"><h1>Puzzle training</h1>'+score+'</div>'+
    (miss?'<div class="pzIncorrect"><h2>'+icon('cross',26)+status+'</h2><p class="pzFeedback">'+html(description)+'</p></div>':
    '<div class="pzState '+tone+'"><div class="pzSymbol">'+(tone?icon('tick',27):pieceImg(game.positions[i].turn,'k'))+'</div>'+
    '<div><h2>'+status+'</h2><p>'+html(description)+'</p></div></div>')+
    (result?'<div class="pzTags">'+puzzleTags(row).slice(0,4).map(t=>'<span>'+puzzleLabels[t]+'</span>').join('')+'</div>':'')+
    (sequence?'<div class="sequence pzLine"><button data-act="pzStep" data-id="1" '+(waiting?'disabled':'')+' class="'+(i===1?'selected':'')+'">Setup</button>'+sequence+'</div>':'')+
    '<div class="pzActions">'+(reviewing?'<button class="primary" data-act="last">Return to puzzle'+icon('next',17)+'</button>':
      miss?action('Retry','Retry','retry','primary pzRetry')+action('Reveal','Solution','line','outline')+action('Next','Skip','next','textLink'):
      result?action('Again','Retry','retry','outline')+action('Next','Next puzzle','next','primary'):
      action('Hint',hint?'More help':'Hint','bulb','outline',waiting||hint===2)+action('Reveal','Solution','line','outline',waiting)+action('Next','Skip','next','textLink',waiting))+'</div>'+
    '<div class="pzSource">'+(row[3]?'Lichess · #'+html(row[0]):'From your reviews')+(result?'<span>'+source+'</span>':'')+'</div>'
}
function drawPuzzleOptions(){
  const {level,theme}=training.filter
  const select=(id,title,items,chosen)=>'<label>'+title+'<select id="'+id+'">'+Object.entries(items).map(([k,v])=>
    '<option value="'+k+'" '+(chosen===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
  const n=puzzlePool().length
  $('puzzleOptions').innerHTML='<div class="spread"><h2>Practice</h2><span class="pzCount">'+icon('shuffle',15)+n.toLocaleString('en-US')+' puzzle'+(n===1?'':'s')+'</span></div>'+
    '<div class="pzFilters">'+select('pzTheme','Theme',{all:'Mixed themes',...puzzleLabels},theme)+select('pzLevel','Difficulty',puzzleLevels,level)+'</div>'+
    '<button class="pzPersonal" data-act="pzPersonal">'+icon('history',20)+'<span>From my games<small>Find a missed win with Stockfish</small></span>'+icon('next',18)+'</button>'
}
function drawPuzzleStats(){
  const h=training.history
  const wins=h.filter(entry=>entry.result==='solved').length
  const streak=h.findIndex(entry=>entry.result!=='solved')
  const dots=Array.from({length:20},(_,i)=>{
    const entry=h[i]
    if(!entry) return '<span></span>'
    const label=puzzleOutcomes[entry.result]+' · Retry puzzle'
    return '<button class="'+entry.result+'" data-act="pzRecent" data-id="'+i+'" title="'+label+'" aria-label="'+label+'">'+
      icon(({solved:'tick',assisted:'bulb',missed:'cross',retried:'retry',revealed:'line',skipped:'next'})[entry.result],15)+'</button>'
  }).join('')
  $('puzzleStats').innerHTML='<div class="spread"><h2>Last 20 attempts</h2><button class="textLink" data-act="pzHistory" '+(!h.length?'disabled':'')+'>History '+icon('next',15)+'</button></div>'+
    '<div class="pzDots">'+dots+'</div><div class="spread pzCaption">'+(h.length?'<span>'+wins+' of '+h.length+' solved first try</span><span>Streak · '+(streak===-1?h.length:streak)+'</span>':'Your results will appear here as you play.')+'</div>'
}
