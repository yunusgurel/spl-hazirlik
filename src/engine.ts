import raw from './data/content.json'
import type { ExamInfo, Item, Kind, Mem, Option, Question, State, Stmt, Term, Topic, TopicState } from './types'

const C = raw as unknown as { exams: ExamInfo[]; topics: Topic[]; terms: Term[]; stmts: Stmt[]; items: Item[] }
export const topics = C.topics, terms = C.terms, stmts = C.stmts, items = C.items
export const own = items.filter(i => !i.src), sourceItems = items.filter(i => i.src)
export const topicOf = Object.fromEntries(topics.map(t => [t.id, t])) as Record<string, Topic>
// ---- sınavlar -----------------------------------------------------
export const exams = C.exams
export const examBy = Object.fromEntries(exams.map(e => [e.code, e])) as Record<string, ExamInfo>
export const examOf = (topic: string) => examBy[topicOf[topic].exam]
export const partName = (topic: string) => examOf(topic).parts[topicOf[topic].part - 1]
export const partNos = (e: string) => examBy[e].parts.map((_, i) => i + 1)
const byExam = <T,>(a: T[], f: (x: T) => string) => Object.fromEntries(exams.map(e => [e.code, a.filter(x => f(x) === e.code)])) as Record<string, T[]>
export const topicsOf = byExam(topics, t => t.exam)
export const bankOf = { own: byExam(own, i => topicOf[i.topic].exam), src: byExam(sourceItems, i => topicOf[i.topic].exam), stmts: byExam(stmts, i => topicOf[i.topic].exam), terms: byExam(terms, i => topicOf[i.topic].exam) }
/** Seçili sınav; ilk sürümden gelen kayıtlar 1022'dir. */
export const current = (s: State) => s.settings.exam && examBy[s.settings.exam] ? s.settings.exam : s.settings.examDate || Object.keys(s.topics).some(t => topicOf[t]?.exam === '1022') ? '1022' : exams[0].code
export const examDate = (s: State, e: string) => s.settings.dates?.[e] ?? (e === '1022' ? s.settings.examDate : '')
export const TYPE_LABEL: Record<string, string> = {
  tanim: 'Tanım', kavram: 'Kavram', senaryo: 'Senaryo', karsilastirma: 'Karşılaştırma', siralama: 'Süreç sıralama',
  denetim: 'Denetim senaryosu', coklu: 'Çoklu kavram', yanlis: 'Hangisi yanlış', kaynak: 'Kaynak sorusu',
  oncul: 'Öncüllü', secim: 'Doğru / yanlış', esleme: 'Eşleştirme', hesap: 'Hesaplama',
}
export const LEVEL_LABEL = ['', 'Kolay', 'Orta', 'Zor', 'Çok zor']
const DAY = 864e5
const ROMAN = ['I', 'II', 'III']

const byId = new Map<string, Item | Term | Stmt>([...items, ...terms, ...stmts].map(x => [x.id, x]))
export const lookup = (id: string) => byId.get(id)

// ---- yardımcılar -------------------------------------------------
let rng: () => number = Math.random
const R = () => rng()
/** Aynı tohumla aynı soruları üretir (arkadaşla yarış için). */
export const seeded = <T,>(seed: string, f: () => T): T => {
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  rng = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  try { return f() } finally { rng = Math.random }
}
/** İçerik sürümü: iki tarafın soru bankası aynı mı? */
export const VERSION = (() => { let h = 5381; for (const x of [...own, ...terms, ...stmts]) for (const c of x.id) h = Math.imul(h, 33) ^ c.charCodeAt(0); return (h >>> 0).toString(36).slice(0, 5) })()
export const shuffle = <T,>(a: T[]): T[] => {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] }
  return r
}
const rnd = (n: number) => Math.floor(R() * n)
const pick = <T,>(a: T[]): T => a[rnd(a.length)]
const uid = () => Math.random().toString(36).slice(2, 10)
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const daysLeft = (s: State, e: string) => {
  const date = examDate(s, e)
  if (!date) return null
  const [y, m, d] = date.split('-').map(Number)
  const now = new Date(); now.setHours(0, 0, 0, 0)
  return Math.round((new Date(y, m - 1, d).getTime() - now.getTime()) / DAY)
}
/** Denemede ölçüm temiz kalsın diye önce hiç görülmemişler, sonra en eski görülenler gelir. */
let fresh = false
const freshly = <T,>(f: () => T): T => { fresh = true; try { return f() } finally { fresh = false } }
/** Çalışmada önce açık yanlış, sonra görülmemiş, tekrar zamanı gelmiş ve en az bilinen */
const need = (s: State, id: string) => {
  const m = s.items[id]
  if (fresh) return m ? -m.last / 1e13 : 2 + R()
  if (!m) return 2 + R()
  if (m.open) return 3 + R()
  if (m.due <= Date.now()) return 1.5 + R()
  return R() - m.box * 0.2
}
const ranked = <T extends { id: string }>(s: State, a: T[]) => a.map(x => [need(s, x.id), x] as const).sort((p, q) => q[0] - p[0]).map(p => p[1])

// ---- soru üreticiler ----------------------------------------------
export const fromItem = (it: Item): Question => ({
  uid: uid(), kind: 'static', topic: it.topic, level: it.level, type: it.type, concept: it.concept, page: it.page,
  stem: it.stem, options: it.src || it.options.some(o => o.t === 'Hepsi') ? it.options : shuffle(it.options), key: it.key, ids: [it.id], src: it.src,
})

/** Öncüllü soru: birbirinden bağımsız üç ifade; 1, 2 veya 3 doğru olabilir. */
export const makePremise = (s: State, pool: Stmt[], focus?: Stmt, used?: Set<string>): Question | null => {
  const free = pool.filter(x => !used?.has(x.id) && x.id !== focus?.id)
  const want = [1, 1, 2, 2, 2, 2, 3][rnd(7)]
  const askFalse = R() < 0.22
  const chosen: Stmt[] = focus ? [focus] : []
  const list = ranked(s, free)
  // askFalse iken aranan küme yanlış ifadelerdir
  const target = (x: Stmt) => x.ok !== askFalse
  for (let pass = 0; pass < 3 && chosen.length < 3; pass++)
    for (const x of list) {
      if (chosen.length >= 3) break
      if (chosen.includes(x)) continue
      if (pass === 0 && chosen.some(c => c.concept === x.concept && c.topic === x.topic)) continue
      const hit = chosen.filter(target).length, miss = chosen.length - hit
      if (pass < 2 && (target(x) ? hit >= want : miss >= 3 - want)) continue
      chosen.push(x)
    }
  if (chosen.length < 3 || !chosen.some(target)) return null
  const p = shuffle(chosen)
  const right = p.map((x, i) => target(x) ? i : -1).filter(i => i >= 0)
  const all = [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]]
  const same = (a: number[], b: number[]) => a.join() === b.join()
  const sets = [right, ...shuffle(all.filter(a => !same(a, right))).slice(0, 4)].sort((a, b) => a.length - b.length || a[0] - b[0] || (a[1] ?? 0) - (b[1] ?? 0))
  const name = (a: number[]) => a.length === 1 ? `Yalnız ${ROMAN[a[0]]}` : a.length === 2 ? `${ROMAN[a[0]]} ve ${ROMAN[a[1]]}` : 'I, II ve III'
  const lead = focus ?? p[0], one = p.every(x => x.topic === p[0].topic)
  return {
    uid: uid(), kind: 'premise', topic: lead.topic, level: one ? 3 : 4, type: 'oncul', concept: lead.concept, page: lead.page,
    stem: one ? `“${topicOf[lead.topic].title}” konusuyla ilgili aşağıdaki ifadeler verilmiştir:` : 'Farklı konulara ait aşağıdaki ifadeler verilmiştir:',
    premises: p.map(({ id, t, ok, why, page }) => ({ id, t, ok, why, page })), askFalse,
    ask: `Yukarıdaki ifadelerden hangisi veya hangileri ${askFalse ? 'yanlıştır' : 'doğrudur'}?`,
    sets, options: sets.map(a => ({ t: name(a), ok: same(a, right), why: '' })),
    key: (x => x.ok ? x.t : x.why)(p.find(x => !x.ok) ?? lead), ids: p.map(x => x.id),
  }
}

/** Hangisi yanlıştır / doğrudur: beş ifade, biri farklı. */
export const makePick = (s: State, pool: Stmt[], focus?: Stmt, used?: Set<string>): Question | null => {
  const list = ranked(s, pool.filter(x => !used?.has(x.id)))
  const target = focus ?? list[0]
  if (!target) return null
  const rest = list.filter(x => x.ok !== target.ok && x.id !== target.id)
  const others = [...rest.filter(x => x.concept !== target.concept), ...rest.filter(x => x.concept === target.concept)].slice(0, 4)
  if (others.length < 4) return null
  return {
    uid: uid(), kind: 'pick', topic: target.topic, level: 2, type: 'secim', concept: target.concept, page: target.page,
    stem: `“${topicOf[target.topic].title}” hakkında aşağıdakilerden hangisi ${target.ok ? 'doğrudur' : 'yanlıştır'}?`,
    options: shuffle([target, ...others]).map(x => ({ t: x.t, ok: x === target, why: `${x.ok ? 'Doğru bir ifadedir' : 'Yanlış bir ifadedir'}. ${x.why}`, id: x.id })),
    key: target.ok ? target.t : target.why, ids: [target.id],
  }
}

const cousins = (t: Term) => {
  const fam = shuffle(terms.filter(x => x.fam === t.fam && x.id !== t.id))
  const near = shuffle(terms.filter(x => x.topic === t.topic && x.fam !== t.fam)), a = topicOf[t.topic]
  // küçük konularda aynı bölümün kavramlarıyla tamamlanır
  const far = fam.length + near.length >= 6 ? [] : shuffle(terms.filter(x => x.topic !== t.topic && x.fam !== t.fam && topicOf[x.topic].exam === a.exam && topicOf[x.topic].part === a.part))
  return [...fam, ...near, ...far]
}
/** Tanım sorusu: çeldiriciler aynı kavram ailesinden gelir. */
export const makeTerm = (t: Term): Question => {
  const five = shuffle([t, ...cousins(t).slice(0, 4)]), reverse = R() < 0.4
  return {
    uid: uid(), kind: 'term', topic: t.topic, level: reverse ? 2 : 1, type: 'tanim', concept: t.term, page: t.page,
    stem: reverse ? `“${t.term}” aşağıdakilerden hangisinde doğru tanımlanmıştır?` : `Aşağıdaki tanım hangi kavrama aittir?\n“${t.def}”`,
    options: five.map(x => ({ t: reverse ? x.def : x.term, ok: x === t, id: x.id, why: reverse ? (x === t ? `“${t.term}” kaynakta bu şekilde tanımlanır.` : `Bu, “${x.term}” kavramının tanımıdır.`) : `${x.def} (s. ${x.page}).` })),
    key: `${t.term}: ${t.def}.`, ids: [t.id],
  }
}
/** Eşleştirme: beş kavram-tanım çiftinden biri bilerek kaydırılır. */
export const makeMatch = (t: Term): Question | null => {
  const c = cousins(t)
  if (c.length < 5) return null
  const wrongDef = c[0], shown = c.slice(1, 5)
  return {
    uid: uid(), kind: 'match', topic: t.topic, level: 3, type: 'esleme', concept: t.term, page: t.page,
    stem: 'Aşağıdaki kavram ve açıklama eşleştirmelerinden hangisi yanlıştır?',
    options: shuffle([{ t: `${t.term}: ${wrongDef.def}`, ok: true, id: wrongDef.id, why: `Bu açıklama “${wrongDef.term}” kavramına aittir. ${t.term}: ${t.def}.` },
      ...shown.map(x => ({ t: `${x.term}: ${x.def}`, ok: false, id: x.id, why: `Eşleştirme doğrudur (s. ${x.page}).` }))]),
    key: `${t.term}: ${t.def}.`, ids: [t.id],
  }
}

const numOpts = (right: string, wrong: [string, string][], why: string): Option[] => {
  const seen = new Set([right]), out: Option[] = [{ t: right, ok: true, why }]
  for (const [t, w] of wrong) if (!seen.has(t) && out.length < 5) { seen.add(t); out.push({ t, ok: false, why: w }) }
  return out.length === 5 ? shuffle(out) : []
}
const tl = (n: number) => n.toLocaleString('tr-TR')
export const CALC: { id: string; topic: string; make: () => Question | null }[] = [
  { id: 'calc-mtpod', topic: 'c3', make: () => {
    const rto = 2 + rnd(9), wrt = 1 + rnd(5), m = rto + wrt, bil = pick(['MTPoD', 'RTO'])
    const total = bil === 'MTPoD'
    const options = total
      ? numOpts(`${m} saat`, [[`${Math.abs(rto - wrt) || m + 3} saat`, 'Süreler çıkarılmaz, toplanır.'], [`${rto} saat`, 'Bu yalnızca RTO’dur.'], [`${wrt} saat`, 'Bu yalnızca WRT’dir.'], [`${rto * wrt} saat`, 'Süreler çarpılmaz.'], [`${m + 2} saat`, 'Toplam aşılmıştır.'], [`${m + 4} saat`, 'Toplam aşılmıştır.']], `MTPoD = RTO + WRT = ${rto} + ${wrt} = ${m} saat.`)
      : numOpts(`${rto} saat`, [[`${m + wrt} saat`, 'WRT toplama eklenmez, MTPoD’den çıkarılır.'], [`${m} saat`, 'Bu MTPoD’nin kendisidir; WRT için süre kalmaz.'], [`${wrt} saat`, 'Bu WRT’dir.'], [`${rto + 1} saat`, 'WRT ile toplamı MTPoD’yi aşar.'], [`${rto + 2} saat`, 'WRT ile toplamı MTPoD’yi aşar.'], [`${m + wrt + 1} saat`, 'MTPoD’yi aşar.']], `RTO = MTPoD − WRT = ${m} − ${wrt} = ${rto} saat.`)
    return q('c3', 'RTO, RPO, WRT', 109, total
      ? `Bir bankanın ödeme sürecinde sistemlerin yeniden çalıştırılması için hedeflenen süre ${rto} saat, veri bütünlüğünün doğrulanması ve biriken işlerin girilmesi için gereken süre ${wrt} saattir. MTPoD kaç saattir?`
      : `Bir aracı kurum, takas sürecinin yokluğuna en fazla ${m} saat dayanabiliyor. Sistem açıldıktan sonra doğrulama ve biriken işler ${wrt} saat sürüyor. RTO en fazla kaç saat olabilir?`, options, 'MTPoD = RTO + WRT', 'calc-mtpod') } },
  { id: 'calc-cizgi', topic: 'c3', make: () => {
    const b = 1 + rnd(8), a = 2 + rnd(4), r = a + 1 + rnd(3), w = 1 + rnd(2), h = (x: number) => `${String(x).padStart(2, '0')}.00`
    const t0 = b, t1 = b + a, t2 = t1 + r, t3 = t2 + w, ask = pick(['RPO', 'RTO', 'WRT'] as const)
    const v = { RPO: a, RTO: r, WRT: w }, right = `${v[ask]} saat`
    const desc = { RPO: 'veri kaybı penceresi', RTO: 'sistemlerin kurtarılma süresi', WRT: 'iş kurtarma süresi' }
    const why = { RPO: `Son yedek ile felaket arası: ${h(t0)}–${h(t1)}.`, RTO: `Felaket ile sistemin açılması arası: ${h(t1)}–${h(t2)}.`, WRT: `Sistemin açılması ile normale dönüş arası: ${h(t2)}–${h(t3)}.` }
    const wrong: [string, string][] = (['RPO', 'RTO', 'WRT'] as const).filter(k => k !== ask).map(k => [`${v[k]} saat`, `Bu ${desc[k]} karşılığıdır (${k}).`])
    wrong.push([`${r + w} saat`, 'Bu toplam kesinti süresidir (RTO + WRT).'], [`${a + r} saat`, 'Yedekten sistemin açılmasına kadar geçen süredir.'], [`${a + r + w} saat`, 'Yedekten normale dönüşe kadar geçen süredir.'], [`${a + r + w + 1} saat`, 'Zaman çizgisinde karşılığı yoktur.'])
    return q('c3', 'RTO, RPO, WRT', 110, `Bir finans kuruluşunda son yedek ${h(t0)}’da alınmış, sistem ${h(t1)}’da çökmüş, ${h(t2)}’da yeniden açılmış, eksik kayıtlar ve doğrulama ${h(t3)}’da tamamlanmıştır. Bu olayda gerçekleşen ${desc[ask]} (${ask} karşılığı) kaç saattir?`, numOpts(right, wrong, why[ask]), 'RPO felaketten geriye, RTO ve WRT ileriye doğru ölçülür.', 'calc-cizgi') } },
  { id: 'calc-risk', topic: 'c4', make: () => {
    const pa = 1 + rnd(4), pb = pa + 1 + rnd(4), ea = (3 + rnd(6)) * 100000, eb = (1 + rnd(4)) * 50000
    const ra = pa * ea / 100, rb = pb * eb / 100
    if (ra === rb) return null
    const [hi, lo] = ra > rb ? ['A', 'B'] : ['B', 'A'], hv = Math.max(ra, rb), lv = Math.min(ra, rb)
    return q('c4', 'Risk hesabı', 111, `A sisteminin bir ay içinde arızalanma olasılığı 0,0${pa} ve kaybı ${tl(ea)} TL; B sisteminin olasılığı 0,0${pb} ve kaybı ${tl(eb)} TL’dir. Risk = Olasılık × Etki formülüne göre hangisi daha risklidir ve risk değeri kaçtır?`,
      numOpts(`${hi} – ${tl(hv)}`, [[`${lo} – ${tl(lv)}`, 'Değer doğru hesaplanmış, ancak bu sistem daha az risklidir.'], [`${lo} – ${tl(hv)}`, 'Değer diğer sisteme aittir.'], [`${hi} – ${tl(lv)}`, 'Değer diğer sisteme aittir.'], [`${hi} – ${tl(hv * 10)}`, 'Ondalık hatası yapılmıştır.'], [`${lo} – ${tl(lv * 10)}`, 'Ondalık hatası yapılmıştır.']], `A: ${tl(ra)}, B: ${tl(rb)}. Büyük olan ${hi}.`), 'Riski tek başına olasılık değil, olasılık ile etkinin çarpımı belirler.', 'calc-risk') } },
  { id: 'calc-yedek', topic: 'b8', make: () => {
    const n = pick([2, 3, 4, 6, 8]), per = 24 / n
    return q('b8', 'Yedekleme sıklığı', 111, `Bir uygulamanın veri tabanı günde ${n} kez eşit aralıklarla yedeklenmektedir. Yedeklemeden hemen önce yaşanacak bir arızada bu düzenin karşılayabildiği RPO kaç saattir?`,
      numOpts(`${per} saat`, [[`${n} saat`, 'Bu günlük yedek sayısıdır.'], ['24 saat', 'Günde tek yedek alınsaydı doğru olurdu.'], ['0 saat', 'Gerçek zamanlı yansıtma gerekirdi.'], [`${per * 2} saat`, 'İki yedek aralığı alınmıştır.'], [`${per / 2} saat`, 'Yedek aralığının yarısı alınmıştır.'], ['48 saat', 'Yedek aralığını aşar.']], `24 / ${n} = ${per} saat; en kötü durumda kaybedilecek veri aralığıdır.`), 'En kötü durumdaki veri kaybı, iki yedek arasındaki süredir.', 'calc-yedek') } },
  { id: 'calc-roi', topic: 'p4', make: () => {
    const m = pick([20, 25, 40, 50, 80, 200]) * 1000, r = pick([10, 20, 25, 30, 40, 50, 60, 75]), f = m + m * r / 100
    return q('p4', 'ROI', 189, `Bir bilgi sistemi yatırımının toplam maliyeti ${tl(m)} TL, sağladığı toplam fayda ${tl(f)} TL’dir. Yatırımın getirisi (ROI) yüzde kaçtır?`,
      numOpts(`%${r}`, [[`%${100 + r}`, 'Bu, faydanın maliyete oranıdır; önce maliyet çıkarılır.'], [`%${Math.round(m * r / f)}`, 'Net kazanç maliyete değil faydaya bölünmüştür.'], [`%${100 - r}`, 'Oran 100’den çıkarılmıştır.'], [`%${r * 2}`, 'Sonuç iki kat alınmıştır.'], [`%${r + 5}`, 'Hesapla uyuşmaz.'], [`%${r + 15}`, 'Hesapla uyuşmaz.']], `(${tl(f)} − ${tl(m)}) / ${tl(m)} × 100 = %${r}.`), 'ROI = net kazanç / toplam maliyet × 100', 'calc-roi') } },
  { id: 'calc-pert', topic: 'p5', make: () => {
    const te = 5 + rnd(10), o = te - 1 - rnd(3), m = te - rnd(2), p = 6 * te - o - 4 * m
    if (o >= m || p <= m) return null
    const avg = Math.round((o + m + p) / 3 * 10) / 10
    return q('p5', 'PERT', 40, `Bir faaliyet için iyimser süre ${o}, en olası süre ${m}, kötümser süre ${p} gündür. PERT’e göre beklenen süre kaç gündür?`,
      numOpts(`${te} gün`, [[`${tl(avg)} gün`, 'Üç sürenin düz ortalamasıdır; en olası süre 4 ile çarpılmalıdır.'], [`${m} gün`, 'Yalnızca en olası süredir.'], [`${p} gün`, 'Yalnızca kötümser süredir.'], [`${o} gün`, 'Yalnızca iyimser süredir.'], [`${te + 2} gün`, 'Formülle uyuşmaz.'], [`${te + 4} gün`, 'Formülle uyuşmaz.']], `(${o} + 4 × ${m} + ${p}) / 6 = ${te} gün.`), 'TE = (iyimser + 4 × olası + kötümser) / 6', 'calc-pert') } },
  { id: 'calc-risk3', topic: 'p7', make: () => {
    const e = 2 + rnd(4), o = 1 + rnd(5), b = 2 + rnd(4), v = e * o * b
    return q('p7', 'Risk ölçümü', 64, `Bir proje riskinin etki puanı ${e}, olasılık puanı ${o}, belirlenememe puanı ${b}’dir (her biri 5 üzerinden). Risk değeri kaçtır?`,
      numOpts(`${v}`, [[`${e + o + b}`, 'Puanlar toplanmaz, çarpılır.'], [`${e * o}`, 'Belirlenememe puanı çarpılmamıştır.'], [`${o * b}`, 'Etki puanı çarpılmamıştır.'], [`${e * b}`, 'Olasılık puanı çarpılmamıştır.'], [`${v + 5}`, 'Çarpım sonucu değildir.'], [`${v + 10}`, 'Çarpım sonucu değildir.'], ['125', 'Bu, alınabilecek en yüksek değerdir.']], `${e} × ${o} × ${b} = ${v}.`), 'Risk değeri = etki × olasılık × belirlenememe (1–125)', 'calc-risk3') } },
  { id: 'calc-altag', topic: 'g7', make: () => {
    const c = 24 + rnd(7), n = 2 ** (32 - c) - 2
    return q('g7', 'IP adresleri', 49, `Bir ağda adresler 192.168.5.0/${c} biçiminde tanımlanmıştır. Bu ağda en fazla kaç cihaza adres verilebilir?`,
      numOpts(tl(n), [[tl(n + 2), 'Ağ ve yayın adresleri düşülmemiştir.'], [tl(n + 1), 'İki adresten yalnız biri düşülmüştür.'], [tl((n + 2) * 2 - 2), 'Bir bit fazla alınmıştır.'], [tl(c), 'Bu, ağ kısmının bit sayısıdır.'], [tl(32 - c), 'Bu, cihaz kısmının bit sayısıdır.'], [tl((n + 2) * 4 - 2), 'İki bit fazla alınmıştır.']], `32 − ${c} = ${32 - c} bit cihazlara kalır: 2^${32 - c} − 2 = ${tl(n)}.`), 'Cihaz sayısı = 2^(32 − ön ek) − 2', 'calc-altag') } },
]
function q(topic: string, concept: string, page: number, stem: string, options: Option[], key: string, id: string): Question | null {
  if (options.length !== 5) return null
  return { uid: uid(), kind: 'calc', topic, level: 3, type: 'hesap', concept, page, stem, options, key, ids: [id] }
}
const makeCalc = (ts: Set<string>, used?: Set<string>): Question | null => {
  const c = shuffle(CALC.filter(c => ts.has(c.topic) && !used?.has(c.id)))[0]
  if (!c) return null
  for (let i = 0; i < 12; i++) { const r = c.make(); if (r) return r }
  return null
}

// ---- oturum oluşturma ---------------------------------------------
export type Format = 'karisik' | 'senaryo' | 'oncul' | 'tanim' | 'ayirt' | 'hesap' | 'kaynak'
export const FORMATS: [Format, string][] = [['karisik', 'Karışık'], ['senaryo', 'Senaryolu'], ['oncul', 'Öncüllü'], ['ayirt', 'Ayırt etme'], ['tanim', 'Tanım'], ['hesap', 'Hesaplama'], ['kaynak', 'Kaynak soruları']]
const STATIC_OF: Partial<Record<Format, string[]>> = { senaryo: ['senaryo', 'denetim'], ayirt: ['karsilastirma', 'yanlis', 'siralama', 'coklu', 'kavram'] }

export const buildSet = (s: State, o: { topics: string[]; n: number; format?: Format; level?: number; exam?: boolean; adaptive?: boolean }): Question[] => {
  const f = o.format ?? 'karisik', used = new Set<string>(), out: Question[] = []
  const ts = new Set(o.topics), lvl = (n: number) => !o.level || n === o.level
  if (f === 'kaynak') return shuffle(sourceItems.filter(i => ts.has(i.topic))).slice(0, o.n).map(fromItem)
  const order: string[] = []
  while (order.length < o.n) {
    const w = shuffle(o.topics).map(t => [t, o.adaptive ? R() * (1.25 - (accuracy(s.topics[t]) ?? 0.45)) : R()] as const).sort((a, b) => b[1] - a[1])
    order.push(...w.slice(0, o.adaptive ? Math.max(3, Math.ceil(w.length * 0.6)) : w.length).map(x => x[0]))
  }
  const push = (x: Question | null) => {
    if (!x || !lvl(x.level) || x.ids.some(i => used.has(i))) return false
    x.ids.forEach(i => used.add(i)); out.push(x); return true
  }
  const stat = (t: string, types?: string[]) => {
    const c = ranked(s, own.filter(i => i.topic === t && !used.has(i.id) && lvl(i.level) && (!types || types.includes(i.type))))
    // sınavda önce hiç görülmemişler
    const best = o.exam ? c.sort((a, b) => (s.items[a.id]?.n ?? 0) - (s.items[b.id]?.n ?? 0))[0] : c[0]
    return best ? push(fromItem(best)) : false
  }
  const stm = (t: string) => stmts.filter(x => x.topic === t)
  const mk: Record<string, (t: string) => boolean> = {
    static: t => stat(t),
    premise: t => {
      const wide = o.topics.length > 3 && R() < 0.3
      const pool = wide ? stmts.filter(x => ts.has(x.topic) && topicOf[x.topic].part === topicOf[t].part) : stm(t)
      return push(makePremise(s, pool, undefined, used))
    },
    pick: t => push(makePick(s, stm(t), undefined, used)),
    term: t => { const x = ranked(s, terms.filter(x => x.topic === t && !used.has(x.id)))[0]; return x ? push(makeTerm(x)) : false },
    match: t => { const x = ranked(s, terms.filter(x => x.topic === t && !used.has(x.id)))[0]; return x ? push(makeMatch(x)) : false },
    calc: () => push(makeCalc(ts, used)),
  }
  const fallback = f === 'karisik' ? ['static', 'premise', 'term', 'pick', 'match'] : []
  for (let k = 0; out.length < o.n && k < o.n * 40; k++) {
    const t = k < o.n * 5 ? order[k % order.length] : pick(o.topics), r = R()
    if (f === 'senaryo' || f === 'ayirt') { if (!stat(t, STATIC_OF[f]) && f === 'ayirt') mk.match(t) }
    else if (f === 'oncul') mk.premise(t)
    else if (f === 'tanim') mk.term(t)
    else if (f === 'hesap') { const x = makeCalc(ts); if (x && lvl(x.level)) out.push(x) }
    else {
      const kind = r < 0.48 ? 'static' : r < 0.78 ? 'premise' : r < 0.86 ? 'pick' : r < 0.94 ? 'term' : r < 0.98 ? 'match' : 'calc'
      if (!mk[kind](t)) for (const b of fallback) if (mk[b](t)) break
      // küçük konuda bilgi biterse aynı bilgi başka biçimde sorulabilir
      if (k === o.n * 20) used.clear()
    }
  }
  return shuffle(out)
}

/** Bu tür ve kapsamda gerçekten sorusu olan zorluklar. */
export const levelsOf = (ids: string[], f: Format) => f === 'senaryo' || f === 'ayirt' ? [1, 2, 3, 4].filter(l => own.filter(i => ids.includes(i.topic) && i.level === l && STATIC_OF[f]!.includes(i.type)).length >= 3) : [1, 2, 3, 4]
/** Hiç karşılaşılmamış, elle yazılmış soru sayısı. */
export const unseen = (s: State, e: string) => bankOf.own[e].filter(i => !s.items[i.id]).length
/** Deneme soru dağılımı: bölümlerin konu sayısıyla (veya tanımlı ağırlıkla) orantılı, her bölümden en az bir soru. */
export const shares = (e: string, n: number) => {
  const w = examBy[e].weights ?? partNos(e).map(p => topicsOf[e].filter(t => t.part === p).length), sum = w.reduce((a, b) => a + b, 0)
  const raw = w.map(x => x / sum * n), out = raw.map(x => Math.max(1, Math.floor(x)))
  const rest = raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0])
  for (let k = 0, left = n - out.reduce((a, b) => a + b, 0); left > 0; k++, left--) out[rest[k % rest.length][1]]++
  while (out.reduce((a, b) => a + b, 0) > n) out[out.indexOf(Math.max(...out))]--
  return out
}
/** Deneme: konulara dağıtılmış, önce görülmemiş sorular. */
export const buildExam = (s: State, n: number, e: string): Question[] => {
  const share = shares(e, n)
  return freshly(() => shuffle(partNos(e).flatMap((p, i) => buildSet(s, { topics: topicsOf[e].filter(t => t.part === p).map(t => t.id), n: share[i], exam: true }))))
}
/** Mini kontrol: bir tanım, bir seçim, bir öncüllü. */
export const buildMini = (s: State, t: string): Question[] => {
  const u = new Set<string>(), st = stmts.filter(x => x.topic === t), out: Question[] = [makeTerm(ranked(s, terms.filter(x => x.topic === t))[0])]
  const p = makePick(s, st, undefined, u); if (p) { out.push(p); p.options.forEach(o => o.id && u.add(o.id)) }
  const r = makePremise(s, st, undefined, u) ?? makePremise(s, st); if (r) out.push(r)
  return out
}
/** Yanlış defterindeki bir kaydı farklı bir soruyla yeniden sorar. */
export const variantOf = (s: State, id: string, used: Set<string>): Question | null => {
  const x = lookup(id)
  if (id.startsWith('calc')) { const c = CALC.find(c => c.id === id); for (let i = 0; c && i < 12; i++) { const r = c.make(); if (r) return r } return null }
  if (!x) return null
  if ('def' in x) return (R() < 0.4 && makeMatch(x)) || makeTerm(x)
  if ('ok' in x) { const pool = stmts.filter(y => y.topic === x.topic); return (R() < 0.65 && makePremise(s, pool, x, used)) || makePick(s, pool, x) || makePremise(s, pool, x) }
  const it = x as Item
  const alt = ranked(s, own.filter(i => i.topic === it.topic && i.concept === it.concept && i.id !== it.id && !used.has(i.id)))[0]
  if (alt && R() < 0.6) return { ...fromItem(alt), credit: id }
  const st = stmts.filter(y => y.topic === it.topic && y.concept === it.concept)
  if (st.length && R() < 0.5) { const f = pick(st), r = makePremise(s, stmts.filter(y => y.topic === it.topic), f, used); if (r) return { ...r, credit: id } }
  return fromItem(it)
}
export const buildReview = (s: State, ids: string[], n: number): Question[] => {
  const used = new Set<string>(), out: Question[] = []
  for (const id of ids) {
    if (out.length >= n) break
    const v = variantOf(s, id, used)
    if (v && !v.ids.some(i => used.has(i))) { v.ids.forEach(i => used.add(i)); used.add(id); out.push(v) }
  }
  return out
}

// ---- puanlama ve aralıklı tekrar ------------------------------------
const STEPS = [10 / 1440, 1, 2, 4, 7, 12]
export const grade = (s: State, qn: Question, choice: number | null, unsure: boolean): State => {
  const now = Date.now(), ok = choice !== null && qn.options[choice].ok
  const n: State = { ...s, items: { ...s.items }, topics: { ...s.topics }, days: { ...s.days }, concepts: { ...s.concepts }, mix: { ...s.mix }, updated: now }
  const left = daysLeft(s, topicOf[qn.topic].exam), cap = left !== null && left >= 0 ? Math.max(0.4, left / 3) : 99
  const mark = (id: string, good: boolean) => {
    const m: Mem = { ...(n.items[id] ?? { n: 0, ok: 0, box: 0, due: 0, last: 0, streak: 0 }) }
    m.n++; m.last = now
    if (good) {
      m.ok++
      if (unsure) { m.unsure = 1; m.due = now + DAY / 12 }
      else { delete m.unsure; m.streak++; m.box = Math.min(5, m.box + 1); m.due = now + Math.min(cap, STEPS[m.box]) * DAY; if (m.open) { const d = dayKey(now); if (!m.okDay) m.okDay = d; else if (m.okDay !== d) { delete m.open; delete m.okDay } } }
    } else { m.streak = 0; m.box = 0; m.open = 1; delete m.okDay; m.due = now + STEPS[0] * DAY; if (unsure) m.unsure = 1 }
    n.items[id] = m
  }
  if (qn.kind === 'premise') {
    const said = new Set(choice === null ? [] : qn.sets![choice])
    qn.premises!.forEach((p, i) => mark(p.id, choice !== null && said.has(i) === (p.ok !== !!qn.askFalse)))
  } else {
    mark(qn.ids[0], ok)
    const c = choice === null ? undefined : qn.options[choice]
    if (!ok && c?.id && qn.kind === 'pick') mark(c.id, false)
    if (!ok && c?.id && qn.kind === 'term') { const k = [qn.ids[0], c.id].sort().join('|'); n.mix[k] = (n.mix[k] ?? 0) + 1 }
  }
  if (qn.credit && n.items[qn.credit]) mark(qn.credit, ok)
  const ts: TopicState = { ...(n.topics[qn.topic] ?? { hist: '', fmts: [] }) }
  ts.hist = (ts.hist + (ok ? '1' : '0')).slice(-60)
  if (ok && !ts.fmts.includes(qn.type)) ts.fmts = [...ts.fmts, qn.type]
  // sınavda tanım ezberi değil bu türler çıkar; puan tahmini yalnız bunlara bakar
  if (['static', 'premise', 'calc', 'match'].includes(qn.kind)) ts.hard = ((ts.hard ?? '') + (ok ? '1' : '0')).slice(-60)
  if (ok && (ts.okDays?.length ?? 0) < 2 && !ts.okDays?.includes(dayKey(now))) ts.okDays = [...(ts.okDays ?? []), dayKey(now)]
  n.topics[qn.topic] = ts
  const d = dayKey(now), [a, b] = n.days[d] ?? [0, 0]; n.days[d] = [a + 1, b + (ok ? 1 : 0)]
  const ck = qn.topic + '|' + qn.concept, [w, tot] = n.concepts[ck] ?? [0, 0]; n.concepts[ck] = [w + (ok ? 0 : 1), tot + 1]
  return n
}

// ---- analiz --------------------------------------------------------
export const accuracy = (t?: TopicState, last = 30): number | null => {
  const h = t?.hist.slice(-last) ?? ''
  return h.length ? [...h].filter(c => c === '1').length / h.length : null
}
const topicIdsOf: Record<string, string[]> = {}
for (const x of [...items, ...terms, ...stmts]) (topicIdsOf[x.topic] ??= []).push(x.id)
CALC.forEach(c => topicIdsOf[c.topic].push(c.id))
export const NEED = { right: 10, acc: 0.75, fmts: 3 }
export const status = (s: State, t: string) => {
  const ts = s.topics[t], right = topicIdsOf[t].filter(i => (s.items[i]?.ok ?? 0) > 0).length, acc = accuracy(ts, 15)
  const checks = {
    read: !!ts?.read, mini: !!ts?.mini, right: right >= NEED.right,
    acc: (ts?.hist.length ?? 0) >= 10 && (acc ?? 0) >= NEED.acc, fmts: (ts?.fmts.length ?? 0) >= NEED.fmts,
    // aynı gün çözülenler kısa süreli bellektedir; ikinci bir gün de doğru cevap aranır
    day: (ts?.okDays?.length ?? 0) >= 2 || new Set(topicIdsOf[t].map(i => s.items[i]).filter(m => m?.ok).map(m => dayKey(m.last))).size >= 2,
  }
  const pct = (checks.read ? 20 : 0) + (checks.mini ? 10 : 0) + Math.min(1, right / NEED.right) * 30 + (checks.day ? 10 : 0) + ((ts?.hist.length ?? 0) >= 3 ? Math.min(1, (acc ?? 0) / NEED.acc) * Math.min(1, ts!.hist.length / 10) * 20 : 0) + Math.min(1, (ts?.fmts.length ?? 0) / NEED.fmts) * 10
  const { day, ...rest } = checks, ready = Object.values(rest).every(Boolean)
  return { checks, right, acc, pct: Math.round(pct), done: ready && day, /** yalnız ikinci gün eksik */ wait: ready && !day }
}
const rate = (h: string) => h.length ? { v: [...h].filter(c => c === '1').length / h.length, n: h.length } : null
export const examAccuracy = (s: State, e: string) => rate(topicsOf[e].map(t => s.topics[t.id]?.hist ?? '').join(''))
export const examProgress = (s: State, e: string) => topicsOf[e].reduce((a, t) => a + status(s, t.id).pct, 0) / topicsOf[e].length / 100
export const partAccuracy = (s: State, e: string, p: number) => {
  const h = topicsOf[e].filter(t => t.part === p).map(t => s.topics[t.id]?.hist ?? '').join('')
  return rate(h)
}
const inExam = (id: string, e: string) => { const t = lookup(id)?.topic ?? CALC.find(c => c.id === id)?.topic; return !!t && topicOf[t]?.exam === e }
export const wrongIds = (s: State, e: string) => Object.entries(s.items).filter(([i, m]) => m.open && inExam(i, e)).sort((a, b) => a[1].last - b[1].last).map(e => e[0])
export const unsureIds = (s: State, e: string) => Object.entries(s.items).filter(([i, m]) => m.unsure && !m.open && inExam(i, e)).map(e => e[0])
export const dueIds = (s: State, e: string, now = Date.now()) => Object.entries(s.items).filter(([i, m]) => m.due <= now && inExam(i, e)).sort((a, b) => a[1].box - b[1].box || a[1].due - b[1].due).map(e => e[0])
/** Peş peşe iki yanlış varsa konuyu yeniden anlat */
export const needsReteach = (s: State, t: string) => (s.topics[t]?.hist ?? '').endsWith('00')
/** Sorunun sayfasına en yakın ders bölümü */
export const sectionFor = (t: string, page: number) => {
  const L = topicOf[t].lesson
  return L.reduce((b, x) => Math.abs(x.page - page) < Math.abs(b.page - page) ? x : b, L[0])
}
export const weakTopics = (s: State, e: string) => topicsOf[e].filter(t => (s.topics[t.id]?.hist.length ?? 0) >= 3).sort((a, b) => accuracy(s.topics[a.id])! - accuracy(s.topics[b.id])!)
export const nextTopic = (s: State, e: string) => { const l = topicsOf[e]; const need = (t: Topic) => { const x = status(s, t.id); return !x.done && !x.wait }; return l.find(t => t.id === s.lastTopic && need(t)) ?? l.find(need) ?? l.find(t => !status(s, t.id).done) ?? l[0] }
export type { Kind }

// ---- günlük karma, kartlar, tahmin, özet -----------------------------
const EMPTY: State = { v: 1, updated: 0, items: {}, topics: {}, days: {}, concepts: {}, mix: {}, exams: [], settings: { goal: 30, examDate: '', theme: 'auto' } }
/** Tekrar + yanlış + sıradaki konu + zayıf konu karışımı. */
export const buildDaily = (s: State, e: string, n = 15): Question[] => {
  const today = dayKey(), out = buildReview(s, [...new Set([...dueIds(s, e), ...wrongIds(s, e)])].filter(i => s.items[i].okDay !== today), Math.round(n * 0.4)), used = new Set(out.flatMap(q => q.ids))
  const add = (qs: Question[], k: number) => { for (const q of qs) { if (k <= 0 || out.length >= n) break; if (q.ids.some(i => used.has(i))) continue; q.ids.forEach(i => used.add(i)); out.push(q); k-- } }
  const nx = nextTopic(s, e), weak = weakTopics(s, e).slice(0, 4).map(t => t.id)
  if (s.topics[nx.id]?.read) add(buildSet(s, { topics: [nx.id], n: 6 }), 4)
  if (weak.length) add(buildSet(s, { topics: weak, n: 6, adaptive: true }), 3)
  // hiç okunmamış konudan soru, ancak okunanlar yetmezse gelir
  const known = topicsOf[e].filter(t => s.topics[t.id]?.read || s.topics[t.id]?.hist).map(t => t.id)
  if (known.length) add(buildSet(s, { topics: known, n: n + 8 }), n)
  add(buildSet(s, { topics: topicsOf[e].map(t => t.id), n: n + 8 }), n)
  return shuffle(out)
}
/** Arkadaşla yarış: kişinin geçmişinden bağımsız, tohumla belirlenen sorular. */
export const buildDuel = (e: string, seed: string, n: number) => seeded(`${e}.${seed}.${n}`, () => buildExam(EMPTY, n, e))
export const cardQueue = (s: State, topics: string[], n = 20): Term[] => ranked(s, terms.filter(t => topics.includes(t.topic))).slice(0, n)
/** Kart cevabı yalnız tekrar zamanını değiştirir; konu tamamlama ve başarı oranına sayılmaz. */
export const gradeCard = (s: State, id: string, good: boolean): State => {
  const now = Date.now(), m: Mem = { ...(s.items[id] ?? { n: 0, ok: 0, box: 0, due: 0, last: 0, streak: 0 }) }
  const left = daysLeft(s, topicOf[(lookup(id) as Term).topic].exam), cap = left !== null && left >= 0 ? Math.max(0.4, left / 3) : 99
  m.last = now; m.box = good ? Math.min(5, m.box + 1) : 0; m.due = now + Math.min(cap, STEPS[m.box]) * DAY
  return { ...s, items: { ...s.items, [id]: m } }
}
/** Kaba puan tahmini: konu başarıları bölüm ağırlığıyla birleşir; çalışılmayan konu düşük sayılır. */
export const estimate = (s: State, e: string) => {
  const sh = shares(e, 100); let v = 0, n = 0, seen = 0
  partNos(e).forEach((p, i) => { const ts = topicsOf[e].filter(t => t.part === p); for (const t of ts) { const x = s.topics[t.id], h = (x?.hard ?? '').slice(-30), k = [...h].filter(c => c === '1').length; n += h.length; if (h.length) seen++; v += sh[i] / ts.length * (k + 1.2) / (h.length + 4) } })
  const d = 100 * Math.sqrt(Math.max(0.04, v / 100 * (1 - v / 100)) / 25)
  return { v: Math.round(v), lo: Math.max(0, Math.round(v - d)), hi: Math.min(100, Math.round(v + d)), n, seen, all: topicsOf[e].length }
}
export const streak = (s: State) => { let k = 0, t = Date.now(); if (!s.days[dayKey(t)]) t -= DAY; while (s.days[dayKey(t)]) { k++; t -= DAY } return k }
const WORD = new Set('bir iki üç dört beş altı yedi sekiz dokuz on yirmi otuz kırk elli altmış yetmiş seksen doksan yüz yarısı yarı'.split(' '))
const UNIT = /^(iş|gün|ay|yıl|saat|hafta|kez|kere|kişi|asil|yedek|bileşen|ilke|tam|yıldan|yıla|aydan|bin|milyon|kata)/
/** Metni düz ve sayı parçalarına ayırır; tek sıradaki parçalar sayıdır. */
export const splitNums = (t: string) => {
  const w = t.split(' '), out = ['']
  w.forEach((x, i) => {
    let j = i + 1; while (WORD.has(w[j])) j++
    const num = /^[("“≤≥]?%?\d/.test(x) || (WORD.has(x.toLocaleLowerCase('tr')) && (/^yarı/.test(x) || UNIT.test(w[j] ?? '')))
    if (num === (out.length % 2 === 0)) out[out.length - 1] += (out[out.length - 1] ? ' ' : '') + x; else out.push(x)
  })
  return out
}
/** Rakam içeren doğru bilgiler (yanlış ifadelerde düzeltmesi). */
export const numbersOf = (e: string) => bankOf.stmts[e].map(x => ({ id: x.id, topic: x.topic, page: x.page, t: x.ok ? x.t : `${x.concept}: ${x.why}` })).filter(x => x.t.length > 28 && splitNums(x.t).length > 1)
export const findLessons = (f: string, e: string) => f.length < 3 ? [] : topicsOf[e].flatMap(t => t.lesson.filter(l => JSON.stringify([l.h, l.b]).toLocaleLowerCase('tr').includes(f)).map(l => ({ topic: t.id, h: l.h, page: l.page }))).slice(0, 12)
