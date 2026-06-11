import { useLang } from '@/i18n/LangContext'

export function LangToggle() {
  const { lang, setLang } = useLang()

  return (
    <div className="flex items-center rounded-full border border-gray-200 overflow-hidden text-xs font-medium">
      <button
        onClick={() => setLang('es')}
        className={`px-3 py-1.5 transition-colors ${
          lang === 'es'
            ? 'bg-gray-800 text-white'
            : 'text-gray-400 hover:text-gray-600'
        }`}
      >
        ES
      </button>
      <button
        onClick={() => setLang('en')}
        className={`px-3 py-1.5 transition-colors ${
          lang === 'en'
            ? 'bg-gray-800 text-white'
            : 'text-gray-400 hover:text-gray-600'
        }`}
      >
        EN
      </button>
    </div>
  )
}
