import type { ReactNode } from 'react'
import { examOf } from './engine'
import type { Block, Section } from './types'

const P: Record<string, string> = {
  home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7M8 11h5',
  quiz: 'M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .8-1 1.7M12 17h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  wrong: 'M5 3h11l3 3v15H5zM9 10l6 6M15 10l-6 6',
  exam: 'M12 7v5l3 2M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 1h6',
  stats: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z', flag: 'M5 21V4M5 4h13l-3 4.5 3 4.5H5', play: 'M7 4.5v15l12-7.5z', stop: 'M6 6h12v12H6z', card: 'M4 7h13v13H4zM8 7V3h13v13h-4', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', duel: 'M7 21v-8M17 21V8M12 21V3M3 21h18', share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
  check: 'M5 12l5 5 9-10', x: 'M6 6l12 12M18 6L6 18',
}
export const Icon = ({ n, size = 22 }: { n: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
)
/** Paylaş menüsünü açar, yoksa panoya kopyalar. */
export const share = async (text: string): Promise<'shared' | 'copied' | 'no'> => {
  try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { await navigator.share({ text }); return 'shared' } } catch (e) { if ((e as Error).name === 'AbortError') return 'shared' }
  try { await navigator.clipboard.writeText(text); return 'copied' } catch { return 'no' }
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
export const Bar = ({ v, tone, label }: { v: number; tone?: string; label: string }) => (
  <div className={'bar ' + (tone ?? '')} role="progressbar" aria-label={label} aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: Math.max(0, Math.min(1, v)) * 100 + '%' }} /></div>
)
export const pct = (v: number | null | undefined) => v === null || v === undefined ? '–' : '%' + Math.round(v * 100)
export const tone = (v: number | null) => v === null ? '' : v >= 0.75 ? 'good' : v >= 0.5 ? 'mid' : 'bad'
export const pageRef = (p: number, topic: string) => `Kitap s. ${p} · PDF s. ${p + examOf(topic).offset}`

/** **kalın** biçimini işler */
export const Rich = ({ t }: { t: string }) => <>{t.split(/\*\*(.+?)\*\*/g).map((x, i) => i % 2 ? <b key={i}>{x}</b> : x)}</>
const BlockView = ({ b }: { b: Block }): ReactNode => {
  switch (b.k) {
    case 'p': return <p><Rich t={b.t} /></p>
    case 'ul': return <ul>{b.rows.map((r, i) => <li key={i}><Rich t={r} /></li>)}</ul>
    case 'ol': return <ol>{b.rows.map((r, i) => <li key={i}><Rich t={r} /></li>)}</ol>
    case 'table': return <div className="scroll"><table><thead><tr>{b.rows[0].map((c, i) => <th key={i}><Rich t={c} /></th>)}</tr></thead><tbody>{b.rows.slice(1).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Rich t={c} /></td>)}</tr>)}</tbody></table></div>
    case 'ex': return <div className="call ex"><span>Örnek (kaynak dışı)</span><p><Rich t={b.t} /></p></div>
    case 'tip': return <div className="call tip"><span>Sınavda dikkat</span><p><Rich t={b.t} /></p></div>
    case 'note': return <div className="call note"><span>Kaynak notu</span><p><Rich t={b.t} /></p></div>
  }
}
export const SectionView = ({ s, topic }: { s: Section; topic: string }) => (
  <section className="lesson"><h2>{s.h}</h2><small className="ref">{pageRef(s.page, topic)}</small>{s.b.map((b, i) => <BlockView key={i} b={b} />)}</section>
)
export const Head = ({ title, sub, onBack, right }: { title: string; sub?: ReactNode; onBack?: () => void; right?: ReactNode }) => (
  <header className="head">{onBack && <button className="icon" onClick={onBack} aria-label="Geri"><Icon n="back" /></button>}<div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{right}</header>
)
export const Chips = <T extends string | number>({ label, value, set, opts }: { label: string; value: T; set(v: NoInfer<T>): void; opts: (readonly [NoInfer<T>, string])[] }) => (
  <fieldset className="chips"><legend>{label}</legend>{opts.map(([v, t]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => set(v)}>{t}</button>)}</fieldset>
)
