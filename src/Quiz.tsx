import { useEffect, useRef, useState } from 'react'
import { LEVEL_LABEL, TYPE_LABEL, examBy, grade, needsReteach, partNos, sectionFor, topicOf } from './engine'
import { DuelResult, reportText } from './Extra'
import type { ExamResult, Live, Question, State } from './types'
import { Bar, Icon, SectionView, pageRef, pct, share, tone } from './ui'

const L = 'ABCDE'
type Props = { s: State; update(f: (s: State) => State): void; live: Live; setLive(l: Live | null): void; close(): void; openTopic(id: string): void; say(m: string): void }

export const QuestionBody = ({ q }: { q: Question }) => <>
  <div className="stem">{q.stem.split('\n').map((x, i) => <p key={i}>{x}</p>)}</div>
  {q.premises && <ol className="premises">{q.premises.map((p, i) => <li key={p.id}><b>{['I', 'II', 'III'][i]}.</b> {p.t}</li>)}</ol>}
  {q.ask && <p className="ask">{q.ask}</p>}
</>

export const Explain = ({ q, choice }: { q: Question; choice: number | null }) => {
  const right = q.options.findIndex(o => o.ok), ok = choice === right
  return <div className="explain">
    <p className={'verdict ' + (ok ? 'ok' : 'no')} role="status"><Icon n={ok ? 'check' : 'x'} />{ok ? 'Doğru' : choice === null ? 'Boş bırakıldı' : 'Yanlış'}<span>Doğru cevap: {L[right]}</span></p>
    {q.premises
      ? <ul className="why">{q.premises.map((p, i) => <li key={p.id} className={p.ok ? 'ok' : 'no'}><b>{['I', 'II', 'III'][i]} – {p.ok ? 'Doğru' : 'Yanlış'}</b><span>{p.why} <small>({pageRef(p.page, q.topic)})</small></span></li>)}</ul>
      : <ul className="why">
          <li className="ok"><b>{L[right]} – Neden doğru?</b><span>{q.options[right].why}</span></li>
          {q.options.map((o, i) => i === right ? null : <li key={i} className={i === choice ? 'no' : ''}><b>{L[i]}{i === choice ? ' – Senin seçimin' : ''}</b><span>{o.why}</span></li>)}
        </ul>}
    {q.key && <p className="keypoint"><b>Aklında kalsın:</b> {q.key}</p>}
    <p className="ref">{pageRef(q.page, q.topic)} · {q.src ? 'Kaynaktaki değerlendirme sorusu (açıklama uygulamaya aittir)' : q.kind === 'static' ? 'Bu uygulama için yazılmış özgün soru' : 'İfade/kavram bankasından oluşturuldu'}</p>
  </div>
}

const clock = (ms: number) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` }

const Tools = ({ q, s, update, say }: { q: Question; s: State; update: Props['update']; say(m: string): void }) => {
  const id = q.ids[0], on = (s.saved?.[id] ?? 0) > 0, can = !id.startsWith('calc')
  return <div className="tools">{can && <button aria-pressed={on} onClick={() => { update(st => ({ ...st, saved: { ...st.saved, [id]: on ? -Date.now() : Date.now() } })); say(on ? 'Kayıt kaldırıldı.' : 'Kaydedildi. Yanlışlar sekmesinde bulabilirsin.') }}><Icon n="star" size={18} />{on ? 'Kaydedildi' : 'Kaydet'}</button>}<button onClick={async () => { const r = await share(reportText(q)); if (r !== 'shared') say(r === 'copied' ? 'Soru metni kopyalandı. Uygulamayı hazırlayana gönder.' : 'Kopyalanamadı.') }}><Icon n="flag" size={18} />Hata bildir</button></div>
}

export const Quiz = (p: Props) => p.live.end ? <Result {...p} /> : <Run {...p} />

const Run = ({ s, update, live, setLive, close, openTopic, say }: Props) => {
  const exam = live.mode === 'exam', q = live.qs[live.i], done = live.done[live.i]
  const [now, setNow] = useState(Date.now()), [ask, setAsk] = useState(false), [map, setMap] = useState(false)
  const top = useRef<HTMLDivElement>(null), finished = useRef(false)
  const set = (c: Partial<Live>) => setLive({ ...live, ...c })
  const at = <T,>(a: T[], v: T) => a.map((x, i) => i === live.i ? v : x)

  const finish = () => {
    if (finished.current) return
    finished.current = true
    const end = Date.now()
    if (exam) update(st => {
      let n = st; const parts: Record<string, [number, number]> = {}; let ok = 0
      live.qs.forEach((x, i) => {
        if (live.picks[i] !== null) n = grade(n, x, live.picks[i], live.unsure[i]) // boş bırakılan soru puanı düşürür ama yanlış bilgi sayılmaz
        const g = live.picks[i] !== null && x.options[live.picks[i]!].ok, a = (parts[x.topic] ??= [0, 0]); a[1]++; if (g) { a[0]++; ok++ }
      })
      const r: ExamResult = { id: live.start, exam: topicOf[live.qs[0].topic].exam, title: live.title, score: Math.round(ok / live.qs.length * 100), ok, total: live.qs.length, secs: Math.round((Math.min(end, live.limit ?? end) - live.start) / 1000), parts }
      if (live.duel) return n
      return { ...n, exams: [...n.exams.filter(e => e.id !== r.id), r] }
    })
    if (live.mode === 'mini' && live.topic) {
      const good = live.qs.filter((x, i) => live.picks[i] !== null && x.options[live.picks[i]!].ok).length
      if (good >= 2) update(st => ({ ...st, topics: { ...st.topics, [live.topic!]: { ...(st.topics[live.topic!] ?? { hist: '', fmts: [] }), mini: 1 } } }))
    }
    set({ end })
  }
  const fin = useRef(finish); fin.current = finish
  useEffect(() => { if (!live.limit) return; const t = setInterval(() => { setNow(Date.now()); if (Date.now() >= live.limit!) fin.current() }, 500); return () => clearInterval(t) }, [live.limit])
  useEffect(() => { if (done) document.querySelector('.verdict')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) }, [done])
  useEffect(() => { top.current?.scrollIntoView({ block: 'start' }); window.scrollTo(0, 0) }, [live.i])

  const submit = () => { if (live.picks[live.i] === null) return; update(st => grade(st, q, live.picks[live.i], live.unsure[live.i])); set({ done: at(live.done, true) }) }
  const go = (i: number) => { setMap(false); set({ i }) }
  const key = useRef<(e: KeyboardEvent) => void>(() => {})
  key.current = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || ask) return
    const k = '12345'.includes(e.key) ? +e.key - 1 : 'abcde'.indexOf(e.key.toLowerCase())
    if (e.key.length === 1 && k >= 0 && k < 5 && !done) set({ picks: at(live.picks, k) })
    else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button,a,input,summary')) { if (done) live.i === live.qs.length - 1 ? finish() : go(live.i + 1); else if (!exam) submit(); else if (live.i < live.qs.length - 1) go(live.i + 1) }
    else if (exam && e.key === 'ArrowRight' && live.i < live.qs.length - 1) go(live.i + 1)
    else if (exam && e.key === 'ArrowLeft' && live.i) go(live.i - 1)
  }
  useEffect(() => { const f = (e: KeyboardEvent) => key.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  const last = live.i === live.qs.length - 1, blank = live.picks.filter(x => x === null).length
  const reteach = done && !q.options[live.picks[live.i]!].ok && needsReteach(s, q.topic)
  return <div className="quiz" ref={top}>
    <header className="qhead">
      <button className="icon" onClick={() => exam ? setAsk(true) : close()} aria-label={exam ? 'Sınavı bitir' : 'Çık'}><Icon n="x" /></button>
      <button className="count" onClick={() => exam && setMap(!map)} disabled={!exam}>{live.i + 1} / {live.qs.length}{exam ? ' · Sorular' : ''}</button>
      {live.limit ? <time className={live.limit - now < 3e5 ? 'low' : ''}>{clock(live.limit - now)}</time> : <span className="mode">{live.title}</span>}
    </header>
    <Bar v={(live.i + (done ? 1 : 0)) / live.qs.length} label="Oturum ilerlemesi" />
    {map && <div className="map">{live.qs.map((x, i) => <button key={x.uid} className={(live.picks[i] !== null ? 'f ' : '') + (live.unsure[i] ? 'u ' : '') + (i === live.i ? 'c' : '')} onClick={() => go(i)}>{i + 1}</button>)}</div>}
    <main className="qbody">
      {!exam && <p className="tags"><span>{TYPE_LABEL[q.type]}</span><span>{LEVEL_LABEL[q.level]}</span><span>{topicOf[q.topic].title}</span></p>}
      <QuestionBody q={q} />
      <div className="opts" role="radiogroup" aria-label="Seçenekler">{q.options.map((o, i) => {
        const sel = live.picks[live.i] === i
        return <button key={i} role="radio" aria-checked={sel} disabled={done} className={(sel ? 'sel ' : '') + (done ? o.ok ? 'ok' : sel ? 'no' : 'dim' : '')} onClick={() => set({ picks: at(live.picks, exam && sel ? null : i) })}><b>{L[i]}</b><span>{o.t}</span></button>
      })}</div>
      {done && <Explain q={q} choice={live.picks[live.i]} />}
      {done && <Tools q={q} s={s} update={update} say={say} />}
      {reteach && <div className="reteach"><h2>Bu konuda üst üste iki yanlış oldu. Önce kısaca tekrar edelim.</h2><SectionView topic={q.topic} s={sectionFor(q.topic, q.page)} /><button className="btn ghost" onClick={() => { openTopic(q.topic) }}>Konunun tamamını aç</button></div>}
    </main>
    <footer className="qfoot">
      {!done && <label className="unsure"><input type="checkbox" checked={live.unsure[live.i]} onChange={e => set({ unsure: at(live.unsure, e.target.checked) })} />{exam ? 'Sonra dön' : 'Emin değilim'}</label>}
      {exam ? <div className="row"><button className="btn ghost" disabled={!live.i} onClick={() => go(live.i - 1)}>Önceki</button><button className="btn" onClick={() => last ? setAsk(true) : go(live.i + 1)}>{last ? 'Sınavı bitir' : 'Sonraki'}</button></div>
        : done ? <button className="btn" onClick={() => last ? finish() : go(live.i + 1)}>{last ? 'Sonucu gör' : 'Sonraki soru'}</button>
          : <button className="btn" disabled={live.picks[live.i] === null} onClick={submit}>Cevabı kontrol et</button>}
    </footer>
    {ask && <div className="sheet" role="dialog" aria-label="Sınavı bitir"><div><h2>Sınavı bitirmek istiyor musun?</h2><p>{blank ? `${blank} soru boş. Yanlış cevap doğruyu götürmez, boş bırakma. Boşlar puanını düşürür ama yanlış defterine yazılmaz.` : 'Tüm soruları cevapladın.'}</p><button className="btn" onClick={() => { setAsk(false); finish() }}>Bitir ve puanı gör</button><button className="btn ghost" onClick={() => setAsk(false)}>Sınava dön</button><button className="btn text" onClick={() => { setLive(null); close() }}>Sınavı kaydetmeden sil</button></div></div>}
  </div>
}

const Result = ({ s, update, live, setLive, close, openTopic, say }: Props) => {
  const good = live.qs.map((q, i) => live.picks[i] !== null && q.options[live.picks[i]!].ok), ok = good.filter(Boolean).length, n = live.mode === 'exam' ? live.qs.length : live.done.filter(Boolean).length || live.qs.length
  const [only, setOnly] = useState(true), score = Math.round(ok / n * 100), exam = live.mode === 'exam', secs = live.end ? Math.round((Math.min(live.end, live.limit ?? live.end) - live.start) / 1000 / live.qs.length) : 0, code = topicOf[live.qs[0].topic].exam
  const by: Record<string, [number, number]> = {}
  live.qs.forEach((q, i) => { const a = (by[q.topic] ??= [0, 0]); a[1]++; if (good[i]) a[0]++ })
  const rows = Object.entries(by).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])
  const bye = () => { setLive(null); close() }
  return <div className="page result">
    <div className={'score ' + tone(score / 100)}><strong>{exam ? score : `${ok}/${n}`}</strong><p>{exam ? `SPL ${code} · ${n} soruda ${ok} doğru` : live.title}</p>
      {exam && secs > 0 && <p>Soru başına {secs} saniye{live.limit ? ' (sınavda 108 saniye var)' : ''}</p>}
      {exam && !live.duel && <p>{score >= 60 ? 'Lisans için gereken 60 ortalamanın üzerinde.' : score >= 50 ? 'Konu barajı olan 50’yi geçtin, ama lisans için ortalamanın 60 olması gerekiyor.' : 'Konu barajı olan 50’nin altında.'}</p>}
      {live.mode === 'mini' && <p>{ok >= 2 ? 'Mini kontrol tamam. Şimdi konu sorularına geçebilirsin.' : 'Konuyu bir kez daha gözden geçir, sonra yeniden dene.'}</p>}</div>
    {live.duel && <DuelResult live={live} ok={ok} say={say} />}
    {exam && <section className="card"><h2>Bölüm başarısı</h2>{partNos(code).map(p => { const r = rows.filter(([t]) => topicOf[t].part === p), a = r.reduce((x, y) => x + y[1][0], 0), b = r.reduce((x, y) => x + y[1][1], 0); return b ? <div className="line" key={p}><span>{examBy[code].parts[p - 1]}</span><b>{a}/{b}</b><Bar v={a / b} tone={tone(a / b)} label={examBy[code].parts[p - 1]} /></div> : null })}</section>}
    {rows.length > 1 && <details className="card fold"><summary><h2>Konu konu sonuç</h2><small>{rows.filter(([, [a, b]]) => a < b).length} konuda yanlış veya boş var</small></summary>{rows.map(([t, [a, b]]) => <button className="line tap" key={t} onClick={() => openTopic(t)}><span>{topicOf[t].title}</span><b>{a}/{b}</b><Bar v={a / b} tone={tone(a / b)} label={`${topicOf[t].title} ${pct(a / b)}`} /></button>)}</details>}
    <section><div className="row between"><h2>Soruların açıklaması</h2><button className="btn text" onClick={() => setOnly(!only)}>{only ? 'Hepsini göster' : 'Yalnız yanlışlar'}</button></div>
      {live.qs.map((q, i) => (only && good[i]) || (!exam && !live.done[i]) ? null : <details className="card review" key={q.uid}><summary><Icon n={good[i] ? 'check' : 'x'} size={18} /><span>{i + 1}. {q.kind === 'static' || q.kind === 'calc' ? q.stem.split('\n')[0] : <><b>{q.concept}</b><small>{q.premises ? q.premises[0].t : TYPE_LABEL[q.type]}</small></>}</span></summary><QuestionBody q={q} /><ul className="plain">{q.options.map((o, j) => <li key={j} className={o.ok ? 'ok' : j === live.picks[i] ? 'no' : ''}><b>{L[j]}</b> {o.t}</li>)}</ul><Explain q={q} choice={live.picks[i]} /><Tools q={q} s={s} update={update} say={say} /></details>)}
      {only && good.every(Boolean) && <p className="empty">Hepsi doğru. Açıklanacak yanlış yok.</p>}</section>
    <div className="stickybtn"><button className="btn" onClick={bye}>Tamam</button></div>
  </div>
}
