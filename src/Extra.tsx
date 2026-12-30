import { useEffect, useMemo, useRef, useState } from 'react'
import { VERSION, buildDuel, cardQueue, dayKey, examBy, exams, gradeCard, lookup, numbersOf, partNos, splitNums, streak, topicOf, topicsOf } from './engine'
import type { Block, Live, Question, State, Term, Topic } from './types'
import { Bar, Chips, Head, Icon, Rich, mmss, pageRef, share } from './ui'

type Up = (f: (s: State) => State) => void
export const SITE = 'https://yunusgurel.github.io/spl-hazirlik/'

// ---- kavram kartları ------------------------------------------------
export const Cards = ({ s, update, ids, title, close }: { s: State; update: Up; ids: string[]; title: string; close(): void }) => {
  const [queue, setQueue] = useState<Term[]>(() => cardQueue(s, ids)), [i, setI] = useState(0), [open, setOpen] = useState(false), [rev, setRev] = useState(false), [good, setGood] = useState(0)
  const first = useRef(queue.length), t = queue[i], box = useRef<HTMLButtonElement>(null)
  useEffect(() => { window.scrollTo(0, 0); box.current?.focus({ preventScroll: true }) }, [i])
  const answer = (ok: boolean) => { update(st => gradeCard(st, t.id, ok)); if (ok) setGood(good + 1); else setQueue([...queue, t]); setOpen(false); setI(i + 1) }
  if (!t) return <div className="page"><Head title="Kartlar bitti" sub={title} onBack={close} /><section className="card"><p>{first.current} kavramın hepsini en az bir kez bildin{queue.length > first.current ? `; ${queue.length - first.current} kez yeniden sorduk` : ''}. Bilemediklerin kısa süre sonra soru olarak da karşına çıkacak.</p><button className="btn" onClick={() => { const q = cardQueue(s, ids); first.current = q.length; setQueue(q); setI(0); setGood(0) }}>20 kart daha</button><button className="btn ghost" onClick={close}>Bitir</button></section></div>
  return <div className="page cards"><Head title="Kavram kartları" sub={title} onBack={close} />
    <div className="row between"><small>{good} / {first.current} bilindi</small><button className="btn text slim" onClick={() => { setRev(!rev); setOpen(false) }}>{rev ? 'Önce kavramı göster' : 'Önce tanımı göster'}</button></div><Bar v={good / first.current} label="Kart ilerlemesi" />
    <button ref={box} className="flash" aria-expanded={open} onClick={() => setOpen(!open)}><span className={rev ? '' : 'word'}>{rev ? t.def : t.term}</span>{open ? <><hr /><span className={rev ? 'word' : ''}>{rev ? t.term : t.def}</span><small>{topicOf[t.topic].title} · {pageRef(t.page, t.topic)}</small></> : <small>Cevabı söyle, sonra dokun</small>}</button>
    {open ? <div className="row"><button className="btn ghost" onClick={() => answer(false)}>Tekrar göster</button><button className="btn" onClick={() => answer(true)}>Bildim</button></div> : <button className="btn" onClick={() => setOpen(true)}>Cevabı göster</button>}
  </div>
}

// ---- son gün özeti ---------------------------------------------------
const Mask = ({ t, open }: { t: string; open: boolean }) => <>{splitNums(t).map((x, i) => i % 2 ? <span key={i}> <b className={open ? 'num' : 'num hide'}>{open ? x : '• • •'}</b> </span> : x)}</>
export const Summary = ({ e, close, openTopic }: { e: string; close(): void; openTopic(id: string): void }) => {
  const [v, setV] = useState<'tip' | 'num' | 'table'>('tip'), [all, setAll] = useState(false), [open, setOpen] = useState<Record<string, 1>>({})
  const nums = useMemo(() => numbersOf(e), [e])
  const pickB = (t: Topic, k: Block['k']) => t.lesson.flatMap(l => l.b.filter(b => b.k === k).map(b => ({ b, h: l.h, page: l.page })))
  return <div className="page"><Head title="Son gün özeti" sub={`SPL ${e} · Sınavdan önce hızlıca gözden geçir.`} onBack={close} />
    <Chips label="Göster" value={v} set={setV} opts={[['tip', 'Tuzaklar'], ['num', `Sayılar (${nums.length})`], ['table', 'Tablolar']]} />
    {v === 'num' && <div className="row between"><p className="muted">Sayıyı hatırla, satıra dokunup kontrol et.</p><button className="btn text slim" onClick={() => setAll(!all)}>{all ? 'Sayıları gizle' : 'Hepsini aç'}</button></div>}
    {partNos(e).map(p => { const ts = topicsOf[e].filter(t => t.part === p); const body = ts.map(t => {
      const rows = v === 'num' ? nums.filter(n => n.topic === t.id).map(n => <button className="numrow" key={n.id} onClick={() => setOpen(o => { const x = { ...o }; if (x[n.id]) delete x[n.id]; else x[n.id] = 1; return x })}><span><Mask t={n.t} open={all || !!open[n.id]} /></span><small>s. {n.page}</small></button>)
        : v === 'tip' ? pickB(t, 'tip').map((x, i) => <p key={i} className="tiprow"><Rich t={(x.b as { t: string }).t} /> <small>s. {x.page}</small></p>)
          : pickB(t, 'table').map((x, i) => { const r = (x.b as { rows: string[][] }).rows; return <div key={i}><b className="cap">{x.h} <small>s. {x.page}</small></b><div className="scroll"><table><thead><tr>{r[0].map((c, k) => <th key={k}><Rich t={c} /></th>)}</tr></thead><tbody>{r.slice(1).map((y, k) => <tr key={k}>{y.map((c, q) => <td key={q}><Rich t={c} /></td>)}</tr>)}</tbody></table></div></div> })
      return rows.length ? <section className="card sum" key={t.id}><button className="sumhead" onClick={() => openTopic(t.id)}>{t.title}<Icon n="next" size={18} /></button>{rows}</section> : null }).filter(Boolean)
      return body.length ? <section key={p}><div className="part"><h2>{p}. {examBy[e].parts[p - 1]}</h2></div>{body}</section> : null })}
  </div>
}

// ---- sesli okuma -----------------------------------------------------
const clean = (t: string) => t.replace(/\*\*/g, '').replace(/→/g, ', sonra ').replace(/%(\d+)/g, 'yüzde $1').replace(/\(s\. [\d, -]+\)/g, '')
const lines = (t: Topic) => t.lesson.flatMap(l => [l.h + '.', ...l.b.flatMap(b => b.k === 'table' ? b.rows.slice(1).map(r => r.map((c, i) => i && b.rows[0][i] ? `${b.rows[0][i]}: ${c}` : c).join('. ')) : 'rows' in b ? b.rows : [b.k === 'tip' ? 'Sınavda dikkat. ' + b.t : b.k === 'ex' ? 'Örnek. ' + b.t : b.t])]).map(x => clean(x as string))
export const ReadAloud = ({ t }: { t: Topic }) => {
  const [on, setOn] = useState(false), run = useRef(0), ok = 'speechSynthesis' in window
  const stop = () => { run.current++; if (ok) speechSynthesis.cancel(); setOn(false) }
  useEffect(() => stop, [])
  if (!ok) return null
  const start = () => {
    speechSynthesis.cancel(); const id = ++run.current, L = lines(t), voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').startsWith('tr'))
    const say = (i: number) => { if (id !== run.current) return; if (i >= L.length) return setOn(false); const u = new SpeechSynthesisUtterance(L[i]); u.lang = 'tr-TR'; if (voice) u.voice = voice; u.onend = () => say(i + 1); u.onerror = () => { if (id === run.current) setOn(false) }; speechSynthesis.speak(u) }
    setOn(true); say(0)
  }
  return <button className="btn ghost ic" onClick={on ? stop : start}><Icon n={on ? 'stop' : 'play'} size={18} />{on ? 'Okumayı durdur' : 'Konuyu sesli dinle'}</button>
}

// ---- arkadaşla yarış --------------------------------------------------
export interface Duel { e: string; seed: string; n: number; ok?: number; secs?: number; stale: boolean }
export const duelLink = (e: string, seed: string, n: number, ok?: number, secs?: number) => `${SITE}#yaris=${[e, seed, n, VERSION, ok ?? '', secs ?? ''].join('.')}`
export const parseDuel = (hash: string): Duel | null => {
  const m = hash.match(/yaris=([\w.]+)/); if (!m) return null
  const [e, seed, n, v, ok, secs] = m[1].split('.'), num = +n
  if (!examBy[e] || !/^[a-z0-9]{3,8}$/.test(seed ?? '') || ![10, 25].includes(num)) return null
  const k = ok ? Math.min(num, Math.max(0, +ok)) : undefined
  return { e, seed, n: num, ok: Number.isFinite(k) ? k : undefined, secs: secs && +secs > 0 ? Math.min(36000, +secs) : undefined, stale: v !== VERSION }
}
export const newDuel = (e: string, n: number): Duel => ({ e, seed: Math.random().toString(36).slice(2, 7).padEnd(5, 'x'), n, stale: false })
export const duelSet = (d: Duel): [string, Question[], Partial<Live>] => [`${d.e} · Yarış`, buildDuel(d.e, d.seed, d.n), { duel: { seed: d.seed, ok: d.ok, secs: d.secs, stale: d.stale } }]
export const DuelInvite = ({ d, go, no }: { d: Duel; go(): void; no(): void }) => <div className="sheet" role="dialog" aria-label="Yarış daveti"><div><h2>Arkadaşın seni yarışa çağırdı</h2><p>SPL {d.e} {examBy[d.e].short}, {d.n} soru. {d.ok !== undefined ? <>Onun sonucu <b>{d.ok} doğru{d.secs ? `, ${mmss(d.secs)}` : ''}</b>. </> : null}{d.stale ? 'Uygulama güncellendiği için bazı sorular farklı olabilir.' : 'Aynı soruları aynı sırayla göreceksin.'}</p><button className="btn" onClick={go}>Yarışa başla</button><button className="btn text" onClick={no}>Şimdi değil</button></div></div>
export const DuelResult = ({ live, ok, say }: { live: Live; ok: number; say(m: string): void }) => {
  const d = live.duel!, n = live.qs.length, secs = Math.max(1, Math.round(((live.end ?? live.start) - live.start) / 1000)), e = topicOf[live.qs[0].topic].exam
  const win = d.ok === undefined ? null : ok !== d.ok ? ok > d.ok : d.secs ? secs === d.secs ? null : secs < d.secs : null
  const send = async () => { const r = await share(`SPL ${e} yarışında ${n} soruda ${ok} doğru yaptım (${mmss(secs)}). Aynı soruları sen de çöz: ${duelLink(e, d.seed, n, ok, secs)}`); say(r === 'copied' ? 'Davet kopyalandı. Arkadaşına yapıştır.' : r === 'no' ? 'Paylaşılamadı.' : '') }
  return <section className="card"><h2>{d.ok === undefined ? 'Sıra arkadaşında' : win === null ? 'Berabere' : win ? 'Sen kazandın' : 'Arkadaşın kazandı'}</h2>
    {d.ok !== undefined && <><div className="line"><span>Sen · {mmss(secs)}</span><b>{ok}/{n}</b><Bar v={ok / n} tone={win ? 'good' : ''} label="Sen" /></div><div className="line"><span>Arkadaşın{d.secs ? ` · ${mmss(d.secs)}` : ''}</span><b>{d.ok}/{n}</b><Bar v={d.ok / n} tone={win === false ? 'good' : ''} label="Arkadaşın" /></div><small>Doğru sayısı eşitse hızlı bitiren kazanır.</small></>}
    <button className="btn ic" onClick={send}><Icon n="share" size={18} />{d.ok === undefined ? 'Arkadaşına gönder' : 'Sonucumu gönder'}</button></section>
}

// ---- hata bildirme ----------------------------------------------------
export const reportText = (q: Question) => `SPL uygulamasında soru hatası\nSınav: ${topicOf[q.topic].exam} · ${topicOf[q.topic].title}\nKod: ${q.ids.join(', ')}\nSayfa: ${q.page}\nSoru: ${q.stem}${q.premises ? '\n' + q.premises.map((p, i) => `${['I', 'II', 'III'][i]}. ${p.t}`).join('\n') : ''}\nUygulamadaki cevap: ${q.options.find(o => o.ok)?.t}\nSence sorun ne: `

// ---- çalışma takvimi ---------------------------------------------------
export const Heat = ({ s }: { s: State }) => {
  const now = new Date(), wd = (now.getDay() + 6) % 7, n = 77 + wd + 1, k = streak(s), active = Object.values(s.days).filter(d => d[0] > 0).length
  const cells = Array.from({ length: n }, (_, i) => { const d = Date.now() - (n - 1 - i) * 864e5; return { d, v: s.days[dayKey(d)]?.[0] ?? 0 } })
  return <section className="card"><h2>{k > 1 ? `${k} gündür aralıksız çalışıyorsun` : 'Çalışma takvimi'}</h2><div className="heat" role="img" aria-label={`Son 12 haftada çalışılan günler. Toplam ${active} gün.`}>{cells.map(c => <i key={c.d} className={c.v ? c.v >= s.settings.goal ? 'l3' : c.v >= s.settings.goal / 2 ? 'l2' : 'l1' : ''} title={`${new Date(c.d).toLocaleDateString('tr-TR')}: ${c.v} soru`} />)}</div><small>Son 12 hafta. Koyu kareler günlük hedefin tutulduğu günler. Toplam {active} gün çalıştın.</small></section>
}
export const savedIds = (s: State, e: string) => Object.entries(s.saved ?? {}).filter(([i, v]) => v > 0 && lookup(i) && topicOf[lookup(i)!.topic]?.exam === e).sort((a, b) => b[1] - a[1]).map(x => x[0])
export const examList = exams
