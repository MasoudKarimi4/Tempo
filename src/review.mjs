import { Chess } from '../vendor/chess.mjs'
import { names, value, opponent, side, prefix, variation, formatScore } from './game.mjs'

export const grades = {
  Brilliant:['!!','#099b94'], Great:['!','#367fd1'], Best:['star','#4b9957'],
  Excellent:['check','#75a25c'], Good:['thumb','#8d9c72'], Book:['book','#958171'],
  Inaccuracy:['?!','#d19416'], Mistake:['?','#e77721'], Miss:['cross','#d06551'], Blunder:['??','#d44543']
}
export const isCritical = label => ['Brilliant','Great','Blunder','Mistake','Miss'].includes(label)
const multiplier = c => c === 'w' ? 1 : -1
const capped = n => Math.min(1,Math.max(0,n))
const center = ['d4','e4','d5','e5']
export function estimate(cp, rating) {
  const scale = 0.0036 + (Math.min(2600,Math.max(400,Number(rating)||1500))-1200)*0.00000065
  return 1/(1+Math.exp(-cp*scale))
}

// Short, legal exchanges on the offered square. Each side can stop trading.
// This filters ordinary swaps without treating a pinned defender as a recapture.
function exchange(board, square, depth) {
  if (!depth) return 0
  let best=0
  for(const move of board.moves({verbose:true})) {
    if(move.to!==square || !move.captured) continue
    board.move(move)
    const gain=value[move.captured]+(move.promotion ? value[move.promotion]-1 : 0)
    best=Math.max(best,gain-exchange(board,square,depth-1))
    board.undo()
  }
  return best
}
function sacrifice(m, gap) {
  const board = new Chess(m.after)
  const initial = new Chess(m.before)
  const candidates = board.moves({verbose:true}).filter(t => value[t.captured] >= 3)
  let offer
  for(const take of candidates) {
    if (take.to!==m.to && initial.isAttacked(take.to,take.color)) {
      const uncovers=initial.attackers(take.to,m.color).includes(m.from) &&
        !board.attackers(take.to,m.color).includes(m.to)
      // Allow a critical queen offer even when the opponent declines it.
      if(!uncovers && !(take.captured==='q' && gap>=.16)) continue
    }
    const risk=value[take.captured]-(value[m.captured]||0)
    if(risk<2) continue
    board.move(take)
    const net=risk-exchange(board,take.to,3)
    board.undo()
    if (net >= 2 && (!offer || offer.net < net)) offer = { net, take }
  }
  return offer
}

export function grade(game, scores, i, previous) {
  const m = game.moves[i-1], before = scores[i-1], after = scores[i]
  if (!m || !before || !after) return null
  const sign = multiplier(m.color)
  const rating = game.players[m.color].rating
  const chance = line => estimate(line.cp * sign, rating)
  const best = m.lan === before[0].pv[0] || m.san.endsWith('#')
  const start = chance(before[0]), end = chance(after[0])
  const gap = before[1] ? Math.max(0, start - chance(before[1])) : 0
  const loss = best ? 0 : Math.max(0,start-end)
  const missedWin = !best && previous?.loss >= .1 && start >= .74 && end <= .58
  const prior=game.moves[i-2], second=before[1]
  // A safe knight recapturing a pawn is routine too. Keep risky exchange
  // sacrifices eligible when a more valuable piece lands under attack.
  const routineRecapture=prior?.captured && m.captured && prior.to===m.to &&
    (value[m.piece]<=value[m.captured] || !new Chess(m.after).isAttacked(m.to,opponent(m.color)))
  // Require two distinct options at comparable depths and a sound position
  // both before and after. Do not award routine book moves or automatic wins.
  const comparable=second?.pv?.[0] && second.pv[0]!==m.lan &&
    (before[0].depth==null || second.depth===before[0].depth)
  const special=best && comparable && !m.book && !game.positions[i].end && !routineRecapture &&
    Math.min(start,end)>=.42 && end>=start-.09 && chance(second)<.76
  const offer=special && !m.promotion && end>=.46 && gap>=.055 ? sacrifice(m,gap) : null
  const defense=special && chance(second)<.32 && end>=.42
  const breakthrough=special && chance(second)<.61 && end>=.66
  const great=special && (defense || breakthrough) && gap>=.14 && end-chance(second)>=.12
  const label = offer ? 'Brilliant'
    : great ? 'Great'
    : missedWin ? 'Miss'
    : m.book && loss < .05 ? 'Book'
    : best ? 'Best' : loss < .02 ? 'Excellent' : loss < .05 ? 'Good'
    : loss < .1 ? 'Inaccuracy' : loss < .2 ? 'Mistake' : 'Blunder'
  return {label, loss, gap, start, end, best, offer, accuracy:100*capped((Math.exp(-5*loss)-Math.exp(-5))/(1-Math.exp(-5)))}
}

export function classify(game,scores) {
  const reviews = [null]
  for (let i=1;i<=game.moves.length;i++) reviews.push(grade(game,scores,i,reviews[i-1]))
  return reviews
}
// A single-game heuristic. The anchors and shrinkage are Tempo's own
// assumptions, not a regression fitted to Chess.com ratings.
export function gameRating(game,reviews,scores,color) {
  let total=0, weight=0, count=0
  for(let i=1;i<=game.moves.length;i++){
    const r=reviews[i]
    if(!r || game.moves[i-1].color!==color || r.label==='Book' || !scores[i-1]?.[1]?.pv?.length) continue
    // Discount routine conversions, but count moves that throw the win away.
    const w=(r.start<.05 || r.start>.95) && r.loss<.05 ? .25 : 1
    total+=r.accuracy*w
    weight+=w
    count++
  }
  if(weight<5) return null
  const base=Number(game.players[color].rating)
  const rated=Number.isInteger(base) && base>=100 && base<=3500
  const quality=total/weight
  // More separation near the high end, where errors are infrequent.
  const scale=[[0,100],[55,400],[65,800],[75,1200],[83,1600],[89,2000],[94,2400],[98,2800],[100,3200]]
  let k=1
  while(k<scale.length-1 && quality>scale[k][0]) k++
  const [a,low]=scale[k-1], [b,high]=scale[k]
  const raw=low+(high-low)*(quality-a)/(b-a)
  const estimate=rated ? base+(raw-base)*weight/(weight+18) : raw
  return {elo:Math.round(estimate/50)*50,base:rated?base:null,count}
}

export function stats(game,reviews,c) {
  const items = reviews.filter((r,i)=>r && game.moves[i-1].color === c)
  const counts = Object.fromEntries(Object.keys(grades).map(label=>[label,items.filter(r=>r.label===label).length]))
  return { counts, n:items.length, accuracy:items.length ? (items.reduce((a,b)=>a+b.accuracy,0)/items.length).toFixed(1) : '–' }
}

function targets(board, m) {
  return board.board().flat().filter(p=>p && p.color!==m.color && board.attackers(p.square,m.color).includes(m.to))
    .sort((a,b)=>value[b.type]-value[a.type])
}
function pin(board, m, target) {
  if(!['r','b','q'].includes(m.piece)) return false
  const test = new Chess(board.fen())
  test.remove(target.square)
  const king = board.findPiece({type:'k',color:target.color})[0]
  return test.attackers(king,m.color).includes(m.to) && !board.attackers(king,m.color).includes(m.to)
}

// Look for a forcing sequence in an actual principal variation. Only describe
// moves up to the first quiet response by the attacking side.
function attackRun(moves) {
  const checks = []
  for (let k=0;k<moves.length;k+=2) {
    const m=moves[k]
    if(!/[+#]$/.test(m.san)) break
    checks.push(m)
  }
  if (checks.length<2) return ''
  const captures=checks.filter(m=>m.captured).map(m=>'the '+names[m.captured]+' on '+m.to)
  const victim=side(opponent(checks[0].color))
  return checks.map(m=>m.san).join(', ').replace(/, ([^,]+)$/,' and $1')+
    ' keep '+victim+' in check on every turn'+(captures.length?' while picking up '+captures.join(' and '):'')+'.'
}

export function outcome(moves) {
  if(!moves.length) return ''
  const player=moves[0].color, last=moves.at(-1)
  if (last.san.endsWith('#')) return side(last.color)+' delivers checkmate at the end of this line.'
  const attack=attackRun(moves)
  if(attack) return attack
  const gain = moves.reduce((sum,m)=>sum+(m.color===player?1:-1)*((value[m.captured]||0)+(m.promotion?value[m.promotion]-1:0)),0)
  const castled=moves.find(m=>m.flags.includes('k')||m.flags.includes('q'))
  if(gain && Math.abs(gain)>=2) {
    return 'By '+prefix(last)+last.san+', '+side(gain>0?player:opponent(player))+' has gained '+Math.abs(gain)+' points of material in this line.'
  }
  if(castled) return side(castled.color)+' gets the king off the central files with '+prefix(castled)+castled.san+'.'
  if(moves.filter(m=>m.captured==='q').length===2) return 'Both queens come off the board in this line.'
  return ''
}

export function idea(m) {
  const board = new Chess(m.after)
  const piece = names[m.promotion || m.piece]
  const desc = 'the '+piece+' on '+m.to
  const foes = targets(board, m)
  const king = foes.some(p=>p.type==='k')
  const big = foes.filter(p=>p.type!=='k' && (value[p.type]>value[m.piece] || !board.isAttacked(p.square,p.color)))
  const details = p => 'the '+names[p.type]+' on '+p.square
  const pinned = foes.find(p=>p.type!=='k' && pin(board,m,p))
  const gain = m.captured ? 'takes '+details({type:m.captured,square:m.flags.includes('e') ? m.to[0]+m.from[1] : m.to}) : ''
  if(m.san.endsWith('#')) return 'delivers checkmate. The king has no legal escape'
  if(m.promotion) return 'promotes the pawn to a '+piece+(board.inCheck()?' with check':'')
  if(m.flags.includes('k') || m.flags.includes('q')) return 'castles '+(m.flags.includes('k')?'kingside':'queenside')+', moving the king off the central files and bringing the rook to '+(m.flags.includes('k')?'f':'d')+m.to[1]
  if(king && big.length) return 'forks the king and '+details(big[0])+'. The check must be answered first'
  if(board.inCheck()) {
    const checkers = board.attackers(board.findPiece({type:'k',color:board.turn()})[0],m.color)
    if(checkers.length > 1) return 'gives double check, so the king itself must move'
    if(!king) return (gain?gain+' and ':'')+'uncovers a check from '+details({...board.get(checkers[0]),square:checkers[0]})
    const exits = board.moves().length
    return gain ? gain+' with check' : 'checks the king from '+m.to+(exits===1?', leaving only one legal reply':' and forces a response')
  }
  if(pinned) return (gain?gain+' and ':'')+'pins '+details(pinned)+' to the king'
  if(big.length>1) return 'attacks both '+details(big[0])+' and '+details(big[1])
  if(big.length) return (gain ? gain+' and ':'')+'attacks the '+(board.isAttacked(big[0].square,big[0].color)?'':'undefended ')+names[big[0].type]+' on '+big[0].square
  if(gain) return gain+(m.flags.includes('e')?' en passant':'')
  const previous = new Chess(m.before)
  if(previous.inCheck()) return m.piece==='k' ? 'moves the king out of check to '+m.to : 'blocks the check on '+m.to
  if(previous.isAttacked(m.from,board.turn()) && !board.isAttacked(m.to,board.turn())) return 'moves the '+piece+' out of attack on '+m.from+' to safety on '+m.to
  const controls = center.filter(sq=>board.attackers(sq,m.color).includes(m.to))
  if(m.piece==='p' && center.includes(m.to)) return 'claims space in the center'+(controls.length?' and controls '+controls.join(' and '):'')
  if(m.piece==='p' && ['b3','b6','g3','g6'].includes(m.to)){
    const bishop=board.get((m.to[0]==='g'?'f':'c')+(m.color==='w'?'1':'8'))
    if(bishop?.type==='b' && bishop.color===m.color) return 'clears '+m.from+' for the bishop to develop on the long diagonal'
  }
  if('bn'.includes(m.piece) && m.from[1]===(m.color==='w'?'1':'8') && m.number<=15) return 'develops the '+piece+(controls.length?' toward the center, covering '+controls.join(' and '):' off the back rank')
  if(foes.length) return 'puts pressure on '+details(foes[0])+' with '+desc
  if(controls.length) return 'uses '+desc+' to cover '+controls.join(' and ')+' in the center'
  if(m.piece==='p') {
    const passed = !board.board().flat().some(p=>p && p.type==='p' && p.color!==m.color && Math.abs(p.square.charCodeAt(0)-m.to.charCodeAt(0))<=1 && (p.square[1]-m.to[1])*multiplier(m.color)>0)
    if(passed) return 'advances a passed pawn. No enemy pawn is ahead on its file or either neighboring file'
  }
  const protects = board.board().flat().filter(p=>p && p.type!=='k' && p.color===m.color && board.attackers(p.square,m.color).includes(m.to) && !previous.attackers(p.square,m.color).includes(m.from))
    .sort((a,b)=>value[b.type]-value[a.type])
  if(protects.length) return 'brings '+desc+' into position to defend '+details(protects[0])
  if(m.piece==='r' && !board.board().flat().some(p=>p?.type==='p' && p.square[0]===m.to[0])) return 'puts the rook on the open '+m.to[0]+'-file'
  return 'repositions the '+piece+' from '+m.from+' to '+m.to
}

export function explain(game, scores, reviews, i) {
  const m = game.moves[i-1], review = reviews[i], pos = game.positions[i]
  const picked = scores[i]?.[0]
  if (!picked) return 'Stockfish is searching this position.'
  const reply = variation(pos, picked, 4)
  if (!m) return reply.length ? 'Stockfish recommends '+reply[0].san+'. It '+idea(reply[0])+'.' : pos.end
  if (!review) return 'Stockfish is comparing the positions before and after this move.'
  const options = scores[i-1]
  const better = variation(game.positions[i-1],options[0],4)
  const alt = options[1] && variation(game.positions[i-1],options[1],1)[0]
  const response = reply[0]
  const them = side(pos.turn)
  if(pos.end === 'Checkmate') return m.san+' delivers checkmate. '+them+' cannot move the king to safety, capture the checking piece or block the check.'
  if(pos.end) return pos.end+' ends the recorded line in a draw.'+(review.loss>=.05 ? ' Playing '+better[0].san+' would have kept better chances.' : '')
  if(review.offer) {
    const t = review.offer.take
    const actual = game.moves[i], follow = game.moves[i+1]
    const accepted = actual?.lan === t.lan && scores[i+1]?.[0]
    const forcing = accepted && attackRun(variation(game.positions[i+1],accepted,7))
    const consequence = forcing ? 'After '+t.san+', '+forcing
      : accepted && follow && accepted.pv[0]===follow.lan ? 'After '+t.san+', '+follow.san+' '+idea(follow)+'.'
      : m.san+' '+idea(m)+'. The engine still gives '+side(m.color)+' '+(review.end>.6?'the advantage':'a playable position')+'.'
    return side(m.color)+' offers the '+names[t.captured]+' on '+t.to+'. '+consequence
  }
  if (!review.best && review.loss>=.05) {
    const danger = picked.mate && Math.sign(picked.mate)===multiplier(pos.turn)
    const win = options[0].mate && Math.sign(options[0].mate)===multiplier(m.color)
    const consequence = danger ? 'allows '+them+' to force mate in '+Math.abs(picked.mate)+' with '+response.san :
      win ? 'misses a forced mate in '+Math.abs(options[0].mate) :
      response.to===m.to && response.captured && !reply[1]?.captured ? 'leaves the '+names[response.captured]+' on '+response.to+' open to '+response.san :
      'allows '+response.san+', which '+idea(response)
    return m.san+' '+consequence+'. Instead, '+better[0].san+' '+idea(better[0])+'.'
  }
  const main = m.san+' '+idea(m)+'.'
  if (review.label==='Great') {
    const threat=options[1].mate && Math.sign(options[1].mate)!==multiplier(m.color)
    const why=threat ? 'allows a forced mate' : review.end<.6 ? 'leaves '+side(m.color)+' in trouble' : 'gives up much of the advantage'
    return main+' The next choice, '+alt.san+', '+why+' ('+formatScore(options[1])+').'
  }
  if (review.label==='Book') return main+' This position is part of established opening theory.'
  if (picked.mate && Math.sign(picked.mate)===multiplier(m.color)) return main+' '+side(m.color)+' can now force mate in '+Math.abs(picked.mate)+'.'
  if (!review.best) return main+' Stockfish slightly prefers '+better[0].san+', which '+idea(better[0])+'.'
  if (!alt) return main+' This was the only legal move.'
  return main+(reply[1]?' After '+response.san+', '+reply[1].san+' '+idea(reply[1])+'.':'')
}

export function lineReason(pos, moves, score) {
  if (!moves.length) return pos.end
  const [a,b,c] = moves
  const main = prefix(a)+a.san+' '+idea(a)+'.'
  if(a.san.endsWith('#')) return main
  if(score.mate && Math.sign(score.mate)===multiplier(pos.turn)) return main+' This starts a forced mate in '+Math.abs(score.mate)+'.'
  if(c) return main+' If '+side(b.color)+' plays '+b.san+', '+c.san+' '+idea(c)+'. '+outcome(moves)
  return main+(b?' The engine expects '+b.san+' in reply.':'')
}
