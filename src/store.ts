import { useCallback, useEffect, useRef, useState } from 'react'
import type { Live, State } from './types'

const KEY = 'spl1022', LIVE = 'spl1022-live'
export const empty = (): State => ({ v: 1, updated: 0, items: {}, topics: {}, days: {}, concepts: {}, mix: {}, exams: [], settings: { goal: 30, examDate: '', theme: 'auto' } })
const read = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
const write = (k: string, v: unknown) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { /* depolama kapalı olabilir */ } }

export const valid = (x: unknown): x is State => !!x && typeof x === 'object' && (x as State).v === 1 && typeof (x as State).items === 'object' && typeof (x as State).topics === 'object'
/** İki cihazdaki ilerlemeyi kayıpsız birleştirir. */
export const merge = (a: State, b: State): State => {
  const [old, cur] = a.updated >= b.updated ? [b, a] : [a, b], r: State = { ...empty(), ...old, ...cur, items: { ...old.items }, topics: { ...old.topics }, days: { ...old.days }, concepts: { ...old.concepts }, mix: { ...old.mix },
    settings: { ...empty().settings, ...old.settings, ...cur.settings, examDate: cur.settings.examDate || old.settings.examDate, dates: { ...old.settings.dates, ...cur.settings.dates } } }
  for (const [k, m] of Object.entries(cur.items)) if (!r.items[k] || r.items[k].last <= m.last) r.items[k] = m
  for (const [k, t] of Object.entries(cur.topics)) { const o = r.topics[k]; r.topics[k] = o ? { read: t.read ?? o.read, mini: t.mini ?? o.mini, hist: t.hist.length >= o.hist.length ? t.hist : o.hist, fmts: [...new Set([...o.fmts, ...t.fmts])], hard: (t.hard?.length ?? 0) >= (o.hard?.length ?? 0) ? t.hard : o.hard, okDays: [...new Set([...(o.okDays ?? []), ...(t.okDays ?? [])])].sort().slice(0, 2) } : t }
  for (const f of ['days', 'concepts'] as const) for (const [k, v] of Object.entries(cur[f])) { const o = r[f][k]; r[f][k] = o ? [Math.max(o[0], v[0]), Math.max(o[1], v[1])] : v }
  for (const [k, v] of Object.entries(cur.mix)) r.mix[k] = Math.max(r.mix[k] ?? 0, v)
  r.saved = { ...old.saved }; for (const [k, v] of Object.entries(cur.saved ?? {})) if (Math.abs(v) >= Math.abs(r.saved[k] ?? 0)) r.saved[k] = v
  r.exams = [...new Map([...old.exams, ...cur.exams].map(e => [e.id, e])).values()].sort((x, y) => x.id - y.id)
  return r
}

type Doc = { get(): Promise<{ exists: boolean; data(): { json?: string } }>; set(v: object): Promise<unknown> }
/** claude.ai üzerinde açıldığında ilerlemeyi kişiye özel alanda da saklar; başka yerde sessizce devre dışıdır. */
const cloudDoc = async (): Promise<Doc | null> => {
  const c = (window as unknown as { claude?: { use?(n: string): Promise<any> } }).claude
  if (!c?.use) return null
  const [db, user] = await Promise.all([c.use('db'), c.use('user')])
  const id = db && user && await user.id()
  return id ? db.doc(`data/users/${id}/progress`) : null
}

export const useStore = () => {
  const [s, set] = useState<State>(() => { const x = read<State>(KEY); return valid(x) ? { ...empty(), ...x } : empty() })
  const [live, setLiveRaw] = useState<Live | null>(() => read<Live>(LIVE))
  const [cloud, setCloud] = useState<'off' | 'on' | 'error'>('off')
  const doc = useRef<Doc | null>(null), cur = useRef(s), saving = useRef(false), again = useRef(false)
  cur.current = s
  const push = useCallback(async () => {
    if (!doc.current) return
    if (saving.current) { again.current = true; return }
    saving.current = true
    try { await doc.current.set({ json: JSON.stringify(cur.current), updated: cur.current.updated }); setCloud('on') } catch { setCloud('error') }
    saving.current = false
    if (again.current) { again.current = false; void push() }
  }, [])
  useEffect(() => { write(KEY, s); if (!s.updated) return; const t = setTimeout(() => void push(), 2500); return () => clearTimeout(t) }, [s, push])
  useEffect(() => {
    let dead = false
    cloudDoc().then(async d => {
      if (!d || dead) return
      const snap = await d.get(), j = snap.exists ? JSON.parse(snap.data().json ?? 'null') : null
      doc.current = d; setCloud('on')
      if (valid(j)) set(x => merge(x, j)); else if (cur.current.updated) void push()
    }).catch(() => setCloud('error'))
    const flush = () => { if (document.visibilityState === 'hidden' && cur.current.updated) void push() }
    document.addEventListener('visibilitychange', flush)
    return () => { dead = true; document.removeEventListener('visibilitychange', flush) }
  }, [push])
  const setLive = useCallback((l: Live | null) => { write(LIVE, l); setLiveRaw(l) }, [])
  const update = useCallback((f: (s: State) => State) => set(x => ({ ...f(x), updated: Date.now() })), [])
  return { s, update, live, setLive, cloud }
}
