import { useEffect, useMemo, useState } from 'react'
import { CALC, FORMATS, NEED, accuracy, bankOf, buildDaily, buildExam, buildMini, buildReview, buildSet, current, dayKey, daysLeft, dueIds, estimate, examAccuracy, findLessons, levelsOf, unseen, examBy, examDate, examProgress, exams, items, lookup, nextTopic, partAccuracy, partName, partNos, shares, status, streak, terms, topicOf, topicsOf, unsureIds, weakTopics, wrongIds } from './engine'
import type { Format } from './engine'
import { Cards, DuelInvite, Heat, ReadAloud, Summary, duelSet, newDuel, parseDuel, savedIds } from './Extra'
import { Quiz } from './Quiz'
import { empty, merge, useStore, valid } from './store'
import type { Live, Question, State } from './types'
import { Bar, Chips, Head, Icon, SectionView, pageRef, pct, tone } from './ui'

type Tab = 'home' | 'topics' | 'quiz' | 'wrong' | 'exam' | 'stats'
const TABS: [Tab, string][] = [['home', 'Ana Sayfa'], ['topics', 'Konular'], ['quiz', 'Soru Çöz'], ['wrong', 'Yanlışlar'], ['exam', 'Deneme'], ['stats', 'İstatistik']]
const EXAM_MIN = 45

export default function App() {
  const { s, update, live, setLive, cloud } = useStore()
  const [tab, setTab] = useState<Tab>('home'), [topic, setTopic] = useState<string | null>(null), [settings, setSettings] = useState(false), [play, setPlay] = useState(() => !!live && live.mode === 'exam' && !live.end), [msg, setMsg] = useState(''), [over, setOver] = useState<{ k: 'cards'; ids: string[]; title: string } | { k: 'sum' } | null>(null), [duel, setDuel] = useState(() => parseDuel(location.hash))

  useEffect(() => {
    const root = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)')
    const f = () => { const v = root.dataset.theme; root.dataset.mode = s.settings.theme !== 'auto' ? s.settings.theme : v === 'dark' || v === 'light' ? v : mq.matches ? 'dark' : 'light' }
    f(); mq.addEventListener('change', f); const o = new MutationObserver(f); o.observe(root, { attributeFilter: ['data-theme'] })
    return () => { mq.removeEventListener('change', f); o.disconnect() }
  }, [s.settings.theme])
  useEffect(() => { window.scrollTo(0, 0) }, [tab, topic, settings, play, over, s.settings.welcomed])
  useEffect(() => { const f = () => { const d = parseDuel(location.hash); if (d) setDuel(d) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  const endDuel = () => { setDuel(null); try { history.replaceState(null, '', location.pathname + location.search) } catch { /* çerçeve içinde olabilir */ } }
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 3200); return () => clearTimeout(t) }, [msg])

  const e = current(s)
  const setExam = (code: string) => { update(st => ({ ...st, settings: { ...st.settings, exam: code } })); setTopic(null) }
  const start = (mode: Live['mode'], title: string, qs: Question[], x: Partial<Live> = {}) => {
    if (!qs.length) return setMsg('Bu seçimle soru bulunamadı. Filtreyi genişlet.')
    const n = qs.length, now = Date.now()
    setLive({ mode, title, qs, i: 0, picks: Array(n).fill(null), done: Array(n).fill(false), unsure: Array(n).fill(false), start: now, exam: topicOf[qs[0].topic].exam, ...x }); setPlay(true)
  }
  const openTopic = (id: string) => { setTopic(id); setTab('topics'); setPlay(false); setSettings(false); setOver(null); update(st => ({ ...st, lastTopic: id, settings: { ...st.settings, exam: topicOf[id].exam } })) }
  const nav = (t: Tab) => { setOver(null); setTab(t); setTopic(null); setSettings(false); setPlay(false) }
  const ctx: Ctx = { over: setOver, e, s, update, start, openTopic, nav, resume: live && !live.end ? { title: live.exam && live.exam !== e ? `${live.exam} · ${live.title}` : live.title, i: live.i, n: live.qs.length, same: !live.exam || live.exam === e, go: () => setPlay(true) } : null }

  const toast = msg && <div className="toast" role="status">{msg}</div>
  const invite = duel && <DuelInvite d={duel} no={endDuel} go={() => { const [t, q, x] = duelSet(duel); endDuel(); start('exam', t, q, x) }} />
  const isNew = !s.settings.welcomed && !s.settings.exam && !s.settings.examDate && !s.exams.length && !Object.keys(s.topics).length
  if (!play && isNew && !duel) return <><Welcome done={(mine, dates) => update(st => ({ ...st, settings: { ...st.settings, welcomed: 1, mine, dates: { ...st.settings.dates, ...dates }, exam: mine[0] ?? exams[0].code } }))} />{toast}</>
  if (play && live) return <><Quiz key={live.start} s={s} update={update} live={live} setLive={setLive} close={() => setPlay(false)} openTopic={openTopic} say={setMsg} />{invite}{toast}</>
  return <>
    {over ? over.k === 'cards' ? <Cards s={s} update={update} ids={over.ids} title={over.title} close={() => setOver(null)} /> : <Summary e={e} close={() => setOver(null)} openTopic={openTopic} /> : <div className="page">
      {!settings && !(tab === 'topics' && topic) && <ExamBar s={s} e={e} set={setExam} />}
      {settings ? <Settings s={s} e={e} update={update} close={() => setSettings(false)} cloud={cloud} say={setMsg} />
        : tab === 'home' ? <Home {...ctx} gear={() => setSettings(true)} />
          : tab === 'topics' ? topic ? <TopicPage key={topic} id={topic} back={() => setTopic(null)} {...ctx} /> : <Topics {...ctx} />
            : tab === 'quiz' ? <Practice key={e} {...ctx} /> : tab === 'wrong' ? <Wrong key={e} {...ctx} /> : tab === 'exam' ? <Exam {...ctx} /> : <Stats {...ctx} setExam={setExam} />}
    </div>}
    <nav className="tabs" aria-label="Ana gezinme">{TABS.map(([t, l]) => <button key={t} aria-current={tab === t && !settings ? 'page' : undefined} onClick={() => nav(t)}><Icon n={t === 'topics' ? 'book' : t} />{l}</button>)}</nav>
    {invite}{toast}
  </>
}

interface Ctx { over(o: { k: 'cards'; ids: string[]; title: string } | { k: 'sum' }): void; /** seçili sınav kodu */ e: string; s: State; update(f: (s: State) => State): void; start(m: Live['mode'], t: string, q: Question[], x?: Partial<Live>): void; openTopic(id: string): void; nav(t: Tab): void; resume: { title: string; i: number; n: number; same: boolean; go(): void } | null }

/** İlk açılış: hangi sınavlar, ne zaman? */
const Welcome = ({ done }: { done(mine: string[], dates: Record<string, string>): void }) => {
  const [mine, setMine] = useState<string[]>([]), [dates, setDates] = useState<Record<string, string>>({})
  return <div className="page"><Head title="Hangi sınavlara gireceksin?" sub="Birden fazla seçebilirsin. Sonra Ayarlar'dan değişir." />
    {exams.map(x => { const on = mine.includes(x.code); return <section className={'card choose' + (on ? ' on' : '')} key={x.code}><button aria-pressed={on} onClick={() => setMine(on ? mine.filter(c => c !== x.code) : exams.map(y => y.code).filter(c => c === x.code || mine.includes(c)))}><i>{on && <Icon n="check" size={16} />}</i><span><b>{x.code}</b>{x.name}</span></button>
      {on && <label className="field" htmlFor={'ilk-' + x.code}>Sınav tarihi (biliyorsan)<input id={'ilk-' + x.code} type="date" value={dates[x.code] ?? ''} onChange={v => setDates({ ...dates, [x.code]: v.target.value })} /></label>}</section> })}
    <button className="btn" disabled={!mine.length} onClick={() => done(mine, dates)}>Başla</button><button className="btn text" onClick={() => done([], {})}>Hepsini göster</button></div>
}

const ExamBar = ({ s, e, set }: { s: State; e: string; set(c: string): void }) => <nav className="exambar" aria-label="Sınav seç">{exams.filter(x => !s.settings.mine?.length || s.settings.mine.includes(x.code) || x.code === e).map(x => <button key={x.code} aria-pressed={x.code === e} ref={n => { if (n && x.code === e && n.parentElement) n.parentElement.scrollLeft = n.offsetLeft - 80 }} onClick={() => set(x.code)}><b>{x.code}</b><small>{pct(examProgress(s, x.code))}</small></button>)}</nav>

const Home = ({ over, e, s, start, openTopic, nav, resume: any, gear }: Ctx & { gear(): void }) => {
  const resume = any?.same ? any : null // başka sınavda yarım kalan oturum burada açılmaz
  const topics = topicsOf[e], st = topics.map(t => status(s, t.id)), overall = st.reduce((a, b) => a + b.pct, 0) / topics.length / 100, doneN = st.filter(x => x.done).length
  const [n, ok] = s.days[dayKey()] ?? [0, 0], goal = s.settings.goal, wrong = wrongIds(s, e), due = dueIds(s, e), left = daysLeft(s, e), nx = nextTopic(s, e), nxs = status(s, nx.id)
  const acc = examAccuracy(s, e), weak = weakTopics(s, e).slice(0, 4), remain = st.filter(x => !x.done && !x.wait).length, est = estimate(s, e), run = streak(s), fresh = !topics.some(t => s.topics[t.id]), today = [...new Set([...due, ...wrong])].length
  const cont = () => resume ? resume.go() : !nxs.checks.read ? openTopic(nx.id) : !nxs.checks.mini ? start('mini', 'Mini kontrol', buildMini(s, nx.id), { topic: nx.id }) : start('practice', nx.title, buildSet(s, { topics: [nx.id], n: 10 }), { topic: nx.id })
  return <>
    <section className="hero">
      <div className="row between"><p>SPL {e} · {examBy[e].name}</p><button className="icon" onClick={gear} aria-label="Ayarlar"><Icon n="gear" /></button></div>
      <h1>{left === null ? 'Sınava hazırlık' : left > 0 ? `Sınava ${left} gün` : left === 0 ? 'Sınav bugün' : 'Sınav tarihi geçti'}</h1>
      <Bar v={overall} label="Toplam ilerleme" /><div className="row between"><span>Toplam ilerleme</span><b>{pct(overall)}</b></div>
      <button className="btn light" onClick={cont}>{resume ? 'Yarım kalana devam et' : fresh ? 'İlk konuya başla' : 'Kaldığım yerden devam et'}</button>
      <small>{resume ? `${resume.title}: ${resume.i + 1}/${resume.n}. soru` : `${nx.title} – ${!nxs.checks.read ? 'konu anlatımı' : !nxs.checks.mini ? 'mini kontrol' : 'konu soruları'}`}</small>
    </section>
    {left === null && <button className="card tap hint" onClick={gear}><span>Sınav tarihini gir. Günlük konu sayısını ve tekrar aralıklarını ona göre ayarlayayım.</span><Icon n="next" /></button>}
    {left !== null && left > 0 && remain > 0 && <p className="planline">Yetişmek için günde yaklaşık <b>{Math.ceil(remain / Math.max(1, left - 1))} konu</b> bitirmelisin ({remain} konu kaldı).</p>}
    {fresh ? <section className="card"><h2>Önce konu, sonra soru</h2><p>İlk konunun anlatımını okuyup mini kontrolü çöz. Günlük karma, okuduğun konulardan kurulur.</p><button className="btn ghost" onClick={() => nav('exam')}>Önce seviyemi ölçeyim</button></section> : <section className="card"><h2>Bugünün karması</h2><p>{today ? `${Math.min(6, today)} tekrar` : 'Yeni sorular'}, sıradaki konu ve zayıf yerlerinden 15 soru.</p><button className="btn" onClick={() => start('practice', 'Bugünün karması', buildDaily(s, e))}>Karmayı başlat</button><div className="row"><button className="btn ghost ic" onClick={() => over({ k: 'cards', ids: topics.map(t => t.id), title: `SPL ${e} · tüm konular` })}><Icon n="card" size={18} />Kartlar</button><button className="btn ghost ic" onClick={() => over({ k: 'sum' })}><Icon n="list" size={18} />Özet</button></div></section>}
    {est.n >= 30 && <section className="card"><div className="row between"><h2>Tahmini puan</h2><b className="est">{est.lo}–{est.hi}</b></div><div className="range" role="img" aria-label={`Tahmini puan aralığı ${est.lo} ile ${est.hi} arası, baraj 50`}><i style={{ left: est.lo + '%', width: Math.max(2, est.hi - est.lo) + '%' }} className={est.lo >= 60 ? 'good' : est.v >= 50 ? 'mid' : 'bad'} /><u style={{ left: '50%' }} /><u style={{ left: '60%' }} /></div><small>Çizgiler 50 barajını ve 60 ortalamayı gösterir. {est.all - est.seen > 0 ? `Henüz soru çözmediğin ${est.all - est.seen} konu düşük sayıldı. ` : ''}Senaryo, öncüllü, eşleştirme ve hesap sorularındaki cevaplarına dayanır; tanım soruları sayılmaz. Kaba bir tahmindir.</small></section>}
    <section className="card"><div className="row between"><h2>Bugünkü hedef</h2><b>{n} / {goal} soru</b></div><Bar v={n / goal} tone={n >= goal ? 'good' : ''} label="Günlük hedef" />{(n > 0 || run > 1) && <small>{[n > 0 ? `Bugünkü başarı ${pct(ok / n)}` : '', run > 1 ? `${run} gündür aralıksız` : '', 'tüm sınavların toplamı'].filter(Boolean).join(' · ')}</small>}</section>
    <div className="tiles">
      <button onClick={() => nav('topics')}><b>{doneN}<i>/{topics.length}</i></b>Tamamlanan konu</button>
      <button onClick={() => nav('stats')}><b>{pct(acc?.v)}</b>Bu sınavda başarı</button>
      <button onClick={() => nav('wrong')}><b>{wrong.length}</b>Yanlış defteri</button>
      <button onClick={() => due.length ? start('review', 'Tekrar', buildReview(s, due, 15)) : nav('quiz')}><b>{due.length}</b>Tekrar zamanı gelen</button>
    </div>
    {weak.length > 1 && <section className="card"><h2>Zayıf konulardan mini sınav</h2><p>{weak.map(t => t.title).join(' · ')}</p><button className="btn ghost" onClick={() => start('practice', 'Zayıf konular', buildSet(s, { topics: weak.map(t => t.id), n: 10, adaptive: true }))}>10 soru çöz</button></section>}
  </>
}

const Topics = ({ over, e, s, openTopic }: Ctx) => {
  const [find, setFind] = useState(''), f = find.trim().toLocaleLowerCase('tr')
  const hits = useMemo(() => f.length < 2 ? [] : bankOf.terms[e].filter(t => (t.term + ' ' + t.def).toLocaleLowerCase('tr').includes(f)).sort((a, b) => +b.term.toLocaleLowerCase('tr').includes(f) - +a.term.toLocaleLowerCase('tr').includes(f)).slice(0, 30), [f, e]), les = useMemo(() => findLessons(f, e), [f, e]), other = useMemo(() => f.length < 2 ? [] : exams.filter(x => x.code !== e).flatMap(x => bankOf.terms[x.code].filter(t => t.term.toLocaleLowerCase('tr').includes(f)).slice(0, 4)), [f, e])
  return <><Head title="Konular" sub="Önce anlatım, sonra mini kontrol, sonra sorular." />
    <input id="ara" type="search" placeholder="Kavram veya konu ara" aria-label="Kavram ara" value={find} onChange={e => setFind(e.target.value)} />
    {f.length >= 2 ? <section className="card gloss">{hits.map(t => <button key={t.id} className="term tap" onClick={() => openTopic(t.topic)}><b>{t.term}</b><span>{t.def}</span><small className="ref">{pageRef(t.page, t.topic)}</small></button>)}{les.map((l, i) => <button key={'l' + i} className="term tap" onClick={() => openTopic(l.topic)}><b>{l.h}</b><span>Ders: {topicOf[l.topic].title}</span><small className="ref">{pageRef(l.page, l.topic)}</small></button>)}{other.map(t => <button key={t.id} className="term tap" onClick={() => openTopic(t.topic)}><b>{t.term}</b><span>{t.def}</span><small className="ref">SPL {topicOf[t.topic].exam} · {topicOf[t.topic].title}</small></button>)}{!hits.length && !les.length && !other.length && <p className="empty">Bu kelimeyle eşleşen kavram veya ders yok.</p>}</section>
      : <><div className="row"><button className="btn ghost ic" onClick={() => over({ k: 'sum' })}><Icon n="list" size={18} />Özet</button><button className="btn ghost ic" onClick={() => over({ k: 'cards', ids: topicsOf[e].map(t => t.id), title: `SPL ${e} · tüm konular` })}><Icon n="card" size={18} />Kartlar</button></div>{partNos(e).map(p => <section key={p}><div className="row between part"><h2>{p}. {examBy[e].parts[p - 1]}</h2><span>{pct(partAccuracy(s, e, p)?.v)}</span></div>{topicsOf[e].filter(t => t.part === p).map(t => { const x = status(s, t.id); return <button key={t.id} className="card tap topic" onClick={() => openTopic(t.id)}><div className="row between"><b>{t.title}</b>{x.done ? <span className="done"><Icon n="check" size={16} />Tamam</span> : x.wait ? <span>Başka gün tekrar</span> : <span>%{x.pct}</span>}</div><small>Kitap s. {t.pages}{x.acc !== null ? ` · Başarı ${pct(x.acc)}` : ''}</small><Bar v={x.pct / 100} tone={x.done ? 'good' : ''} label={t.title} /></button> })}</section>)}</>}
  </>
}

const TopicPage = ({ over, openTopic, id, back, s, update, start }: Ctx & { id: string; back(): void }) => {
  const t = topicOf[id], x = status(s, id), key = terms.filter(k => k.topic === id), [show, setShow] = useState<Record<string, 1>>({})
  const mark = () => update(st => ({ ...st, topics: { ...st.topics, [id]: { ...(st.topics[id] ?? { hist: '', fmts: [] }), read: 1 } } }))
  const mini = () => { mark(); start('mini', 'Mini kontrol', buildMini(s, id), { topic: id }) }
  const go = (n: number, format?: Format) => start('practice', t.title, buildSet(s, { topics: [id], n, format }), { topic: id })
  return <article><Head title={t.title} sub={`SPL ${t.exam} · ${partName(id)} · Kitap s. ${t.pages}`} onBack={back} />
    <ReadAloud t={t} />
    <h2 className="big">Konu anlatımı</h2>
    {t.lesson.map((l, i) => <SectionView key={i} s={l} topic={id} />)}
    <h2 className="big">Ezberlenecek kavramlar</h2><p className="muted">Tanımı önce kendin söyle, sonra dokunup kontrol et.</p>
    <div className="gloss card">{key.map(k => <button key={k.id} className="term tap" aria-expanded={!!show[k.id]} onClick={() => setShow(o => { const n = { ...o }; if (n[k.id]) delete n[k.id]; else n[k.id] = 1; return n })}><b>{k.term}</b>{show[k.id] ? <><span>{k.def}</span><small className="ref">{pageRef(k.page, id)}</small></> : <small>Tanımı göster</small>}</button>)}</div>
    <button className="btn ghost ic" onClick={() => over({ k: 'cards', ids: [id], title: t.title })}><Icon n="card" size={18} />Bu kavramları kartla çalış</button>
    <section className="card next"><h2>{x.checks.mini ? 'Konu soruları' : 'Mini kontrol'}</h2>
      {x.checks.mini ? <><button className="btn" onClick={() => go(10)}>10 karışık soru</button><div className="row"><button className="btn ghost" onClick={() => go(8, 'oncul')}>Öncüllü</button><button className="btn ghost" onClick={() => go(6, 'senaryo')}>Senaryolu</button><button className="btn ghost" onClick={() => go(8, 'tanim')}>Tanım</button></div><button className="btn text" onClick={mini}>Mini kontrolü yeniden yap</button></>
        : <><p>3 kısa soruyla konuyu anlayıp anlamadığını gör. En az 2 doğru yeterli.</p><button className="btn" onClick={mini}>Anlatımı okudum, başla</button></>}</section>
    <section className="card"><h2>Tamamlanma koşulları</h2><ul className="checks">{([[x.checks.read, 'Konu anlatımı okundu'], [x.checks.mini, 'Mini kontrol geçildi'], [x.checks.right, `${NEED.right} farklı bilgi doğru yanıtlandı (${Math.min(x.right, NEED.right)}/${NEED.right})`], [x.checks.acc, `Son sorularda en az %75 başarı (${pct(x.acc)})`], [x.checks.fmts, `${NEED.fmts} farklı soru türünde doğru (${Math.min(s.topics[id]?.fmts.length ?? 0, NEED.fmts)}/${NEED.fmts})`], [x.checks.day, 'İki ayrı günde doğru cevap']] as [boolean, string][]).map(([c, l]) => <li key={l} className={c ? 'ok' : ''}>{c ? <Icon n="check" size={18} /> : <i />}{l}</li>)}</ul></section>
    {(() => { const l = topicsOf[t.exam], nx = l[l.indexOf(t) + 1]; return nx ? <button className="card tap hint" onClick={() => openTopic(nx.id)}><span><small>Sonraki konu</small><br />{nx.title}</span><Icon n="next" /></button> : null })()}
  </article>
}

const Practice = ({ e, s, start, resume }: Ctx) => {
  const topics = topicsOf[e], all = topics.map(t => t.id), bank = bankOf, calc = CALC.some(c => topicOf[c.topic].exam === e)
  const [scope, setScope] = useState('0'), [format, setFormat] = useState<Format>('karisik'), [level, setLevel] = useState(0), [n, setN] = useState(10)
  const ids = scope === '0' ? all : scope.length === 1 ? topics.filter(t => t.part === +scope).map(t => t.id) : [scope], due = dueIds(s, e), lv = levelsOf(ids, format)
  return <><Head title="Soru çöz" sub="Zayıf ve görülmemiş bilgilere öncelik verilir." />
    {resume && <button className="card tap hint" onClick={resume.go}><span>Yarım kalan: {resume.title} ({resume.i + 1}/{resume.n})</span><Icon n="next" /></button>}
    <section className="card"><label className="field" htmlFor="kapsam">Kapsam<select id="kapsam" value={scope} onChange={e => setScope(e.target.value)}><option value="0">Tüm konular</option>{partNos(e).map(p => <optgroup key={p} label={examBy[e].parts[p - 1]}><option value={p}>{p}. bölümün tamamı</option>{topics.filter(t => t.part === p).map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</optgroup>)}</select></label>
      <Chips label="Soru türü" value={format} set={setFormat} opts={FORMATS.filter(f => (f[0] !== 'hesap' || calc) && (f[0] !== 'kaynak' || bank.src[e].length > 0))} />
      {format !== 'kaynak' && format !== 'hesap' && format !== 'oncul' && format !== 'tanim' && <Chips label="Zorluk" value={lv.includes(level) ? level : 0} set={setLevel} opts={([[0, 'Hepsi'], [1, 'Kolay'], [2, 'Orta'], [3, 'Zor'], [4, 'Çok zor']] as [number, string][]).filter(x => !x[0] || lv.includes(x[0]))} />}
      <Chips label="Soru sayısı" value={n} set={setN} opts={[[5, '5'], [10, '10'], [20, '20'], [40, '40']]} />
      <button className="btn" onClick={() => start('practice', 'Soru çözme', buildSet(s, { topics: ids, n, format, level: ['karisik', 'senaryo', 'ayirt'].includes(format) && lv.includes(level) ? level : undefined, adaptive: scope.length === 1 }))}>Başla</button></section>
    {due.length > 0 && <section className="card"><h2>Tekrar zamanı</h2><p>{due.length} bilginin tekrar zamanı geldi.</p><button className="btn ghost" onClick={() => start('review', 'Tekrar', buildReview(s, due, 15))}>Tekrar et</button></section>}
    <p className="muted">SPL {e} bankasında {bank.own[e].length} özgün yazılmış soru, {bank.src[e].length ? `${bank.src[e].length} kaynak sorusu, ` : ''}öncüllü sorular için {bank.stmts[e].length} doğru/yanlış ifade ve {bank.terms[e].length} kavram var. Öncüllü sorular her seferinde farklı ifadelerle kurulur.</p>
  </>
}

const describe = (id: string) => {
  const x = lookup(id)
  if (!x) return { topic: '', head: 'Hesaplama sorusu', sub: 'Yeni sayılarla tekrar sorulur.', page: 0 }
  if ('def' in x) return { topic: x.topic, head: x.term, sub: x.def, page: x.page }
  if ('ok' in x) return { topic: x.topic, head: `“${x.t}”`, sub: `${x.ok ? 'Doğru' : 'Yanlış'} ifade. ${x.why}`, page: x.page }
  const o = (x as (typeof items)[number]); return { topic: o.topic, head: o.stem.split('\n')[0], sub: `Cevap: ${o.options.find(a => a.ok)!.t}. ${o.key}`, page: o.page }
}
const Wrong = ({ e, s, start }: Ctx) => {
  const w = wrongIds(s, e), u = unsureIds(s, e), k = savedIds(s, e), [v, setV] = useState<'w' | 'u' | 'k'>('w'), list = v === 'w' ? w : v === 'u' ? u : k, [max, setMax] = useState(30)
  return <><Head title="Yanlış defteri" sub="Bir kayıt, iki ayrı günde doğru cevaplanınca kapanır." />
    <Chips label="Liste" value={v} set={x => { setV(x); setMax(30) }} opts={[['w', `Yanlışlarım (${w.length})`], ['u', `Emin olmadıklarım (${u.length})`], ['k', `Kaydettiklerim (${k.length})`]]} />
    {list.length ? <><button className="btn" onClick={() => start('review', v === 'w' ? 'Yanlışlarım' : v === 'u' ? 'Emin olmadıklarım' : 'Kaydettiklerim', buildReview(s, list, 15))}>Farklı sorularla tekrar et</button>
      <p className="muted">Aynı bilgi, mümkün olduğunda başka bir soru biçimiyle sorulur. Cevabı görmek için karta dokun.</p>
      {list.slice(0, max).map(id => { const d = describe(id); return <details className="card review" key={id}><summary><span>{d.head}</span></summary><p>{d.sub}</p><small className="ref">{d.topic && topicOf[d.topic].title}{d.page ? ` · ${pageRef(d.page, d.topic)}` : ''}{s.items[id] && s.items[id].n > s.items[id].ok ? ` · ${s.items[id].n - s.items[id].ok} yanlış` : ''}</small></details> })}
      {list.length > max && <button className="btn text" onClick={() => setMax(max + 30)}>Daha fazla göster</button>}</>
      : <p className="empty">{v === 'w' ? 'Açık yanlışın yok. Soru çözdükçe hataların burada birikecek.' : v === 'u' ? 'Soru çözerken “Emin değilim” işaretlediklerin burada görünür.' : 'Açıklamanın altındaki “Kaydet” düğmesine bastığın sorular burada görünür.'}</p>}
  </>
}

const Exam = ({ e, s, start, resume }: Ctx) => {
  const src = bankOf.src[e].length, past = s.exams.filter(x => (x.exam ?? '1022') === e)
  const go = (n: number) => start('exam', `${e} · ${n} soruluk deneme`, buildExam(s, n, e), { limit: Date.now() + n / 25 * EXAM_MIN * 6e4 })
  return <><Head title="Deneme sınavı" sub="Cevaplar sınav bitene kadar gösterilmez." />
    {resume && <button className="card tap hint" onClick={resume.go}><span>Devam eden: {resume.title} ({resume.i + 1}/{resume.n}). Yeni sınav başlatırsan silinir.</span><Icon n="next" /></button>}
    <section className="card"><h2>Gerçek sınav düzeni</h2><p>25 soru, 45 dakika, beş seçenek. SPL kılavuzuna göre yanlışlar doğruyu götürmez; konu barajı 50, lisans için ortalama 60 gerekir.</p><button className="btn" onClick={() => go(25)}>25 soruluk denemeyi başlat</button></section>
    <section className="card"><h2>Uzun deneme</h2><p>50 soru, 90 dakika. Daha fazla konuyu tek seferde ölçer.</p><button className="btn ghost" onClick={() => go(50)}>50 soruyu başlat</button></section>
    <section className="card"><h2>Arkadaşınla yarış</h2><p>Sen çöz, linki gönder; arkadaşın aynı soruları çözsün. Sonuçlarınız karşılaştırılır. Üyelik gerekmez.</p><div className="row">{[10, 25].map(n => <button key={n} className="btn ghost" onClick={() => { const [t, q, x] = duelSet(newDuel(e, n)); start('exam', t, q, x) }}>{n} soru</button>)}</div></section>
    {src > 0 && <section className="card"><h2>Kaynak soruları</h2><p>Kitaptaki {src} değerlendirme sorusu. Yeni sorulardan ayrı tutulur.</p><button className="btn ghost" onClick={() => start('exam', 'Kaynak soruları', buildSet(s, { topics: topicsOf[e].map(t => t.id), n: 99, format: 'kaynak' }), { limit: Date.now() + src / 25 * EXAM_MIN * 6e4 })}>Süreli çöz</button></section>}
    <p className="muted">Sorular önce hiç görmediklerinden seçilir (bu sınavda görmediğin {unseen(s, e)} yazılı soru kaldı{unseen(s, e) < 12 ? '; sonraki denemelerde sorular tekrar edebilir, puanın olduğundan yüksek çıkabilir' : ''}); 25 soru bölümlere {shares(e, 25).join(', ')} olarak dağılır. Bu dağılım uygulamanın tercihidir, SPL konu başına soru sayısı açıklamamıştır.</p>
    {past.length > 0 && <section className="card"><h2>Geçmiş denemeler</h2>{[...past].reverse().slice(0, 10).map(e => <div className="line" key={e.id}><span>{new Date(e.id).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} · {e.title} · {Math.round(e.secs / 60)} dk</span><b>{e.score}</b><Bar v={e.score / 100} tone={tone(e.score / 100)} label="Puan" /></div>)}</section>}
  </>
}

const Stats = ({ e, s, openTopic, start, setExam }: Ctx & { setExam(c: string): void }) => {
  const weak = weakTopics(s, e), best = [...weak].reverse().filter(t => accuracy(s.topics[t.id])! >= 0.75).slice(0, 5), low = weak.filter(t => accuracy(s.topics[t.id])! < 0.75).slice(0, 6)
  const con = Object.entries(s.concepts).filter(([k, v]) => v[0] > 0 && topicOf[k.split('|')[0]]?.exam === e).sort((a, b) => b[1][0] - a[1][0] || a[1][1] - b[1][1]).slice(0, 8), mix = Object.entries(s.mix).filter(([k]) => k.split('|').every(i => { const t = lookup(i)?.topic; return t && topicOf[t].exam === e })).sort((a, b) => b[1] - a[1]).slice(0, 6)
  const days = Array.from({ length: 7 }, (_, i) => { const d = Date.now() - (6 - i) * 864e5; return { d: new Date(d), v: s.days[dayKey(d)] ?? [0, 0] } }), top = Math.max(10, ...days.map(d => d.v[0])), tot = Object.values(s.days).reduce((a, b) => a + b[0], 0)
  const parts = partNos(e).map(p => ({ p, a: partAccuracy(s, e, p) })), name = (p: number) => examBy[e].parts[p - 1], known = parts.filter(x => x.a), worst = known.length > 1 ? known.reduce((a, b) => a.a!.v < b.a!.v ? a : b) : null, ex = s.exams.filter(x => (x.exam ?? '1022') === e).slice(-8)
  const lastOf = (c: string) => s.exams.filter(x => (x.exam ?? '1022') === c && x.total >= 20).at(-1)?.score, scores = exams.map(x => lastOf(x.code)).filter(x => x !== undefined), avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null
  const every = <section className="card"><h2>Tüm sınavların</h2>{exams.map(x => { const p = examProgress(s, x.code), d = daysLeft(s, x.code), l = lastOf(x.code); return <button className="line tap" key={x.code} onClick={() => setExam(x.code)}><span>{x.code} · {x.short}<small>{[d !== null && d >= 0 ? `${d} gün kaldı` : '', l !== undefined ? `son deneme ${l}` : 'deneme yok'].filter(Boolean).join(' · ')}</small></span><b>{pct(p)}</b><Bar v={p} label={x.short} /></button> })}{avg !== null && <small>Son denemelerinin ortalaması {avg}{scores.length < exams.length ? ` (${scores.length}/${exams.length} sınav)` : ''}. Lisans için her konudan en az 50, ortalama en az 60 gerekir.</small>}</section>
  if (!tot) return <><Head title="İstatistik" /><p className="empty">Birkaç soru çözünce başarı oranların, karıştırdığın kavramlar ve gelişimin burada görünecek.</p>{every}</>
  return <><Head title="İstatistik" sub={`Toplam ${tot} soru çözdün. Aşağıda ${e} sonuçların var.`} />
    {every}
    <section className="card"><h2>{worst ? `En çok zaman ayırman gereken: ${name(worst.p)}` : 'Bölüm başarısı'}</h2>{parts.map(({ p, a }) => <div className="line" key={p}><span>{name(p)}</span><b>{pct(a?.v)}</b><Bar v={a?.v ?? 0} tone={tone(a?.v ?? null)} label={name(p)} /></div>)}</section>
    <Heat s={s} />
    <section className="card"><h2>Son 7 gün</h2><div className="week">{days.map(({ d, v }) => <div key={+d}><b>{v[0] || ''}</b><i style={{ height: Math.max(2, v[0] / top * 90) }} className={v[0] >= s.settings.goal ? 'hit' : ''} /><span>{d.toLocaleDateString('tr-TR', { weekday: 'short' })}</span></div>)}</div><small>Koyu sütunlar günlük hedefin tutulduğu günlerdir.</small></section>
    {low.length > 0 && <section className="card"><h2>Zayıf konular</h2>{low.map(t => { const a = accuracy(s.topics[t.id])!; return <button className="line tap" key={t.id} onClick={() => openTopic(t.id)}><span>{t.title}</span><b>{pct(a)}</b><Bar v={a} tone={tone(a)} label={t.title} /></button> })}<button className="btn" onClick={() => start('practice', 'Zayıf konular', buildSet(s, { topics: low.map(t => t.id), n: 15, adaptive: true }))}>Bu konulardan 15 soru</button></section>}
    {mix.length > 0 && <section className="card"><h2>Karıştırdığın tanımlar</h2>{mix.map(([k, n]) => { const [a, b] = k.split('|').map(i => terms.find(t => t.id === i)); return a && b ? <div className="versus" key={k}><p><b>{a.term}</b><span>{a.def}</span></p><p><b>{b.term}</b><span>{b.def}</span></p><small>{n} kez karıştırıldı</small></div> : null })}</section>}
    {con.length > 0 && <section className="card"><h2>En çok yanlış yaptığın kavramlar</h2>{con.map(([k, [w, n]]) => { const [t, c] = k.split('|'); return <button className="line tap" key={k} onClick={() => openTopic(t)}><span>{c}<small>{topicOf[t]?.title}</small></span><b>{w} / {n} yanlış</b></button> })}</section>}
    {best.length > 0 && <section className="card"><h2>En başarılı konular</h2>{best.map(t => { const a = accuracy(s.topics[t.id])!; return <div className="line" key={t.id}><span>{t.title}</span><b>{pct(a)}</b><Bar v={a} tone="good" label={t.title} /></div> })}</section>}
    {ex.length > 0 && <section className="card"><h2>Deneme gelişimi</h2><div className="week exams">{ex.map(e => <div key={e.id}><b>{e.score}</b><i style={{ height: Math.max(2, e.score * 0.9) }} className={e.score >= 60 ? 'hit' : ''} /><span>{new Date(e.id).toLocaleDateString('tr-TR', { day: 'numeric', month: 'numeric' })}</span></div>)}</div><small>Koyu sütunlar 60 ve üzeri puanlardır.</small></section>}
  </>
}

const Settings = ({ e, s, update, close, cloud, say }: { e: string; s: State; update(f: (s: State) => State): void; close(): void; cloud: string; say(m: string): void }) => {
  const set = (x: Partial<State['settings']>) => update(st => ({ ...st, settings: { ...st.settings, ...x } })), [code, setCode] = useState(''), [sure, setSure] = useState(false)
  const copy = async () => { const j = JSON.stringify(s); try { await navigator.clipboard.writeText(j); say('İlerleme kodu kopyalandı.') } catch { setCode(j); say('Kod aşağıdaki kutuya yazıldı. Seçip kopyala.') } }
  const load = () => { try { const j = JSON.parse(code); if (!valid(j)) throw 0; update(st => merge(st, j)); setCode(''); say('İlerleme birleştirildi.') } catch { say('Kod okunamadı. Tamamını yapıştırdığından emin ol.') } }
  return <><Head title="Ayarlar" onBack={close} />
    <section className="card"><h2>Sınav tarihleri</h2>{exams.map(x => <label className="datefield" htmlFor={`tarih-${x.code}`} key={x.code}><span><b>{x.code}</b><small>{x.short}</small></span><input id={`tarih-${x.code}`} type="date" value={examDate(s, x.code)} onChange={ev => set({ dates: { ...s.settings.dates, [x.code]: ev.target.value } })} /></label>)}<p className="muted">Tarih yaklaştıkça tekrar aralıkları kısalır.</p>
      <fieldset className="chips"><legend>Üstteki çubukta görünen sınavlar</legend>{exams.map(x => { const m = s.settings.mine?.length ? s.settings.mine : exams.map(y => y.code), on = m.includes(x.code); return <button type="button" key={x.code} aria-pressed={on} onClick={() => { const n = on ? m.filter(c => c !== x.code) : exams.map(y => y.code).filter(c => c === x.code || m.includes(c)); if (!n.length) return say('En az bir sınav kalmalı.'); set({ mine: n, exam: n.includes(e) ? e : n[0] }) }}>{x.code}</button> })}</fieldset>
      <Chips label="Günlük soru hedefi" value={s.settings.goal} set={goal => set({ goal })} opts={[[20, '20'], [30, '30'], [50, '50'], [75, '75'], [100, '100']]} />
      <Chips label="Tema" value={s.settings.theme} set={theme => set({ theme })} opts={[['auto', 'Otomatik'], ['light', 'Açık'], ['dark', 'Koyu']]} /></section>
    <section className="card"><h2>İlerlemen</h2><p>{cloud === 'on' ? 'Bu cihazda ve Claude hesabına özel alanda saklanıyor.' : cloud === 'error' ? 'Bu cihazda saklanıyor. Hesaba yedekleme şu anda çalışmıyor.' : 'Bu tarayıcıda saklanıyor. Safari verilerini silersen kaybolur; ara sıra kodu kopyalayıp sakla.'}</p>
      <button className="btn ghost" onClick={copy}>İlerleme kodunu kopyala</button>
      <label className="field" htmlFor="kod">Başka cihazdan gelen kod<textarea id="kod" rows={3} value={code} onChange={e => setCode(e.target.value)} placeholder="Kodu buraya yapıştır" /></label><button className="btn ghost" disabled={!code.trim()} onClick={load}>Kodu yükle</button></section>
    <section className="card"><h2>Sıfırla</h2>{sure ? <><p>Beş sınavdaki tüm cevaplar, yanlış defteri ve denemeler silinecek.</p><button className="btn danger" onClick={() => { update(() => ({ ...empty(), settings: s.settings })); setSure(false); say('İlerleme sıfırlandı.') }}>Evet, sil</button><button className="btn text" onClick={() => setSure(false)}>Vazgeç</button></> : <button className="btn text" onClick={() => setSure(true)}>Tüm ilerlemeyi sil</button>}</section>
    <p className="muted">SPL {e} içeriği, {examBy[e].source} tarihli SPL çalışma notuna dayanır. Örnekler ve özgün sorular bu uygulama için yazılmıştır; resmî SPL sorusu değildir. Uygulamanın SPL ile bağlantısı yoktur; bağlayıcı kaynak SPL’nin kendi yayınlarıdır.</p>
  </>
}
