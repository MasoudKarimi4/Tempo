// Play only when a move is visited. Stockfish's asynchronous redraws stay silent.
const clips = new Map()
let lastClip = null
function clipFor(move,flipped) {
  if(move.captured) return 'capture'
  if(/[kq]/.test(move.flags)) return 'castle'
  return move.color===(flipped?'b':'w') ? 'move-self' : 'move-opponent'
}

function silence() {
  if(lastClip) lastClip.pause()
  lastClip=null
}

function playMove(move) {
  if(!move || !prefs.sound || typeof Audio==='undefined') return
  const name=clipFor(move,state.flips)
  try {
    silence()
    if(!clips.has(name)) {
      const clip=new Audio('data:audio/wav;base64,'+DATA.sounds[name])
      clip.volume=name==='capture' ? .85 : .52
      clips.set(name,clip)
    }
    lastClip=clips.get(name)
    lastClip.currentTime=0
    lastClip.play()?.catch(()=>{})
  } catch { /* Review still works if the browser disables audio. */ }
}
function refreshSound() {
  const button=$('sound')
  button.title=prefs.sound?'Mute move sounds (M)':'Enable move sounds (M)'
  button.setAttribute('aria-label',button.title)
  button.setAttribute('aria-pressed',String(prefs.sound))
  button.innerHTML=icon(prefs.sound?'volume':'muted')
  if(!prefs.sound) silence()
}
