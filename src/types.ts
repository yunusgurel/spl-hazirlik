export type Block =
  | { k: 'p' | 'ex' | 'tip' | 'note'; t: string }
  | { k: 'ul' | 'ol'; rows: string[] }
  | { k: 'table'; rows: string[][] }
export interface Section { h: string; page: number; b: Block[] }
export interface ExamInfo { code: string; name: string; short: string; source: string; offset: number; pages: number; parts: string[]; weights?: number[] }
export interface Topic { id: string; exam: string; part: number; title: string; pages: string; lesson: Section[] }
export interface Term { id: string; topic: string; fam: string; term: string; def: string; page: number }
export interface Stmt { id: string; topic: string; concept: string; ok: boolean; t: string; why: string; page: number }
export interface Item {
  id: string; topic: string; type: string; level: number; concept: string; page: number
  stem: string; options: Option[]; key: string; src?: boolean
}
export interface Option { t: string; ok: boolean; why: string; id?: string }
export type Kind = 'static' | 'premise' | 'pick' | 'term' | 'match' | 'calc'

/** Ekrana gelen soru. Hem elle yazılan hem üretilen sorular bu biçime dönüşür. */
export interface Question {
  uid: string; kind: Kind; topic: string; level: number; type: string; concept: string; page: number
  stem: string; ask?: string; premises?: { id: string; t: string; ok: boolean; why: string; page: number }[]
  /** Öncüllü soruda her seçeneğin işaret ettiği öncül numaraları */
  sets?: number[][]; askFalse?: boolean
  options: Option[]; key: string; ids: string[]; src?: boolean
  /** Bu soru doğru yapılırsa yanlış defterindeki bu kayda da puan yazılır */
  credit?: string
}
/** Bir bilgi parçasının tekrar durumu */
export interface Mem { n: number; ok: number; box: number; due: number; last: number; streak: number; unsure?: 1; open?: 1; /** açık yanlışın ilk doğru cevaplandığı gün */ okDay?: string }
export interface TopicState { read?: 1; mini?: 1; hist: string; fmts: string[]; /** yalnız sınav tipi sorular (tanım ve tek ifade hariç) */ hard?: string; /** doğru cevap verilen ilk iki farklı gün */ okDays?: string[] }
export interface ExamResult { id: number; /** yoksa 1022 (ilk sürüm kaydı) */ exam?: string; title: string; score: number; ok: number; total: number; secs: number; parts: Record<string, [number, number]> }
export interface Settings { goal: number; /** ilk sürümün tek sınav tarihi (1022) */ examDate: string; exam?: string; dates?: Record<string, string>; /** girilecek sınavlar; boşsa hepsi */ mine?: string[]; welcomed?: 1; theme: 'auto' | 'light' | 'dark' }
export interface State {
  v: 1; updated: number
  items: Record<string, Mem>
  topics: Record<string, TopicState>
  days: Record<string, [number, number]>
  concepts: Record<string, [number, number]>
  mix: Record<string, number>
  exams: ExamResult[]
  /** kaydedilen sorular: artı zaman = kayıtlı, eksi zaman = kaldırıldı */
  saved?: Record<string, number>
  lastTopic?: string
  settings: Settings
}
/** Devam eden çalışma veya sınav */
export interface Live {
  mode: 'practice' | 'mini' | 'exam' | 'review'; title: string; topic?: string; exam?: string
  /** arkadaşla yarış: tohum ve varsa rakibin sonucu */ duel?: { seed: string; ok?: number; secs?: number; stale?: boolean }
  qs: Question[]; i: number; picks: (number | null)[]; done: boolean[]; unsure: boolean[]
  start: number; limit?: number; end?: number
}
