import engine from '../vendor/stockfish-19-lite-single.js'
import {createEngine} from '../src/engine.mjs'

export function localEngine() {
  const sf = engine()
  return createEngine({
    send: command => sf.processCommand(command),
    receive: callback => {sf.listener = callback},
    close: () => {sf.listener = () => {}}
  })
}
