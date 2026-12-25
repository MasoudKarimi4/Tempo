import fs from 'node:fs'
import { createHash } from 'node:crypto'
const read = f => fs.readFileSync(f,'utf8')
const binary = f => fs.readFileSync(f).toString('base64')
const release = 'vendor/stockfish-19-lite-single.'
for (const [ext,hash] of Object.entries({
  js:'ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a',
  wasm:'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de'
})) {
  if(createHash('sha256').update(fs.readFileSync(release+ext)).digest('hex') !== hash) throw new Error('Unexpected Stockfish '+ext)
}
const fullWrapper = read('vendor/stockfish-19-single.js')
if(createHash('sha256').update(fullWrapper).digest('hex') !== 'e0e7d840d43fdd3070ff90390573dc75f89ff36798ac94b9daf1e5a83343fd08') throw Error('Unexpected Full wrapper')
const data = {
  puzzles:JSON.parse(read('data/puzzles.json')),
  legacyPuzzles:JSON.parse(read('data/puzzle-history.json')),
  book:JSON.parse(read('data/book.json')),
  sample:read('data/century.pgn').trim(),
  analysis:JSON.parse(read('data/century.json')),
  pieces:JSON.parse(read('vendor/pieces.json')),
  sounds:JSON.parse(read('vendor/board-sounds.json')),
  binary:binary(release+'wasm'),
  licenses:['Chess-LICENSE','Manrope-OFL','Stockfish-LICENSE'].map(name=>read('vendor/'+name+'.txt')).join('\n\n')
}
// Bundle our flat module graph to allow file:// launches without a server.
const rules = read('vendor/chess.mjs').replace(/^export \{.*$|^\/\/# sourceMappingURL=.*$/gm,'')
const sources = ['engine','game','review','icons','sound','practice','puzzles','ui','dialogs'].map(name=>read('src/'+name+'.mjs')
  .replace(/^import .+$/gm,'').replace(/^export /gm,'')).join('\n')
const js = [
  'const { Chess, DEFAULT_POSITION } = (()=>{\n'+rules+'\nreturn { Chess, DEFAULT_POSITION }})()',
  // Use the upstream factory export, even inside a worker. Give the wrapper
  // local bindings so it doesn't auto-install its URL-based worker protocol.
  'function stockfishFactory(){ const document={currentScript:{}}; let onmessage;\n'+
    read(release+'js')+'\nreturn document.currentScript._exports\n}',
  'function fullFactory(){ const document={currentScript:{}}; let onmessage;\n'+
    fullWrapper+'\nreturn document.currentScript._exports\n}',
  'const DATA = '+JSON.stringify(data),
  sources, 'init()'
].join(';\n').replace(/<\/script/gi,'<\\/script')
const css = read('src/style.css').replace('FONT_BASE64',()=>read('vendor/Manrope.base64').trim())+'\n'+read('src/puzzles.css')
const {version}=JSON.parse(read('package.json'))
const html = read('src/page.html').replace('{{VERSION}}',version).replace('/*STYLES*/',()=>css).replace('/*APP*/',()=>js)
fs.writeFileSync('Tempo.html',html)
fs.mkdirSync('docs',{recursive:true})
fs.writeFileSync('docs/index.html',html)
fs.writeFileSync('docs/.nojekyll','')
console.log('Tempo.html · '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
