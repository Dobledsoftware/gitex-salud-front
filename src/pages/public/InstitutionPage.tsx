import { useCallback } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { institucionService } from '@/services/institucion.service'
import { PWAHead } from '@/components/public/PWAHead'
import { PullToRefresh } from '@/components/ui/PullToRefresh'
import { LangToggle } from '@/components/ui/LangToggle'
import { useT } from '@/i18n/LangContext'
import { useAuthStore } from '@/store/authStore'

export default function InstitutionPage() {
  const { dns } = useParams<{ dns: string }>()
  const { rol } = useAuthStore()
  const qc = useQueryClient()
  const t = useT()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['institucion-dns', dns],
    queryFn: () => institucionService.getByDns(dns!),
    enabled: !!dns,
    retry: false,
  })

  const handleRefresh = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['institucion-dns', dns] })
  }, [qc, dns])
  const institucion = data?.data?.data

  if (rol === 'OWNER_INSTITUCION' || rol === 'SUPER_ADMIN') {
    return <Navigate to="/dashboard" replace />
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-transparent" />
      </div>
    )
  }

  if (isError || !institucion) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-3 px-6">
        <p className="text-gray-500 text-base text-center">{t('publico.instNotFound')}</p>
        <a href="/" className="text-sm font-semibold" style={{ color: '#2563eb' }}>{t('publico.backToHome')}</a>
      </div>
    )
  }

  const accentColor = institucion.color_tema ?? '#2563eb'

  return (
    <PullToRefresh onRefresh={handleRefresh} color={accentColor}>
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <PWAHead dns={dns!} name={institucion.nombre} color={accentColor} iconUrl={institucion.logo_url} />

      <header
        className="relative px-6 pt-16 pb-12 text-white text-center overflow-hidden"
        style={{ backgroundColor: accentColor }}
      >
        <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full opacity-10" style={{ backgroundColor: 'white' }} />
        <div className="absolute -bottom-8 -left-8 w-36 h-36 rounded-full opacity-10" style={{ backgroundColor: 'white' }} />
        <div className="relative z-10">
          {institucion.logo_url ? (
            <img src={institucion.logo_url} alt={institucion.nombre} className="h-20 w-20 mx-auto mb-4 object-contain rounded-2xl bg-white/10 p-2" />
          ) : (
            <div className="w-20 h-20 mx-auto mb-4 rounded-2xl flex items-center justify-center text-3xl font-bold" style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}>
              {institucion.nombre[0].toUpperCase()}
            </div>
          )}
          <h1 className="text-2xl font-bold">{institucion.nombre}</h1>
          {institucion.rubro && (
            <p className="text-sm text-white/70 mt-1 uppercase tracking-widest">{institucion.rubro}</p>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 py-6 max-w-lg mx-auto w-full space-y-5 pb-8">
        {(institucion.direccion || institucion.telefono || institucion.email_contacto) && (
          <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
            {institucion.direccion && (
              <InfoRow icon={<svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" /></svg>} value={institucion.direccion} accentColor={accentColor} />
            )}
            {institucion.telefono && (
              <InfoRow icon={<svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor"><path d="M2 3a1 1 0 011-1h2.153a1 1 0 01.986.836l.74 4.435a1 1 0 01-.54 1.06l-1.548.773a11.037 11.037 0 006.105 6.105l.774-1.548a1 1 0 011.059-.54l4.435.74a1 1 0 01.836.986V17a1 1 0 01-1 1h-2C7.82 18 2 12.18 2 5V3z" /></svg>} value={institucion.telefono} href={`tel:${institucion.telefono}`} accentColor={accentColor} />
            )}
            {institucion.email_contacto && (
              <InfoRow icon={<svg className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor"><path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" /><path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" /></svg>} value={institucion.email_contacto} href={`mailto:${institucion.email_contacto}`} accentColor={accentColor} />
            )}
          </div>
        )}

        <div className="space-y-3">
          {institucion.modulo_agendas && (
            <Link to={`/i/${dns}/reservar`} className="flex items-center justify-center gap-2 w-full py-4 rounded-2xl text-white font-bold text-base shadow-lg active:opacity-80 transition-opacity" style={{ backgroundColor: accentColor }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M8 7V3M16 7V3M7 11H17M5 21H19C20.1046 21 21 20.1046 21 19V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V19C3 20.1046 3.89543 21 5 21Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {t('publico.reservarTurno')}
            </Link>
          )}
          <Link to={`/i/${dns}/login`} className="flex items-center justify-center w-full py-4 rounded-2xl font-bold text-base border-2 bg-white active:bg-gray-50 transition-colors" style={{ borderColor: accentColor, color: accentColor }}>
            {t('publico.ingresarCuenta')}
          </Link>
          <p className="text-center text-sm text-gray-400 pt-1">
            {t('publico.noAccount')}{' '}
            <Link to={`/i/${dns}/registro`} className="font-bold" style={{ color: accentColor }}>
              {t('publico.registrateGratis')}
            </Link>
          </p>
        </div>
      </main>

      <footer className="py-4 flex items-center justify-center gap-4">
        <a href="https://dobledsoftware.com.ar" target="_blank" rel="noreferrer" className="text-xs text-gray-400 hover:text-gray-200 transition-colors">🇦🇷 Industria Argentina · Doble D Software</a>
        <LangToggle />
      </footer>
    </div>
    </PullToRefresh>
  )
}

function InfoRow({ icon, value, href, accentColor }: { icon: React.ReactNode; value: string; href?: string; accentColor: string }) {
  const content = (
    <div className="flex items-center gap-3.5 px-5 py-4 border-b border-gray-50 last:border-0">
      <span style={{ color: accentColor }}>{icon}</span>
      <span className="text-sm text-gray-700">{value}</span>
    </div>
  )
  if (href) return <a href={href}>{content}</a>
  return <div>{content}</div>
}
