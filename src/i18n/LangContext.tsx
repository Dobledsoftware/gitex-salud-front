import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { es } from './locales/es'
import { en } from './locales/en'

export type Lang = 'es' | 'en'

type LeafPath<T, Prefix extends string = ''> = T extends string
  ? Prefix
  : {
      [K in keyof T]: LeafPath<T[K], Prefix extends '' ? `${string & K}` : `${Prefix}.${string & K}`>
    }[keyof T]

type TranslationKey = LeafPath<typeof es>

const dicts = { es, en }

function resolve(obj: Record<string, unknown>, path: string): string {
  const parts = path.split('.')
  let cur: unknown = obj
  for (const p of parts) {
    if (cur == null || typeof cur !== 'object') return path
    cur = (cur as Record<string, unknown>)[p]
  }
  return typeof cur === 'string' ? cur : path
}

interface LangCtx {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: TranslationKey) => string
}

const LangContext = createContext<LangCtx>({
  lang: 'es',
  setLang: () => {},
  t: (k) => k as string,
})

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const stored = localStorage.getItem('agenda_lang')
    return stored === 'en' ? 'en' : 'es'
  })

  const setLang = (l: Lang) => {
    setLangState(l)
    localStorage.setItem('agenda_lang', l)
  }

  const t = (key: TranslationKey) =>
    resolve(dicts[lang] as unknown as Record<string, unknown>, key as string)

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  )
}

export const useT = () => useContext(LangContext).t
export const useLang = () => {
  const { lang, setLang } = useContext(LangContext)
  return { lang, setLang }
}
