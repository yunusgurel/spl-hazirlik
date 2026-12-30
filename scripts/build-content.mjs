// content/*.txt dosyalarını okuyup src/data/content.json üretir ve tutarlılığı denetler.
import fs from 'node:fs'
import path from 'node:path'
const exams = JSON.parse(fs.readFileSync('content/sinavlar.json', 'utf8'))
const topics = [], terms = [], stmts = [], items = []
const errors = []
const TYPES = ['tanim','kavram','senaryo','karsilastirma','siralama','denetim','coklu','yanlis']
const slug = s => s.toLocaleLowerCase('tr').replace(/ı/g,'i').normalize('NFD').replace(/[^a-z0-9]+/g,'').slice(0,14)
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36) }
const FIRST = ['1a.txt', '1b.txt', '2.txt', '3.txt', 'kaynak.txt']
for (const E of exams) {
const dir = path.join('content', E.code)
// 1022'nin kimlikleri ilk sürümle aynı kalır; diğer sınavlarda terim kimliğine sınav kodu eklenir.
const pre = E.code === '1022' ? 't-' : `t-${E.code}-`
const names = fs.readdirSync(dir).filter(f => f.endsWith('.txt') && f !== 'kaynak.txt').sort()
const files = (E.code === '1022' ? [...FIRST, ...names.filter(f => !FIRST.includes(f))] : [...names, 'kaynak.txt']).filter(f => fs.existsSync(path.join(dir, f)))
for (const f of files) {
  let T = null, mode = '', q = null
  const flush = () => {
    if (!q) return
    const w = `${E.code}/${f}: "${q.stem.join(' ').slice(0,60)}"`
    if (q.options.length !== 5) errors.push(`${w} seçenek sayısı ${q.options.length}`)
    if (q.options.filter(o => o.ok).length !== 1) errors.push(`${w} doğru seçenek sayısı hatalı`)
    if (q.options.some(o => !o.why)) errors.push(`${w} açıklaması eksik seçenek`)
    if (!q.key && !q.src) errors.push(`${w} özet cümlesi yok`)
    if (new Set(q.options.map(o => o.t)).size !== 5) errors.push(`${w} tekrar eden seçenek`)
    q.stem = q.stem.join('\n'); q.id = (q.src ? 'k-' : 'q-') + q.topic + '-' + hash(q.stem)
    items.push(q); q = null
  }
  fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((raw, n) => {
    const l = raw.trimEnd(); if (!l.trim()) return
    const bad = m => errors.push(`${E.code}/${f}:${n + 1} ${m}: ${l.slice(0, 70)}`)
    if (l[0] === '@') {
      flush()
      const [cmd, ...r] = l.slice(1).split(' '); const a = r.join(' ').split('|')
      mode = cmd
      if (cmd === 'in') { T = topics.find(t => t.id === a[0]); if (!T) bad('konu yok') }
      else if (cmd === 'topic') { if (!E.parts[+a[1] - 1]) bad('bölüm yok'); T = { id: a[0], exam: E.code, part: +a[1], title: a[2], pages: a[3], lesson: [] }; topics.push(T) }
      else if (cmd === 't') {
        if (a.length !== 4 || !+a[3]) return bad('terim biçimi')
        terms.push({ id: pre + slug(a[1]) + hash(a[1]), topic: T.id, fam: E.code + a[0], term: a[1], def: a[2], page: +a[3] })
      }
      else if (cmd === 'q') {
        if (!TYPES.includes(a[0]) || !+a[1] || !+a[3]) return bad('soru başlığı')
        q = { topic: T.id, type: a[0], level: +a[1], concept: a[2], page: +a[3], stem: [], options: [], key: '' }
      }
      else if (cmd === 'src') q = { topic: a[0], type: 'kaynak', src: true, level: 2, concept: a[1], page: +a[2], stem: [], options: [], key: '' }
      else if (!['l', 's'].includes(cmd)) bad('bilinmeyen komut')
      return
    }
    if (mode === 'l') {
      const S = T.lesson
      if (l[0] === '#') { const [h, p] = l.slice(2).split('|'); if (!+p) bad('ders sayfası'); S.push({ h, page: +p, b: [] }) }
      else {
        const b = S.at(-1).b, k = l[0]
        if (k === '|') { const row = l.slice(1, -1).split('|').map(x => x.trim()); const last = b.at(-1); last?.k === 'table' ? last.rows.push(row) : b.push({ k: 'table', rows: [row] }) }
        else if (k === '-') { const last = b.at(-1); last?.k === 'ul' ? last.rows.push(l.slice(2)) : b.push({ k: 'ul', rows: [l.slice(2)] }) }
        else if (/^\d\. /.test(l)) { const last = b.at(-1); last?.k === 'ol' ? last.rows.push(l.slice(3)) : b.push({ k: 'ol', rows: [l.slice(3)] }) }
        else if (k === '>') b.push({ k: 'ex', t: l.slice(2) })
        else if (k === '!') b.push({ k: 'tip', t: l.slice(2) })
        else if (k === '?') b.push({ k: 'note', t: l.slice(2) })
        else b.push({ k: 'p', t: l })
      }
    } else if (mode === 's') {
      const a = l.split('|')
      if (a.length !== 5 || !'DY'.includes(a[0]) || !+a[4]) return bad('ifade biçimi')
      stmts.push({ id: 's-' + T.id + '-' + hash(a[2]), topic: T.id, concept: a[1], ok: a[0] === 'D', t: a[2], why: a[3], page: +a[4] })
    } else if (q) {
      if (l.startsWith('* ') || l.startsWith('- ')) { const [t, why] = l.slice(2).split(' ~ '); q.options.push({ t, why: why ?? '', ok: l[0] === '*' }) }
      else if (l.startsWith('= ')) q.key = l.slice(2)
      else q.stem.push(l)
    }
  })
  flush()
}
}
const topicIds = new Set(topics.map(t => t.id)), examOf = Object.fromEntries(topics.map(t => [t.id, exams.find(e => e.code === t.exam)]))
if (topicIds.size !== topics.length) errors.push('yinelenen konu kimliği')
for (const arr of [terms, stmts, items]) for (const x of arr) {
  if (!topicIds.has(x.topic)) errors.push('bilinmeyen konu ' + x.id)
  if (x.page < 1 || x.page > (examOf[x.topic]?.pages ?? 0)) errors.push('sayfa aralığı ' + x.id)
}
for (const arr of [terms, stmts, items]) { const s = new Set(); for (const x of arr) { if (s.has(x.id)) errors.push('yinelenen kimlik ' + x.id + ' ' + (x.term ?? x.t ?? x.stem)); s.add(x.id) } }
const fams = {}; terms.forEach(t => (fams[t.fam] ??= []).push(t))
for (const t of topics) {
  const d = stmts.filter(s => s.topic === t.id && s.ok).length, y = stmts.filter(s => s.topic === t.id && !s.ok).length
  if (d < 4 || y < 4) errors.push(`${t.id} ifade dengesi D${d} Y${y}`)
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
fs.mkdirSync('src/data', { recursive: true })
fs.writeFileSync('src/data/content.json', JSON.stringify({ exams, topics, terms, stmts, items }))
const own = items.filter(i => !i.src)
const longest = own.filter(i => { const m = Math.max(...i.options.map(o => o.t.length)); return i.options.find(o => o.ok).t.length === m }).length
console.log(`Konu ${topics.length} | özgün soru ${own.length} | kaynak soru ${items.length - own.length} | ifade ${stmts.length} (D ${stmts.filter(s=>s.ok).length}) | terim ${terms.length}`)
console.log('Doğru seçeneğin en uzun olduğu soru:', longest, '/', own.length, '| küçük aile:', Object.entries(fams).filter(([,v]) => v.length < 5).map(([k,v]) => k + v.length).join(' '))
for (const e of exams) { const n = a => a.filter(x => examOf[x.topic] === e); const o = n(own); console.log(`${e.code}: konu ${topics.filter(t => t.exam === e.code).length} | özgün ${o.length} | kaynak ${n(items).length - o.length} | ifade ${n(stmts).length} | terim ${n(terms).length}`) }
const c = (k) => Object.entries(own.reduce((o, i) => (o[i[k]] = (o[i[k]] ?? 0) + 1, o), {})).map(e => e.join(':')).join(' ')
console.log(c('type'), '|', c('level'))
