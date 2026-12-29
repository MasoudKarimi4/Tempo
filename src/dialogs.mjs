import {localFull} from './engine.mjs'
import {annotated, readGame, splitGames, prefix, formatScore, tag, side} from './game.mjs'
import {icon} from './icons.mjs'
import {explain} from './review.mjs'

let archiveController, choices=[], recent=keep('history',[]), screen=''
let importer = {text:'', username:keep('lastUser',''), month:'', games:[], months:[]}
function remember() {
  const {game,scores,depth,current,flips} = state
  const entry={pgn:game.pgn,white:game.players.w.name,black:game.players.b.name,opening:game.opening,result:game.result,ply:current,flips,cached:{scores,depth,full:state.full,fallback:state.fallback}}
  recent=[entry,...recent.filter(x=>x.pgn!==entry.pgn)].slice(0,20)
  if(!save('history',recent)) notice('Browser storage is full. This review is available in this tab.')
}
function modal(title,body,kind) {
  screen=kind
  $('modalBody').innerHTML='<div class="spread dialogHead"><h2 id="dialogTitle">'+title+'</h2><button data-act="close" class="smallIcon" aria-label="Close">'+icon('close')+'</button></div>'+body
  if(!$('modal').open) $('modal').showModal()
  $('modal').scrollTop=0
}
function problem(message) {
  if($('error')) $('error').textContent=message
  else notice(message)
}
function chooseGame(pgn, extra={}) {
  try {loadGame(pgn,extra)}
  catch(e){problem(e.message)}
}
function importText(text) {
  const games=splitGames(text)
  if(games.length<2) return chooseGame(games[0]||'')
  choices=games.map(pgn=>{
    const header=k=>pgn.match(new RegExp('\\['+k+'\\s+"([^"]+)"'))?.[1]
    return {pgn,white:header('White')||'White',black:header('Black')||'Black',date:header('Date')||pgn.slice(0,30),result:header('Result')||''}
  })
  modal('Select a game','<p>'+choices.length+' games in this collection</p><div id="choices"></div><div id="error" role="alert"></div><button data-act="import" class="textLink">Back to import</button>','filelist')
  listChoices()
}
function fileRead(file) {
  if(!file) return
  if (file.size>12*1024*1024) return problem('Choose a file under 12 MB.')
  file.text().then(importText).catch(()=>problem('The file could not be read. Choose a PGN or text file.'))
}
function openImport(tab='paste') {
  archiveController?.abort()
  const body = {
    paste:'<label for="pgn">PGN or move sequence</label><textarea id="pgn" spellcheck="false" placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6">'+html(importer.text)+'</textarea><p class="help">Include game headers to show players and ratings. Plain moves and coordinate notation work too.</p><button class="primary full" data-act="analyze">Analyze game '+icon('next',17)+'</button>',
    file:'<input type="file" id="upload" hidden accept=".pgn,.txt,text/plain,application/x-chess-pgn"><button class="drop" data-act="browse" id="drop">'+icon('upload',30)+'<strong>Drop a game here or browse files</strong><span>PGN or TXT · up to 12 MB</span></button><p class="help">A file with multiple games opens a game picker.</p>',
    api:'<form id="lookup"><label for="username">Chess.com username</label><div class="row"><input id="username" required maxlength="30" placeholder="e.g. hikaru" value="'+html(importer.username)+'"><button class="primary" type="submit">'+icon('search',17)+'Find games</button></div></form><p class="help">Look up completed public games. Only the username and selected month are sent to Chess.com.</p><div id="archives"></div><div id="choices"></div>'
  }[tab]
  const tabs = ['paste','file','api'].map((id,k)=>'<button data-act="importTab" data-id="'+id+'" class="'+(id===tab?'active':'')+'">'+['Paste game','Upload file','Chess.com'][k]+'</button>').join('')
  modal('Import game','<div class="tabs">'+tabs+'</div>'+body+'<div id="error" role="alert"></div>','import')
  if(tab==='paste') {
    $('pgn').oninput=e=>importer.text=e.target.value
    $('pgn').focus()
  } else if(tab==='file'){
    $('upload').onchange=e=>fileRead(e.target.files[0])
    $('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')}
    $('drop').ondragleave=()=>$('drop').classList.remove('over')
    $('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');fileRead(e.dataTransfer.files[0])}
  } else {
    $('lookup').onsubmit=e=>{e.preventDefault();findGames()}
    if(importer.months.length) { showMonths();choices=importer.games;listChoices() }
    $('username').focus()
  }
}
function showMonths(){
  $('archives').innerHTML='<div class="row"><select id="month" aria-label="Archive month">'+importer.months.map(s=>'<option '+(s===importer.month?'selected':'')+' value="'+s+'">'+s.replace('/',' – ')+'</option>').join('')+'</select><input id="opponent" aria-label="Filter by player or game ID" placeholder="Opponent or game ID"></div>'
  $('month').onchange=e=>findGames(e.target.value)
  $('opponent').oninput=()=>listChoices()
}
function listChoices(limit=30) {
  const filter=$('opponent')?.value.toLowerCase().trim()||''
  const filtered=choices.map((g,i)=>({...g,i})).filter(g=>[g.white,g.black,g.url].some(s=>s?.toLowerCase().includes(filter)))
  $('choices').innerHTML=filtered.slice(0,limit).map(g=>'<button class="gameEntry" data-act="choose" data-id="'+g.i+'"><span><strong>'+html(g.white)+' vs '+html(g.black)+'</strong><small>'+html(g.date)+'</small></span><b>'+html(g.result)+'</b>'+icon('next',16)+'</button>').join('')+
    (filtered.length>limit?'<button class="textLink" data-act="moreGames" data-id="'+(limit+30)+'">Show more games</button>':'')+
    (!filtered.length?'<p>No matching standard games. Try another month or filter.</p>':'')
}
async function findGames(month) {
  const user=(month?importer.username:$('username').value.trim()).toLowerCase()
  if (!/^[a-z0-9_-]{2,30}$/.test(user)) return problem('Enter a Chess.com username without a URL.')
  archiveController?.abort()
  const request=new AbortController()
  archiveController=request
  const timeout=setTimeout(()=>request.abort('timeout'),30000)
  problem('')
  $('choices').innerHTML='<p>Looking up games…</p>'
  $('archives').innerHTML=''
  const fetchJson = async path=>{
    const source=document.documentElement.dataset.archive==='local' ? '' : 'https://api.chess.com'
    const url=source+'/pub/player/'+encodeURIComponent(user)+'/games/'+path
    const r=await fetch(url,{signal:request.signal,credentials:'omit',referrerPolicy:'no-referrer'})
    if(r.status===404) throw new Error('No public archive found. Check the username.')
    if(r.status===429) throw new Error('Chess.com is limiting requests. Wait a minute or import a PGN.')
    if(!r.ok) throw new Error('Chess.com returned '+r.status+'. Try again later or upload the PGN.')
    return r.json()
  }
  try {
    if(!month) {
      const response=await fetchJson('archives')
      const months=response.archives.map(url=>url.match(/\d{4}\/\d{2}$/)?.[0]).filter(Boolean).sort().reverse()
      if(!months.length) throw new Error('This player has no archived games yet.')
      importer.months=months; importer.username=user;save('lastUser',user)
      month=months[0]
    }
    importer.month=month
    const data=await fetchJson(month)
    if(request.signal.aborted) return
    choices=data.games.filter(g=>g.rules==='chess' && g.pgn).sort((a,b)=>b.end_time-a.end_time).map(g=>({
      pgn:!/^\s*\[TimeControl\s/im.test(g.pgn) && /^\d{1,7}(?:\+\d{1,6})?$/.test(g.time_control)
        ? '[TimeControl "'+g.time_control+'"]\n'+(g.pgn.trimStart().startsWith('[')?'':'\n')+g.pgn.trimStart()
        : g.pgn,
      white:g.white.username,black:g.black.username,flips:g.black.username.toLowerCase()===user,url:g.url,
      date:new Date(g.end_time*1000).toLocaleDateString()+' · '+g.time_class+' · '+g.white.rating+' / '+g.black.rating,
      result:g.white.result==='win'?'1–0':g.black.result==='win'?'0–1':'½–½'
    }))
    importer.games=choices
    showMonths()
    listChoices()
  } catch(e) {
    if(request.signal.aborted && request.signal.reason!=='timeout')return
    if(!$('choices'))return
    $('choices').innerHTML=''
    if(importer.months.length && importer.username===user) showMonths()
    problem(e instanceof TypeError || request.signal.aborted ? 'Could not reach Chess.com. Check your connection, use the optional local server or import a PGN file.':e.message)
  } finally {clearTimeout(timeout)}
}

function library() {
  modal('My games','<p class="help">Your last 20 completed reviews are stored in this browser.</p>'+
    recent.map((g,i)=>'<div class="row recent"><button class="gameEntry" data-act="open" data-id="'+i+'"><span><strong>'+html(g.white)+' vs '+html(g.black)+'</strong><small>'+html(g.opening)+' · Depth '+g.cached.depth+'</small></span><b>'+html(g.result)+'</b></button><button class="smallIcon" title="Remove this review" data-act="remove" data-id="'+i+'">'+icon('trash',17)+'</button></div>').join('')+
    '<button data-act="demo" class="gameEntry"><span><strong>Donald Byrne vs Bobby Fischer</strong><small>Sample · Game of the Century · 1956</small></span>'+icon('next')+'</button><button data-act="import" class="primary full">'+icon('plus')+'Import game</button>','library')
}
function settings() {
  const strengths=[[8,'Fast',3270],[11,'Standard',3430],[15,'Deep',3500],[18,'Maximum',3560]]
  const check=(key,label)=>'<label class="switch">'+label+'<input type="checkbox" id="'+key+'" '+(prefs[key==='soundEnabled'?'sound':key]?'checked':'')+'></label>'
  const engineSelect=(key,analysis=false)=>{
    const full=localFull()?'99.2 MB local':'99.2 MB download'
    const choices=[['full','Stockfish 19 ('+full+')'],['lite','Stockfish 19 Lite (1.85 MB included)']]
    if(analysis) choices.push([null,'Torch 4 (73 MB · unavailable)'],[null,'Torch 4 Lite (6 MB · unavailable)'],['off','Engine Off'])
    else choices.push([null,'Torch Human (unavailable)'])
    return '<label for="'+key+'">Chess engine</label><select id="'+key+'">'+choices.map(([v,n])=>
      '<option '+(v?'value="'+v+'"'+(prefs[key]===v?' selected':''):'disabled')+'>'+n+'</option>').join('')+'</select>'
  }
  const tabs=['Engine','Interface','Board'].map((name,i)=>'<button id="tab'+name+'" data-act="settingsTab" data-id="'+name+'" aria-controls="panel'+name+'" aria-pressed="'+(!i)+'" class="'+(i?'':'active')+'">'+name+'</button>').join('')
  modal('Settings','<div class="tabs">'+tabs+'</div>'+
    '<section id="panelEngine"><h3>Game review</h3>'+engineSelect('engine')+
    '<label for="depth">Strength</label><select id="depth">'+strengths.map(([v,n,reference])=>'<option value="'+v+'" '+(prefs.depth===v?'selected':'')+'>'+n+' (≈'+reference+' Elo reference) · Depth '+v+'</option>').join('')+'</select>'+
    '<p class="help">Elo references are Chess.com’s Torch Human presets. Tempo uses Stockfish depths and has no benchmarked Elo.</p>'+
    '<h3>Analysis</h3>'+engineSelect('analysisEngine',true)+
    '<p class="help">Applies to moves you try on the board. Engine Off keeps legal moves and undo available without grades or suggestions.</p>'+
    '<p class="help">'+(localFull()?'Full is available locally.':'Full downloads from UNPKG on first use.')+' Puzzles use Lite. Torch sizes are for Chess.com only.</p></section>'+
    '<section id="panelInterface" hidden>'+check('soundEnabled','Move sounds')+check('dark','Dark mode')+'</section>'+
    '<section id="panelBoard" hidden>'+
    '<label for="theme">Board color</label><select id="theme">'+['walnut','sage','slate'].map(t=>'<option value="'+t+'" '+(prefs.theme===t?'selected':'')+'>'+t[0].toUpperCase()+t.slice(1)+'</option>').join('')+'</select>'+
    '<label for="boardArrow">Board arrow</label><select id="boardArrow">'+
    [['move','Best move · turn just played'],['reply','Best reply · side to move'],['off','Off']].map(([v,n])=>'<option value="'+v+'" '+((prefs.showArrows?prefs.arrowMode:'off')===v?'selected':'')+'>'+n+'</option>').join('')+'</select>'+
    '<p class="help">Green shows the recommended move for the turn you just reviewed. Blue shows the best reply. In a line, the arrow follows the next step.</p>'+
    check('coords','Board coordinates')+check('animations','Animate pieces')+'</section>'+
    '<div class="row buttons"><button class="outline" data-act="save">'+(training.active?'Save settings':'Save for later')+'</button>'+(training.active?'':'<button class="primary" data-act="reanalyze">Save & reanalyze</button>')+'</div><button data-act="licenses" class="textLink method">About Tempo and licenses</button>','settings')
}
function details(){
  const {current:i,game,scores,reviews}=state
  const m=game.moves[i-1],r=reviews[i]
  modal('Move grading','<h3>Game Rating</h3><p>Estimated Elo for this game only. Tempo compares move quality with a rough rating scale and gives your PGN rating more weight in short games. Without a rating, the estimate uses moves alone and is less reliable. Book moves and positions without a second engine line are excluded. A dash means too few decisions.</p><p class="help">Rounded to 50 points. This estimate is independent of Chess.com and does not change your rating.</p>'+(r?'<h3>'+badge(r.label)+prefix(m)+m.san+' · '+r.label+'</h3><p>White evaluation '+formatScore(scores[i-1][0],2)+' → '+formatScore(scores[i][0],2)+'. Estimated points lost by '+side(m.color)+' are '+(r.loss*100).toFixed(1)+' per 100 games.'+(r.best?' This move matched the top engine line.':'')+'</p>':'')+
    '<p>Tempo converts each evaluation into an estimated result for the mover, adjusted for their rating. Unknown ratings use 1500. The accuracy percentage averages a score that falls exponentially with each move’s loss.</p>'+
    '<p>Best matches Stockfish. Excellent loses under 2 percentage points, Good under 5, Inaccuracy under 10 and Mistake under 20. A larger loss is a Blunder.</p><p>Brilliant rewards a sound piece sacrifice after checking legal recaptures. Great rewards a critical defense or breakthrough that clearly beats the next choice. Routine recaptures and book moves do not earn either badge. A Miss lets a new winning chance slip away.</p>'+
    '<p class="help">These are independent estimates. Grades can differ from Chess.com and may change at higher depth. Scores are in pawns from White’s perspective. M indicates mate.</p>','details')
}
function options() {
  const {game:g}=state
  modal('Game details','<h3>'+html(g.players.w.name)+' vs '+html(g.players.b.name)+'</h3><p>'+[tag(g.headers.Event),tag(g.headers.Date),tag(g.headers.TimeControl)&&'Time control '+g.headers.TimeControl,g.result].filter(Boolean).map(html).join(' · ')+'</p><p>'+html(g.opening)+'</p>'+
    '<button class="gameEntry" data-act="download">'+icon('download')+'Export '+(state.done?'annotated ':'')+'PGN</button>'+
    '<button class="gameEntry" data-act="copy">'+icon('copy')+'Copy current FEN</button><button class="gameEntry" data-act="details">'+icon('info')+'How grading works</button>'+
    '<button class="gameEntry" data-act="settings">'+icon('settings')+'Analysis settings</button><div id="error" role="alert"></div>','options')
}
function dialogAction(act,id) {
  switch(act) {
    case 'import':return openImport()
    case 'importTab':return openImport(id)
    case 'close':return $('modal').close()
    case 'browse':return $('upload').click()
    case 'analyze':return importText($('pgn').value)
    case 'choose':return chooseGame(choices[id].pgn,{flips:choices[id].flips})
    case 'moreGames':return listChoices(+id)
    case 'library':return library()
    case 'demo':return loadGame(DATA.sample)
    case 'open':return chooseGame(recent[id].pgn,recent[id])
    case 'remove':recent.splice(+id,1);save('history',recent);return library()
    case 'settings':return settings()
    case 'details':return details()
    case 'options':return options()
    case 'settingsTab':
      for(const name of ['Engine','Interface','Board']){
        $('panel'+name).hidden=name!==id
        $('tab'+name).classList.toggle('active',name===id)
        $('tab'+name).setAttribute('aria-pressed',String(name===id))
      }
      return
    case 'save':case 'reanalyze':
      prefs.analysisEngine=['off','full'].includes($('analysisEngine').value)?$('analysisEngine').value:'lite'
      prefs.engine=$('engine').value==='full'?'full':'lite'
      if([8,11,15,18].includes(Number($('depth').value))) prefs.depth=Number($('depth').value)
      prefs.theme=$('theme').value
      const arrow=$('boardArrow').value
      prefs.showArrows=arrow!=='off'
      if(prefs.showArrows) prefs.arrowMode=arrow
      for(const k of ['coords','dark','animations']) prefs[k]=$(k).checked
      prefs.sound=$('soundEnabled').checked
      showSettings()
      $('modal').close()
      if (act==='save') {refreshPracticeEngine();render();return notice('Settings saved. Review changes apply to new games.')}
      return action('retry')
    case 'retryLite':return loadGame(state.game.pgn,{engine:'lite',reanalyze:true,ply:state.current,flips:state.flips})
    case 'retry':return loadGame(state.game.pgn,{reanalyze:true,ply:state.current,flips:state.flips})
    case 'download':{
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([state.done?annotated(state.game,state.scores,state.reviews,explain,state.full):state.game.pgn],{type:'application/x-chess-pgn'}))
      a.download='Tempo-review.pgn'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),3000)
      return $('modal').close()
    }
    case 'copy':{
      const l=state.line
      const fen=l?.step ? l.moves[l.step-1].after : state.game.positions[l?.base??state.current].fen
      if(!navigator.clipboard)return problem(fen)
      return navigator.clipboard.writeText(fen).then(()=>{$('modal').close();notice('FEN copied')}).catch(()=>problem(fen))
    }
    case 'licenses':return modal('About Tempo','<p>Independent chess analysis for completed games. The engine and explanations run locally. <a href="https://github.com/MasoudKarimi4/Tempo" target="_blank" rel="noreferrer">Tempo source code</a></p><p><a href="https://github.com/nmrugg/stockfish.js/tree/v19.0.1" target="_blank" rel="noreferrer">Stockfish.js Lite 19.0.1 source</a> · <a href="https://github.com/nmrugg/stockfish.js/tree/v19.0.2" target="_blank" rel="noreferrer">Full 19.0.2 source</a> · GPL v3. Rules by chess.js 1.4.0. Pieces by Cburnett via Lichess, GPL. Openings from lichess-org/chess-openings, CC0. Manrope by the Manrope Project Authors, OFL. Board sounds by <a href="https://github.com/chessvault-app/chess-sounds-gen" target="_blank" rel="noreferrer">chessvault-app</a>, GPL v3 or later.</p><details><summary>License texts</summary><pre>'+html(DATA.licenses)+'</pre></details>','licenses')
  }
}
