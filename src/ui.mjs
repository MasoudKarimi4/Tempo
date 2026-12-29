import { Chess } from '../vendor/chess.mjs'
import { names, value, opponent, side, prefix, readGame, tag, variation, formatScore, clockText, positionEnd } from './game.mjs'
import { fullBytes, browserWorker, createEngine, inPageEngine } from './engine.mjs'
import { classify, grade, stats, gameRating, explain, lineReason, grades, isCritical } from './review.mjs'
import { icon } from './icons.mjs'

const $ = id => document.getElementById(id)
const all = q => [...document.querySelectorAll(q)]
const html = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const keep = (key, fallback) => {try {return JSON.parse(localStorage.getItem('tempo:'+key)) ?? fallback} catch {return fallback}}
function save(key,v) {try {localStorage.setItem('tempo:'+key,JSON.stringify(v));return true} catch {return false}}
let toastTimer
function notice(message) {
  $('toast').textContent = message
  $('toast').classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(()=>$('toast').classList.remove('show'),3300)
}
const {arrows:legacyReplies=false,...storedPrefs}=keep('settings',{})
const prefs = {depth:8,engine:'lite',analysisEngine:'lite',theme:'walnut',dark:false,showArrows:legacyReplies,arrowMode:legacyReplies?'reply':'move',coords:true,sound:true,animations:true,...storedPrefs}
if(!['full','lite','off'].includes(prefs.analysisEngine)) prefs.analysisEngine='lite'
const state = {tab:'moves', flips:false, current:0, line:null, timer:null, engine:null}
const imageSet = Object.fromEntries(Object.entries(DATA.pieces).map(([k,svg])=>[k,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replaceAll('#000','#222222').replaceAll('#fff','#fffdfa'))]))
const pieceImg = (c,t) => '<img draggable="false" alt="" src="'+imageSet[c+t.toUpperCase()]+'">'
function badge(label, cls='') {
  if(!label) return ''
  const [symbol,color] = grades[label]
  return '<span title="'+label+'" aria-label="'+label+'" class="badge '+cls+'" style="--badge:'+color+'">'+ (symbol.length<3 ? symbol : icon(symbol,14))+'</span>'
}
function showSettings() {
  refreshSound()
  document.documentElement.dataset.theme = prefs.theme
  document.documentElement.classList.toggle('dark',prefs.dark)
  save('settings',prefs)
}
function loadGame(pgn, options={}) {
  const game = readGame(pgn,DATA.book)
  if(training.active) exitPuzzles()
  game.id=String(performance.now())
  stop()
  leaveLine()
  state.engine?.close()
  const isDemo = game.pgn === DATA.sample
  const result = options.cached || (isDemo && !options.reanalyze ? DATA.analysis : null)
  const scores = result?.scores || []
  Object.assign(state,{game, isDemo, scores, full:result ? !!result.full : (options.engine??prefs.engine)==='full', depth:result?.depth || prefs.depth,
    current:Math.min(game.moves.length,options.ply ?? (isDemo?34:1)), flips:options.flips??false,
    reviews:classify(game,scores), tab:'moves',line:null, engine:null, error:'', done:!!result,
    starting:!result, fullProgress:null, verifying:false, fallback:!!result?.fallback})
  if ($('modal').open) $('modal').close()
  $('meta').innerHTML = icon('book',16)+'<span title="'+html(game.opening)+'">'+html(game.opening)+'</span>'+
      (game.result!=='*'?'<b>·</b><strong>'+html(game.result.replace(/-/g,'–'))+'</strong>':'')
  render(true)
  if (!result) analyze()
}
async function analyze() {
  const {game, scores, depth, full} = state
  let active
  try {
    // Keep completed positions if the worker fails halfway through the review.
    const pending = new Set(game.positions.keys())
    let last = 0
    for (const transport of [browserWorker,inPageEngine]) {
      try {
        const binary=full ? await fullBytes(percent=>{
          if(state.game!==game) return
          state.fullProgress=percent
          engineStatus()
        }) : DATA.binary
        if(state.game!==game) return
        active = createEngine(transport(binary))
        state.engine = active
        if(full) {
          state.fullProgress=null
          graph()
          drawCoach()
        }
        await active.ready()
        if(state.game!==game) return
        state.starting=false
        graph()
        while(pending.size) {
          const i = [state.current-1,state.current,state.current+1].find(k=>pending.has(k)) ?? pending.values().next().value
          const lines = await active.evaluate(game,i,depth)
          if (state.engine!==active) return
          scores[i] = lines
          for(let k=Math.max(1,i);k<=Math.min(game.moves.length,i+2);k++) state.reviews[k] = grade(game,scores,k,state.reviews[k-1])
          pending.delete(i)
          if (performance.now()-last>155 || state.current===i) {
            render(false,true)
            last = performance.now()
          }
        }
        // Recheck both sides of a special move at a higher depth, sharing
        // positions between adjacent candidates. Keep this pass bounded.
        if(transport===browserWorker && depth<15) {
          const checks=new Set()
          const candidates=classify(game,scores).map((r,i)=>({r,i}))
            .filter(({r})=>r?.label==='Brilliant'||r?.label==='Great')
            .sort((a,b)=>Number(!!b.r.offer)-Number(!!a.r.offer)||b.r.gap-a.r.gap)
          for(const {i} of candidates.slice(0,6)) {checks.add(i-1);checks.add(i)}
          state.verifying=checks.size>0
          if(state.verifying) graph()
          const deeper=new Map()
          for(const i of checks) {
            const lines=await active.evaluate(game,i,depth+2)
            if(state.engine!==active) return
            deeper.set(i,lines)
          }
          // Publish matched scores together, keeping the original review intact on timeout.
          for(const [i,lines] of deeper) scores[i]=lines
          state.verifying=false
        }
        break
      } catch(err) {
        if(state.game!==game) return
        if(state.verifying) {state.verifying=false;break}
        if(full || transport===inPageEngine) throw err
        active?.close()
        active=state.engine=null
        state.fallback=true
        state.starting=true
        render(false,true)
      }
    }
    state.reviews = classify(game,scores)
    state.done = true
    if (!state.isDemo) remember()
    render(false,true)
  } catch(err) {
    if(state.game!==game) return
    state.starting=false
    state.error = err.message || String(err)
    render(false)
  } finally {
    active?.close()
    if (state.engine===active) state.engine=null
  }
}

function drawPlayer(c, location, moves, pos) {
  const p = state.game.players[c]
  const captured = moves.filter(m=>m.captured && m.color===c).map(m=>m.captured).sort((x,y)=>value[x]-value[y])
  const mat = new Chess(pos.fen).board().flat().filter(Boolean).reduce((sum,x)=>sum + value[x.type]*(x.color===c?1:-1),0)
  const score = stats(state.game,state.reviews,c)
  const clock = pos.clocks?.[c]
  $(location+'Player').innerHTML =
    '<div class="portrait '+c+'">'+pieceImg(c,'k')+'</div><div class="who"><strong>'+html(p.name)+'</strong>'+
    (p.rating?'<span>'+html(p.rating)+'</span>':'')+'</div>'+
    '<span class="captures">'+captured.map(t=>pieceImg(opponent(c),t)).join('')+(mat>0?'<b>+'+mat+'</b>':'')+'</span>'+
    (clock?'<span class="clock">'+icon('clock',15)+html(clock)+'</span>':'')+
    '<button data-act="summary" title="'+(state.done?'Game':'Running')+' accuracy, '+side(c)+'" class="accuracy">'+icon('target',16)+score.accuracy+(score.n?'%':'')+'</button>'
}
function indexSquare(square) {
  const i = (8-Number(square[1]))*8+square.charCodeAt(0)-97
  return boardFlipped()?63-i:i
}
// Only animate a single legal step. A jump, flip or switch between unrelated
// lines must never imply that a piece travelled across several positions.
let painted
function canAnimate(){
  return prefs.animations && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}
function animateStep(previous, current) {
  if (!canAnimate() || !previous || previous.game!==current.game || previous.flips!==current.flips) return
  const reverse = previous.last?.before === current.fen
  const m = reverse ? previous.last : current.last
  if (!m || (!reverse && previous.fen!==m.before)) return
  const square = s=>$('board').querySelector('[data-square="'+s+'"]')
  const duration=training.active && !previous.last ? 340 : 185
  function slide(a,b,promotion=false) {
    const from=indexSquare(reverse?b:a), to=indexSquare(reverse?a:b)
    const dest=square(reverse?a:b)
    const img=dest?.querySelector('img')
    if(!img?.animate) return
    const dx=(from%8-to%8)*12.5,dy=((from>>3)-(to>>3))*12.5
    const path=[{transform:'translate('+dx+'cqw,'+dy+'cqw)'},{transform:'translate(0,0)'}]
    const opts={duration,easing:'cubic-bezier(.24,.7,.25,1)'}
    img.classList.add('moving')
    if(promotion && !reverse) {
      const pawn=img.cloneNode()
      pawn.src=imageSet[m.color+'P']
      dest.append(pawn)
      pawn.animate(path,opts).onfinish=()=>pawn.remove()
      img.animate([{opacity:0},{opacity:0,offset:.85},{opacity:1}],{duration})
    } else img.animate(path,opts)
  }
  slide(m.from,m.to,!!m.promotion)
  if(m.flags.includes('k')) slide('h'+m.to[1],'f'+m.to[1])
  if(m.flags.includes('q')) slide('a'+m.to[1],'d'+m.to[1])
  if(m.captured) {
    const dest=square(m.flags.includes('e') ? m.to[0]+m.from[1] : m.to)
    if(reverse) dest?.querySelector('img')?.animate?.([{opacity:0},{opacity:1}],{duration})
    else if(dest?.insertAdjacentHTML && dest.animate) {
      dest.insertAdjacentHTML('beforeend',pieceImg(opponent(m.color),m.captured))
      const ghost=dest.lastElementChild
      ghost.animate([{opacity:1},{opacity:0}],{duration:duration*.78,fill:'forwards'}).onfinish=()=>ghost.remove()
    }
  }
}
function boardArrow({game,current:i,line,scores}) {
  if(line) return {kind:'line',move:line.moves[line.step]?.lan}
  if(i && prefs.arrowMode==='reply') {
    return {kind:'reply',move:game.positions[i].end ? null : scores[i]?.[0]?.pv?.[0]}
  }
  // The reviewed move starts one ply before the visible position.
  const last=game.moves[i-1]
  const best=scores[Math.max(0,i-1)]?.[0]?.pv?.[0]
  return {kind:'move',move:last?.san.endsWith('#') ? last.lan : best}
}
// Coordinates are stored as squares so marks follow the board when flipped.
function boardPoint(square) {
  const j=indexSquare(square)
  return [j%8*100+50,Math.floor(j/8)*100+50]
}
function arrowShape(move,manual=false) {
  const [x,y]=boardPoint(move.slice(0,2)), [tx,ty]=boardPoint(move.slice(2,4))
  const dx=tx-x,dy=ty-y
  if(manual && Math.abs(dx*dy)===20000) {
    // Knight moves follow the long leg first, then turn into the target.
    const horizontal=Math.abs(dx)===200
    const angle=horizontal?Math.sign(dy)*90:dx>0?0:180
    const start=(horizontal?Math.sign(dy)*dx:-Math.sign(dx)*dy)*.825
    return '<g transform="translate('+tx+' '+ty+') rotate('+angle+')"><path d="M0 0 -36 -26V-11H-100V11H-36V26Z"/>'+
      '<path d="M-100 0V'+start+'" fill="none" stroke="currentColor" stroke-width="22" stroke-linecap="butt"/>'+
      '<circle cx="-100" cy="0" r="11"/></g>'
  }
  const angle=Math.atan2(dy,dx)*180/Math.PI, shaft=Math.hypot(dx,dy)-35
  return '<g transform="translate('+tx+' '+ty+') rotate('+angle+')"><path d="M0 0 -36 -26V-11H-'+shaft+'v22H-36V26Z"/></g>'
}
function drawBoard(animate=false) {
  const puzzle=training.active && training.current
  const {game, current, flips, line, reviews, scores} = puzzle || state
  const reviewing=puzzle && puzzle.view!==null
  const i=reviewing?puzzle.view:current
  const miss=!reviewing && puzzle?.miss
  const pos = miss ? {fen:miss.after} : line?.step ? {fen:line.moves[line.step-1].after} : game.positions[line?.base??i]
  const last = miss || (line ? line.moves[line.step-1] : game.moves[i-1])
  const newPosition=painted?.game!==game || painted.fen!==pos.fen || painted.last!==last
  if(newPosition) resetMarks()
  const board = new Chess(pos.fen)
  const cells = board.board().flat()
  const played = game.moves.slice(0,line?.base??i).concat(line ? line.moves.slice(0,line.step):[])
  if(!puzzle) {
    drawPlayer(flips?'w':'b','top',played,pos)
    drawPlayer(flips?'b':'w','bottom',played,pos)
  }
  const practice = line?.manual
  const ply = practice ? line.base+line.step : i
  const label = practice ? (line.step ? line.reviews[ply]?.label : null) : !line && reviews[i]?.label
  const end = puzzle && (reviewing || puzzle.result || puzzle.waiting || miss) ? 'Locked' : practice ? line.game.positions[ply].end : line?.step ? positionEnd(board) : pos.end
  const isCheck = board.inCheck()
  let squares = ''
  for(let k=0;k<64;k++){
    const j = flips?63-k:k, rank=8-Math.floor(j/8), file='abcdefgh'[j%8], sq=file+rank, p=cells[j]
    const changed = last && (sq===last.to || sq===last.from)
    const checked = isCheck && p?.type==='k' && p.color===board.turn()
    const dark = (Math.floor(k/8)+k%8)%2
    const marker='marker'+(k<8?' low':'')+(k%8===7?' inset':'')
    squares += '<div data-square="'+sq+'" class="sq '+(dark?'brown':'cream')+(changed?(miss?' wrong':' moved'):'')+(checked?' checked':'')+(!end && p?.color===board.turn()?' playable':'')+'">'+
      (prefs.coords && k%8===0?'<small>'+rank+'</small>':'')+(prefs.coords && k>=56?'<small class="file">'+file+'</small>':'')+
      (p?pieceImg(p.color,p.type):'')+
      (miss?.to===sq ? '<span class="badge pzCross '+marker+'" aria-label="Incorrect">'+icon('cross',22)+'</span>':
        label && last?.to===sq ? badge(label,marker):'')+'</div>'
  }
  const {kind,move:candidate} = practice
    ? line.step ? boardArrow({game:line.game,scores:line.scores,current:ply}) : {kind:'line',move:line.moves[0]?.lan}
    : boardArrow(state)
  const hint = (practice && line.mode==='off') || marks.hideHint || reviewing ? null : puzzle ? (puzzle.hint===2 && !puzzle.result ? game.moves[i]?.lan : null)
    : prefs.showArrows && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(candidate) ? candidate : null
  if(hint) squares+='<svg class="hint" data-kind="'+kind+'" data-move="'+hint+'" aria-hidden="true" viewBox="0 0 800 800">'+arrowShape(hint)+'</svg>'
  squares+='<svg id="boardMarks" aria-hidden="true" viewBox="0 0 800 800"></svg>'
  const frame={game,fen:pos.fen,last,flips,coords:prefs.coords,label,hint,kind,end}
  const same=painted && painted.game===game && painted.fen===frame.fen && painted.flips===flips &&
    painted.coords===frame.coords && painted.last===last && painted.end===end
  const target=$('board')
  if(same && target.children?.length) {
    // Engine updates should not detach a piece in the middle of its animation.
    if(painted.label!==label || painted.hint!==hint || painted.kind!==kind) {
      const fresh=document.createElement('template')
      fresh.innerHTML=squares
      target.querySelectorAll('.marker,.hint').forEach(el=>el.remove())
      const marker=fresh.content.querySelector('.marker'), arrow=fresh.content.querySelector('.hint')
      if(marker) target.querySelector('[data-square="'+last.to+'"]').append(marker)
      if(arrow) target.append(arrow)
    }
  } else {
    clearSelection()
    target.innerHTML=squares
    drawMarks()
    if(animate) animateStep(painted,frame)
  }
  painted=frame
  if(puzzle) {
    target.setAttribute('aria-label',miss?'Incorrect move, '+miss.san+'. Choose Retry to try again.':
      (reviewing?'Reviewing puzzle. ':'Puzzle. ')+side(board.turn())+' to move. '+(last?prefix(last)+last.san:'Before setup'))
    return
  }
  $('coach').dataset.arrow=hint ? kind : ''
  const arrowLabel = kind==='line'?'Next move in line':kind==='reply'?'Best reply':'Best move'
  const help=$('boardHelp')
  help.classList.toggle('practice',!!practice)
  help.innerHTML=practice ? icon('line',16)+'Your variation · '+(end || side(board.turn())+' to move') :
    end ? html(end) : icon('line',15)+'Drag or tap a piece to try a variation'
  $('board').setAttribute('aria-label',(practice?'Your variation. ':'')+side(board.turn())+' to move. '+(last?prefix(last)+last.san:'Starting position')+'. '+(label||'')+
    (hint?' '+arrowLabel+' from '+hint.slice(0,2)+' to '+hint.slice(2)+'.':''))
  const evaluation = practice ? line.scores[ply]?.[0] : line ? scores[line.base][line.rank] : scores[i]?.[0]
  const score = (evaluation?.cp??0)*(flips?-1:1)
  const height = evaluation?.mate!==null && evaluation ? score>0?100:0 : 50+43*Math.tanh(score/520)
  $('meter').innerHTML = '<div class="advantage" style="height:'+height+'%"></div><span class="'+(score>=0?'below':'above')+'">'+formatScore(evaluation).replace('−','').replace('+','')+'</span>'
  $('meter').className = flips?'inverted':''
  $('meter').title = 'White evaluation '+formatScore(evaluation,2)+(practice?' in your variation':line?' at start of line':'')
  const count=line?line.moves.length:game.moves.length
  for (const act of ['first','prev','next','last']) document.querySelector('[data-act="'+act+'"]').disabled =
    ['first','prev'].includes(act)?(line?.step??i)===0:(line?.step??i)===count
  $('play').innerHTML=icon(state.timer?'pause':'play')
  $('play').setAttribute('aria-label',state.timer?'Pause':'Play moves')
  const arrowButton=document.querySelector('[data-act="arrows"]')
  arrowButton.setAttribute('aria-pressed',String(prefs.showArrows))
  arrowButton.title=arrowLabel+' arrow (A)'
}

function engineStatus() {
  const {game,scores,depth,error,done} = state
  const num = scores.filter(Boolean).length, total=game.positions.length
  const mode=state.fallback?'Compatibility':state.full?'Stockfish 19 Full':'Stockfish 19 Lite'
  const loading=state.starting && state.full && !state.engine
  const stage=state.verifying?'Checking moves…':
    loading ? (state.fullProgress===100?'Verifying Full…':'Loading Full'+(state.fullProgress===null?'…':' '+state.fullProgress+'%')) :
    state.starting?(state.fallback?'Starting fallback…':'Starting engine…'):
    (state.fallback?'Compatibility ':state.full?'Full · ':'Analyzing ')+num+'/'+total
  $('engineStatus').innerHTML = '<i class="dot '+(error?'failed':done?'':'loading')+'"></i>'+(error?'Retry analysis':done?mode+' <b>·</b> '+(state.fallback?'Up to depth ':'Depth ')+depth:stage)
  $('engineStatus').dataset.act=error?'retry':'settings'
  $('engineStatus').title=state.fallback?'Stockfish 19 Lite running directly in this tab, up to 750 ms per position':'Analysis settings'
  $('progress').innerHTML = !done && !error ? '<div style="width:'+(loading ? state.fullProgress??0 : 100*num/total)+'%"></div>':''
}

function graph() {
  engineStatus()
  const {game,scores,current} = state
  const total=game.positions.length
  const last = total-1, X=i=>100*i/last, Y=score=>50-44*Math.min(1,Math.max(-1,score/500))
  let paths='', segment=[]
  function finish(){
    if(!segment.length) return
    const points = segment.map(([x,y])=>x+','+y).join(' ')
    paths+='<polygon points="'+segment[0][0]+',50 '+points+' '+segment.at(-1)[0]+',50" fill="url(#shade)"/><polyline vector-effect="non-scaling-stroke" points="'+points+'" fill="none" stroke="var(--accent)" stroke-width="2.3" stroke-linejoin="round"/>'
    segment=[]
  }
  for (let i=0;i<total;i++){
    const ev=scores[i]?.[0]
    if(ev) segment.push([X(i),Y(ev.cp)])
    else finish()
  }
  finish()
  let ticks=''
  const step = [1,2,5,10,15,20,25,50,100,150].find(n => n >= last/11) || 200
  for(let j=step;j<last/2;j+=step) {
    if(2*j/last>.96) break
    ticks+='<span style="left:'+X(2*j)+'%">'+(game.moves[2*j-1]?.number||j)+'</span>'
  }
  const selected = scores[current]?.[0]
  const target = $('graph')
  target.setAttribute('aria-valuemax',last)
  target.setAttribute('aria-valuenow',current)
  target.setAttribute('aria-valuetext',(current?game.moves[current-1].san:'Start')+' '+formatScore(selected))
  target.innerHTML='<div class="plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity=".21"/><stop offset="100%" stop-color="var(--accent)" stop-opacity=".07"/></linearGradient></defs>'+
    '<path vector-effect="non-scaling-stroke" d="M0 6H100M0 94H100" stroke="var(--border)" stroke-dasharray="3 4"/><path vector-effect="non-scaling-stroke" d="M0 50H100" stroke="var(--dim)" opacity=".45"/>'+paths+'</svg>'+
    '<div class="labels"><span>+5</span><span>0</span><span>−5</span></div><div class="cursor" style="left:'+X(current)+'%">'+(selected?'<i style="top:'+Y(selected.cp)+'%"></i>':'')+'</div>'+
    '<div class="ticks"><span>0</span>'+ticks+'<span style="left:100%">'+game.moves.at(-1).number+'</span></div></div>'
}
function moveTiming(time, compact=false) {
  if (!time) return ''
  const {elapsed, elapsedEstimated, spent, estimated, remaining} = time
  const duration = (ms, approx) => (approx?'≈':'') + (ms<60000 ? ms/1000+'s' : clockText(ms))
  const at = elapsed !== null ? 'At '+duration(elapsed,elapsedEstimated) : ''
  const took = spent !== null ? duration(spent,estimated)+' spent' : ''
  const clock = remaining !== null ? clockText(remaining) : ''
  const details = [at,took,clock && clock+' left'].filter(Boolean)
  const hint = details.join(' · ') + (estimated || (at && elapsedEstimated) ? ' (≈ estimated from clocks and increment)' : '')
  if (compact) {
    return '<span class="moveTime" title="'+hint+'" aria-label="'+hint+'">'+
      '<span>'+(at || took)+'</span>'+(clock?'<span>'+icon('clock',12)+clock+'</span>':'')+'</span>'
  }
  return '<div class="timing" title="'+hint+'">'+icon('clock',15)+details.map(t=>'<span>'+t+'</span>').join('')+'</div>'
}
function drawCoach() {
  const {game,current:i,scores,reviews,line,error} = state
  if(line?.manual) return practiceCoach(line)
  const m=game.moves[i-1], pos=game.positions[i], review=reviews[i], score=scores[i]?.[0]
  if(line) {
    const lpos=game.positions[line.base], s=scores[line.base][line.rank]
    const btn=(rank,label)=>'<button data-act="rank" class="'+(line.rank===rank?'selected':'')+'" data-id="'+rank+'">'+label+' '+formatScore(scores[line.base][rank],2)+'</button>'
    $('coach').innerHTML='<div class="spread"><h2>'+icon('line')+(line.base===i?'Best continuation':'Better move')+'</h2><button class="textLink" data-act="back">Back to game '+icon('close',16)+'</button></div>'+
      '<div class="ranks">'+btn(0,'Top line')+(scores[line.base][1]?btn(1,'Alternative'):'')+'</div>'+
      '<p>'+html(lineReason(lpos,line.moves,s))+'</p><div class="sequence">'+line.moves.map((item,k)=>'<button data-act="step" data-id="'+(k+1)+'" class="'+(line.step===k+1?'selected':'')+'">'+(item.color==='w'||!k?prefix(item):'')+item.san+'</button>').join('')+'</div>'
    return
  }
  if(error) {
    $('coach').innerHTML='<h2>Analysis paused</h2><p>'+html(error)+'</p><div class="suggestions"><button data-act="retry">Try again</button>'+
      (state.full?'<button data-act="retryLite">Use Lite for this game</button>':'')+'</div>'
    return
  }
  const label = review?.label
  const before=scores[i-1]?.[0]
  const suggest=score && !pos.end && variation(pos,score,1)[0]
  const diff = review && !review.best && before?.pv.length
  const title = m ? '<strong>'+prefix(m)+m.san+'</strong>' : '<strong>Starting position</strong>'
  const expl = state.starting ? (state.fallback?'The background worker did not respond. Starting Stockfish directly in this tab…':state.full?(state.engine?'Starting Stockfish 19 Full…':'Loading Stockfish 19 Full (99 MB)…'):'Loading the built-in Stockfish engine…') : explain(game,scores,reviews,i)
  const compare = diff ? variation(game.positions[i-1],before,1)[0] : null
  $('coach').innerHTML='<div class="spread"><h2>'+(label?badge(label,'featured'):'')+title+
    (label?'<span style="color:'+grades[label][1]+'">'+label+'</span>':'')+'</h2>'+
    '<button class="eval" data-act="details" title="How was this move graded?">'+formatScore(score,2)+icon('info',14)+'</button></div>'+
    moveTiming(m?.time)+'<p>'+html(expl)+'</p>'+
    '<div class="suggestions">'+(compare?'<button data-act="better" title="Explore the engine’s choice instead">'+icon('line',17)+'Best move <b>'+compare.san+'</b></button>':'')+
    (suggest?'<button data-act="line" title="Explore the best continuation">'+(compare?'':icon('line',18))+(i?'Best reply':'Best move')+' <b>'+suggest.san+'</b></button>':pos.end?'<strong>'+html(pos.end)+'</strong>':'')+
    (suggest?'<button class="textLink" data-act="line">Show line '+icon('next',16)+'</button>':'')+'</div>'
}

function turningPoint(game,reviews,scores) {
  let index=0, loss=.04999
  reviews.forEach((r,k)=>{if(r?.loss>loss){index=k;loss=r.loss}})
  if(!index)return ''
  const m=game.moves[index-1]
  const better=variation(game.positions[index-1],scores[index-1][0],1)[0]
  return '<button class="turning" data-act="jump" data-id="'+index+'">'+badge(reviews[index].label)+
    '<span><b>Biggest swing · '+prefix(m)+m.san+'</b><small>'+side(m.color)+' could have played '+better.san+' instead. '+formatScore(scores[index-1][0],2)+' → '+formatScore(scores[index][0],2)+'</small></span>'+icon('next',16)+'</button>'
}
function ratingRow(game,reviews,scores){
  const cell=color=>{
    const rating=gameRating(game,reviews,scores,color)
    if(!rating) return '<strong>—<small>Too few moves</small></strong>'
    const {elo,base,count}=rating
    return '<strong>≈'+elo+'<small>'+(base?'PGN '+base:count+' moves')+'</small></strong>'
  }
  return '<div class="stat gameRating"><button class="textLink" data-act="details">Game Rating '+icon('info',14)+'</button>'+cell('w')+cell('b')+'</div>'
}
function drawList(centerSelected, incremental=false) {
  const {tab,game,current,scores,reviews}=state
  const list=$('list'), scroll=list.scrollTop
  all('[data-act="tab"]').forEach(el=>el.classList.toggle('active',el.dataset.id===tab))
  if (tab==='moves') {
    if (!incremental && list.dataset.tab===tab && list.dataset.game===state.game.id && list.childElementCount) {
      list.querySelector('.selected')?.classList.remove('selected')
      list.querySelector('[data-id="'+current+'"]')?.classList.add('selected')
    } else {
      const rows = new Map()
      game.moves.forEach((m,k)=>{
        const i=k+1
        if(!rows.has(m.number)) rows.set(m.number,{})
        rows.get(m.number)[m.color]='<button class="move '+(m.time?'timed ':'')+(current===i?'selected':'')+'" data-act="jump" data-id="'+i+'"><b>'+m.san+'</b>'+badge(reviews[i]?.label)+'<span class="muted">'+formatScore(scores[i]?.[0])+'</span>'+moveTiming(m.time,true)+'</button>'
      })
      list.innerHTML=[...rows].map(([n,row])=>'<div class="moveRow"><span>'+n+'.</span>'+(row.w||'<div></div>')+(row.b||'<div></div>')+'</div>').join('')
    }
  } else if (tab==='key') {
    list.innerHTML=reviews.map((r,i)=>{
      if(!r || !isCritical(r.label)) return ''
      const m=game.moves[i-1]
      return '<button class="moment '+(current===i?'selected':'')+'" data-act="jump" data-id="'+i+'">'+badge(r.label)+'<b>'+prefix(m)+m.san+'</b><span>'+r.label+'</span><small>'+formatScore(scores[i-1][0])+' → '+formatScore(scores[i][0])+'</small></button>'
    }).join('') || '<p class="empty">'+(state.done?'No major swings or exceptional moves found in this game.':'Checking for turning points…')+'</p>'
  } else {
    const w=stats(game,reviews,'w'),b=stats(game,reviews,'b')
    list.innerHTML=turningPoint(game,reviews,scores)+'<div class="stat header"><b>Accuracy</b><strong>White '+w.accuracy+(w.n?'%':'')+'</strong><strong>Black '+b.accuracy+(b.n?'%':'')+'</strong></div>'+
      (state.done?ratingRow(game,reviews,scores):'')+
      Object.keys(grades).map(label=>'<div class="stat"><span>'+badge(label)+label+'</span><b>'+w.counts[label]+'</b><b>'+b.counts[label]+'</b></div>').join('')+
      '<button class="textLink method" data-act="details">How grading works '+icon('info',16)+'</button>'
  }
  list.dataset.tab=tab
  list.dataset.game=game.id
  const selected=list.querySelector('.selected')
  if (selected && centerSelected) list.scrollTop=selected.offsetTop-(list.clientHeight-selected.clientHeight)/2
  else list.scrollTop=centerSelected?0:scroll
}
function render(centerSelected=true, incremental=false, animate=false) {
  if(training.active) return drawBoard()
  drawBoard(animate)
  graph()
  drawCoach()
  drawList(centerSelected,incremental)
}
function stop() {clearInterval(state.timer);state.timer=null}
function jump(i,main=false,quiet=false) {
  const oldLine=state.line, oldIndex=oldLine?.step??state.current
  clearSelection()
  if(main) leaveLine()
  const count=state.line?.moves.length??state.game.moves.length
  const index=Math.min(count,Math.max(0,i))
  if(index===count) stop()
  if(state.line) state.line.step=index
  else state.current=index
  if(!quiet && (oldIndex!==index || oldLine!==state.line)) {
    const moves=state.line?.moves??state.game.moves
    playMove(moves[index-1] || moves[0])
  }
  render(true,false,!quiet)
  if(state.line?.manual) scorePractice(state.line)
}
function explore(base,rank=0){
  const moves=variation(state.game.positions[base],state.scores[base][rank])
  if(!moves.length) return
  state.line={base,moves,rank,step:1}
  playMove(moves[0])
  render(true,false,true)
}
function action(act,id) {
  clearSelection()
  if(act==='puzzles') return enterPuzzles()
  if(training.active && act==='review') {exitPuzzles();return render()}
  if(training.active && act.startsWith('pz')) return puzzleAction(act,id)
  if(training.active && act==='flip') {
    training.current.flips=!training.current.flips
    return drawPuzzle()
  }
  if(training.active && ['first','last','prev','next','play','arrows','back','step','line','better','jump'].includes(act)) {
    const p=training.current
    const {at,limit}=puzzleCursor(p)
    if(['first','prev','next','last'].includes(act))
      puzzleStep(p,({first:1,last:limit,prev:at-1,next:at+1})[act])
    return
  }
  if(act==='arrows'){
    marks.hideHint=false
    prefs.showArrows=!prefs.showArrows
    showSettings()
    return drawBoard()
  }
  if(act==='sound'){
    prefs.sound=!prefs.sound
    showSettings()
    if(prefs.sound)playMove({color:state.flips?'b':'w',flags:'n'})
    return
  }
  const current=state.line?.step??state.current, playing=!!state.timer
  stop()
  $('play').innerHTML=icon('play')
  switch(act) {
    case 'first':return jump(0)
    case 'last':return jump(Infinity)
    case 'prev':return jump(current-1)
    case 'next':return jump(current+1)
    case 'jump':if(state.tab==='summary')state.tab='moves';return jump(+id,true)
    case 'step':return jump(+id)
    case 'flip':state.flips=!state.flips;return drawBoard()
    case 'review':case 'back':{
      const keepTab=act==='back' && state.line?.manual
      leaveLine()
      if(!keepTab) state.tab='moves'
      return render(true,false,true)
    }
    case 'promote':return finishPromotion(id)
    case 'practiceReply':case 'practiceBetter':return followEngine(act==='practiceBetter')
    case 'practiceRetry':state.line.error='';return scorePractice(state.line)
    case 'better':return explore(state.current-1)
    case 'line':return explore(state.current)
    case 'rank':return explore(state.line.base,+id)
    case 'summary':case 'tab':state.tab=id||'summary';return drawList(true)
    case 'play':
      if(!playing){
        if(current===(state.line?.moves.length??state.game.moves.length)) jump(0,false,true)
        state.timer=setInterval(()=>jump((state.line?.step??state.current)+1),1100)
      }
      return drawBoard()
    default: return dialogAction(act,id)
  }
}
function init() {
  initPuzzles()
  for(const el of all('[data-icon]')) el.outerHTML=icon(el.dataset.icon)
  showSettings()
  document.addEventListener('click',event=>{
    const el=event.target.closest('[data-act]')
    if(!el || el.disabled) return
    event.preventDefault()
    action(el.dataset.act,el.dataset.id)
  })
  document.addEventListener('keydown',e=>{
    if($('modal').open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,textarea,select')) return
    if(e.key==='Escape' && (selection || keyFile!=null)){clearSelection();return}
    if(e.target===$('board') && boardKey(e)) return
    const act={ArrowRight:'next',ArrowLeft:'prev',Home:'first',End:'last',f:'flip',a:'arrows',m:'sound',Escape:'back',' ':'play'}[e.key]
    if(act && !(e.key===' ' && e.target.matches('button'))){ e.preventDefault();action(act) }
  })
  const pick = e => {
    const rect=$('graph').querySelector('.plot').getBoundingClientRect()
    stop()
    jump(Math.round((e.clientX-rect.x)/rect.width*state.game.moves.length),true,e.type==='pointermove')
  }
  $('graph').onpointerdown=e=>{$('graph').setPointerCapture(e.pointerId);pick(e)}
  $('graph').onpointermove=e=>{if($('graph').hasPointerCapture(e.pointerId))pick(e)}
  bindBoard()
  $('modal').onclick=e=>{if(e.target===$('modal'))$('modal').close()}
  $('modal').onclose=()=>{
    archiveController?.abort()
    promotion=null
    if(training.job?.task==='generate') cancelPuzzleJob()
  }
  window.addEventListener('resize',()=>drawList(true))
  loadGame(DATA.sample)
}
