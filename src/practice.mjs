// A practice line owns its board history and analysis. Only the immutable
// prefix is shared with the recorded game. The main review can keep running.
let selection, gesture, promotion, keyFile
function leaveLine() {
  clearSelection()
  promotion=null
  const previous=state.line
  state.line=null
  if(previous?.manual) state.flips=previous.originalFlip
  previous?.engine?.close()
}
function startPractice() {
  const parent=state.line
  const base=parent?.base??state.current
  const moves=parent ? parent.moves.slice(0,parent.step) : []
  const game={players:state.game.players,moves:state.game.moves.slice(0,base),
    positions:state.game.positions.slice(0,base+1)}
  const board=new Chess(game.positions[0].fen)
  for(const move of game.moves) board.move(move)
  for(const move of moves) {
    board.move(move)
    game.moves.push(move)
    game.positions.push(practicePosition(board))
  }
  return {manual:true,base,game,board,moves,step:moves.length,scores:[],reviews:[],originalFlip:state.flips,
    mode:prefs.analysisEngine,depth:Math.min(prefs.depth,11),engine:null,busy:false,error:''}
}
function practicePosition(board) {
  return {fen:board.fen(),turn:board.turn(),number:board.moveNumber(),end:positionEnd(board)}
}
function playPractice(from,to,piece,dragged=false,replace=false) {
  const prior=state.line
  if(replace && (!prior?.manual || !prior.step)) return
  const fen=replace ? prior.moves[prior.step-1].before : painted.fen
  const check=new Chess(fen)
  const candidates=check.moves({square:from,verbose:true}).filter(m=>m.to===to)
  clearSelection()
  if(training.active && painted.end) return
  if(!replace && painted.end) return notice(painted.end+'. Go back to try another move.')
  if(!candidates.length) return notice('Illegal move. '+side(check.turn())+' to move.')
  stop()
  if(candidates[0].promotion && !piece) {
    promotion={from,to,fen,dragged}
    return modal('Promote pawn','<div class="promotion">'+candidates.map(m=>
      '<button data-act="promote" data-id="'+m.promotion+'">'+pieceImg(m.color,m.promotion)+names[m.promotion]+'</button>').join('')+'</div>','promotion')
  }
  const candidate=candidates.find(m=>m.promotion===piece)
  if(!candidate) return
  if(training.active) return puzzleMove(candidate,dragged)
  const line=prior?.manual ? prior : startPractice()
  const step=line.step-Number(replace), ply=line.base+step
  if(line.game.positions[ply].end) return notice(line.game.positions[ply].end+'. Go back to try another move.')
  if(line.game.positions[ply].fen!==fen) return
  // Only truncate the abandoned continuation after validating the new move.
  while(line.game.moves.length>ply) {
    line.board.undo()
    line.game.moves.pop()
    line.game.positions.pop()
  }
  line.moves.length=step
  line.scores.length=ply+1
  line.reviews.length=ply+1
  const number=line.board.moveNumber()
  const move={...line.board.move(candidate),number}
  line.moves.push(move)
  line.game.moves.push(move)
  line.game.positions.push(practicePosition(line.board))
  line.step=step+1
  line.error=''
  state.line=line
  playMove(move)
  render(false,false,!dragged)
  scorePractice(line)
}
function finishPromotion(piece) {
  const pending=promotion
  promotion=null
  $('modal').close()
  if(pending && painted.fen===pending.fen) playPractice(pending.from,pending.to,piece,pending.dragged)
}
function followEngine(replace) {
  const line=state.line
  if(!line?.manual) return
  const i=line.base+line.step-Number(replace)
  const move=variation(line.game.positions[i],line.scores[i]?.[0],1)[0]
  if(move) playPractice(move.from,move.to,move.promotion,false,replace)
}

// Retire the old line identity so pending evaluations cannot repopulate cleared scores.
function refreshPracticeEngine(){
  const line=state.line
  if(!line?.manual || training.active || line.mode===prefs.analysisEngine) return
  const next={...line,mode:prefs.analysisEngine,scores:[],reviews:[],engine:null,busy:false,error:'',fallback:false}
  state.line=next
  line.engine?.close()
  scorePractice(next)
}

// Serialize requests per worker, prioritizing the visible position. A position
// object is also the identity of its path, even when two FENs look identical.
async function scorePractice(line) {
  if(line.mode==='off' || line.busy || line.error || state.line!==line) return
  line.busy=true
  try {
    while(state.line===line) {
      const i=line.base+line.step
      const index=(line.step ? [i-1,i] : [i]).find(k=>!line.scores[k])
      if(index===undefined) break
      const pos=line.game.positions[index]
      try {
        if(!line.engine) {
          const transport=line.fallback?inPageEngine:browserWorker
          const binary=line.mode==='full' ? await fullBytes() : DATA.binary
          if(state.line!==line) return
          line.engine=createEngine(transport(binary))
          await line.engine.ready()
          if(state.line!==line) return
          continue
        }
        const result=await line.engine.evaluate(line.game,index,line.depth)
        if(state.line!==line || pos!==line.game.positions[index]) continue
        line.scores[index]=result
        for(const k of [index,index+1]) {
          if(k>line.base && k<=line.game.moves.length)
            line.reviews[k]=grade(line.game,line.scores,k,line.reviews[k-1])
        }
        if(!training.active) {
          drawBoard()
          practiceCoach(line)
        }
      } catch(err) {
        if(state.line!==line) return
        line.engine?.close()
        line.engine=null
        if(line.mode==='lite' && !line.fallback){line.fallback=true;continue}
        line.error=err.message || 'Stockfish stopped.'
        practiceCoach(line)
        return
      }
    }
  } finally {line.busy=false}
}
function practiceCoach(line) {
  const {base,step,game,moves,scores,reviews}=line
  const i=base+step, pos=game.positions[i], m=moves[step-1]
  const review=reviews[i], label=review?.label, score=scores[i]?.[0], before=scores[i-1]?.[0]
  const better=review && !review.best && variation(game.positions[i-1],before,1)[0]
  const reply=variation(pos,score,1)[0]
  const off=line.mode==='off'
  const reason=off ? (pos.end || side(pos.turn)+' to move.') : !step ? 'Try a different move for '+side(pos.turn)+'.' :
    pos.end && pos.end!=='Checkmate' ? pos.end+' ends this variation in a draw.' :
    explain(game,scores,reviews,i)
  const engineError=line.error && (!score || (step && !review))
  const moveTitle=m?prefix(m)+m.san:'Start position'
  const evalText=score ? (step && before ? formatScore(before,2)+' → ' : '')+formatScore(score,2) : 'Analyzing…'
  const suggestion=(action,text,move)=>move?'<button data-act="'+action+'">'+text+' <b>'+move.san+'</b></button>':''
  const depth=score?.depth || before?.depth || line.depth
  $('coach').innerHTML='<div class="spread practiceHead"><span>'+icon('line',16)+'Your variation</span>'+
    '<small>'+(off?'Engine Off':(line.mode==='full'?'Full':'Lite')+' · Depth '+depth)+'</small>'+
    '<button data-act="back" class="textLink">Back to game '+icon('close',16)+'</button></div>'+
    '<div class="spread practiceMove"><h2>'+badge(label,'featured')+'<strong>'+moveTitle+'</strong>'+
    (label?'<span style="color:'+grades[label][1]+'">'+label+'</span>':'')+'</h2>'+
    (off?'':'<span class="eval" title="White evaluation">'+(engineError?'Paused':evalText)+'</span>')+'</div>'+
    '<p>'+html(engineError?line.error:reason)+'</p>'+
    '<div class="sequence practiceSteps"><button data-act="step" data-id="0" class="'+(!step?'selected':'')+'">Start</button>'+
    moves.map((move,k)=>'<button data-act="step" data-id="'+(k+1)+'" class="'+(k+1===step?'selected':'')+'">'+prefix(move)+move.san+'</button>').join('')+'</div>'+
    '<div class="suggestions">'+(engineError?'<button data-act="practiceRetry">Retry analysis</button>':'')+
    suggestion('practiceBetter','Try instead',better)+suggestion('practiceReply',step?'Play reply':'Best move',reply)+
    (pos.end?'<strong>'+html(pos.end)+'</strong>':'')+
    (step?'<button class="textLink" data-act="prev">'+icon('prev',15)+'Undo</button>':'')+'</div>'
  const selected=$('coach').querySelector('.practiceSteps .selected')
  if(selected) {
    const row=selected.parentElement
    row.scrollLeft=selected.offsetLeft-(row.clientWidth-selected.offsetWidth)/2
  }
}

function squareEl(sq){return $('board').querySelector('[data-square="'+sq+'"]')}
function clearSelection() {
  keyFile=null
  const cancelPreview=gesture?.mark
  gesture?.ghost?.remove()
  gesture=null
  if(cancelPreview) drawMarks()
  if(!selection) return
  for(const sq of [selection.from,...selection.moves.map(m=>m.to)]) {
    squareEl(sq)?.classList?.remove('chosen','legal','take','dragSource','hoverTarget')
  }
  selection=null
  $('board').classList.remove('choosing')
}
function chooseSquare(sq) {
  clearSelection()
  if(training.active && painted.end) return
  if(painted.end) return notice(painted.end+'. Go back to try another move.')
  const board=new Chess(painted.fen)
  const moves=board.moves({square:sq,verbose:true})
  if(!moves.length) return notice(board.get(sq)?.color===board.turn() ? 'That piece has no legal moves.' : side(board.turn())+' to move.')
  selection={from:sq,moves}
  $('board').classList.add('choosing')
  squareEl(sq)?.classList?.add('chosen')
  for(const m of moves) squareEl(m.to)?.classList?.add(m.captured?'take':'legal')
}
function tapSquare(sq) {
  if(selection?.from===sq) return clearSelection()
  const board=new Chess(painted.fen)
  if(selection && board.get(sq)?.color!==board.turn()) return playPractice(selection.from,sq)
  if(board.get(sq)) chooseSquare(sq)
  else clearSelection()
}
function boardKey(e) {
  if(e.key==='Enter') {
    keyFile=''
    notice('Type a square, e.g. e2, then the destination. Esc cancels.')
    return true
  }
  if(keyFile==null && !selection) return false
  if(/^[a-h]$/.test(e.key)){keyFile=e.key;return true}
  if(keyFile && /^[1-8]$/.test(e.key)) {
    const sq=keyFile+e.key
    keyFile=null
    stop()
    $('play').innerHTML=icon('play')
    tapSquare(sq)
    return true
  }
  keyFile=null
  return false
}
const marks={arrows:new Set(),circle:null,hideHint:false}
function resetMarks(){
  marks.arrows.clear()
  marks.circle=null
  marks.hideHint=false
}
function drawMarks(){
  const preview=gesture?.mark && gesture.target
  const circle=preview && preview===gesture.sq ? preview : marks.circle
  const arrows=new Set(marks.arrows)
  if(preview && preview!==gesture.sq) arrows.add(gesture.sq+preview)
  let svg=''
  if(circle){
    const [x,y]=boardPoint(circle)
    svg='<circle class="boardRing" cx="'+x+'" cy="'+y+'" r="44"/>'
  }
  for(const move of arrows) svg+='<g data-arrow="'+move+'">'+arrowShape(move,true)+'</g>'
  $('boardMarks').innerHTML=svg
}
function clearBoardMarks(){
  marks.arrows.clear()
  marks.circle=null
  drawMarks()
  if(painted.hint){
    if(training.active) {
      training.current.hint=1
      drawChallenge(training.current)
    } else marks.hideHint=true
    drawBoard()
  }
}
function bindBoard() {
  const board=$('board')
  board.oncontextmenu=e=>e.preventDefault()
  function hit(e) {
    const rect=board.getBoundingClientRect?.()
    if(!rect) return
    let col=Math.floor(8*(e.clientX-rect.left)/rect.width)
    let row=Math.floor(8*(e.clientY-rect.top)/rect.height)
    if(col<0 || col>7 || row<0 || row>7) return
    if(boardFlipped()){col=7-col;row=7-row}
    return 'abcdefgh'[col]+(8-row)
  }
  board.onpointerdown=e=>{
    if(!e.isPrimary) return
    if(e.button===2){
      const sq=hit(e)
      if(!sq) return
      e.preventDefault()
      stop()
      $('play').innerHTML=icon('play')
      clearSelection()
      gesture={mark:true,id:e.pointerId,sq,target:sq}
      board.setPointerCapture(e.pointerId)
      drawMarks()
      return
    }
    if(e.button>0) return
    clearBoardMarks()
    if(training.active && painted.end) return
    const sq=hit(e), position=sq && new Chess(painted.fen)
    const own=sq && position.get(sq)?.color===position.turn()
    const reselect=selection?.from===sq
    if(own) {
      stop()
      $('play').innerHTML=icon('play')
      chooseSquare(sq)
    }
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,sq,own,reselect}
    board.setPointerCapture(e.pointerId)
  }
  board.onpointermove=e=>{
    const g=gesture
    if(g?.mark && g.id===e.pointerId){
      const target=hit(e)
      if(target!==g.target){g.target=target;drawMarks()}
      return
    }
    if(!g?.own || g.id!==e.pointerId || !selection) return
    if(!g.ghost) {
      if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<5) return
      const source=squareEl(g.sq)
      const img=source?.querySelector('img')
      if(!img) return
      source.classList.add('dragSource')
      g.ghost=img.cloneNode()
      g.ghost.className='dragPiece'
      document.body.append(g.ghost)
      g.ghost.style.width=source.getBoundingClientRect().width+'px'
    }
    g.ghost.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0) translate(-50%,-50%)'
    const target=hit(e)
    if(target!==g.target) {
      if(g.target) squareEl(g.target)?.classList.remove('hoverTarget')
      g.target=target
      if(target && selection.moves.some(m=>m.to===target)) squareEl(target)?.classList.add('hoverTarget')
    }
  }
  board.onpointercancel=()=>{clearSelection();drawMarks()}
  board.onlostpointercapture=()=>{if(gesture) board.onpointercancel()}
  board.onpointerup=e=>{
    const g=gesture
    if(!g || g.id!==e.pointerId) return
    const dest=hit(e),dx=e.clientX-g.x,dy=e.clientY-g.y
    if(g.mark){
      gesture=null
      if(dest===g.sq) marks.circle=marks.circle===dest?null:dest
      else if(dest){
        const arrow=g.sq+dest
        if(!marks.arrows.delete(arrow)) marks.arrows.add(arrow)
      }
      return drawMarks()
    }
    if(g.own && dest && dest!==g.sq && selection) return playPractice(g.sq,dest,undefined,true)
    if(g.ghost || (g.sq && !dest)) return clearSelection()
    gesture=null
    if(g.own) {
      if(g.reselect) clearSelection()
      return
    }
    if(e.pointerType==='touch' && Math.abs(dx)>=40 && Math.abs(dx)>Math.abs(dy)*1.5)
      return action(dx<0?'next':'prev')
    if(dest && dest===g.sq) tapSquare(dest)
  }
}
