import { useSyncExternalStore } from 'react'
let lang = localStorage.getItem('ph_lang') || 'zh'
const subs = new Set()
export const setLang = (l) => { lang = l; localStorage.setItem('ph_lang', l); subs.forEach((f) => f()) }
export function useT() {
  const l = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => lang)
  return { lang: l, t: (zh, en) => (l === 'zh' ? zh : en) }
}
