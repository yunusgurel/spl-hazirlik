// Soru motorunu binlerce rastgele soruyla sınar.
import * as E from '../src/engine'
import type { Question, State } from '../src/types'
let s: State = { v: 1, updated: 0, items: {}, topics: {}, days: {}, concepts: {}, mix: {}, exams: [], settings: { goal: 30, examDate: '', theme: 'auto' } }
let bad = 0; const fail = (m: string, q?: Question) => { if (bad++ < 15) console.log('HATA', m, q ? JSON.stringify(q).slice(0, 500) : '') }
const kinds: Record<string, number> = {}, trueCount: Record<string, number> = {}
const check = (q: Question) => {
  kinds[q.type] = (kinds[q.type] ?? 0) + 1
  if (q.options.length !== 5) fail('5 seçenek değil', q)
  if (q.options.filter(o => o.ok).length !== 1) fail('tek doğru değil', q)
  if (new Set(q.options.map(o => o.t)).size !== 5) fail('yinelenen seçenek', q)
  if ((!q.key && !q.src) || !q.page) fail('özet/sayfa yok', q)
  if (q.kind === 'premise') {
    const c = q.options.findIndex(o => o.ok), set = q.sets![c].join()
    const real = q.premises!.map((p, i) => p.ok !== !!q.askFalse ? i : -1).filter(i => i >= 0).join()
    if (set !== real) fail('öncül anahtarı', q)
    const k = `${q.askFalse ? 'Y' : 'D'}${q.sets![c].length}`; trueCount[k] = (trueCount[k] ?? 0) + 1
    if (new Set(q.ids).size !== 3) fail('aynı öncül', q)
  } else if (q.options.some(o => !o.why)) fail('gerekçe yok', q)
}
for (const { code } of E.exams) {
const all = E.topicsOf[code].map(t => t.id), calc = E.CALC.some(c => all.includes(c.topic))
const sh = E.shares(code, 25); if (sh.reduce((a, b) => a + b, 0) !== 25 || sh.some(x => x < 1)) fail('dağılım ' + code + sh)
console.log(code, 'deneme dağılımı', sh.join('/'))
for (let r = 0; r < 100; r++) {
  for (const [f] of E.FORMATS) { if (f === 'hesap' && !calc) continue; const set = E.buildSet(s, { topics: all, n: 20, format: f, adaptive: true }); if (f === 'kaynak' && !E.bankOf.src[code].length) continue; const cap = f === 'kaynak' ? E.bankOf.src[code].length : f === 'senaryo' ? E.bankOf.own[code].filter(i => ['senaryo', 'denetim'].includes(i.type)).length : 20; if (set.length < Math.min(20, cap)) fail(`eksik set ${code} ${f} ${set.length}/${cap}`); if (set.some(q => E.topicOf[q.topic].exam !== code)) fail('başka sınavdan soru ' + code); set.forEach(check) }
  const ex = E.buildExam(s, 25, code); if (ex.length !== 25) fail('deneme ' + ex.length)
  if (new Set(ex.flatMap(q => q.ids)).size !== ex.flatMap(q => q.ids).length) fail('denemede tekrar')
  if (r === 0 && ex.some(q => q.ids.some(i => s.items[i]))) fail('ilk denemede görülmüş soru')
  ex.forEach(check)
  for (const q of ex) s = E.grade(s, q, Math.random() < 0.6 ? q.options.findIndex(o => o.ok) : Math.floor(Math.random() * 5), Math.random() < 0.1)
  const w = E.wrongIds(s, code); E.buildReview(s, w, 15).forEach(check)
  if (w.length && E.buildReview(s, w, 15).some(q => E.topicOf[q.topic].exam !== code)) fail('defterde başka sınav')
}
for (const t of all) { const m = E.buildMini(s, t); if (m.length !== 3) fail('mini ' + t); m.forEach(check); const p = E.buildSet(s, { topics: [t], n: 10 }); if (p.length < 10) fail('konu seti ' + t + ' ' + p.length); p.forEach(check) }
}
// Hep doğru yanıtlayan bir öğrenci konuyu bitirebilmeli
let g: State = { ...s, items: {}, topics: {} }
g = { ...g, topics: { a1: { read: 1, mini: 1, hist: '', fmts: [] } } }
const one = E.buildSet(g, { topics: ['a1'], n: 1 })[0]; g = E.grade(g, one, one.options.findIndex(o => o.ok), false)
if (E.status(g, 'a1').done) fail('tek doğruyla konu tamamlandı')
const real = Date.now, day = (n: number) => { Date.now = () => real() + n * 864e5 }
const solve = (st: State, n: number) => { for (let i = 0; i < n; i++) for (const q of E.buildSet(st, { topics: ['a1'], n: 10 })) st = E.grade(st, q, q.options.findIndex(o => o.ok), false); return st }
g = solve(g, 2)
if (E.status(g, 'a1').done || !E.status(g, 'a1').wait) fail('konu tek günde tamamlandı')
if (E.nextTopic(g, '1022').id === 'a1') fail('bekleyen konu yeniden öneriliyor')
day(1); g = solve(g, 1); if (!E.status(g, 'a1').done) fail('konu bitirilemiyor ' + JSON.stringify(E.status(g, 'a1'))); day(0)
{ // yanlış kaydı aynı gün kapanmaz, ertesi gün kapanır
  let w: State = { ...g, items: {}, topics: {} }; const t0 = E.terms[0], bad1 = E.makeTerm(t0); w = E.grade(w, bad1, bad1.options.findIndex(o => !o.ok), false)
  const right = () => { const q = E.makeTerm(t0); w = E.grade(w, q, q.options.findIndex(o => o.ok), false) }
  right(); right(); right(); if (!w.items[t0.id].open) fail('yanlış aynı gün kapandı'); day(1); right(); if (w.items[t0.id].open) fail('yanlış ertesi gün kapanmadı'); day(0)
  // yalnız tanım çözen öğrenciye tahmin verilmez
  let d: State = { ...g, items: {}, topics: {} }; for (let i = 0; i < 8; i++) for (const q of E.buildSet(d, { topics: E.topicsOf['1001'].map(t => t.id), n: 20, format: 'tanim' })) d = E.grade(d, q, q.options.findIndex(o => o.ok), false)
  if (E.estimate(d, '1001').n > 0) fail('tahmin tanım sorularına dayanıyor')
  // ilk denemeler görülmemiş bilgilerle kurulur
  for (const { code } of E.exams) { let x: State = { ...g, items: {}, topics: {} }; const r: string[] = []; for (let k = 0; k < 6; k++) { const ex = E.buildExam(x, 25, code), all = ex.flatMap(q => q.ids), seen = all.filter(i => x.items[i]).length; r.push(Math.round(seen / all.length * 100) + '%'); for (const q of ex) x = E.grade(x, q, Math.floor(Math.random() * 5), false) } console.log(code, 'denemede daha önce görülmüş bilgi:', r.join(' ')) }
  let off = 0, hit = 0; const pool = E.stmts.filter(x => E.topicOf[x.topic].exam === '1001'); for (let i = 0; i < 4000; i++) { const q = E.makePremise(g, pool)!; const k = q.sets!.findIndex(x => x.length === 3); if (k >= 0) { off++; if (q.options[k].ok) hit++ } } console.log('"I, II ve III" sunulunca doğru olma oranı', (hit / off).toFixed(2)); if (hit / off > 0.27) fail('I, II ve III fazla doğru')
  for (const { code } of E.exams) for (const f of ['senaryo', 'ayirt'] as const) for (const l of E.levelsOf(E.topicsOf[code].map(t => t.id), f)) if (!E.buildSet(g, { topics: E.topicsOf[code].map(t => t.id), n: 3, format: f, level: l }).length) fail(`boş süzgeç ${code} ${f} ${l}`)
}
for (const t of E.terms) { const w = t.term.toLocaleLowerCase('tr').split(/[ (]/)[0]; if (w.length > 4 && t.def.toLocaleLowerCase('tr').includes(w)) console.log('ipucu?', t.term, '->', t.def) }
for (const k of new Set(E.terms.filter(t => !E.topicOf[t.topic]).map(t => t.id))) fail(k)
// Yarış: herkes aynı soruları görür; günlük karma tekrarsızdır; tahmin aralığı geçerlidir
{
  const sig = (q: any[]) => JSON.stringify(q.map(x => [x.stem, x.premises?.map((p: any) => p.id), x.options.map((o: any) => o.t)]))
  for (const { code } of E.exams) for (const n of [10, 25]) {
    const a = E.buildDuel(code, 'abc12', n); for (let i = 0; i < 50; i++) Math.random()
    const b = E.buildDuel(code, 'abc12', n), c = E.buildDuel(code, 'abd12', n)
    if (a.length !== n || sig(a) !== sig(b)) { console.log('HATA yarış farklı', code, n); process.exit(1) }
    if (sig(a) === sig(c)) { console.log('HATA yarış tohumu etkisiz'); process.exit(1) }
    let s: any = { v: 1, updated: 0, items: {}, topics: {}, days: {}, concepts: {}, mix: {}, exams: [], settings: { goal: 30, examDate: '', theme: 'auto' } }
    for (let r = 0; r < 25; r++) { const d = E.buildDaily(s, code); const ids = d.flatMap((q: any) => q.ids); if (d.length !== 15 || new Set(ids).size !== ids.length) { console.log('HATA karma', code, d.length, ids.length - new Set(ids).size); process.exit(1) } for (const q of d) s = E.grade(s, q, Math.floor(Math.random() * 5), false) }
    const e = E.estimate(s, code); if (!(e.lo <= e.v && e.v <= e.hi)) { console.log('HATA tahmin', e); process.exit(1) }
  }
  const x = E.splitNums('Son yıl en az üç iş günü ve %20 oranı aranır.'); console.log(x, 'sürüm', E.VERSION, 'rakamlı bilgi', E.exams.map((e: any) => E.numbersOf(e.code).length).join('/'))
  if (E.splitNums('a on yıl b').join(' ') !== 'a on yıl b') { console.log('HATA bölme'); process.exit(1) }
  console.log('EK KONTROLLER GEÇTİ')
}
console.log(kinds, trueCount, 'durum boyutu', JSON.stringify(s).length, bad ? `${bad} HATA` : 'TÜM KONTROLLER GEÇTİ')
process.exit(bad ? 1 : 0)
