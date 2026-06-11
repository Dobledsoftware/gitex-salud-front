import { useEffect, useState } from 'react'

interface Props {
  dns: string
  name: string
  color: string
  iconUrl?: string | null
}

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function PWAHead({ dns, name, color, iconUrl }: Props) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showIosHint, setShowIosHint] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const manifestUrl = `/api/instituciones/dns/${dns}/manifest.json`

    let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (!link) {
      link = document.createElement('link')
      link.rel = 'manifest'
      document.head.appendChild(link)
    }
    link.href = manifestUrl

    const setMeta = (metaName: string, content: string) => {
      let meta = document.querySelector<HTMLMetaElement>(`meta[name="${metaName}"]`)
      if (!meta) {
        meta = document.createElement('meta')
        meta.name = metaName
        document.head.appendChild(meta)
      }
      meta.content = content
    }

    setMeta('apple-mobile-web-app-capable', 'yes')
    setMeta('mobile-web-app-capable', 'yes')
    setMeta('apple-mobile-web-app-status-bar-style', 'default')
    setMeta('apple-mobile-web-app-title', name)
    setMeta('theme-color', color)

    const touchIconHref = iconUrl ?? '/icons/icon-192.svg'
    let appleTouchLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')
    if (!appleTouchLink) {
      appleTouchLink = document.createElement('link')
      appleTouchLink.rel = 'apple-touch-icon'
      document.head.appendChild(appleTouchLink)
    }
    appleTouchLink.href = touchIconHref
  }, [dns, name, color, iconUrl])

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as BeforeInstallPromptEvent)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  useEffect(() => {
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)
    const isStandalone =
      ('standalone' in window.navigator) &&
      (window.navigator as { standalone?: boolean }).standalone === true
    if (isIos && !isStandalone && !localStorage.getItem(`pwa-ios-${dns}`)) {
      setShowIosHint(true)
    }
  }, [dns])

  const handleInstall = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    const { outcome } = await installPrompt.userChoice
    if (outcome === 'accepted') setInstallPrompt(null)
  }

  const dismissIos = () => {
    localStorage.setItem(`pwa-ios-${dns}`, '1')
    setShowIosHint(false)
  }

  if (dismissed) return null

  if (installPrompt) {
    return (
      <div className="fixed bottom-20 left-4 right-4 z-50 bg-white rounded-2xl shadow-xl border border-gray-100 p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl flex-shrink-0 overflow-hidden">
          {iconUrl ? (
            <img src={iconUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <div
              className="w-full h-full rounded-xl flex items-center justify-center text-white font-bold text-lg"
              style={{ backgroundColor: color }}
            >
              {name[0]}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-gray-900 truncate">{name}</p>
          <p className="text-xs text-gray-500">Instalá esta app en tu dispositivo</p>
        </div>
        <button
          onClick={() => { setDismissed(true); setInstallPrompt(null) }}
          className="text-gray-400 text-xl leading-none px-1 flex-shrink-0"
        >
          ×
        </button>
        <button
          onClick={handleInstall}
          className="px-3 py-1.5 rounded-xl text-white text-xs font-bold flex-shrink-0"
          style={{ backgroundColor: color }}
        >
          Instalar
        </button>
      </div>
    )
  }

  if (showIosHint) {
    return (
      <div className="fixed bottom-20 left-4 right-4 z-50 bg-white rounded-2xl shadow-xl border border-gray-100 p-4">
        <button
          onClick={dismissIos}
          className="absolute top-3 right-4 text-gray-400 text-xl leading-none"
        >
          ×
        </button>
        <p className="text-sm font-bold text-gray-900 mb-1">Instalá esta app</p>
        <p className="text-xs text-gray-500 leading-relaxed pr-6">
          Tocá <span className="font-semibold text-gray-700">Compartir</span>{' '}
          <svg className="inline w-3.5 h-3.5 text-blue-500" viewBox="0 0 20 20" fill="currentColor">
            <path d="M15 8a.5.5 0 01-.5.5H8.707l2.147 2.146a.5.5 0 01-.708.708l-3-3a.5.5 0 010-.708l3-3a.5.5 0 01.708.708L8.707 7.5H14.5A.5.5 0 0115 8zM4 4.5A.5.5 0 014.5 4h3a.5.5 0 010 1H5v10h9V5h-2.5a.5.5 0 010-1H14.5a.5.5 0 01.5.5v11a.5.5 0 01-.5.5h-10a.5.5 0 01-.5-.5v-11z" />
          </svg>{' '}
          y luego <span className="font-semibold text-gray-700">"Agregar a inicio"</span> para usar{' '}
          <span className="font-semibold" style={{ color }}>{name}</span> como app.
        </p>
      </div>
    )
  }

  return null
}
