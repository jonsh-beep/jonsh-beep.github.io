import { useSyncExternalStore } from 'react'
const LS = typeof localStorage !== 'undefined' ? localStorage : null
let lang = LS?.getItem('ph_lang') || 'zh'
const subs = new Set()
export const setLang = (l) => { lang = l; LS?.setItem('ph_lang', l); subs.forEach((f) => f()) }
export function useT() {
  const l = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => lang, () => lang)
  return { lang: l, t: (zh, en) => (l === 'zh' ? zh : en) }
}
