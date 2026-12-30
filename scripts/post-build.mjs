// 1) Çevrimdışı çalışma için service worker üretir. 2) Tek dosyalık sürüm hazırlar.
import fs from 'node:fs'
import path from 'node:path'
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : path.join(d, e.name))
const files = walk('dist').map(f => './' + path.relative('dist', f).split(path.sep).join('/')).filter(f => f !== './sw.js' && f !== './.nojekyll')
const ver = 'spl-' + Date.now().toString(36)
fs.writeFileSync('dist/sw.js', `const V='${ver}',F=${JSON.stringify(['./', ...files])}
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('spl')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return
if(r.mode==='navigate')e.respondWith(fetch(r).then(x=>{if(!x.ok)throw 0;const y=x.clone();caches.open(V).then(c=>c.put('./index.html',y));return x}).catch(()=>caches.match('./index.html')))
else e.respondWith(caches.match(r).then(x=>x||fetch(r)))})
`)
fs.writeFileSync('dist/.nojekyll', '')
let h = fs.readFileSync('dist/index.html', 'utf8')
const js = files.find(f => f.endsWith('.js')), css = files.find(f => f.endsWith('.css'))
const code = fs.readFileSync(path.join('dist', js), 'utf8').replace(/<\/script/gi, '<\\/script')
h = h.replace(/<script type="module"[^>]*><\/script>\s*/, '').replace(/<link rel="(stylesheet|manifest|apple-touch-icon|icon)"[^>]*>\s*/g, '')
h = h.replace('</head>', () => `<meta name="tek-dosya" content="1">\n<style>${fs.readFileSync(path.join('dist', css), 'utf8')}</style>\n</head>`).replace('</body>', () => `<script type="module">${code}</script>\n</body>`)
fs.mkdirSync('dist-tek', { recursive: true }); fs.writeFileSync('dist-tek/index.html', h)
console.log('service worker:', files.length, 'dosya | tek dosya:', Math.round(h.length / 1024), 'KB')
