import { useState } from 'react'
import { format } from 'date-fns'
import { es as esLocale } from 'date-fns/locale'
import { useAuth } from '@/hooks/useAuth'
import { useT, useLang } from '@/i18n/LangContext'
import OwnerAnalyticsDashboard from './OwnerAnalyticsDashboard'
import SuperAdminAnalyticsDashboard from './SuperAdminAnalyticsDashboard'

type Tab = 'institucion' | 'plataforma'

export default function DashboardPage() {
  const { username, isSuperAdmin } = useAuth()
  const t = useT()
  const { lang } = useLang()
  const [tab, setTab] = useState<Tab>('institucion')

  const today = format(new Date(), "EEEE d 'de' MMMM", { locale: lang === 'es' ? esLocale : undefined })

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t('dashboard.title')}</h1>
          <p className="text-sm text-gray-500 capitalize mt-0.5">{today}</p>
        </div>
        <p className="text-sm text-gray-400 hidden sm:block">
          {t('dashboard.welcome')}, <span className="font-medium text-gray-600">{username}</span>
        </p>
      </div>

      {/* Tabs — solo SUPER_ADMIN */}
      {isSuperAdmin && (
        <div className="flex gap-1 border-b border-gray-200">
          <TabBtn active={tab === 'institucion'} onClick={() => setTab('institucion')}>
            {t('dashboard.tabInstitucion')}
          </TabBtn>
          <TabBtn active={tab === 'plataforma'} onClick={() => setTab('plataforma')}>
            {t('dashboard.tabPlataforma')}
          </TabBtn>
        </div>
      )}

      {/* Contenido */}
      {isSuperAdmin
        ? tab === 'institucion'
          ? <OwnerAnalyticsDashboard />
          : <SuperAdminAnalyticsDashboard />
        : <OwnerAnalyticsDashboard />
      }
    </div>
  )
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
        active
          ? 'border-blue-600 text-blue-600'
          : 'border-transparent text-gray-500 hover:text-gray-700'
      }`}
    >
      {children}
    </button>
  )
}
