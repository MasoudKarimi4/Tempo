// UCI transport is shared by the browser worker and the offline Node test harness.
export function createEngine(transport) {
  let active, timer, closed = false, failure
  function fail(error) {
    clearTimeout(timer)
    failure = error
    active?.reject(error)
    active = undefined
  }
  transport.receive(line => {
    if (!active || typeof line !== 'string') return
    if (line.startsWith('info depth')) {
      const m = line.match(/depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+) .*? pv (.*)/)
      if (!m || /upperbound|lowerbound/.test(line)) return
      const sign = active.sign, rank = Number(m[2]) - 1
      const mate = m[3] === 'mate' ? Number(m[4]) * sign : null
      const cp = mate === null ? Number(m[4]) * sign : Math.sign(mate) * (30000 - Math.abs(mate))
      active.lines[rank] = { depth: Number(m[1]), cp, mate, pv: m[5].trim().split(/\s+/).slice(0, 16) }
    } else if (line.startsWith(active.until)) {
      clearTimeout(timer)
      const search = active
      active = undefined
      if (search.until === 'bestmove' && !search.lines[0]) {
        search.reject(new Error('Stockfish returned no legal variation.'))
      } else search.resolve(search.lines)
    }
  }, err => fail(new Error('Engine error. ' + (err?.message || 'The local Stockfish worker stopped.'))))
  function wait(commands, until, sign) {
    if (failure || closed) return Promise.reject(failure || new Error('Stopped'))
    return new Promise((resolve, reject) => {
      active = { until, sign, lines: [], resolve, reject }
      const starting = until !== 'bestmove'
      const searchLimit = /go depth (8|11)\b/.test(commands.at(-1)) ? 12000 : 60000
      timer = setTimeout(() => fail(new Error(starting ?
        'Stockfish did not finish starting. Check that WebAssembly is enabled in this browser.' :
        'Position search stalled. Try Quick in Settings.')), starting ? (transport.full ? 30000 : 8000) : searchLimit)
      commands.forEach(transport.send)
    })
  }
  return {
    async ready() {
      await wait(['uci'], 'uciok')
      await wait(['setoption name MultiPV value 2', 'setoption name Hash value 32', 'ucinewgame', 'isready'], 'readyok')
    },
    async evaluate(game, i, depth) {
      const pos = game.positions[i]
      if (pos.end) {
        const cp = pos.end === 'Checkmate' ? (pos.turn === 'b' ? 30000 : -30000) : 0
        return [{ cp, mate: cp ? 0 : null, depth: 0, pv: [] }]
      }
      // Preserve repetitions in the engine's history, including games with a FEN start.
      const moves = game.moves.slice(0, i).map(m => m.lan).join(' ')
      const command = 'position fen ' + game.positions[0].fen + (moves ? ' moves ' + moves : '')
      return wait([command, 'go depth ' + depth], 'bestmove', pos.turn === 'w' ? 1 : -1)
    },
    close() {
      closed = true
      fail(new Error('Stopped'))
      transport.close()
    }
  }
}

// This function runs identically in a dedicated worker and in the fallback.
// stockfishFactory is bundled by scripts/build.mjs from the pinned release.
async function openStockfish(bytes, listener) {
  const factory = stockfishFactory()
  const sf = await factory({wasmBinary:bytes, listener})
  while(sf._isReady && !sf._isReady()) await new Promise(resolve=>setTimeout(resolve,10))
  return async command => {
    while (sf._isSearching?.()) await new Promise(resolve=>setTimeout(resolve,4))
    await sf.ccall('command',null,['string'],[command],{async:command.startsWith('go ')})
  }
}

function startWorker() {
  let pending
  const report = e => self.postMessage({error:String(e?.message || e)})
  self.onunhandledrejection = event => report(event.reason)
  self.onmessage = ({data}) => {
    if (data.bytes) {
      pending = openStockfish(data.bytes,line=>self.postMessage(line))
    } else {
      pending = pending.then(async send=>{await send(data);return send})
    }
    pending.catch(report)
  }
}

export function browserWorker(binary) {
  const full = typeof binary !== "string"
  const bytes = full ? binary : Uint8Array.from(atob(binary), c=>c.charCodeAt(0))
  const source=[full ? 'const stockfishFactory='+fullFactory.toString()+';' : stockfishFactory,openStockfish,startWorker].map(fn=>fn.toString()).join('\n')+'\nstartWorker()'
  const jsUrl = URL.createObjectURL(new Blob([source], {type:'text/javascript'}))
  let worker
  try { worker = new Worker(jsUrl) }
  catch(err) { URL.revokeObjectURL(jsUrl);throw err }
  return {
    full,
    send: cmd => worker.postMessage(cmd),
    receive(onLine, onError) {
      worker.onmessage = ({data}) => data?.error ? onError(new Error(data.error)) : onLine(data)
      worker.onerror = onError
      worker.onmessageerror = onError
      worker.postMessage({bytes},[bytes.buffer])
    },
    close() {
      worker.terminate()
      URL.revokeObjectURL(jsUrl)
    }
  }
}

// A blocked worker should not prevent a review. Yield between positions so
// the board can repaint, and bound each search when running on the UI thread.
export function inPageEngine(binary) {
  let pending, stopped=false, report
  return {
    receive(onLine, onError) {
      report=onError
      pending=openStockfish(Uint8Array.from(atob(binary),c=>c.charCodeAt(0)),line=>{if(!stopped)onLine(line)})
      pending.catch(report)
    },
    send(cmd) {
      pending=pending.then(async send=>{
        if(cmd.startsWith('go ')) {
          await new Promise(resolve=>setTimeout(resolve,0))
          cmd+=' movetime 750'
        }
        if(!stopped) await send(cmd)
        return send
      })
      pending.catch(report)
    },
    close(){stopped=true}
  }
}

// Stream the pinned release so a slow transfer is distinguishable from a
// stalled worker. Never pass unverified bytes to WebAssembly.
const fullSize=99169054
const fullHash='mRvt4vJT67CP8B/MSCcPS5yOZrEtW9X41vUus+Ozp0A='
const fullUrl='https://unpkg.com/stockfish@19.0.2/bin/stockfish-19-single.wasm'
const localFull=()=>document.documentElement.dataset.full==='local'
let fullDownload
const fullListeners=new Set()
async function readFull(url) {
  const controller=new AbortController()
  let timer
  function resetTimeout() {
    clearTimeout(timer)
    timer=setTimeout(()=>controller.abort(),45000)
  }
  resetTimeout()
  try {
    const subtle=globalThis.crypto?.subtle
    const response=await fetch(url,{
      // Browsers buffer the entire body with fetch integrity. Keep it as
      // the verification path where Web Crypto isn't available.
      ...(!subtle && {integrity:'sha256-'+fullHash}),
      credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal
    })
    if(!response.ok) throw Error('HTTP '+response.status)
    if(!subtle) return new Uint8Array(await response.arrayBuffer())
    const reader=response.body.getReader()
    const bytes=new Uint8Array(fullSize)
    let offset=0, last=-1
    while(true) {
      const {value,done}=await reader.read()
      if(done) break
      resetTimeout()
      if(offset+value.length>fullSize) throw Error('Unexpected file size')
      bytes.set(value,offset)
      offset+=value.length
      const percent=Math.floor(offset*100/fullSize)
      if(percent!==last) {
        last=percent
        for(const report of fullListeners) report(percent)
      }
    }
    if(offset!==fullSize) throw Error('Incomplete download')
    const digest=await subtle.digest('SHA-256',bytes)
    if(btoa(String.fromCharCode(...new Uint8Array(digest)))!==fullHash) throw Error('Integrity check failed')
    return bytes
  } catch(err) {
    if(controller.signal.aborted) throw Error('No data received for 45 seconds')
    controller.abort()
    throw err
  } finally {clearTimeout(timer)}
}

async function loadFull() {
  if(localFull()) {
    try {return await readFull('/stockfish-19-single.wasm')}
    catch { /* Missing or outdated local file. Try the pinned release. */ }
  }
  return readFull(fullUrl)
}

// Share one verified buffer across reviews and variations. Only transfer copies.
export async function fullBytes(report) {
  if(report) fullListeners.add(report)
  try {
    fullDownload ??= loadFull().catch(err=>{
      fullDownload=undefined
      throw Error('Could not load Stockfish 19 Full ('+err.message+'). Try again or select Lite.')
    })
    return (await fullDownload).slice()
  } finally {fullListeners.delete(report)}
}
