// Run from the repository root. Use the same pieces, position and scores as the demo.
import {readFileSync,writeFileSync} from 'node:fs'
import {Chess} from '../vendor/chess.mjs'
import {readGame,formatScore} from '../src/game.mjs'
import {classify} from '../src/review.mjs'
const read = path=>readFileSync(path,'utf8')
const game=readGame(read('data/century.pgn'))
const {scores}=JSON.parse(read('data/century.json'))
const ply=34, move=game.moves[ply-1], board=new Chess(move.after)
const review=classify(game,scores)[ply]
if(review.label!=='Brilliant' || move.san!=='Be6') throw Error('Check the featured position')
const pieces=JSON.parse(read('vendor/pieces.json'))
const defs=Object.entries(pieces).map(([key,piece])=>'<g id="'+key+'">'+piece.replace(/^<svg[^>]*>|<\/svg>$/g,'')+'</g>').join('\n')
const logo=read('src/page.html').match(/<svg [^>]*>([\s\S]*?)<\/svg>/)[1]
let squares=''
for(let i=0;i<64;i++){
  const x=i%8,y=i>>3,key='abcdefgh'[x]+(8-y),piece=board.get(key)
  const color=[move.from,move.to].includes(key)?'#f8be5c':(x+y)%2?'#bb8966':'#f6e4ca'
  squares+='<g transform="translate('+x*45+' '+y*45+')"><rect width="45" height="45" fill="'+color+'"/>'+
    (piece?'<use xlink:href="#'+piece.color+piece.type.toUpperCase()+'"/>':'')+'</g>\n'
}
const points=scores.map(([s],i)=>[+(282*i/(scores.length-1)).toFixed(1),+(54-47*Math.max(-1,Math.min(1,s.cp/500))).toFixed(1)])
const line='M'+points.join(' L'),[x,y]=points[ply]
const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1280" height="436" viewBox="0 0 1280 436" font-family="Arial, Helvetica, sans-serif" fill="#faf9f6">
<title>Tempo · Chess analysis in your browser</title>
<desc>Byrne versus Fischer, New York 1956. Fischer offers his queen with 17...Be6.</desc>
<defs>
  <linearGradient id="sky" x2="1" y2=".35"><stop stop-color="#17191d"/><stop offset="1" stop-color="#27292e"/></linearGradient>
  <linearGradient id="fade" x2="0" y2="1"><stop stop-color="#ff8453" stop-opacity=".42"/><stop offset="1" stop-color="#ff8453" stop-opacity=".04"/></linearGradient>
  <pattern id="tiles" patternUnits="userSpaceOnUse" width="128" height="128" patternTransform="rotate(-14)"><path fill="#fff" fill-opacity=".026" d="M0 0h64v64H0zM64 64h64v64H64z"/></pattern>
  <clipPath id="board"><rect width="360" height="360" rx="13"/></clipPath>
  ${defs}
</defs>
<rect width="1280" height="436" rx="24" fill="url(#sky)"/>
<path fill="url(#tiles)" d="M272 0H1210L960 436H158Z"/>
<g transform="translate(59 116)">
  <g transform="translate(-5 -8) scale(2.05)" fill="#ff7949">${logo}</g>
  <text x="98" y="67" font-size="96" letter-spacing="-5" font-weight="bold">Tempo</text>
  <text y="135" font-size="29" letter-spacing="-.7" fill="#eeeef0">Chess analysis in your browser.</text>
  <path d="M1 191h38" stroke="#ff7949" stroke-width="4"/>
  <text x="55" y="197" fill="#ff956d" font-size="17" font-weight="bold" letter-spacing="3">STOCKFISH 19 LITE</text>
</g>
<g transform="translate(509 38)" clip-path="url(#board)">${squares}</g>
<g transform="translate(735 126)"><circle r="14" fill="#089e98" stroke="#fffaf4" stroke-width="2"/><text text-anchor="middle" font-size="17" font-weight="bold" y="6">!!</text></g>
<g transform="translate(890 38)">
  <rect width="330" height="212" fill="#191b20" rx="17" stroke="#414349"/>
  <text x="24" y="43" font-size="25" font-weight="bold" letter-spacing="-1">Game review</text>
  <circle cx="226" cy="34" r="4" fill="#67c692"/><text x="239" y="39" fill="#c8c9ce" font-size="15">Depth 15</text>
  <text x="24" y="75" font-size="17" fill="#c8c9ce">Byrne vs Fischer  ·  1956</text>
  <g transform="translate(24 92)">
    <path d="M0 7H282 M0 101H282" stroke="#42444c" stroke-dasharray="3 5"/>
    <path d="M0 54H282" stroke="#686971"/>
    <path d="${line} L282 54 H0 Z" fill="url(#fade)"/>
    <path d="${line}" fill="none" stroke-width="2.8" stroke-linejoin="round" stroke="#ff8453"/>
    <path d="M${x} 2V106" stroke="#ff8453" stroke-width="1.7"/>
    <circle cx="${x}" cy="${y}" r="5" fill="#ff8453" stroke="#fff" stroke-width="2"/>
  </g>
  <g transform="translate(0 228)">
    <rect width="330" height="132" rx="17" fill="#191b20" stroke="#414349"/>
    <circle cx="41" cy="39" r="18" fill="#089e98"/><text x="41" y="46" font-size="21" font-weight="bold" text-anchor="middle">!!</text>
    <text x="71" y="46" font-size="21" font-weight="bold">17... Be6</text>
    <text x="168" y="46" font-size="19" font-weight="bold" fill="#50d2c4">${review.label}</text>
    <text x="306" y="45" font-size="16" text-anchor="end" fill="#c8c9ce">${formatScore(scores[ply][0],2)}</text>
    <text x="24" y="87" font-size="18" fill="#e0e0e2">Black offers the queen on b6</text>
    <text x="24" y="111" font-size="18" fill="#e0e0e2">to keep the attack going.</text>
  </g>
</g>
</svg>`
writeFileSync('tempo-banner.svg',svg+'\n')
