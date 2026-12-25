import { Chess, DEFAULT_POSITION } from '../vendor/chess.mjs'

export const names = { p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king' }
export const value = { p:1, n:3, b:3, r:5, q:9, k:100 }
export const opponent = c => c === 'w' ? 'b' : 'w'
export const side = c => c === 'w' ? 'White' : 'Black'
export const prefix = m => m.number + (m.color === 'w' ? '. ' : '... ')
export const tag = str => str && !/^[?.\s*-]+$/.test(str) ? str : ''
export function splitGames(text) {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
    .split(/\n(?=\s*\[Event\s+")|(?<=1-0|0-1|1\/2-1\/2|\*)\s*\n\s*\n(?=\[|\d+\.)/)
    .map(s => s.trim()).filter(Boolean)
}
// PGN clocks are recorded after a move. Keep the original tags for export and
// do arithmetic in milliseconds so a premove can be distinguished from no data.
function parseTime(raw) {
  if (!raw || !/^(?:\d{1,6}:){0,2}\d{1,6}(?:\.\d{1,6})?$/.test(raw)) return null
  const parts = raw.split(':').map(Number)
  if (parts.slice(1).some(n=>n>=60)) return null
  return Math.round(parts.reduce((total,n)=>total*60+n,0)*1000)
}
export function clockText(ms) {
  const pad = n => String(n).padStart(2,'0')
  const hours = Math.floor(ms/3600000)
  const fraction = ms%1000 ? String(ms%1000).padStart(3,'0').replace(/0+$/,'') : ''
  return (hours ? hours+':' : '') + pad(Math.floor(ms/60000)%60) + ':' +
    pad(Math.floor(ms/1000)%60) + (fraction ? '.'+fraction : '')
}
function moveTimer(control, fromStart) {
  // Only a single period with a fixed increment has an unambiguous clock delta.
  const tc = control?.match(/^(\d{1,7})(?:\+(\d{1,6}(?:\.\d{1,3})?))?$/)
  const base = fromStart && tc ? Number(tc[1])*1000 : null
  const increment = tc ? Math.round(Number(tc[2] || 0)*1000) : null
  const previous = {w:base,b:base}
  let elapsed = fromStart ? 0 : null, elapsedEstimated = false
  return (color,comment='') => {
    const clk = comment.match(/\[%clk\s+([\d:.]+)\s*\]/i)?.[1]
    const emt = comment.match(/\[%emt\s+([\d:.]+)\s*\]/i)?.[1]
    const remaining = parseTime(clk), recorded = parseTime(emt)
    let spent = recorded
    if (spent === null && remaining !== null && previous[color] !== null && increment !== null) {
      const delta = previous[color] + increment - remaining
      if (delta >= 0) spent = delta
    }
    // A gap invalidates this player's next delta and the running game total.
    previous[color] = remaining
    elapsed = elapsed !== null && spent !== null ? elapsed + spent : null
    if (remaining === null && recorded === null) return null
    const estimated = recorded === null && spent !== null
    elapsedEstimated ||= estimated
    return {clk:remaining === null ? null : clk, emt:recorded === null ? null : emt,
      remaining, spent, estimated, elapsed, elapsedEstimated}
  }
}
export function readGame(input, openings = {}) {
  const pgn = input.trim().replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ')
    .replace(/^[^[";\n].*$/gm, line => line.replace(/\b0-0-0\b/g,'O-O-O').replace(/\b0-0\b/g,'O-O').replace(/½[-–]½/g,'1/2-1/2').replace(/([1-8+#?!]),\s*/g,'$1 '))
  if (pgn.length > 500000) throw new Error('Choose a single game under 500 KB.')
  const chess = new Chess()
  try {
    chess.loadPgn(pgn)
  } catch (err) {
    const token = err.message.match(/Invalid move in PGN:\s*(\S+)/)?.[1]
    const location = err.location?.start
    throw new Error(token ? 'Illegal move “' + token.slice(0,25) + '” after ' + (chess.history().slice(-1)[0] || 'the starting position') + '. Check the move order.'
      : 'Could not read the game' + (location ? ' at line ' + location.line + ', column ' + location.column : '') + '. Paste PGN or moves such as 1. e4 e5 2. Nf3 Nc6.')
  }
  const headers = chess.getHeaders()
  if (tag(headers.Variant) && !/^(standard|chess|normal)$/i.test(headers.Variant)) throw new Error('Only standard chess is supported.')
  const history = chess.history({verbose:true})
  if (!history.length) throw new Error('Add at least one move to start a review.')
  if (history.length > 1200) throw new Error('Choose a game with fewer than 600 move pairs.')
  const comments = new Map(chess.getComments().map(({fen,comment}) => [fen,comment]))
  const start = history[0].before
  const board = new Chess(start)
  if (board.isAttacked(board.findPiece({type:'k',color:opponent(board.turn())})[0], board.turn())) throw new Error('Invalid starting position. The side that just moved left its king in check.')
  const players = {}
  for (const c of ['w','b']) {
    const label = side(c)
    players[c] = { name:tag(headers[label]) || label, rating:tag(headers[label+'Elo']) || '' }
  }
  const positions = [], moves = []
  let opening = '', book = start === DEFAULT_POSITION
  const clocks = {w:'',b:''}
  const timing = moveTimer(headers.TimeControl, start === DEFAULT_POSITION)
  const addPosition = last => {
    const end = positionEnd(board,last)
    positions.push({fen:board.fen(), turn:board.turn(), number:board.moveNumber(), end, clocks:{...clocks}})
  }
  addPosition(false)
  for (const [i, m] of history.entries()) {
    if (positions[i].end) throw new Error('Moves found after the game ended.')
    const number = board.moveNumber()
    board.move(m)
    const time = timing(m.color, comments.get(m.after))
    clocks[m.color] = time?.clk ? clockText(time.remaining) : ''
    const found = openings[board.hash()]
    if (found && start === DEFAULT_POSITION) opening = found
    book = book && !!found
    moves.push({ ...m, number, book, time })
    addPosition(i === history.length-1)
  }
  const final = positions.at(-1)
  const declaredResult = ['1-0','0-1','1/2-1/2'].includes(headers.Result) ? headers.Result : ''
  const result = final.end === 'Checkmate' ? (final.turn === 'w' ? '0-1' : '1-0') : declaredResult || (final.end ? '1/2-1/2' : '*')
  const declared = tag(headers.Opening) || tag(headers.ECOUrl)?.split('/').pop()?.replace(/-\d+-.*/, '').replace(/-/g,' ')
  return { pgn, headers, players, positions, moves, result, opening: tag(headers.Opening) || opening || declared || (start === DEFAULT_POSITION ? 'Standard game' : 'Custom position') }
}

export function positionEnd(board, checkDraw=true) {
  return board.isCheckmate() ? 'Checkmate' : board.isStalemate() ? 'Stalemate'
    : board.isInsufficientMaterial() ? 'Insufficient material'
    : checkDraw && board.isThreefoldRepetition() ? 'Threefold repetition'
    : checkDraw && board.isDrawByFiftyMoves() ? 'Fifty-move rule' : ''
}

export function variation(pos, line, limit=12) {
  const chess = new Chess(pos.fen)
  const moves = []
  for (const lan of line?.pv?.slice(0,limit) || []) {
    const number = chess.moveNumber()
    const move = chess.move(lan)
    moves.push({...move, number})
  }
  return moves
}

export function formatScore(line, digits=1) {
  if (!line) return '–'
  if (line.mate === 0) return line.cp > 0 ? '1–0' : '0–1'
  if (line.mate) return (line.mate < 0 ? '−' : '') + 'M' + Math.abs(line.mate)
  const score = (Math.abs(line.cp)/100).toFixed(digits)
  return (Number(score) === 0 ? '' : line.cp > 0 ? '+' : '−') + score
}

export function annotated(game, scores, reviews, explanation, full=false) {
  const chess = new Chess(game.positions[0].fen)
  for (const [key,val] of Object.entries(game.headers)) {
    if (/^[a-z]\w*$/i.test(key)) chess.setHeader(key,String(val).replace(/["\r\n]/g,"'"))
  }
  chess.setHeader('Result', game.result)
  chess.setHeader('Annotator',full?'Tempo / Stockfish 19 Full':'Tempo / Stockfish 19 Lite')
  for (const [i,m] of game.moves.entries()) {
    chess.move(m.lan)
    const score = scores[i+1]?.[0], review = reviews[i+1]
    const tags = [m.time?.clk && '[%clk '+m.time.clk+']', m.time?.emt && '[%emt '+m.time.emt+']'].filter(Boolean)
    if (!score || !review) {
      if (tags.length) chess.setComment(tags.join(' '))
      continue
    }
    const best = variation(game.positions[i], scores[i][0], 5)
    const reply = variation(game.positions[i+1], score, 4)
    const ev = score.mate === 0 ? 'Checkmate' : '[%eval ' + (score.mate ? '#'+score.mate : (score.cp/100).toFixed(2)) + ']'
    const text = explanation?.(game,scores,reviews,i+1) || ''
    chess.setComment([ev, ...tags, review.label+'.', text,
      'Best line ' + best.map(b=>b.san).join(' ') + '.', reply.length ? 'Continuation '+reply.map(b=>b.san).join(' ')+'.' : ''].filter(Boolean).join(' '))
  }
  return chess.pgn()
}
