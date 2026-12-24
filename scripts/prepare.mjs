import {readFileSync, writeFileSync} from 'node:fs'
import {Chess} from '../vendor/chess.mjs'
import {readGame} from '../src/game.mjs'
import {localEngine} from './node-engine.mjs'

const book = {}
if(!process.argv.includes('--skip-openings')) {
  // Keep a short entry for prefixes and the precise variation once it is reached.
  const tree = new Map()
  for(const row of readFileSync('data/openings.tsv','utf8').trim().split(/\r?\n/)) {
    const [eco, name, line] = row.split('\t')
    let node = tree
    for(const san of line.replace(/\d+\.\s*/g,'').split(/\s+/)) {
      if(!node.has(san)) node.set(san, new Map())
      node = node.get(san)
    }
    node.opening = name
  }
  const board = new Chess()
  function walk(node, family) {
    for(const [san, branch] of node) {
      board.move(san)
      const name = branch.opening || family
      book[board.hash()] = branch.opening || book[board.hash()] || name || true
      walk(branch, name)
      board.undo()
    }
  }
  walk(tree,'')
  writeFileSync('data/book.json',JSON.stringify(book))
  console.log(Object.keys(book).length, 'book positions')
}
if(!process.argv.includes('--skip-game')) {
  const game = readGame(readFileSync('data/century.pgn','utf8'))
  const worker = localEngine()
  await worker.ready()
  const scores = []
  const depth = Number(process.env.DEPTH) || 15
  for(const i of game.positions.keys()) {
    const lines = await worker.evaluate(game, i, depth)
    scores.push(lines)
    console.log(i,game.moves[i-1]?.san,lines.map(l=>[l.cp,l.pv[0],l.depth].join('/')).join(' '))
  }
  worker.close()
  writeFileSync('data/century.json',JSON.stringify({depth,scores}))
}
